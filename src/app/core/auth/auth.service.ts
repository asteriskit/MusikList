import { Injectable } from '@angular/core';
import { createAuthClient } from 'better-auth/client';
import { twoFactorClient } from 'better-auth/client/plugins';

const authClient = createAuthClient({
  baseURL: window.location.origin,
  fetchOptions: { credentials: 'include' },
  plugins: [twoFactorClient()]
});

export interface AdminAccess {
  isAdmin: true;
  userId: string;
  email: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  signIn(email: string, password: string) {
    return authClient.signIn.email({ email, password, rememberMe: true });
  }

  sendOtp() {
    return authClient.twoFactor.sendOtp({ trustDevice: false });
  }

  verifyOtp(code: string) {
    return authClient.twoFactor.verifyOtp({ code, trustDevice: false });
  }

  signUp(name: string, email: string, password: string) {
    return authClient.signUp.email({ name, email, password });
  }

  requestPasswordReset(email: string, redirectTo: string) {
    return authClient.requestPasswordReset({ email, redirectTo });
  }

  resetPassword(token: string, newPassword: string) {
    return authClient.resetPassword({ token, newPassword });
  }

  signOut() {
    return authClient.signOut();
  }

  async checkAdmin(): Promise<AdminAccess> {
    const response = await fetch('/api/admin/me', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store'
    });

    const body = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) {
      const message = typeof body['error'] === 'string'
        ? body['error']
        : 'Não foi possível validar o acesso administrativo.';
      throw Object.assign(new Error(message), { status: response.status });
    }

    return body as unknown as AdminAccess;
  }
}
