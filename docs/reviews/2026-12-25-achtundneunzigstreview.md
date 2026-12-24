# Review 98 – Nachprüfung der Routinenoberfläche

**Stand:** `feat/routines-gui` · `d50aa3a` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **865/865 Tests in 47 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

Keine.

- **K193 behoben:** Ausgeschaltete, ausstehende und fehlerhafte Routinen erhalten keine Bestätigung. Bestehende Fehlerzustände bleiben erhalten.
- **W247 behoben:** Ausschließlich ausdrücklich übereinstimmende Hoststatus `active` und `paused` werden bestätigt.
- Der erweiterte Host-Smoke-Test prüft die Bestätigung einschließlich Statuswechsel und Ablehnung eines veralteten Status.

### Folgepunkte

**H164 – Unbekannter Hoststatus in der Anzeige**
`src/routines.ts:244, 495–497`
Ein unbekannter Status kann weiterhin als `active` angezeigt werden. Die Aktion wird korrekt verweigert. Für eine konsistente Anzeige künftig einen Fehlerstatus verwenden.

Keine Dateien geändert.

**Merge-Freigabe für `d50aa3a`: Ja.**
