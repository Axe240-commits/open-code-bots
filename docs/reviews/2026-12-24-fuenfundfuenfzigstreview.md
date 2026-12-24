# Review 55 – Nachreview der Laufhistorie

**Stand:** 24.12.2026 · `feat/run-history` · HEAD `d88c2b8` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt und bestanden. Lint, beide Typechecks und **608/608 Tests in 41 Dateien** sind grün.

**Host-Smoke-Test:** Laut Hauptagent bestanden.

## 1. Einzelprüfung der bisherigen Befunde

| Befund | Ergebnis | Beleg |
|---|---|---|
| W212 – Späterer Knopfdruck wird einem früheren Lauf zugerechnet | ✅ **Behoben** | `src/run-history.ts:256–267`; `tests/run-history.test.ts:974–988` |
| H123 – Zufallstest erweitern | 🟡 **Teilweise erledigt** | Verzögerte Zustellung und Verlust unterwegs befindlicher Events werden simuliert. `tests/run-history.test.ts:1056–1077, 1111–1118` |
| H124 – Hostnachweis bei Verbrauch vor dem Absturz | 🟡 **Kommentar korrigiert, Messung offen** | `scripts/host-smoke.mjs:394, 407–413` |

### W212 – Bewertung der Korrektur

Die gerichtete Zeitprüfung ist korrekt umgesetzt.

`takeExpected()` trennt die Vormerkungen anhand des tatsächlichen Startzeitpunkts:

- Spätere Knopfdrücke können den laufenden Auftrag nicht mehr als manuell kennzeichnen.
- Bei identischem Zeitstempel bleibt die Zuordnung unbekannt, sofern keine weitere eindeutige Vormerkung vorliegt.
- Mehrere Knopfdrücke werden getrennt gespeichert. Eine spätere Vormerkung überschreibt die frühere nicht mehr.
- Vormerkungen aus einer anderen Verbindung bestätigen keinen manuellen Start.

Die beiden gezielten Regressionstests prüfen sowohl den ursprünglichen Fehler mit zwei Millisekunden Abstand als auch den Gleichstand. Sie kontrollieren zusätzlich den Auslöser des nachfolgenden Laufs.

**Der konkret gemeldete Ablauf aus W212 ist behoben.**

### `expect()` und `unexpect()`

**`src/run-history.ts:519–526`; `src/index.ts:4658–4665, 7256–7263, 12472–12509, 13162–13171`**

Die Umstellung auf mehrere Vormerkungen ist mit der derzeitigen Aufrufstruktur vereinbar.

`unexpect()` entfernt mit `pop()` die jüngste Vormerkung. Die Agenten- und Team-RPCs laufen über dieselbe Warteschlange `withLock()`. Dadurch kann während eines noch nicht abgeschlossenen Promptversands kein weiterer dieser RPCs eine jüngere Vormerkung setzen.

Für diese bestehende Serialisierung habe ich keinen neuen Fehler durch `pop()` festgestellt.

## 2. Vor dem Merge zu beheben

### 🟠 W213 – Bei gleicher Millisekunde am Laufende kann ein manueller Folgelauf als Chat gespeichert werden

**`src/run-history.ts:256–267, 520–523, 593–600`**
**`src/index.ts:7256–7263`**
**`docs/OPENCODE-API.md:83, 88–90`**

Die Korrektur behandelt die zeitliche Mehrdeutigkeit beim Start eines Laufs. Bei der Verarbeitung seines Vorgängerendes besteht dieselbe Mehrdeutigkeit weiterhin.

Entscheidend ist diese Bedingung:

```ts
const waiting = (expected.get(sessionID) ?? []).filter(
  (prompt) => prompt.during !== connection || prompt.time > created
);
```

Eine Vormerkung mit `prompt.time === created` wird innerhalb derselben Verbindung entfernt. Damit gilt sie als Auftrag, der dem vorherigen Lauf beigetreten ist.

Das lässt sich bei Millisekundenauflösung nicht sicher feststellen.

**Erreichbarer Ablauf bei durchgängiger Verbindung:**

1. Lauf A eines Agenten ohne Routine ist aktiv.
2. Der Host beendet A und erzeugt das Ende-Event zum Zeitpunkt `T`.
3. Noch vor der Zustellung dieses Events setzt das Plugin in derselben Millisekunde eine manuelle Vormerkung für einen neuen Auftrag.
4. Der Host nimmt den Auftrag nach Abschluss von A entgegen und startet deshalb einen eigenständigen Lauf B.
5. Das Ende-Event von A wird mit `created = T` verarbeitet.
6. Zeile 597 entfernt die Vormerkung, weil `prompt.time > created` bei Gleichheit falsch ist.
7. Das Start-Event von B trifft mit `created = T + 2` ein.
8. `takeExpected()` findet keine Vormerkung und liefert `chat`.
9. `findTrigger()` übernimmt diesen Auslöser dauerhaft.

