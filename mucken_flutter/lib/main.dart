import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';

void main() {
  runApp(const MuckenApp());
}

class MuckenApp extends StatelessWidget {
  const MuckenApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Mucken Online',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF1F4A3A),
          brightness: Brightness.light,
        ),
        useMaterial3: true,
      ),
      home: const MuckenGamePage(),
    );
  }
}

enum CardSuit { eichel, gras, herz, schellen }

enum CardRank { nine, ten, unter, ober, koenig, ass }

enum GamePhase { setup, mucking, playing, roundFinished, matchFinished }

enum AiModel { cautious, balanced, expert }

class GameCard {
  const GameCard(this.suit, this.rank);

  final CardSuit suit;
  final CardRank rank;

  int get points {
    switch (rank) {
      case CardRank.nine:
        return 0;
      case CardRank.ten:
        return 10;
      case CardRank.unter:
        return 2;
      case CardRank.ober:
        return 3;
      case CardRank.koenig:
        return 4;
      case CardRank.ass:
        return 11;
    }
  }

  String get suitName {
    switch (suit) {
      case CardSuit.eichel:
        return 'Eichel';
      case CardSuit.gras:
        return 'Gras';
      case CardSuit.herz:
        return 'Herz';
      case CardSuit.schellen:
        return 'Schellen';
    }
  }

  String get rankName {
    switch (rank) {
      case CardRank.nine:
        return '9';
      case CardRank.ten:
        return '10';
      case CardRank.unter:
        return 'U';
      case CardRank.ober:
        return 'O';
      case CardRank.koenig:
        return 'K';
      case CardRank.ass:
        return 'A';
    }
  }

  @override
  String toString() => '$suitName $rankName';
}

class TrickPlay {
  const TrickPlay({required this.player, required this.card});

  final int player;
  final GameCard card;
}

class FinishedTrick {
  const FinishedTrick({
    required this.winner,
    required this.points,
    required this.plays,
  });

  final int winner;
  final int points;
  final List<TrickPlay> plays;
}

class Scores {
  Scores({this.teamA = 0, this.teamB = 0});

  int teamA;
  int teamB;
}

class MuckHandProfile {
  MuckHandProfile({
    required this.trumpCount,
    required this.strongTrumpCount,
    required this.trumpPowerSum,
    required this.colorAceCount,
    required this.points,
  });

  final int trumpCount;
  final int strongTrumpCount;
  final int trumpPowerSum;
  final int colorAceCount;
  final int points;
}

class MatchStats {
  int tricks = 0;
  int points = 0;
  int mucks = 0;
  int rounds = 0;
  final Map<String, int> teamPoints = {'teamA': 0, 'teamB': 0};

  void reset() {
    tricks = 0;
    points = 0;
    mucks = 0;
    rounds = 0;
    teamPoints['teamA'] = 0;
    teamPoints['teamB'] = 0;
  }
}

class MuckenGamePage extends StatefulWidget {
  const MuckenGamePage({super.key});

  @override
  State<MuckenGamePage> createState() => _MuckenGamePageState();
}

class _MuckenGamePageState extends State<MuckenGamePage> {
  final Random _random = Random();
  final List<int> _muckingAskerOrder = const [0, 1, 2, 3];
  final MatchStats _stats = MatchStats();
  final List<String> _history = [];

  List<List<GameCard>> _hands = [[], [], [], []];
  List<TrickPlay> _currentTrick = [];
  List<FinishedTrick> _finishedTricks = [];
  Scores _scores = Scores();
  GamePhase _phase = GamePhase.setup;
  AiModel _aiModel = AiModel.balanced;
  String _playerName = 'Du';
  String _status = 'Waehle Runden und starte die Partie.';
  String? _muckingTeam;
  bool _animationsEnabled = true;

  final int _playerIndex = 1;
  int _currentPlayer = 0;
  int _selectedRounds = 10;
  int _currentRound = 0;
  int _roundWinsA = 0;
  int _roundWinsB = 0;
  int _timerVersion = 0;
  int _askedCount = 0;
  int _currentAskerIndex = 0;

  final Map<int, String?> _muckStates = {
    0: null,
    1: null,
    2: null,
    3: null,
  };
  final List<int> _muckedPlayers = [];

  @override
  void dispose() {
    _timerVersion++;
    super.dispose();
  }

  void _schedule(VoidCallback callback, Duration delay) {
    final int version = _timerVersion;
    Future<void>.delayed(delay, () {
      if (!mounted || version != _timerVersion) return;
      callback();
    });
  }

  void _startMatch() {
    setState(() {
      _timerVersion++;
      _currentRound = 0;
      _roundWinsA = 0;
      _roundWinsB = 0;
      _stats.reset();
      _history.clear();
      _phase = GamePhase.setup;
      _status = 'Partie startet.';
    });
    _startNextRound();
  }

  void _startNextRound() {
    if (_currentRound >= _selectedRounds) {
      _endMatch();
      return;
    }

    setState(() {
      _currentRound++;
    });
    _startRound();
  }

