import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

type LoginMode = 'login' | 'signup' | 'otp' | 'forgot';

@Component({
  selector: 'ah-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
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
      const signInData = result.data as typeof result.data & { twoFactorRedirect?: boolean };
      if (signInData?.twoFactorRedirect !== true) {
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
