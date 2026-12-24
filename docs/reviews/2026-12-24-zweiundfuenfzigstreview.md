# Review 52 – Nachreview der Laufhistorie

**Stand:** 24.12.2026 · `feat/run-history` · HEAD `7f76354` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt und bestanden. Lint, beide Typechecks und **598/598 Tests in 41 Dateien** sind grün.

**Host-Smoke-Test:** Laut Hauptagent bestanden.

## 1. Einzelprüfung der Befunde aus Review 51

| Befund | Ergebnis | Beleg |
|---|---|---|
| K166 – Fremdes Ende bei abgeschlossenem Lauf | 🟠 **Gemeldeter Ablauf behoben, weiterer Verlustpfad offen** | Bei lesbarer Session werden Eigentum und Endzeit geprüft. Bei zwischenzeitlich gelöschter Session kann ein fremdes Ende weiterhin den bisherigen Eintrag verändern. `src/run-history.ts:343–357`; `tests/run-history.test.ts:785–800` |
| W206 – Zwischenstand statt Delegationsendstand | ✅ **Behoben** | Der bestätigte Endstand ersetzt abweichende Zwischenstände. Bei einer vom Abgleich bereits gelöscht vorgefundenen Session wird ein unbestätigter Zwischenstand verworfen. `src/run-history.ts:377–381, 465–492`; `tests/run-history.test.ts:802–825` |
| W208 – Überholender Abgleich verwirft Ende | ✅ **Behoben** | `finishUnseen()` erhält den Anfangsstand. Das nachfolgende Ende kann Ergebnis und Verbrauch ergänzen. `src/run-history.ts:248–250, 356–368, 414–416`; `tests/run-history.test.ts:827–843` |
| H115 – Unbegrenzt wachsende Menge `touched` | ✅ **Behoben im Normalbetrieb** | Jeder laufende Abgleich besitzt eine eigene Menge, die anschließend entfernt wird. `src/run-history.ts:184–185, 518, 533–540` |
| H116 – Gegenprobe bei übergroßer Ersatzdatei | ✅ **Behoben** | Integrationstest prüft Fehlermeldung, Dateigröße und fortgesetzte Erfassung im Speicher. `tests/run-history.test.ts:845–853` |
| H117 – Negativer Aufzeichnungsbeginn | ✅ **Behoben** | Der neue Test prüft die Ablehnung und das Ausbleiben sämtlicher Schreibversuche. `tests/run-history.test.ts:855–862` |

Die Korrekturen von W206 und W208 sind nachvollziehbar und durch passende Regressionstests abgesichert.

## 2. Bewertung des neuen Zufallstests

**`tests/run-history.test.ts:865–997`**

Der Zufallstest ist eine deutliche Verbesserung der bisherigen Testabdeckung. Er besitzt ein eigenes Modell der tatsächlichen Läufe und vergleicht die erzeugte Historie damit.

Die Aussage in der Bearbeitungsübersicht, dass die Historie nichts Falsches behaupten darf und bei bestehender Verbindung kein Lauf fehlt, wird allerdings nur für einen eingeschränkten Bereich geprüft.

### Was tatsächlich geprüft wird

| Eigenschaft | Bewertung |
|---|---|
| Reproduzierbare Abläufe anhand eines Seeds | ✅ |
| Mehrere aufeinanderfolgende Läufe | ✅ |
| Unterschiedliche Verbrauchsmengen | ✅ |
| Erfolg, Fehler und Unterbrechung | ✅ |
| Verzögerte Hostantworten und Schreibvorgänge | ✅ |
| Verbindungsunterbrechungen und Abgleiche | ✅ |
| Zusätzliche Abgleiche während laufender Erfassung | ✅ |
| Erfundenes oder doppeltes Auftreten eines Laufs | ✅ |
| Eigentumsverlust zwischen Läufen | ✅ |
| Vollständigkeit der Ergebnisfolge bei `connected` | ✅ Nach abschließendem Abgleich |
| Verbrauch einer einzelnen Delegation | ✅ Für den simulierten Ablauf |
| Richtige Zuordnung aller Verbrauchsbestandteile und Kosten | ❌ |
| Manuelle Auslöser, Routinen und Chatnachrichten | ❌ |
| Mehrere gleichzeitig aktive Sessions | ❌ |
| Persistenz und anschließendes Wiederöffnen | ❌ |

### Die wichtigsten Einschränkungen

