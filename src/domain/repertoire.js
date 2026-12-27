/**
 * @typedef {Object} Song
 * @property {string} id
 * @property {string} title
 * @property {string} credit
 * @property {string} notes
 * @property {string} url
 */

/**
 * @typedef {Object} Repertoire
 * @property {string} id
 * @property {string} title
 * @property {string} eventDate
 * @property {string} savedAt
 * @property {Song[]} songs
 */

const createId = () => globalThis.crypto?.randomUUID?.() ?? `item-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function createSong({ title, credit = "", notes = "", url }) {
  const normalizedTitle = String(title ?? "").trim();
  const normalizedUrl = String(url ?? "").trim();

  if (!normalizedTitle) throw new Error("Informe o nome da música.");
  if (!normalizedUrl) throw new Error("Informe o link do material.");

  const parsedUrl = new URL(normalizedUrl);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("O link deve começar com http:// ou https://.");
  }

  return {
    id: createId(),
    title: normalizedTitle,
    credit: String(credit).trim(),
    notes: String(notes).trim(),
    url: parsedUrl.href
  };
}

export function createRepertoire({ title, eventDate = "", songs = [] }) {
  const normalizedTitle = String(title ?? "").trim();
  if (!normalizedTitle) throw new Error("Informe o nome do evento.");
  if (!songs.length) throw new Error("Adicione pelo menos uma música.");

  return {
    id: createId(),
    title: normalizedTitle,
    eventDate,
    savedAt: new Date().toISOString(),
    songs: songs.map((song) => ({ ...song }))
  };
}

export function normalizeSongTitle(title) {
  return String(title ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function findSongUsage(title, repertoires) {
  const normalizedTitle = normalizeSongTitle(title);
  if (!normalizedTitle) return [];

  return repertoires.flatMap((repertoire) =>
    repertoire.songs
      .filter((song) => normalizeSongTitle(song.title) === normalizedTitle)
      .map((song) => ({
        repertoireId: repertoire.id,
        repertoireTitle: repertoire.title,
        eventDate: repertoire.eventDate,
        songTitle: song.title
      }))
  );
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
    if (index === -1) return;
    matches += 1;
    remaining.splice(index, 1);
  });

  return (2 * matches) / (firstBigrams.length + secondBigrams.length);
}

export function findSimilarSongUsage(title, repertoires, threshold = 0.72) {
  const normalizedTitle = normalizeSongTitle(title);
  if (normalizedTitle.length < 3) return [];

  const matches = repertoires.flatMap((repertoire) =>
    repertoire.songs
      .map((song) => ({
        repertoireId: repertoire.id,
        repertoireTitle: repertoire.title,
        eventDate: repertoire.eventDate,
        songTitle: song.title,
        similarity: calculateSimilarity(normalizedTitle, normalizeSongTitle(song.title))
      }))
      .filter((match) =>
        normalizeSongTitle(match.songTitle) !== normalizedTitle &&
        match.similarity >= threshold
      )
  );

  return matches.sort((first, second) => second.similarity - first.similarity);
}

export function formatWhatsAppMessage(title, songs) {
  const lines = [`*${String(title).trim()}*`];

  songs.forEach((song) => {
    const details = [song.credit, song.notes].filter(Boolean).join(" — ");
    const songTitle = details ? `${song.title} (${details})` : song.title;
    lines.push("", `*-> ${songTitle}*`, song.url);
  });

  return lines.join("\n");
}
