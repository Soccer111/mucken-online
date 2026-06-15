let game = null;
let playerIndex = 1;
let gameActive = false;
let gamePhase = "mucking";

let handContainer;
let trickArea;
let statusElement;
let scoreAElement;
let scoreBElement;
let newGameBtn;
let matchProgressElement;
let matchWinsAElement;
let matchWinsBElement;
let roundOptionButtons;
let localModeBtn;
let onlineModeBtn;
let aiControls;
let aiModelButtons;
let onlineControls;
let playerNameInput;
let createRoomBtn;
let roomCodeInput;
let joinRoomBtn;
let onlineStatusElement;
let rulesBtn;
let settingsBtn;
let statsBtn;
let localNameInput;
let soundToggle;
let animationToggle;
let roomCodeBadge;
let copyRoomBtn;
let onlineLobbySlots;
let trickHistoryList;
let statsTricksElement;
let statsPointsElement;
let statsMucksElement;
let statsSummaryElement;

let onlineMode = false;
let onlineSocket = null;
let onlineRoomCode = "";
let onlinePrompt = null;
let onlinePlayers = [];
let onlineIsHost = false;
let onlineAwaitingAction = false;
let selectedAiModel = "balanced";
let localTimerVersion = 0;
let localPlayerName = "Du";
let soundEnabled = false;
let animationsEnabled = true;
let audioContext = null;
let trickHistory = [];
let matchStats = createEmptyMatchStats();

let selectedRoundCount = 10;
let matchState = {
  totalRounds: 10,
  currentRound: 0,
  roundWins: { teamA: 0, teamB: 0 },
  active: false,
};

const muckingAskerOrder = [0, 1, 2, 3];

const cardSymbolsText = {
  Eichel: "\u2663",
  Gras: "\u2660",
  Herz: "\u2665",
  Schellen: "\u2666",
};

const suitDisplayNames = {
  Eichel: "Eichel",
  Gras: "Gras",
  Herz: "Herz",
  Schellen: "Schellen",
};

const rankDisplayNames = {
  Ass: "A",
  Koenig: "K",
  Ober: "O",
  Unter: "U",
  "10": "10",
  "9": "9",
};

const faceCardLabels = {
  Ass: "Sau",
  Koenig: "Konig",
  Ober: "Ober",
  Unter: "Unter",
};

const suitColors = {
  Eichel: "#4c2f16",
  Gras: "#26622f",
  Herz: "#c41e3a",
  Schellen: "#d18b00",
};

const suitColorsBg = {
  Eichel: "#f7ead8",
  Gras: "#e7f4df",
  Herz: "#fff0f1",
  Schellen: "#fff4d7",
};

const teamColors = {
  teamA: "#E3F2FD",
  teamB: "#FCE4EC",
};

const teamBorderColors = {
  teamA: "#1976D2",
  teamB: "#C2185B",
};

const handSuitOrder = ["Eichel", "Gras", "Schellen", "Herz"];

const aiModels = {
  cautious: {
    label: "Vorsichtig",
    muckThresholds: { asker: 58, partner: 52 },
    shouldMuck({ profile, score, threshold }) {
      return score >= threshold || profile.trumpCount >= 5;
    },
    chooseCard(playerIdx, playableCards) {
      return getLowestCostCard(playableCards);
    },
  },
  balanced: {
    label: "Taktiker",
    muckThresholds: { asker: 48, partner: 42 },
    shouldMuck({ profile, score, threshold }) {
      return score >= threshold
        || profile.trumpCount >= 5
        || profile.strongTrumpCount >= 3;
    },
    chooseCard(playerIdx, playableCards) {
      return chooseNormalAiCard(playerIdx, playableCards);
    },
  },
  expert: {
    label: "Profi",
    muckThresholds: { asker: 45, partner: 39 },
    shouldMuck({ profile, score, threshold }) {
      return score >= threshold
        || profile.trumpCount >= 4
        || (profile.strongTrumpCount >= 2 && profile.points >= 22);
    },
    chooseCard(playerIdx, playableCards) {
      return chooseHardAiCard(playerIdx, playableCards);
    },
  },
};

const trickTargetPoints = {
  0: { x: 0.22, y: 0.5 },
  1: { x: 0.5, y: 0.8 },
  2: { x: 0.78, y: 0.5 },
  3: { x: 0.5, y: 0.2 },
};

document.addEventListener("DOMContentLoaded", function() {
  handContainer = document.getElementById("hand-container");
  trickArea = document.getElementById("current-trick");
  statusElement = document.getElementById("current-status");
  scoreAElement = document.getElementById("scoreA");
  scoreBElement = document.getElementById("scoreB");
  newGameBtn = document.getElementById("new-game-btn");
  matchProgressElement = document.getElementById("match-progress");
  matchWinsAElement = document.getElementById("matchWinsA");
  matchWinsBElement = document.getElementById("matchWinsB");
  roundOptionButtons = document.querySelectorAll(".round-option");
  localModeBtn = document.getElementById("local-mode-btn");
  onlineModeBtn = document.getElementById("online-mode-btn");
  aiControls = document.getElementById("ai-controls");
  aiModelButtons = document.querySelectorAll(".ai-model-option");
  onlineControls = document.getElementById("online-controls");
  playerNameInput = document.getElementById("player-name-input");
  createRoomBtn = document.getElementById("create-room-btn");
  roomCodeInput = document.getElementById("room-code-input");
  joinRoomBtn = document.getElementById("join-room-btn");
  onlineStatusElement = document.getElementById("online-status");
  rulesBtn = document.getElementById("rules-btn");
  settingsBtn = document.getElementById("settings-btn");
  statsBtn = document.getElementById("stats-btn");
  localNameInput = document.getElementById("local-name-input");
  soundToggle = document.getElementById("sound-toggle");
  animationToggle = document.getElementById("animation-toggle");
  roomCodeBadge = document.getElementById("room-code-badge");
  copyRoomBtn = document.getElementById("copy-room-btn");
  onlineLobbySlots = document.getElementById("online-lobby-slots");
  trickHistoryList = document.getElementById("trick-history-list");
  statsTricksElement = document.getElementById("stats-tricks");
  statsPointsElement = document.getElementById("stats-points");
  statsMucksElement = document.getElementById("stats-mucks");
  statsSummaryElement = document.getElementById("stats-summary");

  if (!handContainer) console.error("hand-container nicht gefunden");
  if (!newGameBtn) console.error("new-game-btn nicht gefunden");

  roundOptionButtons.forEach(button => {
    button.addEventListener("click", () => {
      if (matchState.active) return;
      selectedRoundCount = Number(button.dataset.rounds);
      resetMatchPreview(selectedRoundCount);
      updateRoundSelection();
      updateMatchUI();
    });
  });

  aiModelButtons.forEach(button => {
    button.addEventListener("click", () => {
      if (matchState.active) return;
      selectedAiModel = button.dataset.aiModel || "balanced";
      updateAiModelSelection();
      updateLocalPlayerNames();
      if (!onlineMode) {
        resetMatchPreview(selectedRoundCount);
      }
    });
  });

  localModeBtn.addEventListener("click", () => setGameMode(false));
  onlineModeBtn.addEventListener("click", () => setGameMode(true));
  createRoomBtn.addEventListener("click", createOnlineRoom);
  joinRoomBtn.addEventListener("click", joinOnlineRoom);
  rulesBtn.addEventListener("click", () => showModal("rules-modal"));
  settingsBtn.addEventListener("click", () => showModal("settings-modal"));
  statsBtn.addEventListener("click", () => {
    renderStatsSummary();
    showModal("stats-modal");
  });
  copyRoomBtn.addEventListener("click", copyRoomCode);
  localNameInput.addEventListener("input", () => {
    localPlayerName = cleanPlayerName(localNameInput.value) || "Du";
    updateLocalPlayerNames();
  });
  soundToggle.addEventListener("change", () => {
    soundEnabled = soundToggle.checked;
    if (soundEnabled) playSound("click");
  });
  animationToggle.addEventListener("change", () => {
    animationsEnabled = animationToggle.checked;
    document.body.classList.toggle("no-animations", !animationsEnabled);
  });
  document.querySelectorAll("[data-close-modal]").forEach(button => {
    button.addEventListener("click", () => hideModal(button.dataset.closeModal));
  });
  document.querySelectorAll(".modal").forEach(modal => {
    modal.addEventListener("click", event => {
      if (event.target === modal) hideModal(modal.id);
    });
  });
  roomCodeInput.addEventListener("input", () => {
    roomCodeInput.value = roomCodeInput.value.toUpperCase();
  });

  newGameBtn.addEventListener("click", () => {
    if (onlineMode) {
      startOnlineMatch();
      return;
    }

    startMatch(selectedRoundCount);
  });

  setGameMode(false);
  updateAiModelSelection();
  updateRoundSelection();
  updateMatchUI();
  renderTrickHistory();
  updateStatsUI();
  renderOnlineLobbySlots();
  statusElement.textContent = "Waehle 10, 20 oder 30 Spiele und starte die Partie.";
});

