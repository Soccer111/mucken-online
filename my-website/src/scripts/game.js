let game = null;
let playerIndex = 1;  // Du bist jetzt Spieler 1
let gameActive = false;
let gamePhase = 'mucking';  // mucking, playing, finished

let handContainer;
let trickArea;
let statusElement;
let scoreAElement;
let scoreBElement;
let newGameBtn;

// Bayerische Schafkopf Karten-Symbole - Text basiert
const cardSymbolsText = {
  'Eichel': '♣',
  'Blatt': '♠',
  'Herz': '♥',
  'Schellen': '♦'
};

// Farben für die Symbole - Bayerisch
const suitColors = {
  'Eichel': '#2d5016',    // Dunkelgrün
  'Blatt': '#1a1a1a',     // Schwarz
  'Herz': '#c41e3a',      // Rot
  'Schellen': '#f4a000'   // Gold
};

const suitColorsBg = {
  'Eichel': '#e8f5e9',    // Hellgrün
  'Blatt': '#f5f5f5',     // Hellgrau
  'Herz': '#ffebee',      // Hellrot
  'Schellen': '#fff3e0'   // Hellgold
};

// Team Farben
const teamColors = {
  'teamA': '#E3F2FD',    // Helles Blau
  'teamB': '#FCE4EC'     // Helles Pink
};

const teamBorderColors = {
  'teamA': '#1976D2',    // Dunkles Blau
  'teamB': '#C2185B'     // Dunkles Pink
};

// Spieler-Namen für Anzeige
const playerNames = {
  0: 'Spieler 4',
  1: 'Du (Spieler 1)',
  2: 'Spieler 2',
  3: 'Spieler 3'
};

// Warte bis DOM geladen ist
document.addEventListener('DOMContentLoaded', function() {
  handContainer = document.getElementById('hand-container');
  trickArea = document.getElementById('current-trick');
  statusElement = document.getElementById('current-status');
  scoreAElement = document.getElementById('scoreA');
  scoreBElement = document.getElementById('scoreB');
  newGameBtn = document.getElementById('new-game-btn');

  if (!handContainer) console.error('❌ hand-container nicht gefunden!');
  if (!newGameBtn) console.error('❌ new-game-btn nicht gefunden!');

  newGameBtn.addEventListener('click', startNewGame);
  startNewGame();
});

function startNewGame() {
  game = createGame();
  game.muckingState = {
    player0: null,
    player1: null,
    player2: null,
    player3: null,
    currentAsker: 0,
    muckingTeam: null,
    muckedPlayers: []
  };
  gameActive = true;
  gamePhase = 'mucking';
  updateUI();
  colorizeTeams();
  
  setTimeout(() => {
    startMuckingPhase();
  }, 500);
}

function startMuckingPhase() {
  game.muckingState.currentAsker = 0;
  askPlayerToMuck();
}

function askPlayerToMuck() {
  const asker = game.muckingState.currentAsker;
  const partner = (asker + 2) % 4;
  
  if (asker === 4) {
    endMuckingPhase();
    return;
  }

  let askerDisplayName = getPlayerDisplayName(asker);
  let partnerDisplayName = getPlayerDisplayName(partner);

  if (asker === playerIndex) {
    // Du fragst deinen Partner
    statusElement.innerHTML = `
      <p><strong>${askerDisplayName}, willst du mucken?</strong></p>
      <p style="font-size: 0.9em; margin-top: 5px; color: #666;">Dein Partner ist ${partnerDisplayName}</p>
      <div style="margin-top: 15px; display: flex; gap: 10px; justify-content: center;">
        <button class="btn btn-success" onclick="handlePlayerMuckDecision(true)">✅ JA, ICH MUCK</button>
        <button class="btn btn-danger" onclick="handlePlayerMuckDecision(false)">❌ NEIN, ICH MUCK NICHT</button>
      </div>
    `;
  } else {
    // Computer fragt seinen Partner
    statusElement.textContent = `🤖 ${askerDisplayName} fragt ${partnerDisplayName}...`;
    
    setTimeout(() => {
      const computerMucks = Math.random() > 0.4;
      handleComputerMuckDecision(computerMucks, asker, partner);
    }, 1500);
  }
}