#### A. Die Hostantwort wird verzögert, der gelesene Zustand steht bereits fest

**`tests/run-history.test.ts:891–900`**

```ts
session: () => slow(deleted ? undefined : view()),
```

`view()` wird unmittelbar beim Aufruf ausgewertet. Das Ergebnis wird anschließend verzögert zurückgegeben.

Damit kann die Antwort auf eine frühere Anfrage später eintreffen als die Antwort auf eine neuere Anfrage. Das ist sinnvoll.

Der Test erzeugt aber keinen Fall, in dem der Host die angeforderte Session erst später tatsächlich ausliest und dabei bereits einen fortgeschritteneren Zustand vorfindet.

Gerade diese Unterscheidung ist für die Verbrauchserfassung wichtig.

#### B. Die Reihenfolge der eigentlichen Events bleibt fest

**`tests/run-history.test.ts:881, 911–951`**

Jeder simulierte Lauf folgt derselben Grundstruktur:

```text
Start → null oder mehrere Verbrauchs-Events → Ende
```

Die Verbindungsabbrüche können einzelne Ereignisse auslassen. Die zugestellten Ereignisse werden jedoch immer in ihrer ursprünglichen Reihenfolge übergeben.

Außerdem gilt:

- Jeder Zeitschritt beträgt mindestens 6 ms.
- Jedes Event erhält exakt 3 ms Verzögerung.
- Alte Ereignisse erreichen die Historie nicht erst nach einem neueren Ereignis.
- Hostabrufe schlagen nicht vorübergehend fehl.
- Die Zeitquelle `now()` bleibt konstant auf `T`.

Der Test variiert damit vor allem die Verarbeitungsgeschwindigkeit und Überschneidungen mit `sync()`.

#### C. Ein abschließender Abgleich kann Erfassungsfehler verdecken

**`tests/run-history.test.ts:966–982`**

Alle drei Betriebsarten führen vor der Auswertung zwingend Folgendes aus:

```ts
connected = true;
void history.sync();
await history.settled();
```

Auch bei einer durchgehend bestehenden Verbindung wird die Historie erst nach diesem zusätzlichen Abgleich geprüft.

Ein während der regulären Eventverarbeitung verlorener letzter Lauf könnte dadurch nachgetragen werden und die Vollständigkeitsprüfung bestehen.

Im echten Betrieb kann eine Verbindung über längere Zeit bestehen bleiben, ohne dass ein weiterer Abgleich stattfindet.

**Empfehlung:** Bei `connected` zuerst nach `settled()` und vor einem zusätzlichen `sync()` prüfen. Anschließend den Abgleich ausführen und kontrollieren, dass die bereits korrekte Historie erhalten bleibt.

#### D. Die Verbrauchsprüfung erfasst nur einen Bestandteil

**`tests/run-history.test.ts:21, 930–937, 980, 987–995`**

Geprüft wird ausschließlich:

```ts
if (run.usage) expect(run.usage.input).toBe(real!.used);
```

Kosten bleiben im Zufallstest immer null beziehungsweise numerisch 0. Output-Tokens werden proportional erzeugt, Reasoning- und Cache-Werte bleiben 0.

Fehlerhafte Kosten, vertauschte Cache-Werte oder ein fehlerhafter Output-Verbrauch könnten deshalb unbemerkt bleiben.

Die Mindestquote von 30 % bezieht sich außerdem auf den Durchschnitt der Verbrauchsquoten einzelner Simulationen. Sie verlangt keine bestimmte Vollständigkeit je Simulation.

#### E. Löschung und Eigentumswechsel werden getrennt simuliert

**`tests/run-history.test.ts:952–965`**

Ein Eigentumswechsel findet nur in `interrupted` und ausschließlich zwischen Läufen statt. Eine Löschung findet ausschließlich in `member` statt, nachdem der Lauf beendet und `observe()` aufgerufen wurde.

Die Kombination aus Eigentumsverlust und anschließend nicht mehr lesbarer Session fehlt vollständig. Das betrifft den verbleibenden K166-Ablauf.

---

## 3. Vor dem Merge zu beheben

### 🔴 K166 – Ein nicht mehr lesbarer fremder Lauf kann den früheren eigenen Abschluss überschreiben

**`src/run-history.ts:289–296, 335–368, 497–529`**

Die neue Prüfung in Zeile 357 ist grundsätzlich richtig. Sie berücksichtigt allerdings einen Eigentumskonflikt nur, solange beim Ende eine lesbare Session vorliegt.