function setGameMode(useOnline) {
  onlineMode = useOnline;
  localModeBtn.classList.toggle("active", !useOnline);
  onlineModeBtn.classList.toggle("active", useOnline);
  aiControls.hidden = useOnline;
  onlineControls.hidden = !useOnline;

  if (useOnline) {
    resetMatchPreview(selectedRoundCount);
    newGameBtn.textContent = "Online-Partie starten";
    newGameBtn.disabled = true;
    setOnlineStatus("Erstelle einen Raum oder tritt einem Raum bei.");
    statusElement.textContent = "Online-Modus: Verbinde dich mit einem Raum.";
  } else {
    disconnectOnline();
    playerIndex = 1;
    resetMatchPreview(selectedRoundCount);
    updateLocalPlayerNames();
    updateAiModelSelection();
  }
}

function getOnlineName() {
  return (playerNameInput.value || "Spieler").trim().slice(0, 18);
}

function createOnlineRoom() {
  connectOnline(socket => {
    socket.send(JSON.stringify({ type: "createRoom", name: getOnlineName() }));
  });
}

function joinOnlineRoom() {
  const roomCode = roomCodeInput.value.trim().toUpperCase();

  if (!roomCode) {
    setOnlineStatus("Bitte Raumcode eingeben.");
    return;
  }

  connectOnline(socket => {
    socket.send(JSON.stringify({ type: "joinRoom", roomCode, name: getOnlineName() }));
  });
}

function connectOnline(onOpen) {
  if (onlineSocket && onlineSocket.readyState === WebSocket.OPEN) {
    onOpen(onlineSocket);
    return;
  }

  disconnectOnline();
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  onlineSocket = new WebSocket(`${protocol}//${window.location.host}`);
  setOnlineStatus("Verbinde...");

  onlineSocket.addEventListener("open", () => onOpen(onlineSocket));
  onlineSocket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    handleOnlineMessage(message);
  });
  onlineSocket.addEventListener("close", () => {
    if (onlineMode) {
      setOnlineStatus("Verbindung getrennt.");
      newGameBtn.disabled = true;
    }
  });
}

function disconnectOnline() {
  if (onlineSocket) {
    onlineSocket.close();
  }

  onlineSocket = null;
  onlineRoomCode = "";
  onlinePrompt = null;
  onlinePlayers = [];
  onlineIsHost = false;
  renderOnlineLobbySlots();
}

function handleOnlineMessage(message) {
  if (message.type === "error") {
    setOnlineStatus(message.message);
    return;
  }

  if (message.type === "state") {
    applyOnlineState(message);
  }
}

function applyOnlineState(snapshot) {
  onlineAwaitingAction = false;
  onlineRoomCode = snapshot.roomCode;
  onlinePrompt = snapshot.prompt;
  onlinePlayers = snapshot.players || [];
  onlineIsHost = Boolean(snapshot.host);
  playerIndex = snapshot.you;
  matchState = snapshot.match;
  gamePhase = snapshot.phase;
  gameActive = snapshot.phase === "playing" || snapshot.phase === "mucking";

  if (snapshot.game) {
    game = {
      hands: snapshot.game.handCounts.map((count, index) => index === playerIndex ? snapshot.game.hand : new Array(count).fill(null)),
      currentTrick: snapshot.game.currentTrick,
      currentPlayer: snapshot.game.currentPlayer,
      muckingTeam: snapshot.game.muckingTeam,
      scores: snapshot.game.scores,
      finishedTricks: snapshot.game.finishedTricks || [],
    };
    if (onlineMode) {
      renderOnlineTrickHistory(game.finishedTricks);
    }
  } else {
    game = null;
    resetBoardView();
  }

  updateRoundSelection();
  updateMatchUI();
  updateOnlinePlayers();
  renderOnlineLobbySlots();

  if (game) {
    updateUI();
  }

  renderOnlinePrompt(snapshot.status);
  newGameBtn.disabled = !onlineIsHost || onlinePlayers.length !== 4 || matchState.active;
  newGameBtn.textContent = matchState.active ? "Online-Partie laeuft" : "Online-Partie starten";
  setOnlineStatus(`Raum ${onlineRoomCode} | ${onlinePlayers.length}/4 Spieler${onlineIsHost ? " | Host" : ""}`);
}

function renderOnlinePrompt(statusText) {
  const prompt = onlinePrompt;

  if (!prompt || prompt.playerIndex !== playerIndex) {
    statusElement.textContent = statusText || "Online verbunden.";
    return;
  }

  if (prompt.type === "asker") {
    renderDecisionPrompt({
      title: "Du bist gefragt: willst du mucken?",
      warning: prompt.canMuck ? "" : "Deine Karten sind zu schwach zum Mucken.",
      confirmLabel: "JA, ICH MUCK",
      confirmDisabled: !prompt.canMuck,
      onConfirm: () => sendOnlineMuckDecision(true),
      cancelLabel: "NEIN, ICH MUCK NICHT",
      onCancel: () => sendOnlineMuckDecision(false),
    });
    return;
  }

  renderDecisionPrompt({
    title: "Dein Partner muckt. Willst du mitmucken?",
    warning: prompt.canMuck ? "" : "Deine Karten sind zu schwach zum Mitmucken.",
    confirmLabel: "JA, ICH MUCK MIT",
    confirmDisabled: !prompt.canMuck,
    onConfirm: () => sendOnlineMuckDecision(true),
    cancelLabel: "NEIN, NICHT",
    onCancel: () => sendOnlineMuckDecision(false),
  });
}

function sendOnlineMuckDecision(willMuck) {
  onlineAwaitingAction = true;
  sendOnline({ type: "muckDecision", willMuck });
}

function startOnlineMatch() {
  sendOnline({ type: "startMatch", totalRounds: selectedRoundCount });
}

