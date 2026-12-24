# Review 53 – Nachreview der Laufhistorie

**Stand:** 24.12.2026 · `feat/run-history` · HEAD `460f4db` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt und bestanden. Lint, beide Typechecks und **603/603 Tests in 41 Dateien** sind grün.

**Host-Smoke-Test:** Laut Hauptagent bestanden.

## 1. Einzelprüfung der Befunde aus Review 52

| Befund | Ergebnis | Beleg |
|---|---|---|
| K166 – Fremdes Ende bei gelöschter Session | ✅ **Behoben** | Der Abschluss verlangt eine Bestätigung durch den Sessionzustand oder eine aktive Beobachtung innerhalb derselben Verbindung. `src/run-history.ts:353–383`; `tests/run-history.test.ts:870–884, 916–925` |
| W209 – Bereits verbrauchter Anfangsstand | ✅ **Behoben** | Der Anfangsstand stammt aus dem bekannten vorherigen Abschluss mit passendem `idle`. Bei fehlender Zuordnung bleibt er unbekannt. `src/run-history.ts:261–284, 402–407`; `tests/run-history.test.ts:886–895` |
| W210 – Nachricht eines späteren Laufs | ✅ **Behoben** | Die erste passende Nachricht ab Laufbeginn bestimmt den Routinen-Auslöser. Eine fehlende Nachricht kann beim Ende erneut geprüft werden. `src/index.ts:7224–7232`; `src/run-history.ts:255–259, 391–396`; `tests/run-history.test.ts:897–914` |
| H118 – Zufallstest erweitern | 🟡 **Weitgehend behoben** | Frühere und spätere Sessionabrufe, Fehler, sämtliche Verbrauchswerte, Auslöser, Löschung und gespeicherter Inhalt sind hinzugekommen. Mehrere Sessions und Neustarts bleiben offen. `tests/run-history.test.ts:941–1109` |
| H119 – Aufräumen von `pendingSyncs` | ✅ **Behoben** | Die Verarbeitung der Sessions entfernt die zugehörige Menge in `finally`. `src/run-history.ts:568–579` |
| H120 – Abweichender Besitzer beim Delegationsnachtrag | ✅ **Behoben** | Laufart, ausführender Agent und Team werden vor der Ergänzung geprüft. `src/run-history.ts:500–505`; `tests/run-history.test.ts:927–934` |

**Keiner der drei ursprünglichen Merge-Blocker aus Review 52 ist im gemeldeten Ablauf weiterhin offen.**

## 2. Bewertung der neuen Implementierung

### Verbrauchsermittlung

Die Umstellung auf `settledTotals` löst das zentrale Problem aus W209.

Das dokumentierte Hostverhalten in `docs/OPENCODE-API.md:83–86` erlaubt ausdrücklich, dass der beim Start gelesene Gesamtverbrauch bereits fortgeschritten ist. Die neue Implementierung berücksichtigt das:

- `settle()` übernimmt abgeschlossene Sessionstände.
- `baseOf()` verlangt eine passende Abschlusszeit des vorherigen Laufs.
- Der vorherige und der davorliegende Abschluss bleiben für überholende Abgleiche verfügbar.
- Bei einer fehlenden zuverlässigen Zuordnung ist `usage: null` möglich.

Auch die Gegenprobe in `tests/run-history.test.ts:383–395` bestätigt jetzt den korrekten Verbrauch von 50 Tokens bei einem verspätet gelesenen Anfangsstand von 140.

Das entspricht dem vereinbarten Maßstab für unbekannte Werte.

### Verbindungszuordnung und Eigentum

**`src/run-history.ts:176–181, 311–350, 353–383, 436–457, 568–585`**

Die neue Verbindungsnummer wird beim Aufruf von `sync()` erhöht. Eingehende Ereignisse übernehmen ihre Verbindungsnummer vor dem Einreihen.

Das ist für die Reihenfolge wichtig: Ein bereits entgegengenommenes Ereignis behält seine ursprüngliche Zuordnung, selbst wenn inzwischen ein weiterer Abgleich angefordert wurde.

Die zusätzliche Gegenprobe für den zuvor ungesehenen Lauf nach einer fehlgeschlagenen Hostantwort ist sinnvoll. Der alte Eintrag endet in diesem Fall mit `unknown`.

Für K166 habe ich unter dem dokumentierten Hostverhalten keinen weiteren zwingenden Fehlerablauf festgestellt.

### Routinen-Erkennung

Die neue Auswahl der ersten relevanten Nachricht ab `time.busy` entspricht der Messung in `docs/OPENCODE-API.md:88–90`.

