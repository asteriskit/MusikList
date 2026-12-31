import { createGroup, createRepertoire, createSong, findSimilarSongUsage, findSongUsage, formatWhatsAppMessage, isCompleteSong, parseRepertoireText } from "./domain/repertoire.js";
import { createRepertoireStorage } from "./services/repertoire-storage.js";
import { listRepertoires, saveRepertoire, syncRepertoires, replaceRepertoires, deleteRepertoire as deleteRemoteRepertoire } from "./services/repertoire-api.js";
import { listLibrarySongs, syncLibrarySongs, updateLibrarySong } from "./services/song-library-api.js";
import { createBackup, restoreBackup } from "./services/backup.js";
import { requireAdmin, signOut } from "./auth.js";

// Start loading the public home configuration immediately, in parallel with admin session validation.
const initialMessageRequest = fetch("/api/initial-message", { credentials: "same-origin" })
  .then(async response => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Não foi possível ler a configuração salva no Neon.");
    return data;
  })
  .catch(error => ({ __loadError: error.message || "Falha ao carregar a configuração inicial." }));

if (!(await requireAdmin())) throw new Error("Acesso administrativo não autorizado.");

// Never import rich formatting from external sources. Paste plain text only,
// so copied Word/Docs/web styles cannot become part of the saved repertoire.
document.addEventListener("paste", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const editable = target.closest('input:not([type]), input[type="text"], input[type="search"], input[type="url"], textarea, [contenteditable="true"]');
  if (!editable) return;
  const plain = event.clipboardData?.getData("text/plain");
  if (typeof plain !== "string") return;
  event.preventDefault();
  const text = plain.normalize("NFC").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\u00A0/g, " ");
  if (editable.isContentEditable) {
    document.execCommand("insertText", false, text);
    return;
  }
  const value = editable instanceof HTMLTextAreaElement
    ? text.replace(/[ \t]+/g, " ")
    : text.replace(/\s+/g, " ").trim();
  const start = editable.selectionStart ?? editable.value.length;
  const end = editable.selectionEnd ?? start;
  editable.setRangeText(value, start, end, "end");
  editable.dispatchEvent(new Event("input", { bubbles: true }));
});
document.documentElement.classList.remove("auth-pending");
document.querySelector("#auth-loading")?.remove();
document.querySelector("#admin-user-email").textContent = window.adminSession?.user?.email || "Administrador";
document.querySelector("#admin-sign-out").addEventListener("click", async () => {
  await signOut();
  window.location.replace("./login.html");
});

const storage = createRepertoireStorage();
const storageErrors = [];
function readInitialData(read) {
  try { return read(); }
  catch (error) { storageErrors.push(error.message); return []; }
}
const libraryStorage = {
  read() {
    const raw = localStorage.getItem("musiklist.library.v1");
    if (raw === null) return [];
    let songs;
    try { songs = JSON.parse(raw); }
    catch { throw new Error("Os dados da biblioteca estão inválidos. Nenhuma gravação foi realizada."); }
    if (!Array.isArray(songs)) throw new Error("A estrutura da biblioteca está inválida. Nenhuma gravação foi realizada.");
    return songs;
  },
  write(songs) {
    localStorage.setItem("musiklist.library.v1", JSON.stringify(songs));
  }
};
const state = {
  groups: [],
  repertoires: readInitialData(() => storage.readAll()),
  library: readInitialData(() => libraryStorage.read()),
  editingSongId: null,
  editingLibrarySongId: null,
  editingGroupId: null,
  publishedEventIds: new Set(),
  publishedAtById: new Map(),
  publicationLoaded: false,
  repertoiresLoaded: false,
  libraryLoaded: false,
  editingRepertoireId: null,
  savedRepertoireSignature: null,
};
const $ = (selector) => document.querySelector(selector);
const el = {
  eventTitle: $("#event-title"), eventStartDate: $("#event-start-date"), eventEndDate: $("#event-end-date"), groupName: $("#group-name"), groupList: $("#group-list"),
  songForm: $("#song-form"), groupSelect: $("#song-group"), songTitle: $("#song-title"), songCredit: $("#song-credit"), songTone: $("#song-tone"), songArranger: $("#song-arranger"), songNotes: $("#song-notes"),
  songUrl: $("#song-url"), songUsage: $("#song-usage"), songSubmit: $("#song-submit-button"), cancelEdit: $("#cancel-song-edit"),
  songCount: $("#song-count"), importText: $("#repertoire-import"), importButton: $("#import-repertoire"), importFeedback: $("#import-feedback"), save: $("#save-repertoire"), saveFeedback: $("#save-feedback"),
  preview: $("#message-preview"), copy: $("#copy-message"), whatsapp: $("#open-whatsapp"), copyFeedback: $("#copy-feedback"), initialHeader: $("#initial-header"), initialTitle: $("#initial-title"), initialDescription: $("#initial-description"), heroColorBackground: $("#hero-color-background"), heroColorEyebrow: $("#hero-color-eyebrow"), heroColorTitle: $("#hero-color-title"), heroColorDescription: $("#hero-color-description"), heroColorAccent: $("#hero-color-accent"), initialMessageFeedback: $("#initial-message-feedback"), saveInitialMessage: $("#save-initial-message"), heroPreviewFrame: $("#hero-preview-frame"), refreshHeroPreview: $("#refresh-hero-preview"),
  history: $("#history-list"), historyCount: $("#history-count"), library: $("#library-list"), libraryCount: $("#library-count"), backupExport: $("#backup-export"), backupImport: $("#backup-import"), backupFile: $("#backup-file"), backupFeedback: $("#backup-feedback"),
  cancelRepertoireEdit: $("#cancel-repertoire-edit"), publishEditor: $("#publish-editor-repertoire"),
};


