import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PublicDataService, PublicEventSummary, HomeConfig } from '../../core/data/public-data.service';
import { SiteThemeService } from '../../core/theme/site-theme.service';

@Component({
  selector: 'ah-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './home.component.html'
})
export class HomeComponent {
  private readonly publicData = inject(PublicDataService);
  private readonly route = inject(ActivatedRoute);
  private readonly siteTheme = inject(SiteThemeService);
  readonly previewMode = signal(false);

  readonly config = signal<HomeConfig>({});
  readonly events = signal<PublicEventSummary[]>([]);
  readonly searchTerm = signal('');
  readonly loading = signal(true);
  readonly error = signal('');

  readonly visibleEvents = computed(() => {
    const term = this.searchTerm().trim().toLocaleLowerCase('pt-BR');
    return [...this.events()]
      .filter(event => String(event.title || '').toLocaleLowerCase('pt-BR').includes(term))
      .sort((a, b) => this.eventSortDate(a).localeCompare(this.eventSortDate(b)));
  });

  constructor() {
    this.previewMode.set(this.route.snapshot.queryParamMap.get('heroPreview') === '1');
    window.addEventListener('message', event => {
      if (event.origin !== window.location.origin || event.data?.type !== 'orquestraahava:hero-preview') return;
      const config = event.data.payload as HomeConfig;
      this.config.set(config);
      this.siteTheme.apply(config?.cores);
    });
    if (this.previewMode()) return;
    this.publicData.getHome().subscribe({
      next: response => {
        this.config.set(response.config?.ativo ? response.config : {});
        this.siteTheme.apply(response.config?.cores);
        this.events.set(Array.isArray(response.events) ? response.events : []);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Não foi possível carregar os eventos publicados.');
        this.loading.set(false);
      }
    });
  }

  updateSearch(value: string): void {
    this.searchTerm.set(value);
  }

  dateLabel(event: PublicEventSummary): string {
    const start = event.eventStartDate || event.eventDate || '';
    const end = event.eventEndDate || '';
    if (!start) return 'Data a confirmar';
    const format = (value: string) => new Date(value + 'T12:00:00').toLocaleDateString('pt-BR', {
      day: '2-digit', month: 'long', year: 'numeric'
    });
    return end && end !== start ? format(start) + ' — ' + format(end) : format(start);
  }

  songCount(event: PublicEventSummary): number {
    if (Number.isFinite(Number(event.songCount))) return Number(event.songCount);
    return (event.groups || []).reduce((total, group) => total + (group.songs?.length || 0), 0);
  }

  eventSortDate(event: PublicEventSummary): string {
    return event.eventStartDate || event.eventDate || '9999';
  }

  heroStyle(): Record<string, string> {
    const color = this.config().cores?.primaria;
    return color && /^#[0-9a-f]{6}$/i.test(color) ? { background: color, color: '#ffffff' } : {};
  }

  heroEyebrowStyle(): Record<string, string> {
    const color = this.config().cores?.destaque;
    return color && /^#[0-9a-f]{6}$/i.test(color) ? { color } : {};
  }

  heroCopyStyle(): Record<string, string> {
    return { color: '#d5dfd8' };
  }
}
