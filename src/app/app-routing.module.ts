import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

// Component Imports
import { LandingComponent } from './features/landing/landing.component';
import { LoginComponent } from './features/auth/login/login.component';
import { RegisterComponent } from './features/auth/register/register.component';
import { DashboardsComponent } from './features/dashboards/dashboards.component';
import { CreateRequestComponent } from './features/blood-request/create/create-request.component';
import { BloodSearchComponent } from './features/blood-search/blood-search.component';
import { RewardsComponent } from './features/rewards/rewards.component';
import { ChatComponent } from './features/chat/chat.component';
import { AiFeaturesComponent } from './features/ai-features/ai-features.component';
import { CommunityComponent } from './features/community/community.component';

// Guards
import { authGuard } from './core/guards/auth.guard';

const routes: Routes = [
  { path: '', component: LandingComponent },
  { path: 'auth/login', component: LoginComponent },
  { path: 'auth/register', component: RegisterComponent },
  
  // Dashboards Protected by Auth & Role
  { 
    path: 'dashboards/donor', 
    component: DashboardsComponent, 
    canActivate: [authGuard], 
    data: { roles: ['Donor'] } 
  },
  { 
    path: 'dashboards/recipient', 
    component: DashboardsComponent, 
    canActivate: [authGuard], 
    data: { roles: ['Recipient'] } 
  },
  { 
    path: 'dashboards/hospital', 
    component: DashboardsComponent, 
    canActivate: [authGuard], 
    data: { roles: ['Hospital'] } 
  },
  { 
    path: 'dashboards/blood-bank', 
    component: DashboardsComponent, 
    canActivate: [authGuard], 
    data: { roles: ['Blood Bank'] } 
  },
  { 
    path: 'dashboards/admin', 
    component: DashboardsComponent, 
    canActivate: [authGuard], 
    data: { roles: ['Admin'] } 
  },
  { 
    path: 'dashboards/volunteer', 
    component: DashboardsComponent, 
    canActivate: [authGuard], 
    data: { roles: ['Volunteer'] } 
  },

  // Other Protected Pages
  { path: 'blood-request/create', component: CreateRequestComponent, canActivate: [authGuard] },
  { path: 'chat', component: ChatComponent, canActivate: [authGuard] },

  // Public Features
  { path: 'blood-search', component: BloodSearchComponent },
  { path: 'rewards/store', component: RewardsComponent },
  { path: 'rewards/leaderboard', component: RewardsComponent },
  { path: 'ai-features', component: AiFeaturesComponent },
  { path: 'community', component: CommunityComponent },

  // Catch-all Redirect
  { path: '**', redirectTo: '' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { useHash: true })], // Use hash routing to prevent hosting route rewrite errors
  exports: [RouterModule]
})
export class AppRoutingModule { }
