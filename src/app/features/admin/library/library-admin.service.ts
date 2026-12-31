import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface LibrarySong {
  id: string;
  title: string;
  credit: string;
  tone?: string;
  arranger?: string;
  notes?: string;
  url: string;
  created_at?: string;
  updated_at?: string;
}

interface LibraryResponse { songs: LibrarySong[]; }

@Injectable({ providedIn: 'root' })
export class LibraryAdminService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = '/api/songs';

  list(): Observable<LibraryResponse> {
    return this.http.get<LibraryResponse>(this.endpoint, {
      headers: { 'Cache-Control': 'no-cache' }
    });
  }

  update(song: LibrarySong): Observable<LibraryResponse> {
    return this.http.patch<LibraryResponse>(this.endpoint, { song });
  }
}