function sendOnline(payload) {
  if (!onlineSocket || onlineSocket.readyState !== WebSocket.OPEN) {
    setOnlineStatus("Nicht verbunden.");
    return;
  }

  onlineSocket.send(JSON.stringify(payload));
}

function setOnlineStatus(text) {
  if (onlineStatusElement) {
    onlineStatusElement.textContent = text;
  }
}

function showModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.hidden = false;
}

function hideModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.hidden = true;
}

function renderDecisionPrompt({
  title,
  detail = "",
  warning = "",
  confirmLabel,
  confirmDisabled = false,
  onConfirm,
  cancelLabel,
  onCancel,
}) {
  if (!statusElement) return;

  const titleElement = document.createElement("p");
  const strong = document.createElement("strong");
  const actions = document.createElement("div");
  const confirmButton = document.createElement("button");
  const cancelButton = document.createElement("button");

  statusElement.replaceChildren();

  strong.textContent = title;
  titleElement.appendChild(strong);
  statusElement.appendChild(titleElement);

  if (detail) {
    const detailElement = document.createElement("p");
    detailElement.className = "prompt-detail";
    detailElement.textContent = detail;
    statusElement.appendChild(detailElement);
  }

  if (warning) {
    const warningElement = document.createElement("p");
    warningElement.className = "prompt-warning";
    warningElement.textContent = warning;
    statusElement.appendChild(warningElement);
  }

  actions.className = "prompt-actions";

  confirmButton.className = "btn btn-success";
  confirmButton.type = "button";
  confirmButton.textContent = confirmLabel;
  confirmButton.disabled = confirmDisabled;
  confirmButton.addEventListener("click", onConfirm);

  cancelButton.className = "btn btn-danger";
  cancelButton.type = "button";
  cancelButton.textContent = cancelLabel;
  cancelButton.addEventListener("click", onCancel);

  actions.appendChild(confirmButton);
  actions.appendChild(cancelButton);
  statusElement.appendChild(actions);
}

function cleanPlayerName(name) {
  return String(name || "").trim().slice(0, 18);
}

function createEmptyMatchStats() {
  return {
    tricks: 0,
    points: 0,
    mucks: 0,
    rounds: 0,
    teamPoints: { teamA: 0, teamB: 0 },
    roundWins: { teamA: 0, teamB: 0 },
  };
}

function resetMatchStats() {
  trickHistory = [];
  matchStats = createEmptyMatchStats();
  renderTrickHistory();
  updateStatsUI();
}

function addTrickHistoryEntry(text) {
  trickHistory.unshift(text);
  trickHistory = trickHistory.slice(0, 8);
  renderTrickHistory();
}

function renderTrickHistory() {
  if (!trickHistoryList) return;

  trickHistoryList.innerHTML = "";
  const entries = trickHistory.length > 0 ? trickHistory : ["Noch keine Stiche"];

  entries.forEach(entry => {
    const item = document.createElement("li");
    item.textContent = entry;
    trickHistoryList.appendChild(item);
  });
}

function renderOnlineTrickHistory(finishedTricks) {
  trickHistory = [...finishedTricks]
    .slice(-8)
    .reverse()
    .map(entry => `${getPlayerDisplayName(entry.winner)} gewinnt ${entry.points} Punkte`);
  matchStats.tricks = finishedTricks.length;
  matchStats.points = finishedTricks.reduce((sum, entry) => sum + entry.points, 0);
  renderTrickHistory();
  updateStatsUI();
}

function updateStatsUI() {
  if (statsTricksElement) statsTricksElement.textContent = matchStats.tricks;
  if (statsPointsElement) statsPointsElement.textContent = matchStats.points;
  if (statsMucksElement) statsMucksElement.textContent = matchStats.mucks;
}

function renderStatsSummary() {
  if (!statsSummaryElement) return;

  const rows = [
    ["Gespielte Runden", matchStats.rounds],
    ["Gewonnene Stiche", matchStats.tricks],
    ["Gesammelte Punkte", matchStats.points],
    ["Mucks", matchStats.mucks],
    ["Team A Punkte", matchStats.teamPoints.teamA],
    ["Team B Punkte", matchStats.teamPoints.teamB],
    ["Team A Rundensiege", matchState.roundWins.teamA],
    ["Team B Rundensiege", matchState.roundWins.teamB],
  ];

  statsSummaryElement.innerHTML = "";
  rows.forEach(([label, value]) => {
    const row = document.createElement("span");
    const labelEl = document.createElement("span");
    const valueEl = document.createElement("strong");
    row.className = "stat-row";
    labelEl.textContent = label;
    valueEl.textContent = value;
    row.appendChild(labelEl);
    row.appendChild(valueEl);
    statsSummaryElement.appendChild(row);
  });
}

function recordMuck() {
  matchStats.mucks++;
  updateStatsUI();
}

function recordTrick(winnerPlayer, winnerTeam, points) {
  matchStats.tricks++;
  matchStats.points += points;
  matchStats.teamPoints[winnerTeam] += points;
  addTrickHistoryEntry(`${getPlayerDisplayName(winnerPlayer)} gewinnt ${points} Punkte`);
  updateStatsUI();
}

function recordRoundFinished(roundWinner) {
  matchStats.rounds++;
  if (roundWinner) {
    matchStats.roundWins[roundWinner]++;
  }
  updateStatsUI();
}

function playSound(type) {
  if (!soundEnabled) return;

  const context = getAudioContext();
  if (!context) return;

  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const tones = {
    click: 420,
    card: 520,
    trick: 680,
    win: 820,
  };

  if (context.state === "suspended") {
    context.resume().catch(() => {});
  }

  oscillator.frequency.value = tones[type] || tones.click;
  oscillator.type = "triangle";
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.12);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.14);
}

function getAudioContext() {
  if (audioContext) return audioContext;

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  audioContext = new AudioContextClass();
  return audioContext;
}

function copyRoomCode() {
  if (!onlineRoomCode) {
    setOnlineStatus("Noch kein Raumcode vorhanden.");
    return;
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(onlineRoomCode)
      .then(() => setOnlineStatus(`Raum ${onlineRoomCode} kopiert.`))
      .catch(() => setOnlineStatus(`Raumcode: ${onlineRoomCode}`));
    return;
  }

  setOnlineStatus(`Raumcode: ${onlineRoomCode}`);
}

function renderOnlineLobbySlots() {
  if (!onlineLobbySlots) return;

  onlineLobbySlots.innerHTML = "";
  for (let idx = 0; idx < 4; idx++) {
    const player = onlinePlayers.find(entry => entry.playerIndex === idx);
    const slot = document.createElement("div");
    const label = document.createElement("strong");

    slot.className = "lobby-slot";
    label.textContent = getPlayerDisplayName(idx);
    slot.appendChild(label);
    slot.appendChild(document.createTextNode(player ? `${player.name}${player.host ? " | Host" : ""}` : "Wartet"));
    onlineLobbySlots.appendChild(slot);
  }

  if (roomCodeBadge) {
    roomCodeBadge.textContent = onlineRoomCode || "-----";
  }
}

function updateOnlinePlayers() {
  for (let idx = 0; idx < 4; idx++) {
    const seat = getPlayerSeatElement(idx);
    if (!seat) continue;

    const player = onlinePlayers.find(entry => entry.playerIndex === idx);
    const nameElement = seat.querySelector(".player-name");
    if (!nameElement) continue;

    if (onlineMode) {
      const name = player ? player.name : "Warte...";
      nameElement.textContent = idx === playerIndex ? `Du (${name})` : name;
    }
  }
}

