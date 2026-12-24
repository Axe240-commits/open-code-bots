# Review 94 – Nachprüfung der Routinen

**Stand:** `feat/routines` · `9f38d27` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **843/843 Tests in 47 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K190 – Aufräumen von Duplikaten kann einen neuen Fremdvermerk überschreiben**
`src/routines.ts:329–330, 386–390`

Wird die beizubehaltende Automation während der Löschung eines Duplikats auf einen fremden Chat umgestellt, erkennt die abschließende `survey()` das und speichert `foreign: true`. Anschließend überschreibt `bringInLine()` diesen Vermerk mit dem zuvor vorbereiteten `foreign: false` und meldet die Automation wieder als aktiv. Verschwindet sie danach aus den Listen, droht ihre Löschung über die ID.

**Fix:** Nach `vacate()` die beizubehaltende Automation anhand des letzten Abfrageergebnisses erneut bestätigen. Regressionstest mit Chatwechsel im vorhandenen `beforeDelete`-Hook ergänzen.

### Bestätigte Korrekturen

- **K181:** Alle erkannten Fremdzuordnungen einer Antwort werden vor dem gemeinsamen Schreiben gesperrt.
- **K189:** Globale und ordnerbezogene Abfragen berücksichtigen sämtliche Routinen und offenen Löschaufträge.
- Schreibfehler verhindern die anschließende Löschung im jeweiligen Abgleich.

### Folgepunkte

Keine weiteren.

Keine Dateien geändert.

**Merge-Freigabe für `9f38d27`: Nein. K190 vor dem Merge schließen.**
