async function request(body) {
  const response = await fetch("/api/repertoires", {
    method: body ? "POST" : "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Falha na comunicação com o banco de dados.");
  return result;
}

export async function listRepertoires() {
  const result = await request();
  if (!Array.isArray(result.repertoires)) throw new Error("Resposta inválida do banco de dados.");
  return result.repertoires;
}

export async function saveRepertoire(repertoire) {
  const result = await request({ action: "save", repertoire });
  if (!result.repertoire) throw new Error("O banco não retornou o repertório salvo.");
  return result.repertoire;
}

export async function syncRepertoires(repertoires) {
  return request({ action: "sync", repertoires });
}

export async function replaceRepertoires(repertoires) {
  return request({ action: "replace", repertoires });
}

export async function deleteRepertoire(id) {
  return request({ action: "delete", id });
}
