import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { AdminRepertoire, RepertoireAdminService } from './repertoire-admin.service';

@Component({
  selector: 'ah-repertoire-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './repertoire-list.component.html'
})
export class RepertoireListComponent {
  private readonly repertoireService = inject(RepertoireAdminService);

  readonly repertoires = signal<AdminRepertoire[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() {
    this.loadRepertoires();
  }

  loadRepertoires(): void {
    this.loading.set(true);
    this.error.set('');

    this.repertoireService.list().subscribe({
      next: response => {
        this.repertoires.set(response.repertoires);
        this.loading.set(false);
      },
      error: error => {
        this.error.set(error?.error?.error || 'Não foi possível carregar os repertórios.');
        this.loading.set(false);
      }
    });
  }

  eventDate(repertoire: AdminRepertoire): string {
    const start = repertoire.eventStartDate || repertoire.eventDate || '';
    const end = repertoire.eventEndDate || '';
    if (!start) return 'Data não definida';

    const format = (value: string) => new Date(value + 'T12:00:00').toLocaleDateString('pt-BR');
    return end && end !== start ? format(start) + ' — ' + format(end) : format(start);
  }

  songCount(repertoire: AdminRepertoire): number {
    return repertoire.groups.reduce((total, group) => total + group.songs.length, 0);
  }
}
