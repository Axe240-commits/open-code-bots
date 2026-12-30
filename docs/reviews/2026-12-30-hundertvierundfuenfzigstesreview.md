# Review 154 – 30.12.2026

**Geprüft:** `28d8bf5` auf `feat/emoji-picker` gegen `98e0c06`. Reviewer: `bot-repo-reviewer-0sxab`, DeepSeek V4.1 Flash, Variante `max`.

**Ergebnis: Freigabe mit einem Hinweis.** Der Reviewer hat `npm run check` ausgeführt: Lint, beide Typechecks und 58 Testdateien grün, 1198 Tests bestanden, einer übersprungen.

- Geprüft wurden Vorschau und Auswahlknopf, Kategorien, zweisprachige Suche, Sprachwechsel, Fokus und Schließen der Auswahl sowie das Ersetzen eines animierten Avatars erst nach der Auswahl. Die Tests simulieren Fenster, Dialog und Panel. Eine manuelle Prüfung im nativen Fenster steht aus.
- **Hinweis:** Beim Einfügen mehrerer Symbole konnte das zweite Emoji teilweise gespeichert werden. Im Test wurde aus `🍌👩‍💻` der Wert `🍌👩`. Bei ungewöhnlich langen Folgen kombinierender Zeichen war zudem die Grenze großzügig. Nach dem Review wurde ein Regressionstest ergänzt. Die Speicherung übernimmt ein zusammengesetztes Zeichen oder bis zu zwei einfache Zeichen. Ein erstes Zeichen mit mehr als 16 Unicode-Codepunkten fällt auf das Standardsymbol zurück.
- Beide Whitespace-Prüfungen waren sauber. Der Autor hat den isolierten Host sowie Installation, Update und Rollback mit Testdaten geprüft.
