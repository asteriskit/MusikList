import { createAuthClient } from "@neon/auth";

let authPromise;

export async function getAuthClient() {
  if (!authPromise) {
    authPromise = (async () => {
      const response = await fetch("/api/auth-config", { cache: "no-store" });
      const config = await response.json();
      if (!response.ok || !config.authUrl) {
        throw new Error(config.error || "Autenticação não configurada no ambiente.");
      }
      return createAuthClient(config.authUrl);
    })();
  }
  return authPromise;
}

export async function getAccessToken() {
  const auth = await getAuthClient();
  const result = await auth.token();
  const token = result?.data?.token;
  if (!token) throw new Error("Não foi possível obter o token da sessão.");
  return token;
}

export async function checkAdmin() {
  const token = await getAccessToken();
  return fetch("/api/admin/me", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store"
  });
}

export async function signOut() {
  const auth = await getAuthClient();
  await auth.signOut();
}

export async function requireAdmin() {
  const auth = await getAuthClient();
  const sessionResult = await auth.getSession();
  const session = sessionResult?.data?.session;
  if (!session) {
    window.location.replace("./login.html");
    return false;
  }

  const response = await checkAdmin();
  if (response.status === 401) {
    window.location.replace("./login.html");
    return;
  }
  if (response.status === 403) {
    window.location.replace("./login.html?error=not-admin");
    return false;
  }
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    document.body.replaceChildren();
    const message = document.createElement("p");
    message.textContent = detail.error || "Não foi possível validar o acesso administrativo.";
    message.className = "login-message";
    document.body.append(message);
    throw new Error(message.textContent);
  }
  window.adminSession = sessionResult.data;
  return true;
}