| Wert | Ergebnis |
|---|---|
| Tatsächlicher Auslöser B | `manual` |
| Gespeicherter Auslöser B | `chat` |
| Zulässige Ergebnisse | `manual` oder `null` |

Dieser Ablauf setzt weder einen Verbindungsabbruch noch einen ungewöhnlichen Sessionzustand voraus. Die dokumentierte zeitversetzte Eventzustellung und die Millisekundenauflösung reichen aus.

Die konkrete Überschneidung wurde aus dem Code hergeleitet und nicht separat am echten Host reproduziert.

**Einordnung:** Die Gleichheitsbehandlung am Ende bestand bereits sinngemäß vor der aktuellen Änderung. Sie ist eine verbleibende Lücke der jetzt überarbeiteten zeitlichen Zuordnung.

**Fix:** Bei Gleichheit zwischen Ende-Event und Vormerkung die Unsicherheit bis zum nächsten Start erhalten. Die Vormerkung darf dann weder einen manuellen Start sicher bestätigen noch vollständig verschwinden und dadurch automatisch `chat` ergeben.

Ein bloßer Austausch von `>` gegen `>=` genügt nicht: Zeile 598 würde die erhaltene Vormerkung anschließend mit `joins = false` als eindeutigen Kandidaten für einen manuellen Start behandeln.

**Regressionstests:**

- A endet bei `T` → Vormerkung bei `T` → verspätete Zustellung des Endes → eigenständiger manueller Lauf B.
- Vormerkung bei `T` tritt A noch bei → A endet bei `T` → gewöhnlicher Chatlauf B.

Für beide zeitlich nicht sicher unterscheidbaren Fälle ist `trigger: null` zulässig. Eine jeweils falsche bestätigte Kategorie muss ausgeschlossen werden.

## 3. Bewertung des erweiterten Zufallstests

**`tests/run-history.test.ts:994–1182`**

Die neue Simulation bildet die verspätete Eventzustellung wesentlich besser ab.

| Gegenprobe | Bewertung |
|---|---|
| Verzögerte Zustellung von Start-, Verbrauchs- und Ende-Events | ✅ |
| Reihenfolge innerhalb der Verbindung bleibt erhalten | ✅ |
| Verlust noch nicht zugestellter Events beim Verbindungsabbruch | ✅ |
| Knopfdruck vor dem tatsächlichen Laufbeginn | ✅ |
| Knopfdruck während eines bereits begonnenen, noch nicht gemeldeten Laufs | ✅ |
| Mehrere Vormerkungen | ✅ |
| Ausschließlich richtiger Auslöser oder `null` | ✅ |
| Gleichzeitigkeit von Vormerkung und vorherigem Ende | Offen |
| Fehlgeschlagener Promptversand innerhalb der Simulation | Offen |

Die Prüfung in Zeile 1162 bleibt uneingeschränkt:

```ts
expect([real!.trigger, null], `trigger: ${context}`).toContain(run.trigger);
```

Das entspricht dem vereinbarten Qualitätsmaßstab.

### Warum W213 im Zufallstest nicht auftritt

**`tests/run-history.test.ts:1009, 1061–1077, 1079–1087, 1101–1109`**

Die simulierte Uhr schreitet bei `tick()` mindestens sechs Millisekunden voran:

```ts
const tick = (max = 300) =>
  (clock += 6 + Math.floor(random() * max));
```

Ein Ende-Event erhält standardmäßig einen Aufschlag von drei Millisekunden. Vor der nächsten manuellen Vormerkung wird die Uhr wiederum mindestens sechs Millisekunden weitergestellt.

Damit liegt die nächste Vormerkung stets zeitlich hinter dem vorherigen Ende-Event. Auch der simulierte Beitritt zu einem aktiven Lauf liegt durch den folgenden Zeitschritt eindeutig vor dessen Ende.

Die Zustellung kann verspätet sein, die Zeitstempel dieser beiden Aktionen können jedoch nicht zusammenfallen.

Die vom Hauptagenten berichteten **20.000 Abläufe je Betriebsart** decken diese Grenze deshalb nicht ab.

## 4. Folgepunkte ohne Merge-Blockade

### 🟡 H125 – Integrationstest für manuelle Starts hängt von der Ausführungszeit ab

**`tests/run-history.test.ts:43–45, 101–110`; `src/run-history.ts:263–267`**

Der Integrationstest merkt sich `Date.now()` bereits vor dem asynchronen RPC-Aufruf. Das simulierte Start-Event erhält anschließend den ursprünglichen Zeitpunkt plus fünf Millisekunden.