function handlePlayerMuckDecision(willMuck) {
  const asker = game.muckingState.currentAsker;
  const partner = (asker + 2) % 4;

  if (willMuck) {
    // Spieler muckt
    game.muckingState[`player${asker}`] = 'mucked';
    game.muckingState.muckedPlayers.push(asker);
    
    let askerDisplayName = getPlayerDisplayName(asker);
    statusElement.textContent = `✅ ${askerDisplayName} muckt!`;
    
    setTimeout(() => {
      askPartnerToFollowMuck(asker, partner);
    }, 1000);
  } else {
    // Spieler muckt nicht
    game.muckingState[`player${asker}`] = 'not_mucked';
    
    let askerDisplayName = getPlayerDisplayName(asker);
    statusElement.textContent = `❌ ${askerDisplayName} muckt nicht!`;
    
    // Weiter zum nächsten Spieler
    setTimeout(() => {
      game.muckingState.currentAsker++;
      askPlayerToMuck();
    }, 1500);
  }
}

function handleComputerMuckDecision(willMuck, asker, partner) {
  if (willMuck) {
    // Computer muckt
    game.muckingState[`player${asker}`] = 'mucked';
    game.muckingState.muckedPlayers.push(asker);
    
    let askerDisplayName = getPlayerDisplayName(asker);
    statusElement.textContent = `✅ ${askerDisplayName} muckt!`;
    
    setTimeout(() => {
      askPartnerToFollowMuck(asker, partner);
    }, 1000);
  } else {
    // Computer muckt nicht
    game.muckingState[`player${asker}`] = 'not_mucked';
    
    let askerDisplayName = getPlayerDisplayName(asker);
    statusElement.textContent = `❌ ${askerDisplayName} muckt nicht!`;
    
    // Weiter zum nächsten Spieler
    setTimeout(() => {
      game.muckingState.currentAsker++;
      askPlayerToMuck();
    }, 1500);
  }
}

function askPartnerToFollowMuck(asker, partner) {
  let askerDisplayName = getPlayerDisplayName(asker);
  let partnerDisplayName = getPlayerDisplayName(partner);

  statusElement.textContent = `❓ ${partnerDisplayName}, willst du auch mucken?`;

  if (partner === playerIndex) {
    // Du bist der Partner
    setTimeout(() => {
      statusElement.innerHTML = `
        <p><strong>${partnerDisplayName}, willst du auch mucken?</strong></p>
        <p style="font-size: 0.9em; margin-top: 5px; color: #666;">${askerDisplayName} muckt</p>
        <div style="margin-top: 15px; display: flex; gap: 10px; justify-content: center;">
          <button class="btn btn-success" onclick="handlePartnerMuckDecision(true, ${asker}, ${partner})">✅ JA, ICH MUCK MIT</button>
          <button class="btn btn-danger" onclick="handlePartnerMuckDecision(false, ${asker}, ${partner})">❌ NEIN, NICHT</button>
        </div>
      `;
    }, 800);
  } else {
    // Computer ist der Partner
    setTimeout(() => {
      const computerFollowsMuck = Math.random() > 0.35;
      handlePartnerMuckDecision(computerFollowsMuck, asker, partner);
    }, 2000);
  }
}

function handlePartnerMuckDecision(follows, asker, partner) {
  if (follows) {
    // Partner muckt mit
    game.muckingState[`player${partner}`] = 'mucked';
    game.muckingState.muckedPlayers.push(partner);
    
    let askerDisplayName = getPlayerDisplayName(asker);
    let partnerDisplayName = getPlayerDisplayName(partner);
    
    statusElement.textContent = `✅ ${askerDisplayName} und ${partnerDisplayName} mucken!`;
    
    // Spiel vorbei - beide mucken
    setTimeout(() => {
      endMuckingPhase();
    }, 1500);
  } else {
    // Partner muckt nicht mit - aber der Asker muckt ALLEINE!
    game.muckingState[`player${partner}`] = 'not_mucked';
    
    let askerDisplayName = getPlayerDisplayName(asker);
    let partnerDisplayName = getPlayerDisplayName(partner);
    statusElement.textContent = `❌ ${partnerDisplayName} muckt nicht mit - aber ${askerDisplayName} muckt ALLEINE!`;
    
    // Der Asker bleibt in muckedPlayers (er muckt ja alleine)
    // Spiel startet - nur einer muckt
    setTimeout(() => {
      endMuckingPhase();
    }, 1500);
  }
}

