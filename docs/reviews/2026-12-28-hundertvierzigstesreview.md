## Review 140 – `905e952` gegen `790ed4e` (`fix/approval-notice`)

**Blocker:**
- **K218 – Klick auf eine Benachrichtigung aus einem offenen Editor verwirft ungespeicherte Änderungen** (`gui/init.ts:385-390`, `gui/init.ts:687-693`)
  Ablauf: Einen Agenten-, Team- oder Routinen-Editor öffnen und etwas eintragen, ohne zu speichern. In eine andere App wechseln, sodass OpenCode nicht im Vordergrund ist. Eine Freigabe trifft ein; der Nutzer klickt die Systembenachrichtigung. `onClick` ruft `switchTab("control")`; das ruft `bumpEditorGeneration()` und setzt `state.view = { mode: "list" }`. Der Editor ist geschlossen, `state.draft` wird beim nächsten Öffnen aus dem gespeicherten Agenten/Team neu gefüllt – die Eingaben sind ohne Hinweis verloren. Das betrifft auch Fehler-Benachrichtigungen, da `onClick` an jede Benachrichtigung angehängt wird. Fix: vor dem Wechsel in die Zentrale den offenen Editor sichern und eine Rückkehr ermöglichen oder den Wechsel bei offenem Editor bestätigen lassen.

**Warnung:**
- **W299 – In bereits nach unten gescrollter Zentrale bleibt die fokussierte Anfrage außerhalb des Sichtbereichs** (`gui/init.ts:389`, `gui/init.ts:2591`, `docs/OPENCODE-API.md:140`): `Layout.Focus("request-…")` setzt den Fokus, scrollt laut eigener Messung aber nicht zum Ziel. `switchTab("control")` setzt keinen Scrollzustand zurück und die Scroll-Liste behält keinen neuen Schlüssel. Genau im beschriebenen Ausgangsfall (Zentrale offen, nach unten gescrollt) bewirkt der Klick daher keinen sichtbaren Sprung zur Anfrage; die neue Textzeile „ganz oben“ bleibt die einzige Orientierung. Im Browser prüfen und beim Klick die Scrollposition zurücksetzen (z. B. neuer Schlüssel der Scroll-Liste oder `Layout.ScrollSet`).

**Hinweise:**
- **H213 – Fehler-Benachrichtigungen bekommen denselben `onClick` ohne Fokusziel** (`gui/init.ts:381-391`, `src/gui/notifications.ts:109-118`): Bei `as-fail-…` wird die Zentrale geöffnet und das Panel gewechselt, aber `Layout.Focus` wird nicht aufgerufen; der Fehlerlauf kann unter den Freigaben außerhalb des Sichtbereichs liegen. `onClick` auf Freigabe-Benachrichtigungen begrenzen oder für Fehler-Benachrichtigungen gezielt zum Lauf springen.
- **H214 – Tests decken die kritischen Klickfälle nicht ab** (`tests/gui-plugin.test.ts:719-750`): Geprüft ist nur ein Freigabe-Klick ohne geroutete Session mit bereits geladener Anfrage. Tests für offenen Editor (K218), Fehler-Benachrichtigung (H213) und bereits gescrollte/offene Zentrale (W299) fehlen.

**Geprüft:**
- `npm run check` im Worktree `.worktrees/routinen`: **56 Dateien, 1141 Tests bestanden, 1 übersprungen**; Lint und Typecheck grün.
- Texte und Übersetzungen stimmen: DE „In der Zentrale ganz oben unter „Braucht dich“.“ passt zu Tab „Zentrale“ und Abschnitt „Braucht dich“; EN entsprechend „Control center“/“Needs you“; `tests/notifications.test.ts` prüft die neuen Texte.
- `onClick` funktioniert ohne geroutete Session über den Fallback `notice.sessionId` (`gui/init.ts:387-388`) und fokussiert bei Freigaben den Kartenschlüssel `request-<id>` (`gui/init.ts:389`, `gui/init.ts:2362`).
- PR-#37-Fixes bestätigt: `continueAt` beachtet jetzt fokussierte Textfelder (`gui/init.ts:1982-1985`), verschwindende Integrationsknöpfe haben Rückfallziele (`serviceKey`, `mcp:…`, `gui/init.ts:2475-2501`), `docs/DESIGN.md:3,24` ist auf die tatsächlich geprüften Bausteine und Feldschutz eingegrenzt.

**Ergebnis: Ablehnung.** K218 ist ein Datenverlust-Fehler; W299 und H213/H214 sollten mit behoben werden.
