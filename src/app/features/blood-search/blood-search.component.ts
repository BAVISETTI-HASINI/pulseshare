import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { MapViewerComponent, MapMarker } from '../../shared/components/map-viewer/map-viewer.component';
import { FirebaseService, DonorProfile, User } from '../../core/services/firebase.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-blood-search',
  standalone: true,
  imports: [CommonModule, FormsModule, MapViewerComponent],
  templateUrl: './blood-search.component.html',
  styleUrls: ['./blood-search.component.scss']
})
export class BloodSearchComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  
  // Search Filters
  selectedBloodGroup = 'O+';
  searchLocation = 'San Francisco';
  searchRadius = 15;
  selectedUrgency = 'Standard';

  // Map state
  centerLat = 37.7749;
  centerLng = -122.4194;
  mapZoom = 12;

  // Results
  matchingDonors: (DonorProfile & { mockDistance?: number })[] = [];
  mapMarkers: MapMarker[] = [];

  // Options
  bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  urgencies = ['Critical', 'Urgent', 'Standard'];
  radii = [5, 10, 15, 25, 50];

  private subs: Subscription[] = [];
  isSearching = false;

  constructor(
    private authService: AuthService,
    private firebaseService: FirebaseService,
    private http: HttpClient
  ) {}

  ngOnInit() {
    this.currentUser = this.authService.currentUserValue;
    this.executeSearch();
  }

  executeSearch() {
    if (!this.searchLocation.trim()) return;
    this.isSearching = true;
    
    // 1. Geocode the location using OpenStreetMap Nominatim
    const geocodeUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(this.searchLocation)}&limit=1`;
    this.subs.push(
      this.http.get<any[]>(geocodeUrl).subscribe({
        next: (results) => {
          if (results && results.length > 0) {
            this.centerLat = parseFloat(results[0].lat);
            this.centerLng = parseFloat(results[0].lon);
            // Dynamic zoom based on radius (rough estimate)
            if (this.searchRadius <= 5) this.mapZoom = 13;
            else if (this.searchRadius <= 15) this.mapZoom = 11;
            else if (this.searchRadius <= 25) this.mapZoom = 10;
            else this.mapZoom = 9;
          } else {
            console.warn('Location not found, using previous center');
          }
          this.fetchDonors();
        },
        error: (err) => {
          console.error('Geocoding error', err);
          this.fetchDonors(); // fallback
        }
      })
    );
  }

  private fetchDonors() {
    // 2. Fetch Donors matching search criteria
    const searchSub = this.firebaseService.getDonors().subscribe(donors => {
      // Filter by blood group and eligibility
      let filtered = donors.filter(d => 
        d.bloodGroup === this.selectedBloodGroup &&
        d.eligibilityStatus === 'Eligible'
      );

      // Mock: dynamically position these matched donors around our searched location center
      // so the demo actually shows them nearby.
      this.matchingDonors = filtered.map((d, index) => {
        // Generate a random offset based on index to scatter them around the city
        const latOffset = (Math.random() - 0.5) * (this.searchRadius * 0.015);
        const lngOffset = (Math.random() - 0.5) * (this.searchRadius * 0.015);
        
        const distance = Math.sqrt(Math.pow(latOffset * 69, 2) + Math.pow(lngOffset * 54.6, 2)); // rough miles

        return {
          ...d,
          gpsLocation: {
            lat: this.centerLat + latOffset,
            lng: this.centerLng + lngOffset
          },
          mockDistance: parseFloat(distance.toFixed(1))
        };
      }).sort((a, b) => (a.mockDistance || 0) - (b.mockDistance || 0)); // Sort by closest

      this.buildMapMarkers();
      this.isSearching = false;
    });
    this.subs.push(searchSub);
  }

  buildMapMarkers() {
    const markers: MapMarker[] = [];

    // Add Donors
    this.matchingDonors.forEach(donor => {
      if (donor.gpsLocation) {
        markers.push({
          lat: donor.gpsLocation.lat,
          lng: donor.gpsLocation.lng,
          title: donor.fullName,
          type: 'donor',
          bloodGroup: donor.bloodGroup,
          details: `Eligible Donor | Age ${donor.age} | ${donor.mockDistance} miles away`
        });
      }
    });

    // Add Mock Hospitals scattered near the center too
    markers.push({ lat: this.centerLat + 0.012, lng: this.centerLng - 0.02, title: 'City General Hospital', type: 'hospital', details: 'Connected Partner Facility' });
    markers.push({ lat: this.centerLat - 0.015, lng: this.centerLng + 0.025, title: 'Metropolitan Blood Services', type: 'hospital', details: 'Blood Distribution Hub' });

    this.mapMarkers = markers;
  }

  requestDirectDonation(donor: DonorProfile) {
    if (!this.currentUser) {
      alert('Please Sign In or Register to request direct donations from matched users.');
      return;
    }

    // Trigger simulated push notification
    this.firebaseService.createNotification(
      donor.uid,
      `🚨 Direct Blood Request from ${this.currentUser.fullName}`,
      `You have been requested to donate blood. Click to start matching chat!`,
      'emergency'
    );

    // Auto-setup chat room
    this.firebaseService.getOrCreateChatRoom(this.currentUser.uid, donor.uid).subscribe(() => {
      alert(`Request sent! A secure real-time chat room has been established with donor ${donor.fullName}. Please proceed to Messages.`);
    });
  }

  getDistance(donor: any): string {
    return donor.mockDistance ? donor.mockDistance.toString() : '2.4';
  }

  ngOnDestroy() {
    this.subs.forEach(s => s.unsubscribe());
  }
}
