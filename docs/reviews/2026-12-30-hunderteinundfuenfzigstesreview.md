# Review 151 – 30.12.2026

**Geprüft:** `680ebf3` auf `feat/create-from-chat-picker` gegen `fb0fdf8`. Reviewer: `bot-repo-reviewer-0sxab`, DeepSeek V4.1 Flash, Variante `max`.

**Ergebnis: Freigabe.** Keine konkreten Regressionen oder Blocker. Der Reviewer hat `npm run check` ausgeführt: Lint, beide Typechecks und 57 Testdateien grün, 1182 Tests bestanden, einer übersprungen.

Geprüft wurden beide neuen Aktionen in der Chatauswahl, der Schutz bestehender Entwürfe, Speichern per Doppelklick, Abbrechen ohne Chat, die Ersteinrichtung ohne Agenten und der bisherige Einstieg bei geöffnetem Chat. Sieben neue Tests und eine angepasste Erwartung scheitern auf dem vorherigen Stand. Beide Whitespace-Prüfungen waren sauber.

Der Reviewer empfahl ergänzende Tests zum Schließen und Fortsetzen im nativen Fenster sowie zum Wechsel des Fenstertitels bei einem Sprachwechsel. Nach der Freigabe wurde ein gemeinsamer Test für beide Fälle mit dem simulierten Fensterdienst ergänzt. Der Funktionscode blieb unverändert.

**Praxisprüfung durch den Autor:** Im isolierten Webclient 2.7.0 beide Einträge angeklickt, ein Team mit Mitglied und einen Bot aus leerer Vorlage gespeichert und das jeweilige Panel geprüft. Das native Desktop-Fenster wurde nicht manuell geprüft. Installation, Aktualisierung und Rückkehr auf `fb0fdf8` erhielten den Testagenten.