  void _startRound() {
    final int firstAsker = _firstAskerForCurrentRound();
    final List<GameCard> deck = _shuffle(_createDeck());

    setState(() {
      _timerVersion++;
      _hands = _deal(deck);
      _currentTrick = [];
      _finishedTricks = [];
      _scores = Scores();
      _phase = GamePhase.mucking;
      _muckingTeam = null;
      _currentPlayer = firstAsker;
      _askedCount = 0;
      _currentAskerIndex = _muckingAskerOrder.indexOf(firstAsker);
      _muckedPlayers.clear();
      for (final int player in _muckingAskerOrder) {
        _muckStates[player] = null;
      }
      _status = 'Runde $_currentRound: ${_playerNameOf(firstAsker)} fragt zuerst.';
    });

    _schedule(_askPlayerToMuck, const Duration(milliseconds: 500));
  }

  List<GameCard> _createDeck() {
    final List<GameCard> deck = [];
    for (final CardSuit suit in CardSuit.values) {
      for (final CardRank rank in CardRank.values) {
        deck.add(GameCard(suit, rank));
      }
    }
    return deck;
  }

  List<GameCard> _shuffle(List<GameCard> deck) {
    final List<GameCard> shuffled = List<GameCard>.of(deck);
    for (int i = shuffled.length - 1; i > 0; i--) {
      final int j = _random.nextInt(i + 1);
      final GameCard tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    return shuffled;
  }

  List<List<GameCard>> _deal(List<GameCard> deck) {
    final List<List<GameCard>> hands = [[], [], [], []];
    for (int i = 0; i < deck.length; i++) {
      hands[i % 4].add(deck[i]);
    }
    return hands;
  }

  bool _isTrump(GameCard card) {
    return card.rank == CardRank.unter ||
        card.rank == CardRank.ober ||
        card.suit == CardSuit.herz;
  }

  int _trumpPower(GameCard card) {
    const List<(CardSuit, CardRank)> order = [
      (CardSuit.eichel, CardRank.ober),
      (CardSuit.gras, CardRank.ober),
      (CardSuit.herz, CardRank.ober),
      (CardSuit.schellen, CardRank.ober),
      (CardSuit.eichel, CardRank.unter),
      (CardSuit.gras, CardRank.unter),
      (CardSuit.herz, CardRank.unter),
      (CardSuit.schellen, CardRank.unter),
      (CardSuit.herz, CardRank.ass),
      (CardSuit.herz, CardRank.ten),
      (CardSuit.herz, CardRank.koenig),
      (CardSuit.herz, CardRank.nine),
    ];

    return order.indexWhere((entry) => entry.$1 == card.suit && entry.$2 == card.rank);
  }

  int _colorPower(GameCard card) {
    const List<CardRank> order = [
      CardRank.ass,
      CardRank.ten,
      CardRank.koenig,
      CardRank.nine,
    ];
    return order.indexOf(card.rank);
  }

  String _teamOfPlayer(int player) {
    return player == 0 || player == 2 ? 'teamA' : 'teamB';
  }

  int _firstAskerForCurrentRound() {
    final int index = max(_currentRound - 1, 0) % _muckingAskerOrder.length;
    return _muckingAskerOrder[index];
  }

  void _advanceMuckingAsker() {
    _askedCount++;
    _currentAskerIndex = (_currentAskerIndex + 1) % _muckingAskerOrder.length;
  }

  MuckHandProfile _handProfile(List<GameCard> hand) {
    int trumpCount = 0;
    int strongTrumpCount = 0;
    int trumpPowerSum = 0;
    int colorAceCount = 0;
    int points = 0;

    for (final GameCard card in hand) {
      final bool trump = _isTrump(card);
      if (trump) {
        trumpCount++;
        final int power = _trumpPower(card);
        trumpPowerSum += 12 - power;
        if (power <= 7) strongTrumpCount++;
      }
      if (!trump && card.rank == CardRank.ass) colorAceCount++;
      points += card.points;
    }

    return MuckHandProfile(
      trumpCount: trumpCount,
      strongTrumpCount: strongTrumpCount,
      trumpPowerSum: trumpPowerSum,
      colorAceCount: colorAceCount,
      points: points,
    );
  }

  int _handScore(List<GameCard> hand) {
    final MuckHandProfile profile = _handProfile(hand);
    return (profile.trumpCount * 9) +
        (profile.strongTrumpCount * 8) +
        profile.trumpPowerSum +
        (profile.colorAceCount * 4) +
        (profile.points ~/ 2);
  }

  bool _canPlayerMuck(int player, {bool partner = false}) {
    final List<GameCard> hand = _hands[player];
    final MuckHandProfile profile = _handProfile(hand);
    final int score = _handScore(hand);
    final int threshold = partner ? 58 : 66;

    if (profile.trumpCount >= 6 && profile.strongTrumpCount >= 2) return true;
    if (profile.trumpCount >= 5 &&
        profile.strongTrumpCount >= 3 &&
        profile.points >= 24) {
      return true;
    }
    if (profile.trumpCount >= 4 &&
        profile.strongTrumpCount >= 3 &&
        profile.points >= 30) {
      return true;
    }

    return score >= threshold;
  }

  bool _shouldAiMuck(int player, {bool partner = false}) {
    if (!_canPlayerMuck(player, partner: partner)) return false;
    final MuckHandProfile profile = _handProfile(_hands[player]);
    final int score = _handScore(_hands[player]);

    switch (_aiModel) {
      case AiModel.cautious:
        return score >= (partner ? 64 : 72) || profile.trumpCount >= 6;
      case AiModel.balanced:
        return score >= (partner ? 58 : 66) ||
            (profile.trumpCount >= 5 && profile.strongTrumpCount >= 3);
      case AiModel.expert:
        return score >= (partner ? 54 : 62) ||
            profile.trumpCount >= 5 ||
            (profile.strongTrumpCount >= 3 && profile.points >= 22);
    }
  }

  void _askPlayerToMuck() {
    if (_phase != GamePhase.mucking) return;

    while (_askedCount < _muckingAskerOrder.length) {
      final int candidate = _muckingAskerOrder[_currentAskerIndex];
      if (_muckStates[candidate] == null) break;
      _advanceMuckingAsker();
    }

    if (_askedCount >= _muckingAskerOrder.length) {
      _endMuckingPhase();
      return;
    }

    final int asker = _muckingAskerOrder[_currentAskerIndex];
    final bool canMuck = _canPlayerMuck(asker);

    setState(() {
      _status = '${_playerNameOf(asker)} ist gefragt.';
    });

    if (asker != _playerIndex) {
      _schedule(() {
        _handleAskerMuckDecision(canMuck && _shouldAiMuck(asker));
      }, const Duration(milliseconds: 900));
    }
  }

  void _handleAskerMuckDecision(bool willMuck) {
    if (_phase != GamePhase.mucking) return;

    final int asker = _muckingAskerOrder[_currentAskerIndex];
    final int partner = (asker + 2) % 4;

    if (willMuck && !_canPlayerMuck(asker)) {
      setState(() {
        _status = 'Mit diesen Karten kann ${_playerNameOf(asker)} nicht mucken.';
      });
      return;
    }

    if (willMuck) {
      setState(() {
        _muckStates[asker] = 'mucked';
        if (!_muckedPlayers.contains(asker)) _muckedPlayers.add(asker);
        _stats.mucks++;
        _status = '${_playerNameOf(asker)} muckt.';
      });
      _schedule(() => _askPartnerToFollow(asker, partner), const Duration(milliseconds: 800));
    } else {
      setState(() {
        _muckStates[asker] = 'not_mucked';
        _status = '${_playerNameOf(asker)} muckt nicht.';
      });
      _schedule(() {
        _advanceMuckingAsker();
        _askPlayerToMuck();
      }, const Duration(milliseconds: 900));
    }
  }

  void _askPartnerToFollow(int asker, int partner) {
    if (_phase != GamePhase.mucking) return;

    final String? partnerState = _muckStates[partner];
    if (partnerState == 'not_mucked') {
      _handlePartnerDecision(false, asker, partner);
      return;
    }
    if (partnerState == 'mucked') {
      _handlePartnerDecision(true, asker, partner);
      return;
    }

    setState(() {
      _status = '${_playerNameOf(partner)} kann mitmucken.';
    });

    if (partner != _playerIndex) {
      _schedule(() {
        _handlePartnerDecision(
          _canPlayerMuck(partner, partner: true) &&
              _shouldAiMuck(partner, partner: true),
          asker,
          partner,
        );
      }, const Duration(milliseconds: 900));
    }
  }

  void _handlePartnerDecision(bool follows, int asker, int partner) {
    if (_phase != GamePhase.mucking) return;

    if (follows && !_canPlayerMuck(partner, partner: true)) {
      setState(() {
        _status = 'Mit diesen Karten kann ${_playerNameOf(partner)} nicht mitmucken.';
      });
      return;
    }

    setState(() {
      if (follows) {
        _muckStates[partner] = 'mucked';
        if (!_muckedPlayers.contains(partner)) _muckedPlayers.add(partner);
        _stats.mucks++;
        _status = '${_playerNameOf(asker)} und ${_playerNameOf(partner)} mucken.';
      } else {
        _muckStates[partner] = 'not_mucked';
        _status = '${_playerNameOf(asker)} muckt alleine.';
      }
    });

    _schedule(_endMuckingPhase, const Duration(milliseconds: 900));
  }

  void _endMuckingPhase() {
    if (_phase != GamePhase.mucking) return;

    final bool teamAMucked = _muckedPlayers.any((player) => _teamOfPlayer(player) == 'teamA');
    final bool teamBMucked = _muckedPlayers.any((player) => _teamOfPlayer(player) == 'teamB');

    if (!teamAMucked && !teamBMucked) {
      setState(() {
        _status = 'Niemand hat gemuckt. Runde wird neu gegeben.';
      });
      _schedule(_startRound, const Duration(milliseconds: 1200));
      return;
    }

    setState(() {
      _phase = GamePhase.playing;
      if (teamAMucked && teamBMucked) {
        _muckingTeam = 'both';
        _status = 'Beide Teams mucken. Das Spiel beginnt.';
      } else if (teamAMucked) {
        _muckingTeam = 'teamA';
        _status = 'Team A muckt. Das Spiel beginnt.';
      } else {
        _muckingTeam = 'teamB';
        _status = 'Team B muckt. Das Spiel beginnt.';
      }
    });

    _schedule(_playRound, const Duration(milliseconds: 800));
  }

  String? _openingLeadMode(int player) {
    if (_muckingTeam == null) return null;
    if (_muckingTeam == 'both') return 'trump';
    return _teamOfPlayer(player) == _muckingTeam ? 'trump' : 'color';
  }

  List<GameCard> _openingLeadCards(List<GameCard> hand, int player) {
    final String? leadMode = _openingLeadMode(player);
    if (leadMode == 'trump') {
      final List<GameCard> trumps = hand.where(_isTrump).toList();
      return trumps.isNotEmpty ? trumps : hand;
    }
    if (leadMode == 'color') {
      final List<GameCard> colors = hand.where((card) => !_isTrump(card)).toList();
      return colors.isNotEmpty ? colors : hand;
    }
    return hand;
  }

  List<GameCard> _playableCards(int player) {
    final List<GameCard> hand = _hands[player];
    if (_currentTrick.isEmpty) return _openingLeadCards(hand, player);

    final GameCard first = _currentTrick.first.card;
    final bool firstIsTrump = _isTrump(first);
    final List<GameCard> required = firstIsTrump
        ? hand.where(_isTrump).toList()
        : hand.where((card) => !_isTrump(card) && card.suit == first.suit).toList();

    return required.isNotEmpty ? required : hand;
  }

  bool _canPlay(GameCard card) {
    return _playableCards(_playerIndex).contains(card);
  }

  void _playUserCard(GameCard card) {
    if (_phase != GamePhase.playing || _currentPlayer != _playerIndex) return;
    if (!_canPlay(card)) {
      setState(() {
        _status = _currentTrick.isEmpty
            ? 'Du musst, wenn moeglich, ${_openingLeadMode(_playerIndex) == 'trump' ? 'Trumpf' : 'Farbe'} anspielen.'
            : 'Diese Karte kannst du nicht spielen.';
      });
      return;
    }
    _playCard(_playerIndex, card);
  }

  void _playRound() {
    if (_phase != GamePhase.playing) return;
    if (_currentTrick.isEmpty && _hands.every((hand) => hand.isEmpty)) {
      _endRound();
      return;
    }
    if (_currentPlayer == _playerIndex) {
      setState(() {
        final String? lead = _currentTrick.isEmpty ? _openingLeadMode(_playerIndex) : null;
        _status = lead == null
            ? 'Du bist dran.'
            : 'Du bist dran. Spiele, wenn moeglich, ${lead == 'trump' ? 'Trumpf' : 'Farbe'} an.';
      });
      return;
    }

    setState(() {
      _status = '${_playerNameOf(_currentPlayer)} ueberlegt.';
    });
    _schedule(_playAiCard, const Duration(milliseconds: 850));
  }

  void _playAiCard() {
    if (_phase != GamePhase.playing || _currentPlayer == _playerIndex) return;
    final int player = _currentPlayer;
    final List<GameCard> playable = _playableCards(player);
    final GameCard selected = _chooseAiCard(player, playable);
    _playCard(player, selected);
  }

  void _playCard(int player, GameCard card) {
    final int cardIndex = _hands[player].indexOf(card);
    if (cardIndex == -1) return;

    setState(() {
      _hands[player].removeAt(cardIndex);
      _currentTrick.add(TrickPlay(player: player, card: card));
      _currentPlayer = (_currentPlayer + 1) % 4;
      _status = '${_playerNameOf(player)} spielt ${card.suitName} ${card.rankName}.';
    });

    if (_currentTrick.length == 4) {
      _schedule(_finishTrick, const Duration(milliseconds: 1100));
    } else {
      _schedule(_playRound, const Duration(milliseconds: 650));
    }
  }

  GameCard _chooseAiCard(int player, List<GameCard> cards) {
    switch (_aiModel) {
      case AiModel.cautious:
        return _lowestCostCard(cards);
      case AiModel.balanced:
        if (_currentTrick.isEmpty) return _openingCardChoice(cards, player);
        final List<GameCard> winners = _winningCards(cards, player);
        return winners.isNotEmpty ? winners.first : cards.first;
      case AiModel.expert:
        return _expertCardChoice(player, cards);
    }
  }

  GameCard _openingCardChoice(List<GameCard> cards, int player) {
    final String? mode = _openingLeadMode(player);
    if (mode == 'trump') {
      final List<GameCard> trumps = cards.where(_isTrump).toList();
      final List<GameCard> target = trumps.isNotEmpty ? trumps : cards;
      target.sort(_compareStrongToWeak);
      return target.first;
    }
    if (mode == 'color') {
      final List<GameCard> colors = cards.where((card) => !_isTrump(card)).toList();
      final List<GameCard> target = colors.isNotEmpty ? colors : cards;
      return _highestValueCard(target);
    }
    return _highestValueCard(cards);
  }

  GameCard _expertCardChoice(int player, List<GameCard> cards) {
    if (_currentTrick.isEmpty) return _openingCardChoice(cards, player);

    final TrickPlay currentWinner = _determineTrickWinner(_currentTrick);
    final bool partnerWinning = _teamOfPlayer(currentWinner.player) == _teamOfPlayer(player);
    if (partnerWinning) {
      return _currentTrick.length == 3 ? _highestValueCard(cards) : _lowestCostCard(cards);
    }

    final List<GameCard> winners = _winningCards(cards, player);
    return winners.isNotEmpty ? _lowestCostCard(winners) : _lowestCostCard(cards);
  }

  List<GameCard> _winningCards(List<GameCard> cards, int player) {
    return cards.where((card) {
      final List<TrickPlay> test = [
        ..._currentTrick,
        TrickPlay(player: player, card: card),
      ];
      return _determineTrickWinner(test).player == player;
    }).toList();
  }

  GameCard _lowestCostCard(List<GameCard> cards) {
    final List<GameCard> sorted = List<GameCard>.of(cards);
    sorted.sort((a, b) {
      final int pointDiff = a.points.compareTo(b.points);
      if (pointDiff != 0) return pointDiff;
      return _compareWeakToStrong(a, b);
    });
    return sorted.first;
  }

  GameCard _highestValueCard(List<GameCard> cards) {
    final List<GameCard> sorted = List<GameCard>.of(cards);
    sorted.sort((a, b) {
      final int pointDiff = b.points.compareTo(a.points);
      if (pointDiff != 0) return pointDiff;
      return _compareStrongToWeak(a, b);
    });
    return sorted.first;
  }

  int _compareWeakToStrong(GameCard a, GameCard b) {
    final bool aTrump = _isTrump(a);
    final bool bTrump = _isTrump(b);
    if (aTrump != bTrump) return aTrump ? 1 : -1;
    if (aTrump && bTrump) return _trumpPower(b).compareTo(_trumpPower(a));
    final int suitDiff = _suitSortValue(a.suit).compareTo(_suitSortValue(b.suit));
    if (suitDiff != 0) return suitDiff;
    return _colorPower(b).compareTo(_colorPower(a));
  }

  int _compareStrongToWeak(GameCard a, GameCard b) {
    return _compareWeakToStrong(b, a);
  }

  int _suitSortValue(CardSuit suit) {
    switch (suit) {
      case CardSuit.eichel:
        return 0;
      case CardSuit.gras:
        return 1;
      case CardSuit.schellen:
        return 2;
      case CardSuit.herz:
        return 3;
    }
  }

  TrickPlay _determineTrickWinner(List<TrickPlay> trick) {
    TrickPlay winner = trick.first;
    for (final TrickPlay play in trick.skip(1)) {
      final GameCard current = play.card;
      final GameCard winning = winner.card;
      final bool currentTrump = _isTrump(current);
      final bool winningTrump = _isTrump(winning);

      if (currentTrump && !winningTrump) {
        winner = play;
        continue;
      }
      if (currentTrump && winningTrump && _trumpPower(current) < _trumpPower(winning)) {
        winner = play;
        continue;
      }
      if (!currentTrump &&
          !winningTrump &&
          current.suit == winning.suit &&
          _colorPower(current) < _colorPower(winning)) {
        winner = play;
      }
    }
    return winner;
  }

  void _finishTrick() {
    if (_phase != GamePhase.playing || _currentTrick.length != 4) return;
    final TrickPlay winner = _determineTrickWinner(_currentTrick);
    final int points = _currentTrick.fold(0, (sum, play) => sum + play.card.points);
    final String team = _teamOfPlayer(winner.player);

    setState(() {
      if (team == 'teamA') {
        _scores.teamA += points;
      } else {
        _scores.teamB += points;
      }
      _stats.tricks++;
      _stats.points += points;
      _stats.teamPoints[team] = (_stats.teamPoints[team] ?? 0) + points;
      _history.insert(0, '${_playerNameOf(winner.player)} gewinnt $points Punkte');
      if (_history.length > 8) _history.removeLast();
      _finishedTricks.add(
        FinishedTrick(
          winner: winner.player,
          points: points,
          plays: List<TrickPlay>.of(_currentTrick),
        ),
      );
      _currentTrick = [];
      _currentPlayer = winner.player;
      _status = '${_playerNameOf(winner.player)} gewinnt den Stich (+$points).';
    });

    _schedule(() {
      if (_hands.every((hand) => hand.isEmpty)) {
        _endRound();
      } else {
        _playRound();
      }
    }, const Duration(milliseconds: 1200));
  }

  void _endRound() {
    final String? winner = _roundWinner();
    setState(() {
      _phase = GamePhase.roundFinished;
      _stats.rounds++;
      if (winner == 'teamA') {
        _roundWinsA++;
        _status = 'Team A gewinnt Runde $_currentRound.';
      } else if (winner == 'teamB') {
        _roundWinsB++;
        _status = 'Team B gewinnt Runde $_currentRound.';
      } else {
        _status = 'Runde $_currentRound endet unentschieden.';
      }
    });

    _schedule(_startNextRound, const Duration(milliseconds: 1400));
  }

  String? _roundWinner() {
    if (_scores.teamA > _scores.teamB) return 'teamA';
    if (_scores.teamB > _scores.teamA) return 'teamB';
    return null;
  }

  void _endMatch() {
    setState(() {
      _phase = GamePhase.matchFinished;
      if (_roundWinsA > _roundWinsB) {
        _status = 'Partie beendet: Team A gewinnt $_roundWinsA:$_roundWinsB.';
      } else if (_roundWinsB > _roundWinsA) {
        _status = 'Partie beendet: Team B gewinnt $_roundWinsB:$_roundWinsA.';
      } else {
        _status = 'Partie beendet: Unentschieden $_roundWinsA:$_roundWinsB.';
      }
    });
  }

  List<GameCard> _sortedUserHand() {
    final List<GameCard> sorted = List<GameCard>.of(_hands[_playerIndex]);
    sorted.sort((a, b) {
      final bool aTrump = _isTrump(a);
      final bool bTrump = _isTrump(b);
      if (aTrump && bTrump) return _trumpPower(a).compareTo(_trumpPower(b));
      if (aTrump != bTrump) return aTrump ? -1 : 1;
      final int suitDiff = _suitSortValue(a.suit).compareTo(_suitSortValue(b.suit));
      if (suitDiff != 0) return suitDiff;
      return _colorPower(a).compareTo(_colorPower(b));
    });
    return sorted;
  }

  String _playerNameOf(int player) {
    if (player == 1) return _playerName.isEmpty ? 'Du' : _playerName;
    if (player == 0) return 'KI 4';
    if (player == 2) return 'KI 2';
    if (player == 3) return 'KI 3';
    return 'Spieler $player';
  }

  String _aiModelLabel(AiModel model) {
    switch (model) {
      case AiModel.cautious:
        return 'Vorsichtig';
      case AiModel.balanced:
        return 'Taktiker';
      case AiModel.expert:
        return 'Profi';
    }
  }

  Color _suitColor(CardSuit suit) {
    switch (suit) {
      case CardSuit.eichel:
        return const Color(0xFF4C2F16);
      case CardSuit.gras:
        return const Color(0xFF26622F);
      case CardSuit.herz:
        return const Color(0xFFC41E3A);
      case CardSuit.schellen:
        return const Color(0xFFD18B00);
    }
  }

  Color _teamColor(int player) {
    return _teamOfPlayer(player) == 'teamA'
        ? const Color(0xFFE3F2FD)
        : const Color(0xFFFCE4EC);
  }

  Color _teamBorderColor(int player) {
    return _teamOfPlayer(player) == 'teamA'
        ? const Color(0xFF1976D2)
        : const Color(0xFFC2185B);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF153629),
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final bool narrow = constraints.maxWidth < 820;
            return SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 1220),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _buildHeader(),
                      const SizedBox(height: 14),
                      _buildControlPanel(),
                      const SizedBox(height: 14),
                      narrow
                          ? Column(
                              children: [
                                _buildTable(),
                                const SizedBox(height: 14),
                                _buildSidePanel(),
                              ],
                            )
                          : Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(child: _buildTable()),
                                const SizedBox(width: 16),
                                SizedBox(width: 270, child: _buildSidePanel()),
                              ],
                            ),
                      const SizedBox(height: 14),
                      _buildHand(),
                      const SizedBox(height: 14),
                      _buildStatusPanel(),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return _Panel(
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Mucken Online',
                  style: TextStyle(
                    fontSize: 28,
                    fontWeight: FontWeight.w900,
                    color: Color(0xFF1F4A3A),
                  ),
                ),
                Text(
                  'Flutter-App gegen KI-Spieler',
                  style: TextStyle(
                    color: Colors.grey.shade700,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
          IconButton.filledTonal(
            onPressed: _showRules,
            icon: const Icon(Icons.help_outline),
            tooltip: 'Regeln',
          ),
          const SizedBox(width: 8),
          IconButton.filledTonal(
            onPressed: _showSettings,
            icon: const Icon(Icons.settings),
            tooltip: 'Einstellungen',
          ),
          const SizedBox(width: 8),
          IconButton.filledTonal(
            onPressed: _showStats,
            icon: const Icon(Icons.query_stats),
            tooltip: 'Statistik',
          ),
        ],
      ),
    );
  }

  Widget _buildControlPanel() {
    return _Panel(
      child: Wrap(
        spacing: 12,
        runSpacing: 12,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 10, label: Text('10')),
              ButtonSegment(value: 20, label: Text('20')),
              ButtonSegment(value: 30, label: Text('30')),
            ],
            selected: {_selectedRounds},
            onSelectionChanged: _phase == GamePhase.setup || _phase == GamePhase.matchFinished
                ? (selection) => setState(() => _selectedRounds = selection.first)
                : null,
          ),
          SegmentedButton<AiModel>(
            segments: AiModel.values
                .map(
                  (model) => ButtonSegment(
                    value: model,
                    label: Text(_aiModelLabel(model)),
                  ),
                )
                .toList(),
            selected: {_aiModel},
            onSelectionChanged: _phase == GamePhase.setup || _phase == GamePhase.matchFinished
                ? (selection) => setState(() => _aiModel = selection.first)
                : null,
          ),
          FilledButton.icon(
            onPressed: _phase == GamePhase.mucking || _phase == GamePhase.playing
                ? null
                : _startMatch,
            icon: const Icon(Icons.play_arrow),
            label: Text(_phase == GamePhase.matchFinished ? 'Neue Partie' : 'Partie starten'),
          ),
        ],
      ),
    );
  }

  Widget _buildTable() {
    return Container(
      constraints: const BoxConstraints(minHeight: 480),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF1F6A49),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: const Color(0xFF6A4528), width: 6),
        boxShadow: const [
          BoxShadow(color: Colors.black26, blurRadius: 24, offset: Offset(0, 12)),
        ],
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final double width = constraints.maxWidth;
          const double height = 480;
          return SizedBox(
            height: height,
            child: Stack(
              children: [
                Align(alignment: Alignment.topCenter, child: _buildPlayerSeat(3)),
                Align(alignment: Alignment.centerLeft, child: _buildPlayerSeat(0)),
                Align(alignment: Alignment.centerRight, child: _buildPlayerSeat(2)),
                Align(alignment: Alignment.bottomCenter, child: _buildPlayerSeat(1)),
                Center(
                  child: Container(
                    width: min(width * 0.62, 460),
                    height: min(height * 0.58, 300),
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(160),
                      border: Border.all(color: Colors.white24),
                    ),
                    child: _buildCurrentTrick(),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildPlayerSeat(int player) {
    final bool active = _phase == GamePhase.playing && _currentPlayer == player;
    return AnimatedContainer(
      duration: _animationsEnabled ? const Duration(milliseconds: 220) : Duration.zero,
      width: 132,
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: _teamColor(player),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: active ? const Color(0xFFB18C45) : _teamBorderColor(player),
          width: active ? 4 : 3,
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            _playerNameOf(player),
            textAlign: TextAlign.center,
            style: TextStyle(
              color: _teamBorderColor(player),
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 4),
          Text('${_hands[player].length} Karten'),
        ],
      ),
    );
  }

  Widget _buildCurrentTrick() {
    if (_currentTrick.isEmpty) {
      return const Center(
        child: Text(
          'Stich',
          style: TextStyle(color: Colors.white70, fontWeight: FontWeight.w900),
        ),
      );
    }

    return Stack(
      children: _currentTrick.map((play) {
        final Alignment alignment = switch (play.player) {
          0 => Alignment.centerLeft,
          1 => Alignment.bottomCenter,
          2 => Alignment.centerRight,
          3 => Alignment.topCenter,
          _ => Alignment.center,
        };

        return Align(
          alignment: alignment,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _PlayingCard(card: play.card, suitColor: _suitColor(play.card.suit), compact: true),
              const SizedBox(height: 4),
              Text(
                _playerNameOf(play.player),
                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800),
              ),
            ],
          ),
        );
      }).toList(),
    );
  }

  Widget _buildSidePanel() {
    return Column(
      children: [
        _Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('Partie', style: _panelTitleStyle),
              const SizedBox(height: 8),
              Text('$_currentRound / $_selectedRounds Spiele'),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(child: _scoreBox('Blau', _roundWinsA)),
                  const SizedBox(width: 8),
                  Expanded(child: _scoreBox('Pink', _roundWinsB)),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('Rundenpunkte', style: _panelTitleStyle),
              const SizedBox(height: 8),
              _scoreBox('Team A', _scores.teamA),
              const SizedBox(height: 8),
              _scoreBox('Team B', _scores.teamB),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Letzte Stiche', style: _panelTitleStyle),
              const SizedBox(height: 8),
              if (_history.isEmpty)
                const Text('Noch keine Stiche')
              else
                ..._history.map((entry) => Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Text(entry),
                    )),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('Statistik', style: _panelTitleStyle),
              const SizedBox(height: 8),
              _statRow('Stiche', _stats.tricks),
              _statRow('Punkte', _stats.points),
              _statRow('Mucks', _stats.mucks),
            ],
          ),
        ),
      ],
    );
  }

  Widget _scoreBox(String label, int value) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: const Color(0xFFF5F0E7),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        children: [
          Text(label, style: const TextStyle(fontWeight: FontWeight.w800)),
          Text(
            '$value',
            style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900),
          ),
        ],
      ),
    );
  }

  Widget _statRow(String label, int value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontWeight: FontWeight.w800)),
          Text('$value', style: const TextStyle(fontWeight: FontWeight.w900)),
        ],
      ),
    );
  }

  Widget _buildHand() {
    final List<GameCard> hand = _sortedUserHand();
    return _Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Deine Karten', style: _panelTitleStyle),
          const SizedBox(height: 10),
          if (hand.isEmpty)
            const SizedBox(height: 90, child: Center(child: Text('Keine Karten mehr')))
          else
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: hand.map((card) {
                  final bool playable = _phase == GamePhase.playing &&
                      _currentPlayer == _playerIndex &&
                      _canPlay(card);
                  return Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: GestureDetector(
                      onTap: playable ? () => _playUserCard(card) : null,
                      child: Opacity(
                        opacity: _phase == GamePhase.playing &&
                                _currentPlayer == _playerIndex &&
                                !playable
                            ? 0.45
                            : 1,
                        child: _PlayingCard(
                          card: card,
                          suitColor: _suitColor(card.suit),
                          highlighted: playable,
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildStatusPanel() {
    final bool askerTurn = _phase == GamePhase.mucking &&
        _askedCount < _muckingAskerOrder.length &&
        _muckingAskerOrder[_currentAskerIndex] == _playerIndex;

    final int asker = _askedCount < _muckingAskerOrder.length
        ? _muckingAskerOrder[_currentAskerIndex]
        : 0;
    final int partner = (asker + 2) % 4;
    final bool partnerPrompt = _phase == GamePhase.mucking &&
        asker != _playerIndex &&
        partner == _playerIndex &&
        _muckStates[asker] == 'mucked' &&
        _muckStates[partner] == null;

    return _Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(_status, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          if (askerTurn) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: FilledButton(
                    onPressed: _canPlayerMuck(_playerIndex)
                        ? () => _handleAskerMuckDecision(true)
                        : null,
                    child: const Text('Ja, ich muck'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => _handleAskerMuckDecision(false),
                    child: const Text('Nein'),
                  ),
                ),
              ],
            ),
          ],
          if (partnerPrompt) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: FilledButton(
                    onPressed: _canPlayerMuck(_playerIndex, partner: true)
                        ? () => _handlePartnerDecision(true, asker, partner)
                        : null,
                    child: const Text('Mitmucken'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => _handlePartnerDecision(false, asker, partner),
                    child: const Text('Nein'),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  void _showRules() {
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Regeln'),
        content: const SingleChildScrollView(
          child: Text(
            'Deck: 9, 10, Unter, Ober, Koenig, Ass.\n\n'
            'Trumpf: alle Ober, alle Unter und alle Herz-Karten.\n\n'
            'Mucken: Wer starke Karten hat, kann mucken. Der Partner kann mitmucken.\n\n'
            'Anspiel: Das muckende Team spielt, wenn moeglich, Trumpf an. Das andere Team spielt Farbe an.\n\n'
            'Runde: Alle Karten werden ausgespielt, erst dann wird gewertet.',
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('OK')),
        ],
      ),
    );
  }

  void _showSettings() {
    final TextEditingController controller = TextEditingController(text: _playerName);
    showDialog<void>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: const Text('Einstellungen'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: controller,
                maxLength: 18,
                decoration: const InputDecoration(labelText: 'Dein Name'),
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Animationen'),
                value: _animationsEnabled,
                onChanged: (value) {
                  setDialogState(() => _animationsEnabled = value);
                  setState(() => _animationsEnabled = value);
                },
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () {
                setState(() => _playerName = controller.text.trim().isEmpty
                    ? 'Du'
                    : controller.text.trim().substring(0, min(controller.text.trim().length, 18)));
                Navigator.pop(context);
              },
              child: const Text('Speichern'),
            ),
          ],
        ),
      ),
    );
  }

  void _showStats() {
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Partie-Statistik'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            _statRow('Gespielte Runden', _stats.rounds),
            _statRow('Gewonnene Stiche', _stats.tricks),
            _statRow('Gesammelte Punkte', _stats.points),
            _statRow('Gespeicherte Stiche', _finishedTricks.length),
            _statRow('Mucks', _stats.mucks),
            _statRow('Team A Punkte', _stats.teamPoints['teamA'] ?? 0),
            _statRow('Team B Punkte', _stats.teamPoints['teamB'] ?? 0),
            _statRow('Team A Rundensiege', _roundWinsA),
            _statRow('Team B Rundensiege', _roundWinsB),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('OK')),
        ],
      ),
    );
  }
}

