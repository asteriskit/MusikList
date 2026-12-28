let authModulePromise;

function loadAuthModule() {
  if (!authModulePromise) {
    authModulePromise = import("./auth.js").catch(() => {
      authModulePromise = null;
      throw new Error("Não foi possível carregar a autenticação. Verifique a conexão e tente novamente.");
    });
  }
  return authModulePromise;
}

const loginForm = document.querySelector("#login-form");
const signupForm = document.querySelector("#signup-form");
const resetRequestForm = document.querySelector("#reset-request-form");
const otpForm = document.querySelector("#otp-form");
const forgotPasswordWrap = document.querySelector("#forgot-password-wrap");
const feedback = document.querySelector("#login-feedback");
const switchButton = document.querySelector("#login-switch");
const title = document.querySelector("#login-title");
const description = document.querySelector("#login-description");
let pendingEmail = "";

function showMessage(message, kind = "info") {
  feedback.textContent = message;
  feedback.dataset.kind = kind;
}
function setBusy(form, busy) {
  const button = form.querySelector('button[type="submit"]');
  if (button) button.disabled = busy;
}
switchButton.addEventListener("click", () => showSignup(loginForm.hidden === false));

function showSignup(enabled) {
  loginForm.hidden = enabled;
  signupForm.hidden = !enabled;
  resetRequestForm.hidden = true;
  otpForm.hidden = true;
  forgotPasswordWrap.hidden = enabled;
  title.textContent = enabled ? "Criar conta" : "Acesso administrativo";
  description.textContent = enabled
    ? "Crie sua conta. O acesso administrativo será liberado separadamente."
    : "Entre com seu e-mail e senha para acessar a administração.";
  switchButton.textContent = enabled ? "Já tenho uma conta. Entrar" : "Primeiro acesso? Criar conta";
  feedback.textContent = "";
}

document.querySelector("#forgot-password-open").addEventListener("click", () => {
  loginForm.hidden = true;
  signupForm.hidden = true;
  otpForm.hidden = true;
  resetRequestForm.hidden = false;
  forgotPasswordWrap.hidden = true;
  title.textContent = "Redefinir senha";
  description.textContent = "Informe seu e-mail para receber o link de redefinição.";
  resetRequestForm.elements.email.value = loginForm.elements.email.value.trim();
  feedback.textContent = "";
});

document.querySelector("#reset-request-back").addEventListener("click", () => {
  resetRequestForm.hidden = true;
  loginForm.hidden = false;
  forgotPasswordWrap.hidden = false;
  title.textContent = "Acesso administrativo";
  description.textContent = "Entre com seu e-mail e senha para acessar a administração.";
  feedback.textContent = "";
});

resetRequestForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setBusy(resetRequestForm, true);
  showMessage("Solicitando envio do e-mail...");
  try {
    const { getAuthClient } = await loadAuthModule();
    const auth = await getAuthClient();
    const result = await auth.requestPasswordReset({
      email: resetRequestForm.elements.email.value.trim(),
      redirectTo: new URL("./reset-password.html", window.location.href).toString()
    });
    if (result?.error) throw new Error(result.error.message || "Não foi possível solicitar a redefinição.");
    showMessage("Se o endereço estiver cadastrado, você receberá um e-mail com o link para redefinir a senha.");
  } catch (error) {
    showMessage(error.message || "Não foi possível solicitar a redefinição.", "error");
  } finally {
    setBusy(resetRequestForm, false);
  }
});

function returnToLogin() {
  otpForm.hidden = true;
  loginForm.hidden = false;
  forgotPasswordWrap.hidden = false;
  switchButton.hidden = false;
  title.textContent = "Acesso administrativo";
  description.textContent = "Entre com seu e-mail e senha para acessar a administração.";
}

