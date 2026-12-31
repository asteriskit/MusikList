import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminGroup, AdminRepertoire, AdminSong, RepertoireAdminService } from './repertoire-admin.service';
import { AcervoComponent } from '../library/acervo.component';
import { LibrarySong } from '../library/library-admin.service';
import { EventHistoryComponent } from '../history/event-history.component';

@Component({
  selector: 'ah-repertoire-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, AcervoComponent, EventHistoryComponent],
  templateUrl: './repertoire-editor.component.html'
})
export class RepertoireEditorComponent implements OnInit {
  @Input() repertoire: AdminRepertoire | null = null;
  @Output() saved = new EventEmitter<AdminRepertoire>();
  @Output() cancelled = new EventEmitter<void>();

  readonly saving = signal(false);
  readonly publishing = signal(false);
  readonly feedback = signal('');
  readonly error = signal('');

  title = '';
  eventStartDate = '';
  eventEndDate = '';
  groups: AdminGroup[] = [];
  importText = '';
  songGroupId = '';
  songTitle = '';
  songCredit = '';
  songTone = '';
  songArranger = '';
  songNotes = '';
  songUrl = '';
  editingSongId: string | null = null;
  editingSongGroupId: string | null = null;
  private savedSignature = '';
  private publishedSignature = '';

  constructor(private readonly service: RepertoireAdminService) {}

  ngOnInit(): void {
    if (this.repertoire) {
      this.title = this.repertoire.title;
      this.eventStartDate = this.repertoire.eventStartDate || this.repertoire.eventDate || '';
      this.eventEndDate = this.repertoire.eventEndDate || '';
      this.groups = this.cloneGroups(this.repertoire.groups);
      this.savedSignature = this.signature();
      this.publishedSignature = this.repertoire.isPublished ? this.savedSignature : '';
    }
    this.songGroupId = this.groups[this.groups.length - 1]?.id || '';
  }

  get songCount(): number {
    return this.groups.reduce((count, group) => count + group.songs.length, 0);
  }

  get isPublished(): boolean {
    return this.repertoire?.isPublished === true;
  }

  get isDirty(): boolean {
    return Boolean(this.repertoire?.id) && this.signature() !== this.savedSignature;
  }

  get publicationOutdated(): boolean {
    return this.isPublished && this.savedSignature !== this.publishedSignature;
  }

