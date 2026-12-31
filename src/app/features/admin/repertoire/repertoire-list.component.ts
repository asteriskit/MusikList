import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { AdminRepertoire, RepertoireAdminService } from './repertoire-admin.service';
import { RepertoireEditorComponent } from './repertoire-editor.component';

@Component({
  selector: 'ah-repertoire-list',
  standalone: true,
  imports: [CommonModule, RepertoireEditorComponent],
  templateUrl: './repertoire-list.component.html'
})
export class RepertoireListComponent {
  private readonly repertoireService = inject(RepertoireAdminService);

  readonly repertoires = signal<AdminRepertoire[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly editorOpen = signal(false);
  readonly selectedRepertoire = signal<AdminRepertoire | null>(null);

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

  createRepertoire(): void {
    this.selectedRepertoire.set(null);
    this.editorOpen.set(true);
  }

  editRepertoire(repertoire: AdminRepertoire): void {
    this.selectedRepertoire.set(repertoire);
    this.editorOpen.set(true);
  }

  closeEditor(): void {
    this.editorOpen.set(false);
    this.selectedRepertoire.set(null);
  }

  onSaved(repertoire: AdminRepertoire): void {
    this.repertoires.update(items => {
      const index = items.findIndex(item => item.id === repertoire.id);
      if (index < 0) return [repertoire, ...items];
      return items.map(item => item.id === repertoire.id ? repertoire : item);
    });
    this.selectedRepertoire.set(repertoire);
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
