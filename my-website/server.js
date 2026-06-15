const http = require("http");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { WebSocketServer } = require("ws");

const publicDir = path.join(__dirname, "src");
const logicContext = {};
vm.createContext(logicContext);
vm.runInContext(fs.readFileSync(path.join(publicDir, "scripts", "gameLogic.js"), "utf8"), logicContext);

const {
  createGame,
  getTeamOfPlayer,
  determineTrickWinner,
  calculateTrickPoints,
  getPlayableCards,
  canPlayCard,
  isTrump,
  getTrumpPower,
  getColorPower,
} = logicContext;

const rooms = new Map();
const seats = [0, 1, 2, 3];
const muckingAskerOrder = [0, 1, 2, 3];

const server = http.createServer((req, res) => {
  const requestUrl = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  const safePath = path.normalize(requestUrl).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(publicDir, safePath);

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    res.writeHead(200, { "Content-Type": getContentType(filePath) });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });

wss.on("connection", ws => {
  ws.on("message", raw => {
    let message;
    try {
      message = JSON.parse(raw);
    } catch {
      send(ws, "error", { message: "Ungueltige Nachricht." });
      return;
    }

    handleMessage(ws, message);
  });

  ws.on("close", () => leaveRoom(ws));
});

function handleMessage(ws, message) {
  if (message.type === "createRoom") {
    createRoom(ws, message.name);
    return;
  }

  if (message.type === "joinRoom") {
    joinRoom(ws, message.roomCode, message.name);
    return;
  }

  const room = rooms.get(ws.roomCode);
  if (!room) {
    send(ws, "error", { message: "Du bist in keinem Raum." });
    return;
  }

  if (message.type === "startMatch") {
    startMatch(room, ws, Number(message.totalRounds));
  } else if (message.type === "muckDecision") {
    handleMuckDecision(room, ws.playerIndex, Boolean(message.willMuck));
  } else if (message.type === "playCard") {
    handlePlayCard(room, ws.playerIndex, message.card);
  }
}

function createRoom(ws, name) {
  leaveRoom(ws);

  const roomCode = makeRoomCode();
  const room = {
    code: roomCode,
    clients: new Map(),
    hostId: makeClientId(),
    match: {
      totalRounds: 10,
      currentRound: 0,
      roundWins: { teamA: 0, teamB: 0 },
      active: false,
    },
    game: null,
    phase: "waiting",
    prompt: null,
    roundId: 0,
    status: "Warte auf 4 Spieler.",
  };

  rooms.set(roomCode, room);
  addClientToRoom(room, ws, name, room.hostId);
  broadcast(room);
}

function joinRoom(ws, roomCode, name) {
  leaveRoom(ws);

  const room = rooms.get(String(roomCode || "").trim().toUpperCase());
  if (!room) {
    send(ws, "error", { message: "Raum nicht gefunden." });
    return;
  }

  if (room.clients.size >= 4) {
    send(ws, "error", { message: "Der Raum ist voll." });
    return;
  }

  if (room.match.active) {
    send(ws, "error", { message: "Die Partie laeuft bereits." });
    return;
  }

  addClientToRoom(room, ws, name, makeClientId());
  broadcast(room);
}

function addClientToRoom(room, ws, name, clientId) {
  const occupiedSeats = new Set([...room.clients.values()].map(client => client.playerIndex));
  const playerIndex = seats.find(seat => !occupiedSeats.has(seat));

  ws.roomCode = room.code;
  ws.clientId = clientId;
  ws.playerIndex = playerIndex;
  room.clients.set(clientId, {
    id: clientId,
    ws,
    playerIndex,
    name: cleanName(name) || `Spieler ${playerIndex + 1}`,
  });
}

function leaveRoom(ws) {
  if (!ws.roomCode || !ws.clientId) return;

  const room = rooms.get(ws.roomCode);
  if (room) {
    room.clients.delete(ws.clientId);

    if (room.clients.size === 0) {
      rooms.delete(room.code);
    } else {
      room.status = "Ein Spieler hat den Raum verlassen.";
      room.phase = room.match.active ? "paused" : "waiting";
      broadcast(room);
    }
  }

  ws.roomCode = null;
  ws.clientId = null;
  ws.playerIndex = null;
}

function startMatch(room, ws, totalRounds) {
  if (ws.clientId !== room.hostId) {
    send(ws, "error", { message: "Nur der Host kann starten." });
    return;
  }

  if (room.clients.size !== 4) {
    send(ws, "error", { message: "Es muessen 4 Spieler im Raum sein." });
    return;
  }

  const rounds = [10, 20, 30].includes(totalRounds) ? totalRounds : 10;
  room.match = {
    totalRounds: rounds,
    currentRound: 0,
    roundWins: { teamA: 0, teamB: 0 },
    active: true,
  };
  startNextRound(room);
}

