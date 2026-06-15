# Mucken Flutter

Native Flutter-Neubau der Mucken-App.

## Wichtig

Auf diesem Rechner war `flutter` beim Erstellen nicht im PATH. Sobald Flutter installiert ist:

```powershell
cd mucken_flutter
flutter create . --platforms=android,ios,web,windows
flutter pub get
flutter run
```

`lib/main.dart` enthaelt die neue App-Logik und wird durch `flutter create .` normalerweise nicht ueberschrieben, solange du nicht bestaetigst, bestehende Dateien zu ersetzen.

## Aktueller Funktionsumfang

- lokales Spiel gegen drei KI-Spieler
- 24er Mucken-Deck von 9 bis Ass
- Trumpfregel: alle Ober, alle Unter, alle Herz-Karten
- Muck-Phase mit rotierendem ersten Frager
- KI-Modelle: Vorsichtig, Taktiker, Profi
- Rundenwahl: 10, 20, 30
- Tisch-UI, Handkarten, Stichanzeige
- Punkte, Matchstand, Stichverlauf und Statistik
- Animationen an/aus

Online-Spiel ist in dieser Flutter-Version noch nicht angebunden. Der bestehende Node/WebSocket-Server kann spaeter per `web_socket_channel` integriert werden.
