import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface SitePalette {
  primaria?: string;
  secundaria?: string;
  fundo?: string;
  destaque?: string;
  texto?: string;
}

export interface HomeConfig {
  ativo?: boolean;
  cabecalho?: string;
  titulo?: string;
  descricao?: string;
  cores?: SitePalette;
}

export interface PublicEventSummary {
  id: string;
  title: string;
  eventDate?: string | null;
  eventStartDate?: string | null;
  eventEndDate?: string | null;
  groupCount?: number;
  songCount?: number;
  groups?: Array<{ songs?: unknown[] }>;
}

export interface PublicHomeResponse {
  config?: HomeConfig;
  events?: PublicEventSummary[];
}

export interface PublicSong {
  title?: string;
  url?: string;
  displayNumber?: string | number | null;
  credit?: string;
  tone?: string;
  arranger?: string;
  notes?: string;
}

export interface PublicEventGroup {
  name: string;
  songs: PublicSong[];
}

export interface PublicEvent {
  id: string;
  title: string;
  eventDate?: string | null;
  eventStartDate?: string | null;
  eventEndDate?: string | null;
  publishedAt?: string | null;
  groups: PublicEventGroup[];
}

@Injectable({ providedIn: 'root' })
export class PublicDataService {
  private readonly http = inject(HttpClient);

  getHome(): Observable<PublicHomeResponse> {
    return this.http.get<PublicHomeResponse>('/api/public-home');
  }

  getEvent(id: string): Observable<{ event: PublicEvent }> {
    return this.http.get<{ event: PublicEvent }>('/api/events', {
      params: { id },
      headers: { 'Cache-Control': 'no-cache' }
    });
  }
}
