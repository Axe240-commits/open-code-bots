# Review 96 – Oberfläche für mehrere Routinen

**Stand:** `feat/routines-gui` · `7e75fb3` auf `9091ace` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **855/855 Tests in 47 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K191 – Sofortstart kann eine inzwischen fremde Automation ausführen**
`gui/init.ts:1312–1329` · `src/index.ts:11870–11874`

`controlRoutine()` vergleicht den angezeigten Stand mit `get`. Dieser RPC liefert für übernommene Routinen lediglich den gespeicherten Status. Ändert sich zwischenzeitlich das Ziel der Automation, kann der Vergleich trotzdem bestehen und der Sofortstart den fremden Chat treffen. Dasselbe betrifft Pausieren und Fortsetzen.

**Fix:** Unmittelbar vor der Aktion die Zuordnung und den Status beim Host bestätigen. Bei fehlender Bestätigung abbrechen. Regressionstest mit extern geändertem Zielchat ergänzen.

🔴 **K192 – Erfolgreiche Entfernung gemeldet, obwohl die Automation weiterlaufen kann**
`gui/init.ts:753–763` · `src/index.ts:13001–13009` · `src/routines.ts:406–412`

Bei fehlgeschlagener Host-Löschung bleibt ein offener Löschauftrag zurück. Die Oberfläche verspricht dennoch, dass die Routine nicht mehr läuft, meldet Erfolg und entfernt sie aus der Ansicht. Ein ähnliches Problem besteht beim fehlgeschlagenen Ausschalten (`gui/init.ts:739`).

**Fix:** Ausstehende Löschung beziehungsweise Abschaltung ausdrücklich melden und bis zur Bestätigung sichtbar halten.

🟠 **W246 – Mehr als 20 Routinen führen zum Verlust sämtlicher Entwürfe**
`gui/init.ts:727, 942–953, 2553` · `src/index.ts:7462–7471`

Bei einem neuen Bot lassen sich unbegrenzt Routinen hinzufügen. Erst nach Speicherung des Bots lehnt `routines.add()` mehr als 20 Einträge vollständig ab. Die GUI schließt den Editor; sämtliche Routinen müssen erneut eingegeben werden.

**Fix:** Die Obergrenze bereits im Editor und vor der serverseitigen Bot-Speicherung prüfen. Grenztests mit 20 und 21 Routinen ergänzen.

### Folgepunkte

- **H162:** `STATUS.md:32` bezeichnet die Oberfläche weiterhin als offen. `PLAN.md:308` sollte den erreichten Stand der Routinenansicht widerspiegeln.
- **H163:** `gui/init.ts:2387,2471` – Verschwindet ein bestehender Bot während der Bearbeitung, erscheint die Entwurfsliste für neue Bots. Bei fehlendem Original besser die Routinenbearbeitung sperren.

### Bestätigt

Die getrennte Speicherung mit `base`, der Erhalt der Bot-Eingaben, der Schutz der Einzelroutine und die Behandlung verspäteter Fehler in `finishRoutine()` sind nachvollziehbar umgesetzt und getestet.

Keine Dateien geändert.

**Merge-Freigabe für `7e75fb3`: Nein. K191, K192 und W246 vor dem Merge schließen.**
