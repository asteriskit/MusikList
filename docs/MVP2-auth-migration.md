# MVP2 — Migração de autenticação para Angular

## Contratos preservados

### Better Auth
- Endpoint base: `/api/auth` (Vercel Function `api/auth/[...all].js`).
- Cliente atual: Better Auth 1.7.12 com plugin `twoFactorClient()`.
- Servidor: `src/server/auth.js`, com `emailAndPassword`, plugin `twoFactor` e envio de OTP por Resend.
- Sessão por cookie; o cliente deve enviar credenciais com `credentials: include`.

### Fluxo de login
1. `signIn.email({ email, password, rememberMe: true })`.
2. Confirmar `data.twoFactorRedirect === true`.
3. `twoFactor.sendOtp({ trustDevice: false })`.
4. `twoFactor.verifyOtp({ code, trustDevice: false })`.
5. Validar autorização em `GET /api/admin/me`.
6. Somente após resposta 200 entrar na área administrativa.

### Autorização administrativa
`GET /api/admin/me`:
- 200: `{ isAdmin: true, userId, email }`.
- 401: sessão ausente.
- 403: segundo fator desabilitado ou usuário sem acesso administrativo.
- 503: falha de validação no servidor.

O guard Angular é apenas proteção de navegação. A API continua sendo a autoridade de autorização; as demais Vercel Functions administrativas também verificam sessão, 2FA e `public.app_admins`.

### Recuperação de senha
- Solicitação: `requestPasswordReset({ email, redirectTo })`.
- Redefinição: `resetPassword({ token, newPassword })`.
- O servidor atual envia o link para `/reset-password.html?token=...`. A página antiga permanece preservada; não alterar esse destino antes da etapa de roteamento/entrega da aplicação Angular.

## Implementação Angular nesta branch
- `AuthService`: cliente Better Auth centralizado e validação administrativa.
- `LoginComponent`: login, OTP, cadastro e solicitação de redefinição.
- `ResetPasswordComponent`: validação de token e atualização de senha.
- `adminAccessGuard`: valida a autorização via endpoint do servidor.
- Rotas `/login`, `/reset-password` e `/admin` ligadas aos componentes.

## Limites e validação pendente
- Nenhum endpoint, configuração Better Auth, e-mail, banco ou migration foi alterado.
- Páginas legadas continuam disponíveis.
- O `package-lock.json` ainda precisa ser regenerado para refletir Angular.
- Executar `npm install`, `npm test` e `npm run build:angular` em ambiente com acesso ao npm antes de validar a implementação.
- Testar login, envio/validação OTP, usuário sem permissão, sessão expirada e redefinição de senha no ambiente local.
- Não gerar Preview/deployment sem autorização explícita.
