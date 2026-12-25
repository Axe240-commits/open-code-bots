# Review 136 – Geführter Einstieg

**Stand:** `feat/onboarding` · `26fb7ce` auf `da7df9d` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden: **1135 Tests bestanden, 1 übersprungen**, 56 Dateien grün.

### Merge-Blocker

Keine.

Die drei Wege sind im Code schlüssig umgesetzt: `openWithoutChat()` legt ohne Agenten und ohne Chat nach Bestätigung die Vorlage `research` an, öffnet per `ensureSession`/`openBeside` Chat und Panel und verhindert im selben Fenster ein doppeltes Anlegen über `withBusy` sowie den erneuten Listencheck. Bei vorhandenen Agenten oder Teams erscheint die Auswahl; ohne Chat öffnet der Befehl ebenso `openWithoutChat()`. Der Fehlerfall „Chat öffnen scheitert“ ist durch den vorgelagerten `refresh(false)` abgesichert und getestet (`tests/gui-plugin.test.ts:1219–1244`). Die drei Schritte im leeren Panel, `firstChatNote`, `noModel` und die englischen/deutschen Texte sind konsistent. K217, W293 und H200 sind im aktuellen `docs/TESTPLAN.md` berichtigt nachlesbar (Schritt 4 getrennt für Intervall- und Dateiauslöser-Routinen, Schritt 6 mit Blitz/Klarstellung, Schritt 11 auf sichtbare Oberfläche/Meldungen und bekannte Ausnahmen begrenzt).

### Folgepunkte

🟠 **W294 – Doppeltes Anlegen ist nur gegen denselben Client abgesichert, nicht gegen zwei Fenster, verlorene Antworten oder Doppelklick auf Speichern**
`gui/init.ts:1291–1305`, `gui/init.ts:1033–1046`, `src/index.ts:7585–7608`, `src/index.ts:9808–9821`

`openWithoutChat()` prüft nach dem Bestätigungsdialog nur den lokalen, möglicherweise bis zu 30 Sekunden veralteten Stand `state.agents.length` und sendet dann ein gewöhnliches `save` ohne Idempotenzschutz. Zwei Fenster/Clients mit leerer oder veralteter Liste (z. B. Desktop-App und Web/Handy) können beide „Create and open chat“ bestätigen; der Server legt beide „Recherche-Bote“-Agenten an, weil `saveAgent()` keine Sperre gegen gleiche Vorlage/Namen hat. Ebenso führt eine nach dem Speichern verlorene RPC-Antwort beim erneuten Klick zu einem zweiten Agenten. Zusätzlich fehlt in `saveDraft()` ein `if (state.saving) return;` (anders als in `saveLimits()`/`saveRoutineDraft()`): Ein Doppelklick auf **Save** beim neuen Agenten kann zwei `save`-Aufrufe auslösen, bevor die Deaktivierung greift. Im normalen Einzelfenster ist der Weg durch `withBusy` und den Test abgesichert, daher kein Blocker, aber ein realer Duplikatpfad. **Fix:** `saving`-Guard in `saveDraft()` ergänzen und das Onboarding serverseitig idempotent machen bzw. vor/nach dem Speichern frisch laden und bei Fehlern prüfen, ob der Agent bereits angelegt wurde; Test mit zwei parallelen Aufrufen/verlorener Antwort ergänzen.

🟠 **W295 – „Kann keine Dateien ändern“ ist für die Research-Vorlage zu absolut**
`docs/GUIDE.md:9`, `docs/GUIDE.de.md:9`, `gui/init.ts:1295`, `gui/init.ts:2104`, `locales/en.json:3,490`, `locales/de.json:3,490`

Die Research-Vorlage hat zwar `preset: "readonly"` (`src/templates.ts:75`) und darf Dateien im Arbeitsordner weder bearbeiten noch schreiben (`src/permissions.ts:313–323`), aber `readonly` erlaubt ausdrücklich `agent_sidebar_memory` (`src/permissions.ts:59–67`), und die Agenten-Anweisungen fordern zum Speichern ins eigene Memory auf (`src/index.ts:470`). Der Agent kann also `memory/<agent-id>.md` verändern. **Fix:** Formulierung präzisieren, z. B. „cannot change files in your working folder“ bzw. „kann keine Dateien im Arbeitsordner ändern; sein eigenes Memory kann es ergänzen“ – in beiden Sprachen, Guide und Onboarding-Texten.

**H202 – Guide-Schritt für bestehende Agenten ohne offenen Chat**
`docs/GUIDE.md:11–12`, `docs/GUIDE.de.md:11–12`, `gui/init.ts:1308–1318`

Schritt 1 beschreibt nur die Neuanlage, wenn kein Chat offen ist; das gilt aber nur bei leerer Agentenliste. Hat der Nutzer schon Agenten und keinen offenen Chat, öffnet **Agents** zuerst den Dialog „Wessen Chat möchtest du öffnen?“ und zeigt erst danach das Panel mit **New agent**. Schritt 2 nennt zwar den Fall „If you already have agents“, erklärt aber nicht, dass zuerst ein Chat gewählt werden muss. Kurz ergänzen.

**H203 – Fehler-, Reparatur- und Randfalltests sowie Auswahl bei Reparaturfällen**
`tests/gui-plugin.test.ts:1139–1260`, `gui/init.ts:1308–1318`, `gui/init.ts:2068`

Die fünf neuen Tests decken die normalen Wege, `ensureSession`-Fehler und die Sichtbarkeit von `firstChatNote` ab. Es fehlen Tests für: nicht geladene/blockierte Daten (`openWithoutChat` darf nur toasten, nicht anlegen), offene Reparaturfälle (insbesondere `repairTxId`/unvollständige Agenten), Speicherfehler mit anschließendem Retry sowie den Bestätigungsdialog ohne Modell. Außerdem listet der Auswahldialog alle Agenten/Teams aus dem lokalen Stand auf, auch Einträge mit offenem Journal; `ensureSession` lehnt solche Agenten ab (`src/index.ts:13165`), sodass der Nutzer nur einen Toast erhält und bei einem einzigen betroffenen Agenten ohne Chat das Panel samt Reparaturhinweis nicht erreichen kann. Reparaturfälle im Dialog kennzeichnen/ausfiltern oder einen Panel-Zugang ohne Chat ermöglichen.

`noModel()` (`gui/init.ts:2068`) warnt auch dann „Kein Modell gefunden“, wenn `metaView()` `ctx.model.list()` nur wegen eines Fehlers leer zurückgibt (`src/index.ts:8242–8260`); das ist ein Randfall-Hinweis, kein Blocker.

Keine Dateien geändert.

**Merge-Freigabe für `26fb7ce`: Ja, unter Beachtung von W294, W295 und H202/H203 als Folgepunkten.**
