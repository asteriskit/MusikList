const BACKUP_FORMAT = "musiklist-backup";
const BACKUP_VERSION = 1;
const REPERTOIRES_KEY = "musiklist.repertoires.v1";
const LIBRARY_KEY = "musiklist.library.v1";
const INITIAL_MESSAGE_KEY = "musiklist.initial-message.v1";
const AUTO_BACKUP_PREFIX = "musiklist.restore-backup.";

function parseArray(raw, label) {
  if (raw === null) return [];
  let value;
  try { value = JSON.parse(raw); }
  catch { throw new Error(`O conteúdo de ${label} não é um JSON válido.`); }
  if (!Array.isArray(value)) throw new Error(`A estrutura de ${label} precisa ser uma lista.`);
  return value;
}

function validateRepertoires(items) {
  for (const [index, item] of items.entries()) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || typeof item.title !== "string") {
      throw new Error(`Evento ${index + 1}: identificação ou título inválido.`);
    }
    if (item.groups !== undefined) {
      if (!Array.isArray(item.groups)) throw new Error(`Evento ${item.title}: agrupamentos inválidos.`);
      for (const group of item.groups) {
        if (!group || typeof group.id !== "string" || typeof group.name !== "string" || !Array.isArray(group.songs)) {
          throw new Error(`Evento ${item.title}: estrutura de agrupamento inválida.`);
        }
        if (group.songs.some((song) => !song || typeof song.title !== "string")) {
          throw new Error(`Evento ${item.title}: há uma música inválida.`);
        }
      }
    } else if (item.songs !== undefined && !Array.isArray(item.songs)) {
      throw new Error(`Evento ${item.title}: lista de músicas inválida.`);
    }
  }
}

function validateLibrary(items) {
  if (items.some((song) => !song || typeof song.title !== "string")) {
    throw new Error("A biblioteca contém uma música inválida.");
  }
}

export function createBackup(storage = globalThis.localStorage) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    storage: {
      [REPERTOIRES_KEY]: storage.getItem(REPERTOIRES_KEY),
      [LIBRARY_KEY]: storage.getItem(LIBRARY_KEY),
      [INITIAL_MESSAGE_KEY]: storage.getItem(INITIAL_MESSAGE_KEY)
    }
  };
}

export function validateBackup(backup) {
  if (!backup || backup.format !== BACKUP_FORMAT || backup.version !== BACKUP_VERSION || !backup.storage) {
    throw new Error("Arquivo incompatível. Selecione um backup válido do MusikList.");
  }
  if (typeof backup.storage[REPERTOIRES_KEY] !== "string" && backup.storage[REPERTOIRES_KEY] !== null) {
    throw new Error("O backup não contém um histórico válido.");
  }
  if (typeof backup.storage[LIBRARY_KEY] !== "string" && backup.storage[LIBRARY_KEY] !== null) {
    throw new Error("O backup não contém uma biblioteca válida.");
  }

  const repertoires = parseArray(backup.storage[REPERTOIRES_KEY], "histórico");
  const library = parseArray(backup.storage[LIBRARY_KEY], "biblioteca");
  validateRepertoires(repertoires);
  validateLibrary(library);
  return { repertoires, library };
}

export function restoreBackup(backup, storage = globalThis.localStorage) {
  const validated = validateBackup(backup);
  const current = createBackup(storage);
  const backupKey = AUTO_BACKUP_PREFIX + Date.now();
  storage.setItem(backupKey, JSON.stringify(current));

  try {
    storage.setItem(REPERTOIRES_KEY, JSON.stringify(validated.repertoires));
    storage.setItem(LIBRARY_KEY, JSON.stringify(validated.library));
    if (backup.storage[INITIAL_MESSAGE_KEY] === null || typeof backup.storage[INITIAL_MESSAGE_KEY] === "string") {
      if (backup.storage[INITIAL_MESSAGE_KEY] === null) storage.removeItem(INITIAL_MESSAGE_KEY);
      else storage.setItem(INITIAL_MESSAGE_KEY, backup.storage[INITIAL_MESSAGE_KEY]);
    }
  } catch (error) {
    try {
      if (current.storage[REPERTOIRES_KEY] === null) storage.removeItem(REPERTOIRES_KEY);
      else storage.setItem(REPERTOIRES_KEY, current.storage[REPERTOIRES_KEY]);
      if (current.storage[LIBRARY_KEY] === null) storage.removeItem(LIBRARY_KEY);
      else storage.setItem(LIBRARY_KEY, current.storage[LIBRARY_KEY]);
      if (current.storage[INITIAL_MESSAGE_KEY] === null) storage.removeItem(INITIAL_MESSAGE_KEY);
      else storage.setItem(INITIAL_MESSAGE_KEY, current.storage[INITIAL_MESSAGE_KEY]);
    } catch {
      throw new Error(`Falha ao restaurar e também ao reverter os dados. A cópia automática está preservada em ${backupKey}.`);
    }
    throw new Error(`Não foi possível concluir a restauração. Os dados anteriores foram recuperados. Cópia automática: ${backupKey}. ${error.message}`);
  }

  return { ...validated, backupKey };
}
