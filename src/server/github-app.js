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

export async function getInitialMessage() {
  const branch = process.env.VERCEL_GIT_COMMIT_REF;
  if (!branch) throw new Error("Não foi possível identificar a branch deste ambiente.");
  const token = await createInstallationToken();
  const fileUrl = `${GITHUB_API}/repos/${REPOSITORY}/contents/${FILE_PATH}?ref=${encodeURIComponent(branch)}`;
  const file = await githubRequest(fileUrl, token);
  return JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
}

export async function publishInitialMessage({ cabecalho, titulo, descricao, ativo, cores }) {
  const fields = { cabecalho, titulo, descricao };
  if (Object.values(fields).some((value) => typeof value !== "string" || value.length > 1000)) {
    throw new Error("Cabeçalho, título e descrição devem ser textos de até 1.000 caracteres cada.");
  }
  if (typeof ativo !== "boolean") {
    throw new Error("O campo ativo deve ser booleano.");
  }
  const colorKeys = ["fundo", "cabecalho", "titulo", "descricao", "detalhe"];
  const safeColors = {};
  if (cores !== undefined && (!cores || typeof cores !== "object" || Array.isArray(cores))) throw new Error("Configuração de cores inválida.");
  for (const key of colorKeys) {
    const value = cores?.[key];
    if (value !== undefined && (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value))) throw new Error(`Cor inválida: ${key}.`);
    safeColors[key] = value || ({ fundo: "#102d25", cabecalho: "#d7bd83", titulo: "#ffffff", descricao: "#d5dfd8", detalhe: "#c7a96b" })[key];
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
    cores: safeColors,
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


const EVENTS_FILE_PATH = "events.json";

async function readEventsFile(branch, token) {
  const url = `${GITHUB_API}/repos/${REPOSITORY}/contents/${EVENTS_FILE_PATH}?ref=${encodeURIComponent(branch)}`;
  const file = await githubRequest(url, token);
  const parsed = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
  const events = Array.isArray(parsed) ? parsed : parsed.events;
  if (!Array.isArray(events)) throw new Error("O arquivo events.json possui uma estrutura inválida.");
  return { url: url.split("?")[0], sha: file.sha, events };
}

async function writeEventsFile(branch, token, current, events, message) {
  const document = { events };
  const result = await githubRequest(current.url, token, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      content: Buffer.from(JSON.stringify(document, null, 2) + "\\n", "utf8").toString("base64"),
      sha: current.sha,
      branch
    })
  });
  return { commit: result.commit?.sha || null, count: events.length };
}

function requirePreviewBranch() {
  if (process.env.VERCEL_ENV !== "preview") {
    const error = new Error("A publicação de eventos está habilitada somente no ambiente Preview.");
    error.status = 403;
    throw error;
  }
  const branch = process.env.VERCEL_GIT_COMMIT_REF;
  if (!branch) throw new Error("Não foi possível identificar a branch deste Preview.");
  return branch;
}

export async function getPublishedEvents() {
  const branch = process.env.VERCEL_GIT_COMMIT_REF;
  if (!branch) throw new Error("Não foi possível identificar a branch deste ambiente.");
  const token = await createInstallationToken();
  const current = await readEventsFile(branch, token);
  return current.events;
}

export async function publishEvent(event) {
  const branch = requirePreviewBranch();
  if (!event || typeof event !== "object" || Array.isArray(event)
    || typeof event.id !== "string" || !event.id.trim()
    || typeof event.title !== "string" || !event.title.trim()
    || !Array.isArray(event.groups) || !event.groups.length) {
    throw new Error("Salve um repertório válido antes de publicar.");
  }
  for (const group of event.groups) {
    if (!group || typeof group.name !== "string" || !Array.isArray(group.songs)) {
      throw new Error("O repertório contém um agrupamento inválido.");
    }
    if (group.songs.some(song => !song || typeof song.title !== "string" || !song.title.trim())) {
      throw new Error("O repertório contém uma música inválida.");
    }
  }

  const token = await createInstallationToken();
  const current = await readEventsFile(branch, token);
  const publishedAt = new Date().toISOString();
  const snapshot = JSON.parse(JSON.stringify({
    id: event.id,
    title: event.title.trim(),
    eventDate: event.eventDate || event.eventStartDate || "",
    eventStartDate: event.eventStartDate || event.eventDate || "",
    eventEndDate: event.eventEndDate || "",
    savedAt: event.savedAt || new Date().toISOString(),
    publishedAt,
    groups: event.groups
  }));
  const events = current.events.filter(item => String(item.id) !== String(snapshot.id));
  events.push(snapshot);
  return { branch, publishedAt, ...(await writeEventsFile(branch, token, current, events, "feat: publicar repertório " + snapshot.title)) };
}

export async function unpublishEvent(eventId) {
  const branch = requirePreviewBranch();
  if (typeof eventId !== "string" || !eventId.trim()) throw new Error("Identificador do evento inválido.");
  const token = await createInstallationToken();
  const current = await readEventsFile(branch, token);
  const events = current.events.filter(item => String(item.id) !== eventId);
  if (events.length === current.events.length) {
    return { branch, count: events.length, unchanged: true, commit: null };
  }
  return { branch, ...(await writeEventsFile(branch, token, current, events, "chore: despublicar repertório " + eventId)) };
}