function updateLocalPlayerNames() {
  const model = getSelectedAiModel();
  const labels = {
    0: `KI 4 (${model.label})`,
    1: `${localPlayerName} (Spieler 1)`,
    2: `KI 2 (${model.label})`,
    3: `KI 3 (${model.label})`,
  };

  for (let idx = 0; idx < 4; idx++) {
    const seat = getPlayerSeatElement(idx);
    const nameElement = seat ? seat.querySelector(".player-name") : null;
    if (nameElement) {
      nameElement.textContent = labels[idx];
    }
  }
}

function getSelectedAiModel() {
  return aiModels[selectedAiModel] || aiModels.balanced;
}

function updateAiModelSelection() {
  if (!aiModelButtons) return;

  aiModelButtons.forEach(button => {
    const isActive = button.dataset.aiModel === selectedAiModel;
    button.classList.toggle("active", isActive);
    button.disabled = matchState.active && !onlineMode;
  });
}

function resetMatchPreview(totalRounds) {
  localTimerVersion++;
  resetMatchStats();
  matchState = {
    totalRounds,
    currentRound: 0,
    roundWins: { teamA: 0, teamB: 0 },
    active: false,
  };

  game = null;
  gameActive = false;
  gamePhase = "setup";

  resetBoardView();
  if (newGameBtn) {
    newGameBtn.textContent = "Partie starten";
    newGameBtn.disabled = false;
  }
  setRoundOptionsEnabled(true);
  updateAiModelSelection();
  if (statusElement) statusElement.textContent = "Waehle 10, 20 oder 30 Spiele und starte die Partie.";
}

function resetBoardView() {
  if (scoreAElement) scoreAElement.textContent = "0";
  if (scoreBElement) scoreBElement.textContent = "0";
  if (handContainer) handContainer.replaceChildren();
  if (trickArea) trickArea.replaceChildren();
  updatePlayerCardCounts([0, 0, 0, 0]);
}

function startMatch(totalRounds) {
  selectedRoundCount = totalRounds;
  resetMatchStats();
  matchState = {
    totalRounds,
    currentRound: 0,
    roundWins: { teamA: 0, teamB: 0 },
    active: true,
  };

  newGameBtn.textContent = "Partie laeuft";
  newGameBtn.disabled = true;
  setRoundOptionsEnabled(false);
  updateAiModelSelection();
  updateRoundSelection();
  startNextRound();
}

function startNextRound() {
  if (!matchState.active) return;

  if (matchState.currentRound >= matchState.totalRounds) {
    endMatch();
    return;
  }

  matchState.currentRound++;
  startRound();
}

function scheduleLocalAction(callback, delay) {
  const version = localTimerVersion;

  setTimeout(() => {
    if (onlineMode || version !== localTimerVersion) return;
    callback();
  }, delay);
}

function startRound() {
  const firstAsker = getFirstAskerForCurrentRound();
  localTimerVersion++;
  game = createGame();
  game.currentPlayer = firstAsker;
  game.muckingState = {
    player0: null,
    player1: null,
    player2: null,
    player3: null,
    currentAskerIndex: muckingAskerOrder.indexOf(firstAsker),
    askedCount: 0,
    muckingTeam: null,
    muckedPlayers: [],
  };
  gameActive = true;
  gamePhase = "mucking";
  updateUI();
  updateMatchUI();
  colorizeTeams();
  statusElement.textContent = `Runde ${matchState.currentRound} von ${matchState.totalRounds}: ${getPlayerDisplayName(firstAsker)} fragt zuerst.`;

  scheduleLocalAction(() => {
    startMuckingPhase();
  }, 500);
}

function startMuckingPhase() {
  if (onlineMode || !game || gamePhase !== "mucking") return;

  askPlayerToMuck();
}

function advanceMuckingAsker() {
  game.muckingState.askedCount++;
  game.muckingState.currentAskerIndex = (game.muckingState.currentAskerIndex + 1) % muckingAskerOrder.length;
}

function getMuckState(playerIdx) {
  return game.muckingState[`player${playerIdx}`];
}

function addMuckedPlayer(playerIdx) {
  if (!game.muckingState.muckedPlayers.includes(playerIdx)) {
    game.muckingState.muckedPlayers.push(playerIdx);
  }
}

function getMuckHandProfile(hand) {
  return hand.reduce((profile, card) => {
    const trump = isTrump(card);
    const trumpPower = trump ? getTrumpPower(card) : null;

    if (trump) {
      profile.trumpCount++;
      profile.trumpPowerSum += 12 - trumpPower;

      if (trumpPower <= 7) {
        profile.strongTrumpCount++;
      }
    }

    if (!trump && card.rank === "Ass") {
      profile.colorAceCount++;
    }

    profile.points += card.points;
    return profile;
  }, {
    trumpCount: 0,
    strongTrumpCount: 0,
    trumpPowerSum: 0,
    colorAceCount: 0,
    points: 0,
  });
}

function getMuckHandScore(hand) {
  const profile = getMuckHandProfile(hand);
  return (profile.trumpCount * 9)
    + (profile.strongTrumpCount * 8)
    + profile.trumpPowerSum
    + (profile.colorAceCount * 4)
    + Math.floor(profile.points / 2);
}

function canPlayerMuck(playerIdx, role = "asker") {
  const hand = game.hands[playerIdx];
  const profile = getMuckHandProfile(hand);
  const score = getMuckHandScore(hand);
  const threshold = role === "partner" ? 58 : 66;

  if (profile.trumpCount >= 6 && profile.strongTrumpCount >= 2) return true;
  if (profile.trumpCount >= 5 && profile.strongTrumpCount >= 3 && profile.points >= 24) return true;
  if (profile.trumpCount >= 4 && profile.strongTrumpCount >= 3 && profile.points >= 30) return true;

  return score >= threshold;
}

function shouldAiMuck(playerIdx, role = "asker") {
  if (!canPlayerMuck(playerIdx, role)) {
    return false;
  }

  const hand = game.hands[playerIdx];
  const profile = getMuckHandProfile(hand);
  const score = getMuckHandScore(hand);
  const model = getSelectedAiModel();
  const thresholds = model.muckThresholds;
  const threshold = thresholds[role] || thresholds.asker;

  return model.shouldMuck({
    playerIdx,
    role,
    hand,
    profile,
    score,
    threshold,
    game,
  });
}

function askPlayerToMuck() {
  if (onlineMode || !game || gamePhase !== "mucking") return;

  while (game.muckingState.askedCount < muckingAskerOrder.length) {
    const candidate = muckingAskerOrder[game.muckingState.currentAskerIndex];

    if (!getMuckState(candidate)) {
      break;
    }

    advanceMuckingAsker();
  }

  if (game.muckingState.askedCount >= muckingAskerOrder.length) {
    endMuckingPhase();
    return;
  }

  const asker = muckingAskerOrder[game.muckingState.currentAskerIndex];
  const partner = (asker + 2) % 4;

  const askerDisplayName = getPlayerDisplayName(asker);
  const partnerDisplayName = getPlayerDisplayName(partner);
  const canMuck = canPlayerMuck(asker, "asker");

  if (asker === playerIndex) {
    renderDecisionPrompt({
      title: `${askerDisplayName}, willst du mucken?`,
      detail: `Dein Partner ist ${partnerDisplayName}`,
      warning: canMuck ? "" : "Deine Karten sind zu schwach zum Mucken.",
      confirmLabel: "JA, ICH MUCK",
      confirmDisabled: !canMuck,
      onConfirm: () => handlePlayerMuckDecision(true),
      cancelLabel: "NEIN, ICH MUCK NICHT",
      onCancel: () => handlePlayerMuckDecision(false),
    });
  } else {
    statusElement.textContent = `${askerDisplayName} fragt ${partnerDisplayName}...`;

    scheduleLocalAction(() => {
      const computerMucks = canMuck && shouldAiMuck(asker, "asker");
      handleComputerMuckDecision(computerMucks, asker, partner);
    }, 1500);
  }
}

