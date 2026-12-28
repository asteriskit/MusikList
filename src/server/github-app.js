import { createPrivateKey } from "node:crypto";
import { SignJWT } from "jose";

const GITHUB_API = "https://api.github.com";
const REPOSITORY = "asteriskit/MusikList";
const FILE_PATH = "initial-message.json";

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Configuração ausente: ${name}`);
  return value;
}

async function githubRequest(url, token, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.headers || {})
    }
  });

  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    const error = new Error(detail.message || "Falha na comunicação com o GitHub.");
    error.status = response.status;
    throw error;
  }

  return response.status === 204 ? null : response.json();
}

async function createInstallationToken() {
  const appId = requiredEnv("GITHUB_APP_ID");
  const installationId = requiredEnv("GITHUB_APP_INSTALLATION_ID");
  const privateKeyPem = requiredEnv("GITHUB_APP_PRIVATE_KEY").replace(/\\n/g, "\n");
  const privateKey = createPrivateKey(privateKeyPem);
  const now = Math.floor(Date.now() / 1000);

  const jwt = await new SignJWT({})
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(appId)
    .setIssuedAt(now - 60)
    .setExpirationTime(now + 540)
    .sign(privateKey);

  const installation = await fetch(
    `${GITHUB_API}/app/installations/${encodeURIComponent(installationId)}/access_tokens`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${jwt}`,
        "X-GitHub-Api-Version": "2022-11-28"
      }
    }
  );

  const payload = await installation.json().catch(() => ({}));
  if (!installation.ok || !payload.token) {
    const error = new Error(payload.message || "Não foi possível obter o token de instalação.");
    error.status = installation.status;
    throw error;
  }

  return payload.token;
}

export async function publishInitialMessage({ cabecalho, titulo, descricao, ativo }) {
  const fields = { cabecalho, titulo, descricao };
  if (Object.values(fields).some((value) => typeof value !== "string" || value.length > 1000)) {
    throw new Error("Cabeçalho, título e descrição devem ser textos de até 1.000 caracteres cada.");
  }
  if (typeof ativo !== "boolean") {
    throw new Error("O campo ativo deve ser booleano.");
  }

  if (process.env.VERCEL_ENV !== "preview") {
    const error = new Error("A publicação está habilitada somente no ambiente Preview.");
    error.status = 403;
    throw error;
  }

  const branch = process.env.VERCEL_GIT_COMMIT_REF;
  if (!branch) throw new Error("Não foi possível identificar a branch deste Preview.");

  const token = await createInstallationToken();
  const fileUrl = `${GITHUB_API}/repos/${REPOSITORY}/contents/${FILE_PATH}`;
  const query = `?ref=${encodeURIComponent(branch)}`;

  let currentFile = null;
  const currentResponse = await fetch(fileUrl + query, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28"
    }
  });

  if (currentResponse.ok) {
    currentFile = await currentResponse.json();
  } else if (currentResponse.status !== 404) {
    const detail = await currentResponse.json().catch(() => ({}));
    const error = new Error(detail.message || "Não foi possível consultar o JSON atual.");
    error.status = currentResponse.status;
    throw error;
  }

  const document = {
    cabecalho: cabecalho.trim(),
    titulo: titulo.trim(),
    descricao: descricao.trim(),
    ativo,
    atualizadoEm: new Date().toISOString()
  };

  const payload = {
    message: "chore: atualizar mensagem inicial",
    content: Buffer.from(JSON.stringify(document, null, 2) + "\n", "utf8").toString("base64"),
    branch
  };
  if (currentFile?.sha) payload.sha = currentFile.sha;

  const result = await githubRequest(fileUrl, token, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  return {
    branch,
    path: FILE_PATH,
    commit: result.commit?.sha || null
  };
}
