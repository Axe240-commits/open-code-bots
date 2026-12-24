# Review 102 – Nachreview der Team-Routinen

**Stand:** `feat/team-routines` · `9ec9a13` auf `2eb41f1` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **885/885 Tests in 47 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K196 – Wiederherstellung nach fehlgeschlagener Suspendierung**
`src/routines.ts:344–355, 401–416`

Scheitert `vacate()`, bleibt `pending: true` gespeichert. Löscht der Nutzer daraufhin die weiterhin laufende Automation selbst, überspringt der nächste erfolgreiche Abgleich die Erkennung als `missing` und erstellt sie erneut.

**Fix:** Eine nachweislich fehlgeschlagene Entfernung von einer erfolgreichen Suspendierung unterscheiden. Regressionstest mit Löschfehler, anschließender manueller Löschung und Erholung ergänzen.

🔴 **K195 – Bestätigter Eigentümerkonflikt wird wie ein vorübergehender Lesefehler behandelt**
`src/index.ts:7336, 7341, 7354–7356`

Bei zuvor vorbereitetem Chat greift `isPrepared` auch dann, wenn `isTeamOwnSession()` ausdrücklich scheitert. Die bestehende Automation kann dadurch weiterhin in einen inzwischen fremden Chat schreiben.

**Fix:** Eigentümerkonflikte von vorübergehenden Abfragefehlern unterscheiden und die eigene Automation bei bestätigtem Konflikt unmittelbar suspendieren.

### Folgepunkte

🟠 **W251:** `src/routines.ts:345–349` – Eine bekannte, vom Host in sämtlichen Listen ausgelassene Automation (`unlisted`) kann weiterhin laufen. Anders als bei `hidden` fehlt hier die entsprechende Warnung. Den vorhandenen Testmechanismus `w.unlisted` dafür nutzen.

**Erledigt:** W248 und H168. Die gewöhnlichen Lösch- und Fremdfälle von K196 sowie der Timeout nach einer Konfigurationsänderung sind jetzt abgedeckt.

Keine Dateien geändert.

**Merge-Freigabe für `9ec9a13`: Nein. K195 und K196 bleiben in den beschriebenen Randfällen offen.**