async function finishAdminLogin(auth) {
  const response = await (await loadAuthModule()).checkAdmin();
  if (response.status === 403) {
    await auth.signOut();
    returnToLogin();
    showMessage("Conta autenticada, mas sem permissão administrativa. Solicite a liberação ao administrador.", "error");
    return;
  }
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Falha ao validar a permissão administrativa.");
  }
  window.location.replace("./admin.html");
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setBusy(loginForm, true);
  showMessage("Validando e-mail e senha...");
  let authStage = "inicialização";
  try {
    const { getAuthClient } = await loadAuthModule();
    const auth = await getAuthClient();
    authStage = "signIn.email";
    const result = await auth.signIn.email({
      email: loginForm.elements.email.value.trim(),
      password: loginForm.elements.password.value,
      rememberMe: true
    });
    if (result?.error) throw new Error(result.error.message || "E-mail ou senha inválidos.");

    if (result?.data?.twoFactorRedirect === true) {
      pendingEmail = loginForm.elements.email.value.trim();
      loginForm.hidden = true;
      signupForm.hidden = true;
      resetRequestForm.hidden = true;
      otpForm.hidden = false;
      forgotPasswordWrap.hidden = true;
      switchButton.hidden = true;
      title.textContent = "Verificação por e-mail";
      description.textContent = "Enviamos um código de segurança para " + pendingEmail + ".";
      authStage = "twoFactor.sendOtp";
      const sent = await auth.twoFactor.sendOtp({ trustDevice: false });
      if (sent?.error) throw new Error(sent.error.message || "Não foi possível enviar o código.");
      showMessage("Informe o código recebido por e-mail. Ele expira em 5 minutos.");
      otpForm.elements.code.focus();
      return;
    }

    await auth.signOut();
    throw new Error("A conta ainda não está configurada para autenticação em dois fatores. Solicite suporte.");
  } catch (error) {
    showMessage("Falha em " + authStage + ": " + (error.message || "erro não identificado."), "error");
  } finally {
    setBusy(loginForm, false);
  }
});

otpForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setBusy(otpForm, true);
  showMessage("Validando código...");
  try {
    const { getAuthClient } = await loadAuthModule();
    const auth = await getAuthClient();
    const result = await auth.twoFactor.verifyOtp({
      code: otpForm.elements.code.value.trim(),
      trustDevice: false
    });
    if (result?.error) throw new Error(result.error.message || "Código inválido ou expirado.");
    await finishAdminLogin(auth);
  } catch (error) {
    showMessage(error.message || "Não foi possível validar o código.", "error");
  } finally {
    setBusy(otpForm, false);
  }
});

document.querySelector("#otp-back").addEventListener("click", async () => {
  const { getAuthClient } = await loadAuthModule();
  const auth = await getAuthClient();
  await auth.signOut();
  returnToLogin();
  showMessage("");
});

document.querySelector("#otp-resend").addEventListener("click", async () => {
  const button = document.querySelector("#otp-resend");
  button.disabled = true;
  try {
    const { getAuthClient } = await loadAuthModule();
    const auth = await getAuthClient();
    const result = await auth.twoFactor.sendOtp({ trustDevice: false });
    if (result?.error) throw new Error(result.error.message || "Não foi possível reenviar o código.");
    showMessage("Novo código enviado para " + pendingEmail + ".");
  } catch (error) {
    showMessage(error.message || "Não foi possível reenviar o código.", "error");
  } finally {
    button.disabled = false;
  }
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setBusy(signupForm, true);
  showMessage("Criando conta...");
  try {
    const { getAuthClient } = await loadAuthModule();
    const auth = await getAuthClient();
    const result = await auth.signUp.email({
      name: signupForm.elements.name.value.trim(),
      email: signupForm.elements.email.value.trim(),
      password: signupForm.elements.password.value
    });
    if (result?.error) throw new Error(result.error.message || "Não foi possível criar a conta.");
    const userId = result?.data?.user?.id || result?.data?.id;
    await auth.signOut();
    signupForm.reset();
    showSignup(false);
    showMessage(userId
      ? "Conta criada e segundo fator configurado. ID: " + userId + ". Solicite a liberação administrativa para acessar."
      : "Conta criada. O segundo fator será obrigatório no próximo login. Solicite a liberação administrativa.");
  } catch (error) {
    showMessage(error.message || "Não foi possível criar a conta.", "error");
  } finally {
    setBusy(signupForm, false);
  }
});

if (new URLSearchParams(window.location.search).get("error") === "not-admin") {
  showMessage("Sua conta não está autorizada para acessar a administração.", "error");
}
