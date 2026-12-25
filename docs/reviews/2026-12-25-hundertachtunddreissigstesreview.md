# Review 138 – `ca9bc6c` gegen `6706e6f` (`feat/a11y-rest`)

**Blocker:** keine.

**Warnung:**
- **W297 – Fokus geht beim „Anwenden“ und „Entfernen“ einer neuen Routine am ungespeicherten Agenten verloren** (`gui/init.ts:835-838`, `gui/init.ts:857-860`)
  Ablauf: Neuer Agent → Routinen → Routine bearbeiten oder hinzufügen → **Anwenden** bzw. **Entfernen**. `saveRoutineDraft` und `removeRoutine` rufen für `target === null` nur `closeRoutine()` auf; der auslösende Knopf hat weder `key` noch `focusReturn`, und `continueAt` wird nicht aufgerufen. Der Fokus fällt damit wie beim Ansichtswechsel vor das Panel (vgl. `docs/OPENCODE-API.md:139,144`). Fix: nach `closeRoutine()` wie in `finishRoutine` `continueAt(...)` aufrufen, z. B. auf einen Schlüssel des bearbeiteten Karten-Buttons oder auf `add-routine`.

**Hinweise:**
- **H207 – `openedCard()` zeigt am Routinenlimit ins Leere** (`gui/init.ts:1987`, `gui/init.ts:2965-2967`): Bei einer neuen Routine ohne ID liefert `openedCard()` `"add-routine"`. Ab 20 Routinen (`MAX_ROUTINES`) rendert `addRoutineButton` jedoch nur Text ohne diesen Schlüssel. Bei einem neuen Agenten mit 20 Entwurfsroutinen → Routine bearbeiten → **Zurück/Abbrechen** fehlt das Fokusziel. Besser die Edit-Knöpfe in `newRoutineList` mit eigenem Schlüssel versehen und darauf zurückführen.
- **H208 – Fokustests decken Teams und Routinen nicht ab; Doku behauptet es** (`tests/gui-plugin.test.ts:1307-1358`, `docs/OPENCODE-API.md:144`): Der neue Test prüft nur Speichern/Löschen von Agenten und den `first-chat`-Fall. Für Teams und Routinen gibt es keinen automatisierten Test für Speichern/Löschen, obwohl `continueAt`/`continueNear` dort geändert wurden. Die Aussage „für Teams nur im Test“ ist damit nicht gedeckt. Tests für Team-Speichern/-Löschen und Routinen-Speichern/-Löschen ergänzen; den `inPanel=false`-Fall dabei mitnehmen.
- **H209 – `status-danger` als Textfarbe umgeht die neue Farbprüfung** (`gui/init.ts:3202`, `tests/gui-plugin.test.ts:1302`, `docs/OPENCODE-API.md:141`): Die Fehlermeldung zum Team-Board nutzt `color: "status-danger"`. Das ist die einzige Textfarbe außerhalb von `text-strong`/`text-base`/`status-danger-strong`, wird vom Regex-Test nicht erfasst und ist in den gemessenen Werten nicht aufgeführt. Auf `status-danger-strong` umstellen oder Messwert und Test ergänzen.
- **H210 – Speichern des einzigen Agenten ohne Chat springt auf den Onboarding-Knopf** (`gui/init.ts:1068`): `continueAt(firstChatNote() ? "first-chat" : cardKey(saved.id))` greift auch beim Bearbeiten eines bestehenden Agenten, sofern er der einzige ohne Chat ist. Ablauf: einziger Agent ohne Chat → **Details** → **Speichern** → Fokus landet auf `first-chat`, nicht auf dem gespeicherten Eintrag. Falls das nur für neu angelegte Agenten gelten soll, `editingId` prüfen; sonst die Aussage in `docs/OPENCODE-API.md:144` präzisieren.

**Geprüft:**
- `npm run check` im Worktree `.worktrees/routinen`: Lint, Typecheck (Server + GUI) und Tests grün; **56 Dateien, 1139 Tests bestanden, 1 übersprungen**.
- Farben: Warnhinweise sind nicht verloren gegangen – Reparaturbox und Freigabekarten behalten Warnrahmen bzw. Warnhintergrund, die übrigen Hinweise sind als Text klar formuliert. Kein `surface-2` mehr; die einzige Ausnahme vom Farbtest ist `status-danger` (H209).
- Fokus: Für gespeicherte Agenten, Teams und Routinen existieren die Ziele (`edit-…`, `new-entry`, `add-routine`, `first-chat`) und `key`/`focusReturn` passen; keine doppelten Schlüssel innerhalb einer Ansicht gefunden. Randfälle für neue Routinen siehe W297/H207.
- PR-#35-Folgepunkte W296/H204–H206 im aktuellen Stand bestätigt: README.md/README.de.md beschreiben den angepinnten Stand und den Wechsel sauber; TROUBLESHOOTING.md/.de.md verweisen korrekt; `scripts/package-smoke.mjs` bricht bei fremdem Dienst ab und stoppt den eigenen Dienst im `finally`.

**Ergebnis: Freigabe erteilt.** W297 ist der wichtigste Folgepunkt und sollte möglichst zügig nachgezogen werden; H207–H210 sind Ergänzungen.
