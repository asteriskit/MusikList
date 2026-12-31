async function request(body) {
  const response = await fetch("/api/songs", {
    method: body?.method || (body ? "POST" : "GET"),
    credentials: "same-origin",
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Falha na comunicação com a biblioteca.");
  if (!Array.isArray(result.songs)) throw new Error("Resposta inválida da biblioteca.");
  return result.songs;
}

export function listLibrarySongs() {
  return request();
}

export function syncLibrarySongs(songs) {
  return request({ songs });
}

export async function updateLibrarySong(song) {
  return { songs: await request({ method: "PATCH", song }) };
}
