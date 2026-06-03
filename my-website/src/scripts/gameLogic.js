const suits = ["Eichel", "Blatt", "Herz", "Schellen"];
const ranks = ["9", "10", "Unter", "Ober", "König", "Ass"];

const cardPoints = {
  "9": 0,
  "10": 10,
  "Unter": 2,
  "Ober": 3,
  "König": 4,
  "Ass": 11,
};

const teams = {
  teamA: [0, 2],
  teamB: [1, 3],
};

function createDeck() {
    const deck = [];
    for (const suit of suits) {
        for (const rank of ranks) {
            deck.push({ suit, rank, points: cardPoints[rank] });
        }
    }
    return deck;
}

function isTrump(card) {
    return card.rank === "Unter" || card.rank === "Ober" || card.suit === "Herz";
}

function getTrumpPower(card) {
    const trumpOrder = [
        { suit: "Eichel", rank: "Ober" },
        { suit: "Blatt", rank: "Ober" },
        { suit: "Herz", rank: "Ober" },
        { suit: "Schellen", rank: "Ober" },
        { suit: "Eichel", rank: "Unter" },
        { suit: "Blatt", rank: "Unter" },
        { suit: "Herz", rank: "Unter" },
        { suit: "Schellen", rank: "Unter" },
        { suit: "Herz", rank: "Ass" },
        { suit: "Herz", rank: "10" },
        { suit: "Herz", rank: "König" },
        { suit: "Herz", rank: "9" },
    ];
    return trumpOrder.findIndex(trump => trump.suit === card.suit && trump.rank === card.rank);
}

function getColorPower(card) {
  const colorOrder = ["Ass", "10", "König", "9"];
  return colorOrder.indexOf(card.rank);
}

function shuffleDeck(deck) {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const randomIndex = Math.floor(Math.random() * (i + 1));
    const temp = shuffled[i];
    shuffled[i] = shuffled[randomIndex];
    shuffled[randomIndex] = temp;
  }
  return shuffled;
}

function dealCards(deck) {
  const hands = [[], [], [], []];
  deck.forEach((card, index) => {
    const playerIndex = index % 4;
    hands[playerIndex].push(card);
  });
  return hands;
}

function getPlayableCards(hand, currentTrick) {
  if (currentTrick.length === 0) {
    return hand;
  }

  const firstCard = currentTrick[0].card;
  const firstCardIsTrump = isTrump(firstCard);

  let requiredCards;
  if (firstCardIsTrump) {
    requiredCards = hand.filter(card => isTrump(card));
  } else {
    requiredCards = hand.filter(card => !isTrump(card) && card.suit === firstCard.suit);
  }

  if (requiredCards.length > 0) {
    return requiredCards;
  }
  return hand;
}

function canPlayCard(hand, card, currentTrick) {
  const playableCards = getPlayableCards(hand, currentTrick);
  return playableCards.some(playableCard => playableCard.suit === card.suit && playableCard.rank === card.rank);
}

function determineTrickWinner(currentTrick) {
  let winningPlay = currentTrick[0];

  for (const play of currentTrick) {
    const currentCard = play.card;
    const winningCard = winningPlay.card;

    const currentIsTrump = isTrump(currentCard);
    const winningIsTrump = isTrump(winningCard);

    if (currentIsTrump && !winningIsTrump) {
      winningPlay = play;
      continue;
    }

    if (currentIsTrump && winningIsTrump) {
      if (getTrumpPower(currentCard) < getTrumpPower(winningCard)) {
        winningPlay = play;
      }
      continue;
    }

    if (!currentIsTrump && !winningIsTrump) {
      if (currentCard.suit === winningCard.suit) {
        if (getColorPower(currentCard) < getColorPower(winningCard)) {
          winningPlay = play;
        }
      }
    }
  }
  return winningPlay;
}

function calculateTrickPoints(currentTrick) {
  return currentTrick.reduce((sum, play) => sum + play.card.points, 0);
}

function getTeamOfPlayer(playerIndex) {
  return teams.teamA.includes(playerIndex) ? "teamA" : "teamB";
}

function createGame() {
  const deck = shuffleDeck(createDeck());
  const hands = dealCards(deck);
  return {
    hands,
    currentPlayer: 0,
    currentTrick: [],
    scores: { teamA: 0, teamB: 0 },
    finishedTricks: []
  };
}