Insbesondere kann eine spätere Routine den Auslöser eines vorherigen Chatlaufs im geprüften Ablauf nicht mehr übernehmen. Die Berücksichtigung der `idle`-Nachricht verhindert zusätzlich das unkontrollierte Weitersuchen in einen späteren Lauf.

Eine verbleibende Unklarheit bei manuellen Starts betrifft die Wiederverbindung und wird nachfolgend separat bewertet.

## 3. Vor dem Merge zu beheben

### 🟠 W211 – Nach einer Abo-Unterbrechung kann ein manueller Lauf als Chatlauf gespeichert werden

**`src/run-history.ts:249–258, 426–429, 447–458, 485–490, 553–561`**
**`src/index.ts:7255–7263, 12492–12507`**
**`src/shared-instance.ts:126–131`**

Die neue Auslöserermittlung unterscheidet Routinen anhand der tatsächlich auslösenden Nachricht. Die Unterscheidung zwischen manuellem Start und gewöhnlichem Chat hängt weiterhin von `expected` und `active` ab.

Bei einer Unterbrechung kann `active` vorübergehend einen veralteten Zustand enthalten.

**Im normalen Betrieb erreichbarer Ablauf:**

1. Lauf A eines Agenten läuft. Sein Start wurde erfasst.
2. Der Ordner, der das gemeinsame Event-Abo trägt, wird geschlossen. Ein anderer Ordner bleibt geöffnet.
3. Während der bekannten Unterbrechung endet A. Sein Ende-Event fehlt deswegen.
4. Der Nutzer startet im weiterhin geöffneten Ordner über den Button einen neuen Lauf B desselben Agenten.
5. Die Sessionprüfung im RPC bestätigt den eigenen Chat. `sendExpectedPrompt()` ruft `runHistory.expect()` auf.
6. In der Historie steht A noch als aktiv. Zeile 488 beendet `expect()` ohne manuelle Vormerkung.
7. Der Host startet B tatsächlich als neuen Lauf.
8. Die Wiederverbindung findet B beim Abgleich.
9. `add()` findet keine Vormerkung. `startedByRoutine()` liefert bei einem Agenten ohne Routine `false`.
10. `findTrigger()` speichert deshalb `chat`.

**Folge:** B wird dauerhaft mit einem falschen Auslöser gespeichert, obwohl der Nutzer ihn über den Startknopf ausgelöst hat.

Der umgekehrte Fehler ist ebenfalls möglich: Eine während der Unterbrechung gesetzte manuelle Vormerkung kann innerhalb des Zehn-Sekunden-Fensters von einem späteren Chatlauf verbraucht werden, wenn der dazugehörige manuelle Lauf vollständig verpasst wurde.

Die zugrunde liegenden Voraussetzungen sind dokumentiert:

- Der Event-Strom ist flüchtig (`docs/OPENCODE-API.md:45`).
- Beim Schließen des tragenden Ordners wird das gemeinsame Abo neu aufgebaut (`src/shared-instance.ts:126–131`).
- Mehrere Prompts können einem bereits laufenden Auftrag beitreten (`docs/OPENCODE-API.md:88`).

**Warum das vor dem Merge relevant ist:** Für eine seltene, nicht mehr rekonstruierbare Situation wäre `trigger: null` zulässig. Hier wird jedoch ausdrücklich ein falscher Auslöser behauptet.

**Fix:** Bei einer Unterbrechung die Verlässlichkeit der manuellen Zuordnung berücksichtigen. Für den Buttonversand steht bei Agenten bereits ein unmittelbar zuvor gelesener Sessionzustand zur Verfügung. Lässt sich die Zuordnung trotzdem nicht eindeutig herstellen, sollte der nachgetragene Lauf einen unbekannten Auslöser erhalten. Bestätigte Routinen bleiben weiterhin als solche erkennbar.

**Regressionstests:**

- A startet → Abo-Unterbrechung → A endet ohne Event → manueller Start B → Wiederverbindung.
- Manueller Start A vollständig während der Unterbrechung → anschließender Chatlauf B → Wiederverbindung innerhalb von zehn Sekunden.

Erwartung jeweils: korrekter Auslöser oder `null`, niemals die jeweils andere bestätigte Kategorie.

## 4. Prüfung des erweiterten Zufallstests

**`tests/run-history.test.ts:941–1109`**

Der Zufallstest ist gegenüber Review 52 wesentlich aussagekräftiger geworden.