```ts
(session && !options.owns(run, sessionID, session))
```

**Auslöser:**

1. Lauf A des eigenen Agenten endet erfolgreich.
2. `sync()` übernimmt den Abschluss und hinterlegt den Eintrag in `incomplete`.
3. Die Session gehört anschließend einem anderen Agenten.
4. Das Start-Event des fremden Laufs B trifft ein. Die Session ist noch lesbar und die Eigentumsprüfung schlägt korrekt fehl.
5. Die fremde Session wird kurz darauf gelöscht.
6. Das Ende-Event `interrupted` trifft innerhalb des neuen Ein-Sekunden-Fensters ein. Der Sessionabruf liefert jetzt `undefined`.
7. `onEnded()` findet den früheren Lauf A.
8. Die Eigentumsprüfung in Zeile 357 entfällt wegen der fehlenden Session. Der bisherige Eintrag wird aktualisiert.

Das Eintreffen eines Unterbrechungs-Events nach dem Löschen einer bereits nicht mehr lesbaren Session ist ausdrücklich in `docs/OPENCODE-API.md:90` dokumentiert.

**Folge:** Ein bereits korrekt gespeicherter Erfolg wird nachträglich als Unterbrechung ausgewiesen. Die bisherige Endzeit bleibt bestehen.

Das neue Ein-Sekunden-Fenster begrenzt diesen Fehler zeitlich. Bei Einträgen mit `ended: null` greift diese zeitliche Begrenzung überhaupt nicht.

**Fix:** Einen ausdrücklich festgestellten Eigentumskonflikt für die Zuordnung nachfolgender Ereignisse berücksichtigen. Nach einem abgewiesenen fremden Start darf dessen Ende keinen früheren Lauf ergänzen, nur weil die Session inzwischen fehlt.

**Regressionstest:** Den neuen K166-Test aus Zeile 785 erweitern: Nach dem abgewiesenen fremden Start `h.set(undefined)` setzen und anschließend ein `interrupted`-Event senden. Der frühere Historieneintrag muss vollständig unverändert bleiben.

---

### 🟠 W209 – Ein verspätet gelesener Anfangsstand kann bereits Verbrauch des laufenden Auftrags enthalten

**`src/run-history.ts:81–87, 295–302, 505–525`**
**`tests/run-history.test.ts:380–392, 891–900`**

Die vorhandene Absicherung über `readingBase` erkennt eine Verspätung, wenn während des noch ausstehenden Sessionabrufs ein Verbrauchs-Event eintrifft.

Eine andere Reihenfolge bleibt ungeschützt.

**Auslöser:**

| Zeitpunkt | Vorgang | Gesamtverbrauch |
|---|---|---:|
| 1 | Vorheriger Lauf abgeschlossen | 100 |
| 2 | Neuer Lauf beginnt | 100 |
| 3 | Der Host verarbeitet bereits einen ersten Modellschritt | 140 |
| 4 | Der Sessionabruf liefert seinen aktuellen Stand | 140 |
| 5 | Das zugehörige Verbrauchs-Event erreicht die Historie | 140 |
| 6 | Der Lauf endet | 150 |

Beim Eintreffen des Verbrauchs-Events wurde der Eintrag aus `readingBase` bereits entfernt.

Die Historie verwendet folglich 140 als Anfangsstand und berechnet:

```text
Gespeichert: 150 − 140 = 10
Tatsächlich: 150 − 100 = 50
```

Der bestehende K168-Test in Zeile 380 prüft die umgekehrte Reihenfolge: Das Verbrauchs-Event trifft vor der Auflösung des Sessionabrufs ein.

Der Zufallstest kann diesen Fall aufgrund der sofortigen Auswertung von `view()` nicht erzeugen.

**Folge:** Verbrauch und Kosten können zu niedrig ausgewiesen werden, obwohl `usage` als bekannt erscheint.

**Fix:** Einen verlässlich bekannten vorherigen Abschlussstand derselben Session für die Plausibilitätsprüfung verwenden. Wo ein bereits fortgeschrittener Anfangsstand nicht zuverlässig ausgeschlossen werden kann, den Verbrauch als unbekannt behandeln.

