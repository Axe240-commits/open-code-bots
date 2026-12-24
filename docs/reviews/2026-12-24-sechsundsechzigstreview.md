# Review 66 – Nachprüfung der Hinweise

**Stand:** `feat/notices` · `7c4788e` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **661/661 Tests**. Host-Smoke-Test laut Hauptagent grün.

### Merge-Blocker

**🟠 W223 – Nachträglich ergänzte Fehlerarten bleiben unberücksichtigt**

`src/gui/notifications.ts:92–110` · `src/run-history.ts:417–428, 465–468`

Die Historie kann einen fehlgeschlagenen Lauf zunächst ohne Fehlerart liefern und diese später unter derselben Lauf-ID ergänzen. `knownRuns` verhindert dann die Aktualisierung der gespeicherten Fehlerart.

Dadurch kann derselbe Fehler beim nächsten Lauf erneut gemeldet werden. Unterschiedliche zunächst unbekannte Fehler werden dagegen gemeinsam unter `""` unterdrückt.

**Fix:** Nachträglich ergänzte Fehlerarten in die Wiederholungsprüfung übernehmen, ohne den Lauf erneut zu zählen oder anzukündigen. Regressionstest für diese Reihenfolge ergänzen.

**🟠 W224 – Verspätete Fehlermeldung kann weiterhin dem falschen Lauf zugeordnet werden**

`src/gui/notifications.ts:40–46, 85–86` · `gui/init.ts:1364–1369`

Beispiel: Lauf A scheitert bei Sekunde 0, Lauf B derselben Session bei Sekunde 6. Die verspätete Meldung von A trifft bei Sekunde 7 ein. Damit passt sie ausschließlich zum Zeitfenster von B und wird diesem zugeschrieben, sofern dessen eigene Meldung noch fehlt.

Die gemeinsame Rechneruhr verhindert keine verzögerte Zustellung.

**Fix:** Mindestens Fehlerart und Status zusätzlich abgleichen. Bei nicht eindeutig belegbarer Zuordnung den allgemeinen Fehlertext verwenden.

### Bestätigte Korrekturen

- **W223:** A → B → A und Teamlead-Wechsel korrekt behandelt.
- **W225:** Startbestand, verspätete Erstlisten und neue Freigabe-Events korrekt getrennt.
- **W226:** Fokuswechsel und Bedienung berücksichtigt; Hintergrundfenster quittieren Fehler nicht mehr.
- **H139:** Beide READMEs aktualisiert.

### Folgepunkte

- **H138:** Die Obergrenze von 100 Meldungen greift. Die Altersbereinigung erfolgt allerdings ausschließlich beim nächsten Fehler. `knownRuns` wächst zudem über die gesamte Fensterlaufzeit unbegrenzt.
- **H130:** Ereignisbedingte Mehrfachabrufe weiterhin zusammenfassen.

Keine Dateiänderungen, keine Git-Diffs.

**Merge-Freigabe für `7c4788e`: Nein. Die Restfälle aus W223 und W224 vor dem Merge schließen.**