function downloadBackup() {
  try {
    const backup = createBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "musiklist-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    el.backupFeedback.textContent = "Backup exportado. Guarde o arquivo em local seguro.";
  } catch (error) {
    el.backupFeedback.textContent = error.message;
  }
}
async function importBackup(file) {
  if (!file) return;
  try {
    const backup = JSON.parse(await file.text());
    const preview = restoreBackupPreview(backup);
    if (!confirm("O arquivo contém " + preview.repertoires + " eventos e " + preview.library + " músicas na biblioteca. A restauração substituirá os dados locais e, quando conectado, o histórico do Neon. Uma cópia automática será criada antes. Continuar?")) return;
    const result = restoreBackup(backup);
    state.repertoires = result.repertoires;
    state.library = result.library;
    if (state.repertoiresLoaded) {
      await replaceRepertoires(result.repertoires);
      state.library = await syncLibrarySongs(result.library.filter(isCompleteSong));
      libraryStorage.write(state.library);
      state.libraryLoaded = true;
      state.repertoires = await listRepertoires();
      storage.replaceAll(state.repertoires);
    }
    render();
    el.backupFeedback.textContent = "Restauração concluída" + (state.repertoiresLoaded ? " e sincronizada com o Neon" : " localmente") + ". Cópia anterior preservada: " + result.backupKey;
  } catch (error) {
    el.backupFeedback.textContent = "Falha na restauração/sincronização: " + error.message;
  } finally {
    el.backupFile.value = "";
  }
}
function restoreBackupPreview(backup) {
  if (!backup || backup.format !== "musiklist-backup" || backup.version !== 1 || !backup.storage) {
    throw new Error("Arquivo incompatível. Selecione um backup válido do MusikList.");
  }
  const repertoires = backup.storage["musiklist.repertoires.v1"] === null
    ? [] : JSON.parse(backup.storage["musiklist.repertoires.v1"]);
  const library = backup.storage["musiklist.library.v1"] === null
    ? [] : JSON.parse(backup.storage["musiklist.library.v1"]);
  if (!Array.isArray(repertoires) || !Array.isArray(library)) throw new Error("Estrutura do backup inválida.");
  return { repertoires: repertoires.length, library: library.length };
}

