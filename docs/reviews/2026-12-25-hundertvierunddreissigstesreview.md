# Review 134 – Einstiegshilfe und Installationsvereinfachung

**Stand:** `docs/guide` · `8d50015` auf `296b159` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden: **1130 Tests bestanden, 1 übersprungen**, 56 Dateien grün.

### Merge-Blocker

Keine.

Die Anleitung ist inhaltlich durch Code, Vorlagen und Oberfläche gedeckt: Die genannten Vorlagennamen stimmen in beiden Sprachen mit `templates.ts`/`templates.en.ts` überein; **Research Scout** hat `readonly` und keine Routine, **Watcher** bringt eine ausgeschaltete 24-Stunden-Routine mit, **Docs Keeper** (`balanced`) eine vorbereitete Routine, die sich im Editor auf **When files change** mit `src` umstellen lässt, und **Team Lead**, **Test Writer** sowie **Repo Reviewer** passen zum Team-Beispiel mit höchstens 8 Delegationen. Die beschriebenen Knöpfe und Feldnamen existieren in `locales/de.json` und `locales/en.json`; der neue Docs-Test prüft Namen und Links. Die Schritte für einen ersten Agenten, das Aktivieren und Speichern der vorbereiteten Routine im Editor eines neuen Agenten, Chat per Bildklick, Teamanlage, Limits, Memory, Skills, MCP-Frage und Import/Export sind gegen die GUI- und Serverpfade geprüft. W290 und H198 sind in `docs/PERFORMANCE.md` und `scripts/host-smoke.mjs` bestätigt: Der Host-Test legt jetzt 50 Agenten mit je zwei Chats an, misst alle drei Abfragen und grenzt die Aussagen zu `list`, `listRequests`, Speicher ohne Chats und eigenem Skill korrekt ab.

### Folgepunkte

🟠 **W291 – „Kein Eintrag unter `plugins` nötig“ ist nur für Server und Weboberfläche geprüft, nicht für die Desktop-App**
`README.md:13,25`, `README.de.md:19,21,32`, `docs/DEPLOYMENT.md:11,19,72`, `docs/TROUBLESHOOTING.md:13–15`, `docs/TROUBLESHOOTING.de.md:13–15`

Die vereinfachte Installation ist laut `STATUS.md:95` am isolierten Host mit Server und Weboberfläche geprüft; die Desktop-App wurde ausdrücklich nicht geprüft. README und Fehlerhilfe richten sich aber an **OpenCode Desktop** und streichen den Eintrag unter `plugins` als nicht nötig; die Fehlerhilfe prüft bei fehlendem **Agents**-Knopf jetzt nur noch Symlink und `npm ci`, ohne den früheren Konfigurationseintrag als Rückfallweg zu nennen. Zudem widerspricht `docs/DEPLOYMENT.md:19` („eingetragenem Plugin-Pfad“) der Aussage „kein Eintrag nötig“ in Zeile 11. **Fix:** Den Prüfstand ausdrücklich auf Server/Weboberfläche begrenzen („in der Desktop-App nicht geprüft“) und in der Fehlerhilfe einen Hinweis behalten: Wenn das Plugin in der Desktop-App nicht erscheint, notfalls den Pfad unter `plugins` in `opencode.jsonc` eintragen.

🟠 **W292 – Benachrichtigung und „Agenten arbeiten bei geschlossener App“ sind zu absolut formuliert**
`docs/GUIDE.md:30,57`, `docs/GUIDE.de.md:30,57`, vgl. `README.md:54,116–122`

- Die Watcher-Beispiele sagen: „You get a notification when a run is done.“ Laut README zeigt OpenCode Hinweise nur, wenn sein Fenster **nicht** im Vordergrund ist; wer den Blitz-Test direkt vor sich ausführt, bekommt keine Benachrichtigung. Besser: „Wenn OpenCode im Hintergrund ist, bekommst du eine Benachrichtigung …“ (beide Sprachen).
- Die FAQ-Antwort „Ja, solange der Hintergrunddienst läuft und der Rechner wach ist“ stimmt für Zeitplan-Routinen; Dateiauslöser wie **Docs Keeper** warten nach einem Neustart des Dienstes aber, bis etwas das Plugin weckt (dafür ist `scripts/always-on.mjs` gedacht). Der Link auf „Always on“ erklärt das zwar, die Antwort selbst sollte den Unterschied kurz nennen.

**H199 – Kleinere Präzisierungen**
`docs/GUIDE.md:38,51,67`, `docs/GUIDE.de.md:38,51,67`

- Beim Docs-Keeper-Beispiel ist **Allow once** im Control Center nur sichtbar, wenn die Anfrage vollständig angezeigt werden kann; sonst gibt es nur **Reject** und den Weg über den Chat (`README.md:98`). Ein kurzes „sofern vollständig anzeigbar“ oder Verweis auf den Chat wäre genauer.
- Beim Limits-Beispiel: Ein bereits erreichtes Tageslimit verhindert den Start von **Run now** ganz (Fehlermeldung), während ein laufender Lauf am Limit gestoppt und im Control Center mit Grund geführt wird. Die Aussage „At the limit the run is stopped“ deckt nur den laufenden Fall ab.
- Kleine DE/EN-Abweichung: Das Beispiel nennt englisch `example.com/prices`, deutsch `example.com/preise`; die Ziel-URL sollte in beiden Fassungen gleich sein.
- Der Knopf **Import and export** steht nur im Reiter **Agents** über der Liste; in der FAQ „above the list“ genügt ein Hinweis auf den Agents-Reiter, damit Nutzer ihn auf dem Teams-Reiter nicht suchen.

Keine Dateien geändert.

**Merge-Freigabe für `8d50015`: Ja, unter Beachtung von W291, W292 und H199 als Folgepunkten.**
