import {
  createRepertoire,
  createSong,
  findSimilarSongUsage,
  findSongUsage,
  formatWhatsAppMessage
} from "./domain/repertoire.js";
import { createRepertoireStorage } from "./services/repertoire-storage.js";

const storage = createRepertoireStorage();
const state = {
  songs: [],
  repertoires: storage.readAll(),
  editingSongId: null
};

const elements = {
  eventForm: document.querySelector("#event-form"),
  eventTitle: document.querySelector("#event-title"),
  eventDate: document.querySelector("#event-date"),
  songForm: document.querySelector("#song-form"),
  songTitle: document.querySelector("#song-title"),
  songCredit: document.querySelector("#song-credit"),
  songNotes: document.querySelector("#song-notes"),
  songUrl: document.querySelector("#song-url"),
  songUsage: document.querySelector("#song-usage"),
  songSubmitButton: document.querySelector("#song-submit-button"),
  cancelSongEdit: document.querySelector("#cancel-song-edit"),
  songList: document.querySelector("#song-list"),
  songCount: document.querySelector("#song-count"),
  saveRepertoire: document.querySelector("#save-repertoire"),
  saveFeedback: document.querySelector("#save-feedback"),
  messagePreview: document.querySelector("#message-preview"),
  copyMessage: document.querySelector("#copy-message"),
  openWhatsApp: document.querySelector("#open-whatsapp"),
  copyFeedback: document.querySelector("#copy-feedback"),
  historyList: document.querySelector("#history-list"),
  historyCount: document.querySelector("#history-count")
};

function getMessage() {
  return formatWhatsAppMessage(elements.eventTitle.value, state.songs);
}

function renderSongList() {
  elements.songCount.textContent = `${state.songs.length} ${state.songs.length === 1 ? "música" : "músicas"}`;
  elements.songList.replaceChildren();

  if (!state.songs.length) {
    elements.songList.append(createEmptyState("As músicas adicionadas aparecerão aqui."));
    return;
  }

  state.songs.forEach((song, index) => {
    const item = document.createElement("article");
    item.className = "song-item";

    const number = document.createElement("span");
    number.className = "song-number";
    number.textContent = String(index + 1);

    const details = document.createElement("div");
    details.className = "song-details";

    const title = document.createElement("p");
    title.className = "song-name";
    title.textContent = song.title;

    const metadata = document.createElement("p");
    metadata.className = "song-meta";
    metadata.textContent = [song.credit, song.notes].filter(Boolean).join(" · ") || "Sem observações";

    const link = document.createElement("a");
    link.className = "song-link";
    link.href = song.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Abrir material";

    details.append(title, metadata, link);

    const controls = document.createElement("div");
    controls.className = "song-controls";
    controls.append(
      createIconButton("✎", `Editar ${song.title}`, () => editSong(song.id)),
      createIconButton("↑", "Mover para cima", () => moveSong(index, -1), index === 0),
      createIconButton("↓", "Mover para baixo", () => moveSong(index, 1), index === state.songs.length - 1),
      createIconButton("×", "Remover música", () => removeSong(song.id))
    );

    item.append(number, details, controls);
    elements.songList.append(item);
  });
}

function createIconButton(label, accessibleName, onClick, disabled = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "icon-button";
  button.textContent = label;
  button.setAttribute("aria-label", accessibleName);
  button.disabled = disabled;
  button.addEventListener("click", onClick);
  return button;
}

function createEmptyState(message) {
  const empty = document.createElement("p");
  empty.className = "empty-state";
  empty.textContent = message;
  return empty;
}

function resetSongForm() {
  state.editingSongId = null;
  elements.songForm.reset();
  elements.songSubmitButton.textContent = "Adicionar música";
  elements.cancelSongEdit.hidden = true;
  elements.songUsage.textContent = "";
}

