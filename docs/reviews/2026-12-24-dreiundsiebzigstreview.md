# Review 73 – Nachprüfung der Limits

**Stand:** `feat/limits` · `67453af` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **704/704 Tests in 44 Dateien**. Host-Smoke-Test laut Hauptagent zweimal grün.

### Merge-Blocker

**🟠 W233 – Gemeinsamer Zähler kann beim Wiederverbinden verloren gehen**

`src/limits.ts:409–434` · `tests/limits.test.ts:401–454`

Die neue Sortierung berücksichtigt, ob ein Subagent beim Abgleich noch läuft. Entscheidend ist jedoch, ob er beim **Beginn des Folgelaufs** noch aktiv war.

Beispiel bei 100 Tokens Laufgrenze:

1. A verbraucht 60 Tokens, sein Subagent 30.
2. A endet, der Subagent arbeitet weiter.
3. Während der Verbindungsunterbrechung beginnt B und verbraucht 10 Tokens.
4. Der Subagent endet vor dem nächsten `sync()`.

Der Abgleich verarbeitet zuerst den beendeten Subagenten und verwirft den gemeinsamen Zähler. B steht anschließend bei 10 statt 100 Tokens und wird nicht gestoppt.

**Fix:** Die zeitliche Überlappung anhand von `busy` und `idle` berücksichtigen. Regressionstest mit Ende des Subagenten nach dem Beginn von B, aber vor `sync()`, ergänzen.

### Bestätigte Korrekturen

- **W228:** `usageUntil()` verhindert die Übernahme eines bereits späteren Laufstands beim verspäteten Endabruf.
- **W233:** Bei durchgehend aktivem Subagenten bleibt der gemeinsame Verbrauch in beiden getesteten Ereignisreihenfolgen erhalten.
- Vor B beendete und erst durch B gestartete Subagenten werden im geprüften Standardfall korrekt behandelt.

### Folgepunkte

Keine zusätzlichen Hinweise im geprüften Umfang.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `67453af`: Nein. Den verbleibenden Überlappungsfall aus W233 vor dem Merge schließen.**