function allSongs() { return state.groups.flatMap((group) => group.songs); }
function message() { return formatWhatsAppMessage(el.eventTitle.value, state.groups, ""); }
function empty(message) { const p = document.createElement("p"); p.className = "empty-state"; p.textContent = message; return p; }
function iconButton(label, name, action, disabled = false) {
  const button = document.createElement("button"); button.type = "button"; button.className = "icon-button";
  button.textContent = label; button.setAttribute("aria-label", name); button.disabled = disabled; button.addEventListener("click", action); return button;
}
function addSongToGroup(song, groupId) {
  const group = state.groups.find((item) => item.id === groupId);
  if (group) group.songs.push(song);
}
function renderGroupSelect(selectedId = el.groupSelect.value) {
  el.groupSelect.replaceChildren();
  state.groups.forEach((group) => {
    const option = document.createElement("option");
    option.value = group.id;
    option.textContent = group.name;
    el.groupSelect.append(option);
  });
  el.groupSelect.disabled = !state.groups.length;
  if (state.groups.some((group) => group.id === selectedId)) el.groupSelect.value = selectedId;
  else if (state.groups.length) el.groupSelect.value = state.groups[state.groups.length - 1].id;
}
function resetSongForm() {
  state.editingSongId = null; state.editingLibrarySongId = null; state.editingGroupId = null; el.songForm.reset();
  renderGroupSelect(state.groups[state.groups.length - 1]?.id);
  el.songSubmit.textContent = "Adicionar música"; el.cancelEdit.hidden = true; el.songUsage.textContent = "";
}
function editSong(songId, groupId) {
  renderGroupSelect(groupId);
  const song = state.groups.find((group) => group.id === groupId)?.songs.find((item) => item.id === songId);
  if (!song) return;
  state.editingSongId = songId; state.editingGroupId = groupId;
  el.songTitle.value = song.title; el.songCredit.value = song.credit || ""; el.songTone.value = song.tone || ""; el.songArranger.value = song.arranger || ""; el.songNotes.value = song.notes || ""; el.songUrl.value = song.url || "";
  el.songSubmit.textContent = "Salvar alterações"; el.cancelEdit.hidden = false; updateUsage(); el.songTitle.focus();
}
function editLibrarySong(song) {
  if (!song || !song.id) return;
  state.editingSongId = null;
  state.editingGroupId = null;
  state.editingLibrarySongId = String(song.id);
  el.songTitle.value = song.title || '';
  el.songCredit.value = song.credit || '';
  el.songTone.value = song.tone || '';
  el.songArranger.value = song.arranger || '';
  el.songNotes.value = song.notes || '';
  el.songUrl.value = song.url || '';
  el.songSubmit.textContent = 'Salvar música da biblioteca';
  el.cancelEdit.hidden = false;
  updateUsage();
  el.songForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.songTitle.focus();
}
function addSongToGroupFromCard(groupId) {
  if (!state.groups.some((group) => group.id === groupId)) return;
  resetSongForm();
  renderGroupSelect(groupId);
  el.songTitle.focus();
  el.songForm.scrollIntoView({ behavior: "smooth", block: "center" });
}
function toggleSongNumbering(groupId, songId) {
  const song = state.groups.find(group => group.id === groupId)?.songs.find(item => item.id === songId);
  if (!song) return;
  song.excludeFromNumbering = song.excludeFromNumbering !== true;
  render();
}
async function toggleGroupPublication(group) {
  if (!state.editingRepertoireId || !state.repertoiresLoaded) {
    el.saveFeedback.textContent = "Salve o repertório no Neon antes de publicar uma cena.";
    return;
  }
  if (group.isPublishing) return;
  const next = group.isPublished !== true;
  group.isPublishing = true;
  renderGroups();
  try {
    const response = await fetch("/api/events", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: next ? "publish-group" : "unpublish-group", eventId: state.editingRepertoireId, groupId: group.id })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Não foi possível atualizar a publicação da cena.");
    group.isPublished = next;
    group.isPublishing = false;
    const saved = state.repertoires.find(item => String(item.id) === String(state.editingRepertoireId));
    const savedGroup = saved?.groups.find(item => String(item.id) === String(group.id));
    if (savedGroup) savedGroup.isPublished = next;
    el.saveFeedback.textContent = next ? "Cena publicada." : "Cena despublicada.";
    renderGroups();
  } catch (error) {
    group.isPublishing = false;
    el.saveFeedback.textContent = "Falha ao publicar a cena: " + error.message;
    renderGroups();
  }
}
function renderGroups() {
  renderGroupSelect();
  el.groupList.replaceChildren();
  if (!state.groups.length) el.groupList.append(empty("Crie um momento, cena ou ato para começar."));
  let songSequence = 0;
  state.groups.forEach((group, groupIndex) => {
    const section = document.createElement("section"); section.className = "group-card";
    const heading = document.createElement("div"); heading.className = "group-heading";
    const name = document.createElement("h3"); name.textContent = group.name;
    const count = document.createElement("span"); count.className = "count-badge"; count.textContent = String(group.songs.length) + " músicas";
    const actions = document.createElement("div");
     if (!group.songs.length) {
       const globe = iconButton("🌐", group.isPublished ? "Cena publicada — despublicar" : "Cena não publicada — publicar", () => toggleGroupPublication(group), !state.editingRepertoireId || !state.repertoiresLoaded || group.isPublishing);
       globe.style.color = group.isPublished ? "#16a34a" : "#9ca3af";
       globe.style.opacity = group.isPublished ? "1" : "0.75";
       actions.append(globe);
     }
    actions.append(iconButton("♫", "Adicionar música a este agrupamento", () => addSongToGroupFromCard(group.id)),
      iconButton("✎", "Editar nome do agrupamento", () => renameGroup(group.id)),
      iconButton("⧉", "Clonar agrupamento com músicas", () => cloneGroup(group.id)),
      iconButton("↑", "Mover agrupamento para cima", () => moveGroup(groupIndex, -1), groupIndex === 0),
      iconButton("↓", "Mover agrupamento para baixo", () => moveGroup(groupIndex, 1), groupIndex === state.groups.length - 1),
      iconButton("×", "Excluir agrupamento", () => removeGroup(group.id)));
    heading.append(name, count, actions); section.append(heading);
    if (!group.songs.length) section.append(empty("Nenhuma música neste agrupamento."));
    group.songs.forEach((song, index) => {
      const row = document.createElement("article"); row.className = "song-item";
      const details = document.createElement("div"); details.className = "song-details";
      const title = document.createElement("p"); title.className = "song-name";
      const numberPrefix = song.excludeFromNumbering === true ? "" : (++songSequence) + ". ";
      title.textContent = numberPrefix + song.title;
      const meta = document.createElement("p"); meta.className = "song-meta"; meta.textContent = [song.credit, song.tone ? "Tom: " + song.tone : "", song.arranger ? "Arranjador: " + song.arranger : "", song.notes].filter(Boolean).join(" · ") || "Sem observações";
      details.append(title, meta);
      if (song.url) {
         const link = document.createElement("a");
         link.className = "song-link song-material-link";
         link.href = song.url;
         link.target = "_blank";
         link.rel = "noopener noreferrer";
         link.setAttribute("aria-label", "Abrir material da música " + song.title);
         link.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:76px;min-height:82px;padding:5px 8px;border-radius:10px;text-align:center;text-decoration:none;touch-action:manipulation";
         link.innerHTML = '<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 5h27l12 12v39a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Z"/><path d="M40 5v11a3 3 0 0 0 3 3h9"/><path d="M22 40c-7-2-7-13-1-18 4-3 8 1 6 6-2 5-9 8-8 15 1 5 8 6 11 1 2-4 1-10 1-15"/><path d="M39 28v17a5 5 0 1 1-3-5V20l12 5v5"/></svg><span style="font-size:12px;font-weight:700;line-height:1.1">Material</span>';
         details.append(link);
       }
      else { const missing = document.createElement("p"); missing.className = "song-meta"; missing.textContent = "Material não disponível"; details.append(missing); }
      const controls = document.createElement("div"); controls.className = "song-controls";
      controls.append(iconButton(song.excludeFromNumbering === true ? "↺" : "№", song.excludeFromNumbering === true ? "Ativar numeração da música" : "Desativar numeração da música", () => toggleSongNumbering(group.id, song.id)),
        iconButton("✎", "Editar música", () => editSong(song.id, group.id)),
        iconButton("↑", "Mover música para cima", () => moveSong(group.id, index, -1), index === 0),
        iconButton("↓", "Mover música para baixo", () => moveSong(group.id, index, 1), index === group.songs.length - 1),
        iconButton("×", "Remover música", () => removeSong(group.id, song.id)));
      row.append(details, controls); section.append(row);
    });
    el.groupList.append(section);
  });
  const count = allSongs().length; el.songCount.textContent = count + (count === 1 ? " música" : " músicas");
}
function renameGroup(groupId) {
  const group = state.groups.find((item) => item.id === groupId);
  if (!group) return;
  const newName = prompt("Novo nome do agrupamento:", group.name);
  if (newName === null) return;
  try {
    const updatedGroup = createGroup(newName, group.songs);
    group.name = updatedGroup.name;
    render();
  } catch (error) {
    alert(error.message);
  }
}
function cloneGroup(groupId) {
  const source = state.groups.find((item) => item.id === groupId);
  if (!source) return;
  const name = prompt("Nome do novo agrupamento:", source.name + " (cópia)");
  if (name === null) return;
  try {
    const songs = source.songs.map((song) => ({
      ...song,
      id: crypto.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2)
    }));
    const clone = createGroup(name, songs);
    const sourceIndex = state.groups.findIndex((item) => item.id === groupId);
    state.groups.splice(sourceIndex + 1, 0, clone);
    render();
  } catch (error) {
    alert(error.message);
  }
}
function moveGroup(index, offset) {
  const target = index + offset; if (target < 0 || target >= state.groups.length) return;
  [state.groups[index], state.groups[target]] = [state.groups[target], state.groups[index]]; render();
}
function removeGroup(groupId) {
  if (state.editingGroupId === groupId) resetSongForm();
  state.groups = state.groups.filter((group) => group.id !== groupId); render();
}
function moveSong(groupId, index, offset) {
  const group = state.groups.find((item) => item.id === groupId); const target = index + offset;
  if (!group || target < 0 || target >= group.songs.length) return;
  [group.songs[index], group.songs[target]] = [group.songs[target], group.songs[index]]; render();
}
function removeSong(groupId, songId) {
  const group = state.groups.find((item) => item.id === groupId); if (!group) return;
  group.songs = group.songs.filter((song) => song.id !== songId);
  if (state.editingSongId === songId) resetSongForm(); render();
}

