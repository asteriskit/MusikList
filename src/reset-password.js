import { createAuthClient } from "@neon/auth";

const form = document.querySelector("#reset-password-form");
const feedback = document.querySelector("#reset-feedback");
const token = new URLSearchParams(window.location.search).get("token");

function showMessage(message, kind = "info") {
  feedback.textContent = message;
  feedback.dataset.kind = kind;
}

if (!token) {
  form.hidden = true;
  showMessage("Link inválido ou incompleto. Solicite uma nova redefinição de senha.", "error");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = form.elements.password.value;
  const confirmation = form.elements.confirmation.value;
  if (password !== confirmation) {
    showMessage("As senhas não coincidem.", "error");
    return;
  }

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  showMessage("Atualizando senha...");
  try {
    const configResponse = await fetch("/api/auth-config", { cache: "no-store" });
    const config = await configResponse.json();
    if (!configResponse.ok || !config.authUrl) {
      throw new Error(config.error || "Autenticação indisponível.");
    }
    const auth = createAuthClient(config.authUrl);
    const result = await auth.resetPassword({ newPassword: password, token });
    if (result?.error) throw new Error(result.error.message || "Não foi possível redefinir a senha.");
    form.reset();
    form.hidden = true;
    showMessage("Senha alterada. Você já pode entrar com a nova senha.");
  } catch (error) {
    showMessage(error.message || "Não foi possível redefinir a senha. Solicite um novo link.", "error");
  } finally {
    button.disabled = false;
  }
});
