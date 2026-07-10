import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit {
  loginForm!: FormGroup;
  loading = false;
  submitted = false;
  error = '';
  success = '';
  showPass = false;
  emailFocused = false;
  passFocused = false;
  returnUrl = '/';

  constructor(
    private formBuilder: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService
  ) {
    if (this.authService.currentUserValue) {
      this.redirectUser(this.authService.currentUserValue.role);
    }
  }

  ngOnInit() {
    this.loginForm = this.formBuilder.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      rememberMe: [false]
    });
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/';
  }

  get f() { return this.loginForm.controls; }

  onSubmit() {
    this.submitted = true;
    this.error = '';
    this.success = '';

    if (this.loginForm.invalid) return;

    this.loading = true;
    this.authService.login(this.f['email'].value, this.f['password'].value)
      .subscribe({
        next: (user) => this.redirectUser(user.role),
        error: (err) => {
          // Firebase Auth error codes to friendly messages
          const code = err.code || '';
          if (code.includes('user-not-found') || code.includes('wrong-password') || code.includes('invalid-credential')) {
            this.error = 'Invalid email or password. Please try again.';
          } else if (code.includes('too-many-requests')) {
            this.error = 'Too many failed attempts. Please try again later.';
          } else if (code.includes('user-disabled')) {
            this.error = 'This account has been disabled. Contact support.';
          } else {
            this.error = err.message || 'Authentication failed. Please check your credentials.';
          }
          this.loading = false;
        }
      });
  }

  loginWithGoogle() {
    this.loading = true;
    this.error = '';
    this.authService.googleLogin('Donor').subscribe({
      next: (user) => this.redirectUser(user.role),
      error: (err) => {
        if (err.code === 'auth/popup-closed-by-user') {
          this.error = 'Google sign-in was cancelled.';
        } else {
          this.error = 'Google Sign In failed. Please try again.';
        }
        this.loading = false;
      }
    });
  }

  loginWithFacebook() {
    // Navigate to community page
    this.router.navigate(['/community']);
  }

  onForgotPassword() {
    const email = this.f['email'].value;
    if (!email) {
      this.error = 'Please enter your email address above, then click "Forgot Password?"';
      return;
    }
    this.loading = true;
    this.authService.sendPasswordResetEmail(email).subscribe({
      next: () => {
        this.success = `Password reset email sent to ${email}. Check your inbox!`;
        this.loading = false;
      },
      error: (err) => {
        this.error = err.message || 'Failed to send reset email.';
        this.loading = false;
      }
    });
  }

  private redirectUser(role: string) {
    const formattedRole = role.toLowerCase().replace(' ', '-');
    this.router.navigate([`/dashboards/${formattedRole}`]);
  }
}
