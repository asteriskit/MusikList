import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HomeHeroConfig, HomeSettingsService } from './home-settings.service';

const DEFAULT_CONFIG: HomeHeroConfig = {
  ativo: true,
  cabecalho: 'Música • Encontros • Comunidade',
  titulo: 'Cada encontro tem\numa trilha especial.',
  descricao: 'Acesse os repertórios dos próximos eventos, confira cada momento e encontre os materiais das músicas em um só lugar.',
  cores: {
    primaria: '#102d25',
    secundaria: '#315c49',
    fundo: '#f5f4ef',
    destaque: '#c7a96b',
    texto: '#173b30'
  }
};

@Component({
  selector: 'ah-initial-message',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './initial-message.component.html'
})
export class InitialMessageComponent implements OnInit {
  private readonly service = inject(HomeSettingsService);
  @ViewChild('previewFrame') previewFrame?: ElementRef<HTMLIFrameElement>;

  readonly config = signal<HomeHeroConfig>(structuredClone(DEFAULT_CONFIG));
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly feedback = signal('');

  ngOnInit(): void {
    this.service.get().subscribe({
      next: config => {
        this.config.set(this.normalize(config));
        this.loading.set(false);
        this.sendPreview();
      },
      error: error => {
        this.error.set(error?.error?.error || 'Não foi possível carregar a configuração atual.');
        this.loading.set(false);
      }
    });
  }

  update<K extends keyof HomeHeroConfig>(key: K, value: HomeHeroConfig[K]): void {
    this.config.update(current => ({ ...current, [key]: value }));
    this.feedback.set('Alterações ainda não publicadas.');
    this.sendPreview();
  }

  updateColor(key: keyof HomeHeroConfig['cores'], value: string): void {
    this.config.update(current => ({ ...current, cores: { ...current.cores, [key]: value } }));
    this.feedback.set('Alterações ainda não publicadas.');
    this.sendPreview();
  }

  sendPreview(): void {
    const frame = this.previewFrame?.nativeElement;
    if (!frame?.contentWindow) return;
    frame.contentWindow.postMessage({ type: 'orquestraahava:hero-preview', payload: this.config() }, window.location.origin);
  }

  save(): void {
    if (this.saving()) return;
    const config = this.config();
    if (![config.cabecalho, config.titulo, config.descricao].every(value => typeof value === 'string' && value.length <= 1000)) {
      this.error.set('Cada texto deve ter no máximo 1.000 caracteres.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.feedback.set('');
    this.service.save(config).subscribe({
      next: result => {
        this.config.set(this.normalize(result.config || config));
        this.saving.set(false);
        this.feedback.set(result.message || 'Configuração publicada.');
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error?.error?.error || 'Não foi possível publicar as alterações.');
      }
    });
  }

  private normalize(config: Partial<HomeHeroConfig> | null | undefined): HomeHeroConfig {
    const legacy = config?.cores as Record<string, string> | undefined;
    const palette = config?.cores || {} as HomeHeroConfig['cores'];
    return {
      ...DEFAULT_CONFIG,
      ...config,
      cores: {
        primaria: palette.primaria || legacy?.['fundo'] || DEFAULT_CONFIG.cores.primaria,
        secundaria: palette.secundaria || DEFAULT_CONFIG.cores.secundaria,
        fundo: palette.fundo && palette.primaria ? palette.fundo : DEFAULT_CONFIG.cores.fundo,
        destaque: palette.destaque || legacy?.['detalhe'] || DEFAULT_CONFIG.cores.destaque,
        texto: palette.texto || DEFAULT_CONFIG.cores.texto
      }
    };
  }
}
