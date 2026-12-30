# Review 153 – 30.12.2026

**Geprüft:** `d80b364` auf `fix/exclusive-editor-focus` gegen `505dc72`. Reviewer: `bot-repo-reviewer-0sxab`, DeepSeek V4.1 Flash, Variante `max`.

**Ergebnis: Freigabe.** Keine konkreten Regressionen oder Blocker. Der Reviewer hat `npm run check` ausgeführt: Lint, beide Typechecks und 57 Testdateien grün, 1191 Tests bestanden, einer übersprungen.

- Beim Feldwechsel verlieren zuvor aktive Felder des Editors ihren Fokus. Verspätete Meldungen von bereits inaktiven Feldern werden ignoriert. Der separate Team-Chat behält seinen eigenen Fokus und Entwurf.
- Die Emoji-Vorschau bleibt innerhalb der Kachel. Das Rendern verändert weder die Eingabe noch mehrteilige Emoji-Sequenzen.
- Geprüft wurden auch die beim Speichern übergebenen Werte und die Dokumentation. Beide Whitespace-Prüfungen waren sauber.

**Testumfang:** Im simulierten Host scheiterten alle fünf neuen Fälle auf `505dc72`: der Feldwechsel im Fenster, Dialog und Panel sowie die Vorschau bei Bots und Teams. Der Test simuliert den ausbleibenden Fokusverlust. Die tatsächliche Ereignisfolge im nativen macOS-Fenster wurde nicht gemessen.
