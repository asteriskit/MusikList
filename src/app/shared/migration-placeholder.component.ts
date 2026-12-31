import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'ah-migration-placeholder',
  standalone: true,
  templateUrl: './migration-placeholder.component.html',
  styleUrl: './migration-placeholder.component.css'
})
export class MigrationPlaceholderComponent {
  private readonly route = inject(ActivatedRoute);
  readonly title = this.route.snapshot.data['title'] as string ?? 'Área em migração';
}
