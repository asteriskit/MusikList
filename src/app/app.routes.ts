import { Routes } from '@angular/router';
import { MigrationPlaceholderComponent } from './shared/migration-placeholder.component';

export const routes: Routes = [
  { path: '', component: MigrationPlaceholderComponent, data: { title: 'Página inicial' } },
  { path: 'evento/:id', component: MigrationPlaceholderComponent, data: { title: 'Detalhes do evento' } },
  { path: 'login', component: MigrationPlaceholderComponent, data: { title: 'Acesso administrativo' } },
  { path: 'admin', component: MigrationPlaceholderComponent, data: { title: 'Administração' } },
  { path: '**', redirectTo: '' }
];