| Gegenprobe | Ergebnis |
|---|---|
| Session wird vor oder nach einer Verzögerung ausgelesen | ✅ Zeilen 981–985 |
| Vorübergehend fehlende Hostantwort | ✅ Zeile 983 |
| Unabhängige Werte für alle sechs Verbrauchsbestandteile | ✅ Zeilen 943–945, 1026–1034 |
| Vergleich aller gespeicherten Verbrauchswerte | ✅ Zeile 1088 |
| Auslöser für manuell, Chat und Routine | ✅ Mit Einschränkung |
| Startzeit entsprechend der neuen Hostmessung | ✅ Zeile 1014 |
| Eigentumsverlust mit anschließender Löschung im Lauf | ✅ Zeilen 1047–1059 |
| Prüfung vor dem abschließenden Abgleich | ✅ Für `connected`, Zeilen 1070–1095 |
| Vergleich mit dem geschriebenen JSON | ✅ Mit Einschränkung, Zeile 1092 |
| Mehrere gleichzeitig aktive Sessions | Offen |
| Neustart und erneutes Laden innerhalb eines Ablaufs | Offen |

### Die konkrete Prüflücke zu W211

**`tests/run-history.test.ts:1089–1090`**

```ts
// Between the button and the chat only an unbroken connection can tell.
if (run.trigger === "routine" || real!.trigger === "routine" || mode === "connected")
  expect([real!.trigger, null], `trigger: ${context}`).toContain(run.trigger);
```

Diese Einschränkung trifft genau den verbleibenden Fehler.

Im Modus `interrupted` wird kein Vergleich vorgenommen, wenn der tatsächliche und der gespeicherte Auslöser jeweils aus den Kategorien `manual` oder `chat` stammen.

Folglich akzeptiert der Test ausdrücklich:

| Tatsächlicher Auslöser | Gespeicherter Auslöser | Testergebnis |
|---|---|---|
| `manual` | `chat` | Grün |
| `chat` | `manual` | Grün |
| `manual` | `null` | Grün |
| `chat` | `null` | Grün |

Die letzten beiden Fälle entsprechen dem vereinbarten Maßstab. Die ersten beiden verletzen ihn.

**Empfehlung:** Für die betroffenen Betriebsarten ebenfalls ausschließlich den tatsächlichen Auslöser oder `null` zulassen. Der Test besitzt mit `Truth.trigger` bereits die notwendige unabhängige Referenz.

Ein eigener Zufallstest für die tatsächliche Nachrichtenprüfung des Hostadapters ist damit noch nicht gegeben: `startedByRoutine()` wird in Zeilen 987–991 simuliert. Der gezielte Integrationstest aus Zeilen 897–914 ergänzt diesen Teil sinnvoll.

## 5. Folgepunkte ohne Merge-Blockade

### 🟡 H121 – `seenIn` wächst bei einer dauerhaft bestehenden Verbindung

**`src/run-history.ts:179, 324, 343, 438, 456, 580–583`**

Für neu beobachtete Läufe wird ihre ID in `seenIn` gespeichert. Eine Bereinigung erfolgt beim nächsten `sync()`.

Bleibt die Verbindung dauerhaft bestehen, können längst aus der begrenzten Historie entfernte Lauf-IDs weiterhin im Speicher verbleiben. Dasselbe gilt für bestimmte Einträge in `incomplete`.

Die 500er-Grenze der gespeicherten Historie begrenzt diese Hilfsstrukturen daher nicht zuverlässig.

**Empfehlung:** Beim Begrenzen der Historie auch die nicht mehr benötigten Lauf-IDs entfernen oder die Bereinigung regelmäßig beim Speichern durchführen.

Das ist ein Ressourcenproblem bei längerer Laufzeit. Eine unmittelbare Beschädigung gespeicherter Daten ergibt sich daraus nicht.

### 🟡 H122 – Verbrauch nach Absturz im allerersten Lauf gesondert messen

**`src/run-history.ts:275–283, 423–434`**
**`scripts/host-smoke.mjs:391–402`**

`baseOf()` verwendet bei fehlendem `idle` und einer nicht geforkten Session einen Anfangsstand von null Tokens.

Für einen tatsächlich neuen Chat ist das nachvollziehbar. Noch nicht nachgewiesen ist der Zustand einer Session, deren allererster Lauf bereits Verbrauch verursacht hat und durch einen harten Absturz beendet wurde.

Der vorhandene Host-Smoke-Test simuliert den Absturz im sechsten Lauf. Er kontrolliert anschließend das Ergebnis des siebten Laufs, jedoch nicht dessen Verbrauch.

