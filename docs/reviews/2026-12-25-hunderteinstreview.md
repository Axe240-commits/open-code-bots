# Review 101 – Nachreview der Team-Routinen

**Stand:** `feat/team-routines` · `2eb41f1` auf `19b9043` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **881/881 Tests in 47 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K196 – Gelöschte Automationen werden unbeabsichtigt wieder eingerichtet**
`src/routines.ts:344–351, 397–406`

`suspend()` setzt auch bei einer bereits vom Nutzer gelöschten Automation `pending: true` und leert `known`. Nach erfolgreicher Chatvorbereitung legt der Abgleich sie automatisch wieder an. Dasselbe gilt für eine inzwischen fremde Automation. Das verletzt die zugesicherte Löschsemantik aus `README.de.md:105`.

**Fix:** Vor dem Setzen von `pending` fehlende und fremde Automationen unterscheiden. Regressionstest mit externer Löschung, Vorbereitungsfehler und anschließender Wiederherstellung ergänzen.

🔴 **K195 – Chat-Prüfungsfehler umgehen die Suspendierung**
`src/index.ts:7348–7356, 7370–7372`

Die Prüfung `isUsable()` liegt außerhalb des `try`-Blocks. Scheitert nach einer Modelländerung bereits `session.get()` oder läuft in den Timeout, entsteht kein `UnpreparedError`. Die bisherige Automation kann weiterhin mit alten Einstellungen laufen. Der Test `tests/routines-server.test.ts:416–431` prüft nur den Fehlerstatus.

**Fix:** Auch diesen Fehlerpfad absichern, dabei Eigentums- und Reparatursperren erhalten. Im Timeout-Test den Hostzustand prüfen.

🟠 **W248 – Unbrauchbare Kontextantwort ermöglicht weiterhin eine zusätzliche Delegation**
`src/index.ts:8560–8563, 8601–8608, 10912–10923`

Eine erfolgreiche, aber unbrauchbare Kontextantwort wie `{}` wird als leere Nachrichtenliste behandelt. Die erste Teilaufgabe zählt dadurch zum bisherigen Budget; die nächste gültige Antwort setzt es zurück. Neun Delegationen bleiben möglich.

**Fix:** Ungültige Antwortformate ausdrücklich ablehnen und im Regressionstest berücksichtigen.

### Folgepunkte

- **H168:** `src/index.ts:13105–13112` – Die Serialisierung von `confirmRoutine` ist umgesetzt. Ein Parallelitätstest mit gleichzeitigem Lead-Wechsel fehlt.

**Erledigt:** W250, H167 sowie die Behandlung geworfener Kontextfehler und verspäteter älterer Aufträge.

Keine Dateien geändert.

**Merge-Freigabe für `2eb41f1`: Nein. K195, K196 und W248 vor dem Merge schließen.**
