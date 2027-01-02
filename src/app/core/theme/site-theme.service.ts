import { Injectable } from '@angular/core';

export interface SitePalette {
  primaria?: string; secundaria?: string; fundo?: string; destaque?: string; texto?: string;
}
const DEFAULT_PALETTE: Required<SitePalette> = {
  primaria: '#102d25', secundaria: '#315c49', fundo: '#f5f4ef', destaque: '#c7a96b', texto: '#173b30'
};

@Injectable({ providedIn: 'root' })
export class SiteThemeService {
  apply(palette?: SitePalette): void {
    const colors = { ...DEFAULT_PALETTE, ...(palette || {}) };
    const root = document.documentElement;
    root.style.setProperty('--site-primary', colors.primaria);
    root.style.setProperty('--site-secondary', colors.secundaria);
    root.style.setProperty('--site-background', colors.fundo);
    root.style.setProperty('--site-accent', colors.destaque);
    root.style.setProperty('--site-text', colors.texto);
    root.style.setProperty('--color-ahava-950', colors.primaria);
    root.style.setProperty('--color-ahava-900', colors.secundaria);
    root.style.setProperty('--color-ahava-700', colors.secundaria);
    root.style.setProperty('--color-ahava-500', colors.texto);
    root.style.setProperty('--color-ahava-gold', colors.destaque);
    root.style.setProperty('--color-ahava-paper', colors.fundo);
  }
}
