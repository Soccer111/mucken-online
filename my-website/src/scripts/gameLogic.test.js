const {
  createDeck,
  dealCards,
  getPlayableCards,
  canPlayCard,
  determineTrickWinner,
  calculateTrickPoints,
  getTeamOfPlayer,
  isTrump,
  getTrumpPower,
  createGame,
} = require("./gameLogic");

function card(suit, rank, points = 0) {
  return { suit, rank, points };
}

describe("game logic", () => {
  test("creates the expected 24-card deck", () => {
    const deck = createDeck();

    expect(deck).toHaveLength(24);
    expect(new Set(deck.map(entry => `${entry.suit}-${entry.rank}`)).size).toBe(24);
    expect(deck.find(entry => entry.suit === "Herz" && entry.rank === "Ass").points).toBe(11);
  });

  test("deals cards evenly to four players", () => {
    const hands = dealCards(createDeck());

    expect(hands).toHaveLength(4);
    expect(hands.every(hand => hand.length === 6)).toBe(true);
  });

  test("orders trump cards from strongest to weakest", () => {
    expect(isTrump(card("Eichel", "Ober"))).toBe(true);
    expect(isTrump(card("Herz", "9"))).toBe(true);
    expect(getTrumpPower(card("Eichel", "Ober"))).toBeLessThan(getTrumpPower(card("Schellen", "Unter")));
    expect(getTrumpPower(card("Schellen", "Unter"))).toBeLessThan(getTrumpPower(card("Herz", "9")));
  });

  test("requires following trump or suit when possible", () => {
    const hand = [
      card("Eichel", "9"),
      card("Gras", "Ass"),
      card("Herz", "10"),
    ];

    expect(getPlayableCards(hand, [{ player: 0, card: card("Herz", "Ass") }])).toEqual([
      card("Herz", "10"),
    ]);
    expect(canPlayCard(hand, card("Eichel", "9"), [{ player: 0, card: card("Gras", "9") }])).toBe(false);
    expect(canPlayCard(hand, card("Gras", "Ass"), [{ player: 0, card: card("Gras", "9") }])).toBe(true);
  });

  test("applies opening lead rules after mucking", () => {
    const hand = [
      card("Eichel", "9"),
      card("Herz", "10"),
    ];

    expect(getPlayableCards(hand, [], { playerIndex: 0, muckingTeam: "teamA" })).toEqual([
      card("Herz", "10"),
    ]);
    expect(getPlayableCards(hand, [], { playerIndex: 1, muckingTeam: "teamA" })).toEqual([
      card("Eichel", "9"),
    ]);
  });

  test("determines trick winner and points", () => {
    const trick = [
      { player: 0, card: card("Eichel", "Ass", 11) },
      { player: 1, card: card("Eichel", "10", 10) },
      { player: 2, card: card("Herz", "9", 0) },
      { player: 3, card: card("Eichel", "Koenig", 4) },
    ];

    expect(determineTrickWinner(trick).player).toBe(2);
    expect(calculateTrickPoints(trick)).toBe(25);
  });

  test("creates a playable game state", () => {
    const game = createGame();

    expect(game.hands.map(hand => hand.length)).toEqual([6, 6, 6, 6]);
    expect(game.currentPlayer).toBe(0);
    expect(game.currentTrick).toEqual([]);
    expect(game.scores).toEqual({ teamA: 0, teamB: 0 });
    expect(getTeamOfPlayer(0)).toBe("teamA");
    expect(getTeamOfPlayer(1)).toBe("teamB");
  });
});
