import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { FirebaseService, DonorProfile, RewardVoucher, RedeemedVoucher, User } from '../../core/services/firebase.service';
import * as confetti from 'canvas-confetti';

@Component({
  selector: 'app-rewards',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './rewards.component.html',
  styleUrls: ['./rewards.component.scss']
})
export class RewardsComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  donorProfile?: DonorProfile;
  
  vouchers: RewardVoucher[] = [];
  myRedeemed: RedeemedVoucher[] = [];
  leaderboard: { name: string; bloodGroup: string; coins: number; badgesCount: number }[] = [];

  activeTab: 'store' | 'redeemed' | 'leaderboard' = 'store';

  private subs: Subscription[] = [];

  constructor(
    private authService: AuthService,
    private firebaseService: FirebaseService,
    private router: Router
  ) {}

  ngOnInit() {
    this.currentUser = this.authService.currentUserValue;
    
    // Load store items
    const storeSub = this.firebaseService.getRewardVouchers().subscribe(list => {
      this.vouchers = list;
    });
    this.subs.push(storeSub);

    // Load leaderboard
    const leaderSub = this.firebaseService.getLeaderboard().subscribe(list => {
      this.leaderboard = list;
    });
    this.subs.push(leaderSub);

    if (this.currentUser && this.currentUser.role === 'Donor') {
      this.loadDonorData(this.currentUser.uid);
    }
  }

  loadDonorData(uid: string) {
    const donorSub = this.firebaseService.getDonorById(uid).subscribe(profile => {
      this.donorProfile = profile;
    });
    
    const redeemedSub = this.firebaseService.getRedeemedVouchers(uid).subscribe(list => {
      this.myRedeemed = list;
    });

    this.subs.push(donorSub, redeemedSub);
  }

  switchTab(tab: 'store' | 'redeemed' | 'leaderboard') {
    this.activeTab = tab;
  }

  redeem(voucher: RewardVoucher) {
    if (!this.currentUser) {
      alert('Please Sign In or Register to redeem vouchers.');
      this.router.navigate(['/auth/login']);
      return;
    }

    if (this.currentUser.role !== 'Donor' || !this.donorProfile) {
      alert('Only registered Blood Donors can redeem coins for store vouchers.');
      return;
    }

    if (this.donorProfile.coins < voucher.costCoins) {
      alert(`Insufficient Blood Coins! You need ${voucher.costCoins} coins, but you currently have only ${this.donorProfile.coins} coins.`);
      return;
    }

    this.firebaseService.redeemVoucher(this.currentUser.uid, voucher.id).subscribe({
      next: (redemption) => {
        // Trigger Canvas Confetti Explosion!
        this.triggerConfetti();
        
        // Success notification is auto-created in service, we reload and switch tab
        alert(`Redemption Successful! Promo Code generated: ${redemption.promoCode}. It has been saved to your "My Coupon Codes" tab.`);
        this.switchTab('redeemed');
        
        // Refresh donor data
        this.loadDonorData(this.currentUser!.uid);
      },
      error: (err) => {
        alert(err.message || 'Redemption failed.');
      }
    });
  }

  private triggerConfetti() {
    try {
      const trigger = confetti as any;
      trigger({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch (e) {
      console.warn('Confetti fail', e);
    }
  }

  ngOnDestroy() {
    this.subs.forEach(s => s.unsubscribe());
  }
}
