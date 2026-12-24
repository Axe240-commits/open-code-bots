# Review 51 – Nachreview der Laufhistorie

**Stand:** 24.12.2026 · `feat/run-history` · HEAD `558898f` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt und bestanden. Lint, beide Typechecks und **589/589 Tests in 41 Dateien** sind grün.

**Host-Smoke-Test:** Laut Hauptagent bestanden.

## 1. Einzelprüfung der Befunde aus Review 50

| Befund | Ergebnis | Beleg |
|---|---|---|
| K166 – Eigentumsverlust | 🔴 **Teilweise offen** | Die beiden gemeldeten Abläufe sind korrigiert. Bei zuvor regulär durch `sync()` abgeschlossenen Läufen kann weiterhin ein fremdes Ende übernommen werden. `src/run-history.ts:285–286, 332–355` |
| K172 – Eingereihte Schreibvorgänge beim Schließen | ✅ **Behoben** | Der Timeout begrenzt ausschließlich Hostanfragen. Die Historienqueue einschließlich ihrer Schreibvorgänge wird vollständig abgewartet. `src/run-history.ts:209–225, 527–534`; `src/index.ts:13289–13293` |
| W199 – Manuelle Vormerkung nach Wiederverbindung | ✅ **Gemeldeter Ablauf behoben** | Der Abgleich stellt den Aktivitätszustand wieder her und berücksichtigt inzwischen eingetroffene Events. `src/run-history.ts:382–385, 498–500, 513–519`; `tests/run-history.test.ts:762–774` |
| W206 – Delegationsverbrauch bei gleichzeitigem Abgleich | 🟠 **Teilweise offen** | Fehlender Verbrauch wird ergänzt. Ein bereits gespeicherter Zwischenstand verhindert weiterhin die Übernahme des vollständigen Endstands. `src/run-history.ts:365–369, 465–472` |
| W207 – Nachträge vor Aufzeichnungsbeginn | ✅ **Behoben** | Neue Delegationsnachträge prüfen `busy` gegen `since`. `src/run-history.ts:459–463`; `tests/run-history.test.ts:776–781` |
| H112 – Größenbegrenzung der Konfliktprüfung | ✅ **Behoben** | Beide Konfliktprüfungen verwenden für `runs.json` die 20-MiB-Grenze. `src/index.ts:4705–4719, 4730–4737` |
| H113 – Semantische Validierung und Tests | ✅ **Behoben** | Negative Werte für `since` werden abgewiesen. Die Testtabelle enthält die vier geforderten zusätzlichen Fälle. `src/run-history.ts:119–155`; `tests/run-history.test.ts:459–480` |
| H114 – Dokumentation zum Delegationsverbrauch | ✅ **Behoben** | Die Ausnahme für Teilaufgaben ist ausdrücklich beschrieben. `docs/DATA-FORMAT.md:35–37` |

## 2. Vor dem Merge zu beheben

### 🔴 K166 – Ein fremdes Ende kann einen bereits abgeschlossenen eigenen Lauf verändern

**`src/run-history.ts:241–244, 285–286, 324–355, 387–390`**

Die neue Unterscheidung zwischen regulär verpassten Abschlüssen und einem erkannten Eigentumsverlust funktioniert für die beiden neuen Regressionstests.

Eine weitere Reihenfolge bleibt offen:

1. Agent A besitzt einen Lauf, dessen Ende während einer Abo-Unterbrechung verpasst wurde.
2. `sync()` bestätigt den Besitzer und schließt den Lauf mit `succeeded` ab. `finishUnseen()` hinterlegt seine ID in `incomplete`.
3. Anschließend gehört die Session einem anderen Agenten.
4. Das neue Start-Event wird wegen der fehlenden Eigentumsbestätigung korrekt verworfen.
5. Beim nachfolgenden Fehler-Event findet `onEnded()` den zuvor abgeschlossenen Lauf von A.
6. `lost()` greift ausschließlich bei laufenden Einträgen. Die Anlage eines neuen Laufs scheitert an `confirmed()`.
7. Wegen `incomplete.has(run.id)` erlaubt Zeile 345 trotzdem die Aktualisierung des alten Eintrags.