function repertoireSignature(item) {
  return JSON.stringify({
    title: item.title,
    eventStartDate: item.eventStartDate || item.eventDate || "",
    eventEndDate: item.eventEndDate || "",
    groups: item.groups
  });
}
function currentRepertoireSignature() {
  return repertoireSignature({
    title: el.eventTitle.value.trim(),
    eventStartDate: el.eventStartDate.value,
    eventEndDate: el.eventEndDate.value,
    groups: state.groups
  });
}
function updateEditorPublicationButton() {
  const button = el.publishEditor;
  if (!button) return;
  const saved = state.repertoires.find(item => String(item.id) === String(state.editingRepertoireId));
  button.hidden = !saved;
  if (!saved) return;
  const published = state.publishedEventIds.has(String(saved.id));
  const dirty = currentRepertoireSignature() !== state.savedRepertoireSignature;
  button.textContent = published ? (dirty ? "Atualizar publicação" : "Publicado") : "Publicar repertório";
  button.disabled = !state.publicationLoaded || (!published && dirty) || (published && !dirty);
  button.title = !state.publicationLoaded
    ? "Aguardando consulta do status de publicação."
    : dirty && !published
      ? "Salve as alterações antes de publicar."
      : published && !dirty
        ? "Esta versão já está publicada."
        : "Publicar a última versão salva.";
}
async function editRepertoire(item) {
  // Se a consulta inicial ainda não terminou ou falhou, refaça a consulta
  // no momento em que o usuário solicita a edição.
  if (!state.publicationLoaded) {
    if (el.publishEditor) {
      el.publishEditor.disabled = true;
      el.publishEditor.textContent = "Consultando publicação...";
      el.publishEditor.title = "Verificando o status deste repertório.";
    }
    const loaded = await loadPublicationStatus();
    if (!loaded) {
      el.saveFeedback.textContent = "Não foi possível verificar a publicação. Tente novamente antes de publicar.";
    }
  }

  state.editingRepertoireId = item.id;
  state.savedRepertoireSignature = repertoireSignature(item);
  state.groups = item.groups.map(group => ({
    ...group,
    songs: group.songs.map(song => ({ ...song }))
  }));

  el.eventTitle.value = item.title;
  el.eventStartDate.value = item.eventStartDate || item.eventDate || "";
  el.eventEndDate.value = item.eventEndDate || "";

  el.save.textContent = "Atualizar repertório";
  el.cancelRepertoireEdit.hidden = false;
  el.saveFeedback.textContent = "Editando: " + item.title;

  resetSongForm();
  render();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function cancelRepertoireEdit() {
  state.editingRepertoireId = null;
  state.groups = [];

  el.eventTitle.value = "";
  el.eventStartDate.value = "";
  el.eventEndDate.value = "";

  el.save.textContent = "Salvar repertório no histórico";
  el.cancelRepertoireEdit.hidden = true;
  state.savedRepertoireSignature = null;
  el.saveFeedback.textContent = "Edição cancelada.";

  resetSongForm();
  render();
}

el.cancelRepertoireEdit.addEventListener("click", cancelRepertoireEdit);
el.publishEditor?.addEventListener("click", () => {
  const item = state.repertoires.find(entry => String(entry.id) === String(state.editingRepertoireId));
  if (!item) return;
  if (currentRepertoireSignature() !== state.savedRepertoireSignature) {
    el.saveFeedback.textContent = "Existem alterações não salvas. Salve o repertório antes de publicar.";
    updateEditorPublicationButton();
    return;
  }
  publishRepertoire(item);
});
[el.eventTitle, el.eventStartDate, el.eventEndDate].forEach(field => {
  field.addEventListener("input", updateEditorPublicationButton);
  field.addEventListener("change", updateEditorPublicationButton);
});

function renderHistory() {
  el.historyCount.textContent = state.repertoires.length + " eventos"; el.history.replaceChildren();
  if (!state.repertoires.length) el.history.append(empty("Os repertórios salvos aparecerão aqui."));
  state.repertoires.forEach((item) => {
    const row = document.createElement("article"); row.className = "history-item";
    const title = document.createElement("p"); title.className = "history-title"; title.textContent = item.title;
    const total = item.groups ? item.groups.reduce((sum, group) => sum + group.songs.length, 0) : item.songs.length;
    const meta = document.createElement("p"); meta.className = "history-date";
    const startDate = item.eventStartDate || item.eventDate || "";
    const dateLabel = startDate && item.eventEndDate && item.eventEndDate !== startDate
      ? startDate + " a " + item.eventEndDate
      : startDate || "Data não informada";
    meta.textContent = dateLabel + " · " + total + " músicas";
    const publicationMeta = document.createElement("p");
    publicationMeta.className = "history-date";
    const publishedAt = state.publishedAtById.get(String(item.id));
    publicationMeta.textContent = !state.publicationLoaded
      ? "Consultando status da publicação..."
      : publishedAt
        ? "Publicado/atualizado em " + new Date(publishedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })
        : "Não publicado";
    const details = document.createElement("div"); details.append(title, meta, publicationMeta);
    const actions = document.createElement("div");
    actions.className = "history-actions";
    actions.append(
  iconButton("✎", "Editar repertório", () => editRepertoire(item))
);
    const published = state.publishedEventIds.has(String(item.id));
    const publishButton = document.createElement("button");
    publishButton.type = "button";
    publishButton.className = "button " + (published ? "button-secondary" : "button-primary");
    publishButton.textContent = published ? "Despublicar" : "Publicar";
    publishButton.disabled = !state.publicationLoaded;
    publishButton.addEventListener("click", () => published ? unpublishRepertoire(item) : publishRepertoire(item));
    actions.append(publishButton);
    if (published) {
      const link = document.createElement("a");
      link.className = "history-public-link";
      link.href = "./evento.html?id=" + encodeURIComponent(item.id);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Abrir página pública ↗";
      actions.append(link);
    }
    actions.append(iconButton("×", "Excluir repertório", () => deleteRepertoire(item.id)));
    row.append(details, actions); el.history.append(row);
  });
}