function endMuckingPhase() {
  gamePhase = 'playing';
  
  // Prüfe welches Team muckt
  const teamAMucked = game.muckingState.muckedPlayers.includes(0) || game.muckingState.muckedPlayers.includes(2);
  const teamBMucked = game.muckingState.muckedPlayers.includes(1) || game.muckingState.muckedPlayers.includes(3);
  
  if (teamAMucked && !teamBMucked) {
    game.muckingTeam = 'teamA';
    statusElement.textContent = '🎯 Team A (Blau) muckt! Das Spiel beginnt!';
  } else if (teamBMucked && !teamAMucked) {
    game.muckingTeam = 'teamB';
    statusElement.textContent = '🎯 Team B (Pink) muckt! Das Spiel beginnt!';
  } else if (teamAMucked && teamBMucked) {
    game.muckingTeam = 'both';
    statusElement.textContent = '🎯 Alle mucken! Das Spiel beginnt!';
  } else {
    // Niemand muckt - Spiel neustarten
    statusElement.textContent = '⚠️ Niemand hat gemuckt! Neues Spiel...';
    setTimeout(() => {
      startNewGame();
    }, 2000);
    return;
  }
  
  setTimeout(() => {
    playRound();
  }, 1500);
}

function getPlayerDisplayName(playerIdx) {
  if (playerIdx === 1) return 'Du';
  if (playerIdx === 0) return 'Spieler 4';
  if (playerIdx === 2) return 'Spieler 2';
  if (playerIdx === 3) return 'Spieler 3';
  return `Spieler ${playerIdx}`;
}

function colorizeTeams() {
  const playerBoxes = {
    0: document.querySelector('.player-bottom'),
    1: document.querySelector('.player-right'),
    2: document.querySelector('.player-left'),
    3: document.querySelector('.player-top')
  };

  for (let playerIdx = 0; playerIdx < 4; playerIdx++) {
    const team = getTeamOfPlayer(playerIdx);
    const box = playerBoxes[playerIdx];
    
    if (box) {
      box.style.backgroundColor = teamColors[team];
      box.style.borderColor = teamBorderColors[team];
      box.style.borderWidth = '3px';
    }
  }
}

function updateUI() {
  if (!game) return;

  renderHand();
  renderTrick();
  scoreAElement.textContent = game.scores.teamA;
  scoreBElement.textContent = game.scores.teamB;
  updatePlayerInfo();
}

function renderHand() {
  handContainer.innerHTML = '';
  const hand = game.hands[playerIndex];
  
  if (hand.length === 0) {
    handContainer.innerHTML = '<p>Keine Karten mehr</p>';
    return;
  }

  hand.forEach((card, index) => {
    const cardElement = createCardElement(card, index, true);
    handContainer.appendChild(cardElement);
  });
}

function renderTrick() {
  trickArea.innerHTML = '';
  
  game.currentTrick.forEach((play, index) => {
    const cardElement = createCardElement(play.card);
    const wrapper = document.createElement('div');
    wrapper.style.textAlign = 'center';
    
    const playerTeam = getTeamOfPlayer(play.player);
    wrapper.style.backgroundColor = teamColors[playerTeam];
    wrapper.style.padding = '8px';
    wrapper.style.borderRadius = '8px';
    wrapper.style.border = `2px solid ${teamBorderColors[playerTeam]}`;
    wrapper.style.animation = `slideInCard 0.6s ease-out ${index * 0.2}s`;
    
    const playerNameEl = document.createElement('small');
    playerNameEl.textContent = getPlayerDisplayName(play.player);
    playerNameEl.style.display = 'block';
    playerNameEl.style.marginTop = '5px';
    playerNameEl.style.color = teamBorderColors[playerTeam];
    playerNameEl.style.fontWeight = 'bold';
    
    wrapper.appendChild(cardElement);
    wrapper.appendChild(playerNameEl);
    trickArea.appendChild(wrapper);
  });
}

