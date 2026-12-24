# Review 72 – Nachprüfung der Limits

**Stand:** `feat/limits` · `26b00ad` · zwei Commits seit `86c86ad` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **700/700 Tests in 44 Dateien**. Host-Smoke-Test laut Hauptagent zweimal grün.

### Merge-Blocker

**🟠 W228 – Verspäteter Endabruf kann Verbrauch des Folgelaufs verschlucken**
`src/limits.ts:294–301, 429–440`

Endet A bei 100 Tokens und liefert der Host beim Abruf seines Endereignisses bereits Lauf B mit insgesamt 250 Tokens, übernimmt `end()` die 250 als Abschlussstand von A. Beim anschließenden `sync()` stimmt zwar `ended` mit `idle` überein, für B bleibt dennoch ein Verbrauch von null.

**Fix:** Bei `session.time.busy > event.created` den Host-Gesamtstand nicht als Abschlussstand übernehmen. Die Historie berücksichtigt diesen Fall bereits (`src/run-history.ts:383–384, 427`). Regressionstest ergänzen.

**🟠 W233 – Nachträgliche Korrektur kann Verbrauch bei weiterlaufendem Subagenten abziehen**
`src/limits.ts:267–285, 422–441`

Arbeitet ein Subagent über den Wechsel von A nach B hinweg weiter, bleibt der gemeinsame Laufzähler absichtlich bestehen. `settle()` zieht dennoch nachgemeldeten Verbrauch von A ab, obwohl dieser weiterhin zum gemeinsamen Budget gehört.

Damit kann die Laufgrenze später greifen als vorgesehen. Der bestehende Hintergrundtest (`tests/limits.test.ts:115–139`) deckt diese Kombination mit überholendem `sync()` nicht ab.

**Fix:** Bei fortgeführtem gemeinsamen Laufzähler den Verbrauch des Vorgängers behalten. Beide Ereignisreihenfolgen testen.

### Bestätigte Korrekturen

- **K177:** Elternkette wird vor Buchung und Abbruch frisch geprüft. Der Regressionstest berücksichtigt den weiterhin aktiven ursprünglichen Bot.
- **W228:** Bekannter Abschlussstand bei regulärer Wiederverbindung korrekt übernommen.
- **W233:** Sicher zuordenbarer Subagentenverbrauch greift unmittelbar.
- **H145:** `counted` wird erst nach erfolgreichem Speichern bereinigt.

### Folgepunkte

Keine zusätzlichen Hinweise im geprüften Umfang.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `26b00ad`: Nein. Die beiden verbleibenden Fälle aus W228 und W233 vor dem Merge schließen.**
