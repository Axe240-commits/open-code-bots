## Review 141 – `97da80f` gegen `790ed4e` (`fix/approval-notice`)

**Blocker:** keine.

**Warnung:**
- **W300 – Scroll-Reset fehlt beim Klick auf eine Fehler-Benachrichtigung** (`gui/init.ts:392-395`, `gui/init.ts:2597`): `scrollReset` wird nur bei `as-request-…` erhöht. Für `as-fail-…` wird mit H213 jetzt `run-<id>` fokussiert, die Scroll-Spalte behält aber ihren Schlüssel `list-scroll-…` und damit die bisherige Scrollposition. Ablauf: In der Zentrale nach unten gescrollt (oder aus einer zuvor gescrollten Liste) eine Fehler-Benachrichtigung anklicken; der Fokus liegt auf dem Lauf, dieser bleibt außerhalb des Sichtbereichs. Fix: `scrollReset` für beide Fokusziele (`as-request-` und `as-fail-`) erhöhen und den Scrollschlüssel im Test auch beim Fehler-Klick prüfen.

**Geprüft:**
- `npm run check` im Worktree `.worktrees/routinen`: **56 Dateien, 1141 Tests bestanden, 1 übersprungen**; Lint und Typecheck grün.
- **K218 sauber behoben:** `onClick` öffnet nur das Panel und bricht bei `edit`, `team-edit` und `routine` vor `switchTab` ab (`gui/init.ts:387-391`). Der Editor bleibt samt Entwurf bestehen; Test für offenen Agenten-Editor vorhanden. Klick navigiert in diesem Fall bewusst nicht in die Zentrale – kein Datenverlust.
- **W299 für Freigaben behoben:** Zwei getrennte `switchTab`-Aufrufe, Scrollschlüssel `list-scroll-${scrollReset}` in `renderListBody`; der Klick auf eine Freigabe erhöht `scrollReset` vor `switchTab` und setzt die Scrollspalte neu auf. Test prüft die Schlüsseländerung.
- **H213 behoben:** Fehler-Benachrichtigungen fokussieren `run-<id>` (`gui/init.ts:395`), Test prüft den `Focus`-Aufruf.
- **H214 im Wesentlichen erfüllt:** Tests für offenen Editor, Scroll-Reset bei Freigaben und Fehler-Fokus ergänzt. Review-140-Bericht unter `docs/reviews/2026-12-28-hundertvierzigstesreview.md` und STATUS-Eintrag passen zum Stand.

**Ergebnis: Freigabe erteilt.** W300 bleibt als kleiner Folgepunkt beim Fehler-Klick.
