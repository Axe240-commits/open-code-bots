# Testplan

Stand: 29.12.2026, OpenCode 2.7.0. Drei Stufen: **automatisch** (läuft bei jedem PR), **von Hand am isolierten Host** und **von Hand in der Desktop-App**.

## Was auf welchem System geprüft ist

| | macOS | Linux | Windows |
| --- | --- | --- | --- |
| Vitest (`npm test`) | bei jedem PR | bei jedem PR | **155 von 1124 Tests scheitern** |
| Host-Test (`npm run test:host`) | vor Änderungen am Server | nicht geprüft | nicht geprüft |
| Paket: installieren, aktualisieren, zurück (`npm run test:package`) | von Hand gestartet | nicht geprüft | nicht geprüft |
| Weboberfläche im Browser | einzelne Abläufe | nicht geprüft | nicht geprüft |
| Desktop-App | Agenten in Benutzung, kein vollständiger Durchgang | nicht geprüft | nicht geprüft |
| Dauerbetrieb (`scripts/always-on.mjs`) | mit launchd, ohne echten Neustart des Rechners | nur die Units mit `systemd-analyze` | nicht vorhanden |

**Windows wird nicht unterstützt.** Der Lauf vom 25.12.2026 (Commit `c4e3ee1`; dort zählte Vitest 1124 statt 1131 Tests) zeigte neben Testannahmen wie `/tmp` auch echte Fehler: Das Löschen scheitert, weil Pfade mit `\` als ungültig gelten. Außerdem sind die geprüften Shell-Befehle und die Pfadregeln der Rechte für macOS und Linux geschrieben; unter Windows ist nicht gesichert, dass sie schützen. Nötig wären: Pfade vereinheitlichen, die Shell-Regeln für PowerShell und cmd neu bewerten und alle Tests grün bekommen. Der Windows-Lauf startet über **Actions → Platforms → Run workflow**.

## Durchgang in der Desktop-App

Vor einer Veröffentlichung einmal je unterstütztem System, mit einer Sicherung der eigenen Daten. Jeder Schritt nennt, was zu sehen sein muss.

1. **Installieren** nach der README mit `opencode plugin add`: Der Knopf **Agents** erscheint nach der Erlaubnis.
2. **Erster Agent** nach `docs/GUIDE.de.md`: Der Agent antwortet in seinem Chat.
3. **Freigabe:** Ein Agent mit „Ausgewogen“ soll eine Datei anlegen. Die Anfrage steht unter **Braucht dich**; nach **Einmal erlauben** entsteht die Datei, nach **Ablehnen** nicht.
4. **Routinen:** Eine mit Intervall läuft, **Pausieren** und **Fortsetzen** wirken. Eine mit Dateiauslöser läuft nach einer Änderung, **Ausschalten** und **Einschalten** wirken.
5. **Team:** Ein Lauf mit zwei Mitgliedern endet mit einer Zusammenfassung im Team-Chat.
6. **Limit:** Mit einem Lauf pro Tag startet der Blitz auf der Karte keinen zweiten und nennt den Grund. Eine Nachricht im Chat startet noch, wird aber gleich gestoppt.
7. **Integrationen:** MCP-Server und Dienste stehen mit ihrem Zustand da; einen Dienst verbinden und trennen.
8. **Sicherung:** Exportieren, einen Agenten löschen, importieren. Er ist wieder da, seine Routine ausgeschaltet.
9. **Neustart** von OpenCode während eines Laufs: Danach ist der Lauf als abgebrochen vermerkt, nichts ist doppelt oder gesperrt.
10. **Nur Tastatur:** Schritt 2 ohne Maus.
11. **Sprache** auf Englisch stellen und einen Agenten aus einer Vorlage neu anlegen: Oberfläche, Meldungen, Vorlage und neuer Standardauftrag sind englisch. Zurück auf Deutsch wechseln. Gespeicherte Texte und Automationsnamen bleiben erhalten. Die erzeugten Agentenanweisungen prüft der Host-Test mit einem lokalen Ersatzmodell.
12. **Update und zurück:** Eine Version aktualisieren und wieder zurückgehen (README), die Agenten bleiben.

Ergebnisse gehören mit Datum, System und Version in `STATUS.md`. Bisher ist kein vollständiger Durchgang gemacht.
