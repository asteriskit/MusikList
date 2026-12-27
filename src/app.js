import { createGroup, createRepertoire, createSong, findSimilarSongUsage, findSongUsage, formatWhatsAppMessage, getSongIdentity, isCompleteSong, parseRepertoireText } from "./domain/repertoire.js";
import { createRepertoireStorage } from "./services/repertoire-storage.js";

const storage = createRepertoireStorage();
const libraryStorage = {
  read() { try { return JSON.parse(localStorage.getItem("musiklist.library.v1") || "[]"); } catch { return []; } },
  write(songs) { localStorage.setItem("musiklist.library.v1", JSON.stringify(songs)); }
};
const state = { groups: [], repertoires: storage.readAll(), library: libraryStorage.read(), editingSongId: null, editingGroupId: null, editingRepertoireId: null };
const $ = (selector) => document.querySelector(selector);
const el = {
  eventTitle: $("#event-title"), eventStartDate: $("#event-start-date"), eventEndDate: $("#event-end-date"), groupName: $("#group-name"), groupList: $("#group-list"),
  songForm: $("#song-form"), groupSelect: $("#song-group"), songTitle: $("#song-title"), songCredit: $("#song-credit"),
  songVersion: $("#song-version"), songArrangement: $("#song-arrangement"), songKey: $("#song-key"),
  songNotes: $("#song-notes"), songUrl: $("#song-url"), songUsage: $("#song-usage"), songSubmit: $("#song-submit-button"), cancelEdit: $("#cancel-song-edit"),
  songCount: $("#song-count"), importText: $("#repertoire-import"), importButton: $("#import-repertoire"), importFeedback: $("#import-feedback"), save: $("#save-repertoire"), saveFeedback: $("#save-feedback"),
  preview: $("#message-preview"), copy: $("#copy-message"), whatsapp: $("#open-whatsapp"), copyFeedback: $("#copy-feedback"),
  history: $("#history-list"), historyCount: $("#history-count"), library: $("#library-list"), libraryCount: $("#library-count"), librarySearch: $("#library-search")
};

