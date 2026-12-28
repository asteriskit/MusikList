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
const forgotPasswordWrap = document.querySelector("#forgot-password-wrap");
const feedback = document.querySelector("#login-feedback");
const switchButton = document.querySelector("#login-switch");
const title = document.querySelector("#login-title");
const description = document.querySelector("#login-description");

function showMessage(message, kind = "info") {
  feedback.textContent = message;
  feedback.dataset.kind = kind;
}
function setBusy(form, busy) {
  form.querySelector('button[type="submit"]').disabled = busy;
}
switchButton.addEventListener("click", () => showSignup(loginForm.hidden === false));

function showSignup(enabled) {
  loginForm.hidden = enabled;
  signupForm.hidden = !enabled;
  resetRequestForm.hidden = true;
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

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setBusy(loginForm, true);
  showMessage("Validando acesso...");
  try {
    const { getAuthClient, checkAdmin } = await loadAuthModule();
    const auth = await getAuthClient();
    await auth.signIn.email({
      email: loginForm.elements.email.value.trim(),
      password: loginForm.elements.password.value,
      rememberMe: true
    });
    const response = await checkAdmin();
    if (response.status === 403) {
      showMessage("Conta autenticada, mas ainda sem permissão administrativa. Solicite a liberação do administrador.", "error");
      return;
    }
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error || "Falha ao validar a permissão administrativa.");
    }
    window.location.replace("./admin.html");
  } catch (error) {
    showMessage(error.message || "Não foi possível entrar. Verifique e-mail e senha.", "error");
  } finally {
    setBusy(loginForm, false);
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
    const userId = result?.data?.user?.id || result?.data?.id;
    signupForm.reset();
    showSignup(false);
    showMessage(userId
      ? "Conta criada. ID do usuário: " + userId + ". Guarde esse ID para liberar o acesso administrativo no Neon."
      : "Conta criada. Libere o usuário na tabela app_admins do Neon antes de entrar.");
  } catch (error) {
    showMessage(error.message || "Não foi possível criar a conta.", "error");
  } finally {
    setBusy(signupForm, false);
  }
});

if (new URLSearchParams(window.location.search).get("error") === "not-admin") {
  showMessage("Sua conta não está autorizada para acessar a administração.", "error");
}
