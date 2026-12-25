# Review 133 – Leistungsbudgets und Host-Schritt

**Stand:** `test/performance` · `47c115d` auf `a7d2c84` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden: **1128 Tests bestanden, 1 übersprungen**, 56 Dateien grün. Host-Smoke laut Hauptagent grün.

### Merge-Blocker

Keine.

Die Messwerte in `docs/PERFORMANCE.md` sind durch die gelieferten Reihen gedeckt: Start 556 ms bei 200 Agenten → 0,6 s; `list` 8/25 ms bei 50/200 Agenten; 149 KB/2,8 MB bei 10/200 Agenten aus 149/2839 KB; 127/123 Bilder in 3 s → rund 40 Bilder je Sekunde; Ruhe 0,03–0,10 s in 3 s → höchstens 0,1 s; Speicher 515 → 802 MB mit 1.200 Sitzungsaufrufen und 2.400 Runden, zuletzt drei gleiche 802-MB-Werte. Anzahl und Aufteilung der Messreihen passen zu den Angaben. Der neue Host-Schritt hinterlässt keine Reste: Die 50 `Menge …`-Agenten werden entfernt, und das äußere `finally` stoppt den Server und löscht das temporäre Verzeichnis auch bei einem Fehlschlag. Die Zeitgrenzen sind mit 5 s gegen 0,6 s bei 200 Agenten und 200 ms gegen einen Median aus 15 Runden großzügig; der neue Schritt ist dadurch nicht auffällig wacklig.

### Folgepunkte

🟠 **W290 – Die Abfragerunde mit 50 Agenten wird ohne Chats gemessen; `listRequests` wächst mit Agenten und früheren Chats**
`scripts/host-smoke.mjs:1044–1063`, `src/index.ts:7259–7262`, `src/open-requests.ts:142–225`, `src/index.ts:7703–7718`, `docs/PERFORMANCE.md:8,13`

Der neue Schritt legt 50 Agenten mit `routine: null` an; `saveAgent` setzt dafür `sessionID: null` (`src/index.ts:9808–9820`). Dadurch enthält `runSources.sessions()` keine Sitzungen, und `listRequests` kehrt sofort mit einer leeren Antwort zurück, ohne eine einzige Host-Abfrage zu machen. Genau diese Abfragen skalieren aber mit der Zahl der Agenten und Chats: Die Oberfläche ruft alle 30 Sekunden `list`, `listRuns` und `listRequests` auf (`gui/init.ts:3265–3270`); `listRequests` fragt für **jede** Sitzung – inklusive `previousSessions` und Delegationssitzungen (`src/index.ts:7259–7262`) – Berechtigungen, Formulare und Kind-Sitzungen ab, also drei Host-Aufrufe je Sitzung und Runde (`src/open-requests.ts:158–174`), bei Kind-Sitzungen sogar mit bis zu 20 Seiten (`src/index.ts:7703–7718`). Das ist linear in Agenten × Chats und wächst mit der Chat-Historie, ohne dass der 200-ms-Budgettest das erfassen kann. Zudem werden im Starttest die Hintergrund-Titelaktualisierungen je Agent mit Sitzung (`src/index.ts:10803–10873`) nicht durchlaufen.

**Fix:** Im 50-Agenten-Schritt Sitzungen anlegen (z. B. `ensureSession`/ersten Chat für die Agenten, ggf. mit `previousSessions`) oder `listRequests` separat mit aktiven Sitzungen messen; die Abfragen in `open-requests.ts` bündeln/cachen oder nur relevante Sitzungen prüfen. Bis dahin die Aussage in `docs/PERFORMANCE.md:8,13` eingrenzen: Der Test prüft die Runde mit 50 **noch chatlosen** Agenten; der Messwert `list` 8 ms deckt nicht die vollständige Runde mit Chats ab. `PLAN.md:375` und `STATUS.md:93` entsprechend präzisieren.

**H198 – Weitere Doku-Grenzen festhalten**
`docs/PERFORMANCE.md:11,13,15–16`

- Zeile 13: „prüft die ersten beiden Zeilen“ auf „prüft die Budgets der ersten beiden Zeilen (50 Agenten ohne Chats)“ eingrenzen.
- Zeile 11: „Aufwand wächst nicht mit der Länge“ stützt sich auf zwei Messpunkte (50 und 200 Agenten, 127 vs. 123 Bilder); als Budgetziel formulieren und den Messbereich nennen.
- Zeile 15: „zuletzt ohne weiteren Anstieg“ heißt konkret: drei gleiche Werte (802 MB) am Ende dieser Messung; die Prozess-RSS umfasst weiterhin ganz OpenCode, wie dort schon korrekt steht.
- Zeile 16: Beim Datenmengenwert ergänzen, dass die 10/50/200-Agenten-Messung jeweils einen eigenen Skill je Agent enthielt.

Der normale `list`-Pfad wächst ebenfalls linear (Pfadprüfung je gecachtem Memory in `src/index.ts:5853–5857`, vollständiges JSON je Agent in `src/index.ts:8219–8220`, volle Aufgabe/Memory im 2,8-MB-Ergebnis), bleibt aber mit 25 ms bei 200 Agenten im Budget und ist mit dem Mobilfunk-Hinweis in der Doku ausreichend benannt.

Keine Dateien geändert.

**Merge-Freigabe für `47c115d`: Ja, unter Beachtung von W290 (die Abfragerunde mit echten Sitzungen prüfen oder die Doku klar eingrenzen) und H198.**
