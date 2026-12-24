# Review 56 – Nachreview der Laufhistorie

**Stand:** 24.12.2026 · `feat/run-history` · HEAD `5b7a8cc` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt und bestanden. Lint, beide Typechecks und **610/610 Tests in 41 Dateien** sind grün.

**Host-Smoke-Test:** Laut Hauptagent bestanden.

## 1. Einzelprüfung der Befunde aus Review 55

| Befund | Ergebnis | Beleg |
|---|---|---|
| W213 – Gleichzeitigkeit von Knopfdruck und Laufende | ✅ **Behoben** | `src/run-history.ts:256–267, 597–604`; `tests/run-history.test.ts:979–990` |
| H125 – Zeitabhängiger Integrationstest | 🟡 **Deutlich entschärft, Restabhängigkeit vorhanden** | `tests/run-history.test.ts:101–114` |
| H126 – Leere Einträge nach fehlgeschlagenem Promptversand | ✅ **Behoben** | `src/run-history.ts:525–530`; `tests/run-history.test.ts:498–511, 992–1001` |

## 2. Bewertung der Korrekturen

### W213 – Gleichzeitigkeit von Knopfdruck und Laufende

Die neue Behandlung der Vormerkungen berücksichtigt die zeitliche Mehrdeutigkeit korrekt:

```ts
const waiting = (expected.get(sessionID) ?? []).filter(
  (prompt) => prompt.during !== connection || prompt.time >= created
);
for (const prompt of waiting)
  if (prompt.during === connection)
    prompt.joins = prompt.time === created;
```

Für Vormerkungen derselben Verbindung ergibt sich damit:

| Zeitpunkt des Knopfdrucks | Behandlung beim Ende-Event |
|---|---|
| Vor dem Ende | Vormerkung entfernen |
| Genau beim Ende | Vormerkung behalten, `joins: true` |
| Nach dem Ende | Vormerkung behalten, `joins: false` |

Die Kombination mit `takeExpected()` ist entscheidend. Eine zeitgleiche Vormerkung bleibt vorhanden und verhindert dadurch eine unbegründete Zuordnung als `chat`. Gleichzeitig verhindert `joins: true` die unbegründete Zuordnung als `manual`.

Der nächste Lauf erhält somit `trigger: null`, sofern keine weitere eindeutige Vormerkung oder bestätigte Routine vorliegt.

Der Regressionstest in `tests/run-history.test.ts:979–990` bildet den gemeldeten Ablauf unmittelbar nach:

- Beginn von A bei `T − 5`.
- Knopfdruck und Ende von A bei `T`.
- Beginn von B bei `T + 2`.
- Erwartete Auslöser in umgekehrter zeitlicher Reihenfolge: `[null, "chat"]`.

Das entspricht der dokumentierten Bedeutung von `trigger: null` in `docs/DATA-FORMAT.md:38`.

**W213 ist vollständig behoben.**

### Abgleich mit dem gemessenen Hostverhalten

**`docs/OPENCODE-API.md:78–90`**

Die ergänzte Hostmessung liefert eine bessere Grundlage für die zeitliche Zuordnung:

- `created` des Start-Events entspricht `time.busy`.
- `created` des Ende-Events entspricht `time.idle`.
- Der kürzeste beobachtete Abstand zum nächsten Lauf betrug zwei Millisekunden.
- Die Eventzustellung kann zeitversetzt erfolgen.
- Mehrere Prompts können einem gemeinsamen Lauf angehören.

Die Korrektur nutzt die Ereigniszeitpunkte und berücksichtigt die verspätete Zustellung. Sie setzt dabei keinen festen Mindestabstand von zwei Millisekunden im Produktionscode voraus.

Das ist angemessen, weil der gemessene Mindestabstand aus vier Läufen keine allgemeine Hostgarantie darstellt.

### H126 – Aufräumen fehlgeschlagener Vormerkungen

**`src/run-history.ts:525–530`**

