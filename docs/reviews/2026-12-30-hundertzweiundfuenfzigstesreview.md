# Review 152 – 30.12.2026

**Geprüft:** `587cc7a` auf `fix/picker-groups-window-inset` gegen `fefc709`. Reviewer: `bot-repo-reviewer-0sxab`, DeepSeek V4.1 Flash, Variante `max`.

**Ergebnis: Freigabe.** Keine konkreten Regressionen oder Blocker. Der Reviewer hat `npm run check` ausgeführt: Lint, beide Typechecks und 57 Testdateien grün, 1186 Tests bestanden, einer übersprungen.

- Die Chatauswahl nutzt die Gruppenüberschriften des Hosts. Suche, Reihenfolge und Bezeichnungen der Aktionen bleiben erhalten.
- Die separaten macOS-Fenster für die Erstellung und den Team-Chat lassen 32 Punkte über der Kopfzeile frei. Der Abstand bleibt beim Wechsel zu Unterseiten bestehen. Seitenpanel und Dialog behalten ihr Layout.
- Die Prüfung umfasste auch Übersetzungen, Dokumentation und die Aktualisierung der Eingabefelder. Beide Whitespace-Prüfungen waren vor dem Commit sauber. Der vollständige Diff lag dem Reviewer vor.

**Testumfang:** Im simulierten Host scheiterten sechs Fälle auf `fefc709`, die mit der Korrektur bestehen. Die Darstellung auf einem echten macOS-Fenster wurde nicht manuell geprüft.
