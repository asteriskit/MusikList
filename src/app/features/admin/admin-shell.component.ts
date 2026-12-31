import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'ah-admin-shell',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-shell.component.html'
})
export class AdminShellComponent {
  private readonly auth = inject(AuthService);
  readonly email = signal('');

  constructor() {
    void this.auth.checkAdmin().then(access => this.email.set(access.email));
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
    window.location.replace('/login');
  }
}
