import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AdminSong {
  id: string;
  title: string;
  credit?: string;
  tone?: string;
  arranger?: string;
  notes?: string;
  url?: string;
  excludeFromNumbering?: boolean;
}

export interface AdminGroup {
  id: string;
  name: string;
  isPublished?: boolean;
  songs: AdminSong[];
}

export interface AdminRepertoire {
  id: string;
  title: string;
  eventDate?: string;
  eventStartDate?: string;
  eventEndDate?: string;
  savedAt: string;
  isPublished?: boolean;
  publishedAt?: string | null;
  groups: AdminGroup[];
}

interface RepertoireListResponse {
  repertoires: AdminRepertoire[];
}

interface SaveRepertoireResponse {
  ok: boolean;
  repertoire: AdminRepertoire;
}

@Injectable({ providedIn: 'root' })
export class RepertoireAdminService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = '/api/repertoires';

  list(): Observable<RepertoireListResponse> {
    return this.http.get<RepertoireListResponse>(this.endpoint, {
      headers: { 'Cache-Control': 'no-cache' }
    });
  }

  save(repertoire: AdminRepertoire): Observable<SaveRepertoireResponse> {
    return this.http.post<SaveRepertoireResponse>(this.endpoint, {
      action: 'save',
      repertoire
    });
  }

  delete(id: string): Observable<{ ok: boolean; deleted: boolean }> {
    return this.http.post<{ ok: boolean; deleted: boolean }>(this.endpoint, {
      action: 'delete',
      id
    });
  }
}
