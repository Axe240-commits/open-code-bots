# Review 92 – Nachprüfung der Routinen

**Stand:** `.worktrees/routinen` · `feat/routines` · `be4b195` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **837/837 Tests in 47 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K189 – Fehlgeschlagene Ordnerabfrage verwirft bereits erkannte Fremdzuordnung**
`src/routines.ts:265–280`

Die globale Liste kann eine fremde Automation bereits eindeutig zeigen. Scheitert anschließend die Abfrage des Zielordners, verlässt `survey()` die Funktion vor `noteForeign()`. Verschwindet die Automation danach aus den Listen, kann sie weiterhin über ihre ID gelöscht werden.

**Fix:** Widersprüche unmittelbar nach jeder erfolgreichen Teilabfrage festhalten. Regressionstest mit erfolgreicher globaler Liste, fehlerhafter Ordnerabfrage und anschließend unsichtbarer Automation ergänzen.

🔴 **K181 – Fremde Automation bleibt während des Schreibens bedienbar**
`src/routines.ts:252–260, 449–456, 563–574`

`refresh()` setzt den Fehlerstatus erst nach den asynchronen Schreibvorgängen. Währenddessen liefert `list()` trotz bereits gesetztem `foreign` weiterhin die bisherige Automations-ID. Ein paralleles `get` kann damit die GUI-Prüfung vor dem Pausieren bestehen.

**Fix:** `foreign` unmittelbar bei der Freigabe der Automations-ID berücksichtigen und mit einem verzögerten Schreibvorgang testen.

### Bestätigte Korrekturen

- **K187:** Fremdvermerke bleiben bei Schreibfehlern im Speicher und werden nachgespeichert.
- **K188:** Fehlerhafte Routinen und offene Löschaufträge werden beim Aktualisieren geprüft.
- Erledigte Löschaufträge werden zuverlässig anhand ihrer ID entfernt.
- **H160:** Entfall angesichts des unveröffentlichten Formats nachvollziehbar.

### Folgepunkte

Keine weiteren.

Keine Dateien geändert.

**Merge-Freigabe für `be4b195`: Nein. K189 und K181 vor dem Merge schließen.**