function createCardElement(card, index = null, isPlayable = false) {
  const cardDiv = document.createElement('div');
  cardDiv.className = 'card';
  cardDiv.style.backgroundColor = suitColorsBg[card.suit];
  cardDiv.style.position = 'relative';
  
  if (isPlayable) {
    const playableCards = getPlayableCards(game.hands[playerIndex], game.currentTrick);
    const canPlay = playableCards.some(c => c.suit === card.suit && c.rank === card.rank);
    
    if (canPlay) {
      cardDiv.classList.add('selectable');
      cardDiv.addEventListener('click', () => playCard(index));
    } else {
      cardDiv.classList.add('disabled');
    }
  }
  
  const cardContent = document.createElement('div');
  cardContent.className = 'card-content';
  cardContent.style.display = 'flex';
  cardContent.style.flexDirection = 'column';
  cardContent.style.alignItems = 'center';
  cardContent.style.justifyContent = 'space-between';
  cardContent.style.height = '100%';
  cardContent.style.width = '100%';
  cardContent.style.padding = '5px 0';
  
  // ========== OBEN LINKS ==========
  const cardTop = document.createElement('div');
  cardTop.style.position = 'absolute';
  cardTop.style.top = '5px';
  cardTop.style.left = '5px';
  cardTop.style.textAlign = 'center';
  cardTop.style.lineHeight = '0.8';
  
  const rankTopLeft = document.createElement('div');
  rankTopLeft.textContent = card.rank;
  rankTopLeft.style.fontSize = '0.65em';
  rankTopLeft.style.fontWeight = 'bold';
  rankTopLeft.style.color = suitColors[card.suit];
  
  const suitTopLeft = document.createElement('div');
  suitTopLeft.textContent = cardSymbolsText[card.suit];
  suitTopLeft.style.fontSize = '1em';
  suitTopLeft.style.color = suitColors[card.suit];
  suitTopLeft.style.fontWeight = 'bold';
  
  cardTop.appendChild(rankTopLeft);
  cardTop.appendChild(suitTopLeft);
  
  // ========== MITTE ==========
  const cardMiddle = document.createElement('div');
  cardMiddle.style.display = 'flex';
  cardMiddle.style.alignItems = 'center';
  cardMiddle.style.justifyContent = 'center';
  cardMiddle.style.flex = '1';
  
  const bigSymbol = document.createElement('div');
  bigSymbol.textContent = cardSymbolsText[card.suit];
  bigSymbol.style.fontSize = '2.5em';
  bigSymbol.style.color = suitColors[card.suit];
  bigSymbol.style.fontWeight = 'bold';
  
  cardMiddle.appendChild(bigSymbol);
  
  // ========== UNTEN RECHTS (gedreht) ==========
  const cardBottom = document.createElement('div');
  cardBottom.style.position = 'absolute';
  cardBottom.style.bottom = '5px';
  cardBottom.style.right = '5px';
  cardBottom.style.textAlign = 'center';
  cardBottom.style.lineHeight = '0.8';
  cardBottom.style.transform = 'rotate(180deg)';
  
  const suitBottomRight = document.createElement('div');
  suitBottomRight.textContent = cardSymbolsText[card.suit];
  suitBottomRight.style.fontSize = '1em';
  suitBottomRight.style.color = suitColors[card.suit];
  suitBottomRight.style.fontWeight = 'bold';
  
  const rankBottomRight = document.createElement('div');
  rankBottomRight.textContent = card.rank;
  rankBottomRight.style.fontSize = '0.65em';
  rankBottomRight.style.fontWeight = 'bold';
  rankBottomRight.style.color = suitColors[card.suit];
  
  cardBottom.appendChild(suitBottomRight);
  cardBottom.appendChild(rankBottomRight);
  
  cardContent.appendChild(cardTop);
  cardContent.appendChild(cardMiddle);
  cardContent.appendChild(cardBottom);
  cardDiv.appendChild(cardContent);
  
  return cardDiv;
}

function playCard(cardIndex) {
  if (!gameActive || gamePhase !== 'playing') return;
  
  const card = game.hands[playerIndex][cardIndex];
  
  if (!canPlayCard(game.hands[playerIndex], card, game.currentTrick)) {
    statusElement.textContent = '❌ Diese Karte kannst du nicht spielen!';
    return;
  }
  
  // Animiere die Karte vom Spieler zum Tisch
  const handCards = document.querySelectorAll('.hand-container .card');
  if (handCards[cardIndex]) {
    animateCardToTrick(handCards[cardIndex], playerIndex);
  }
  
  game.hands[playerIndex].splice(cardIndex, 1);
  
  game.currentTrick.push({
    player: playerIndex,
    card: card
  });
  
  game.currentPlayer = (game.currentPlayer + 1) % 4;
  updateUI();
  
  if (game.currentTrick.length === 4) {
    setTimeout(() => {
      finishTrick();
    }, 1500);
  } else {
    setTimeout(() => {
      playRound();
    }, 1000);
  }
}

