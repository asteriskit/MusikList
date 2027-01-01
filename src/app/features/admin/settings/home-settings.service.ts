import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface HomeHeroConfig {
  ativo: boolean;
  cabecalho: string;
  titulo: string;
  descricao: string;
  cores: {
    fundo: string;
    cabecalho: string;
    titulo: string;
    descricao: string;
    detalhe: string;
  };
  atualizadoEm?: string;
}

@Injectable({ providedIn: 'root' })
export class HomeSettingsService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = '/api/initial-message';

  get(): Observable<HomeHeroConfig> {
    return this.http.get<HomeHeroConfig>(this.endpoint, {
      headers: { 'Cache-Control': 'no-cache' }
    });
  }

  save(config: HomeHeroConfig): Observable<{ ok: boolean; message: string; config: HomeHeroConfig }> {
    return this.http.post<{ ok: boolean; message: string; config: HomeHeroConfig }>(this.endpoint, config);
  }
}
