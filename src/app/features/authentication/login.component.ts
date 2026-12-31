import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

type LoginMode = 'login' | 'signup' | 'otp' | 'forgot';

@Component({
  selector: 'ah-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="auth-panel">
      <p class="eyebrow">ÁREA RESTRITA</p>
      <h1>{{ heading }}</h1>
      <p class="description">{{ description }}</p>

      @if (mode === 'login') {
        <form [formGroup]="loginForm" (ngSubmit)="submitLogin()">
          <label>E-mail<input type="email" formControlName="email" autocomplete="username"></label>
          <label>Senha<input type="password" formControlName="password" autocomplete="current-password"></label>
          <button class="primary" type="submit" [disabled]="busy || loginForm.invalid">{{ busy ? 'Validando...' : 'Entrar' }}</button>
          <button class="text-button" type="button" (click)="setMode('forgot')">Esqueci minha senha</button>
          <button class="text-button" type="button" (click)="setMode('signup')">Primeiro acesso? Criar conta</button>
        </form>
      }

      @if (mode === 'signup') {
        <form [formGroup]="signupForm" (ngSubmit)="submitSignup()">
          <label>Nome<input formControlName="name" autocomplete="name"></label>
          <label>E-mail<input type="email" formControlName="email" autocomplete="email"></label>
          <label>Senha<input type="password" formControlName="password" autocomplete="new-password"></label>
          <button class="primary" type="submit" [disabled]="busy || signupForm.invalid">{{ busy ? 'Criando...' : 'Criar conta' }}</button>
          <button class="text-button" type="button" (click)="setMode('login')">Voltar ao login</button>
        </form>
      }

      @if (mode === 'otp') {
        <form [formGroup]="otpForm" (ngSubmit)="submitOtp()">
          <label>Código de segurança<input formControlName="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
          <button class="primary" type="submit" [disabled]="busy || otpForm.invalid">{{ busy ? 'Validando...' : 'Validar código' }}</button>
          <button class="text-button" type="button" (click)="resendOtp()" [disabled]="busy">Reenviar código</button>
          <button class="text-button" type="button" (click)="backToLogin()">Voltar</button>
        </form>
      }

      @if (mode === 'forgot') {
        <form [formGroup]="forgotForm" (ngSubmit)="submitPasswordResetRequest()">
          <label>E-mail<input type="email" formControlName="email" autocomplete="email"></label>
          <button class="primary" type="submit" [disabled]="busy || forgotForm.invalid">{{ busy ? 'Enviando...' : 'Enviar link de redefinição' }}</button>
          <button class="text-button" type="button" (click)="setMode('login')">Voltar ao login</button>
        </form>
      }

      <p class="feedback" role="status" aria-live="polite" [attr.data-kind]="feedbackKind">{{ feedback }}</p>
    </section>
  `,
  styles: [`
    .auth-panel{width:min(100%,440px);margin:0 auto;padding:clamp(24px,5vw,40px);border:1px solid #e3e6df;border-radius:14px;background:#fff;box-shadow:0 12px 36px #1b30200a}
    .eyebrow{margin:0 0 12px;color:#8a754a;font-size:10px;font-weight:800;letter-spacing:1.7px}
    h1{margin:0;color:#21372b;font-family:Georgia,serif;font-size:32px;font-weight:500}
    .description{color:#69756c;line-height:1.6}
    form{display:grid;gap:16px;margin-top:24px}
    label{display:grid;gap:7px;color:#35453a;font-size:13px;font-weight:600}
    input{width:100%;padding:12px;border:1px solid #d9dfd8;border-radius:7px;background:#fff;color:#21372b}
    .primary{padding:13px;border:0;border-radius:7px;background:#173c2e;color:#fff;font-weight:700;cursor:pointer}
    .primary:disabled{opacity:.55;cursor:wait}
    .text-button{justify-self:center;border:0;background:transparent;color:#536b5c;font-size:13px;cursor:pointer}
    .feedback{min-height:24px;margin:18px 0 0;color:#536b5c;font-size:13px;line-height:1.5}
    .feedback[data-kind="error"]{color:#a33b32}
  `]
})
export class LoginComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  mode: LoginMode = 'login';
  busy = false;
  feedback = '';
  feedbackKind: 'info' | 'error' = 'info';
  private pendingEmail = '';

  constructor() {
    if (this.route.snapshot.queryParamMap.get('error') === 'not-admin') {
      this.feedback = 'Sua conta não está autorizada para acessar a administração.';
      this.feedbackKind = 'error';
    }
  }

  readonly loginForm = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });
  readonly signupForm = this.formBuilder.nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });
  readonly otpForm = this.formBuilder.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^[0-9]{6}$/)]]
  });
  readonly forgotForm = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]]
  });

  get heading(): string {
    return ({login:'Acesso administrativo',signup:'Criar conta',otp:'Verificação por e-mail',forgot:'Redefinir senha'})[this.mode];
  }

  get description(): string {
    if (this.mode === 'otp') return `Enviamos um código para ${this.pendingEmail}. Ele expira em 5 minutos.`;
    if (this.mode === 'signup') return 'Crie sua conta. O acesso administrativo será liberado separadamente.';
    if (this.mode === 'forgot') return 'Informe seu e-mail para receber o link de redefinição.';
    return 'Entre com seu e-mail e senha para acessar a administração.';
  }

  setMode(mode: LoginMode): void {
    this.mode = mode;
    this.feedback = '';
    if (mode === 'forgot') this.forgotForm.controls.email.setValue(this.loginForm.controls.email.value);
  }

  async submitLogin(): Promise<void> {
    if (this.loginForm.invalid || this.busy) return;
    this.busy = true;
    this.showMessage('Validando e-mail e senha...');
    try {
      const { email, password } = this.loginForm.getRawValue();
      const result = await this.auth.signIn(email.trim(), password);
      if (result.error) throw new Error(result.error.message || 'E-mail ou senha inválidos.');
      if (result.data?.twoFactorRedirect !== true) {
        await this.auth.signOut();
        throw new Error('A conta não está configurada para autenticação em dois fatores. Solicite suporte.');
      }
      this.pendingEmail = email.trim();
      const sent = await this.auth.sendOtp();
      if (sent.error) throw new Error(sent.error.message || 'Não foi possível enviar o código.');
      this.setMode('otp');
      this.showMessage('Informe o código recebido por e-mail.');
    } catch (error) {
      this.showError(error);
    } finally {
      this.busy = false;
    }
  }

  async submitOtp(): Promise<void> {
    if (this.otpForm.invalid || this.busy) return;
    this.busy = true;
    this.showMessage('Validando código...');
    try {
      const result = await this.auth.verifyOtp(this.otpForm.controls.code.value.trim());
      if (result.error) throw new Error(result.error.message || 'Código inválido ou expirado.');
      await this.auth.checkAdmin();
      await this.router.navigateByUrl('/admin');
    } catch (error) {
      this.showError(error);
    } finally {
      this.busy = false;
    }
  }

  async resendOtp(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const result = await this.auth.sendOtp();
      if (result.error) throw new Error(result.error.message || 'Não foi possível reenviar o código.');
      this.showMessage(`Novo código enviado para ${this.pendingEmail}.`);
    } catch (error) {
      this.showError(error);
    } finally {
      this.busy = false;
    }
  }

  async submitSignup(): Promise<void> {
    if (this.signupForm.invalid || this.busy) return;
    this.busy = true;
    try {
      const { name, email, password } = this.signupForm.getRawValue();
      const result = await this.auth.signUp(name.trim(), email.trim(), password);
      if (result.error) throw new Error(result.error.message || 'Não foi possível criar a conta.');
      await this.auth.signOut();
      this.setMode('login');
      this.showMessage('Conta criada. Solicite a liberação administrativa para acessar.');
    } catch (error) {
      this.showError(error);
    } finally {
      this.busy = false;
    }
  }

  async submitPasswordResetRequest(): Promise<void> {
    if (this.forgotForm.invalid || this.busy) return;
    this.busy = true;
    try {
      const email = this.forgotForm.controls.email.value.trim();
      const redirectTo = new URL('/reset-password', window.location.origin).toString();
      const result = await this.auth.requestPasswordReset(email, redirectTo);
      if (result.error) throw new Error(result.error.message || 'Não foi possível solicitar a redefinição.');
      this.showMessage('Se o endereço estiver cadastrado, você receberá um e-mail com o link.');
    } catch (error) {
      this.showError(error);
    } finally {
      this.busy = false;
    }
  }

  async backToLogin(): Promise<void> {
    await this.auth.signOut();
    this.setMode('login');
  }

  private showMessage(message: string): void {
    this.feedback = message;
    this.feedbackKind = 'info';
  }

  private showError(error: unknown): void {
    this.feedback = error instanceof Error ? error.message : 'Ocorreu um erro inesperado.';
    this.feedbackKind = 'error';
  }
}