**Regressionstest:** Einen vorherigen Abschluss mit 100 Tokens speichern, den nächsten Start mit einem bereits fortgeschrittenen Sessionstand von 140 beantworten, danach das entsprechende Verbrauchs-Event und schließlich den Endstand von 150 zustellen. 10 Tokens dürfen nicht als vollständiger Verbrauch erscheinen.

---

### 🟠 W210 – Die Ermittlung des Auslösers kann die Nachricht eines späteren Laufs verwenden

**`src/run-history.ts:259–266, 270–278, 295–325`**
**`src/index.ts:7224–7229`**

Die Session für den Startzeitpunkt wird unmittelbar beim Ereigniseingang abgerufen. Die Prüfung, ob eine Routine den Lauf ausgelöst hat, erfolgt dagegen erst während der späteren Verarbeitung in `add()`.

Der Hostadapter liest dazu die aktuell letzte Benutzer- oder synthetische Nachricht:

```ts
const messages = messagesFromContext(await ctx.session.context({ sessionID }));
const prompt = messages.slice().reverse().find(...);
```

**Auslöser:**

1. Ein Agent mit eingerichteter Routine erhält einen normalen Chatauftrag.
2. Das Start-Event wird entgegengenommen. Die Sessiondaten bestätigen diesen Lauf.
3. Die Historienqueue wartet noch auf einen vorherigen Schreibvorgang oder Abgleich.
4. Der Chatlauf endet; anschließend startet die Routine in derselben Session.
5. Bei der Verarbeitung des früheren Starts liest `startedByRoutine()` bereits die synthetische Nachricht der Routine.

**Folge:** Der frühere Chatlauf wird fälschlich als Routine ausgewiesen. Bei umgekehrter Reihenfolge kann eine Routine als Chat erscheinen. Ein manueller Lauf kann ebenfalls durch den Routinen-Vorrang falsch klassifiziert werden.

Der Zufallstest verwendet durchgehend `startedByRoutine: () => slow(false)` und prüft das Feld `trigger` überhaupt nicht.

**Fix:** Die Auslöserinformation möglichst beim Eingang des Start-Events erfassen oder die gefundene Nachricht anhand eines geeigneten Zeit- beziehungsweise Laufbezugs zuordnen. Bei fehlender eindeutiger Zuordnung ist `trigger: null` zulässig.

**Regressionstest:** Zwei kurz aufeinanderfolgende Läufe derselben Session mit unterschiedlichen Auslösern und verzögerter Verarbeitung des ersten Starts prüfen.

## 4. Folgepunkte ohne Merge-Blockade

### 🟡 H118 – Zufallstest um Zwischenzustände und Persistenz erweitern

**`tests/run-history.test.ts:897–909, 966–995`**

Die Schreibfunktion ignoriert den übergebenen Inhalt vollständig. Dadurch prüft der Zufallstest ausschließlich die Historie im Arbeitsspeicher.

Ein sinnvoller nächster Ausbau wäre:

- den zuletzt geschriebenen Inhalt im simulierten Host speichern;
- während ausgewählter Simulationen die Historie schließen und erneut laden;
- vor und nach einem zusätzlichen Abgleich vergleichen;
- mehrere Sessions und mindestens eine Team-Session gleichzeitig simulieren;
- alle Verbrauchsbestandteile unabhängig voneinander erzeugen;
- gelegentlich fehlende Hostantworten und fehlendes `outcome` simulieren.

Das vorhandene Testmodell ist dafür eine gute Grundlage. Die gezielten Regressionstests für die konkreten Fehler aus Abschnitt 3 haben Vorrang.

### 🟡 H119 – `pendingSyncs` auch bei einem abgebrochenen Abgleich aufräumen

**`src/run-history.ts:533–545`**

Die neue Zuordnung pro Abgleich behebt H115 im normalen Betrieb.

Sollte innerhalb der Verarbeitung dennoch eine unerwartete Ausnahme auftreten, wird `pendingSyncs.delete(touched)` nicht erreicht. Diese Menge würde dann weiterhin Session-IDs empfangen.

Die meisten regulären Hostfehler werden bereits abgefangen. Deshalb sehe ich hier keinen eigenständigen Merge-Blocker.

**Empfehlung:** Das Entfernen der Menge in einen `finally`-Block verschieben.

### 🟡 H120 – Delegationsnachtrag mit widersprüchlichem gespeichertem Besitzer absichern

**`src/run-history.ts:459–492`**
**`src/index.ts:1868–1884`**

