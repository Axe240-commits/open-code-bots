# Review 100 – Nachreview der Team-Routinen

**Stand:** `feat/team-routines` · `19b9043` auf `7168c43` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **876/876 Tests in 47 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K195 – Bestehende Automationen laufen trotz fehlgeschlagener Vorbereitung weiter**
`src/index.ts:7356–7366`, `src/routines.ts:349–352, 425–428`

Scheitert die Aktualisierung des Modells oder der Anweisungen, erhält die Routine lokal den Fehlerstatus. Die bisherige Automation bleibt beim Host aktiv und kann weiterhin mit veralteter Konfiguration starten. Außerdem gilt die Vorbereitung bei erfolgloser Standardmodell-Auflösung dennoch als abgeschlossen.

**Fix:** Bestehende Automationen bei fehlgeschlagener Vorbereitung sicher behandeln, fehlende Modellauflösung als Fehler melden und im Regressionstest den tatsächlichen Hostzustand prüfen.

🟠 **W248 – Delegationslimit bei fehlgeschlagener Kontextabfrage weiterhin überschreitbar**
`src/index.ts:10903–10912, 10938`

Scheitert die erste Kontextabfrage eines neuen Routinenauftrags, wird die Teilaufgabe dem bisherigen Zähler zugerechnet. Die nächste erfolgreiche Abfrage erkennt den neuen Auftrag und setzt den Zähler zurück. Damit sind erneut neun Teilaufgaben möglich. Auch unterschiedlich spät eintreffende Kontextantworten können den Zähler zurücksetzen.

**Fix:** Bei ungeklärtem Auftrag keine zusätzliche Delegation zulassen und ältere Aufträge vom Zurücksetzen ausschließen. Beide Fälle testen.

### Folgepunkte

- **W250:** `src/index.ts:13094–13099` – `confirmRoutine` prüft die Reparatursperre außerhalb von `withLock`. Während der anschließenden Hostabfrage kann ein Lead-Journal entstehen. Prüfung und Bestätigung gemeinsam serialisieren.
- **H167:** `src/routines.ts:422–425`, `src/index.ts:7323–7329` – Bei 20 Routinen desselben Teams kann eine hängende Chatabfrage die gemeinsame Sperre bis zu 200 Sekunden belegen. Das Prüfergebnis pro Team und Abgleich wiederverwenden.

**Erledigt:** W245 hinsichtlich der unbegrenzten Wartezeit, W249, H165 und H166. K194 ist für bereits offene Reparaturfälle umgesetzt.

Keine Dateien geändert.

**Merge-Freigabe für `19b9043`: Nein. K195 und W248 bleiben offen.**
