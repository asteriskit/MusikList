const STORAGE_KEY = "musiklist.repertoires.v1";

function readArray(storage, key, label) {
  const value = storage.getItem(key);
  if (value === null) return [];

  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(`Os dados de ${label} estão inválidos. Nenhuma gravação foi realizada. Exporte ou recupere um backup antes de continuar.`);
  }

  if (!Array.isArray(parsed)) {
    throw new Error(`A estrutura de ${label} é inválida. Nenhuma gravação foi realizada.`);
  }

  return parsed;
}

export function createRepertoireStorage(storage = globalThis.localStorage) {
  function readAll() {
    return readArray(storage, STORAGE_KEY, "histórico");
  }

  function save(repertoire) {
    const repertoires = readAll();
    repertoires.unshift(repertoire);
    storage.setItem(STORAGE_KEY, JSON.stringify(repertoires));
    return repertoires;
  }

  function replaceAll(repertoires) {
    if (!Array.isArray(repertoires)) throw new Error("Histórico inválido.");
    storage.setItem(STORAGE_KEY, JSON.stringify(repertoires));
    return repertoires;
  }

  function remove(repertoireId) {
    const repertoires = readAll().filter((item) => item.id !== repertoireId);
    storage.setItem(STORAGE_KEY, JSON.stringify(repertoires));
    return repertoires;
  }

  return { readAll, save, remove, replaceAll };
}
