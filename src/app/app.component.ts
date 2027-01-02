import { Component, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterOutlet } from '@angular/router';
import { SiteThemeService, SitePalette } from './core/theme/site-theme.service';

@Component({selector:'ah-root',standalone:true,imports:[RouterOutlet],templateUrl:'./app.component.html'})
export class AppComponent {
 private readonly siteTheme=inject(SiteThemeService);
 private readonly http=inject(HttpClient);
 constructor(){
  if(new URLSearchParams(window.location.search).get('heroPreview')!=='1'){
   this.siteTheme.apply();
   this.http.get<{cores?:SitePalette}>('/api/site-theme').subscribe({next:theme=>this.siteTheme.apply(theme.cores),error:()=>{}});
  }
 }
}
