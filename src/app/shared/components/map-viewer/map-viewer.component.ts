import { Component, Input, OnInit, OnChanges, SimpleChanges, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as L from 'leaflet';

export interface MapMarker {
  lat: number;
  lng: number;
  title: string;
  type: 'donor' | 'hospital' | 'request';
  bloodGroup?: string;
  details?: string;
}

@Component({
  selector: 'app-map-viewer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="map-wrapper">
      <div id="map-canvas" class="map-canvas"></div>
    </div>
  `,
  styles: [`
    .map-wrapper {
      width: 100%;
      height: 100%;
      min-height: 400px;
      position: relative;
      border-radius: var(--border-radius-md);
      overflow: hidden;
      border: 1px solid var(--border-color);
      box-shadow: var(--shadow-md);
    }
    .map-canvas {
      width: 100%;
      height: 100%;
      min-height: 400px;
      z-index: 1;
    }
    
    // Custom Leaflet Popup Styles
    ::ng-deep .leaflet-popup-content-wrapper {
      background: var(--bg-secondary) !important;
      color: var(--text-primary) !important;
      border-radius: var(--border-radius-md) !important;
      border: 1px solid var(--border-color);
      font-family: 'Poppins', sans-serif;
      box-shadow: var(--shadow-lg) !important;
    }
    ::ng-deep .leaflet-popup-tip {
      background: var(--bg-secondary) !important;
    }
    ::ng-deep .map-popup-card {
      padding: 0.25rem;
      h4 {
        margin: 0 0 0.25rem 0;
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--text-primary);
      }
      p {
        margin: 0 0 0.5rem 0;
        font-size: 0.8rem;
        color: var(--text-secondary);
      }
      .badge {
        font-size: 0.75rem;
        padding: 0.15rem 0.5rem;
      }
    }
  `]
})
export class MapViewerComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
  @Input() markers: MapMarker[] = [];
  @Input() centerLat: number = 37.7749;
  @Input() centerLng: number = -122.4194;
  @Input() zoom: number = 12;

  private map?: L.Map;
  private markerGroup?: L.LayerGroup;

  ngOnInit() {}

  ngAfterViewInit() {
    this.initMap();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (this.map) {
      if (changes['centerLat'] || changes['centerLng']) {
        this.map.flyTo([this.centerLat, this.centerLng], this.zoom, { duration: 1.5 });
      }
      if (changes['markers']) {
        this.updateMarkers();
      }
    }
  }

  private initMap() {
    // Check if map container exists
    const container = document.getElementById('map-canvas');
    if (!container) return;

    // Initialize Map
    this.map = L.map('map-canvas', {
      center: [this.centerLat, this.centerLng],
      zoom: this.zoom,
      zoomControl: true
    });

    // Add TileLayer (OpenStreetMap Humanitarian Style for medical theme feel)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(this.map);

    this.markerGroup = L.layerGroup().addTo(this.map);
    this.updateMarkers();
  }

  private updateMarkers() {
    if (!this.map || !this.markerGroup) return;

    // Clear previous markers
    this.markerGroup.clearLayers();

    if (this.markers.length === 0) return;

    const bounds: L.LatLngExpression[] = [];

    this.markers.forEach(m => {
      const icon = this.createCustomIcon(m.type, m.bloodGroup || 'O+');
      
      const popupContent = `
        <div class="map-popup-card">
          <h4>${m.title}</h4>
          <p>${m.details || 'Active Participant'}</p>
          <div style="display: flex; gap: 0.5rem; align-items:center;">
            <span class="badge ${
              m.type === 'request' ? 'badge-emergency' : m.type === 'hospital' ? 'badge-info' : 'badge-completed'
            }">
              ${m.type.toUpperCase()}
            </span>
            ${m.bloodGroup ? `<span style="font-weight:700; color:var(--primary-red); font-size:0.9rem;">Type ${m.bloodGroup}</span>` : ''}
          </div>
        </div>
      `;

      const marker = L.marker([m.lat, m.lng], { icon })
        .bindPopup(popupContent);

      this.markerGroup?.addLayer(marker);
      bounds.push([m.lat, m.lng]);
    });

    // Auto fit map bounds if we have markers
    if (bounds.length > 0 && this.map) {
      this.map.fitBounds(L.latLngBounds(bounds), { padding: [50, 50] });
    }
  }

  private createCustomIcon(type: 'donor' | 'hospital' | 'request', bloodGroup: string): L.DivIcon {
    let htmlMarkup = '';
    
    if (type === 'donor') {
      // Red pulsing drop
      htmlMarkup = `
        <div style="position:relative; width:32px; height:32px; display:flex; align-items:center; justify-content:center;">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 21.5C16.1421 21.5 19.5 18.1421 19.5 14C19.5 8.5 12 2 12 2C12 2 4.5 8.5 4.5 14C4.5 18.1421 7.85786 21.5 12 21.5Z" fill="#E53935"/>
          </svg>
          <span style="position:absolute; color:white; font-size:7px; font-weight:800; top:11px;">${bloodGroup}</span>
        </div>
      `;
    } else if (type === 'hospital') {
      // Blue building icon
      htmlMarkup = `
        <div style="position:relative; width:32px; height:32px; display:flex; align-items:center; justify-content:center; background:#1E88E5; border-radius:50%; border:2px solid white; box-shadow:0 2px 6px rgba(0,0,0,0.3);">
          <span class="material-icons-round" style="color:white; font-size:16px;">local_hospital</span>
        </div>
      `;
    } else {
      // Request marker - Pulsing Red wave + Drop
      htmlMarkup = `
        <div style="position:relative; width:40px; height:40px; display:flex; align-items:center; justify-content:center;">
          <div style="position:absolute; width:100%; height:100%; background:rgba(229,57,53,0.3); border-radius:50%; animation: pulse-drop 1.5s infinite;"></div>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="z-index:2;">
            <path d="M12 21.5C16.1421 21.5 19.5 18.1421 19.5 14C19.5 8.5 12 2 12 2C12 2 4.5 8.5 4.5 14C4.5 18.1421 7.85786 21.5 12 21.5Z" fill="#C62828"/>
          </svg>
          <span style="position:absolute; color:white; font-size:8px; font-weight:800; top:12px; z-index:3;">${bloodGroup}</span>
        </div>
      `;
    }

    return L.divIcon({
      html: htmlMarkup,
      className: 'custom-leaflet-marker',
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
  }

  ngOnDestroy() {
    if (this.map) {
      this.map.remove();
    }
  }
}
