import { Component, OnInit } from '@angular/core';
import { Router, NavigationStart, NavigationEnd, NavigationCancel, NavigationError } from '@angular/router';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  title = 'PulseShare';
  isLoading = true;
  routeLoading = false;
  loadingProgress = 0;
  private loadTimer: any;
  private progressTimer: any;

  constructor(private router: Router) {}

  ngOnInit() {
    // Initial preloader
    this.animateProgress();
    this.loadTimer = setTimeout(() => {
      this.isLoading = false;
    }, 3200);

    // Route change loading indicator
    this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        this.routeLoading = true;
        this.loadingProgress = 0;
        this.animateProgress();
      }
      if (event instanceof NavigationEnd || event instanceof NavigationCancel || event instanceof NavigationError) {
        this.loadingProgress = 100;
        setTimeout(() => { this.routeLoading = false; this.loadingProgress = 0; }, 400);
      }
    });
  }

  private animateProgress() {
    clearInterval(this.progressTimer);
    this.loadingProgress = 0;
    this.progressTimer = setInterval(() => {
      if (this.loadingProgress < 90) {
        this.loadingProgress += Math.random() * 12;
        if (this.loadingProgress > 90) this.loadingProgress = 90;
      }
    }, 200);
  }
}