function handlePlayerMuckDecision(willMuck) {
  if (onlineMode) {
    return;
  }

  const asker = muckingAskerOrder[game.muckingState.currentAskerIndex];
  const partner = (asker + 2) % 4;

  if (willMuck && !canPlayerMuck(asker, "asker")) {
    statusElement.textContent = "Mit diesen Karten kannst du nicht mucken.";
    return;
  }

  if (willMuck) {
    game.muckingState[`player${asker}`] = "mucked";
    addMuckedPlayer(asker);
    recordMuck();
    playSound("click");

    const askerDisplayName = getPlayerDisplayName(asker);
    statusElement.textContent = `${askerDisplayName} muckt!`;

    scheduleLocalAction(() => {
      askPartnerToFollowMuck(asker, partner);
    }, 1000);
  } else {
    game.muckingState[`player${asker}`] = "not_mucked";

    const askerDisplayName = getPlayerDisplayName(asker);
    statusElement.textContent = `${askerDisplayName} muckt nicht!`;

    scheduleLocalAction(() => {
      advanceMuckingAsker();
      askPlayerToMuck();
    }, 1500);
  }
}

function handleComputerMuckDecision(willMuck, asker, partner) {
  if (onlineMode || !game || gamePhase !== "mucking") return;

  if (willMuck) {
    game.muckingState[`player${asker}`] = "mucked";
    addMuckedPlayer(asker);
    recordMuck();
    playSound("click");

    const askerDisplayName = getPlayerDisplayName(asker);
    statusElement.textContent = `${askerDisplayName} muckt!`;

    scheduleLocalAction(() => {
      askPartnerToFollowMuck(asker, partner);
    }, 1000);
  } else {
    game.muckingState[`player${asker}`] = "not_mucked";

    const askerDisplayName = getPlayerDisplayName(asker);
    statusElement.textContent = `${askerDisplayName} muckt nicht!`;

    scheduleLocalAction(() => {
      advanceMuckingAsker();
      askPlayerToMuck();
    }, 1500);
  }
}

function askPartnerToFollowMuck(asker, partner) {
  if (onlineMode || !game || gamePhase !== "mucking") return;

  const askerDisplayName = getPlayerDisplayName(asker);
  const partnerDisplayName = getPlayerDisplayName(partner);
  const partnerState = getMuckState(partner);

  if (partnerState === "not_mucked") {
    statusElement.textContent = `${partnerDisplayName} wurde bereits gefragt und hat abgelehnt. ${askerDisplayName} muckt alleine.`;

    scheduleLocalAction(() => {
      handlePartnerMuckDecision(false, asker, partner);
    }, 1200);
    return;
  }

  if (partnerState === "mucked") {
    statusElement.textContent = `${partnerDisplayName} muckt bereits mit.`;

    scheduleLocalAction(() => {
      handlePartnerMuckDecision(true, asker, partner);
    }, 900);
    return;
  }

  statusElement.textContent = `${partnerDisplayName}, willst du auch mucken?`;
  const canFollow = canPlayerMuck(partner, "partner");

  if (partner === playerIndex) {
    scheduleLocalAction(() => {
      if (!game || gamePhase !== "mucking") return;

      renderDecisionPrompt({
        title: `${partnerDisplayName}, willst du auch mucken?`,
        detail: `${askerDisplayName} muckt`,
        warning: canFollow ? "" : "Deine Karten sind zu schwach zum Mitmucken.",
        confirmLabel: "JA, ICH MUCK MIT",
        confirmDisabled: !canFollow,
        onConfirm: () => handlePartnerMuckDecision(true, asker, partner),
        cancelLabel: "NEIN, NICHT",
        onCancel: () => handlePartnerMuckDecision(false, asker, partner),
      });
    }, 800);
  } else {
    scheduleLocalAction(() => {
      const computerFollowsMuck = canFollow && shouldAiMuck(partner, "partner");
      handlePartnerMuckDecision(computerFollowsMuck, asker, partner);
    }, 2000);
  }
}

function handlePartnerMuckDecision(follows, asker, partner) {
  if (onlineMode) {
    return;
  }

  if (follows && !canPlayerMuck(partner, "partner")) {
    statusElement.textContent = "Mit diesen Karten kannst du nicht mitmucken.";
    return;
  }

  if (follows) {
    game.muckingState[`player${partner}`] = "mucked";
    addMuckedPlayer(partner);
    recordMuck();
    playSound("click");

    const askerDisplayName = getPlayerDisplayName(asker);
    const partnerDisplayName = getPlayerDisplayName(partner);
    statusElement.textContent = `${askerDisplayName} und ${partnerDisplayName} mucken!`;

    scheduleLocalAction(() => {
      endMuckingPhase();
    }, 1500);
  } else {
    game.muckingState[`player${partner}`] = "not_mucked";

    const askerDisplayName = getPlayerDisplayName(asker);
    const partnerDisplayName = getPlayerDisplayName(partner);
    statusElement.textContent = `${partnerDisplayName} muckt nicht mit - aber ${askerDisplayName} muckt alleine!`;

    scheduleLocalAction(() => {
      endMuckingPhase();
    }, 1500);
  }
}

function endMuckingPhase() {
  if (onlineMode || !game) return;

  gamePhase = "playing";

  const teamAMucked = game.muckingState.muckedPlayers.includes(0) || game.muckingState.muckedPlayers.includes(2);
  const teamBMucked = game.muckingState.muckedPlayers.includes(1) || game.muckingState.muckedPlayers.includes(3);

  if (teamAMucked && !teamBMucked) {
    game.muckingTeam = "teamA";
    statusElement.textContent = "Team A (Blau) muckt! Das Spiel beginnt!";
  } else if (teamBMucked && !teamAMucked) {
    game.muckingTeam = "teamB";
    statusElement.textContent = "Team B (Pink) muckt! Das Spiel beginnt!";
  } else if (teamAMucked && teamBMucked) {
    game.muckingTeam = "both";
    statusElement.textContent = "Alle mucken! Das Spiel beginnt!";
  } else {
    statusElement.textContent = "Niemand hat gemuckt! Runde wird neu gegeben...";
    scheduleLocalAction(() => {
      startRound();
    }, 2000);
    return;
  }

  updateUI();

  scheduleLocalAction(() => {
    playRound();
  }, 1500);
}

function getPlayerDisplayName(playerIdx) {
  if (onlineMode && onlinePlayers.length > 0) {
    const player = onlinePlayers.find(entry => entry.playerIndex === playerIdx);
    if (player) {
      return playerIdx === playerIndex ? `Du (${player.name})` : player.name;
    }
  }

  if (playerIdx === 1) return localPlayerName || "Du";
  if (playerIdx === 0) return "Spieler 4";
  if (playerIdx === 2) return "Spieler 2";
  if (playerIdx === 3) return "Spieler 3";
  return `Spieler ${playerIdx}`;
}