function editSong(songId) {
  const song = state.songs.find((item) => item.id === songId);
  if (!song) return;

  state.editingSongId = song.id;
  elements.songTitle.value = song.title;
  elements.songCredit.value = song.credit;
  elements.songNotes.value = song.notes;
  elements.songUrl.value = song.url;
  elements.songSubmitButton.textContent = "Salvar alterações";
  elements.cancelSongEdit.hidden = false;
  updateSongUsage();
  elements.songTitle.focus();
  elements.songForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

function moveSong(index, offset) {
  const targetIndex = index + offset;
  if (targetIndex < 0 || targetIndex >= state.songs.length) return;
  [state.songs[index], state.songs[targetIndex]] = [state.songs[targetIndex], state.songs[index]];
  render();
}

function removeSong(songId) {
  state.songs = state.songs.filter((song) => song.id !== songId);
  if (state.editingSongId === songId) resetSongForm();
  render();
}

function renderPreview() {
  const hasContent = Boolean(elements.eventTitle.value.trim() && state.songs.length);
  elements.messagePreview.textContent = hasContent
    ? getMessage()
    : "Informe o nome do evento e adicione músicas para gerar a mensagem.";
  elements.copyMessage.disabled = !hasContent;
  elements.openWhatsApp.disabled = !hasContent;
}

function renderHistory() {
  elements.historyCount.textContent = `${state.repertoires.length} ${state.repertoires.length === 1 ? "evento" : "eventos"}`;
  elements.historyList.replaceChildren();

  if (!state.repertoires.length) {
    elements.historyList.append(createEmptyState("Os repertórios salvos aparecerão aqui."));
    return;
  }

  state.repertoires.forEach((repertoire) => {
    const item = document.createElement("article");
    item.className = "history-item";

    const details = document.createElement("div");
    const title = document.createElement("p");
    title.className = "history-title";
    title.textContent = repertoire.title;

    const date = document.createElement("p");
    date.className = "history-date";
    date.textContent = `${formatDate(repertoire.eventDate)} · ${repertoire.songs.length} músicas`;

    details.append(title, date);
    item.append(details, createIconButton("×", `Excluir histórico de ${repertoire.title}`, () => deleteRepertoire(repertoire.id)));
    elements.historyList.append(item);
  });
}

function formatDate(value) {
  if (!value) return "Data não informada";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function render() {
  renderSongList();
  renderPreview();
  renderHistory();
}

function updateSongUsage() {
  const title = elements.songTitle.value;
  const exactMatches = findSongUsage(title, state.repertoires);
  const similarMatches = findSimilarSongUsage(title, state.repertoires);
  const messages = [];

  if (exactMatches.length) {
    const events = [...new Set(exactMatches.map((match) => match.repertoireTitle))];
    messages.push(`Já utilizada em: ${events.join(", ")}.`);
  }

  if (similarMatches.length) {
    const suggestions = similarMatches
      .slice(0, 3)
      .map((match) => `"${match.songTitle}" (${match.repertoireTitle})`);
    messages.push(`Títulos semelhantes: ${suggestions.join("; ")}.`);
  }

  elements.songUsage.textContent = messages.join(" ");
}

function deleteRepertoire(repertoireId) {
  const repertoire = state.repertoires.find((item) => item.id === repertoireId);
  if (!repertoire || !window.confirm(`Excluir "${repertoire.title}" do histórico?`)) return;
  state.repertoires = storage.remove(repertoireId);
  renderHistory();
}

elements.songForm.addEventListener("submit", (event) => {
  event.preventDefault();

  try {
    const song = createSong({
      title: elements.songTitle.value,
      credit: elements.songCredit.value,
      notes: elements.songNotes.value,
      url: elements.songUrl.value
    });

    if (state.editingSongId) {
      const index = state.songs.findIndex((item) => item.id === state.editingSongId);
      if (index !== -1) state.songs[index] = { ...song, id: state.editingSongId };
    } else {
      state.songs.push(song);
    }

    resetSongForm();
    elements.songTitle.focus();
    elements.saveFeedback.textContent = "";
    render();
  } catch (error) {
    window.alert(error.message);
  }
});

elements.cancelSongEdit.addEventListener("click", resetSongForm);
elements.songTitle.addEventListener("input", updateSongUsage);
elements.eventTitle.addEventListener("input", renderPreview);

elements.saveRepertoire.addEventListener("click", () => {
  try {
    const repertoire = createRepertoire({
      title: elements.eventTitle.value,
      eventDate: elements.eventDate.value,
      songs: state.songs
    });

    state.repertoires = storage.save(repertoire);
    elements.saveFeedback.textContent = "Repertório salvo no histórico.";
    renderHistory();
  } catch (error) {
    elements.saveFeedback.textContent = error.message;
  }
});

elements.copyMessage.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(getMessage());
    elements.copyFeedback.textContent = "Mensagem copiada.";
  } catch {
    elements.copyFeedback.textContent = "Não foi possível copiar automaticamente neste navegador.";
  }
});

elements.openWhatsApp.addEventListener("click", () => {
  const url = `https://wa.me/?text=${encodeURIComponent(getMessage())}`;
  window.open(url, "_blank", "noopener,noreferrer");
});

render();
