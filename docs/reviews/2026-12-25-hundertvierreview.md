# Review 104 – Nachreview der Team-Routinen

**Stand:** `feat/team-routines` · `5e105aa` auf `af9df5c` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **891/891 Tests in 47 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K197 – Eine nicht gelistete, pausierte Automation kann wieder aktiv werden**
`src/routines.ts:330–335, 346–359`

Die neue Löschbestätigung erfasst auch nicht gelistete Automationen. War eine solche Automation pausiert, greift die Pausenprüfung wegen `own.length === 0` nicht. Nach erfolgreicher Löschung setzt `suspend()` nun `pending: true`; bei Erholung wird die Routine aktiv neu angelegt. Damit geht die bisherige Schutzwirkung aus W251 verloren.

**Fix:** Automatische Wiederherstellung auf nachweislich laufberechtigte, selbst gelöschte Automationen begrenzen. Nicht gelistete Automationen weiterhin entfernen, aber ohne automatische Reaktivierung. Regressionstest mit `paused`, `unlisted` und anschließender Erholung ergänzen.

### Folgepunkte

Keine weiteren Findings.

**Erledigt:** K196 einschließlich beider Nebenläufigkeitsfälle und H169. Die Löschbestätigung wird korrekt ausgewertet und die Menge ist auf den jeweiligen Vorgang begrenzt.

Keine Dateien geändert.

**Merge-Freigabe für `5e105aa`: Nein. K197 vor dem Merge schließen.**