function getFirstAskerForCurrentRound() {
  const roundIndex = Math.max(matchState.currentRound - 1, 0);
  return muckingAskerOrder[roundIndex % muckingAskerOrder.length];
}

function updateRoundSelection() {
  if (!roundOptionButtons) return;

  roundOptionButtons.forEach(button => {
    const isActive = Number(button.dataset.rounds) === selectedRoundCount;
    button.classList.toggle("active", isActive);
  });
}

function setRoundOptionsEnabled(enabled) {
  if (!roundOptionButtons) return;

  roundOptionButtons.forEach(button => {
    button.disabled = !enabled;
  });
}

function updateMatchUI() {
  if (matchProgressElement) {
    matchProgressElement.textContent = `${matchState.currentRound} / ${matchState.totalRounds} Spiele`;
  }

  if (matchWinsAElement) {
    matchWinsAElement.textContent = matchState.roundWins.teamA;
  }

  if (matchWinsBElement) {
    matchWinsBElement.textContent = matchState.roundWins.teamB;
  }
}

function colorizeTeams() {
  for (let playerIdx = 0; playerIdx < 4; playerIdx++) {
    const team = getTeamOfPlayer(playerIdx);
    const box = getPlayerSeatElement(playerIdx);

    if (box) {
      box.style.backgroundColor = teamColors[team];
      box.style.borderColor = teamBorderColors[team];
      box.style.borderWidth = "3px";
    }
  }
}

function updateUI() {
  if (!game) return;

  renderHand();
  renderTrick();
  scoreAElement.textContent = game.scores.teamA;
  scoreBElement.textContent = game.scores.teamB;
  updatePlayerCardCounts(game.hands.map(hand => hand.length));
}

function renderHand() {
  handContainer.replaceChildren();
  const hand = game.hands[playerIndex];

  if (hand.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.textContent = "Keine Karten mehr";
    handContainer.appendChild(emptyMessage);
    return;
  }

  getSortedHandEntries(hand).forEach(({ card, index }) => {
    const isPlayable = gamePhase === "playing"
      && game.currentPlayer === playerIndex
      && (!onlineMode || !onlineAwaitingAction);
    const cardElement = createCardElement(card, index, isPlayable);
    handContainer.appendChild(cardElement);
  });
}

function getSortedHandEntries(hand) {
  return hand
    .map((card, index) => ({ card, index }))
    .sort((a, b) => compareCardsForHand(a.card, b.card));
}

function compareCardsForHand(a, b) {
  const aIsTrump = isTrump(a);
  const bIsTrump = isTrump(b);

  if (aIsTrump && bIsTrump) {
    return getTrumpPower(a) - getTrumpPower(b);
  }

  if (aIsTrump !== bIsTrump) {
    return aIsTrump ? -1 : 1;
  }

  const suitDifference = handSuitOrder.indexOf(a.suit) - handSuitOrder.indexOf(b.suit);
  if (suitDifference !== 0) {
    return suitDifference;
  }

  return getColorPower(a) - getColorPower(b);
}

function renderTrick() {
  trickArea.replaceChildren();

  game.currentTrick.forEach((play, index) => {
    const cardElement = createCardElement(play.card);
    const wrapper = document.createElement("div");
    wrapper.className = `trick-play trick-player-${play.player}`;

    const playerTeam = getTeamOfPlayer(play.player);
    wrapper.style.backgroundColor = teamColors[playerTeam];
    wrapper.style.border = `2px solid ${teamBorderColors[playerTeam]}`;
    wrapper.style.animation = `fadeInCard 0.35s ease-out ${index * 0.12}s both`;

    const playerNameEl = document.createElement("small");
    playerNameEl.textContent = getPlayerDisplayName(play.player);
    playerNameEl.style.display = "block";
    playerNameEl.style.marginTop = "5px";
    playerNameEl.style.color = teamBorderColors[playerTeam];
    playerNameEl.style.fontWeight = "bold";

    wrapper.appendChild(cardElement);
    wrapper.appendChild(playerNameEl);
    trickArea.appendChild(wrapper);
  });
}

function getPlayerSeatElement(playerIdx) {
  return document.querySelector(`.player[data-player="${playerIdx}"]`);
}

function getTrickTargetPosition(playerIdx, cardWidth, cardHeight) {
  const existingSlot = trickArea.querySelector(`.trick-player-${playerIdx}`);

  if (existingSlot) {
    const slotRect = existingSlot.getBoundingClientRect();
    return {
      x: slotRect.left + slotRect.width / 2 - cardWidth / 2,
      y: slotRect.top + slotRect.height / 2 - cardHeight / 2,
    };
  }

  const trickRect = trickArea.getBoundingClientRect();
  const point = trickTargetPoints[playerIdx] || { x: 0.5, y: 0.5 };

  return {
    x: trickRect.left + trickRect.width * point.x - cardWidth / 2,
    y: trickRect.top + trickRect.height * point.y - cardHeight / 2,
  };
}

function createCardElement(card, index = null, isPlayable = false) {
  const cardDiv = document.createElement("div");
  cardDiv.className = `card bavarian-card suit-${card.suit.toLowerCase()}`;
  cardDiv.style.backgroundColor = suitColorsBg[card.suit];
  cardDiv.style.borderColor = suitColors[card.suit];
  if (index !== null) {
    cardDiv.dataset.handIndex = String(index);
  }

  if (isPlayable) {
    const playableCards = getPlayableCards(game.hands[playerIndex], game.currentTrick, {
      playerIndex,
      muckingTeam: game.muckingTeam,
    });
    const canPlay = playableCards.some(c => c.suit === card.suit && c.rank === card.rank);

    if (canPlay) {
      cardDiv.classList.add("selectable");
      cardDiv.addEventListener("click", () => playCard(index));
    } else {
      cardDiv.classList.add("disabled");
    }
  }

  const cardContent = document.createElement("div");
  cardContent.className = "card-content bavarian-card-content";

  cardContent.appendChild(createCardCorner(card, "top"));
  cardContent.appendChild(createCardArt(card));
  cardContent.appendChild(createCardCorner(card, "bottom"));
  cardDiv.appendChild(cardContent);

  return cardDiv;
}

function createCardCorner(card, position) {
  const corner = document.createElement("div");
  corner.className = `card-corner card-corner-${position}`;
  corner.style.color = suitColors[card.suit];

  const rank = document.createElement("span");
  rank.className = "card-corner-rank";
  rank.textContent = rankDisplayNames[card.rank];

  const suit = document.createElement("span");
  suit.className = "card-corner-suit";
  suit.textContent = cardSymbolsText[card.suit];

  corner.appendChild(rank);
  corner.appendChild(suit);

  return corner;
}

function createCardArt(card) {
  const art = document.createElement("div");
  art.className = "card-art";
  art.style.color = suitColors[card.suit];

  if (faceCardLabels[card.rank]) {
    art.appendChild(createFaceCardArt(card));
  } else {
    art.appendChild(createPipGrid(card));
  }

  const suitLabel = document.createElement("span");
  suitLabel.className = "card-suit-label";
  suitLabel.textContent = suitDisplayNames[card.suit];
  art.appendChild(suitLabel);

  return art;
}