```ts
unexpect(sessionID: string): void {
  const prompts = expected.get(sessionID);
  prompts?.pop();
  if (prompts?.length === 0) expected.delete(sessionID);
}
```

Die Umsetzung entfernt den leeren Map-Eintrag zuverlässig.

Der neue Test prüft zusätzlich, dass nach zwei Vormerkungen und einem fehlgeschlagenen Versand die vorherige Vormerkung erhalten bleibt. Der bestehende W199-Test kontrolliert den Fall einer einzelnen zurückgenommenen Vormerkung.

Die bestehende Serialisierung des Promptversands über `withLock()` unterstützt die Verwendung von `pop()`.

**H126 ist behoben.**

## 3. Suche nach neuen Fehlern

Ich habe die geänderte Behandlung insbesondere gegen folgende Abläufe geprüft:

| Ablauf | Bewertung |
|---|---|
| Verspätetes Start-Event eines früher begonnenen Chatlaufs | Korrekt |
| Gleichzeitigkeit von Knopfdruck und Start | Unbekannter Auslöser zulässig |
| Gleichzeitigkeit von Knopfdruck und vorherigem Ende | Unbekannter Auslöser korrekt |
| Knopfdruck nach dem tatsächlichen Ende vor dessen Zustellung | Vormerkung bleibt erhalten |
| Mehrere wartende Knopfdrücke | Getrennte Verarbeitung |
| Fehlgeschlagener zweiter Promptversand | Erste Vormerkung bleibt erhalten |
| Vormerkung aus einer früheren Verbindung | Keine unbegründete manuelle Bestätigung |
| Bestätigte Routine bei gleichzeitig vorhandener Vormerkung | Routine hat Vorrang |
| Erneute Auslöserprüfung beim Abschluss | Ursprüngliche Unsicherheit bleibt erhalten |

Insbesondere führt die erneute Prüfung in `src/run-history.ts:424–429` bei einem zuvor unbekannten Auslöser nicht nachträglich zu einer unbegründeten Chatzuordnung. `beganAs` erhält den unbekannten Zustand.

**Ich habe gegenüber dem gemessenen Hostverhalten keinen neuen Fehler festgestellt, der vor dem Merge behoben werden muss. Ebenso keinen durch diese Änderungen verursachten Datenverlust.**

## 4. Bewertung des erweiterten Zufallstests

**`tests/run-history.test.ts:1022–1217`**

Der Zufallstest berücksichtigt jetzt auch die zeitlichen Grenzen, die im vorherigen Review gefehlt haben.

| Gegenprobe | Ergebnis |
|---|---|
| Verzögerte Zustellung bei unverändertem Ereigniszeitpunkt | ✅ |
| Verlust unterwegs befindlicher Events bei Unterbrechung | ✅ |
| Unmittelbar aufeinanderfolgende Läufe | ✅ |
| Knopfdruck in derselben Millisekunde wie das Laufende | ✅ |
| Beitritt eines Knopfdrucks zum gerade endenden Lauf | ✅ |
| Vergleich aller sechs Verbrauchsbestandteile | ✅ |
| Ausschließlich tatsächlicher Auslöser oder `null` | ✅ |
| Vollständigkeit bei bestehender Verbindung vor dem letzten Abgleich | ✅ |

### Besonders relevant für W213

In `tests/run-history.test.ts:1094–1108` kann eine manuelle Vormerkung jetzt unmittelbar zum vorherigen Ende entstehen.

In `tests/run-history.test.ts:1133–1141` kann außerdem ein beitretender Auftrag mit `finishRun(true)` in derselben Millisekunde wie das Ende des bestehenden Laufs auftreten.

Damit werden beide tatsächlichen Bedeutungen derselben zeitlichen Konstellation berücksichtigt.

Die entscheidende Prüfung bleibt uneingeschränkt:

```ts
expect([real!.trigger, null], `trigger: ${context}`).toContain(run.trigger);
```

Der Zufallstest akzeptiert somit keine Verwechslung zwischen `manual` und `chat`.

