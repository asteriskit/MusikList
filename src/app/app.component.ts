import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SiteThemeService } from './core/theme/site-theme.service';

@Component({
  selector: 'ah-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.component.html'
})
export class AppComponent {
  private readonly siteTheme = inject(SiteThemeService);

  constructor() {
    if (new URLSearchParams(window.location.search).get('heroPreview') !== '1') {
      this.siteTheme.load();
    }
  }
}