Die Bereinigung bestätigt den Besitzer der aktuellen Delegation. Innerhalb von `observe()` werden vorhandene Historieneinträge jedoch ausschließlich anhand der Session-ID ausgewählt.

Bei einer strukturell gültigen, aber widersprüchlichen Historie könnte dadurch ein Eintrag eines anderen Mitglieds oder einer anderen Laufart ergänzt werden.

Dafür ist eine inkonsistente gespeicherte Zuordnung erforderlich. Unter der normalen Annahme eindeutiger Delegations-Sessions ergibt sich daraus kein regulärer Verlustpfad.

**Empfehlung:** Vor der Ergänzung vorhandener Einträge zusätzlich `kind`, `agentId` und `teamId` mit dem bestätigten Besitzer vergleichen.

## 5. Qualität und Dokumentation

| Prüfung | Ergebnis |
|---|---|
| Branch und Arbeitsbaum | `feat/run-history`, sauber |
| Lint | Bestanden |
| Server-Typecheck | Bestanden |
| GUI-Typecheck | Bestanden |
| Vitest | **598/598 bestanden** |
| Neuer Zufallstest | Reguläre Ausführung bestanden |
| Zusätzliche Ausführung mit 3.000 Seeds je Betriebsart | Vom Review-Preset abgewiesen |
| Host-Smoke-Test | Laut Hauptagent bestanden |
| `STATUS.md:32` | Teststatistik korrekt |
| `docs/DATA-FORMAT.md:31–39` | Aufbewahrung, Eigentum und Grenzen der Rekonstruktion dokumentiert |
| `PLAN.md:290–291` | Implementierung vorhanden; verbleibende Fehler betreffen Zuordnung und Verbrauch |

Die vom Hauptagenten dokumentierte zusätzliche Ausführung mit 2.000 Seeds je Betriebsart habe ich nicht unabhängig wiederholt. Meine Bewertung der zusätzlichen Fehlerabläufe beruht auf der direkten Codeprüfung.

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

## 6. Merge-Urteil

Der neue Zufallstest verbessert die Absicherung erheblich. Besonders W206 und W208 sind überzeugend korrigiert. Die verbleibenden Fehler betreffen Kombinationen, die das jetzige Simulationsmodell konstruktionsbedingt nicht erzeugt.

Vor dem Merge müssen aus meiner Sicht drei Punkte geschlossen werden:

1. **K166:** Nach erkanntem Eigentumsverlust darf eine gelöschte Session keinen früheren Abschluss verändern.
2. **W209:** Bereits verbrauchter Anteil eines laufenden Auftrags darf nicht als dessen Anfangsstand gelten.
3. **W210:** Auslöser müssen auch bei verzögerter Verarbeitung dem richtigen Lauf zugeordnet werden.

H118 bis H120 können als Folgepunkte weitergeführt werden.

**Merge-Freigabe für `7f76354`: Nein.**

---

## Umgang mit den Befunden (Hauptagent)

| Befund | Ergebnis |
|---|---|
| K166 | Behoben: Ein Ende zählt nur für einen Lauf, den die Session selbst bestätigt oder der in derselben Verbindung noch aktiv gesehen wurde |
| W209 | Behoben: Anfangsstand ist der bekannte Endstand des vorigen Laufs (Abgleich über `time.idle`), nicht mehr der nach dem Start gelesene Wert; sonst bleibt der Verbrauch unbekannt |
| W210 | Behoben: Am Host gemessen, dass der auslösende Auftrag die erste Nachricht ab `time.busy` ist; danach wird gesucht, unabhängig vom Zeitpunkt des Lesens |
| H118 | Zufallstest erweitert: früh oder spät gelesene Sessions, ausbleibende Antworten, alle Verbrauchswerte, Auslöser, Löschen im Lauf nach Besitzwechsel, gespeicherter Inhalt, Prüfung vor dem letzten Abgleich. Offen: mehrere Sessions gleichzeitig, Neustart im Ablauf |
| H119, H120 | Behoben |

Der erweiterte Zufallstest hat einen weiteren Fehler gefunden: Blieb nach einer Unterbrechung die Antwort des Hosts aus, konnte das Ende eines ungesehenen Laufs dem vorigen zugeschrieben werden. Er ist mit derselben Verbindungsprüfung behoben. Einmalig mit 4000 Abläufen je Betriebsart ausgeführt. Ohne die Korrekturen zu K166, W209, W210 und H120 schlägt jeweils ein Test fehl.