function createFaceCardArt(card) {
  const face = document.createElement("div");
  face.className = "face-card";

  const crown = document.createElement("div");
  crown.className = "face-card-crown";
  crown.textContent = card.rank === "Koenig" ? "\u265B" : cardSymbolsText[card.suit];

  const label = document.createElement("div");
  label.className = "face-card-label";
  label.textContent = faceCardLabels[card.rank];
  label.style.backgroundColor = suitColors[card.suit];

  const suit = document.createElement("div");
  suit.className = "face-card-suit";
  suit.textContent = cardSymbolsText[card.suit];

  face.appendChild(crown);
  face.appendChild(label);
  face.appendChild(suit);

  return face;
}

function createPipGrid(card) {
  const pipGrid = document.createElement("div");
  pipGrid.className = `pip-grid pip-count-${card.rank}`;
  const count = Number(card.rank);

  for (let i = 0; i < count; i++) {
    const pip = document.createElement("span");
    pip.className = "card-pip";
    pip.textContent = cardSymbolsText[card.suit];
    pipGrid.appendChild(pip);
  }

  return pipGrid;
}

function getLeadModeLabel(playerIdx) {
  const leadMode = getOpeningLeadMode(playerIdx, game.muckingTeam);

  if (leadMode === "trump") {
    return "Trumpf";
  }

  if (leadMode === "color") {
    return "Farbe";
  }

  return null;
}

function getCannotPlayMessage(playerIdx) {
  if (game.currentTrick.length > 0) {
    return "Diese Karte kannst du nicht spielen!";
  }

  const leadLabel = getLeadModeLabel(playerIdx);
  return leadLabel ? `Du musst, wenn moeglich, ${leadLabel} anspielen.` : "Diese Karte kannst du nicht spielen!";
}

function getOpeningCardChoice(cards, playerIdx) {
  const leadMode = getOpeningLeadMode(playerIdx, game.muckingTeam);

  if (leadMode === "trump") {
    const trumpCards = cards.filter(card => isTrump(card));
    const targetCards = trumpCards.length > 0 ? trumpCards : cards;
    return [...targetCards].sort((a, b) => {
      if (isTrump(a) && isTrump(b)) return getTrumpPower(a) - getTrumpPower(b);
      if (!isTrump(a) && !isTrump(b)) return getColorPower(a) - getColorPower(b);
      return isTrump(a) ? -1 : 1;
    })[0];
  }

  if (leadMode === "color") {
    const colorCards = cards.filter(card => !isTrump(card));
    const targetCards = colorCards.length > 0 ? colorCards : cards;
    return [...targetCards].sort((a, b) => {
      if (!isTrump(a) && !isTrump(b)) return getColorPower(a) - getColorPower(b);
      if (isTrump(a) && isTrump(b)) return getTrumpPower(a) - getTrumpPower(b);
      return !isTrump(a) ? -1 : 1;
    })[0];
  }

  return cards[0];
}

function compareCardsWeakToStrong(a, b) {
  const aIsTrump = isTrump(a);
  const bIsTrump = isTrump(b);

  if (aIsTrump !== bIsTrump) {
    return aIsTrump ? 1 : -1;
  }

  if (aIsTrump && bIsTrump) {
    return getTrumpPower(b) - getTrumpPower(a);
  }

  const suitDifference = handSuitOrder.indexOf(a.suit) - handSuitOrder.indexOf(b.suit);
  if (suitDifference !== 0) {
    return suitDifference;
  }

  return getColorPower(b) - getColorPower(a);
}

function compareCardsStrongToWeak(a, b) {
  return compareCardsWeakToStrong(b, a);
}

function getLowestCostCard(cards) {
  return [...cards].sort((a, b) => {
    const pointDifference = a.points - b.points;
    if (pointDifference !== 0) return pointDifference;
    return compareCardsWeakToStrong(a, b);
  })[0];
}

function getHighestValueCard(cards) {
  return [...cards].sort((a, b) => {
    const pointDifference = b.points - a.points;
    if (pointDifference !== 0) return pointDifference;
    return compareCardsStrongToWeak(a, b);
  })[0];
}

function getWinningAiCards(cards, playerIdx) {
  return cards.filter(card => {
    const testTrick = [...game.currentTrick, { player: playerIdx, card }];
    const winner = determineTrickWinner(testTrick);
    return winner.player === playerIdx;
  });
}

function chooseNormalAiCard(playerIdx, playableCards) {
  if (game.currentTrick.length === 0) {
    return getOpeningCardChoice(playableCards, playerIdx);
  }

  const winningCards = getWinningAiCards(playableCards, playerIdx);
  return winningCards.length > 0 ? winningCards[0] : playableCards[0];
}

function chooseHardAiOpeningCard(playerIdx, playableCards) {
  const leadMode = getOpeningLeadMode(playerIdx, game.muckingTeam);

  if (leadMode === "trump") {
    const trumpCards = playableCards.filter(card => isTrump(card));
    return trumpCards.length > 0 ? [...trumpCards].sort(compareCardsStrongToWeak)[0] : getHighestValueCard(playableCards);
  }

  if (leadMode === "color") {
    const colorCards = playableCards.filter(card => !isTrump(card));
    return colorCards.length > 0 ? getHighestValueCard(colorCards) : getLowestCostCard(playableCards);
  }

  return getHighestValueCard(playableCards);
}

function chooseHardAiCard(playerIdx, playableCards) {
  if (game.currentTrick.length === 0) {
    return chooseHardAiOpeningCard(playerIdx, playableCards);
  }

  const currentWinner = determineTrickWinner(game.currentTrick);
  const teamAlreadyWinning = getTeamOfPlayer(currentWinner.player) === getTeamOfPlayer(playerIdx);

  if (teamAlreadyWinning) {
    return game.currentTrick.length === 3 ? getHighestValueCard(playableCards) : getLowestCostCard(playableCards);
  }

  const winningCards = getWinningAiCards(playableCards, playerIdx);
  return winningCards.length > 0 ? getLowestCostCard(winningCards) : getLowestCostCard(playableCards);
}

function chooseAiCard(playerIdx, playableCards) {
  return getSelectedAiModel().chooseCard(playerIdx, playableCards, game);
}

function playCard(cardIndex) {
  if (!gameActive || gamePhase !== "playing") return;
  if (game.currentPlayer !== playerIndex) return;

  const card = game.hands[playerIndex][cardIndex];
  if (!card) return;

  if (onlineMode) {
    if (onlineAwaitingAction) return;
    onlineAwaitingAction = true;
    updateUI();
    sendOnline({ type: "playCard", card });
    return;
  }

  if (!canPlayCard(game.hands[playerIndex], card, game.currentTrick, { playerIndex, muckingTeam: game.muckingTeam })) {
    statusElement.textContent = getCannotPlayMessage(playerIndex);
    return;
  }

  const playedCardElement = handContainer.querySelector(`.card[data-hand-index="${cardIndex}"]`);
  if (playedCardElement) {
    animateCardToTrick(playedCardElement, playerIndex);
  }

  game.hands[playerIndex].splice(cardIndex, 1);
  game.currentTrick.push({
    player: playerIndex,
    card,
  });
  playSound("card");

  game.currentPlayer = (game.currentPlayer + 1) % 4;
  updateUI();

  if (game.currentTrick.length === 4) {
    scheduleLocalAction(() => {
      finishTrick();
    }, 1500);
  } else {
    scheduleLocalAction(() => {
      playRound();
    }, 1000);
  }
}

