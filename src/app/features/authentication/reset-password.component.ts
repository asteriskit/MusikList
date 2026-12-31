import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'ah-reset-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.css'
})
export class ResetPasswordComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  readonly token = this.route.snapshot.queryParamMap.get('token');
  readonly form = this.formBuilder.nonNullable.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmation: ['', Validators.required]
  });
  busy = false;
  feedback = this.token ? '' : 'Link inválido ou incompleto. Solicite uma nova redefinição.';

  async submit(): Promise<void> {
    if (!this.token || this.form.invalid || this.busy) return;
    const { password, confirmation } = this.form.getRawValue();
    if (password !== confirmation) {
      this.feedback = 'As senhas não coincidem.';
      return;
    }
    this.busy = true;
    this.feedback = 'Atualizando senha...';
    try {
      const result = await this.auth.resetPassword(this.token, password);
      if (result.error) throw new Error(result.error.message || 'Não foi possível redefinir a senha.');
      this.form.reset();
      this.feedback = 'Senha alterada. Você já pode entrar com a nova senha.';
    } catch (error) {
      this.feedback = error instanceof Error ? error.message : 'Não foi possível redefinir a senha.';
    } finally {
      this.busy = false;
    }
  }
}
