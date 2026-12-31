import { Routes } from '@angular/router';
import { LoginComponent } from './features/authentication/login.component';
import { ResetPasswordComponent } from './features/authentication/reset-password.component';
import { HomeComponent } from './features/home/home.component';
import { EventDetailComponent } from './features/events/event-detail.component';
import { adminAccessGuard } from './core/auth/admin-access.guard';
import { MigrationPlaceholderComponent } from './shared/migration-placeholder.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'index.html', redirectTo: '' },
  { path: 'evento/:id', component: EventDetailComponent },
  { path: 'evento.html', component: EventDetailComponent },
  { path: 'login', component: LoginComponent },
  { path: 'login.html', component: LoginComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  { path: 'reset-password.html', component: ResetPasswordComponent },
  { path: 'admin', component: MigrationPlaceholderComponent, canActivate: [adminAccessGuard], data: { title: 'Administração' } },
  { path: '**', redirectTo: '' }
];
