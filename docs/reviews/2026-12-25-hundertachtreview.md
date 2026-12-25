# Review 108 – Routinen bei Dateiänderungen

**Stand:** `feat/triggers` · `36091b4` auf `f16babb` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **942/942 Tests in 48 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

**Hinweis zur Prüfung:** `git diff f16babb HEAD` wurde vom Rechte-Preset verweigert; eine geplante Node-Laufzeitmessung ebenfalls. Ich habe `src/file-watch.ts` und `src/routines.ts` vollständig sowie die betroffenen Stellen in `src/index.ts`, `gui/` und den Tests direkt gelesen.

### Merge-Blocker

🔴 **K198 – Regex der Dateimuster kann den Plugin-Prozess blockieren**
`src/file-watch.ts:17, 34–42, 47, 54–57, 180`

Die Begrenzung zählt nur `*`- und `?`-Läufe, nicht `{…}`-Alternativen. Ein Muster aus 30 Wiederholungen von `{a,b}` plus `x` hat 161 Zeichen und null Wildcards, wird also akzeptiert. Es wird zu `^(?:a|b)…x(?:/|$)` und backtrockt bei einer passend langen Nicht-Treffer-Datei exponentiell (bis zu 2³⁰ Pfade). Jeder Watcher-Event ruft `matches()` vor allen anderen Prüfungen auf; ein einziger Dateiname kann damit den Event-Loop und alle RPC-/Routinen-Aufrufe blockieren. Der Fix sollte die Zahl der Alternativgruppen und -zweige begrenzen oder durch einen linearen Glob-Matcher ersetzen; Regressionstest mit einer solchen Nicht-Treffer-Datei ergänzen.

🔴 **K199 – Eigene Dateiänderungen können die Routine während des Runstarts erneut auslösen**
`src/index.ts:7272–7284, 7316–7320`, `src/run-history.ts:324–338, 395, 643–681`, `src/file-watch.ts:152–176, 179–194`

Nach `routines.start()` sendet der Server die synthetische Nachricht und kehrt zurück. Beim `session.execution.started` fügt `runHistory.handle()` die Session sofort nur zu `active` hinzu; der Lauf mit `outcome: "running"` entsteht erst in `add()`, nachdem `onStarted()` über `findTrigger()` → `startedByRoutine()` auf `ctx.session.context()` gewartet hat. `idleSince()` liest aber ausschließlich `runHistory.list().runs` und ignoriert `active` und laufende Startvorgänge. Schreibt der Bot in diesem Fenster eine Datei (bei langsamer Kontextabfrage oder verzögertem Event-Stream, beim ersten Lauf mit `idle = 0` ohnehin), hält `noticed()` die Änderung für neu, legt sie in `pending` ab und startet nach dem Laufende einen weiteren Lauf aus der eigenen Änderung. Das kann sich bei jedem eigenen Lauf wiederholen, bis das Stundenlimit greift.

**Fix:** Einen Lauf bereits vor dem asynchronen Lesen des Chatkontexts als laufend/startend registrieren und `idleSince()` auch diese startenden Läufe berücksichtigen (oder den synthetischen Start selbst als aktiv merken, bis der Host den Lauf bestätigt). Regressionstest mit verzögerter `session.context()`-Antwort und einer Dateiänderung zwischen Start und Antwort.

🟠 **W252 – Home-Schutz und Datenordner-Ausnahme lassen sich über Symlinks umgehen**
`src/file-watch.ts:122–125, 181–182, 214–222`

Der Home-Vergleich nutzt nur `path.resolve(directory)` gegen `os.homedir()`, ohne `fs.realpath`. Ein Arbeitsordner, der ein Symlink auf `~` ist (oder auf einem case-insensitiven Dateisystem mit abweichender Schreibweise wie `~` in anderer Schreibweise), besteht die Prüfung; `fs.watch(..., { recursive: true })` folgt dem Symlink und beobachtet den gesamten Benutzerordner. Die `ignored`-Prüfung vergleicht ebenfalls nur lexikalisch: Ein Datenordner unter dem Symlinkpfad ergibt kein `..`-Präfix und wird nicht als Plugin-Daten erkannt, sodass Änderungen an `runs.json`/`routines.json` die Routine selbst auslösen können. Zusätzlich lässt die `startsWith("..")`-Prüfung Dateien wie `..foo` innerhalb eines ausgeschlossenen Ordners durch.

