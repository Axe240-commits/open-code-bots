# Review 131 – Barrierefreiheit und Fokus

**Stand:** `feat/accessibility` · `f07c620` auf `dce6502` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden: **1127 Tests bestanden, 1 übersprungen**, 56 Dateien grün. Host-Smoke laut Hauptagent grün.

### Merge-Blocker

🔴 **K216 – Zwei Textfelder haben für Screenreader keinen bzw. den falschen Namen**
`gui/init.ts:2820`, `gui/init.ts:3108–3121`, `tests/gui-plugin.test.ts:1172`

Nach der gemessenen Host-Regel (`docs/OPENCODE-API.md:137`) wird `label` bei `ui.field` nicht zum Namen: Das Feld heißt wie sein Platzhalter, ohne Platzhalter hat es keinen Namen. Deshalb müssen Felder in einer Gruppe mit Namen stehen.

- Das **Memory**-Feld (`gui/init.ts:2820`) hat weder Platzhalter noch `role: "group"`. Ein Screenreader-Nutzer hört im Agenten-Editor nur ein namenloses Textfeld.
- Das **Team-Board**-Feld (`gui/init.ts:3108–3121`) steht ebenfalls in keiner Gruppe; sein Name kommt aus dem dynamischen Platzhalter („Loading team board …“, „Loading failed – please reload.“, „The team board is still empty …“) statt aus **Team board**.
- Der Test blendet genau diese Felder aus: `!node.args[0].mono` und zusätzlich `label !== "Memory"` (`tests/gui-plugin.test.ts:1172`). Dadurch bleibt er grün, obwohl beide Felder die Kernanforderung „Namen für alle Bedienelemente“ verletzen.

**Fix:** Beide Felder in `ui.col({ role: "group", label: ... })` bzw. `labeled(...)` einbetten, den `mono`-/`Memory`-Ausschluss aus dem Test entfernen und die Gruppenprüfung für alle Felder erzwingen.

### Folgepunkte

🟠 **W289 – `focusReturn` ist nicht vollständig und kann auf verschwundene Karten zeigen**
`gui/init.ts:1924–1928`, `gui/init.ts:2831–2841`, `gui/init.ts:2963–3002`, `gui/init.ts:3150–3159`

`openedCard()` liefert `edit-${id}` nur anhand der ID, ohne zu prüfen, ob der Agent/das Team noch in `state.agents`/`state.teams` steht. Wird der Eintrag während eines offenen Editors oder der Routinenansicht anderswo gelöscht oder durch einen Refresh entfernt, zeigen **Zurück**, **Abbrechen** und **Speichern** auf einen nicht mehr vorhandenen Key; der Host ignoriert das Ziel und der Fokus geht verloren. Beim **neuen Agenten** ist `openedCard()` korrekt `undefined`. Der **Löschen**-Knopf im Agenten-/Team-Editor hat weder `key` noch `focusReturn`; der **Routinen-Editor** hat auf Zurück/Abbrechen/Speichern/Entfernen gar kein `focusReturn`, und `openedCard()` liefert für `mode: "routine"` `undefined`. **Fix:** Existenz vor Rückgabe prüfen und bei fehlender Karte einen definierten Fallback setzen; für Routinen-Editor und Löschen die Rückgabe ergänzen oder die Doku auf den tatsächlich abgedeckten Bereich begrenzen.

**H195 – Doku- und Testaussagen zu stark**
`PLAN.md:374`, `STATUS.md:90`, `CHANGELOG.md:18`, `docs/OPENCODE-API.md:137`

- `PLAN.md:374` beruft sich auf Messungen in `docs/OPENCODE-API.md`; dort stehen im letzten Abschnitt aber nur die Host-Eigenschaften, nicht Tab-Reihenfolge, Fokus-Ergebnis oder die offenen Messpunkte. „Alle Bedienelemente haben Namen“ ist wegen K216 falsch; Teams, Routinenansicht und Speichern wurden laut Auftrag nicht gemessen.
- `STATUS.md:90` sagt, der Test melde Bedienelemente ohne Namen. Er prüft bei Feldern aber nur `props.label` (das der Host bei `ui.field` ignoriert) und überspringt `mono`-Felder; die eigentliche Namensprüfung für Memory und Team-Board fehlt.
- `CHANGELOG.md:18` („after leaving an editor the keyboard continues at the card it was opened from“) gilt nicht für den Routinen-Editor, das Löschen und neue Agenten.
- `docs/OPENCODE-API.md:137` behauptet „jedes Feld in einer Gruppe“, was mit K216 nicht stimmt; die konkreten Messergebnisse und „nicht gemessen“-Punkte sollten dort ergänzt werden.

**H196 – Mögliche Key-Kollision bei MCP-Server namens „choice“**
`gui/init.ts:2642`, `gui/init.ts:2727`

Der Schalter hat `key: "mcp-choice"`, die Server-Checkboxen haben `key: \`mcp-${name}\``. Ein MCP-Server mit Namen `choice` erzeugt unter denselben Geschwistern denselben Key; ein eindeutiges Präfix wie `mcp-toggle-choice` verhindert das. Sonst keine doppelten Keys unter Geschwistern gefunden; Farb- und Avatar-Namen sind eindeutig, „, chosen“ ist für Farbe und Avatar/Emoji korrekt gesetzt. Die wiederholten Knopfnamen „Details“, „New chat“ und „More“ je Karte liegen in benannten Kartengruppen, sind aber für eine Button-Liste im Screenreader nicht eindeutig — optional um den Agenten-/Teamnamen ergänzen.

W288 und H194 sind bestätigt behoben: `routinesError()` blendet den Hinzufügen-Knopf auch im Neuer-Agent-Editor aus (`gui/init.ts:2932`), und `openRoutine()` setzt für vorbereitete Routinen `base` (`gui/init.ts:760`), sodass der Entfernen-Knopf erscheint; der Test `tests/gui-plugin.test.ts:2311–2323` deckt das ab. Die Fehlerhilfe nennt jetzt Link, „nicht löschen oder leeren“ und den Update-Hinweis bei neuerer Version.

Keine Dateien geändert.

**Merge-Freigabe für `f07c620`: Nein, wegen K216.** Nach Einbettung der beiden Felder, Entfernen der Testausschlüsse und Korrektur der Doku-Aussagen erneut prüfen.
