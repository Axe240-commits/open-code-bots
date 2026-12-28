## Review 143 – `0fd9969` gegen `a9e4c1f` (`fix/ghost-approval-notice`)

**Blocker:** keine.

**Folgepunkte:** H215 (bis zu ~30 s Verzögerung bei verpasstem Event bis zum nächsten Poll) und H216 (`seenRequests` räumt nur bei `complete` auf) bleiben wie in STATUS.md vermerkt offen; sie gefährden keine wartende Freigabe dauerhaft.

**Geprüft:**
- `npm run check` im Worktree `.worktrees/routinen`: **56 Dateien, 1143 Tests bestanden, 1 übersprungen**; Lint und Typecheck grün.
- **K219 sauber behoben** (`src/gui/notifications.ts:63-78`): Der `some(...)`-Check überspringt eine Gruppe nur, solange eine bereits gemeldete Anfrage offen ist. Beim Melden wird ausschließlich `first` in `toldRequests` eingetragen; mitlaufende Anfragen bleiben unmarkiert. Wird die erste Anfrage beantwortet, räumt das Aufräumen nur sie aus `toldRequests` aus; die zweite wird anschließend nach `REQUEST_DELAY` und `QUIET` gemeldet. Kein doppeltes Melden derselben Gruppe, solange die erste offen ist.
- **Regressionstest** (`tests/notifications.test.ts:118-132`) deckt genau den Ablauf ab: `p1` gemeldet, `p2` derselben Gruppe kommt hinzu und bleibt zunächst still, nach Beantwortung von `p1` wird `p2` gemeldet.
- Auto-allowed-Schutz (`REQUEST_DELAY`/`seenRequests`), Incomplete-Verhalten und PR-#38-Fix W300 (Scroll-Reset auch bei Fehler-Benachrichtigungen) sind unverändert intakt; Review-142-Bericht und STATUS-Eintrag stimmen mit dem Stand überein.

**Ergebnis: Freigabe erteilt.**
