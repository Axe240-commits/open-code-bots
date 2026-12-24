# Review 67 – Nachprüfung der Fehlerhinweise

**Stand:** `feat/notices` · `51083c1` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **663/663 Tests**. Host-Smoke-Test laut Hauptagent grün.

### Merge-Blocker

**🟠 W223 – Nachgetragene Fehlerart kann nach einem Erfolg einen doppelten Hinweis auslösen**

`src/gui/notifications.ts:90–104`

Konkrete Reihenfolge:

1. Fehler A wird gemeldet.
2. Ein weiterer Lauf scheitert zunächst ohne bekannte Fehlerart.
3. Ein erfolgreicher Lauf leert `group.errors`.
4. Beim zweiten Lauf wird nachträglich Fehler A ergänzt.

Jetzt ist `repeated` falsch. Der zweite Fehler wird ebenfalls gemeldet, obwohl beide Fehler vor demselben Erfolg lagen.

**Fix:** Nachgetragene Fehlerarten anhand der zeitlichen Reihenfolge der Läufe innerhalb des jeweiligen Erfolgsintervalls prüfen. Regressionstest für diese Reihenfolge ergänzen.

**🟠 W227 – Ungelesene Fehler verschwinden bei vorübergehend leerer Historie**

`src/gui/notifications.ts:75–85` · `tests/notifications.test.ts:180–194`

Bei leerer Historie bleibt `knownRuns` erhalten, `unseen` wird dagegen geleert. Kehren die Läufe zurück, werden ihre Fehler nicht erneut gezählt, obwohl der Nutzer die Zentrale nie geöffnet hat.

Der neue Test erwartet ausdrücklich diesen Zählerverlust.

**Fix:** Bei unlesbarer Historie auch `unseen` erhalten. Den Test auf den Erhalt ungelesener Fehler und weiterhin ausbleibende Doppelmeldungen ausrichten.

### Bestätigte Korrekturen

- **W224:** Behoben. Fehlerhinweise verwenden ausschließlich die gespeicherte Fehlerart.
- **H138:** Nachrichtenspeicher entfernt, `knownRuns` bei regulären Listen begrenzt.
- Die zehnsekündige Wartefrist und die sofortige Zählung funktionieren in den getesteten Standardfällen.

### Folgepunkte

H130 bleibt unverändert offen. Keine weiteren Findings im geprüften Umfang.

**Merge-Freigabe für `51083c1`: Nein. W223 und W227 vor dem Merge beheben.**
