# Review 99 – Routinen für Teams

**Stand:** `feat/team-routines` · `7168c43` auf `82be92e` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **870/870 Tests in 47 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K194 – Offene Reparaturfälle schützen Team-Routinen unzureichend**
`src/index.ts:7336–7341, 13062–13074`

`saveRoutine` prüft die Reparatursperre. `confirmRoutine`, `removeRoutine` und der automatische Abgleich umgehen sie. Bei einem ungeklärten Lead-Wechsel kann dadurch eine Routine im betroffenen Team-Chat bestätigt oder verändert werden.

**Fix:** Reparatursperren durchgängig berücksichtigen und mit offenem Lead-Journal testen.

🔴 **K195 – Team-Routine kann mit veralteten Anweisungen oder falschem Modell laufen**
`src/index.ts:7341, 8404–8411, 8541–8569, 13819`

Eine Automation wird bereits vor der abschließenden Teamvorbereitung eingerichtet. Fehler beim Aktualisieren der Anweisungen, des Modells oder des Leads werden verschluckt. Die Routine bleibt als aktiv ausgewiesen. Beim Neustart fehlt die Vorbereitung bestehender Team-Chats ebenfalls.

**Fix:** Erforderliche Vorbereitung vor der Aktivierung bestätigen, Fehler sichtbar machen und automatisch erneut versuchen.

🟠 **W245 – Unbegrenzte Chat-Abfrage erneut eingeführt**
`src/index.ts:8233, 8557–8569, 13819`

`prepareRoutineTeams()` prüft nach jedem betroffenen Speichervorgang sämtliche Teams mit eingeschalteten Routinen unter der gemeinsamen Sperre. Eine hängende `session.get()` blockiert damit auch das Speichern anderer Bots dauerhaft.

**Fix:** Chat-Prüfung zeitlich begrenzen, Schließzustand berücksichtigen und nur betroffene Teams vorbereiten.

🟠 **W248 – Verspätetes Startereignis kann das Delegationslimit überschreiten**
`src/index.ts:7671–7674, 10872–10906`

Beginnt die erste Delegation vor Verarbeitung des Startereignisses, wird sie dem vorherigen Zähler zugerechnet. Die nächste Delegation erkennt den Routinenstart und setzt den Zähler zurück. Dadurch sind neun Teilaufgaben in einem Lauf möglich.

**Fix:** Den Laufbeginn vor der ersten Zählung zuverlässig bestimmen. Regressionstest mit verspätetem Startereignis ergänzen.

🟠 **W249 – Stoppen während der Routinenprüfung kann eine Delegation übersehen**
`src/index.ts:10876, 10913, 13730–13742`

Während `startedByRoutine()` auf den Chatkontext wartet, ist die Delegation noch nicht in `activeDelegations` registriert. `stopTeam` kann sie daher übersehen. Nach der Antwort kann sie ohne abgebrochenes Signal dennoch starten.

**Fix:** Vor der asynchronen Prüfung registrieren oder einen zwischenzeitlichen Stopp über eine Generation erkennen.

### Folgepunkte

- **H165:** `src/index.ts:8185,10883` – Lead-Anweisungen und Limitmeldung nennen den neuen Budget-Neustart durch Routinen noch nicht.
- **H166:** `tests/routines-server.test.ts:367–371` – Der Test verschluckt den Fehler von `saveTeam` und öffnet anschließend den Chat ausdrücklich. Damit belegt er die automatische Wiederherstellung nach dem Speichern nicht.

Die Besitzertrennung, gemeinsame GUI, Übernahme des Teamziels und verspätete Board-Antwort sind nachvollziehbar umgesetzt.

Keine Dateien geändert.

**Merge-Freigabe für `7168c43`: Nein. K194, K195, W245, W248 und W249 vor dem Merge schließen.**
