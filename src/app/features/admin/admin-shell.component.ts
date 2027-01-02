import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SiteHeaderComponent } from '../../shared/site-header/site-header.component';

@Component({ selector: 'ah-admin-shell', standalone: true, imports: [RouterLink, RouterLinkActive, RouterOutlet, SiteHeaderComponent], templateUrl: './admin-shell.component.html' })
export class AdminShellComponent {
  private readonly auth = inject(AuthService);
  readonly handleSignOut = () => this.signOut();
  async signOut(): Promise<void> { await this.auth.signOut(); window.location.replace('/login'); }
}