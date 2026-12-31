import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminGroup } from '../repertoire/repertoire-admin.service';
import { LibraryAdminService, LibrarySong } from './library-admin.service';

@Component({
  selector: 'ah-acervo',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './acervo.component.html'
})
export class AcervoComponent implements OnInit {
  private readonly service = inject(LibraryAdminService);

  @Input() groups: AdminGroup[] = [];
  @Input() embedded = false;
  @Output() insert = new EventEmitter<{ song: LibrarySong; groupId: string }>();

  readonly songs = signal<LibrarySong[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly feedback = signal('');
  searchTerm = '';
  destinationBySong: Record<string, string> = {};
  editingId: string | null = null;
  draft: LibrarySong | null = null;

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.service.list().subscribe({
      next: result => { this.songs.set(result.songs); this.loading.set(false); },
      error: error => {
        this.error.set(error?.error?.error || 'Não foi possível carregar o Acervo.');
        this.loading.set(false);
      }
    });
  }

  get filteredSongs(): LibrarySong[] {
    const term = this.searchTerm.trim().toLocaleLowerCase('pt-BR');
    if (!term) return this.songs();
    return this.songs().filter(song =>
      [song.title, song.credit, song.tone, song.arranger]
        .some(value => String(value || '').toLocaleLowerCase('pt-BR').includes(term))
    );
  }

  startEdit(song: LibrarySong): void {
    this.editingId = song.id;
    this.draft = { ...song };
    this.feedback.set('');
  }

  cancelEdit(): void { this.editingId = null; this.draft = null; }

  saveEdit(): void {
    if (!this.draft || this.saving()) return;
    const title = this.draft.title.trim().normalize('NFC').toLocaleUpperCase('pt-BR');
    const credit = this.draft.credit.trim();
    const url = this.draft.url.trim();
    if (!title || !credit || !url) {
      this.error.set('Nome, compositor/intérprete e link são obrigatórios.');
      return;
    }
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
      this.draft.url = parsed.href;
    } catch {
      this.error.set('Informe um link HTTP ou HTTPS válido.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.service.update({ ...this.draft, title }).subscribe({
      next: result => {
        this.songs.set(result.songs);
        this.saving.set(false);
        this.cancelEdit();
        this.feedback.set('Música atualizada no Acervo.');
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error?.error?.error || 'Não foi possível atualizar a música.');
      }
    });
  }

  insertSong(song: LibrarySong): void {
    const groupId = this.destinationBySong[song.id];
    if (!groupId || !this.groups.some(group => group.id === groupId)) return;
    this.insert.emit({ song, groupId });
    this.feedback.set('Música adicionada ao repertório em edição.');
  }
}
