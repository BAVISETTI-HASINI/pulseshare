import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, from } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { FirebaseService, User, DonorProfile } from './firebase.service';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail as firebaseSendPasswordReset,
  updateProfile
} from 'firebase/auth';
import { ref, get, set, child } from 'firebase/database';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private auth = getAuth(this.firebaseService.app);
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor(private firebaseService: FirebaseService) {
    this.listenToAuthState();
  }

  private listenToAuthState() {
    // Restore from localStorage while Firebase auth resolves
    const savedUser = localStorage.getItem('ps_current_user');
    if (savedUser) {
      try {
        this.currentUserSubject.next(JSON.parse(savedUser));
      } catch (_) {}
    }

    // Listen to Firebase auth state
    onAuthStateChanged(this.auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Fetch extended profile from Realtime DB
        try {
          const snap = await get(child(ref(this.firebaseService.db), `users/${firebaseUser.uid}`));
          if (snap.exists()) {
            const user: User = snap.val();
            this.currentUserSubject.next(user);
            localStorage.setItem('ps_current_user', JSON.stringify(user));
          }
        } catch (e) {
          console.warn('Could not fetch user profile from DB:', e);
        }
      } else {
        this.currentUserSubject.next(null);
        localStorage.removeItem('ps_current_user');
      }
    });
  }

  public get currentUserValue(): User | null {
    return this.currentUserSubject.value;
  }

  hasRole(allowedRoles: string[]): boolean {
    const user = this.currentUserValue;
    if (!user) return false;
    return allowedRoles.includes(user.role);
  }

  // ─── Email / Password Login ─────────────────────────────────────────────────
  login(email: string, password: string): Observable<User> {
    return from(signInWithEmailAndPassword(this.auth, email, password)).pipe(
      switchMap(async (cred) => {
        const snap = await get(child(ref(this.firebaseService.db), `users/${cred.user.uid}`));
        if (snap.exists()) {
          const user: User = snap.val();
          this.currentUserSubject.next(user);
          localStorage.setItem('ps_current_user', JSON.stringify(user));
          this.firebaseService.createNotification(
            user.uid,
            'Security Alert: New Sign In',
            `Your PulseShare account was signed into. If this wasn't you, please check your security settings.`,
            'general'
          );
          return user;
        }
        throw new Error('User profile not found. Please re-register.');
      }),
      // ─── Fallback: DB-only demo users ───────────────────────────────────────
      // If Firebase Auth fails (user not registered in Auth), fall back to
      // Realtime Database lookup. This supports seeded demo accounts.
      (source) => new Observable<User>(observer => {
        source.subscribe({
          next: (user) => observer.next(user),
          error: (err) => {
            const code = err.code || '';
            if (code.includes('user-not-found') || code.includes('invalid-credential') || code.includes('wrong-password')) {
              // Try DB fallback
              get(child(ref(this.firebaseService.db), 'users')).then(snap => {
                if (snap.exists()) {
                  const users: User[] = Object.values(snap.val() as Record<string, User>);
                  const found = users.find(u => u.email.toLowerCase() === email.toLowerCase());
                  if (found) {
                    this.currentUserSubject.next(found);
                    localStorage.setItem('ps_current_user', JSON.stringify(found));
                    this.firebaseService.createNotification(
                      found.uid,
                      'Security Alert: New Sign In',
                      `Your PulseShare demo account was signed into.`,
                      'general'
                    );
                    observer.next(found);
                    observer.complete();
                  } else {
                    observer.error(new Error('Invalid email or password combination.'));
                  }
                } else {
                  observer.error(err);
                }
              }).catch(() => observer.error(err));
            } else {
              observer.error(err);
            }
          },
          complete: () => observer.complete()
        });
      })
    );
  }

  // ─── Google Sign-In ─────────────────────────────────────────────────────────
  googleLogin(role: User['role'] = 'Donor'): Observable<User> {
    const provider = new GoogleAuthProvider();
    return from(signInWithPopup(this.auth, provider)).pipe(
      switchMap(async (cred) => {
        const uid = cred.user.uid;
        const snap = await get(child(ref(this.firebaseService.db), `users/${uid}`));

        if (snap.exists()) {
          const user: User = snap.val();
          this.currentUserSubject.next(user);
          localStorage.setItem('ps_current_user', JSON.stringify(user));
          return user;
        }

        // New Google user – create profile in DB
        const newUser: User = {
          uid,
          email: cred.user.email || '',
          fullName: cred.user.displayName || 'Google User',
          role,
          bloodGroup: 'O+',
          profilePic: cred.user.photoURL || undefined,
          phone: cred.user.phoneNumber || undefined
        };
        await set(ref(this.firebaseService.db, `users/${uid}`), newUser);

        if (role === 'Donor') {
          const newDonor: DonorProfile = {
            ...newUser,
            dob: '1995-01-01',
            height: 175,
            weight: 70,
            medicalConditions: [],
            emergencyContact: { name: 'Emergency Contact', phone: '' },
            address: 'Not specified',
            pinCode: '00000',
            coins: 100,
            badges: ['First Blood'],
            eligibilityStatus: 'Eligible'
          };
          await set(ref(this.firebaseService.db, `donors/${uid}`), newDonor);
        }

        this.currentUserSubject.next(newUser);
        localStorage.setItem('ps_current_user', JSON.stringify(newUser));
        this.firebaseService.createNotification(
          uid,
          'Welcome to PulseShare! ❤️',
          `Hello ${newUser.fullName}, thank you for joining us via Google. Let's make an impact!`,
          'general'
        );
        return newUser;
      })
    );
  }

  // ─── Email Registration ──────────────────────────────────────────────────────
  register(userForm: any): Observable<User> {
    return from(
      createUserWithEmailAndPassword(this.auth, userForm.email, userForm.password || 'pulseshare123')
    ).pipe(
      switchMap(async (cred) => {
        const uid = cred.user.uid;

        // Update Firebase Auth profile display name
        await updateProfile(cred.user, { displayName: userForm.fullName });

        const newUser: User = {
          uid,
          email: userForm.email.toLowerCase(),
          fullName: userForm.fullName,
          role: userForm.role,
          bloodGroup: userForm.bloodGroup || undefined,
          location: userForm.address || undefined,
          phone: userForm.phone || undefined,
          profilePic: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'
        };

        await set(ref(this.firebaseService.db, `users/${uid}`), newUser);

        if (userForm.role === 'Donor') {
          const newDonor: DonorProfile = {
            ...newUser,
            dob: userForm.dob || '1998-01-01',
            height: Number(userForm.height || 175),
            weight: Number(userForm.weight || 72),
            medicalConditions: userForm.medicalConditions
              ? userForm.medicalConditions.split(',').map((x: string) => x.trim())
              : [],
            lastDonationDate: userForm.lastDonationDate || undefined,
            emergencyContact: {
              name: userForm.emergencyContactName || 'Emergency Contact',
              phone: userForm.emergencyContactPhone || ''
            },
            address: userForm.address || '',
            pinCode: userForm.pinCode || '00000',
            gpsLocation: userForm.latitude && userForm.longitude
              ? { lat: Number(userForm.latitude), lng: Number(userForm.longitude) }
              : { lat: 37.7749, lng: -122.4194 },
            coins: 100,
            badges: ['First Blood'],
            eligibilityStatus: 'Eligible'
          };
          await set(ref(this.firebaseService.db, `donors/${uid}`), newDonor);
        }

        this.currentUserSubject.next(newUser);
        localStorage.setItem('ps_current_user', JSON.stringify(newUser));

        this.firebaseService.createNotification(
          uid,
          'Welcome to PulseShare! ❤️',
          `Hello ${newUser.fullName}, thank you for joining PulseShare. Let's make an impact together!`,
          'general'
        );

        return newUser;
      })
    );
  }

  // ─── Password Reset ───────────────────────────────────────────────────────────
  sendPasswordResetEmail(email: string): Observable<boolean> {
    return from(firebaseSendPasswordReset(this.auth, email)).pipe(map(() => true));
  }

  // ─── Logout ───────────────────────────────────────────────────────────────────
  logout() {
    signOut(this.auth).catch(console.error);
    localStorage.removeItem('ps_current_user');
    this.currentUserSubject.next(null);
  }
}