function startNextRound(room) {
  if (!room.match.active) return;

  if (room.match.currentRound >= room.match.totalRounds) {
    endMatch(room);
    return;
  }

  room.match.currentRound++;
  startRound(room);
}

function startRound(room) {
  const firstAsker = getFirstAskerForRound(room.match.currentRound);
  room.roundId++;
  room.game = createGame();
  room.game.currentPlayer = firstAsker;
  room.game.muckingTeam = null;
  room.game.muckingState = {
    player0: null,
    player1: null,
    player2: null,
    player3: null,
    currentAskerIndex: muckingAskerOrder.indexOf(firstAsker),
    askedCount: 0,
    muckedPlayers: [],
  };
  room.phase = "mucking";
  room.prompt = null;
  room.status = `Runde ${room.match.currentRound}: ${getPlayerDisplayName(firstAsker)} fragt zuerst.`;
  broadcast(room);

  scheduleRoom(room, () => askPlayerToMuck(room), 600);
}

function askPlayerToMuck(room) {
  const state = room.game.muckingState;

  while (state.askedCount < muckingAskerOrder.length) {
    const candidate = muckingAskerOrder[state.currentAskerIndex];
    if (!getMuckState(room, candidate)) break;
    advanceMuckingAsker(room);
  }

  if (state.askedCount >= muckingAskerOrder.length) {
    endMuckingPhase(room);
    return;
  }

  const asker = muckingAskerOrder[state.currentAskerIndex];
  const partner = (asker + 2) % 4;
  room.prompt = {
    type: "asker",
    playerIndex: asker,
    asker,
    partner,
    canMuck: canPlayerMuck(room, asker, "asker"),
  };
  room.status = `${getPlayerDisplayName(asker)} ist gefragt: mucken oder nicht?`;
  broadcast(room);
}

function handleMuckDecision(room, playerIndex, willMuck) {
  if (room.phase !== "mucking" || !room.prompt || room.prompt.playerIndex !== playerIndex) return;

  if (willMuck && !canPlayerMuck(room, playerIndex, room.prompt.type === "partner" ? "partner" : "asker")) {
    send(room.clients.get(getClientIdByPlayer(room, playerIndex)).ws, "error", { message: "Deine Karten sind zu schwach." });
    return;
  }

  if (room.prompt.type === "asker") {
    handleAskerDecision(room, playerIndex, willMuck);
  } else {
    handlePartnerDecision(room, room.prompt.asker, playerIndex, willMuck);
  }
}

function handleAskerDecision(room, asker, willMuck) {
  const partner = (asker + 2) % 4;

  if (!willMuck) {
    room.game.muckingState[`player${asker}`] = "not_mucked";
    room.status = `${getPlayerDisplayName(asker)} muckt nicht.`;
    room.prompt = null;
    advanceMuckingAsker(room);
    broadcast(room);
    scheduleRoom(room, () => askPlayerToMuck(room), 700);
    return;
  }

  room.game.muckingState[`player${asker}`] = "mucked";
  addMuckedPlayer(room, asker);
  room.status = `${getPlayerDisplayName(asker)} muckt.`;
  room.prompt = null;
  broadcast(room);
  scheduleRoom(room, () => askPartnerToFollowMuck(room, asker, partner), 700);
}

function askPartnerToFollowMuck(room, asker, partner) {
  const partnerState = getMuckState(room, partner);

  if (partnerState === "not_mucked") {
    room.status = `${getPlayerDisplayName(partner)} hat bereits abgelehnt. ${getPlayerDisplayName(asker)} muckt alleine.`;
    broadcast(room);
    scheduleRoom(room, () => handlePartnerDecision(room, asker, partner, false), 900);
    return;
  }

  room.prompt = {
    type: "partner",
    playerIndex: partner,
    asker,
    partner,
    canMuck: canPlayerMuck(room, partner, "partner"),
  };
  room.status = `${getPlayerDisplayName(partner)} kann mitmucken.`;
  broadcast(room);
}

function handlePartnerDecision(room, asker, partner, follows) {
  if (follows) {
    room.game.muckingState[`player${partner}`] = "mucked";
    addMuckedPlayer(room, partner);
    room.status = `${getPlayerDisplayName(asker)} und ${getPlayerDisplayName(partner)} mucken.`;
  } else {
    room.game.muckingState[`player${partner}`] = "not_mucked";
    room.status = `${getPlayerDisplayName(asker)} muckt alleine.`;
  }

  room.prompt = null;
  broadcast(room);
  scheduleRoom(room, () => endMuckingPhase(room), 900);
}