async function loadPublicationStatus() {
  try {
    const response = await fetch("/api/events", { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) throw new Error("Não foi possível consultar os eventos publicados.");
    const data = await response.json();
    const events = Array.isArray(data) ? data : data.events;
    if (!Array.isArray(events)) throw new Error("Resposta de eventos inválida.");
    state.publishedEventIds = new Set(events.map(event => String(event.id)));
    state.publishedAtById = new Map(events.map(event => [String(event.id), event.publishedAt]).filter(([, value]) => Boolean(value)));
    state.publicationLoaded = true;
    renderHistory();
    updateEditorPublicationButton();
    return true;
  } catch (error) {
    state.publicationLoaded = false;
    el.saveFeedback.textContent = "Publicação indisponível: " + error.message;
    renderHistory();
    updateEditorPublicationButton();
    return false;
  }
}
async function publishRepertoire(item) {
  if (!confirm('Publicar "' + item.title + '" no site da Orquestra AHAVA?')) return;
  const buttons = [...el.history.querySelectorAll("button")];
  buttons.forEach(button => button.disabled = true);
  try {
    const response = await fetch("/api/events", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "publish", event: item })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Não foi possível publicar o repertório.");
    state.publishedEventIds.add(String(item.id));
    if (result.publishedAt) state.publishedAtById.set(String(item.id), result.publishedAt);
    el.saveFeedback.textContent = "Repertório publicado/atualizado em " + (result.publishedAt ? new Date(result.publishedAt).toLocaleString("pt-BR") : "data confirmada") + ". O site público já pode consultar a atualização.";
    renderHistory();
    updateEditorPublicationButton();
  } catch (error) {
    el.saveFeedback.textContent = "Falha ao publicar: " + error.message;
    renderHistory();
  }
}
async function unpublishRepertoire(item) {
  if (!confirm('Despublicar "' + item.title + '"? O repertório continuará salvo no histórico deste navegador.')) return;
  const buttons = [...el.history.querySelectorAll("button")];
  buttons.forEach(button => button.disabled = true);
  try {
    const response = await fetch("/api/events", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unpublish", eventId: String(item.id) })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Não foi possível despublicar o repertório.");
    state.publishedEventIds.delete(String(item.id));
    state.publishedAtById.delete(String(item.id));
    el.saveFeedback.textContent = "Evento despublicado. O histórico local foi preservado.";
    renderHistory();
    updateEditorPublicationButton();
  } catch (error) {
    el.saveFeedback.textContent = "Falha ao despublicar: " + error.message;
    renderHistory();
  }
}