const TextStyle _panelTitleStyle = TextStyle(
  color: Color(0xFF1F4A3A),
  fontWeight: FontWeight.w900,
  fontSize: 16,
);

class _Panel extends StatelessWidget {
  const _Panel({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFFFFFDF8),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: const Color(0xFFDED6C8)),
        boxShadow: const [
          BoxShadow(color: Colors.black12, blurRadius: 14, offset: Offset(0, 7)),
        ],
      ),
      child: child,
    );
  }
}

class _PlayingCard extends StatelessWidget {
  const _PlayingCard({
    required this.card,
    required this.suitColor,
    this.highlighted = false,
    this.compact = false,
  });

  final GameCard card;
  final Color suitColor;
  final bool highlighted;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final double width = compact ? 66 : 92;
    final double height = compact ? 88 : 124;
    return AnimatedContainer(
      duration: const Duration(milliseconds: 180),
      width: width,
      height: height,
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: _backgroundColor(card.suit),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: highlighted ? const Color(0xFFB18C45) : suitColor,
          width: highlighted ? 4 : 2,
        ),
        boxShadow: const [
          BoxShadow(color: Colors.black26, blurRadius: 8, offset: Offset(0, 4)),
        ],
      ),
      child: Stack(
        children: [
          Align(
            alignment: Alignment.topLeft,
            child: _corner(),
          ),
          Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  _symbol(card.suit),
                  style: TextStyle(
                    color: suitColor,
                    fontSize: compact ? 24 : 34,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  card.suitName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: suitColor,
                    fontSize: compact ? 9 : 11,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ],
            ),
          ),
          Align(
            alignment: Alignment.bottomRight,
            child: Transform.rotate(angle: pi, child: _corner()),
          ),
        ],
      ),
    );
  }

  Widget _corner() {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          card.rankName,
          style: TextStyle(
            color: suitColor,
            fontWeight: FontWeight.w900,
            fontSize: compact ? 12 : 15,
          ),
        ),
        Text(
          _symbol(card.suit),
          style: TextStyle(
            color: suitColor,
            fontWeight: FontWeight.w900,
            fontSize: compact ? 11 : 14,
          ),
        ),
      ],
    );
  }

  Color _backgroundColor(CardSuit suit) {
    switch (suit) {
      case CardSuit.eichel:
        return const Color(0xFFF7EAD8);
      case CardSuit.gras:
        return const Color(0xFFE7F4DF);
      case CardSuit.herz:
        return const Color(0xFFFFF0F1);
      case CardSuit.schellen:
        return const Color(0xFFFFF4D7);
    }
  }

  String _symbol(CardSuit suit) {
    switch (suit) {
      case CardSuit.eichel:
        return 'E';
      case CardSuit.gras:
        return 'G';
      case CardSuit.herz:
        return 'H';
      case CardSuit.schellen:
        return 'S';
    }
  }
}
