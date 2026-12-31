import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminRepertoire, RepertoireAdminService } from '../repertoire/repertoire-admin.service';

@Component({
  selector: 'ah-event-history',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './event-history.component.html'
})
export class EventHistoryComponent implements OnInit {
  private readonly repertoireService = inject(RepertoireAdminService);
  private readonly http = inject(HttpClient);

  @Input() compact = false;

  readonly events = signal<AdminRepertoire[]>([]);
  readonly loading = signal(true);
  readonly busyId = signal('');
  readonly error = signal('');
  readonly feedback = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.repertoireService.list().subscribe({
      next: response => {
        this.events.set(response.repertoires);
        this.loading.set(false);
      },
      error: error => {
        this.error.set(error?.error?.error || 'Não foi possível carregar o histórico.');
        this.loading.set(false);
      }
    });
  }

  eventDate(event: AdminRepertoire): string {
    const start = event.eventStartDate || event.eventDate || '';
    const end = event.eventEndDate || '';
    if (!start) return 'Data não informada';
    const format = (value: string) => new Date(value + 'T12:00:00').toLocaleDateString('pt-BR');
    return end && end !== start ? format(start) + ' a ' + format(end) : format(start);
  }

  songCount(event: AdminRepertoire): number {
    return event.groups.reduce((total, group) => total + group.songs.length, 0);
  }

  async togglePublication(event: AdminRepertoire): Promise<void> {
    if (this.busyId()) return;
    const action = event.isPublished ? 'despublicar' : 'publicar';
    if (!window.confirm((event.isPublished ? 'Despublicar ' : 'Publicar ') + '"' + event.title + '"?')) return;
    this.busyId.set(event.id);
    this.error.set('');
    try {
      if (event.isPublished) {
        await firstValueFrom(this.repertoireService.unpublish(event.id));
      } else {
        const result = await firstValueFrom(this.repertoireService.publish(event.id));
        event.publishedAt = result.publishedAt;
      }
      this.events.update(items => items.map(item => item.id === event.id
        ? { ...item, isPublished: !event.isPublished, publishedAt: event.isPublished ? null : event.publishedAt }
        : item));
      this.feedback.set('Publicação atualizada.');
    } catch (error) {
      this.error.set((error as { error?: { error?: string } })?.error?.error || 'Não foi possível ' + action + ' o evento.');
    } finally {
      this.busyId.set('');
    }
  }

  async deleteEvent(event: AdminRepertoire): Promise<void> {
    if (!window.confirm('Excluir "' + event.title + '" do histórico? Esta ação não pode ser desfeita.')) return;
    this.busyId.set(event.id);
    this.error.set('');
    try {
      await firstValueFrom(this.repertoireService.delete(event.id));
      this.events.update(items => items.filter(item => item.id !== event.id));
      this.feedback.set('Evento excluído do histórico.');
    } catch (error) {
      this.error.set((error as { error?: { error?: string } })?.error?.error || 'Não foi possível excluir o evento.');
    } finally {
      this.busyId.set('');
    }
  }
}
