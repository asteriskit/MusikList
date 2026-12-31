import { Routes } from '@angular/router';
import { MigrationPlaceholderComponent } from './shared/migration-placeholder.component';
import { LoginComponent } from './features/authentication/login.component';
import { ResetPasswordComponent } from './features/authentication/reset-password.component';
import { adminAccessGuard } from './core/auth/admin-access.guard';

export const routes: Routes = [
  { path: '', component: MigrationPlaceholderComponent, data: { title: 'Página inicial' } },
  { path: 'evento/:id', component: MigrationPlaceholderComponent, data: { title: 'Detalhes do evento' } },
  { path: 'login', component: LoginComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  { path: 'admin', component: MigrationPlaceholderComponent, canActivate: [adminAccessGuard], data: { title: 'Administração' } },
  { path: '**', redirectTo: '' }
];
