# Review 91 – Nachprüfung der Routinen

**Stand:** `.worktrees/routinen` · `feat/routines` · `1e645c4` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **833/833 Tests in 47 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K187 – Fehlgeschlagene Speicherung hebt den Fremdschutz auf**
`src/routines.ts:190–196, 248–251, 557–560`

Scheitert `noteForeign()` beispielsweise wegen eines vorübergehenden Schreibfehlers, bleibt `foreign` auch im Arbeitsspeicher auf `false`. `refresh()` verschluckt den Fehler. Verschwindet die fremde Automation anschließend aus den Listen, kann sie nach Behebung des Schreibfehlers wieder allein anhand ihrer ID gelöscht werden.

**Fix:** Erkannte Fremdzuordnungen sofort im Speicher sperren und ihre Speicherung wiederholen. Regressionstest mit Schreibfehler und anschließend unsichtbarer Automation ergänzen.

🔴 **K188 – Bereits fehlerhafte Routine übersieht fremde Zuordnung**
`src/routines.ts:550–560`

`refresh()` überspringt Routinen im Status `error` vor der Eigentumsprüfung. Nach einem vorübergehenden Hostfehler kann deshalb eine inzwischen fremde Automation sichtbar sein, ohne dass `foreign` gesetzt wird. Verschwindet sie vor dem nächsten Abgleich, besteht erneut Löschgefahr.

**Fix:** Sichtbare Widersprüche unabhängig vom bisherigen Status erfassen.

### Bestätigte Korrekturen

- **K181:** Bei regulär aktiven Routinen werden abweichende Kennung und Zielsession sofort erkannt und die ID zurückgehalten.
- **K186:** Mehrdeutige unsichtbare IDs blockieren Ersatz und Ausschalten.
- **W245/H158:** Die zweite unbegrenzte Chat-Abfrage entfällt.
- **Goal 4:** Zurückstellung in `PLAN.md` dokumentiert.

### Folgepunkt

**H160 – Kompatibilität des Datenformats**
`src/routines.ts:100`

Das neue Pflichtfeld `foreign` macht bereits mit dem vorherigen Branchstand erzeugte `routines.json` unlesbar. Falls solche Daten erhalten bleiben sollen, beim Laden `false` als Standardwert ergänzen.

Keine Dateien geändert.

**Merge-Freigabe für `1e645c4`: Nein. K187 und K188 vor dem Merge schließen.**