async function deleteRepertoire(id) {
  const item = state.repertoires.find((entry) => entry.id === id);
  if (!item || !confirm('Excluir "' + item.title + '" do histórico no banco de dados?')) return;
  const buttons = [...el.history.querySelectorAll("button")];
  buttons.forEach(button => button.disabled = true);
  try {
    await deleteRemoteRepertoire(id);
    state.repertoires = state.repertoires.filter(entry => entry.id !== id);
    storage.replaceAll(state.repertoires);
    el.saveFeedback.textContent = "Repertório excluído do Neon.";
    renderHistory();
  } catch (error) {
    el.saveFeedback.textContent = "Falha ao excluir: " + error.message;
    renderHistory();
  }
}
function renderLibrary() {
  el.libraryCount.textContent = state.library.length + ' músicas';
  el.library.replaceChildren();
  if (!state.library.length) el.library.append(empty('Músicas completas aparecerão aqui.'));
  const canInsert = Boolean(el.eventTitle.value.trim() && state.groups.length);
  state.library.forEach((song) => {
    const row = document.createElement('article'); row.className = 'history-item';
    const details = document.createElement('div');
    const title = document.createElement('p'); title.className = 'history-title'; title.textContent = song.title;
    const meta = document.createElement('p'); meta.className = 'history-date';
    meta.textContent = [song.credit, song.tone ? 'Tom: ' + song.tone : '', song.arranger ? 'Arranjador: ' + song.arranger : ''].filter(Boolean).join(' · ');
    details.append(title, meta);
    const actions = document.createElement('div'); actions.className = 'history-actions';
    actions.append(iconButton('✎', 'Editar música da biblioteca', () => editLibrarySong(song)));
    const destination = document.createElement('select'); destination.className = 'library-destination';
    destination.setAttribute('aria-label', 'Agrupamento de destino');
    const placeholder = document.createElement('option'); placeholder.value = '';
    placeholder.textContent = canInsert ? 'Inserir em...' : 'Edite um evento para inserir';
    destination.append(placeholder);
    state.groups.forEach((group) => { const option = document.createElement('option'); option.value = group.id; option.textContent = group.name; destination.append(option); });
    destination.disabled = !canInsert;
    actions.append(destination, iconButton('+', 'Inserir música no agrupamento selecionado', () => {
      const groupId = destination.value;
      if (!el.eventTitle.value.trim() || !state.groups.length) { alert('Informe o evento e crie um agrupamento antes de inserir músicas da biblioteca.'); return; }
      if (!groupId || !state.groups.some((group) => group.id === groupId)) { alert('Selecione o agrupamento de destino.'); return; }
      addSongToGroup({ ...song, id: crypto.randomUUID?.() ?? String(Date.now()) }, groupId);
      render();
    }, !canInsert));
    row.append(details, actions); el.library.append(row);
  });
}
async function syncLibrary() {
  const completeSongs = allSongs().filter(isCompleteSong);
  if (!completeSongs.length) {
    renderLibrary();
    return state.library;
  }
  try {
    state.library = await syncLibrarySongs(completeSongs);
    libraryStorage.write(state.library);
    state.libraryLoaded = true;
    renderLibrary();
    return state.library;
  } catch (error) {
    el.saveFeedback.textContent = "Música mantida no repertório, mas a biblioteca não foi sincronizada: " + error.message;
    renderLibrary();
    throw error;
  }
}
async function loadLibrary() {
  try {
    state.library = await listLibrarySongs();
    libraryStorage.write(state.library);
    state.libraryLoaded = true;
  } catch (error) {
    state.libraryLoaded = false;
    el.saveFeedback.textContent = "Não foi possível carregar a biblioteca do Neon. Cache local exibido como contingência: " + error.message;
  }
  updateUsage();
  renderLibrary();
}
function normalizeSongTitle(title) {
  return String(title || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}
function findLibrarySongByTitle(title) {
  const normalized = normalizeSongTitle(title);
  return normalized ? state.library.find(song => normalizeSongTitle(song.title) === normalized) : null;
}
function updateUsage() {
  const exact = findSongUsage(el.songTitle.value, state.repertoires);
  const similar = findSimilarSongUsage(el.songTitle.value, state.repertoires);
  const messages = [];
  const existing = findLibrarySongByTitle(el.songTitle.value);
  if (existing) messages.push('Já existe na biblioteca: "' + existing.title + '". Ao adicionar ao evento, você poderá atualizar o cadastro existente.');
  if (exact.length) messages.push("Já utilizada em: " + [...new Set(exact.map((item) => item.repertoireTitle))].join(", ") + ".");
  if (similar.length) messages.push("Títulos semelhantes: " + similar.slice(0, 3).map((item) => '"' + item.songTitle + '" (' + item.repertoireTitle + ')').join("; ") + ".");
  el.songUsage.textContent = messages.join(" ");
}
function render() {
  renderGroups(); renderHistory(); renderLibrary();
  const hasContent = Boolean(el.eventTitle.value.trim() && allSongs().length);
  el.preview.textContent = hasContent ? message() : "Informe o evento e adicione músicas.";
  el.copy.disabled = !hasContent; el.whatsapp.disabled = !hasContent;
  updateEditorPublicationButton();
}
el.importButton.addEventListener("click", async () => {
  try {
    if (!el.importText.value.trim()) throw new Error("Cole o texto do repertório antes de importar.");
    if (state.groups.length && !confirm("A importação substituirá todas as cenas e músicas atuais. Deseja continuar?")) return;
    state.groups = parseRepertoireText(el.importText.value);
    resetSongForm();
    el.importFeedback.textContent = state.groups.length + " cenas importadas.";
    el.saveFeedback.textContent = "";
    render();
    await syncLibrary();
  } catch (error) {
    el.importFeedback.textContent = error.message;
  }
});
$("#add-group").addEventListener("click", () => {
  try { state.groups.push(createGroup(el.groupName.value)); el.groupName.value = ""; render(); }
  catch (error) { alert(error.message); }
});
el.songForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const song = createSong({ title: el.songTitle.value, credit: el.songCredit.value, tone: el.songTone.value, arranger: el.songArranger.value, notes: el.songNotes.value, url: el.songUrl.value });
    if (state.editingLibrarySongId) {
      const updated = await updateLibrarySong({ ...song, id: state.editingLibrarySongId });
      state.library = updated.songs;
      libraryStorage.write(state.library);
      state.editingLibrarySongId = null;
      resetSongForm();
      el.saveFeedback.textContent = 'Música atualizada na biblioteca.';
      render();
      return;
    }
    const targetGroup = state.groups.find((item) => item.id === el.groupSelect.value);
    if (!targetGroup) throw new Error("Crie um agrupamento antes de adicionar músicas.");
    if (!state.editingSongId) {
      const existing = findLibrarySongByTitle(song.title);
      if (existing && confirm('A música "' + existing.title + '" já existe na biblioteca. Deseja atualizar o cadastro existente com os dados informados?')) {
        if (!isCompleteSong(song)) throw new Error("Para atualizar a música da biblioteca, informe compositor/intérprete e link.");
        const updated = await updateLibrarySong({ ...song, id: existing.id });
        state.library = updated.songs;
        libraryStorage.write(state.library);
      }
    }
    if (state.editingSongId) {
      const sourceGroup = state.groups.find((item) => item.id === state.editingGroupId);
      const index = sourceGroup?.songs.findIndex((item) => item.id === state.editingSongId) ?? -1;
      if (sourceGroup && index >= 0) {
        const updatedSong = { ...song, id: state.editingSongId, excludeFromNumbering: sourceGroup.songs[index].excludeFromNumbering === true };
        if (sourceGroup.id === targetGroup.id) sourceGroup.songs[index] = updatedSong;
        else {
          sourceGroup.songs.splice(index, 1);
          targetGroup.songs.push(updatedSong);
        }
      }
    } else addSongToGroup(song, targetGroup.id);
    resetSongForm(); el.saveFeedback.textContent = ""; render(); await syncLibrary();
  } catch (error) { alert(error.message); }
});
el.cancelEdit.addEventListener("click", resetSongForm);
el.songTitle.addEventListener("input", () => {
  const start = el.songTitle.selectionStart;
  const end = el.songTitle.selectionEnd;
  const upper = el.songTitle.value.toLocaleUpperCase("pt-BR");
  if (el.songTitle.value !== upper) {
    el.songTitle.value = upper;
    el.songTitle.setSelectionRange(start, end);
  }
  updateUsage();
});
el.eventTitle.addEventListener("input", render);
function initialHeroPayload() {
  return {
    cabecalho: el.initialHeader.value,
    titulo: el.initialTitle.value,
    descricao: el.initialDescription.value,
    cores: {
      fundo: el.heroColorBackground.value,
      cabecalho: el.heroColorEyebrow.value,
      titulo: el.heroColorTitle.value,
      descricao: el.heroColorDescription.value,
      detalhe: el.heroColorAccent.value
    }
  };
}
function refreshHeroPreview() {
  const frame = el.heroPreviewFrame;
  if (!frame?.contentWindow) return;
  frame.contentWindow.postMessage({ type: "orquestraahava:hero-preview", payload: initialHeroPayload() }, location.origin);
}
function setInitialMessageStatus(status, message) {
  el.initialMessageFeedback.dataset.status = status;
  el.initialMessageFeedback.textContent = message;
  el.saveInitialMessage.disabled = status === "saving";
  el.saveInitialMessage.textContent = status === "saving" ? "Publicando..." : "Publicar na página inicial";
}
async function loadInitialMessageSettings() {
  try {
    const data = await initialMessageRequest;
    if (data?.__loadError) throw new Error(data.__loadError);
    el.initialHeader.value = data.cabecalho || "";
    el.initialTitle.value = data.titulo || "";
    el.initialDescription.value = data.descricao || "";
    const colors = data.cores || {};
    const defaults = { fundo: "#102d25", cabecalho: "#d7bd83", titulo: "#ffffff", descricao: "#d5dfd8", detalhe: "#c7a96b" };
    el.heroColorBackground.value = colors.fundo || defaults.fundo;
    el.heroColorEyebrow.value = colors.cabecalho || defaults.cabecalho;
    el.heroColorTitle.value = colors.titulo || defaults.titulo;
    el.heroColorDescription.value = colors.descricao || defaults.descricao;
    el.heroColorAccent.value = colors.detalhe || defaults.detalhe;
    setInitialMessageStatus("saved", "Configuração publicada carregada. Edite e confira a prévia.");
    refreshHeroPreview();
  } catch (error) {
    setInitialMessageStatus("error", error.message || "Não foi possível carregar a configuração publicada.");
  }
}
const heroFields = [el.initialHeader, el.initialTitle, el.initialDescription, el.heroColorBackground, el.heroColorEyebrow, el.heroColorTitle, el.heroColorDescription, el.heroColorAccent];
heroFields.forEach((field) => field.addEventListener("input", () => {
  setInitialMessageStatus("dirty", "Prévia atualizada. Ainda não foi publicado.");
  refreshHeroPreview();
}));
el.heroPreviewFrame?.addEventListener("load", refreshHeroPreview);
el.refreshHeroPreview?.addEventListener("click", () => {
  refreshHeroPreview();
  setInitialMessageStatus("dirty", "Prévia atualizada. Ainda não foi publicado.");
});
el.saveInitialMessage.addEventListener("click", async () => {
  const payload = { ...initialHeroPayload(), ativo: true };
  if (!payload.titulo.trim() || !payload.descricao.trim()) {
    setInitialMessageStatus("error", "Preencha o título e a descrição antes de publicar.");
    return;
  }
  if (!confirm("Publicar este conteúdo e estas cores na página inicial? A versão atual será substituída.")) return;
  setInitialMessageStatus("saving", "Publicando na página inicial...");
  try {
    const response = await fetch("/api/initial-message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Não foi possível publicar o conteúdo.");
    setInitialMessageStatus("saved", "Publicado. A página inicial já pode consultar a nova versão; atualize-a para conferir.");
  } catch (error) {
    setInitialMessageStatus("error", error.message || "Erro ao publicar. Tente novamente.");
  }
});
loadInitialMessageSettings();
loadPublicationStatus();
document.querySelectorAll("[data-tab]").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll("[data-tab]").forEach((item) => item.classList.toggle("is-active", item === tab));
    $("#repertoire-tab").hidden = tab.dataset.tab !== "repertoire";
    $("#message-settings-tab").hidden = tab.dataset.tab !== "message-settings";
  });
});
el.save.addEventListener("click", async () => {
  if (!state.repertoiresLoaded) {
    el.saveFeedback.textContent = "Aguarde a conexão com o banco de dados.";
    return;
  }
  el.save.disabled = true;
  try {
   const repertoire = createRepertoire({
  title: el.eventTitle.value,
  eventStartDate: el.eventStartDate.value,
  eventEndDate: el.eventEndDate.value,
  groups: state.groups
});

const isEditing = Boolean(state.editingRepertoireId);

if (isEditing) {
  repertoire.id = state.editingRepertoireId;
}

const saved = await saveRepertoire(repertoire);

state.repertoires = isEditing
  ? state.repertoires.map(item =>
      String(item.id) === String(saved.id) ? saved : item
    )
  : [saved, ...state.repertoires];

storage.replaceAll(state.repertoires);

// Keep the saved repertoire open so the administrator can review and publish it.
state.editingRepertoireId = saved.id;
state.groups = saved.groups.map(group => ({
  ...group,
  songs: group.songs.map(song => ({ ...song }))
}));
el.eventTitle.value = saved.title;
el.eventStartDate.value = saved.eventStartDate || saved.eventDate || "";
el.eventEndDate.value = saved.eventEndDate || "";
state.savedRepertoireSignature = repertoireSignature(saved);

el.save.textContent = "Atualizar repertório";
el.cancelRepertoireEdit.hidden = false;

el.saveFeedback.textContent = isEditing
  ? "Repertório atualizado no Neon. Revise e atualize a publicação quando desejar."
  : "Repertório salvo no Neon. Revise as músicas antes de publicar.";

resetSongForm();
render();
updateEditorPublicationButton();
  } catch (error) {
    el.saveFeedback.textContent = "Falha ao salvar no Neon: " + error.message;
  } finally {
    el.save.disabled = !state.repertoiresLoaded;
  }
});
el.copy.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(message()); el.copyFeedback.textContent = "Mensagem copiada."; }
  catch { el.copyFeedback.textContent = "Não foi possível copiar neste navegador."; }
});
el.whatsapp.addEventListener("click", () => window.open("https://wa.me/?text=" + encodeURIComponent(message()), "_blank", "noopener,noreferrer"));
el.backupExport.addEventListener("click", downloadBackup);
el.backupImport.addEventListener("click", () => el.backupFile.click());
el.backupFile.addEventListener("change", () => importBackup(el.backupFile.files[0]));
render();
el.save.disabled = true;
async function loadRepertoires() {
  try {
    let localItems = [];
    try { localItems = storage.readAll(); }
    catch { el.saveFeedback.textContent = "Cache local inválido; recuperando o histórico do Neon."; }
    let remoteItems = await listRepertoires();
    const remoteIds = new Set(remoteItems.map(item => String(item.id)));
    const legacyItems = localItems.filter(item => !remoteIds.has(String(item.id)));
    if (legacyItems.length) {
      await syncRepertoires(legacyItems);
      remoteItems = await listRepertoires();
    }
    state.repertoires = remoteItems;
    storage.replaceAll(remoteItems);
    state.repertoiresLoaded = true;
    el.save.disabled = false;
    el.saveFeedback.textContent = legacyItems.length
      ? legacyItems.length + " repertório(s) local(is) migrado(s) para o Neon. Histórico sincronizado."
      : "Histórico sincronizado com o Neon.";
    renderHistory();
  } catch (error) {
    state.repertoiresLoaded = false;
    el.save.disabled = true;
    el.saveFeedback.textContent = "Banco de dados indisponível. Nenhuma alteração foi gravada. " + error.message;
    renderHistory();
  }
}
loadRepertoires();
loadLibrary();
