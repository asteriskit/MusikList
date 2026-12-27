const STORAGE_KEY = "musiklist.repertoires.v1";

export function createRepertoireStorage(storage = globalThis.localStorage) {
  function readAll() {
    try {
      const value = storage.getItem(STORAGE_KEY);
      if (!value) return [];
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function save(repertoire) {
    const repertoires = readAll();
    repertoires.unshift(repertoire);
    storage.setItem(STORAGE_KEY, JSON.stringify(repertoires));
    return repertoires;
  }

  function remove(repertoireId) {
    const repertoires = readAll().filter((item) => item.id !== repertoireId);
    storage.setItem(STORAGE_KEY, JSON.stringify(repertoires));
    return repertoires;
  }

  return { readAll, save, remove };
}
