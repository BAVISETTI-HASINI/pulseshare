import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FirebaseService, User } from '../../core/services/firebase.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss']
})
export class LandingComponent implements OnInit {
  currentUser: User | null = null;
  currentTestimonialIndex = 0;

  heroStats = [
    { value: '12,400+', label: 'Lives Saved' },
    { value: '8,200+',  label: 'Active Donors' },
    { value: '320+',    label: 'Hospitals' },
    { value: '4.9★',    label: 'Avg Rating' },
  ];

  vitalStats = [
    { icon: 'water_drop', label: 'Blood Units',  value: '2,847', color: '#ff1744' },
    { icon: 'people',     label: 'Online Donors', value: '124',   color: '#00e5ff' },
    { icon: 'emergency',  label: 'Active Alerts', value: '3',     color: '#ffd740' },
    { icon: 'task_alt',   label: 'Today Saved',   value: '18',    color: '#69ff47' },
  ];

  bloodTypes = [
    { type: 'O+',  pct: 72, critical: false },
    { type: 'A+',  pct: 58, critical: false },
    { type: 'B+',  pct: 45, critical: false },
    { type: 'O-',  pct: 12, critical: true  },
    { type: 'AB-', pct: 8,  critical: true  },
    { type: 'B-',  pct: 15, critical: true  },
  ];

  particles = Array.from({ length: 20 }, (_, i) => ({
    style: `
      left:${Math.random()*100}%;
      top:${Math.random()*100}%;
      width:${2 + Math.random()*3}px;
      height:${2 + Math.random()*3}px;
      animation-duration:${4 + Math.random()*6}s;
      animation-delay:${Math.random()*4}s;
      opacity:${0.2 + Math.random()*0.5};
    `
  }));

  stats = [
    { count: 12400, label: 'Lives Saved',        icon: 'favorite',       suffix: '+' },
    { count: 8200,  label: 'Registered Donors',  icon: 'people',         suffix: '+' },
    { count: 2847,  label: 'Blood Units Ready',  icon: 'bloodtype',      suffix: '' },
    { count: 320,   label: 'Hospitals Connected',icon: 'local_hospital', suffix: '+' },
    { count: 98,    label: 'Response Rate %',    icon: 'speed',          suffix: '%' },
  ];

  processSteps = [
    { icon: 'person_add',         title: 'Register & Verify',   desc: 'Create your profile in 2 minutes. Donors verify health data, recipients submit prescriptions.' },
    { icon: 'cell_tower',         title: 'Post or Match',        desc: 'Emergency requests are broadcast to nearby compatible donors in real-time via our AI matching engine.' },
    { icon: 'handshake',          title: 'Connect & Confirm',    desc: 'Donors accept requests. Secure in-app chat opens. Hospital coordinates the appointment slot.' },
    { icon: 'workspace_premium',  title: 'Donate & Earn Coins',  desc: 'Complete your donation. Earn Blood Coins. Redeem for vouchers, health checkups, or discounts.' },
  ];

  features = [
    {
      icon: 'radar',   title: 'AI-Powered Matching',
      desc: 'Real-time donor-recipient matching with blood type, location, and urgency scoring.',
      color: '#ff1744', tags: ['ML Model', 'Live']
    },
    {
      icon: 'savings', title: 'Blood Coins Rewards',
      desc: 'Every donation earns coins redeemable for Amazon vouchers, food coupons, and health tests.',
      color: '#ffd740', tags: ['Gamified', 'Rewards']
    },
    {
      icon: 'monitor_heart', title: 'Vitals Dashboard',
      desc: 'Track your hemoglobin, pressure, and donation history. AI flags when you\'re ready to donate.',
      color: '#00e5ff', tags: ['Health', 'AI']
    },
    {
      icon: 'inventory_2', title: 'Inventory Management',
      desc: 'Hospitals track live blood stock, expiry dates, and inter-facility transfers instantly.',
      color: '#69ff47', tags: ['Hospitals', 'Live']
    },
    {
      icon: 'chat_bubble', title: 'Secure Messaging',
      desc: 'End-to-end encrypted real-time chat between donors, recipients, and hospitals.',
      color: '#d500f9', tags: ['Secure', 'Real-time']
    },
    {
      icon: 'auto_awesome', title: 'AI Health Tools',
      desc: 'Eligibility checker, shortage predictor, and AI assistant — all powered by Google AI.',
      color: '#ff9100', tags: ['Gemini AI', 'Health']
    },
  ];

  tickerItems = [
    { type: 'O-',  location: 'City General Hospital',      units: 4 },
    { type: 'AB-', location: 'Metro Blood Center',         units: 2 },
    { type: 'B-',  location: 'St. Mary\'s Medical',        units: 6 },
    { type: 'O+',  location: 'Children\'s Hospital',       units: 8 },
    { type: 'A-',  location: 'Oakland Medical Center',     units: 3 },
    { type: 'AB+', location: 'Bay Area Blood Services',    units: 5 },
  ];

  testimonials = [
    {
      text: "PulseShare saved my father's life. We needed O- blood during emergency cardiac surgery. Within 15 minutes of placing the request, a donor matched and donated within an hour.",
      name: 'David Miller', role: 'Recipient Family',
      image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&fit=crop&crop=face'
    },
    {
      text: 'The Blood Coins gamification makes donating incredibly rewarding. I redeemed for a health checkup coupon and an Amazon voucher — while saving lives!',
      name: 'Marcus Vance', role: 'Diamond Donor • 100 units',
      image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&fit=crop&crop=face'
    },
    {
      text: 'Managing blood inventories was a daily stress. PulseShare\'s AI matching and real-time dashboard cut our waste by 30% and emergency response time by 60%.',
      name: 'Dr. Rachel Croft', role: 'Head Nurse, City General Hospital',
      image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=100&fit=crop&crop=face'
    }
  ];

  faqs = [
    {
      question: 'Who is eligible to donate blood?',
      answer: 'Generally, donors must be 18–65 years old, weigh at least 50kg, be in good health, and not have donated in the past 56 days. Use our AI Eligibility Checker for a detailed assessment!',
      open: false
    },
    {
      question: 'What are Blood Coins and how do I earn them?',
      answer: 'Blood Coins are loyalty rewards earned on successful donations — 100 coins for your first, 150 for rare blood types, with bonus campaigns. Redeem for gift vouchers, gym passes, or health checkups.',
      open: false
    },
    {
      question: 'How is my privacy and location protected?',
      answer: 'Recipients see only your rough area, not exact GPS. Chat is in a secure environment. Government IDs and medical documents are encrypted in Firebase Storage.',
      open: false
    },
    {
      question: 'Can hospitals trade blood inventory between facilities?',
      answer: 'Yes! The Hospital and Blood Bank Dashboard allows authorized staff to initiate and approve inter-facility blood transfers, preventing expiry and meeting localized shortages.',
      open: false
    }
  ];

  constructor(
    private firebaseService: FirebaseService,
    private authService: AuthService
  ) {}

  ngOnInit() {
    this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
    });
    this.startTestimonialTimer();
  }

  startTestimonialTimer() {
    setInterval(() => {
      this.currentTestimonialIndex = (this.currentTestimonialIndex + 1) % this.testimonials.length;
    }, 6000);
  }

  setTestimonial(idx: number) {
    this.currentTestimonialIndex = idx;
  }

  toggleFaq(index: number) {
    this.faqs[index].open = !this.faqs[index].open;
  }

  getDashboardLink(): string {
    if (!this.currentUser) return '/';
    return `/dashboards/${this.currentUser.role.toLowerCase().replace(' ', '-')}`;
  }
}
