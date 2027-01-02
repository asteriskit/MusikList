import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'ah-site-header',
  standalone: true,
  imports: [RouterLink],
  template: `
    <header class="site-header" [class.site-header--admin]="variant() === 'admin'">
      <a routerLink="/" aria-label="Orquestra Ahava início" class="site-header__brand">
        <span class="site-header__mark">A</span>
        <span>Orquestra Ahava</span>
      </a>
      @if (variant() === 'admin') {
        <div class="site-header__actions">
          <span class="site-header__context">Administração</span>
          <button type="button" class="site-header__button" (click)="onSignOut()">Sair</button>
        </div>
      } @else {
        <a routerLink="/login" class="site-header__link">Área administrativa ↗</a>
      }
    </header>
  `,
  styles: [`
    .site-header{min-height:76px;display:flex;align-items:center;justify-content:space-between;padding:0 max(1.5rem,calc((100vw - 1160px)/2));background:var(--site-primary);color:white;border-bottom:1px solid color-mix(in srgb,var(--site-primary),white 18%)}
    .site-header__brand{display:flex;align-items:center;gap:12px;color:inherit;text-decoration:none;font-size:16px;font-weight:800;letter-spacing:-.02em}
    .site-header__mark{display:grid;place-items:center;width:38px;height:38px;border:1px solid var(--site-accent);border-radius:12px;color:var(--site-accent);font-family:Georgia,serif;font-size:22px}
    .site-header__link{font-size:12px;font-weight:600;color:white;text-decoration:none}
    .site-header__link:hover{color:var(--site-accent)}
    .site-header__actions{display:flex;align-items:center;gap:14px;font-size:13px}
    .site-header__context{color:color-mix(in srgb,white,transparent 12%)}
    .site-header__button{border:1px solid color-mix(in srgb,white,transparent 75%);border-radius:9px;padding:9px 13px;color:inherit;background:transparent;cursor:pointer}
    .site-header__button:hover{background:color-mix(in srgb,white,transparent 90%)}
    @media(max-width:480px){.site-header{min-height:64px;padding:0 16px}.site-header__context{display:none}}
  `]
})
export class SiteHeaderComponent {
  readonly variant = input<'public' | 'admin'>('public');
  readonly signOut = input<(() => void) | null>(null);
  onSignOut(): void { this.signOut()?.(); }
}
