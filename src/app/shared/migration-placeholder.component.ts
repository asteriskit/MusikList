import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'ah-migration-placeholder',
  standalone: true,
  template: `
    <section class="migration-panel">
      <p class="eyebrow">MVP 2 · MIGRAÇÃO</p>
      <h1>{{ title }}</h1>
      <p>Esta área será migrada para Angular preservando as regras e os serviços existentes.</p>
      <p class="status">A fundação técnica está preparada. A funcionalidade original continua disponível na versão atual.</p>
    </section>
  `,
  styles: [`
    .migration-panel{padding:clamp(24px,5vw,48px);border:1px solid #e3e6df;border-radius:14px;background:#fff;box-shadow:0 12px 36px #1b30200a}
    .eyebrow{margin:0 0 12px;color:#8a754a;font-size:10px;font-weight:800;letter-spacing:1.7px}
    h1{margin:0;color:#21372b;font-family:Georgia,serif;font-size:clamp(28px,4vw,40px);font-weight:500}
    p{color:#69756c;line-height:1.65}
    .status{margin-top:28px;padding:14px;border-radius:8px;background:#f2f5f0;font-size:13px}
  `]
})
export class MigrationPlaceholderComponent {
  private readonly route = inject(ActivatedRoute);
  readonly title = this.route.snapshot.data['title'] as string ?? 'Área em migração';
}
