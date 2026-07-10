import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.scss']
})
export class RegisterComponent implements OnInit {
  registerForm!: FormGroup;
  loading = false;
  submitted = false;
  error = '';
  selectedRole = 'Donor';
  focusedField = '';
  showPass = false;

  roles = ['Donor', 'Recipient', 'Hospital', 'Blood Bank', 'Volunteer'];
  bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  private roleIcons: Record<string, string> = {
    'Donor': 'volunteer_activism',
    'Recipient': 'personal_injury',
    'Hospital': 'local_hospital',
    'Blood Bank': 'bloodtype',
    'Volunteer': 'groups'
  };

  constructor(
    private formBuilder: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService
  ) {
    if (this.authService.currentUserValue) {
      this.router.navigate(['/']);
    }
  }

  ngOnInit() {
    const queryRole = this.route.snapshot.queryParams['role'];
    if (queryRole && this.roles.includes(queryRole)) {
      this.selectedRole = queryRole;
    }
    this.initForm();
  }

  getRoleIcon(role: string): string {
    return this.roleIcons[role] || 'person';
  }

  initForm() {
    this.registerForm = this.formBuilder.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      fullName: ['', Validators.required],
      role: [this.selectedRole, Validators.required],
      phone: [''],

      bloodGroup: [this.selectedRole === 'Donor' || this.selectedRole === 'Recipient' ? 'O+' : ''],
      dob: [''],
      height: [''],
      weight: [''],
      medicalConditions: [''],
      lastDonationDate: [''],
      emergencyContactName: [''],
      emergencyContactPhone: [''],

      address: ['', Validators.required],
      pinCode: ['', [Validators.required, Validators.pattern('^[0-9]{5,6}$')]],
      latitude: [37.7749],
      longitude: [-122.4194]
    });

    this.onRoleChange(this.selectedRole);
  }

  get f() { return this.registerForm.controls; }

  onRoleChange(role: string) {
    this.selectedRole = role;
    this.registerForm.patchValue({ role });

    const bloodGroupControl = this.registerForm.get('bloodGroup');
    const dobControl = this.registerForm.get('dob');
    const weightControl = this.registerForm.get('weight');
    const heightControl = this.registerForm.get('height');

    if (role === 'Donor') {
      bloodGroupControl?.setValidators([Validators.required]);
      dobControl?.setValidators([Validators.required]);
      weightControl?.setValidators([Validators.required, Validators.min(45)]);
      heightControl?.setValidators([Validators.required]);
    } else if (role === 'Recipient') {
      bloodGroupControl?.setValidators([Validators.required]);
      dobControl?.setValidators(null);
      weightControl?.setValidators(null);
      heightControl?.setValidators(null);
    } else {
      bloodGroupControl?.setValidators(null);
      dobControl?.setValidators(null);
      weightControl?.setValidators(null);
      heightControl?.setValidators(null);
    }

    [bloodGroupControl, dobControl, weightControl, heightControl].forEach(c => c?.updateValueAndValidity());
  }

  onSubmit() {
    this.submitted = true;
    this.error = '';

    if (this.registerForm.invalid) return;

    this.loading = true;

    // Auto-assign GPS from pin code
    const pin = this.f['pinCode'].value;
    if (pin.startsWith('941')) {
      this.registerForm.patchValue({ latitude: 37.7749 + (Math.random() - 0.5) * 0.05, longitude: -122.4194 + (Math.random() - 0.5) * 0.05 });
    } else if (pin.startsWith('946')) {
      this.registerForm.patchValue({ latitude: 37.8044 + (Math.random() - 0.5) * 0.05, longitude: -122.2712 + (Math.random() - 0.5) * 0.05 });
    } else {
      this.registerForm.patchValue({ latitude: 37.5 + Math.random() * 0.4, longitude: -122.3 + Math.random() * 0.4 });
    }

    this.authService.register(this.registerForm.value)
      .subscribe({
        next: (user) => {
          const formattedRole = user.role.toLowerCase().replace(' ', '-');
          this.router.navigate([`/dashboards/${formattedRole}`]);
        },
        error: (err) => {
          const code = err.code || '';
          if (code.includes('email-already-in-use')) {
            this.error = 'An account with this email already exists. Please sign in instead.';
          } else if (code.includes('weak-password')) {
            this.error = 'Password is too weak. Please use at least 6 characters.';
          } else {
            this.error = err.message || 'Registration failed. Please try again.';
          }
          this.loading = false;
        }
      });
  }

  loginWithGoogle() {
    this.loading = true;
    this.error = '';
    this.authService.googleLogin(this.selectedRole as any).subscribe({
      next: (user) => {
        const formattedRole = user.role.toLowerCase().replace(' ', '-');
        this.router.navigate([`/dashboards/${formattedRole}`]);
      },
      error: (err) => {
        if (err.code === 'auth/popup-closed-by-user') {
          this.error = 'Google sign-up was cancelled.';
        } else {
          this.error = 'Google Sign Up failed. Please try again.';
        }
        this.loading = false;
      }
    });
  }
}