**Fix:** `realpath` für Arbeitsordner, Home und `ignored` verwenden, relative Pfade mit `relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative))` prüfen und einen Symlink-Testfall ergänzen.

🟠 **W253 – Das Stundenlimit zählt auch fehlgeschlagene Startversuche**
`src/file-watch.ts:157–166, 171–172`, `src/index.ts:7330–7331`

`starts.set(id, [...recent, now])` erfolgt vor `await options.fire(...)`. Scheitert `fire` etwa am Tageslimit (`limits.allow`) oder an einem nicht vorbereiteten Chat, wird der Versuch trotzdem als Start gezählt. Zwölf Dateiänderungen bei erreichtem Tageslimit führen danach zur Meldung „12 Läufe wurden innerhalb einer Stunde gestartet“ und blockieren weitere Versuche bis zum Ablauf des Stundenfensters, obwohl kein einziger Lauf gestartet wurde. **Fix:** Den Zeitstempel erst nach erfolgreichem `fire` eintragen oder Versuche und tatsächliche Starts getrennt zählen; Test mit fehlschlagendem `fire` ergänzen.

🟠 **W254 – Aus- und Einschalten setzt das Stundenlimit zurück**
`src/file-watch.ts:118, 236–239`, `src/routines.ts:488`

`watched()` ruft nach jedem Abgleich `files.keep()` mit der Menge der aktuell eingeschalteten Datei-Routinen auf. Schaltet der Nutzer eine Routine aus, fehlt ihre ID in dieser Menge; `keep()` löscht `starts[id]`. Beim erneuten Einschalten beginnt das Stundenlimit bei null, sodass die Routine sofort wieder bis zu zwölfmal starten kann. **Fix:** `starts` nur für gelöschte Routinen bereinigen, nicht für vorübergehend ausgeschaltete; Test mit Aus-/Einschalten nach erreichtem Limit.

### Folgepunkte

- **H170 – Fehlende Tests:** `tests/file-watch.test.ts` deckt weder die ReDoS-Konstruktion noch Symlink-Home/`ignored`, Aus-/Einschalten des Limits oder fehlgeschlagene `fire`-Versuche ab. `tests/routines-server.test.ts:576–608` prüft nur den einfachen Ablauf und das Tageslimit über manuellen Start; Tests für Wechsel Zeitplan ↔ Dateien, Abschalten/Löschen mit laufendem Beobachter, `target()`-Fehler mit Status `error`, Team-Routinen samt Budget und Integrationsschutz gegen eigene Änderungen fehlen.
- **H171 – Gelöschte Dateien nach Laufende:** `src/file-watch.ts:186–191` verwendet bei gelöschten Dateien die Meldezeit statt der Änderungszeit. Geht die Meldung einer Löschung während eines eigenen Laufs mehr als 1,5 s nach Laufende ein, wird sie als neue Änderung gewertet und kann einen weiteren Lauf auslösen. Löschzeitpunkte innerhalb des Laufs zuverlässig zuordnen oder die Nachlaufzeit entsprechend robust gestalten.
- **H172 – Fehlgeschriebenes `lastStart`:** `src/routines.ts:630` verschluckt Schreibfehler von `change(id, { lastStart })`; die Routine bleibt dann ohne letzten Laufzeitpunkt. Entweder sichtbar als Fehler melden oder in den nächsten Abgleich aufnehmen.

Die Grenzen für Musterlänge, Pfadsegmente (`..`, absolut, Laufwerkspfade, Backslashes), Ignorierlisten und `MAX_PATTERNS` sind ansonsten nachvollziehbar umgesetzt; `start()` serialisiert über `withLock` und die Routine-Warteschlange korrekt, und `fileMatcher` escaped Regex-Sonderzeichen.

Keine Dateien geändert.

**Merge-Freigabe für `36091b4`: Nein. K198 und K199 sowie die Limit- und Pfadfindings sollten vor dem Merge geschlossen werden.**
