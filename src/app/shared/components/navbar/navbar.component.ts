import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { FirebaseService, NotificationItem, User } from '../../../core/services/firebase.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss']
})
export class NavbarComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  notifications: NotificationItem[] = [];
  unreadNotificationsCount = 0;

  showNotificationsDropdown = false;
  showProfileDropdown = false;
  isDarkMode = true;          // default dark
  selectedLanguage = 'en';
  isScrolled = false;
  isHidden = false;
  mobileOpen = false;

  private lastScroll = 0;
  private authSub?: Subscription;
  private notifSub?: Subscription;

  constructor(
    private authService: AuthService,
    private firebaseService: FirebaseService,
    private router: Router
  ) {}

  ngOnInit() {
    // Default dark theme
    document.body.classList.add('dark-theme');

    this.authSub = this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
      if (user) {
        this.loadNotifications(user.uid);
      } else {
        this.notifications = [];
        this.unreadNotificationsCount = 0;
      }
    });
  }

  @HostListener('window:scroll', [])
  onScroll() {
    const current = window.scrollY;
    this.isScrolled = current > 20;
    this.isHidden = current > this.lastScroll && current > 120;
    this.lastScroll = Math.max(current, 0);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: Event) {
    const target = e.target as HTMLElement;
    if (!target.closest('.notif-host')) this.showNotificationsDropdown = false;
    if (!target.closest('.profile-host')) this.showProfileDropdown = false;
    if (!target.closest('.nexus-nav')) this.mobileOpen = false;
  }

  loadNotifications(userId: string) {
    this.notifSub = this.firebaseService.getNotifications(userId).subscribe(list => {
      this.notifications = list.slice(-10).reverse();
      this.unreadNotificationsCount = list.filter(n => !n.read).length;
    });
  }

  toggleDarkMode() {
    this.isDarkMode = !this.isDarkMode;
    document.body.classList.toggle('dark-theme', this.isDarkMode);
  }

  changeLanguage(lang: string) {
    this.selectedLanguage = lang;
  }

  toggleNotifications() {
    this.showNotificationsDropdown = !this.showNotificationsDropdown;
    this.showProfileDropdown = false;
  }

  toggleProfile() {
    this.showProfileDropdown = !this.showProfileDropdown;
    this.showNotificationsDropdown = false;
  }

  markAsRead(notificationId: string, event: Event) {
    event.stopPropagation();
    this.firebaseService.markNotificationAsRead(notificationId);
  }

  logout() {
    this.authService.logout();
    this.showProfileDropdown = false;
    this.router.navigate(['/']);
  }

  getDashboardLink(): string {
    if (!this.currentUser) return '/';
    const role = this.currentUser.role.toLowerCase().replace(' ', '-');
    return `/dashboards/${role}`;
  }

  ngOnDestroy() {
    this.authSub?.unsubscribe();
    this.notifSub?.unsubscribe();
  }
}