**Folge:** Der ursprünglich erfolgreiche Lauf von A erhält das fremde Ergebnis `failed` und gegebenenfalls die fremde Fehlerart. Seine bisherige Endzeit bleibt dabei sogar erhalten.

Der neue Test in `tests/run-history.test.ts:699–711` behandelt einen Eigentumswechsel **vor** dem Abschluss durch `sync()`. Hier findet der Wechsel anschließend statt.

**Fix:** Vor der Ergänzung bereits abgeschlossener Einträge ebenfalls die Eigentumsbestätigung des gespeicherten Besitzers prüfen, sofern die Session lesbar ist. Zeigt `busy` eindeutig einen anderen Lauf und lässt sich dieser nicht bestätigen, darf das Ereignis keinen früheren Lauf verändern.

**Regressionstest:** Eigener Lauf → erfolgreicher Abschluss durch `sync()` → Eigentumswechsel → fremder Start und fremdes Fehler-Event. Der bisherige Eintrag muss vollständig unverändert bleiben.

---

### 🟠 W206 – Ein vorhandener Zwischenstand verhindert die Übernahme des vollständigen Delegationsverbrauchs

**`src/run-history.ts:227–233, 365–369, 465–472, 485–491`**
**`tests/run-history.test.ts:749–760`**

Der neue Test beginnt ohne zwischenzeitlich eingetroffene Verbrauchsdaten. Die Korrektur funktioniert für diesen Fall.

Im normalen Betrieb können allerdings vor dem Ende bereits `session.usage.updated`-Events vorliegen.

**Auslöser:**

1. Eine Delegation startet.
2. Ein Verbrauchs-Event meldet einen Zwischenstand von 200 Tokens.
3. Das Abo wird unterbrochen.
4. Die Bereinigung liest vor dem Löschen den vollständigen Endstand von 700 Tokens.
5. Der davor eingereihte Abgleich findet die Session bereits gelöscht und schließt den Lauf mit den zwischengespeicherten 200 Tokens ab.
6. `observe()` verarbeitet anschließend den bestätigten Endstand.

Die neue Bedingung in Zeile 468 lautet:

```ts
if (known.length === 1 && !run.usage && total) change.usage = total;
```

Da `run.usage` bereits ein Objekt mit 200 Tokens enthält, wird der Endstand verworfen.

**Folge:** Die Historie zeigt dauerhaft 200 statt 700 Tokens. Dasselbe gilt für die Kosten. Nach dem Löschen der Session steht der vollständige Stand nicht mehr zur Verfügung.

Besonders problematisch ist, dass ein unvollständiger Verbrauch als bekannter Verbrauch ausgewiesen wird.

**Fix:** Bei einer bestätigten Delegation mit genau einem passenden Lauf den vollständigen Endstand gegenüber einem früheren Zwischenstand bevorzugen. Dabei Besitzer und Laufidentität vor der Aktualisierung prüfen.

**Regressionstest:** Den vorhandenen W206-Test um ein Verbrauchs-Event mit 200 Tokens vor dem Abgleich ergänzen. Erwartet werden anschließend weiterhin 700 Tokens.

---

### 🟠 W208 – Ein bereits empfangenes Ende geht verloren, wenn der Abgleich den nächsten Lauf sieht

**`src/run-history.ts:324–345, 402–411, 506–521`**

Dieser Fehler entsteht durch die neue Einschränkung der nachträglichen Ergänzung auf `incomplete`.

**Auslöser:**

1. Lauf A ist bereits als offen gespeichert.
2. Nach einer Wiederverbindung wird `sync()` eingereiht.
3. Während der Abgleich noch wartet, endet A. Das Fehler-Event wird mit den verfügbaren Sessiondaten entgegengenommen.
4. Kurz darauf startet Lauf B derselben Session.
5. Der Abgleich erreicht die Session und sieht bereits den Start von B.
6. In Zeile 404 wird A mit `finish()` als `unknown` abgeschlossen.
7. B wird eingetragen.
8. Das wartende Ende-Event von A wird verarbeitet. Anhand seines Zeitstempels findet es korrekt A.
9. Zeile 345 verwirft das Ereignis, weil A bereits abgeschlossen ist und seine ID nicht in `incomplete` steht.