function animateCardToTrick(cardElement, playerIdx) {
  const animCard = cardElement.cloneNode(true);
  animCard.style.position = "fixed";
  animCard.style.zIndex = "1000";
  animCard.style.pointerEvents = "none";
  animCard.classList.remove("selectable", "disabled");

  const rect = cardElement.getBoundingClientRect();
  animCard.style.left = rect.left + "px";
  animCard.style.top = rect.top + "px";
  animCard.style.width = rect.width + "px";
  animCard.style.height = rect.height + "px";

  document.body.appendChild(animCard);

  const target = getTrickTargetPosition(playerIdx, rect.width, rect.height);

  setTimeout(() => {
    animCard.style.transition = "all 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)";
    animCard.style.left = target.x + "px";
    animCard.style.top = target.y + "px";
    animCard.style.transform = "scale(1) rotate(0deg)";
  }, 10);

  setTimeout(() => {
    animCard.remove();
  }, 650);
}

function animateComputerCardPlay(playerIdx, card) {
  const animCard = createCardElement(card);
  animCard.style.position = "fixed";
  animCard.style.zIndex = "1000";
  animCard.style.pointerEvents = "none";

  let startX;
  let startY;
  const playerSeat = getPlayerSeatElement(playerIdx);

  if (playerSeat) {
    const boxRect = playerSeat.getBoundingClientRect();
    startX = boxRect.left + boxRect.width / 2 - 50;
    startY = boxRect.top + boxRect.height / 2 - 65;
  } else {
    startX = window.innerWidth / 2 - 50;
    startY = window.innerHeight / 2 - 65;
  }

  animCard.style.left = startX + "px";
  animCard.style.top = startY + "px";
  animCard.style.width = "100px";
  animCard.style.height = "130px";
  animCard.style.boxShadow = "0 4px 8px rgba(0,0,0,0.2)";

  document.body.appendChild(animCard);

  const target = getTrickTargetPosition(playerIdx, 100, 130);

  setTimeout(() => {
    animCard.style.transition = "all 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)";
    animCard.style.left = target.x + "px";
    animCard.style.top = target.y + "px";
    animCard.style.transform = "scale(1) rotate(0deg)";
  }, 10);

  setTimeout(() => {
    animCard.remove();
  }, 650);
}

function playRound() {
  if (onlineMode) return;

  if (!game || !gameActive || gamePhase !== "playing") {
    return;
  }

  if (game.currentTrick.length === 0 && game.hands.every(hand => hand.length === 0)) {
    endGame();
    return;
  }

  if (game.currentPlayer === playerIndex) {
    const leadLabel = game.currentTrick.length === 0 ? getLeadModeLabel(playerIndex) : null;
    statusElement.textContent = leadLabel
      ? `Du bist dran! Spiele, wenn moeglich, ${leadLabel} an.`
      : "Du bist dran! Waehle eine Karte.";
    return;
  }

  const playerDisplayName = getPlayerDisplayName(game.currentPlayer);
  statusElement.textContent = `${playerDisplayName} ueberlegt...`;

  scheduleLocalAction(() => {
    playComputerCard();
  }, 1500);
}

function playComputerCard() {
  if (onlineMode || !gameActive || gamePhase !== "playing" || !game) return;

  const currentPlayer = game.currentPlayer;
  if (currentPlayer === playerIndex) return;

  const playableCards = getPlayableCards(game.hands[currentPlayer], game.currentTrick, {
    playerIndex: currentPlayer,
    muckingTeam: game.muckingTeam,
  });

  if (playableCards.length === 0) {
    statusElement.textContent = "Spieler hat keine Karten!";
    return;
  }

  const selectedCard = chooseAiCard(currentPlayer, playableCards);

  const cardIndex = game.hands[currentPlayer].indexOf(selectedCard);

  animateComputerCardPlay(currentPlayer, selectedCard);

  game.hands[currentPlayer].splice(cardIndex, 1);
  game.currentTrick.push({
    player: currentPlayer,
    card: selectedCard,
  });
  playSound("card");

  game.currentPlayer = (game.currentPlayer + 1) % 4;
  updateUI();

  if (game.currentTrick.length === 4) {
    scheduleLocalAction(() => {
      finishTrick();
    }, 1500);
  } else {
    scheduleLocalAction(() => {
      playRound();
    }, 1000);
  }
}

function finishTrick() {
  if (onlineMode || !gameActive || gamePhase !== "playing" || !game) return;

  const winner = determineTrickWinner(game.currentTrick);
  const points = calculateTrickPoints(game.currentTrick);

  const winnerTeam = getTeamOfPlayer(winner.player);
  game.scores[winnerTeam] += points;
  recordTrick(winner.player, winnerTeam, points);
  playSound("trick");

  game.finishedTricks.push({
    winner: winner.player,
    trick: game.currentTrick,
    points,
  });

  const winnerDisplayName = getPlayerDisplayName(winner.player);
  statusElement.textContent = `${winnerDisplayName} gewinnt den Stich! (+${points} Punkte)`;

  game.currentTrick = [];
  game.currentPlayer = winner.player;

  updateUI();

  scheduleLocalAction(() => {
    if (!game || !gameActive || gamePhase !== "playing") return;

    if (game.hands.every(hand => hand.length === 0)) {
      endGame();
      return;
    }

    playRound();
  }, 2000);
}

function updatePlayerCardCounts(cardCounts) {
  cardCounts.forEach((count, index) => {
    const playerElement = getPlayerSeatElement(index);
    const cardsElement = playerElement ? playerElement.querySelector(".player-cards") : null;

    if (cardsElement) {
      cardsElement.textContent = `${count} Karten`;
    }
  });
}

function endGame() {
  if (onlineMode || !game) return;

  gameActive = false;
  gamePhase = "round-finished";

  const roundWinner = getRoundWinner();
  recordRoundFinished(roundWinner);

  if (roundWinner) {
    matchState.roundWins[roundWinner]++;
    statusElement.textContent = `${getTeamDisplayName(roundWinner)} gewinnt Runde ${matchState.currentRound}!`;
    playSound("win");
  } else {
    statusElement.textContent = `Runde ${matchState.currentRound} endet unentschieden.`;
  }

  updateMatchUI();

  scheduleLocalAction(() => {
    startNextRound();
  }, 2200);
}

function getRoundWinner() {
  if (game.scores.teamA > game.scores.teamB) return "teamA";
  if (game.scores.teamB > game.scores.teamA) return "teamB";
  return null;
}

function getTeamDisplayName(team) {
  if (team === "teamA") return "Team A (Blau)";
  if (team === "teamB") return "Team B (Pink)";
  return "Kein Team";
}

function endMatch() {
  matchState.active = false;
  gameActive = false;
  gamePhase = "match-finished";
  newGameBtn.textContent = "Neue Partie starten";
  newGameBtn.disabled = false;
  setRoundOptionsEnabled(true);
  updateAiModelSelection();
  updateMatchUI();

  const winsA = matchState.roundWins.teamA;
  const winsB = matchState.roundWins.teamB;
  renderStatsSummary();

  if (winsA > winsB) {
    statusElement.textContent = `Partie beendet: Team A (Blau) gewinnt ${winsA}:${winsB}.`;
  } else if (winsB > winsA) {
    statusElement.textContent = `Partie beendet: Team B (Pink) gewinnt ${winsB}:${winsA}.`;
  } else {
    statusElement.textContent = `Partie beendet: Unentschieden ${winsA}:${winsB}.`;
  }
}
