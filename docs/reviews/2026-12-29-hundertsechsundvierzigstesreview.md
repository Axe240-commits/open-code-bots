## Review 146 – `bf9c9c4` gegen `a0c253a` (`feat/team-chat`)

**Blocker:** keine.

**Folgepunkte:**

- **W304 (wie in `STATUS.md` vermerkt offen) – Bereinigungsfehler der Arbeits-Sessions bleiben still** (`src/index.ts:7276-7295`, `src/index.ts:13434-13443`, `src/index.ts:14274-14275`): `interrupt`/`remove` werden weiterhin mit `.catch(() => undefined)` übergangen; `limits.gone(sessionID)` läuft sogar, wenn `remove` fehlschlägt. `removeTeam`/`removeAgent` melden Erfolg, obwohl eine Arbeits-Session bestehen bleiben kann, und es gibt keinen Reparaturfall oder Wiederholungspfad. Die Beobachtung vor dem Entfernen (`runHistory.observe`, `limits.observe`) ist jetzt vorhanden.
- **H221 – Abbruchbereinigung kann mit dem Löschen eines Teams kollidieren und `CHAT.json` neu anlegen** (`src/index.ts:7362-7366`, `src/team-chat.ts:564-571`, `src/index.ts:14131-14138`): `removeTeam` ruft `stopTeam` und `drain`, wartet aber nicht auf die nach einem Abbruch angestoßene `clearMemberSession`-Fortsetzung eines in-flight Wakes. Läuft `clearMemberSession` erst nach dem Staging von `teamDir`, aber bevor `forgetTeam` den Cache leert, findet es den alten Cache mit passender Session-ID, löscht den Eintrag und schreibt über `save` → `ensureTeamDir`/`writeFile` eine neue `teams/<id>/CHAT.json` (und ggf. das Teamverzeichnis) an, obwohl das Team gerade gelöscht wird. Zudem fehlt ein Regressionstest für genau dieses H219-Fenster (Cancel während `setMemberSession`). Fix: in-flight Wake-Bereinigungen vor dem Staging abwarten (z. B. laufende Cancellation-Promises verfolgen) oder `clearMemberSession` bei bereits gestarteter/abgeschlossener Teamlöschung nicht mehr schreiben lassen; Test mit verzögertem `setMemberSession` und `stopTeam`/`removeTeam` ergänzen.

**Geprüft:**
- `npm run check` im Worktree `.worktrees/routinen`: **57 Dateien, 1161 Tests bestanden, 1 übersprungen**; Lint ohne Warnungen, Typecheck grün.
- **K223 sauber behoben:** Panel (`teamChatEd`/`teamChatDrafts`) und eigenes Fenster (`teamChatWinEd`/`teamChatWinDrafts`) haben getrennte Editoren, Entwürfe und aktive Team-IDs (`gui/init.ts:228-229`, `1656-1672`, `1707-1749`, `3490-3505`). Beim Absenden wird der Entwurf sofort geleert, sodass ein Teamwechsel während des Sendens den Text nicht erneut als Entwurf speichert; bei Fehler wird nur in ein leeres Feld bzw. einen leeren Entwurf wiederhergestellt. Der Test deckt Fenster/Team A + Panel/Team B sowie Senden + Wechsel + Nachtrag ab (`tests/gui-plugin.test.ts:3376-3441`).
- **H219 sauber behoben:** Nach `setMemberSession` prüft `ensureTeamMemberSession` erneut `isCancelled()` und entfernt die Zuordnung über `teamChat.clearMemberSession` (nur wenn sie noch auf dieselbe Session zeigt) sowie die Host-Session (`src/index.ts:7362-7367`, `src/team-chat.ts:564-571`). Restrennen siehe H221.
- **H220 erledigt:** `STATUS.md` nennt jetzt 57 Testdateien, Review-145-Bericht liegt unter `docs/reviews/2026-12-29-hundertfuenfundvierzigstesreview.md`.
- Die Fixes zu K220–K222 (Eigentümerprüfung, `stopTeam`/`drain`/`withTeamResourceLocks`, Generationsprüfung, Team-Limits mit sichtbarer Ablehnung, `dayRuns`-Zählung) sowie W302 (Backup-Felder) und H217/H218 bleiben intakt; keine neue Umkehrung der Lock-Reihenfolge gefunden.

**Ergebnis: Freigabe erteilt.** H221 ist ein schmales Randrennen; W304 bleibt als bereits dokumentierter offener Folgepunkt.