function animateCardToTrick(cardElement, playerIndex) {
  // Klone die Karte für die Animation
  const animCard = cardElement.cloneNode(true);
  animCard.style.position = 'fixed';
  animCard.style.zIndex = '1000';
  animCard.style.pointerEvents = 'none';
  animCard.classList.remove('selectable', 'disabled');
  
  const rect = cardElement.getBoundingClientRect();
  animCard.style.left = rect.left + 'px';
  animCard.style.top = rect.top + 'px';
  animCard.style.width = rect.width + 'px';
  animCard.style.height = rect.height + 'px';
  
  document.body.appendChild(animCard);
  
  // Zielposition (Tischmitte) - mit Offset basierend auf Spieler
  const trickRect = trickArea.getBoundingClientRect();
  const trickCenterX = trickRect.left + trickRect.width / 2;
  const trickCenterY = trickRect.top + trickRect.height / 2;
  
  // Offset für jeden Spieler (damit Karten nicht übereinander liegen)
  let offsetX = 0;
  let offsetY = 0;
  
  if (playerIndex === 0) { // Unten
    offsetX = 0;
    offsetY = 60;
  } else if (playerIndex === 1) { // Rechts
    offsetX = 60;
    offsetY = 0;
  } else if (playerIndex === 2) { // Oben
    offsetX = 0;
    offsetY = -60;
  } else if (playerIndex === 3) { // Links
    offsetX = -60;
    offsetY = 0;
  }
  
  const targetX = trickCenterX + offsetX - rect.width / 2;
  const targetY = trickCenterY + offsetY - rect.height / 2;
  
  // Animation starten
  setTimeout(() => {
    animCard.style.transition = 'all 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
    animCard.style.left = targetX + 'px';
    animCard.style.top = targetY + 'px';
    animCard.style.transform = 'scale(1) rotate(0deg)';
  }, 10);
  
  // Cleanup
  setTimeout(() => {
    animCard.remove();
  }, 650);
}

function animateComputerCardPlay(playerIndex, card) {
  // Erstelle eine visuelle Karte für die Animation
  const animCard = document.createElement('div');
  animCard.style.position = 'fixed';
  animCard.style.zIndex = '1000';
  animCard.style.pointerEvents = 'none';
  
  // Startposition basierend auf Spieler-Box
  let startX, startY;
  
  const playerBoxes = {
    0: document.querySelector('.player-bottom'),
    2: document.querySelector('.player-top'),
    3: document.querySelector('.player-left')
  };
  
  if (playerBoxes[playerIndex]) {
    const boxRect = playerBoxes[playerIndex].getBoundingClientRect();
    startX = boxRect.left + boxRect.width / 2 - 50;
    startY = boxRect.top + boxRect.height / 2 - 65;
  } else {
    startX = window.innerWidth / 2 - 50;
    startY = window.innerHeight / 2 - 65;
  }
  
  animCard.style.left = startX + 'px';
  animCard.style.top = startY + 'px';
  animCard.style.width = '100px';
  animCard.style.height = '130px';
  animCard.style.background = suitColorsBg[card.suit];
  animCard.style.border = `2px solid ${suitColors[card.suit]}`;
  animCard.style.borderRadius = '8px';
  animCard.style.display = 'flex';
  animCard.style.alignItems = 'center';
  animCard.style.justifyContent = 'center';
  animCard.style.fontSize = '2.5em';
  animCard.style.color = suitColors[card.suit];
  animCard.style.fontWeight = 'bold';
  animCard.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)';
  
  animCard.textContent = cardSymbolsText[card.suit];
  
  document.body.appendChild(animCard);
  
  // Zielposition (Tischmitte) - mit Offset
  const trickRect = trickArea.getBoundingClientRect();
  const trickCenterX = trickRect.left + trickRect.width / 2;
  const trickCenterY = trickRect.top + trickRect.height / 2;
  
  let offsetX = 0;
  let offsetY = 0;
  
  if (playerIndex === 0) { // Unten
    offsetX = 0;
    offsetY = 60;
  } else if (playerIndex === 2) { // Oben
    offsetX = 0;
    offsetY = -60;
  } else if (playerIndex === 3) { // Links
    offsetX = -60;
    offsetY = 0;
  }
  
  const targetX = trickCenterX + offsetX - 50;
  const targetY = trickCenterY + offsetY - 65;
  
  // Animation starten
  setTimeout(() => {
    animCard.style.transition = 'all 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
    animCard.style.left = targetX + 'px';
    animCard.style.top = targetY + 'px';
    animCard.style.transform = 'scale(1) rotate(0deg)';
  }, 10);
  
  // Cleanup
  setTimeout(() => {
    animCard.remove();
  }, 650);
}

