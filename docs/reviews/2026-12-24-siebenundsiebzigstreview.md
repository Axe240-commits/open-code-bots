# Review 77 – Nachprüfung der Subagentenrechte

**Stand:** `feat/subagent-permissions` · `5e60e70` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **725/725 Tests in 45 Dateien**. Host-Smoke-Test laut Hauptagent zweimal grün.

### Merge-Blocker

**🔴 K179 – Zeitüberschreitung kann eine bereits erkannte Zuordnung verlieren**
`src/subagent-permissions.ts:73–90, 122–124`

`find()` erkennt zunächst den strengen Bot A. Überschreitet die anschließende rekursive Elternsuche die Zeitgrenze, wird A nicht gespeichert. `began()` verwirft den Fehler.

Nach einem Agentenwechsel kann die nächste Rechteprüfung dadurch den großzügigeren Bot B übernehmen und unmittelbar erlauben. Das Start-Event wurde in diesem Fall korrekt empfangen.

**Fix:** Bereits erkannte Bots über die Zeitüberschreitung hinweg behalten und ungeklärte Zuordnungen konservativ behandeln. Regressionstest mit verzögertem Elternabruf über die Zeitgrenze und anschließendem Agentenwechsel ergänzen.

### Bestätigte Korrekturen

- Parallele Abfragen innerhalb der Zeitgrenze teilen dieselbe Suche.
- Aktive Subagenten bleiben auch ohne zwischenzeitliche Zugriffe vor Verdrängung geschützt. Die Gegenprobe nach dem Ende ist vorhanden.

### Folgepunkte

**H147 – Verpasste Endereignisse lassen `active` dauerhaft wachsen**
`src/subagent-permissions.ts:54, 122–128` · `src/index.ts:7384–7392`

Bei einer Stream-Unterbrechung fehlt ein Abgleich der aktiven Sessions. Dadurch können veraltete Einträge dauerhaft vor Verdrängung geschützt bleiben. Beim Wiederverbinden bereinigen.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `5e60e70`: Nein. Den verbleibenden Zeitüberschreitungsfall aus K179 schließen.**
