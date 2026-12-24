# Review 88 – Mehrere Routinen je Agent

**Stand:** `.worktrees/routinen` · `feat/routines` · `b1d2147` und `1eb3c91` auf `d8bf789`. Arbeitsbaum sauber.

**Tests:** `npm run check` eigenständig bestanden, **803/803 Tests in 47 Dateien**. `npm run test:host` wurde mir verweigert; kein Ausweichversuch. Laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K181 – Fremde Automationen können gelöscht werden**
`src/routines.ts:142–146, 180–184, 199–209, 253–256`

Bei übernommenen Automationen genügt die gespeicherte ID. Eine inzwischen fremde Automation mit anderer Zielsession wird als falsch konfiguriert gelöscht. Beim Deaktivieren und Entfernen wird sogar eine widersprechende Markierung durch den ID-Rückgriff übergangen.

**Fix:** Vor jeder Löschung Eigentum, Ziel und Identität bestätigen. Widersprüche als Reparaturfall behandeln. Die bisherigen Schutzfälle K63 und K82 gegen den neuen Weg testen.

🔴 **K182 – Doppelte Automation nach fehlgeschlagener Löschung**
`src/routines.ts:206–210, 249–268`

Beim Ersetzen einer übernommenen Automation wird deren ID vor der Löschung ausgelagert. Scheitert die Löschung auch beim nächsten Abgleich, überspringt `reconcile()` den Fehler und erstellt trotzdem die neue Automation. Beide können anschließend laufen.

**Fix:** Ausstehende Löschungen der jeweiligen Routine zuordnen und deren Neuanlage bis zur bestätigten Löschung sperren. Den Test bei `tests/routines.test.ts:236–249` um einen zweiten erfolglosen Abgleich erweitern.

🔴 **K183 – Fehlende Agentendatei löscht sämtliche Routinen**
`src/index.ts:6093–6095, 6124, 7355–7373`

Eine fehlende `agents.json` ergibt eine leere Agentenliste. `dropOrphanRoutines()` interpretiert anschließend sämtliche Agentenroutinen als verwaist und entfernt sie einschließlich ihrer Automationen.

**Fix:** Nur bei bestätigter Datenbasis oder nachgewiesener Löschung aufräumen. Fehlende Datei und gültige leere Liste getrennt testen.

🔴 **K184 – Veralteter Editor überschreibt oder löscht die falsche Routine**
`src/index.ts:7405–7415` · `gui/init.ts:101–108`

Der Editor lädt Routine A. Ein zweites Fenster entfernt A. Beim späteren Speichern des ersten Fensters ist B inzwischen die erste Routine und wird mit den Daten von A überschrieben oder gelöscht. Die Sperre verhindert diesen logischen Konflikt nicht.

**Fix:** Routine-ID und Ausgangsstand beim Speichern prüfen; veraltete Änderungen zurückweisen.

🟠 **W243 – Verwaiste Automation nach Absturz und ausgeblendetem Ordner**
`src/routines.ts:179–187, 229–235, 251–257`

Nach erfolgreichem Erstellen, aber vor Speicherung der ID, ist nur die Markierung bekannt. Wird der Ordner anschließend ausgeblendet, liefert die globale Liste keinen Treffer. Beim Entfernen wird der Löschauftrag trotzdem verworfen. Die Automation kann später wieder laufen.

**Fix:** Zielordner dauerhaft mitführen und bei unvollständiger Sicht den Löschauftrag behalten.

🟠 **W244 – Agent und Routinen werden nur teilweise gespeichert**
`src/index.ts:7397–7418, 10361–10365`

`saveAgent()` persistiert den Agenten bereits vor dem Speichern der Routinen. Scheitert danach `routines.json`, meldet das RPC einen Fehler, obwohl der Agent bereits angelegt oder geändert wurde. Import und Duplizieren können ebenfalls unvollständig bleiben.

**Fix:** Zusammengehörige Änderungen wiederherstellbar speichern oder einen eindeutigen Teilerfolg mit Agenten-ID zurückgeben.

🟠 **W245 – Laufende Abgleiche überleben das Schließen**
`src/index.ts:7333–7344, 13687–13694`

Beim Schließen wird lediglich der Wiederholungstimer gelöscht. Bereits laufende Abgleiche werden weder abgewartet noch vor weiteren Host-Änderungen gestoppt. Ein neuer Kern kann gleichzeitig dieselben Automationen bearbeiten.

**Fix:** Schließzustand setzen, laufende Abgleiche kontrolliert beenden und verspätete Host-Mutationen verhindern.

### Folgepunkte

- **H156** – `src/routines.ts:148–152`: Eine reine Namensänderung erreicht die Host-Automation nicht.
- **H157** – `src/index.ts:7283–7293`: Lesen ist auf 20 MB begrenzt, Schreiben nicht. Dieselbe Grenze vor dem Speichern prüfen.
- **H158** – `src/index.ts:7295–7314, 13687`: Unbeantwortete Host-Aufrufe können die gemeinsame Sperre und bereits den Pluginstart dauerhaft blockieren. Zeitgrenzen mit sicherer Behandlung unklarer Mutationsergebnisse ergänzen.

Die reguläre Übernahme, der Absturz zwischen den beiden Dateien und das deaktivierte Importieren mehrerer Routinen sind nachvollziehbar getestet. Die 165 Tests des alten Weges belegen die entsprechenden Schutzmaßnahmen des neuen Weges nur eingeschränkt.

Keine Dateien geändert.

**Merge-Freigabe für `1eb3c91`: Nein. K181–K184 und W243–W245 vor dem Merge schließen.**
