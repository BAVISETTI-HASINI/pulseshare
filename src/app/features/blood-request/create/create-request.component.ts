import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { FirebaseService } from '../../../core/services/firebase.service';

@Component({
  selector: 'app-create-request',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './create-request.component.html',
  styleUrls: ['./create-request.component.scss']
})
export class CreateRequestComponent implements OnInit {
  requestForm!: FormGroup;
  loading = false;
  submitted = false;
  error = '';
  success = false;

  bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  emergencyLevels = ['Critical', 'Urgent', 'Standard'];
  hospitals = [
    { name: 'City General Hospital', lat: 37.7858, lng: -122.4065, loc: 'San Francisco, CA' },
    { name: 'St. Mary Medical Center', lat: 37.7699, lng: -122.4468, loc: 'San Francisco, CA' },
    { name: 'Alta Bates Summit Medical Center', lat: 37.8202, lng: -122.2618, loc: 'Oakland, CA' },
    { name: 'Kaiser Permanente Medical Center', lat: 37.3362, lng: -121.8903, loc: 'San Jose, CA' }
  ];

  constructor(
    private formBuilder: FormBuilder,
    private router: Router,
    private authService: AuthService,
    private firebaseService: FirebaseService
  ) {}

  ngOnInit() {
    const user = this.authService.currentUserValue;
    if (!user) {
      this.router.navigate(['/auth/login']);
      return;
    }

    this.requestForm = this.formBuilder.group({
      patientName: ['', Validators.required],
      hospitalIndex: ['0', Validators.required], // Store index of pre-populated hospitals
      bloodGroup: ['O+', Validators.required],
      unitsNeeded: [1, [Validators.required, Validators.min(1), Validators.max(10)]],
      reason: ['', Validators.required],
      doctorName: ['', Validators.required],
      emergencyLevel: ['Standard', Validators.required],
      dateRequired: ['', Validators.required],
      prescriptionFile: [null]
    });
  }

  get f() { return this.requestForm.controls; }

  onSubmit() {
    this.submitted = true;
    this.error = '';

    if (this.requestForm.invalid) {
      return;
    }

    this.loading = true;
    const user = this.authService.currentUserValue!;
    const hospIdx = Number(this.f['hospitalIndex'].value);
    const selectedHosp = this.hospitals[hospIdx];

    const requestData = {
      patientName: this.f['patientName'].value,
      hospitalName: selectedHosp.name,
      bloodGroup: this.f['bloodGroup'].value,
      unitsNeeded: Number(this.f['unitsNeeded'].value),
      reason: this.f['reason'].value,
      doctorName: this.f['doctorName'].value,
      emergencyLevel: this.f['emergencyLevel'].value as any,
      dateRequired: this.f['dateRequired'].value,
      location: selectedHosp.loc,
      latitude: selectedHosp.lat,
      longitude: selectedHosp.lng,
      status: 'Pending' as const,
      createdBy: user.uid
    };

    this.firebaseService.createBloodRequest(requestData).subscribe({
      next: () => {
        this.success = true;
        this.loading = false;
        setTimeout(() => {
          const formattedRole = user.role.toLowerCase().replace(' ', '-');
          this.router.navigate([`/dashboards/${formattedRole}`]);
        }, 2000);
      },
      error: (err) => {
        this.error = err.message || 'Failed to file blood request.';
        this.loading = false;
      }
    });
  }
}
