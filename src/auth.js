import { createAuthClient } from "https://esm.sh/better-auth@1.7.12/client?bundle";
import { twoFactorClient } from "https://esm.sh/better-auth@1.7.12/client/plugins?bundle";

const authClient = createAuthClient({
  baseURL: window.location.origin,
  plugins: [twoFactorClient()]
});

export async function getAuthClient() {
  return authClient;
}

export async function checkAdmin() {
  return fetch("/api/admin/me", {
    method: "GET",
    credentials: "include",
    cache: "no-store"
  });
}

export async function signOut() {
  await authClient.signOut();
}

export async function requireAdmin() {
  const sessionResult = await authClient.getSession();
  const session = sessionResult?.data?.session;
  if (!session) {
    window.location.replace("./login.html");
    return false;
  }

  const response = await checkAdmin();
  if (response.status === 401) {
    window.location.replace("./login.html");
    return false;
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