function playRound() {
  if (!gameActive || gamePhase !== 'playing' || game.hands[0].length === 0) {
    endGame();
    return;
  }
  
  if (game.currentPlayer === playerIndex) {
    statusElement.textContent = '🎯 Du bist dran! Wähle eine Karte.';
    return;
  }
  
  let playerDisplayName = getPlayerDisplayName(game.currentPlayer);
  statusElement.textContent = `🤖 ${playerDisplayName} überlegt...`;
  
  setTimeout(() => {
    playComputerCard();
  }, 1500);
}

function playComputerCard() {
  const currentPlayer = game.currentPlayer;
  const playableCards = getPlayableCards(game.hands[currentPlayer], game.currentTrick);
  
  if (playableCards.length === 0) {
    statusElement.textContent = '❌ Spieler hat keine Karten!';
    return;
  }
  
  let selectedCard = playableCards[0];
  
  if (game.currentTrick.length > 0) {
    for (const card of playableCards) {
      const testTrick = [...game.currentTrick, { player: currentPlayer, card: card }];
      const winner = determineTrickWinner(testTrick);
      
      if (winner.player === currentPlayer) {
        selectedCard = card;
        break;
      }
    }
  }
  
  const cardIndex = game.hands[currentPlayer].indexOf(selectedCard);
  
  // Animiere Computer-Karte
  animateComputerCardPlay(currentPlayer, selectedCard);
  
  game.hands[currentPlayer].splice(cardIndex, 1);
  
  game.currentTrick.push({
    player: currentPlayer,
    card: selectedCard
  });
  
  game.currentPlayer = (game.currentPlayer + 1) % 4;
  updateUI();
  
  if (game.currentTrick.length === 4) {
    setTimeout(() => {
      finishTrick();
    }, 1500);
  } else {
    setTimeout(() => {
      playRound();
    }, 1000);
  }
}

function finishTrick() {
  const winner = determineTrickWinner(game.currentTrick);
  const points = calculateTrickPoints(game.currentTrick);
  
  const winnerTeam = getTeamOfPlayer(winner.player);
  game.scores[winnerTeam] += points;
  
  game.finishedTricks.push({
    winner: winner.player,
    trick: game.currentTrick,
    points: points
  });
  
  let winnerDisplayName = getPlayerDisplayName(winner.player);
  statusElement.textContent = `✅ ${winnerDisplayName} gewinnt den Stich! (+${points} Punkte)`;
  
  game.currentTrick = [];
  game.currentPlayer = winner.player;
  
  updateUI();
  
  setTimeout(() => {
    playRound();
  }, 2000);
}

function updatePlayerInfo() {
  const playerElements = [
    document.querySelector('.player-bottom .player-cards'),
    document.querySelector('.player-right .player-cards'),
    document.querySelector('.player-left .player-cards'),
    document.querySelector('.player-top .player-cards'),
  ];
  
  game.hands.forEach((hand, index) => {
    if (playerElements[index]) {
      playerElements[index].textContent = `${hand.length} Karten`;
    }
  });
}

function endGame() {
  gameActive = false;
  gamePhase = 'finished';
  
  const teamAWins = game.scores.teamA > game.scores.teamB;
  const playerTeam = getTeamOfPlayer(playerIndex);
  
  if (teamAWins && playerTeam === 'teamA' || !teamAWins && playerTeam === 'teamB') {
    statusElement.textContent = `🎉 Du hast gewonnen! Team ${playerTeam}: ${Math.max(game.scores.teamA, game.scores.teamB)} Punkte`;
  } else {
    statusElement.textContent = `😢 Der Computer hat gewonnen! Team ${playerTeam === 'teamA' ? 'B' : 'A'}: ${Math.max(game.scores.teamA, game.scores.teamB)} Punkte`;
  }
}