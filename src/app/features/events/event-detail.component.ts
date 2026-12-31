import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PublicDataService, PublicEvent } from '../../core/data/public-data.service';

@Component({
  selector: 'ah-event-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './event-detail.component.html'
})
export class EventDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly publicData = inject(PublicDataService);

  readonly event = signal<PublicEvent | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() {
    const id = this.route.snapshot.paramMap.get('id') || this.route.snapshot.queryParamMap.get('id');
    if (!id) {
      this.error.set('Evento não encontrado ou não publicado.');
      this.loading.set(false);
      return;
    }

    this.publicData.getEvent(id).subscribe({
      next: response => {
        this.event.set(response.event);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Este evento não está disponível ou não foi publicado.');
        this.loading.set(false);
      }
    });
  }

  eventDate(): string {
    const event = this.event();
    const start = event?.eventStartDate || event?.eventDate || '';
    const end = event?.eventEndDate || '';
    if (!start) return '';
    const format = (value: string) => {
      const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + 'T12:00:00') : new Date(value);
      return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleDateString('pt-BR', {
        day: '2-digit', month: 'long', year: 'numeric'
      });
    };
    return end && end !== start ? format(start) + ' — ' + format(end) : format(start);
  }

  publishedAt(): string {
    const value = this.event()?.publishedAt;
    if (!value) return '';
    return 'Última atualização: ' + new Date(value).toLocaleString('pt-BR', {
      day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
  }

  visibleSongs(group: PublicEvent['groups'][number]) {
    return (group.songs || []).filter(song => !!song.url);
  }

  songMeta(song: PublicEvent['groups'][number]['songs'][number]): string {
    return [song.credit, song.tone ? 'Tom: ' + song.tone : '', song.arranger ? 'Arranjador: ' + song.arranger : '', song.notes]
      .filter(Boolean).join(' · ');
  }
}
