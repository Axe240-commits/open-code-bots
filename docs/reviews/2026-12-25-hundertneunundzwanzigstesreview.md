# Review 129 – Nachprüfung Zustände und Backup-Tests

**Stand:** `test/backup-repairs` · `4ae314e` auf `4c2021d` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1123 Tests bestanden, 1 übersprungen**, 56 Dateien grün. Host-Smoke laut Hauptagent grün.

### Merge-Blocker

Keine.

Die neue Aktualisierungslogik in `gui/init.ts:315–370` ist konsistent: Zwei Hintergrundfehler nacheinander setzen `state.outdated` nur bei geladener Liste und zeigen die ruhige Zeile ausschließlich in Agenten-/Teamliste (`gui/init.ts:2522–2525`), nicht in der Zentrale und nicht bei gesetztem `state.error`. Ein Erfolg setzt `outdated` und `missedRefreshes` zurück. Überholte Antworten werden über `shownRefresh` verworfen; eine bestätigte Sperre bleibt erhalten, und der offene Editor bleibt beim Blockieren und nach dem erneuten Laden erhalten (Test `tests/gui-plugin.test.ts:1375–1429`). Zahlen für Agenten und Teams erscheinen erst nach `state.loaded` (`gui/init.ts:2504, 2508–2509`).

Die H189-Tests decken die abgeschlossenen Fälle (erledigtes Routine-Journal, abgeschlossener Lead-Wechsel, abgeschlossene Löschungen) und die blockierenden Fälle (offenes Routine-Journal, unklarer Löschvorgang, Lead-Journal bei Host-Fehler) ab; die verbleibende Lücke bei `incompleteRecords` und `unresolvedJournals` ist in `STATUS.md:86` korrekt benannt. W286 ist in beiden Fehlerhilfe-Fassungen korrekt und knapp umgesetzt.

### Folgepunkte

🟠 **W287 – Defekte `routines.json` erscheint in keiner Ansicht als Fehlerzustand**
`src/routines.ts:555–563`, `src/index.ts:12046–12061`, `gui/init.ts:2912–2923`

Lässt sich `routines.json` nicht lesen oder nicht parsen, setzt `routines.load()` nur intern `broken`; `routines.list()` liefert danach eine leere Liste. `rpcHandlers.list` gibt `routines.error()` nicht an die Oberfläche weiter, und `renderRoutines()`/`routineList()` zeigen bei leerer Liste nur den Hinweis und **Add routine**. Ein Nutzer sieht also alle Routinen verschwinden, ohne eine Fehlermeldung zu erhalten; erst ein Speicherversuch wirft den Fehler. Die geerbten Automations können meanwhile ungesehen weiterlaufen. Damit fehlt in der Routinenansicht genau ein fehlerhafter Zustand, obwohl `PLAN.md:373` „fehlerhafte Zustände“ als erledigt führt. **Fix:** `routines.error()` im `list`-Ergebnis oder als Reparaturfall ausgeben und in Agenten-/Routinenansicht als Fehlerbanner anzeigen; Test mit unlesbarer `routines.json` ergänzen.

**H192 – Verbleibende Zustands- und Testlücken**

- Der ruhige Offline-Hinweis erscheint nur in `renderListBody()`; in der Routinenansicht sowie in geöffneten Agenten-/Team-Editoren und im Team-Board gibt es bei zwei fehlgeschlagenen Hintergrundaktualisierungen keinen Hinweis auf den veralteten Stand. Die Plan-Formulierung „Offline-Zustände für alle Kernansichten“ sollte qualifiziert oder die Ansichten entsprechend ergänzt werden.
- Die Routinenansicht hat außerdem keinen ausdrücklichen Leerzustandstext (nur den Hinzufügen-Knopf); ein kurzer Hinweis „Noch keine Routinen“ würde die leere Ansicht von einem Ladefehler unterscheiden.
- Aus H188 fehlen weiterhin Tests für eine unlesbare Team-Board-Datei und für mehrere Routinen eines Agenten im Backup; ergänzt wurden bislang nur unlesbare `limits.json`/`routines.json`.
- Für die neue Fehlerlogik fehlt ein Test mit überholter Antwort (ältere erfolgreiche Antwort gegen neueren Fehler) und mit einem bestätigten Block während laufender Hintergrundaktualisierung; der bestehende Block-/Editor-Test deckt nur den manuellen Reload ab.

### Geprüft

- `refresh()`-Reihenfolge: `shownRefresh` schützt vor überholten Antworten; ein erfolgreicher Antwortlauf setzt `outdated` und `missedRefreshes` zurück; bestätigte Sperren setzen `loaded=false` und damit die Zahlen und den Hinweis zurück; der Fehlerhinweis wird bei `state.error` unterdrückt. Die Tests in `tests/gui-plugin.test.ts:1289–1357` prüfen zwei Hintergrundfehler, Teams-Tab, Ausblenden in der Zentrale, manuellen Fehler, Erholung ohne erneuten Fehlalarm und fehlende Zahlen vor dem ersten Laden.
- `tests/backup.test.ts` prüft das Abschalten der Journalbedingungen, abgeschlossene Lead-/Löschvorgänge, beschädigte Löschjournale und unlesbare Limits/Routinen; die Lauterkeit der Statusangabe zu den zwei ungetesteten `exportAll`-Bedingungen ist bestätigt.
- W286: Beide Fehlerhilfe-Fassungen nennen jetzt **Sign in again** / **Neu anmelden** für Dienste und erklären Formular-/Umgebungsdienste mit Verweis auf die Meldung; die neue Knopfnahttest-Prüfung bleibt wie in `STATUS.md:84` beschrieben auf vorhandene Knopfnamen begrenzt.

Keine Dateien geändert.

**Merge-Freigabe für `4ae314e`: Ja, unter Beachtung von W287 und H192 als Folgepunkten.**
