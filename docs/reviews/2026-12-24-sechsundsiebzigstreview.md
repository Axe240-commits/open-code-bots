# Review 76 – Nachprüfung der Subagentenrechte

**Stand:** `feat/subagent-permissions` · `239bb7e` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **724/724 Tests in 45 Dateien**. Host-Smoke-Test laut Hauptagent zweimal grün.

### Merge-Blocker

**🔴 K179 – Konkurrierende Abfragen können weiterhin den falschen Bot festschreiben**
`src/subagent-permissions.ts:73–87, 120–121`

`began()` startet die Zuordnung asynchron. Eine parallele Rechteprüfung wartet deren Ergebnis nicht ab.

Liest `began()` zunächst den strengen Bot A und verzögert sich der anschließende rekursive Abruf, kann nach einem Agentenwechsel die Rechteprüfung bereits Bot B mit `allow` speichern. Das spätere Ergebnis von A wird in Zeile 84 verworfen.

Der Regressionstest wartet vor dem Wechsel ausdrücklich fünf Millisekunden und erfasst diese Reihenfolge nicht.

**Fix:** Laufende Zuordnungsabfragen pro Session gemeinsam verwenden. Regressionstest mit gezielt verzögertem Elternabruf ergänzen.

**🔴 K179 – Verdrängung weiterhin aktiver Subagenten möglich**
`src/subagent-permissions.ts:85–87` · `tests/subagent-permissions.test.ts:108–118`

Nach 5.000 weiteren Zuordnungen kann ein weiterhin aktiver Subagent seinen ursprünglichen Bot verlieren. Der Test hält seinen Eintrag durch regelmäßige Zugriffe künstlich aktuell.

**Fix:** Aktive Zuordnungen bis zum Ende der Session schützen. Verdrängung ohne zwischenzeitliche Zugriffe testen.

### Bestätigte Korrekturen

- **K180:** Fehlende Ausgangssession führt zu Nachfrage beziehungsweise gefilterten Suchergebnissen.
- **W234:** Zeitgrenzen, parallele Proben, Tokenbereinigung und Abfangen verspäteter Antworten sind schlüssig umgesetzt.
- **H146:** Ausnahme bei „Immer“ dokumentiert und im Host-Smoke-Test abgedeckt.

### Folgepunkte

Keine zusätzlichen Findings im geprüften Umfang.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `239bb7e`: Nein. Die beiden verbleibenden Fälle aus K179 schließen.**
