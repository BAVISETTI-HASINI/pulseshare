import { inject } from '@angular/core';
import { Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard = (route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const currentUser = authService.currentUserValue;
  if (currentUser) {
    // Check if the route is restricted by specific roles
    if (route.data && route.data['roles'] && !route.data['roles'].includes(currentUser.role)) {
      // User role is not authorized, redirect to home page
      router.navigate(['/']);
      return false;
    }
    // Authenticated and authorized
    return true;
  }

  // Not authenticated, redirect to login page with the return URL
  router.navigate(['/auth/login'], { queryParams: { returnUrl: state.url } });
  return false;
};
