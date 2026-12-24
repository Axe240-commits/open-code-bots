# Sechsunddreißigstreview – OpenCode Bots

**Datum:** 24.12.2026 · **Stand:** `main`, 0 Commits, 127 gestagte Dateien

**Ergebnis: Die drei kritischen Findings K163–K165 sind behoben.** Im vereinbarten Umfang habe ich keinen neuen freigabeblockierenden Fehler festgestellt.

## 🟠 Warnungen

### W183 – Eigentumsprüfung noch nicht für alle Löschpfade

**Datei:** `src/index.ts:6186, 7360, 7893–7898, 9247, 10862`

Die neue Prüfung schützt die direkte Agentenlöschung und die Wiederherstellung von Löschjournalen vor widersprüchlichen Automationszuordnungen.

Save, `newChat`, die Wiederholung fehlgeschlagener Löschungen und die Guard-Recovery verwenden dagegen weiterhin unmittelbar `deleteAutomation()`.

Bei einer bereits fehlerhaften Doppelzuordnung wie im Test `tests/review34.test.ts:547–561` könnte eine unsichtbare Automation über diese Pfade gelöscht werden.

**Fix:** Die Prüfung auf widersprüchliche Zuordnungen zentral vor sämtlichen betreffenden Löschaufrufen durchführen.

**Bewertung:** Wie im Vorreview eine Warnung. Einen regulären Ablauf, der diese fehlerhafte Doppelzuordnung erzeugt, konnte ich nicht feststellen.

### W184 – Alte Prozesssperre wird beim Versionswechsel ignoriert

**Datei:** `src/data-owner.ts:61–68, 85–96`

Die neue Sperre erkennt ausschließlich nummerierte Ansprüche. Ein noch laufender Prozess des vorherigen Entwicklungsstands mit `instance.lock` wäre für die neue Implementierung unsichtbar.

**Fix:** Vor dem erstmaligen Wechsel auf die nummerierte Sperre sämtliche bisherigen OpenCode-Prozesse beenden oder eine Kompatibilitätsprüfung für die alte Sperre ergänzen.

**Bewertung:** Übergangsrisiko beim Wechsel zwischen Entwicklungsständen. Für den erstmalig veröffentlichten Bootstrap-Stand kein eigener Blocker.

## ✅ Verifikation K163–K165

| Finding | Ergebnis |
|---|---|
| **K163** | `src/data-owner.ts:85–110`: Exklusive Anlage der nächsten Generation, erneute Prüfung des höchsten Anspruchs und Bereinigung ausschließlich niedrigerer Generationen nachvollziehbar umgesetzt. |
| **K164** | `src/index.ts:9893–9946, 12999–13000`: Ladefehler bleibt während der vollständigen Übernahme gesetzt. Parallele RPCs warten auf das Ergebnis. Der Regressionstest bestätigt den bytegenauen Erhalt von `agents.json` beim Memory-Lesefehler. |
| **K165** | `src/shared-instance.ts:31–39, 120, 151–182`: Ungültige Instanzen können keine neuen RPC- oder Tool-Aktionen ausführen. Ein fehlgeschlagener gemeinsamer Kern bleibt gegen erneute Initialisierung gesperrt. |
| **W178** | `src/index.ts:10552–10557, 10576–10584`: Fehlgeschlagene Aufrufe entfernen ihren Schlüssel; ausbleibende Rückmeldungen sind auf 200 Einträge begrenzt. |
| **W183** | `src/index.ts:3413, 3455, 11611`: Für die neu abgesicherten Löschpfade bestätigt. Restumfang siehe Warnung. |

## 🟡 Testhinweise

- `tests/review34.test.ts:418–561`: Die fünf neuen Tests decken die vorgesehenen Kernfälle ab. Die konkurrierende Sperrenübernahme wird über kontrollierte Eingriffe in `fs.link` simuliert.
- `tests/permissions.test.ts:549–566`: Eigene Regressionstests für die W178-Fehlerbereinigung und die Obergrenze von 200 Einträgen fehlen weiterhin.
- Den W183-Test auf Save und `newChat` erweitern.

## Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npm run check` | ✅ Erfolgreich |
| Oxlint und beide TypeScript-Prüfungen | ✅ |
| Vitest | ✅ 456/456 Tests in 37 Dateien |
| `npm run check:whitespace` | ✅ Alle 127 Dateien |
| Ungestagte Änderungen | Keine |
| Host-Smoke-Test | ✅ 11/11 laut Auftraggeber |
| Gegenproben K163–K165 und W183 | ✅ Laut Auftraggeber |
| Audit und beide Gitleaks-Scans | ✅ Laut Auftraggeber |
| Manueller Desktop-Klicktest | Offen |

Die bekannten Folgearbeiten W168–W171, W173, W174 und W181 bleiben entsprechend der vereinbarten Abgrenzung bestehen.

## Urteil

Die kritischen Fehlerabläufe des Fünfunddreißigstreviews sind nachvollziehbar geschlossen. Die lokale Quality-Chain ist vollständig grün. Die verbleibenden Warnungen sollten als Folgearbeit dokumentiert werden.

Die Freigabe gilt für den geprüften gestagten Bootstrap-Stand und den vereinbarten Reviewumfang.

Ich habe keine Projektdateien verändert, keinen Commit erstellt und nichts gepusht.

**Bootstrap-Commit freigegeben: Ja**