function endMuckingPhase(room) {
  const mucked = room.game.muckingState.muckedPlayers;
  const teamAMucked = mucked.includes(0) || mucked.includes(2);
  const teamBMucked = mucked.includes(1) || mucked.includes(3);

  if (teamAMucked && !teamBMucked) {
    room.game.muckingTeam = "teamA";
    room.status = "Team A (Blau) muckt. Das Spiel beginnt.";
  } else if (teamBMucked && !teamAMucked) {
    room.game.muckingTeam = "teamB";
    room.status = "Team B (Pink) muckt. Das Spiel beginnt.";
  } else if (teamAMucked && teamBMucked) {
    room.game.muckingTeam = "both";
    room.status = "Alle mucken. Das Spiel beginnt.";
  } else {
    room.status = "Niemand hat gemuckt. Runde wird neu gegeben.";
    room.prompt = null;
    broadcast(room);
    scheduleRoom(room, () => startRound(room), 1300);
    return;
  }

  room.phase = "playing";
  room.prompt = null;
  broadcast(room);
}

function handlePlayCard(room, playerIndex, card) {
  if (room.phase !== "playing" || room.game.currentPlayer !== playerIndex) return;

  const hand = room.game.hands[playerIndex];
  const cardIndex = hand.findIndex(handCard => handCard.suit === card.suit && handCard.rank === card.rank);
  if (cardIndex === -1) return;

  const selectedCard = hand[cardIndex];
  const canPlay = canPlayCard(hand, selectedCard, room.game.currentTrick, {
    playerIndex,
    muckingTeam: room.game.muckingTeam,
  });

  if (!canPlay) {
    send(room.clients.get(getClientIdByPlayer(room, playerIndex)).ws, "error", { message: "Diese Karte kannst du nicht spielen." });
    return;
  }

  hand.splice(cardIndex, 1);
  room.game.currentTrick.push({ player: playerIndex, card: selectedCard });
  room.game.currentPlayer = (room.game.currentPlayer + 1) % 4;
  room.status = `${getPlayerDisplayName(playerIndex)} spielt ${selectedCard.suit} ${selectedCard.rank}.`;

  if (room.game.currentTrick.length === 4) {
    finishTrick(room);
  } else {
    broadcast(room);
  }
}

function finishTrick(room) {
  const winner = determineTrickWinner(room.game.currentTrick);
  const points = calculateTrickPoints(room.game.currentTrick);
  const winnerTeam = getTeamOfPlayer(winner.player);
  room.game.scores[winnerTeam] += points;
  room.game.finishedTricks.push({
    winner: winner.player,
    trick: room.game.currentTrick,
    points,
  });
  room.game.currentPlayer = winner.player;
  room.phase = "resolving";
  room.status = `${getPlayerDisplayName(winner.player)} gewinnt den Stich (+${points}).`;
  broadcast(room);

  scheduleRoom(room, () => {
    room.game.currentTrick = [];

    if (room.game.hands.every(hand => hand.length === 0)) {
      endRound(room);
      return;
    }

    room.phase = "playing";
    room.status = `${getPlayerDisplayName(room.game.currentPlayer)} ist dran.`;
    broadcast(room);
  }, 1600);
}

function endRound(room) {
  const roundWinner = getRoundWinner(room.game.scores);
  room.phase = "round-finished";

  if (roundWinner) {
    room.match.roundWins[roundWinner]++;
    room.status = `${getTeamDisplayName(roundWinner)} gewinnt Runde ${room.match.currentRound}.`;
  } else {
    room.status = `Runde ${room.match.currentRound} endet unentschieden.`;
  }

  broadcast(room);
  scheduleRoom(room, () => startNextRound(room), 2200);
}

function endMatch(room) {
  room.match.active = false;
  room.phase = "match-finished";
  const winsA = room.match.roundWins.teamA;
  const winsB = room.match.roundWins.teamB;

  if (winsA > winsB) {
    room.status = `Partie beendet: Team A (Blau) gewinnt ${winsA}:${winsB}.`;
  } else if (winsB > winsA) {
    room.status = `Partie beendet: Team B (Pink) gewinnt ${winsB}:${winsA}.`;
  } else {
    room.status = `Partie beendet: Unentschieden ${winsA}:${winsB}.`;
  }

  broadcast(room);
}

