import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { FirebaseService, User, DonorProfile, BloodRequest, Appointment, BloodInventory, RewardVoucher, CampEvent } from '../../core/services/firebase.service';
import { ChartWrapperComponent } from '../../shared/components/chart-wrapper/chart-wrapper.component';

@Component({
  selector: 'app-dashboards',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, ChartWrapperComponent],
  templateUrl: './dashboards.component.html',
  styleUrls: ['./dashboards.component.scss']
})
export class DashboardsComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  donorProfile?: DonorProfile;
  
  // Lists
  myAppointments: Appointment[] = [];
  hospitalAppointments: Appointment[] = [];
  myRequests: BloodRequest[] = [];
  allRequests: BloodRequest[] = [];
  inventory: BloodInventory[] = [];
  usersList: User[] = [];
  eventsList: CampEvent[] = [];

  // Form Inputs & Modals
  showApprovalModal = false;
  selectedAppt?: Appointment;
  healthHemoglobin = 13.5;
  healthBP = '120/80';
  healthPulse = 72;
  healthWeight = 70;

  showTransferModal = false;
  selectedInv?: BloodInventory;
  transferUnits = 5;
  transferHospitalId = 'hospital-1';

  certificateToView?: {
    donorName: string;
    bloodGroup: string;
    hospitalName: string;
    date: string;
    qrCode: string;
  };
  showCertificateModal = false;

  // Chart datasets
  donorGrowthLabels: string[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];
  donorGrowthDatasets: any[] = [
    { data: [65, 120, 240, 480, 720, 1020, 1240], label: 'Registered Donors', borderColor: '#E53935', backgroundColor: 'rgba(229, 57, 53, 0.1)', fill: true }
  ];

  inventoryLabels: string[] = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
  inventoryDatasets: any[] = [];

  requestStatusLabels: string[] = ['Pending', 'Accepted', 'Completed'];
  requestStatusDatasets: any[] = [];

  private subs: Subscription[] = [];

  constructor(
    private authService: AuthService,
    public firebaseService: FirebaseService,
    private router: Router
  ) {}

  ngOnInit() {
    const authSub = this.authService.currentUser$.subscribe(user => {
      if (!user) {
        this.router.navigate(['/auth/login']);
        return;
      }
      this.currentUser = user;
      this.loadDashboardData(user);
    });
    this.subs.push(authSub);
  }

  loadDashboardData(user: User) {
    if (user.role === 'Donor') {
      const dSub = this.firebaseService.getDonorById(user.uid).subscribe(profile => {
        this.donorProfile = profile;
      });
      const apptSub = this.firebaseService.getAppointmentsByDonor(user.uid).subscribe(list => {
        this.myAppointments = list.sort((a, b) => b.date.localeCompare(a.date));
      });
      this.subs.push(dSub, apptSub);
    }

    if (user.role === 'Recipient') {
      const reqSub = this.firebaseService.getBloodRequests().subscribe(list => {
        this.myRequests = list.filter(r => r.createdBy === user.uid);
      });
      this.subs.push(reqSub);
    }

    if (user.role === 'Hospital') {
      const hApptSub = this.firebaseService.getAppointmentsByHospital(user.uid).subscribe(list => {
        this.hospitalAppointments = list.filter(a => a.status === 'Scheduled');
      });
      const invSub = this.firebaseService.getInventory().subscribe(list => {
        this.inventory = list.filter(i => i.bloodBankOrHospitalId === user.uid);
        this.updateInventoryChartData();
      });
      this.subs.push(hApptSub, invSub);
    }

    if (user.role === 'Blood Bank') {
      const invSub = this.firebaseService.getInventory().subscribe(list => {
        this.inventory = list.filter(i => i.bloodBankOrHospitalId === user.uid);
        this.updateInventoryChartData();
      });
      const reqSub = this.firebaseService.getBloodRequests().subscribe(list => {
        this.allRequests = list.filter(r => r.status === 'Pending');
      });
      this.subs.push(invSub, reqSub);
    }

    if (user.role === 'Admin') {
      const userSub = this.firebaseService.getUsers().subscribe(list => {
        this.usersList = list;
      });
      const invSub = this.firebaseService.getInventory().subscribe(list => {
        this.inventory = list;
        this.updateInventoryChartData();
      });
      const reqSub = this.firebaseService.getBloodRequests().subscribe(list => {
        this.allRequests = list;
        
        const pending = list.filter(r => r.status === 'Pending').length;
        const accepted = list.filter(r => r.status === 'Accepted').length;
        const completed = list.filter(r => r.status === 'Completed').length;
        
        this.requestStatusDatasets = [{
          data: [pending, accepted, completed],
          backgroundColor: ['#FB8C00', '#1E88E5', '#43A047']
        }];
      });
      this.subs.push(userSub, invSub, reqSub);
    }

    if (user.role === 'Volunteer') {
      const eventSub = this.firebaseService.getEvents().subscribe(list => {
        this.eventsList = list;
      });
      this.subs.push(eventSub);
    }
  }

  updateInventoryChartData() {
    const counts = this.inventoryLabels.map(bg => {
      return this.inventory
        .filter(i => i.bloodGroup === bg)
        .reduce((sum, item) => sum + item.unitsAvailable, 0);
    });

    this.inventoryDatasets = [
      { data: counts, label: 'Blood Units (Litres)', backgroundColor: '#E53935', hoverBackgroundColor: '#D32F2F', borderRadius: 6 }
    ];
  }

  // --- Hospital Actions ---
  openApprovalModal(appt: Appointment) {
    this.selectedAppt = appt;
    this.showApprovalModal = true;
    
    // Set default standard health report readings
    this.healthHemoglobin = 13.5;
    this.healthBP = '120/80';
    this.healthPulse = 72;
    this.healthWeight = appt.healthReport?.weight || 70;
  }

  approveDonation() {
    if (!this.selectedAppt) return;
    
    const report = {
      hemoglobin: this.healthHemoglobin,
      bloodPressure: this.healthBP,
      pulseRate: this.healthPulse,
      weight: this.healthWeight,
      status: this.healthHemoglobin >= 12.5 ? 'Excellent' : 'Low Hemoglobin'
    };

    this.firebaseService.approveDonationAppointment(this.selectedAppt.id, report).subscribe(() => {
      this.showApprovalModal = false;
      this.selectedAppt = undefined;
      
      // Reload lists
      if (this.currentUser) {
        this.loadDashboardData(this.currentUser);
      }
    });
  }

  // --- Blood Bank Actions ---
  openTransferModal(invItem: BloodInventory) {
    this.selectedInv = invItem;
    this.showTransferModal = true;
  }

  transferBlood() {
    const inv = this.selectedInv;
    if (!inv) return;
    
    if (inv.unitsAvailable < this.transferUnits) {
      alert('Error: Insufficient inventory available for this transfer size!');
      return;
    }

    // Deduct from blood bank
    const newBankUnits = inv.unitsAvailable - this.transferUnits;
    this.firebaseService.updateInventoryUnits(inv.id, newBankUnits).subscribe(() => {
      // Find hospital inventory to add units
      this.firebaseService.getInventory().subscribe(invs => {
        const hospInv = invs.find(i => i.bloodBankOrHospitalId === this.transferHospitalId && i.bloodGroup === inv.bloodGroup);
        if (hospInv) {
          this.firebaseService.updateInventoryUnits(hospInv.id, hospInv.unitsAvailable + this.transferUnits).subscribe();
        }
      });

      this.showTransferModal = false;
      this.selectedInv = undefined;
      alert(`Successfully transferred ${this.transferUnits} units of ${inv.bloodGroup} blood.`);
      
      if (this.currentUser) {
        this.loadDashboardData(this.currentUser);
      }
    });
  }

  // --- Donor Actions ---
  viewCertificate(appt: Appointment) {
    this.certificateToView = {
      donorName: appt.donorName,
      bloodGroup: appt.donorBloodGroup,
      hospitalName: appt.hospitalName,
      date: appt.date,
      qrCode: appt.qrCodeData
    };
    this.showCertificateModal = true;
  }

  downloadPDF() {
    // Simply trigger printing layout window
    window.print();
  }

  // --- Volunteer Actions ---
  volunteerForCamp(eventId: string) {
    if (!this.currentUser) return;
    this.firebaseService.registerForEvent(eventId, this.currentUser.uid).subscribe(updatedEvent => {
      if (this.currentUser) this.loadDashboardData(this.currentUser);
    });
  }

  isRegisteredForEvent(ev: CampEvent): boolean {
    if (!this.currentUser) return false;
    return ev.registeredVolunteers.includes(this.currentUser.uid);
  }

  // --- Admin actions ---
  deleteUserAccount(uid: string) {
    if (confirm('Are you sure you want to delete this user account?')) {
      const users: User[] = JSON.parse(localStorage.getItem('ps_users') || '[]');
      const index = users.findIndex(u => u.uid === uid);
      if (index > -1) {
        users.splice(index, 1);
        localStorage.setItem('ps_users', JSON.stringify(users));
        
        // Remove from donors if matches
        const donors: DonorProfile[] = JSON.parse(localStorage.getItem('ps_donors') || '[]');
        const dIndex = donors.findIndex(d => d.uid === uid);
        if (dIndex > -1) {
          donors.splice(dIndex, 1);
          localStorage.setItem('ps_donors', JSON.stringify(donors));
        }

        if (this.currentUser) this.loadDashboardData(this.currentUser);
      }
    }
  }

  ngOnDestroy() {
    this.subs.forEach(s => s.unsubscribe());
  }
}