Die reguläre Ausführung mit 150 Abläufen je Betriebsart habe ich über `npm run check` selbst ausgeführt. Die zusätzlichen **20.000 Abläufe je Betriebsart** sind laut Bearbeitungsübersicht des Hauptagenten bestanden. Diese umfangreiche Ausführung habe ich nicht unabhängig wiederholt.

## 5. Folgepunkte ohne Merge-Blockade

### 🟡 H125 – Integrationstest besitzt weiterhin eine feste Zeitreserve

**`tests/run-history.test.ts:43–45, 101–114`**

Die bisherige Zeitreserve von fünf Millisekunden wurde erheblich vergrößert. Die simulierten Nachrichten erhalten nun ebenfalls passende Zeitstempel.

Allerdings wird weiterhin vor dem RPC der Zeitpunkt festgelegt:

```ts
const at = Date.now();
```

Der simulierte Laufbeginn liegt anschließend bei `at + 1000`. Das Start-Event erhält durch den Testhelfer weitere fünf Millisekunden.

Sollte die tatsächliche Vormerkung erst mindestens 1.005 Millisekunden nach Ermittlung von `at` erfolgen, bleibt ein zeitabhängiger Testfehler möglich.

Das Risiko ist für den vorliegenden Mock-Test deutlich reduziert. Es betrifft ausschließlich die Stabilität des Tests.

**Empfehlung:** Bei Gelegenheit eine kontrollierte Uhr verwenden oder den simulierten Startzeitpunkt unmittelbar nach dem erfolgreichen RPC festlegen.

### 🟡 H123 – Verbleibende Erweiterungen des Zufallstests

Die bereits dokumentierten Folgepunkte bleiben bestehen:

- mehrere gleichzeitig aktive Sessions;
- Neustart innerhalb der Simulation;
- dauerhaft ausstehende Hostantworten;
- Kosten mit Nachkommastellen;
- verbindliche Prüfung eines geschriebenen Dateiinhalts.

Die neuen zeitlichen Gegenproben schließen die für W213 relevante Lücke.

### 🟡 H124 – Hostnachweis bei Verbrauch vor dem Absturz

Der positive Zwischenverbrauch vor einem Absturz im allerersten Lauf bleibt als ergänzende Hostmessung offen. Die entsprechende Verbrauchsberechnung ist bereits durch den vorhandenen Vitest-Test abgesichert.

## 6. Qualität und Dokumentation

| Prüfung | Ergebnis |
|---|---|
| Branch und Arbeitsbaum | `feat/run-history`, sauber |
| Geprüfter Commit | `5b7a8cc` |
| Lint | Bestanden |
| Server-Typecheck | Bestanden |
| GUI-Typecheck | Bestanden |
| Vitest | **610/610 bestanden** |
| Regulärer Zufallstest | Bestanden |
| 20.000 Abläufe je Betriebsart | Laut Hauptagent bestanden |
| Host-Smoke-Test | Laut Hauptagent bestanden |
| `STATUS.md:32` | Teststatistik korrekt |
| `PLAN.md:290–291` | Implementierter Teilumfang vorhanden |
| `docs/OPENCODE-API.md:90` | Neue Hostmessung dokumentiert |
| `docs/DATA-FORMAT.md:38` | Unbekannter Auslöser dokumentiert |

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

## 7. Merge-Urteil

W213 und H126 sind behoben. H125 wurde ausreichend entschärft; die verbleibende Zeitabhängigkeit ist ein Folgepunkt zur Teststabilität.

Die geänderte Zuordnung behandelt die untersuchten mehrdeutigen Zeitpunkte mit einem zulässigen unbekannten Auslöser. Die erweiterten Regressionstests und der Zufallstest unterstützen dieses Verhalten.

**Keine kritischen oder wichtigen offenen Findings im geprüften Änderungsumfang.**

H123, H124 und der Restpunkt zu H125 können nachgelagert bearbeitet werden. Die vorgeschriebenen weiteren Push- und CI-Prüfungen bleiben bestehen.

**Merge-Freigabe für `5b7a8cc`: Ja.**
