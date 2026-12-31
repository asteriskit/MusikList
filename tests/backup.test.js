import test from "node:test";
import assert from "node:assert/strict";
import { createBackup, restoreBackup, validateBackup } from "../src/services/backup.js";

function createMemoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
}

test("exports a backup containing the original local storage values", () => {
  const storage = createMemoryStorage({
    "musiklist.repertoires.v1": JSON.stringify([{ id: "event-1", title: "Evento", groups: [] }]),
    "musiklist.library.v1": JSON.stringify([{ title: "Canção" }])
  });

  const backup = createBackup(storage);
  assert.equal(backup.format, "musiklist-backup");
  assert.equal(backup.version, 1);
  assert.equal(JSON.parse(backup.storage["musiklist.repertoires.v1"])[0].id, "event-1");
  assert.equal(validateBackup(backup).library.length, 1);
});

test("restores valid data and preserves the previous state in an automatic backup", () => {
  const storage = createMemoryStorage({
    "musiklist.repertoires.v1": JSON.stringify([{ id: "old", title: "Antigo", groups: [] }]),
    "musiklist.library.v1": JSON.stringify([])
  });
  const backup = {
    format: "musiklist-backup",
    version: 1,
    createdAt: new Date().toISOString(),
    storage: {
      "musiklist.repertoires.v1": JSON.stringify([{ id: "new", title: "Novo", groups: [] }]),
      "musiklist.library.v1": JSON.stringify([{ title: "Música" }])
    }
  };

  const result = restoreBackup(backup, storage);
  assert.equal(JSON.parse(storage.getItem("musiklist.repertoires.v1"))[0].id, "new");
  assert.equal(JSON.parse(storage.getItem("musiklist.library.v1")).length, 1);
  const previous = JSON.parse(storage.getItem(result.backupKey));
  assert.equal(JSON.parse(previous.storage["musiklist.repertoires.v1"])[0].id, "old");
});

test("rejects invalid backups without modifying current data", () => {
  const original = JSON.stringify([{ id: "keep", title: "Preservado", groups: [] }]);
  const storage = createMemoryStorage({ "musiklist.repertoires.v1": original });
  const invalidBackup = {
    format: "musiklist-backup",
    version: 1,
    storage: {
      "musiklist.repertoires.v1": "{invalid",
      "musiklist.library.v1": "[]"
    }
  };

  assert.throws(() => restoreBackup(invalidBackup, storage), /JSON válido/);
  assert.equal(storage.getItem("musiklist.repertoires.v1"), original);
});
