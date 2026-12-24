# Review 82 – Nachprüfung der Laufauslöser

**Stand:** `feat/subagent-permissions` · `546dd8b` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **743/743 Tests in 45 Dateien**. Host-Smoke-Test laut Hauptagent viermal grün.

### Merge-Blocker

**🟠 W237 – Zurückgestellte Uhr kann einen manuellen Lauf fälschlich als Chat ausweisen**
`src/index.ts:7366–7371` · `src/run-history.ts:256–267, 603–606`

Wird die Uhr nach `expect()` zurückgestellt, kann der Laufbeginn zeitlich vor dem gespeicherten Knopfdruck liegen. `takeExpected()` liefert dann ausdrücklich `"chat"`. Die ausstehende Erwartung kann außerdem einen späteren Chatlauf fälschlich als `"manual"` markieren.

Der neue Test prüft bei zurückgestellter Uhr lediglich den Versand.

**Fix:** Bei ausgeschöpfter Wartezeit die Zuordnung als unsicher behandeln und verhindern, dass die Erwartung auf einen Folgelauf übergeht. Beide Auslöser im Regressionstest prüfen.

### Bestätigte Korrekturen

- **W235:** Vergleich verwendet den tatsächlich gespeicherten Zeitpunkt.
- **W236:** Begrenzte Warteschleife verhindert dauerhaftes Blockieren.
- **H148:** Der erweiterte Test prüft den vollständigen Ablauf einschließlich `trigger: "manual"` bei 15 verschiedenen Zeitverläufen.

### Folgepunkte

Keine weiteren Findings im geprüften Umfang.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `546dd8b`: Nein. W237 vor dem Merge schließen.**