Die tatsächliche Vormerkung entsteht dagegen erst innerhalb des RPCs.

Benötigt der RPC bis zur Vormerkung fünf Millisekunden oder länger, kann die neue gerichtete Prüfung korrekt `null` oder `chat` zurückgeben, obwohl der Test zwingend `manual` erwartet.

Die aktuelle Quality-Chain ist bestanden. Unter höherer Systemlast besteht jedoch ein vermeidbares Risiko sporadischer Testfehler.

**Empfehlung:** Für diesen Test eine kontrollierte Uhr verwenden oder den simulierten Startzeitpunkt nach dem RPC ausdrücklich hinter die Vormerkung legen.

### 🟡 H126 – Leere Einträge nach fehlgeschlagenem Promptversand entfernen

**`src/run-history.ts:163, 522–526`**

`unexpect()` entfernt das letzte Element des Arrays. Bei einer einzelnen Vormerkung bleibt anschließend ein leeres Array unter der Session-ID in `expected` erhalten.

Folgt für diese Session kein weiteres verarbeitetes Event, bleibt der Eintrag für die Lebensdauer des gemeinsamen Kerns bestehen.

Das ist ein kleines Ressourcenproblem bei vielen unterschiedlichen Sessions mit fehlgeschlagenen Promptversuchen.

**Empfehlung:** Nach `pop()` einen leeren Eintrag aus der Map entfernen. Zusätzlich einen Test für zwei Vormerkungen mit fehlgeschlagenem zweiten Versand ergänzen.

### 🟡 H123 und H124 – Verbleibende Folgepunkte

Die bisher dokumentierten Erweiterungen bleiben sinnvoll:

- mehrere gleichzeitig aktive Sessions;
- Neustart innerhalb der Zufallssimulation;
- dauerhaft ausstehende Hostantworten;
- Kosten mit Nachkommastellen;
- verbindliche Prüfung eines geschriebenen Dateiinhalts;
- Hostnachweis eines positiven Verbrauchs vor dem Absturz im ersten Lauf.

Der korrigierte Kommentar in `scripts/host-smoke.mjs:394` behauptet inzwischen keinen ungemessenen Titelverbrauch mehr.

## 5. Qualität und Dokumentation

| Prüfung | Ergebnis |
|---|---|
| Branch und Arbeitsbaum | `feat/run-history`, sauber |
| Geprüfter Commit | `d88c2b8` |
| Lint | Bestanden |
| Server- und GUI-Typecheck | Bestanden |
| Vitest | **608/608 bestanden** |
| Regulärer Zufallstest | Bestanden |
| 20.000 Abläufe je Betriebsart | Laut Hauptagent bestanden |
| Host-Smoke-Test | Laut Hauptagent bestanden |
| `STATUS.md:32` | Teststatistik korrekt |
| `PLAN.md:290–291` | Implementierter Teilumfang vorhanden |
| `docs/DATA-FORMAT.md:38` | Unbekannter Auslöser ausdrücklich zulässig |

Die umfangreiche zusätzliche Zufallsausführung und den Host-Smoke-Test habe ich nicht unabhängig wiederholt.

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

## 6. Merge-Urteil

W212 ist im gemeldeten Ablauf behoben. Die getrennte Verwaltung mehrerer Vormerkungen und die Simulation verspäteter Zustellung sind nachvollziehbare Verbesserungen.

**Ein Merge-Blocker verbleibt: W213.** Bei zeitgleicher Vormerkung und vorherigem Ende muss die Unsicherheit erhalten bleiben, damit der folgende manuelle Lauf keinen falschen Chat-Auslöser erhält.

H123 bis H126 können als Folgepunkte weitergeführt werden.

**Merge-Freigabe für `d88c2b8`: Nein.**

---

## Umgang mit den Befunden (Hauptagent)

| Befund | Ergebnis |
|---|---|
| W213 | Behoben: Fallen Knopfdruck und Laufende auf dieselbe Millisekunde, bleibt der Auslöser des nächsten Laufs unbekannt |
| H125 | Behoben: Der Test hängt nicht mehr von der Dauer des Aufrufs ab |
| H126 | Behoben, mit Test |
| H123, H124 | Bleiben Folgepunkte |

Am Host gemessen (4 Läufe): Das Ende-Event trägt genau `time.idle`, der nächste Lauf beginnt frühestens 2 ms danach. Der Zufallstest erzeugt jetzt diese engen Abstände und Knopfdrücke in der Millisekunde des Laufendes. Einmalig mit 20000 Abläufen je Betriebsart ausgeführt. Ohne die Korrektur zu W213 schlägt ein Test fehl.
