/**
 * @typedef {Object} Song
 * @property {string} id
 * @property {string} title
 * @property {string} credit
 * @property {string} notes
 * @property {string} url
 *
 * @typedef {Object} RepertoireGroup
 * @property {string} id
 * @property {string} name
 * @property {Song[]} songs
 *
 * @typedef {Object} Repertoire
 * @property {string} id
 * @property {string} title
 * @property {string} eventDate
 * @property {string} savedAt
 * @property {RepertoireGroup[]} groups
 */

const createId = () => globalThis.crypto?.randomUUID?.() ?? `item-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function createSong({ title, credit = "", notes = "", url = "" }) {
  const normalizedTitle = String(title ?? "").trim();
  const normalizedUrl = String(url ?? "").trim();
  if (!normalizedTitle) throw new Error("Informe o nome da música.");

  let safeUrl = "";
  if (normalizedUrl) {
    const parsedUrl = new URL(normalizedUrl);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      throw new Error("O link deve começar com http:// ou https://.");
    }
    safeUrl = parsedUrl.href;
  }

  return {
    id: createId(),
    title: normalizedTitle,
    credit: String(credit ?? "").trim(),
    notes: String(notes ?? "").trim(),
    url: safeUrl
  };
}

export function isCompleteSong(song) {
  return Boolean(song?.title?.trim() && song?.credit?.trim() && song?.url?.trim());
}

export function createGroup(name, songs = []) {
  const normalizedName = String(name ?? "").trim();
  if (!normalizedName) throw new Error("Informe o nome do momento, cena ou ato.");
  return { id: createId(), name: normalizedName, songs: songs.map((song) => ({ ...song })) };
}

export function createRepertoire({ title, eventStartDate = "", eventEndDate = "", eventDate = "", groups = [] }) {
  const normalizedTitle = String(title ?? "").trim();
  const startDate = eventStartDate || eventDate;
  if (!normalizedTitle) throw new Error("Informe o nome do evento.");
  if (startDate && eventEndDate && eventEndDate < startDate) {
    throw new Error("A data final não pode ser anterior à data inicial.");
  }
  if (!groups.some((group) => group.songs.length)) throw new Error("Adicione pelo menos uma música.");
  return {
    id: createId(),
    title: normalizedTitle,
    eventDate: startDate,
    eventStartDate: startDate,
    eventEndDate,
    savedAt: new Date().toISOString(),
    groups: groups.map((group) => ({ ...group, songs: group.songs.map((song) => ({ ...song })) }))
  };
}

export function normalizeSongTitle(title) {
  return String(title ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]+/g, " ").trim();
}

function getSongs(repertoire) {
  if (Array.isArray(repertoire.groups)) return repertoire.groups.flatMap((group) => group.songs ?? []);
  return repertoire.songs ?? [];
}

export function findSongUsage(title, repertoires) {
  const normalizedTitle = normalizeSongTitle(title);
  if (!normalizedTitle) return [];
  return repertoires.flatMap((repertoire) => getSongs(repertoire)
    .filter((song) => normalizeSongTitle(song.title) === normalizedTitle)
    .map((song) => ({ repertoireId: repertoire.id, repertoireTitle: repertoire.title, eventDate: repertoire.eventStartDate || repertoire.eventDate, songTitle: song.title })));
}

function getBigrams(value) {
  return Array.from({ length: value.length - 1 }, (_, index) => value.slice(index, index + 2));
}

function calculateSimilarity(first, second) {
  const firstBigrams = getBigrams(first);
  const secondBigrams = getBigrams(second);
  if (!firstBigrams.length || !secondBigrams.length) return 0;
  const remaining = [...secondBigrams];
  let matches = 0;
  firstBigrams.forEach((bigram) => {
    const index = remaining.indexOf(bigram);
    if (index !== -1) { matches += 1; remaining.splice(index, 1); }
  });
  return (2 * matches) / (firstBigrams.length + secondBigrams.length);
}

export function findSimilarSongUsage(title, repertoires, threshold = 0.72) {
  const normalizedTitle = normalizeSongTitle(title);
  if (normalizedTitle.length < 3) return [];
  return repertoires.flatMap((repertoire) => getSongs(repertoire)
    .map((song) => ({
      repertoireId: repertoire.id, repertoireTitle: repertoire.title, eventDate: repertoire.eventStartDate || repertoire.eventDate,
      songTitle: song.title, similarity: calculateSimilarity(normalizedTitle, normalizeSongTitle(song.title))
    }))
    .filter((match) => normalizeSongTitle(match.songTitle) !== normalizedTitle && match.similarity >= threshold))
    .sort((first, second) => second.similarity - first.similarity);
}

export function formatWhatsAppMessage(title, groups) {
  const lines = [`*${String(title).trim()}*`];
  groups.forEach((group) => {
    if (!group.songs.length) return;
    lines.push("", `*${group.name.toUpperCase()}*`);
    group.songs.forEach((song) => {
      const details = [song.credit, song.notes].filter(Boolean).join(" — ");
      lines.push(`*-> ${details ? `${song.title} (${details})` : song.title}*`);
      lines.push(song.url || "Material não disponível");
    });
  });
  return lines.join("\n");
}
