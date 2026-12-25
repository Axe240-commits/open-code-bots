# Review 132 – Nachprüfung zu Review 131

**Stand:** `feat/accessibility` · `98ff011` auf `f07c620` (zwei Commits) · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden: **1128 Tests bestanden, 1 übersprungen**, 56 Dateien grün. Host-Smoke laut Hauptagent grün.

### Merge-Blocker

Keine.

**K216 ist zurückgenommen:** Die Host-Messung zeigt, dass OpenCode bei `mono`-Feldern die benannte Gruppe selbst aus `label` anlegt (Memory und Team-Board). Die Dokumentation in `docs/OPENCODE-API.md:137` und der Testkommentar `tests/gui-plugin.test.ts:1170` bilden das jetzt korrekt ab; der Memory-Sonderausschluss ist entfernt, der `mono`-Ausschluss ist begründet.

**W289 ist für den gemessenen Umfang behoben:** Der Routinen-Editor nutzt eigene Keys (`back-routine`, `cancel-routine`; `gui/init.ts:1934, 3001`) und gibt den Fokus an den Bearbeiten-Knopf der Routine zurück (`gui/init.ts:1924–1928, 2899`; Test `tests/gui-plugin.test.ts:1218–1234`). Speichern- und Löschen-Knöpfe haben kein irreführendes `focusReturn` mehr (`gui/init.ts:2828, 3147, 3150`); die Grenze ist in `docs/OPENCODE-API.md:139,142` und `PLAN.md:374` dokumentiert. Dass der Host bei einer inzwischen verschwundenen Karte das Ziel ignoriert, ist als Restgrenze bekannt und kein Blocker. H196 ist mit `choose-mcp` (`gui/init.ts:2728`) sauber umbenannt; keine doppelten Keys unter Geschwistern gefunden.

### Folgepunkte

**H197 – Fokus- und Messaussagen noch auf den tatsächlichen Umfang eingrenzen**
`gui/init.ts:1924–1928`, `CHANGELOG.md:18`, `STATUS.md:90`, `PLAN.md:374`, `docs/OPENCODE-API.md:142`

- Für **neue** Agenten, Teams und Routinen ist `openedCard()` weiterhin `undefined` (`editingId`/`editingTeamId`/`routineDraft.id` sind `null`), und die auslösenden Knöpfe (Neuer Agent/Team, Vorlage, Routine hinzufügen) haben keinen Key. „Zurück“/„Abbrechen“ haben dort kein `focusReturn`; die Aussage „the keyboard continues where the editor was opened“ gilt also nur für **bestehende** Einträge. Bitte auf „beim Bearbeiten bestehender Einträge“ eingrenzen oder den neuen Editoren ebenfalls einen Key/Rückgabepunkt geben.
- `docs/OPENCODE-API.md:142` nennt jetzt den Team-Editor als mit Tab gemessen; im vorherigen Messstand waren Teams ausdrücklich nicht gemessen. Bitte den Messstand bestätigen oder den Team-Editor und die neuen Editoren in die Liste „Nicht gemessen“ aufnehmen.
- Der verschwundene-Karten-Fall (Host ignoriert ein fehlendes Ziel, kein eigener Fallback) ist nur im Review-Austausch beschrieben, nicht in `docs/OPENCODE-API.md`; ein kurzer Satz dort würde die Grenze festhalten.

Keine Dateien geändert.

**Merge-Freigabe für `98ff011`: Ja, unter Beachtung von H197 als Doku-Folgepunkt.**
