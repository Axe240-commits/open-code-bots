# Review 112 – Nachreview zu Review 111

**Stand:** `feat/routine-errors` · `379c85d` auf `d6d7561` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **1007/1007 Tests in 49 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K204 – Rollback greift nicht, wenn die alte Automation noch aktiv ist, der Plugin-Status aber `error` lautet**
`src/routines.ts:408–415, 517–520, 623–635`, `src/index.ts:7390–7457`

Der Rollback in `save()` hängt an `status === "active"` (Zeile 629), wobei `status` vor dem Speichern aus `states` gelesen wird (Zeile 623). Eine laufende Routine kann jedoch im Status `error` stehen, während ihre alte Automation am Host unverändert aktiv ist: Scheitert `target()` vorübergehend an einem generischen Fehler – etwa ein `session.get`-Fehler in `isUsable()` bei einem Bot (`index.ts:7454`) oder ein Fehler bei der Team-Chat-Prüfung (`index.ts:7416–7423`) –, wirft `bringInLine()` vor `vacate()` (Zeilen 408–415), und `reconcile()` setzt nur `states[id] = error` (Zeile 519). Die alte Automation bleibt am Host bestehen.

Speichert der Nutzer nun einen Schedule, der `scheduleProblem()` passiert, aber vom Host abgelehnt wird (z. B. `0 9 * FOO *`), wird `status = "error"` festgehalten. Der nächste Abgleich kann `target()` nun ausführen, entfernt die alte Automation in `vacate()` und die Anlage der neuen scheitert mit `RefusedError` (`refused` wird gesetzt). Da `status` nicht `"active"` ist, überspringt `save()` den Rollback und kehrt ohne Fehler zurück; die vorher funktionierende Automation ist verloren und die Routine bleibt mit dem abgelehnten Trigger als `error` zurück.

**Fix:** Nicht den gecachten UI-Status als Bedingung nehmen, sondern die tatsächlich vorhandene alte Automation erfassen (z. B. `known.enabled && known.known.some(entry => entry.id)` bzw. ein Rückgabewert aus `bringInLine()`, ob eine alte Automation entfernt wurde) und in diesem Fall immer die alte Fassung wiederherstellen und den Ablehnungsgrund werfen. Regressionstest: aktive Routine, einmaliger `target()`-Fehler → Status `error` bei weiterhin vorhandener Automation, danach Speichern mit host-abgelehntem Trigger; alte Automation muss erhalten/neu eingerichtet werden.

### Folgepunkte

🟠 **W257 – Beitritt zu einem bereits laufenden Lauf derselben Datei-Routine wird nicht als letzter Lauf erkannt**
`src/routines.ts:649–652`, `src/index.ts:7348, 7535–7538`

Startet der Nutzer eine aktive Datei-Routine per „Start now“, setzt `start()` `lastStart` vor dem Senden; `send()` verwendet `delivery: "queue"`. Läuft die Routine bereits seit mehr als einer Sekunde, tritt der neue Auftrag nach Host-Verhalten dem bestehenden Lauf bei, statt einen neuen zu beginnen. `outcomeOf()` findet weiterhin den alten Lauf mit passender `routineId`, prüft aber `run.started >= at - 1_000` und verwirft ihn wegen des älteren Startzeitpunkts. Für Datei-Routinen ist `lastOutcome` `null`, sodass ein späteres `failed`/`interrupted` des tatsächlich verarbeiteten Laufs nicht angezeigt wird. **Fix:** Bei einem aktiven Lauf desselben Owners und derselben Routine den Lauf akzeptieren, dessen Zeitraum `at` enthält, oder `lastStart` an den bestehenden Lauf binden; Test mit laufendem Datei-Routinenlauf und manuellem „Start now“ ergänzen.

🟠 **H176 – Fehlende Tests:** Die neuen Tests prüfen den Rollback nur bei `status === "active"` (`tests/routines.test.ts:1190–1210`), nicht den transienten `target()`-Fehler mit weiterhin aktiver Automation. Außerdem fehlt ein Test für die Umwandlung von `Automation.InvalidError` zu `RefusedError` über `src/index.ts` (die Unit-Tests werfen `RefusedError` direkt, der Server-Test nutzt einen generischen Fehler), für `metadata.routine` bei Datei-Routinen sowie für Team-Routinen und den Fall aus W257.

**Bekannt offen:** H171 und H172 bleiben wie in `STATUS.md` dokumentiert zurückgestellt.

**Geprüft:** Die Schedule-Prüfung deckt die beschriebenen ungültigen Cron- und Intervallformen jetzt ab; die K203-Zuordnung über `routineId` funktioniert für getrennte Läufe und die neuen Metadaten (`automation.id` bzw. `routine`). Die normale Wiederherstellung bei `status === "active"` ist im Test bestätigt.

Keine Dateien geändert.

**Merge-Freigabe für `379c85d`: Nein. K204 vor dem Merge schließen.**
