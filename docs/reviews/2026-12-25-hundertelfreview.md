# Review 111 – Zeitpläne und fehlgeschlagene Läufe

**Stand:** `feat/routine-errors` · `d6d7561` auf `cc8cc3b` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **994/994 Tests in 49 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K201 – Eindeutig ungültige Cron-Felder rutschen weiter durch und kosten die alte Automation**
`src/schedule.ts:38–46`, `src/routines.ts:446, 456–474, 611–619`

Die Zahlenprüfung zerlegt Felder mit `split("-")` und prüft nur die übrig gebliebenen positiven Zahlen; Schritte nach `/` werden nicht auf `0` geprüft. Dadurch liefert `scheduleProblem()` `null` für `-1 9 * * *` (aus `-1` wird `"1"`), `*/0 * * * *`, `0 9 5-1 * *` oder `0 9 1,,15 * *`. Beim Bearbeiten einer aktiven Routine besteht `check()` dann, `save()` speichert den neuen Trigger, `bringInLine()` entfernt in `vacate()` zuerst die laufende alte Automation und erst danach lehnt der Host `create` mit ungültigem Wert ab. Die Routine bleibt als `error` zurück, ihre bisher funktionierende Automation ist verloren. **Fix:** Feldgrammatik vor dem Host prüfen: negative Werte, Schritt `<= 0`, umgekehrte Bereiche und leere Listenelemente ablehnen; nur wirklich unbekannte Namen/Makros an den Host geben. Regressionstest mit bestehender aktiver Routine und diesen Triggern ergänzen, der die alte Automation erhält.

🔴 **K202 – Zusammengesetzte Intervalle unter einer Minute werden ungeprüft an den Host gegeben**
`src/schedule.ts:29–36`

Der Regex akzeptiert nur genau eine Zahl und eine Einheit. Bei jeder anderen Zeichenkette mit Ziffern ist `name` `undefined`, `unit` `undefined`; die Bedingung `(name && !unit) || !/\d/.test(text)` ist dann `false`, daher gibt `scheduleProblem()` `null` zurück. Das betrifft nicht nur das getestete `1 hour 30 minutes`, sondern auch `0 hours 0 minutes`, `0 minutes 30 seconds`, `1-2 hours` oder `1 hour foo`. Die letzten sind nach der Host-Dokumentation (`docs/OPENCODE-API.md:66`) ungültig bzw. kürzer als eine Minute. Beim Speichern einer aktiven Routine läuft derselbe Ablauf wie bei K201: alte Automation wird in `routines.ts:446/457` entfernt, Host lehnt die neue ab. **Fix:** Zusammengesetzte Intervalle zerlegen und jede Komponente samt Mindestdauer prüfen oder jede nicht erkannte Zeichenkette mit Ziffern ablehnen, statt sie als „unverstanden“ durchzulassen; Tests für `0 hours 0 minutes`, `0 minutes 30 seconds`, `1-2 hours` und gültige Mehrfachintervalle ergänzen.

🔴 **K203 – `lastOutcome` ordnet Läufe nur nach Zeitabstand zu und kann Routinen desselben Owners verwechseln**
`src/index.ts:7523–7533`, `src/types.ts:217–231`

`RunInfo` enthält keine Routine-ID. `routineEntries()` holt alle Läufe des Owners einmal und wählt für jede Routine den nächstgelegenen Lauf mit `trigger === "routine"` innerhalb von `SAME_START = 5 s`, unabhängig davon, welche Routine ihn ausgelöst hat. Beispiel: Ein Bot hat zwei Cron-Routinen oder eine Datei- und eine Cron-Routine. Routine A scheitert bei T, Routine B startet kurz darauf und läuft erfolgreich; `lastRunAt` der Datei-Routine liegt vor dem Senden bei T-1 s. Für Routine B ist der Abstand zum fehlgeschlagenen Lauf von A kleiner als zum eigenen Lauf; `outcomeOf()` liefert dann `failed` für B, obwohl B erfolgreich war. Umgekehrt kann ein Fehler von A durch den näheren Lauf von B verdeckt werden. **Fix:** Läufe einer Routine eindeutig zuordnen: Routine-ID beim Plugin-Start (`routines.start`/`send`) in der Historie speichern und für Host-Automationen aus der Automationskennung bzw. Nachrichtenmetadaten übernehmen; solange keine eindeutige Zuordnung möglich ist, bei mehreren Routinen keine Zeit-Heuristik anwenden. Tests mit zwei Routinen desselben Owners und einem fehlgeschlagenen sowie einem erfolgreichen Lauf ergänzen.

### Folgepunkte

🟠 **W256 – `lastStart` vor dem Senden kann bei verzögertem Start außerhalb der 5-s-Zuordnung liegen**
`src/routines.ts:633–636`, `src/index.ts:7334–7346`, `src/index.ts:7527–7533`

`start()` setzt `lastStart` vor `options.send()`. `send()` wartet zuerst auf `limits.allow()` und sendet anschließend `synthetic` mit `delivery: "queue"`. Wartet der Chat oder die Limits-Warteschlange länger als 5 Sekunden, beginnt der tatsächliche Host-Lauf später als `lastStart`; `outcomeOf()` findet ihn wegen `SAME_START` nicht und zeigt einen Fehler oder Abbruch aus der Historie nicht an. Besonders relevant beim manuellen „Start now“ während eines laufenden Chats. **Fix:** Den tatsächlichen Laufstart (oder die Routine-ID) in der Historie verwenden oder den Startzeitpunkt beim Eintreffen des Startereignisses nachtragen; Test mit verzögertem `synthetic` bzw. belegtem Chat.

🟠 **H175 – Fehlende Tests:** `tests/schedule.test.ts` prüft keine negativen Cron-Werte, `*/0`, umgekehrte Bereiche oder zusammengesetzte ungültige Intervalle; `tests/routines.test.ts:1176–1186` prüft nur `0 99 * * *`. Es fehlen außerdem Tests für `lastOutcome` bei mehreren Routinen desselben Owners, bei Datei-Routinen und Team-Routinen, für Import/Duplikat/Vorlagen und für die erneute Einrichtung einer gespeicherten Routine mit fehlerhaftem Zeitplan.

**Bekannt offen:** H171 und H172 bleiben wie in `STATUS.md` dokumentiert zurückgestellt.

**Geprüft:** Import, Duplikat und Vorlagen setzen Routinen zunächst auf `enabled: false`, sodass `scheduleProblem()` dort bewusst nicht greift; das erneute Einschalten läuft über `check()`. `outcomeNote()` behandelt `failed` und `interrupted` korrekt. Die bestehende Prüfung für einfache Cron-Werte und gültige geprüfte Formate funktioniert; die Lücken liegen in den oben genannten, weiterhin akzeptierten Eingaben und der Zuordnung über den Owner statt über die Routine.

Keine Dateien geändert.

**Merge-Freigabe für `d6d7561`: Nein. K201, K202 und K203 vor dem Merge schließen.**
