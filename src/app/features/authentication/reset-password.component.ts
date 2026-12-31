import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'ah-reset-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-panel">
      <p class="eyebrow">ÁREA RESTRITA</p>
      <h1>Redefinir senha</h1>
      <p class="description">Informe sua nova senha para recuperar o acesso.</p>
      @if (token) {
        <form [formGroup]="form" (ngSubmit)="submit()">
          <label>Nova senha<input type="password" formControlName="password" autocomplete="new-password"></label>
          <label>Confirmar nova senha<input type="password" formControlName="confirmation" autocomplete="new-password"></label>
          <button type="submit" [disabled]="busy || form.invalid">{{ busy ? 'Salvando...' : 'Salvar nova senha' }}</button>
        </form>
      }
      <p class="feedback" role="status" aria-live="polite">{{ feedback }}</p>
      <a routerLink="/login">Voltar ao login</a>
    </section>
  `,
  styles: [`
    .auth-panel{width:min(100%,440px);margin:0 auto;padding:clamp(24px,5vw,40px);border:1px solid #e3e6df;border-radius:14px;background:#fff}
    .eyebrow{color:#8a754a;font-size:10px;font-weight:800;letter-spacing:1.7px}
    h1{color:#21372b;font-family:Georgia,serif;font-size:32px;font-weight:500}
    .description,.feedback{color:#69756c;line-height:1.6}
    form{display:grid;gap:16px;margin:24px 0}
    label{display:grid;gap:7px;font-size:13px}
    input{padding:12px;border:1px solid #d9dfd8;border-radius:7px}
    button{padding:13px;border:0;border-radius:7px;background:#173c2e;color:#fff;font-weight:700}
    button:disabled{opacity:.55}
  `]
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