function allSongs() { return state.groups.flatMap((group) => group.songs); }
function message() { return formatWhatsAppMessage(el.eventTitle.value, state.groups); }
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
    option.textContent = group.name.toLocaleUpperCase("pt-BR");
    el.groupSelect.append(option);
  });
  el.groupSelect.disabled = !state.groups.length;
  if (state.groups.some((group) => group.id === selectedId)) el.groupSelect.value = selectedId;
  else if (state.groups.length) el.groupSelect.value = state.groups[state.groups.length - 1].id;
}
function resetSongForm() {
  state.editingSongId = null; state.editingGroupId = null; el.songForm.reset();
  renderGroupSelect(state.groups[state.groups.length - 1]?.id);
  el.songSubmit.textContent = "Adicionar música"; el.cancelEdit.hidden = true; el.songUsage.textContent = "";
}
function editSong(songId, groupId) {
  renderGroupSelect(groupId);
  const song = state.groups.find((group) => group.id === groupId)?.songs.find((item) => item.id === songId);
  if (!song) return;
  state.editingSongId = songId; state.editingGroupId = groupId;
  el.songTitle.value = song.title; el.songCredit.value = song.composer || song.credit || "";
  el.songVersion.value = song.version || ""; el.songArrangement.value = song.arrangement || "";
  el.songKey.value = song.key || ""; el.songNotes.value = song.notes || ""; el.songUrl.value = song.url || "";
  el.songSubmit.textContent = "Salvar alterações"; el.cancelEdit.hidden = false; updateUsage(); el.songTitle.focus();
}
function renderGroups() {
  renderGroupSelect();
  el.groupList.replaceChildren();
  if (!state.groups.length) el.groupList.append(empty("Crie um momento, cena ou ato para começar."));
  state.groups.forEach((group, groupIndex) => {
    const section = document.createElement("section"); section.className = "group-card";
    const heading = document.createElement("div"); heading.className = "group-heading";
    const name = document.createElement("h3"); name.textContent = group.name.toLocaleUpperCase("pt-BR");
    const count = document.createElement("span"); count.className = "count-badge"; count.textContent = String(group.songs.length) + " músicas";
    const actions = document.createElement("div");
    const addSongButton = document.createElement("button");
    addSongButton.type = "button";
    addSongButton.className = "button button-secondary";
    addSongButton.textContent = "+ Música";
    addSongButton.setAttribute("aria-label", "Incluir música em " + group.name);
    addSongButton.addEventListener("click", () => {
      renderGroupSelect(group.id);
      el.songTitle.focus();
      el.songForm.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    actions.append(addSongButton);
    actions.append(iconButton("✎", "Editar nome do agrupamento", () => renameGroup(group.id)),
      iconButton("⧉", "Clonar agrupamento com músicas", () => cloneGroup(group.id)),
      iconButton("↑", "Mover agrupamento para cima", () => moveGroup(groupIndex, -1), groupIndex === 0),
      iconButton("↓", "Mover agrupamento para baixo", () => moveGroup(groupIndex, 1), groupIndex === state.groups.length - 1),
      iconButton("×", "Excluir agrupamento", () => removeGroup(group.id)));
    heading.append(name, count, actions); section.append(heading);
    if (!group.songs.length) section.append(empty("Nenhuma música neste agrupamento."));
    group.songs.forEach((song, index) => {
      const row = document.createElement("article"); row.className = "song-item";
      const details = document.createElement("div"); details.className = "song-details";
      const title = document.createElement("p"); title.className = "song-name"; title.textContent = String(song.title ?? "").toLocaleUpperCase("pt-BR");
      const meta = document.createElement("p"); meta.className = "song-meta";
      meta.textContent = [song.composer || song.credit, song.version, song.arrangement, song.key, String(song.notes ?? "").toLocaleUpperCase("pt-BR")].filter(Boolean).join(" · ") || "Sem observações";
      details.append(title, meta);
      if (song.url) { const link = document.createElement("a"); link.className = "song-link"; link.href = song.url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = "Abrir material"; details.append(link); }
      else { const missing = document.createElement("p"); missing.className = "song-meta"; missing.textContent = "Material não disponível"; details.append(missing); }
      const controls = document.createElement("div"); controls.className = "song-controls";
      controls.append(iconButton("✎", "Editar música", () => editSong(song.id, group.id)),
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
    syncLibrary();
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
function isEventEditable(item) {
  const startDate = item.eventStartDate || item.eventDate || "";
  if (!startDate) return true;
  const today = new Date();
  const localToday = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");
  return startDate > localToday;
}
function loadRepertoireForEditing(id) {
  const item = state.repertoires.find((entry) => entry.id === id);
  if (!item || !isEventEditable(item)) return;
  state.editingRepertoireId = item.id;
  el.eventTitle.value = item.title || "";
  el.eventStartDate.value = item.eventStartDate || item.eventDate || "";
  el.eventEndDate.value = item.eventEndDate || "";
  state.groups = (item.groups || []).map((group) => ({
    ...group,
    songs: (group.songs || []).map((song) => ({ ...song }))
  }));
  resetSongForm();
  el.save.textContent = "Atualizar evento";
  el.saveFeedback.textContent = "Editando evento salvo. As alterações substituirão este registro.";
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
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
    const details = document.createElement("div"); details.append(title, meta);
    const actions = document.createElement("div");
    if (isEventEditable(item)) actions.append(iconButton("✎", "Editar evento", () => loadRepertoireForEditing(item.id)));
    else {
      const locked = document.createElement("span");
      locked.className = "history-date";
      locked.textContent = "Iniciado · bloqueado";
      actions.append(locked);
    }
    actions.append(iconButton("×", "Excluir repertório", () => deleteRepertoire(item.id)));
    row.append(details, actions); el.history.append(row);
  });
}
function deleteRepertoire(id) {
  const item = state.repertoires.find((entry) => entry.id === id);
  if (!item || !confirm('Excluir "' + item.title + '" do histórico?')) return;
  state.repertoires = storage.remove(id); renderHistory();
}
function renderLibrary() {
  el.libraryCount.textContent = state.library.length + " músicas";
  el.library.replaceChildren();
  const query = el.librarySearch.value.trim().toLocaleLowerCase("pt-BR");
  const filteredSongs = state.library.filter((song) =>
    [song.title, song.composer, song.credit, song.version, song.arrangement, song.key]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("pt-BR")
      .includes(query)
  );
  if (!state.library.length) el.library.append(empty("Músicas completas aparecerão aqui."));
  else if (!filteredSongs.length) el.library.append(empty("Nenhuma música encontrada."));
  filteredSongs.forEach((song) => {
    const row = document.createElement("article"); row.className = "history-item";
    const details = document.createElement("div"); const title = document.createElement("p"); title.className = "history-title"; title.textContent = String(song.title ?? "").toLocaleUpperCase("pt-BR");
    const meta = document.createElement("p"); meta.className = "history-date";
    meta.textContent = [song.composer || song.credit, song.version, song.arrangement, song.key, song.url].filter(Boolean).join(" · ");
    details.append(title, meta);
    const actions = document.createElement("div");
    actions.className = "library-add-actions";
    const destination = document.createElement("select");
    destination.setAttribute("aria-label", "Agrupamento de destino");
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Adicionar ao agrupamento...";
    destination.append(placeholder);
    state.groups.forEach((group, index) => {
      const option = document.createElement("option");
      option.value = group.id;
      option.textContent = (index + 1) + " — " + group.name;
      destination.append(option);
    });
    destination.disabled = !state.groups.length;
    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "icon-button";
    addButton.textContent = "+";
    addButton.setAttribute("aria-label", "Adicionar música ao agrupamento selecionado");
    addButton.disabled = !state.groups.length;
    addButton.addEventListener("click", () => {
      const group = state.groups.find((item) => item.id === destination.value);
      if (!group) { destination.focus(); return; }
      addSongToGroup({ ...song, id: crypto.randomUUID?.() ?? String(Date.now()) }, group.id);
      render();
    });
    actions.append(destination, addButton);
    row.append(details, actions);
    el.library.append(row);
  });
}
function syncLibrary() {
  const uniqueLibrary = new Map();
  state.library.forEach((song) => {
    const identity = getSongIdentity(song);
    if (identity !== "||") {
      const previous = uniqueLibrary.get(identity);
      uniqueLibrary.set(identity, previous ? { ...previous, ...song, id: previous.id } : song);
    }
  });
  state.library = [...uniqueLibrary.values()];

  allSongs().filter(isCompleteSong).forEach((song) => {
    const identity = getSongIdentity(song);
    const existingIndex = state.library.findIndex((item) => getSongIdentity(item) === identity);
    if (existingIndex === -1) {
      state.library.push({ ...song, composer: song.composer || song.credit || "" });
      return;
    }
    const existing = state.library[existingIndex];
    state.library[existingIndex] = {
      ...existing,
      ...song,
      id: existing.id,
      composer: song.composer || song.credit || "",
      credit: song.composer || song.credit || ""
    };
  });
  libraryStorage.write(state.library); renderLibrary();
}
function updateUsage() {
  const exact = findSongUsage(el.songTitle.value, state.repertoires);
  const similar = findSimilarSongUsage(el.songTitle.value, state.repertoires);
  const messages = [];
  if (exact.length) messages.push("Já utilizada em: " + [...new Set(exact.map((item) => item.repertoireTitle))].join(", ") + ".");
  if (similar.length) messages.push("Títulos semelhantes: " + similar.slice(0, 3).map((item) => '"' + item.songTitle + '" (' + item.repertoireTitle + ')').join("; ") + ".");
  el.songUsage.textContent = messages.join(" ");
}
function resetEventEditor() {
  state.editingRepertoireId = null;
  el.eventTitle.value = "";
  el.eventStartDate.value = "";
  el.eventEndDate.value = "";
  state.groups = [];
  el.save.textContent = "Salvar repertório no histórico";
  resetSongForm();
  render();
}
function render() {
  renderGroups(); renderHistory(); renderLibrary();
  const hasContent = Boolean(el.eventTitle.value.trim() && allSongs().length);
  el.preview.textContent = hasContent ? message() : "Informe o evento e adicione músicas.";
  el.copy.disabled = !hasContent; el.whatsapp.disabled = !hasContent;
}
el.importButton.addEventListener("click", () => {
  try {
    if (!el.importText.value.trim()) throw new Error("Cole o texto do repertório antes de importar.");
    if (state.groups.length && !confirm("A importação substituirá todas as cenas e músicas atuais. Deseja continuar?")) return;
    state.groups = parseRepertoireText(el.importText.value);
    resetSongForm();
    el.importFeedback.textContent = state.groups.length + " cenas importadas.";
    el.saveFeedback.textContent = "";
    render();
    syncLibrary();
  } catch (error) {
    el.importFeedback.textContent = error.message;
  }
});
$("#add-group").addEventListener("click", () => {
  try { state.groups.push(createGroup(el.groupName.value)); el.groupName.value = ""; render(); }
  catch (error) { alert(error.message); }
});
el.songForm.addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const song = createSong({
      title: el.songTitle.value,
      composer: el.songCredit.value,
      version: el.songVersion.value,
      arrangement: el.songArrangement.value,
      key: el.songKey.value,
      notes: el.songNotes.value,
      url: el.songUrl.value
    });
    const targetGroup = state.groups.find((item) => item.id === el.groupSelect.value);
    if (!targetGroup) throw new Error("Crie um agrupamento antes de adicionar músicas.");
    if (state.editingSongId) {
      const sourceGroup = state.groups.find((item) => item.id === state.editingGroupId);
      const index = sourceGroup?.songs.findIndex((item) => item.id === state.editingSongId) ?? -1;
      if (sourceGroup && index >= 0) {
        const updatedSong = { ...song, id: state.editingSongId };
        if (sourceGroup.id === targetGroup.id) sourceGroup.songs[index] = updatedSong;
        else {
          sourceGroup.songs.splice(index, 1);
          targetGroup.songs.push(updatedSong);
        }
      }
    } else addSongToGroup(song, targetGroup.id);
    resetSongForm(); el.saveFeedback.textContent = ""; render(); syncLibrary();
  } catch (error) { alert(error.message); }
});
el.cancelEdit.addEventListener("click", resetSongForm);
el.songTitle.addEventListener("input", updateUsage);
el.librarySearch.addEventListener("input", renderLibrary);
el.eventTitle.addEventListener("input", render);
el.save.addEventListener("click", () => {
  try {
    if (state.editingRepertoireId) {
      const existing = state.repertoires.find((item) => item.id === state.editingRepertoireId);
      if (!existing || !isEventEditable(existing)) throw new Error("Este evento já começou e não pode mais ser editado.");
      const updated = createRepertoire({
        title: el.eventTitle.value,
        eventStartDate: el.eventStartDate.value,
        eventEndDate: el.eventEndDate.value,
        groups: state.groups
      });
      updated.id = existing.id;
      updated.savedAt = existing.savedAt;
      state.repertoires = storage.update(updated);
      el.saveFeedback.textContent = "Evento atualizado.";
    } else {
      const repertoire = createRepertoire({ title: el.eventTitle.value, eventStartDate: el.eventStartDate.value, eventEndDate: el.eventEndDate.value, groups: state.groups });
      state.repertoires = storage.save(repertoire);
      el.saveFeedback.textContent = "Repertório salvo no histórico.";
    }
    renderHistory();
    render();
  } catch (error) { el.saveFeedback.textContent = error.message; }
});
el.copy.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(message()); el.copyFeedback.textContent = "Mensagem copiada."; }
  catch { el.copyFeedback.textContent = "Não foi possível copiar neste navegador."; }
});
el.whatsapp.addEventListener("click", () => window.open("https://wa.me/?text=" + encodeURIComponent(message()), "_blank", "noopener,noreferrer"));
syncLibrary();
render();
