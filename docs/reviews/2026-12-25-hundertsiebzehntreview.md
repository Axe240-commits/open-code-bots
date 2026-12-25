# Review 117 – ctime-Toleranz der Datei-Auslöser

**Stand:** `feat/integrations` · `2668f8a` auf `0619474` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1036/1036 Tests in 50 Dateien**. Host-Smoke und GitHub laut Hauptagent dreimal grün.

### Merge-Blocker

Keine.

Die Änderung ist nachvollziehbar: `CLOCK_LAG = 10` erweitert `isOwn()` auf Änderungszeiten bis 10 ms vor `run.started` (`src/file-watch.ts:140–144, 182–184`). Damit werden eigene Dateien auch erkannt, wenn Linux die ctime im gröberen Takt leicht zurückstempelt. Der neue Test in `tests/file-watch.test.ts:167–178` bildet genau diesen Fall mit `ctimeMs: started - 4` ab; der `alt`-Test richtet den Auslöser nun nach dem Schreiben ein und hängt nicht mehr von der ctime-Granularität ab.

### Folgepunkte

🟠 **W261 – Die gleiche ctime-Verzögerung kann Änderungen direkt nach dem Einrichten des Beobachters verwerfen**
`src/file-watch.ts:251, 287`

`entry.since` wird beim Anlegen des Watchers auf `Date.now()` gesetzt. Die Prüfung `changed < entry.since` besitzt keine `CLOCK_LAG`-Toleranz. Schreibt ein anderer Prozess eine Datei kurz (bis 10 ms) nach dem Einrichten des Beobachters und stempelt Linux die ctime auf den vorherigen Takt zurück, liegt `changed` vor `entry.since`; `noticed()` verwirft das Ereignis als alten Stand. **Fix:** Die `since`-Prüfung um denselben Toleranzwert erweitern bzw. den tatsächlichen Beobachtungsbeginn getrennt von der Dateizeit prüfen und einen Test mit einer Änderung knapp nach `set()` ergänzen.

🟠 **W262 – Die Toleranz kann eine fremde Änderung knapp vor Laufbeginn verschlucken**
`src/file-watch.ts:182–184, 217, 252`

`isOwn()` akzeptiert jetzt jede Änderung ab `run.started - 10 ms`. Schreibt ein Editor oder ein anderer Prozess eine Datei bis 10 ms vor dem Beginn eines eigenen Laufs, gilt sie beim Aufräumen in `start()` (Zeile 217) als eigene Änderung und wird aus `pending` entfernt; ein legitimer Auslöser geht verloren. Das Fenster ist klein, aber ein Randfall der Korrektur. **Fix:** Den Randfall mit `started - 10` und `started - 11` testen und, falls der Host eine genauere Zuordnung erlaubt, eigene Änderungen zusätzlich über den Laufzeitraum bzw. eine Startmarke abgrenzen.

🟠 **H181 – Fehlende Grenzwerttests:** Der neue Test nutzt nur `started - 4`. Es fehlen Tests für `started - 10` (eigene Änderung akzeptiert), `started - 11` (fremde Änderung bleibt Auslöser) sowie für die `since`-Verzögerung aus W261.

Keine Dateien geändert.

**Merge-Freigabe für `2668f8a`: Ja, unter Beachtung von W261/W262 und H181 als Folgepunkten.**