Der entscheidende Unterschied liegt zwischen den beiden Stellen:

```ts
// onStarted(), Zeile 313
finishUnseen(open, { outcome: "unknown", ended: null }, base);
```

```ts
// syncSession(), Zeile 404
finish(open, { outcome: "unknown", ended: null }, null);
```

Im zweiten Fall fehlt die Kennzeichnung, dass ein Ende noch eintreffen kann.

**Folge:** Ein tatsächlich empfangenes Ergebnis einschließlich Endzeit und Fehlerart geht verloren. Auch ein rechtzeitig ermittelter Verbrauch kann nicht mehr rekonstruiert werden, weil `finish()` den Anfangsstand entfernt.

Dieser Ablauf ist bei einer Wiederverbindung und schnell aufeinanderfolgenden Läufen erreichbar. Er unterscheidet sich von der dokumentierten Einschränkung für vollständig verpasste Ereignisse: Das Ende von A wurde bereits empfangen.

**Fix:** Auch bei Ablösung durch einen neueren Lauf im Abgleich den vorherigen Lauf als ergänzbar kennzeichnen. Den für eine spätere Verbrauchsberechnung erforderlichen Anfangsstand vorübergehend erhalten. Geschützte Abschlüsse wegen Eigentumsverlust müssen weiterhin gesperrt bleiben.

**Regressionstest:** Offener Lauf A → verzögerter Abgleich → Fehler-Event A mit gültigem Endstand → Start B → Abgleich sieht B → Queue abarbeiten. A muss mit seinem tatsächlichen Ergebnis und B als eigener Lauf erscheinen.

## 3. Folgepunkte ohne Merge-Blockade

### 🟡 H115 – `touched` sammelt Session-IDs über die gesamte Abo-Laufzeit

**`src/run-history.ts:182–183, 382–385, 498, 513–519`**

`touched` wird bei jedem Start- und Ende-Event erweitert und erst beim nächsten `sync()` ersetzt.

Bei einem dauerhaft stabilen Event-Strom bleiben damit auch die IDs längst gelöschter Delegations-Sessions im Speicher. Die Begrenzung auf 500 Historieneinträge gilt für diese Menge nicht.

**Empfehlung:** Die Menge auf die tatsächliche Dauer eines laufenden Abgleichs begrenzen oder nach dessen Abschluss freigeben. Bei mehreren bereits angeforderten Abgleichen sollte jede Ausführung ihren eigenen Ereignisstand berücksichtigen.

Das Wachstum hängt von der Anzahl unterschiedlicher Sessions ab. Für den aktuellen Funktionsumfang genügt ein Folgepunkt.

### 🟡 H116 – Die Größenprüfung ist ergänzt, eine direkte Gegenprobe fehlt

**`src/index.ts:4707–4719`; `tests/run-history.test.ts:679–695`**

Die bestehende W204-Gegenprobe prüft die Größe des neu zu schreibenden Inhalts. W205 prüft den Austausch gegen eine Named Pipe.

Der neue Fall einer zunächst gültigen und später von außen durch eine übergroße reguläre Datei ersetzten `runs.json` wird noch nicht ausdrücklich getestet.

**Empfehlung:** Diesen Fall ergänzen und prüfen, dass der externe Inhalt erhalten bleibt und die Historie im Speicher weiterarbeitet.

Der vorhandene Symlinkschutz arbeitet weiterhin über die vorgelagerte Pfadprüfung in `src/index.ts:61–87`. Eine zusätzliche Absicherung beim Öffnen mit `O_NOFOLLOW` bleibt als mögliche Härtung bestehen.

### 🟡 H117 – Negativer Aufzeichnungsbeginn ohne eigenen Regressionstest

**`src/run-history.ts:155`; `tests/run-history.test.ts:459–480`**

Die Prüfung von `since` ist korrekt ergänzt. Die neue Testtabelle prüft negative Startzeiten einzelner Läufe. Ein negativer Aufzeichnungsbeginn auf Dateiebene fehlt noch als eigenständige Gegenprobe.

**Empfehlung:** Eine Datei mit `since: -1` laden und kontrollieren, dass sie unverändert bleibt.

## 4. Schließen und Wiederöffnen