  private createId(): string {
    return globalThis.crypto?.randomUUID?.() ?? `item-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  private cloneGroups(groups: AdminGroup[]): AdminGroup[] {
    return groups.map(group => ({
      ...group,
      songs: group.songs.map(song => ({ ...song }))
    }));
  }

  private signature(): string {
    return JSON.stringify({
      title: this.title.trim(),
      eventStartDate: this.eventStartDate,
      eventEndDate: this.eventEndDate,
      groups: this.groups
    });
  }

  private normalize(value: string): string {
    return String(value || '').normalize('NFC')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\u00A0/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .trim();
  }

  addGroup(): void {
    const name = this.normalize(this.newGroupName).toLocaleUpperCase('pt-BR');
    if (!name) {
      this.error.set('Informe o nome do agrupamento.');
      return;
    }
    this.groups.push({ id: this.createId(), name, songs: [] });
    this.songGroupId = this.groups[this.groups.length - 1].id;
    this.newGroupName = '';
    this.error.set('');
  }
  newGroupName = '';

  removeGroup(groupId: string): void {
    this.groups = this.groups.filter(group => group.id !== groupId);
    if (this.songGroupId === groupId) this.songGroupId = this.groups[0]?.id || '';
    if (this.editingSongGroupId === groupId) this.resetSongForm();
  }

  moveGroup(index: number, direction: -1 | 1): void {
    const target = index + direction;
    if (target < 0 || target >= this.groups.length) return;
    [this.groups[index], this.groups[target]] = [this.groups[target], this.groups[index]];
  }

  cloneGroup(group: AdminGroup): void {
    const copy: AdminGroup = {
      id: this.createId(),
      name: (group.name + ' (CÓPIA)').toLocaleUpperCase('pt-BR'),
      isPublished: false,
      songs: group.songs.map(song => ({ ...song, id: this.createId(), excludeFromNumbering: song.excludeFromNumbering === true }))
    };
    const index = this.groups.findIndex(item => item.id === group.id);
    this.groups.splice(index + 1, 0, copy);
  }

  importRepertoire(): void {
    try {
      const lines = this.importText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      const imported: AdminGroup[] = [];
      const clean = (line: string) => line
        .replace(/^\s*(?:[-•*]\s+|🎵\s*)/, '')
        .replace(/^\*+|\*+$/g, '')
        .replace(/^#{1,6}\s*/, '').trim();
      const isBullet = (line: string) => /^(?:[-•*]\s+|🎵\s*)/.test(line);
      const isDocumentTitle = (line: string) => /^(?:#+\s*)?(?:REPERT[ÓO]RIO|LISTA)\b/i.test(clean(line));
      const isHeading = (line: string) => {
        if (isBullet(line) || isDocumentTitle(line)) return false;
        const value = clean(line);
        return /^\d{1,3}\s*[.)-]\s+/.test(value)
          || /^(?:CENA|ATO|MOMENTO)\s+\d+\b/i.test(value)
          || (/[A-ZÀ-Ú]/.test(value) && value === value.toLocaleUpperCase('pt-BR'));
      };

      for (const line of lines) {
        if (isDocumentTitle(line)) continue;
        const value = clean(line);
        if (isHeading(line)) {
          const name = value.replace(/^\d{1,3}\s*[.)-]\s+/, '').trim();
          if (name) imported.push({ id: this.createId(), name: name.toLocaleUpperCase('pt-BR'), songs: [] });
          continue;
        }
        if (!imported.length) {
          throw new Error('Não identifiquei o primeiro agrupamento. Use títulos em maiúsculas ou numere os agrupamentos.');
        }
        const title = value.replace(/^\d{1,3}\s*[.)-]\s+/, '').trim();
        if (title) imported[imported.length - 1].songs.push(this.emptySong(title));
      }

      if (!imported.length) throw new Error('Nenhum agrupamento foi identificado no texto.');
      if (this.groups.length && !window.confirm('A importação substituirá os agrupamentos e músicas atuais. Continuar?')) return;
      this.groups = imported;
      this.songGroupId = imported[0].id;
      this.importText = '';
      this.resetSongForm();
      this.feedback.set(`${imported.length} agrupamento(s) importado(s).`);
      this.error.set('');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Não foi possível importar o texto.');
    }
  }

  private emptySong(title: string): AdminSong {
    return {
      id: this.createId(),
      title: this.normalize(title).toLocaleUpperCase('pt-BR'),
      credit: '',
      tone: '',
      arranger: '',
      notes: '',
      url: '',
      excludeFromNumbering: false
    };
  }

  editSong(song: AdminSong, groupId: string): void {
    this.songGroupId = groupId;
    this.editingSongId = song.id;
    this.editingSongGroupId = groupId;
    this.songTitle = song.title;
    this.songCredit = song.credit || '';
    this.songTone = song.tone || '';
    this.songArranger = song.arranger || '';
    this.songNotes = song.notes || '';
    this.songUrl = song.url || '';
  }

  resetSongForm(): void {
    this.editingSongId = null;
    this.editingSongGroupId = null;
    this.songTitle = '';
    this.songCredit = '';
    this.songTone = '';
    this.songArranger = '';
    this.songNotes = '';
    this.songUrl = '';
  }

  saveSong(): void {
    const title = this.normalize(this.songTitle).toLocaleUpperCase('pt-BR');
    const group = this.groups.find(item => item.id === this.songGroupId);
    if (!group) {
      this.error.set('Crie ou selecione um agrupamento antes de adicionar músicas.');
      return;
    }
    if (!title) {
      this.error.set('Informe o nome da música.');
      return;
    }

    let url = this.normalize(this.songUrl);
    if (url) {
      try {
        const parsed = new URL(url);
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
        url = parsed.href;
      } catch {
        this.error.set('O link deve usar HTTP ou HTTPS.');
        return;
      }
    }

    const song: AdminSong = {
      id: this.editingSongId || this.createId(),
      title,
      credit: this.normalize(this.songCredit),
      tone: this.normalize(this.songTone),
      arranger: this.normalize(this.songArranger),
      notes: this.normalize(this.songNotes).toLocaleUpperCase('pt-BR'),
      url,
      excludeFromNumbering: false
    };

    let insertAt = group.songs.length;
    if (this.editingSongId && this.editingSongGroupId) {
      const source = this.groups.find(item => item.id === this.editingSongGroupId);
      const index = source?.songs.findIndex(item => item.id === this.editingSongId) ?? -1;
      if (source && index >= 0) {
        song.excludeFromNumbering = source.songs[index].excludeFromNumbering === true;
        if (source.id === group.id) insertAt = index;
        source.songs.splice(index, 1);
      }
    }
    group.songs.splice(insertAt, 0, song);
    this.resetSongForm();
    this.error.set('');
  }

  removeSong(group: AdminGroup, songId: string): void {
    group.songs = group.songs.filter(song => song.id !== songId);
    if (this.editingSongId === songId) this.resetSongForm();
  }

  moveSong(group: AdminGroup, index: number, direction: -1 | 1): void {
    const target = index + direction;
    if (target < 0 || target >= group.songs.length) return;
    [group.songs[index], group.songs[target]] = [group.songs[target], group.songs[index]];
  }

  toggleNumbering(song: AdminSong): void {
    song.excludeFromNumbering = song.excludeFromNumbering !== true;
  }

  async saveRepertoire(): Promise<void> {
    this.error.set('');
    this.feedback.set('');
    if (!this.title.trim()) {
      this.error.set('Informe o nome do evento.');
      return;
    }
    if (this.eventStartDate && this.eventEndDate && this.eventEndDate < this.eventStartDate) {
      this.error.set('A data final não pode ser anterior à inicial.');
      return;
    }
    if (this.groups.some(group => !this.normalize(group.name))) {
      this.error.set('Todos os agrupamentos precisam ter um nome.');
      return;
    }
    if (!this.groups.length || !this.groups.some(group => group.songs.length)) {
      this.error.set('Adicione pelo menos uma música ao repertório.');
      return;
    }

    this.saving.set(true);
    try {
      const payload: AdminRepertoire = {
        id: this.repertoire?.id || this.createId(),
        title: this.normalize(this.title),
        eventDate: this.eventStartDate,
        eventStartDate: this.eventStartDate,
        eventEndDate: this.eventEndDate,
        savedAt: this.repertoire?.savedAt || new Date().toISOString(),
        isPublished: this.repertoire?.isPublished || false,
        publishedAt: this.repertoire?.publishedAt || null,
        groups: this.cloneGroups(this.groups).map(group => ({
          ...group,
          name: this.normalize(group.name).toLocaleUpperCase('pt-BR'),
          songs: group.songs.map(song => ({
            ...song,
            title: this.normalize(song.title).toLocaleUpperCase('pt-BR'),
            notes: this.normalize(song.notes || '').toLocaleUpperCase('pt-BR')
          }))
        }))
      };
      const response = await firstValueFrom(this.service.save(payload));
      this.repertoire = response.repertoire;
      this.title = response.repertoire.title;
      this.eventStartDate = response.repertoire.eventStartDate || '';
      this.eventEndDate = response.repertoire.eventEndDate || '';
      this.groups = this.cloneGroups(response.repertoire.groups);
      this.savedSignature = this.signature();
      this.saved.emit(response.repertoire);
      this.feedback.set('Repertório salvo no Neon.');
    } catch (error) {
      this.error.set((error as { error?: { error?: string } })?.error?.error || 'Não foi possível salvar o repertório.');
    } finally {
      this.saving.set(false);
    }
  }

  async publishRepertoire(): Promise<void> {
    if (!this.repertoire?.id || this.isDirty) {
      this.error.set('Salve as alterações antes de publicar.');
      return;
    }
    if (!window.confirm(`Publicar "${this.repertoire.title}" no site da Orquestra Ahava?`)) return;
    this.publishing.set(true);
    this.error.set('');
    try {
      const result = await firstValueFrom(this.service.publish(this.repertoire.id));
      this.repertoire = { ...this.repertoire, isPublished: true, publishedAt: result.publishedAt };
      this.publishedSignature = this.savedSignature;
      this.saved.emit(this.repertoire);
      this.feedback.set('Repertório publicado/atualizado.');
    } catch (error) {
      this.error.set((error as { error?: { error?: string } })?.error?.error || 'Não foi possível publicar o repertório.');
    } finally {
      this.publishing.set(false);
    }
  }

  async unpublishRepertoire(): Promise<void> {
    if (!this.repertoire?.id || !this.isPublished) return;
    if (!window.confirm('Despublicar "' + this.repertoire.title + '"?')) return;
    this.publishing.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.service.unpublish(this.repertoire.id));
      this.repertoire = { ...this.repertoire, isPublished: false, publishedAt: null };
      this.publishedSignature = '';
      this.saved.emit(this.repertoire);
      this.feedback.set('Evento despublicado. O repertório continua salvo no histórico.');
    } catch (error) {
      this.error.set((error as { error?: { error?: string } })?.error?.error || 'Não foi possível despublicar o repertório.');
    } finally {
      this.publishing.set(false);
    }
  }

  async toggleGroupPublication(group: AdminGroup): Promise<void> {
    if (!this.repertoire?.id || group.songs.length) return;
    this.publishing.set(true);
    this.error.set('');
    try {
      const result = await firstValueFrom(this.service.setGroupPublication(
        this.repertoire.id, group.id, group.isPublished !== true
      ));
      group.isPublished = result.isPublished;
      this.feedback.set(result.message);
    } catch (error) {
      this.error.set((error as { error?: { error?: string } })?.error?.error || 'Não foi possível alterar a publicação do agrupamento.');
    } finally {
      this.publishing.set(false);
    }
  }

  insertLibrarySong(payload: { song: LibrarySong; groupId: string }): void {
    const group = this.groups.find(item => item.id === payload.groupId);
    if (!group) return;
    group.songs.push({
      id: this.createId(),
      title: payload.song.title,
      credit: payload.song.credit || '',
      tone: payload.song.tone || '',
      arranger: payload.song.arranger || '',
      notes: payload.song.notes || '',
      url: payload.song.url || '',
      excludeFromNumbering: false
    });
    this.feedback.set('Música inserida no agrupamento. Salve o repertório para confirmar.');
  }

  cancel(): void {
    this.cancelled.emit();
  }

  songNumber(groupIndex: number, songIndex: number): string {
    let sequence = 0;
    for (let i = 0; i <= groupIndex; i++) {
      for (let j = 0; j < this.groups[i].songs.length; j++) {
        const song = this.groups[i].songs[j];
        if (song.excludeFromNumbering !== true) sequence++;
        if (i === groupIndex && j === songIndex) {
          return song.excludeFromNumbering === true ? '' : `${sequence}. `;
        }
      }
    }
    return '';
  }
}
