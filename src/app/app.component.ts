import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'ah-root',
  standalone: true,
  imports: [RouterLink, RouterOutlet],
  template: `
    <header class="app-header">
      <a class="brand" routerLink="/" aria-label="Orquestra Ahava — início">
        <span class="brand-mark">A</span>
        <span>Orquestra Ahava</span>
      </a>
      <span class="environment-label">Nova arquitetura</span>
    </header>
    <main class="app-main">
      <router-outlet />
    </main>
  `,
  styles: [`
    .app-header{min-height:68px;padding:0 clamp(18px,5vw,64px);display:flex;align-items:center;justify-content:space-between;background:#102d25;color:#fff}
    .brand{display:flex;align-items:center;gap:11px;color:inherit;text-decoration:none;font-weight:750;letter-spacing:-.3px}
    .brand-mark{width:34px;height:34px;display:grid;place-items:center;border:1px solid #c7a96b;border-radius:10px;color:#e4c98d;font-family:Georgia,serif;font-size:21px}
    .environment-label{color:#d5dfd8;font-size:12px}
    .app-main{width:min(100% - 32px,960px);margin:0 auto;padding:64px 0}
  `]
})
export class AppComponent {}
