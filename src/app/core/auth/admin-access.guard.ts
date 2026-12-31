import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth/auth.service';

export const adminAccessGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  try {
    await auth.checkAdmin();
    return true;
  } catch (error) {
    const status = (error as { status?: number })?.status;
    return router.createUrlTree(['/login'], {
      queryParams: status === 403 ? { error: 'not-admin' } : undefined
    });
  }
};