**Empfehlung:** Einen Absturz nach bereits gemeldetem Verbrauch im ersten Lauf mit dem Ersatz-Modell prüfen. Beim folgenden Lauf den Sessionzustand und die Verbrauchsdifferenz kontrollieren.

Falls der Host dabei weiterhin kein `idle` liefert, könnte der frühere Verbrauch erneut mitgezählt werden. Dieses konkrete Hostverhalten ist bisher nicht belegt; deshalb kein Merge-Blocker.

### 🟡 H123 – Verbleibende Grenzen des Zufallstests

**`tests/run-history.test.ts:975–998, 1070–1108`**

Für eine spätere Erweiterung bleiben insbesondere:

- Mehrere gleichzeitig aktive Sessions mit unterschiedlichen Besitzern.
- Neustart mit zuvor gespeichertem Anfangsstand eines offenen Laufs.
- Tatsächlich nie aufgelöste Hostanfragen zusätzlich zu abgewiesenen Anfragen.
- Kosten mit Dezimalstellen statt ausschließlich ganzzahliger Zufallswerte.
- Verbindliche Prüfung, dass bei vorhandenen Läufen überhaupt eine Datei geschrieben wurde.

Der letzte Punkt betrifft `if (stored)` in Zeile 1092. Eine vollständig ausgefallene Schreibfunktion würde diesen speziellen Vergleich überspringen. Andere vorhandene Integrationstests prüfen die Speicherung bereits separat.

## 6. Qualität und Dokumentation

| Prüfung | Ergebnis |
|---|---|
| Branch und Arbeitsbaum | `feat/run-history`, sauber |
| Lint | Bestanden |
| Server-Typecheck | Bestanden |
| GUI-Typecheck | Bestanden |
| Vitest | **603/603 bestanden** |
| Erweiterter Zufallstest | Reguläre Ausführung bestanden |
| 4.000 Abläufe je Betriebsart | Laut Bearbeitungsübersicht des Hauptagenten bestanden |
| Host-Smoke-Test | Laut Hauptagent bestanden |
| `STATUS.md:32` | Teststatistik korrekt |
| `docs/OPENCODE-API.md:78–91` | Neue Messungen zur Startzeit und Nachrichtenreihenfolge berücksichtigt |
| `docs/DATA-FORMAT.md:31–39` | Grenzen der Rekonstruktion und unbekannter Verbrauch dokumentiert |

Die zusätzliche Ausführung mit 4.000 Abläufen je Betriebsart habe ich nicht unabhängig wiederholt. W211 ist aus der Implementierung, dem dokumentierten Hostverhalten und der ausdrücklich eingeschränkten Zufallsprüfung hergeleitet.

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

## 7. Merge-Urteil

Die drei bisherigen Merge-Blocker K166, W209 und W210 sind im jeweils gemeldeten Ablauf behoben. Die Verbrauchsermittlung und die Zuordnung von Ende-Events sind deutlich besser abgesichert.

**Ein Merge-Blocker verbleibt: W211.** Bei unterbrochener Verbindung muss die Historie zwischen bestätigter und unbekannter Zuordnung manueller Starts unterscheiden. Der Zufallstest sollte dieselbe Anforderung durchsetzen.

H121 bis H123 können als Folgepunkte weitergeführt werden.

**Merge-Freigabe für `460f4db`: Nein.**

---

## Umgang mit den Befunden (Hauptagent)

| Befund | Ergebnis |
|---|---|
| W211 | Behoben: „manuell“ und „Chat“ nur bei gesehenem Start in derselben Verbindung wie der Knopfdruck, sonst `null`. Ob ein Auftrag einem Lauf beigetreten ist, entscheidet dessen Ende |
| H121 | Behoben: Hilfsdaten werden bei jedem Speichern auf vorhandene Läufe begrenzt |
| H122 | Behoben: Nach einem Absturz gilt der beim Start gelesene Stand als Anfang des nächsten Laufs. Im Host-Test geprüft, allerdings ohne Verbrauch vor dem Absturz; diesen Fall deckt nur der Vitest-Test ab |
| H123 | Offen als Folgepunkt |

Der Zufallstest lässt die Verwechslung nicht mehr zu und simuliert Aufträge, die einem Lauf beitreten. Er hat dabei drei weitere seltene Fehler gefunden, alle behoben: Verbrauch ungesehener Läufe beim vorigen, ein fremdes Ende bei einem unvollständigen Lauf und eine zu großzügige Zeittoleranz beim Erkennen desselben Starts. Einmalig mit 40000 Abläufen je Betriebsart ausgeführt.
