# Review 78 – Nachprüfung der Subagentenrechte

**Stand:** `feat/subagent-permissions` · `4ae3fba` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **730/730 Tests in 45 Dateien**. Host-Smoke-Test laut Hauptagent zweimal grün.

### Merge-Blocker

**🔴 K179 – Wiederverbindung kann die Rechte des vorherigen Laufs übernehmen**
`src/subagent-permissions.ts:70–76, 154–166` · `src/index.ts:7384–7393`

Während einer Stream-Unterbrechung endet der Lauf unter Bot A (`allow`). Bot B (`deny`) setzt dieselbe Unter-Session fort. Beim Wiederverbinden erkennt `sync()` eine arbeitende Session und behält die alte Zuordnung zu A.

Auch ein nachgeliefertes `began()` erhöht lediglich den Zähler. `searchFor()` übernimmt weiterhin den gespeicherten Bot A.

**Fix:** Laufbeginn anhand von `event.created` und `session.time.busy` unterscheiden. Bei einem neuen Lauf die vorherige Zuordnung verwerfen. Regressionstest für verpasstes Ende mit bereits laufendem Nachfolger ergänzen.

**🔴 K179 – Verzögerter erster Sessionabruf bleibt ungeschützt**
`src/subagent-permissions.ts:96–105` · `tests/subagent-permissions.test.ts:153–192`

Die neuen Tests verzögern den zweiten Elternabruf, nachdem Bot A bereits erkannt wurde. Hängt dagegen der Abruf der Unter-Session selbst, wird der Elternchat erst nach einem möglichen Agentenwechsel gelesen. Damit kann die verspätete Suche Bot B mit großzügigeren Rechten dauerhaft übernehmen.

**Fix:** Bei Zeitüberschreitung ohne bereits bestätigte Starteridentität die Zuordnung für diesen Lauf als ungeklärt behandeln. Entsprechenden Regressionstest ergänzen.

### Bestätigte Korrekturen

- Bereits erkannte Starter bleiben bei verspäteter Antwort erhalten.
- Dauerhaft ausbleibende Antworten und Fehler führen im getesteten Ablauf zu `ask`.
- Reguläre Laufenden bereinigen die Zuordnung; verspätete Ergebnisse überschreiben keinen neuen Cache-Eintrag.
- H147 ist für inzwischen beendete Sessions umgesetzt.

### Folgepunkte

Keine zusätzlichen Hinweise im geprüften Umfang.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `4ae3fba`: Nein. Beide verbleibenden Fälle aus K179 schließen.**