function broadcast(room) {
  for (const client of room.clients.values()) {
    send(client.ws, "state", makeSnapshot(room, client.playerIndex));
  }
}

function scheduleRoom(room, callback, delay) {
  const roundId = room.roundId;

  setTimeout(() => {
    const liveRoom = rooms.get(room.code);

    if (!liveRoom || liveRoom.roundId !== roundId) {
      return;
    }

    callback();
  }, delay);
}

function makeSnapshot(room, playerIndex) {
  const players = [...room.clients.values()]
    .map(client => ({
      playerIndex: client.playerIndex,
      name: client.name,
      connected: client.ws.readyState === 1,
      host: client.id === room.hostId,
    }))
    .sort((a, b) => a.playerIndex - b.playerIndex);

  const game = room.game;

  return {
    roomCode: room.code,
    you: playerIndex,
    host: getClientIdByPlayer(room, playerIndex) === room.hostId,
    players,
    phase: room.phase,
    status: room.status,
    prompt: room.prompt,
    match: room.match,
    game: game ? {
      hand: game.hands[playerIndex],
      handCounts: game.hands.map(hand => hand.length),
      currentTrick: game.currentTrick,
      currentPlayer: game.currentPlayer,
      muckingTeam: game.muckingTeam,
      scores: game.scores,
      finishedTricks: game.finishedTricks,
    } : null,
  };
}

function send(ws, type, payload) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify({ type, ...payload }));
  }
}

function getMuckState(room, playerIndex) {
  return room.game.muckingState[`player${playerIndex}`];
}

function advanceMuckingAsker(room) {
  room.game.muckingState.askedCount++;
  room.game.muckingState.currentAskerIndex = (room.game.muckingState.currentAskerIndex + 1) % muckingAskerOrder.length;
}

function addMuckedPlayer(room, playerIndex) {
  if (!room.game.muckingState.muckedPlayers.includes(playerIndex)) {
    room.game.muckingState.muckedPlayers.push(playerIndex);
  }
}

function canPlayerMuck(room, playerIndex, role = "asker") {
  const hand = room.game.hands[playerIndex];
  const profile = getMuckHandProfile(hand);
  const score = getMuckHandScore(hand);
  const threshold = role === "partner" ? 58 : 66;

  if (profile.trumpCount >= 6 && profile.strongTrumpCount >= 2) return true;
  if (profile.trumpCount >= 5 && profile.strongTrumpCount >= 3 && profile.points >= 24) return true;
  if (profile.trumpCount >= 4 && profile.strongTrumpCount >= 3 && profile.points >= 30) return true;

  return score >= threshold;
}

function getMuckHandProfile(hand) {
  return hand.reduce((profile, card) => {
    const trump = isTrump(card);
    const trumpPower = trump ? getTrumpPower(card) : null;

    if (trump) {
      profile.trumpCount++;
      profile.trumpPowerSum += 12 - trumpPower;
      if (trumpPower <= 7) profile.strongTrumpCount++;
    }

    if (!trump && card.rank === "Ass") profile.colorAceCount++;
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

function getRoundWinner(scores) {
  if (scores.teamA > scores.teamB) return "teamA";
  if (scores.teamB > scores.teamA) return "teamB";
  return null;
}

function getFirstAskerForRound(roundNumber) {
  return muckingAskerOrder[(roundNumber - 1) % muckingAskerOrder.length];
}

function getClientIdByPlayer(room, playerIndex) {
  for (const client of room.clients.values()) {
    if (client.playerIndex === playerIndex) return client.id;
  }
  return null;
}

function getPlayerDisplayName(playerIndex) {
  if (playerIndex === 1) return "Spieler 1";
  if (playerIndex === 0) return "Spieler 4";
  if (playerIndex === 2) return "Spieler 2";
  if (playerIndex === 3) return "Spieler 3";
  return `Spieler ${playerIndex}`;
}

function getTeamDisplayName(team) {
  if (team === "teamA") return "Team A (Blau)";
  if (team === "teamB") return "Team B (Pink)";
  return "Kein Team";
}

function makeRoomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";

  do {
    code = "";
    for (let i = 0; i < 5; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  } while (rooms.has(code));

  return code;
}

function makeClientId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function cleanName(name) {
  return String(name || "").trim().slice(0, 18);
}

function getContentType(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".js")) return "application/javascript; charset=utf-8";
  return "application/octet-stream";
}

const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || "0.0.0.0";

server.listen(port, host, () => {
  console.log(`Mucken Online Server: http://localhost:${port}`);
  console.log(`Im WLAN erreichbar ueber: http://DEINE-IPV4:${port}`);
});
