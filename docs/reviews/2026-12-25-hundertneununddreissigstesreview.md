# Review 139 – `cecd545` gegen `44bf9a9` (`feat/design`)

**Blocker:** keine.

**Warnung:**
- **W298 – Fokus kann bei langsamen Aktionen aus anderen Feldern/Panels gerissen werden** (`gui/init.ts:1966-1977`, `gui/init.ts:2898`, `gui/init.ts:2460`): Ablauf: Im Agenten- oder Team-Editor eine Routine pausieren/fortsetzen (oder in den Integrationen umschalten). `withBusy` sperrt nur die Aktionsknöpfe; die Formularfelder bleiben editierbar. Klickt man während der laufenden Antwort ins Namensfeld und tippt, prüft `continueAfter` nach 0,1 s nur `PanelState(...) === "visible"` und `!Composer.Focused()` und ruft `Layout.Focus("edit-…")` auf. Der Fokus springt aus dem Feld. Ebenso, wenn der Fokus inzwischen in einem anderen Bereich außerhalb des Chat-Composers liegt. Fix: vor `Layout.Focus` abbrechen, wenn inzwischen ein anderes Bedienelement fokussiert ist (`Layout.RegionFocused()` liefert nach bewusstem Klick in den Panel-Bereich wieder `true`, nach dem Fokusverlust durch den gesperrten Knopf `false`), zusätzlich Fenster-/Editor-Fokus prüfen oder `continueAfter` nur bei unverändertem Fokusstand ausführen.

**Hinweise:**
- **H211 – `continueAfter` zielt auf verschwindende Knöpfe** (`gui/init.ts:2460`, `gui/init.ts:2463-2469`, `gui/init.ts:2475`, `gui/init.ts:2522`): Nach erfolgreichem **Trennen** (`off:<id>`), **Anmelden** (`sign-in:<name>`) oder **Neu anmelden** (`again:<id>`) ist der Zielknopf nach dem Neuladen weg; 0,1 s später wird `Layout.Focus` auf einen fehlenden Schlüssel gerufen. Das widerspricht `docs/DESIGN.md:24` („landet danach an einer sinnvollen Stelle“). Fallback auf den Karten-Schlüssel (`mcp:<name>` bzw. `service:<id>`) oder einen stabilen Knopf der Karte verwenden.
- **H212 – DESIGN/PLAN-Aussage zu `parts.ts` ist zu weit** (`docs/DESIGN.md:3`, `PLAN.md:371`, `tests/gui-plugin.test.ts:1299-1308`): Der Test lässt weiterhin lokale Größen, Gewichte, Abstände und Rahmen in `gui/init.ts` zu (z. B. Dialogtitel `1872`, Header `1992/1995`, „Run automatically“ `2983`, Avatar-/Farbrahmen `1899-1916`, `2006/2029`). Entweder die Aussage auf die tatsächlich geprüften Bausteine eingrenzen (Karten, Abschnitte, Hinweise, Seitengerüste; Knöpfe, Avatare und Farbpunkte bleiben Sonderfälle) oder Test und Bausteine erweitern.

**Geprüft:**
- `npm run check` im Worktree `.worktrees/routinen`: **56 Dateien, 1141 Tests bestanden, 1 übersprungen**; Lint und Typecheck grün.
- `gui/parts.ts` vollständig gelesen; der Umbau ist mechanisch: keine verlorenen Knöpfe, Texte, Schlüssel, `disabled`-Zustände, Rollen oder Warnhinweise gefunden. Aktionen (Speichern/Löschen, Routinen, Integrationen, Dialoge) sind wie zuvor verdrahtet; `<Role>`/`alert`/`status`-Meldungen bleiben erhalten.
- PR-#36-Fixes W297/H207–H210 im aktuellen Stand bestätigt: Fokus nach „Übernehmen“/„Entfernen“ neuer Routinen, `edit-new-…`-Schlüssel, Team-/Routinen-Fokustests, `problem` statt `status-danger` und `editingId`-Prüfung beim `first-chat`-Fokus sind vorhanden.
- Doku und Tests zu Fokus/Integrationen passen zum Code; offen bleiben die oben genannten Folgepunkte.

**Ergebnis: Freigabe erteilt.** W298 und H211–H212 sind Folgepunkte.
