# Mucken Online Web

Browser-Version des Mucken-Spiels mit lokalem KI-Modus und Online-Modus ueber WebSockets.

## Setup

```powershell
npm install
```

## Starten

Lokale statische Version:

```powershell
npm start
```

Online-Version mit Node/WebSocket-Server:

```powershell
npm run online
```

Der Online-Server startet standardmaessig auf `http://localhost:3001`.

## Tests

```powershell
npm test
```

Die Jest-Tests decken die reine Kartenlogik ab: Deck, Austeilen, Trumpfwertung, Bedienpflicht, Anspielregeln und Stichwertung.

## Struktur

- `src/index.html`: Spieloberflaeche
- `src/styles/style.css`: Layout und Karten-/Tischdarstellung
- `src/scripts/gameLogic.js`: reine Karten- und Regel-Logik
- `src/scripts/game.js`: Browser-UI, KI-Spiel, Online-Client
- `src/scripts/gameLogic.test.js`: Regressionstests fuer die Kernlogik
- `server.js`: statischer Webserver und WebSocket-Spielraeume
