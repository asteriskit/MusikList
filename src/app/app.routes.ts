import { Routes } from '@angular/router';
import { LoginComponent } from './features/authentication/login.component';
import { ResetPasswordComponent } from './features/authentication/reset-password.component';
import { HomeComponent } from './features/home/home.component';
import { EventDetailComponent } from './features/events/event-detail.component';
import { adminAccessGuard } from './core/auth/admin-access.guard';
import { AdminShellComponent } from './features/admin/admin-shell.component';
import { RepertoireListComponent } from './features/admin/repertoire/repertoire-list.component';
import { AcervoComponent } from './features/admin/library/acervo.component';
import { EventHistoryComponent } from './features/admin/history/event-history.component';
import { InitialMessageComponent } from './features/admin/settings/initial-message.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'index.html', redirectTo: '' },
  { path: 'evento/:id', component: EventDetailComponent },
  { path: 'evento.html', component: EventDetailComponent },
  { path: 'login', component: LoginComponent },
  { path: 'login.html', component: LoginComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  { path: 'reset-password.html', component: ResetPasswordComponent },
  {
    path: 'admin',
    component: AdminShellComponent,
    canActivate: [adminAccessGuard],
    children: [
      { path: '', redirectTo: 'eventos', pathMatch: 'full' },
      { path: 'eventos', component: RepertoireListComponent },
      { path: 'acervo', component: AcervoComponent },
      { path: 'eventos/historico', component: EventHistoryComponent },
      { path: 'configuracoes/mensagem-inicial', component: InitialMessageComponent }
    ]
  },
  { path: '**', redirectTo: '' }
];
