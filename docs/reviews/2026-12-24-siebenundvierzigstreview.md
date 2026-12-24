# Siebenundvierzigstreview – GUI-Nachreview zu Review 46

**Stand:** 24.12.2026 · `feat/repair-export` · HEAD `25e9c24` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` bestanden – Lint, beide Typechecks und **526/526 Tests in 40 Dateien**.

## 1. Ergebnisse der bisherigen Findings

| Finding aus Review 46 | Ergebnis | Prüfung |
|---|---|---|
| K2 – Verspätete Antworten während einer Sperre | **Behoben** | `shownRefresh` schützt Erfolgs- und Fehlerpfad. Vor dem Routine-POST wird die aktuelle Sperre geprüft (`gui/init.ts:224–225, 241, 1025`). |
| Verbindungsfehler hebt bestätigte Sperre auf | **Behoben** | Sperre, ursprüngliche Meldung und Exportmöglichkeiten bleiben erhalten (`gui/init.ts:246–248`). |
| W3 – Doppelte Fehlermeldung nach Wiederherstellung | **Behoben** | Bereits angezeigte Ladefehler werden beim Routineaufruf nicht nochmals gesetzt. Erfolgreiches Laden entfernt entsprechende Meldungen (`gui/init.ts:233–236, 1019–1023`). |
| Geöffnete Editoren verdecken die Reparaturansicht | **Behoben** | `renderPanel()` behandelt die Sperre vor sämtlichen Editoransichten und erhält den bisherigen Zustand (`gui/init.ts:2185–2193`). |
| Geänderte Automations-ID oder Routine | **Behoben für den gemeldeten Ablauf** | Die aktuelle `get`-Antwort wird auf Automations-ID und Status geprüft. Fehlende oder geänderte Routinen verhindern den POST (`gui/init.ts:1016–1029`). |
| Hinweis – Grenzwerttest | **Behoben** | Exakt 20 MiB werden angeboten, ein Byte darüber wird sowohl bei der Auflistung als auch beim Einzelabruf abgewiesen (`tests/data-format.test.ts:268–276`). |

## 2. Merge-blockierende Befunde

**Keine.**

Die fünf ursprünglich beschriebenen Fehlerabläufe sind geschlossen. Für eine weiterhin bestätigte Datensperre habe ich keinen verbliebenen Schreibpfad in den geprüften Änderungen festgestellt.

## 3. Folgearbeit – nicht merge-blockierend

### Warnung – Eine alte Routineanfrage kann über eine abgeschlossene Sperre hinaus gültig bleiben

**`gui/init.ts:1018–1035, 230–236`**

**Ablauf:**

1. Eine Routineaktion wartet auf eine bereits gestartete `get`-Antwort.
2. Eine neue Listenanfrage bestätigt die Sperre.
3. Eine weitere erfolgreiche Listenanfrage hebt die Sperre wieder auf. Die Routine hat inzwischen eine andere Automations-ID.
4. Die ursprüngliche `get`-Antwort trifft verspätet mit der alten ID ein.
5. `state.blocked` ist wieder `false`. Der Vergleich erfolgt mit der ebenfalls alten Menüauswahl. Der POST kann deshalb noch an die frühere ID gehen.

Der bestehende Regressionstest gibt die verzögerte Antwort bereits während der aktiven Sperre frei.

**Empfehlung:** Bei jeder bestätigten Sperre eine Generation hochzählen und vor dem Routine-POST prüfen, ob sie seit Beginn der Aktion unverändert geblieben ist. Zusätzlich die aktuelle Routine aus `state.agents` berücksichtigen.

Dieser Randfall betrifft eine bereits wieder aufgehobene Sperre. Die geprüfte Schreibsperre während des Ladefehlers bleibt wirksam.

### Hinweis – Der Editor-Test prüft keine tatsächlich eingegebenen Entwurfsdaten

**`tests/gui-plugin.test.ts:1276–1294`, `gui/init.ts:394–398`**

„Neuer Agent“ öffnet zunächst die Vorlagenauswahl. Der Test speichert deren Darstellung in `editor` und vergleicht sie nach der Wiederherstellung. Ein Eingabefeld wird dabei nie verändert.

Die Implementierung erhält den Editorzustand nach der Codeprüfung korrekt. Der Test würde allerdings einen späteren Verlust eingegebener Texte nicht zuverlässig erkennen.

**Empfehlung:** Über „Details“ einen vorhandenen Agenten öffnen, den Namen mit `SetText()` ändern und nach Sperre und Wiederherstellung den eingegebenen Wert prüfen. Entsprechend einen Teameditor abdecken.

### Hinweis – Reparaturansicht bei geringer Panelhöhe

**`gui/init.ts:948–968, 1713, 2189`**

Die bisherige Liste besitzt einen scrollbaren Inhaltsbereich. Die vorgeschaltete Reparaturansicht besitzt keinen eigenen `scrollY`-Container.

Bei langen Fehlermeldungen, geringer Fensterhöhe und zwei Exportbuttons besteht das Risiko, dass Bedienelemente außerhalb des sichtbaren Bereichs liegen.

**Empfehlung:** Der Reparaturansicht einen scrollbaren Inhaltsbereich geben und das Verhalten bei kleiner Panelhöhe im Desktop-Host prüfen. Das tatsächliche Abschneiden konnte ich ohne Desktop-Klicktest nicht bestätigen.

## 4. Tests und Dokumentation

Positiv geprüft:

- Bytegleicher Export, Speicherfehler und Dialogabbruch.
- Erhalt einer bestätigten Sperre bei Verbindungsverlust.
- Verspätete Listen- und Routineantworten während der Sperre.
- Wiederherstellung ohne alte oder doppelte Fehlermeldungen.
- Tabwechsel nach einem erstmaligen Verbindungsfehler.
- Fehlende Routine, geänderte Automations-ID und geänderter Status.
- Größenbegrenzung einschließlich des ersten unzulässigen Bytes.
- Deutsche und englische Übersetzungen der neuen Routinemeldung.

`STATUS.md:32` nennt korrekt 526 Tests in 40 Dateien. Die Zusammenfassung in `STATUS.md:265` entspricht dem geprüften Stand; das Ergebnis dieses Nachreviews kann ergänzt werden.

## 5. Goal 1

**Erfüllt.**

Die Abnahmekriterien aus `PLAN.md:269–277` sind im geprüften Gesamtstand erfüllt. Die bereits freigegebene Migration bleibt unverändert. Der Reparaturpfad bietet verständliche Fehlermeldungen, bytegleichen Rohdatei-Export und Schutz vor Schreibvorgängen während der bestätigten Sperre.

Die genannten Folgearbeiten stehen dem Abschluss von Goal 1 nicht entgegen.

## 6. Merge-Urteil

**Merge-Freigabe für `25e9c24` erteilt.**

- Keine kritischen Befunde.
- Keine merge-blockierenden Warnungen.
- Eine nicht blockierende Warnung und zwei Hinweise als Folgearbeit.
- Lokale Quality-Chain vollständig grün.

Die Freigabe gilt für den geprüften Commit. Die vorgeschriebenen Push- und CI-Prüfungen bleiben erforderlich.

Ausschließlich lesend geprüft, ohne Git-Diffs, Repository-Änderungen oder manuellen Desktop-Klicktest.