Die Korrektur von K172 ist überzeugend umgesetzt.

- `ask()` erfasst ausstehende Hostanfragen.
- Nach Ablauf der Wartezeit werden ausschließlich diese Anfragen aufgegeben.
- `readSession()` und `findTrigger()` behandeln ausbleibende Antworten.
- `close()` wartet weiterhin auf die bereits eingereihte Arbeit einschließlich der Dateischreibvorgänge.
- Erst anschließend setzt der Kern `runsReleased`.
- `sharedSetup()` gibt das Datenverzeichnis nach Abschluss von `dispose()` frei.

Geprüft in `src/run-history.ts:209–225, 253–260, 527–534`, `src/index.ts:7212–7218, 13289–13294` und `src/shared-instance.ts:170–196`.

Die neuen Tests in `tests/run-history.test.ts:724–747` decken sowohl den über drei Sekunden verzögerten Dateiersatz als auch den nicht mehr antwortenden Host ab.

**Für K172 habe ich keinen weiteren Merge-Blocker festgestellt.**

## 5. Qualität und Dokumentation

| Prüfung | Ergebnis |
|---|---|
| Branch und Arbeitsbaum | `feat/run-history`, sauber |
| Lint | Bestanden |
| Server-Typecheck | Bestanden |
| GUI-Typecheck | Bestanden |
| Vitest | **589/589 bestanden** |
| Host-Smoke-Test | Laut Hauptagent bestanden |
| `STATUS.md:32` | Teststatistik korrekt |
| `STATUS.md:266` | Fehlende Hostprüfung der Delegationen korrekt ausgewiesen |
| `docs/DATA-FORMAT.md:31–39` | Aufzeichnungsbeginn und Delegationsausnahme aktualisiert |
| `PLAN.md:290–291` | Umsetzung vorhanden; die verbleibenden Zuordnungs- und Verbrauchsfehler betreffen weiterhin diese beiden Punkte |

Die zusätzlichen Fehlerabläufe sind aus dem Code hergeleitet. Eine unabhängige In-Memory-Gegenprobe wurde vom Review-Preset abgewiesen. Die reguläre Quality-Chain konnte ich vollständig ausführen.

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

## 6. Merge-Urteil

Vor dem Merge müssen drei Punkte geschlossen werden:

1. **K166:** Bereits durch den Abgleich abgeschlossene Läufe vor fremden Ende-Events schützen.
2. **W206:** Vollständige Delegationswerte gegenüber vorhandenen Zwischenständen bevorzugen.
3. **W208:** Bereits empfangene Abschlüsse bei einem überholenden Abgleich erhalten.

H115 bis H117 können als Folgepunkte weitergeführt werden.

**Merge-Freigabe für `558898f`: Nein.**

---

## Umgang mit den Befunden (Hauptagent)

| Befund | Ergebnis |
|---|---|
| K166 | Behoben: Ein abgeschlossener Lauf wird nur ergänzt, wenn Besitzer und Endzeit passen |
| W206 | Behoben: Der vor dem Löschen gelesene Endstand ersetzt einen Zwischenstand; ohne ihn bleibt der Verbrauch unbekannt |
| W208 | Behoben: Auch ein vom nächsten Lauf abgelöster Lauf bleibt ergänzbar, samt Anfangsstand |
| H115 | Behoben: Die Menge lebt nur so lange wie der jeweilige Abgleich |
| H116, H117 | Tests ergänzt |

Weil alle Befunde seit Review 48 Reihenfolgen betreffen, spielt ein Zufallstest („any order of events“) Läufe, Verbrauch, Unterbrechungen, langsame Antworten, Besitzwechsel und Löschungen gegen einen simulierten Host durch: Die Historie darf etwas nicht wissen, aber nichts Falsches behaupten, und bei bestehender Verbindung fehlt kein Lauf. Er hat zwei weitere Fehler gefunden (Ende zwischen zwei Abgleichen, Bereinigung vor dem Abgleich); beide sind behoben. Einmalig mit je 2000 Abläufen pro Betriebsart ausgeführt, regulär mit 150 (`RUN_HISTORY_SEEDS`).

Zu K166, W206 und W208 ist geprüft, dass ein Test ohne die Korrektur fehlschlägt.
