# Review 54 – Nachreview der Laufhistorie

**Stand:** 24.12.2026 · `feat/run-history` · HEAD `7e22321` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt und bestanden. Lint, beide Typechecks und **606/606 Tests in 41 Dateien** sind grün.

**Host-Smoke-Test:** Laut Hauptagent bestanden.

## 1. Einzelprüfung der Befunde aus Review 53

| Befund | Ergebnis | Beleg |
|---|---|---|
| W211 – Falscher Auslöser nach Abo-Unterbrechung | ✅ **Beide gemeldeten Abläufe behoben** | Nachgetragene Läufe erhalten ohne eindeutige Zuordnung `trigger: null`. Vormerkungen berücksichtigen die Verbindung. `src/run-history.ts:256–268, 298–305, 514–516`; `tests/run-history.test.ts:939–960` |
| H121 – Unbegrenztes Wachstum von `seenIn` | ✅ **Behoben** | Bei jedem Speichern werden `incomplete`, `seenIn` und `beganAs` auf die tatsächlich aufbewahrten Lauf-IDs begrenzt. `src/run-history.ts:199–202` |
| H122 – Doppelzählung nach Absturz im ersten Lauf | ✅ **Implementierung behoben, Hostnachweis teilweise offen** | Der Gesamtstand einer abgestürzten Session bleibt als Anfangsstand des Nachfolgers erhalten. `src/run-history.ts:271–295, 429–436`; `tests/run-history.test.ts:962–971`; `scripts/host-smoke.mjs:391–413` |

### W211 – Bewertung der Korrektur

Die Trennung zwischen einem beobachteten Start und einem ausschließlich durch `sync()` nachgetragenen Lauf ist sinnvoll umgesetzt.

`add()` erhält ohne beobachteten Start standardmäßig keinen bestätigten Auslöser. `findTrigger()` kann eine nachweisbare Routine weiterhin erkennen. Über `beganAs` bleibt die ursprüngliche Zuordnung für eine spätere Prüfung verfügbar.

Die beiden gezielten Regressionstests prüfen jetzt ausdrücklich die zulässige unbekannte Zuordnung.

Die Ergänzung in `docs/DATA-FORMAT.md:38` entspricht diesem Verhalten.

### H122 – Bewertung der Korrektur

Die neue Behandlung eines fehlenden `idle` verhindert die bisher mögliche Doppelzählung im geprüften Absturzablauf.

Der Vitest-Test weist konkret nach:

| Vorgang | Tokens |
|---|---:|
| Verbrauch des abgestürzten ersten Laufs | 100 |
| Gesamtstand nach dem nächsten Lauf | 130 |
| Dem nächsten Lauf zugerechneter Verbrauch | **30** |

Auch die zusätzliche Prüfung auf bereits vorhandene frühere Läufe in `baseOf()` ist sinnvoll. Bei fehlender belastbarer Grundlage kann der Verbrauch unbekannt bleiben.

## 2. Vor dem Merge zu beheben

### 🟠 W212 – Ein verspätet eintreffendes Start-Event kann einen späteren Knopfdruck als ursprünglichen Auslöser übernehmen

**`src/run-history.ts:256–261, 514–516, 580–585`**
**`src/index.ts:7256–7263`**
**`docs/OPENCODE-API.md:83, 88–90`**

Die neue Vormerkungslogik prüft Verbindung und Beitritt zu einem aktiven Lauf. Beim zeitlichen Vergleich bleibt allerdings folgende Bedingung bestehen:

```ts
if (!prompt || Math.abs(at - prompt.time) > EXPECTED_WITHIN) return "chat";
```

Durch `Math.abs()` kann auch ein Start, der nachweislich **vor** dem Knopfdruck stattgefunden hat, diesem Knopfdruck zugerechnet werden.

Die neue Hostmessung liefert dafür eine eindeutige zeitliche Grundlage: `created` des Start-Events entspricht `time.busy`.

**Auslöser bei bestehender Verbindung:**

1. Ein gewöhnlicher Chatlauf beginnt beim Host bei `T`.
2. Das Start-Event ist unterwegs und wurde vom Plugin noch nicht verarbeitet.
3. Über einen weiteren Client oder eine gleichzeitig laufende Bedienaktion wird bei `T + 2 ms` der Startknopf betätigt. Der Auftrag tritt dem bereits begonnenen Lauf bei.
4. `expect()` findet noch keinen Eintrag in `active` und speichert `joins: false`.
5. Das Start-Event mit `created = T` trifft ein.
6. `takeExpected()` akzeptiert die zeitliche Differenz von 2 ms aufgrund des absoluten Betrags.
7. Bei einem Agenten ohne Routine wird der Chatlauf als `manual` gespeichert.

**Folge:** Ein bereits vor dem Knopfdruck begonnener Chatlauf erhält dauerhaft den falschen Auslöser.

Dieser Ablauf benötigt weder einen Verbindungsabbruch noch einen beschädigten Hostzustand. Er nutzt die dokumentierte zeitliche Verzögerung der Eventzustellung und die Möglichkeit, einem laufenden Auftrag beizutreten.

**Fix:** Die zeitliche Richtung berücksichtigen. Ein Start mit `created < prompt.time` darf durch diese spätere Vormerkung nicht als manuell bestätigt werden. Bei nicht eindeutig auflösbaren Überschneidungen genügt `null`.

**Regressionstest:** Einen bereits beim Host begonnenen Chatlauf simulieren, die manuelle Vormerkung vor der Zustellung seines Start-Events setzen und den ursprünglichen Startzeitpunkt unverändert übergeben. Erwartet wird `chat` oder `null`, keinesfalls `manual`.

## 3. Bewertung des Zufallstests

**`tests/run-history.test.ts:978–1151`**

Die entscheidende Einschränkung aus Review 53 wurde entfernt.

```ts
expect([real!.trigger, null], `trigger: ${context}`).toContain(run.trigger);
```

Diese Prüfung in Zeile 1132 gilt jetzt für sämtliche Betriebsarten. Eine Verwechslung zwischen manuellem Auftrag und Chat wird damit auch bei unterbrochener Verbindung erkannt, sofern der Generator den betreffenden Ablauf erzeugt.

| Eigenschaft | Bewertung |
|---|---|
| Tatsächlicher Auslöser oder `null` in allen Betriebsarten | ✅ |
| Manuelle Aufträge während eines aktiven Laufs | ✅ |
| Früh und spät gelesene Sessionzustände | ✅ |
| Eigentumsverlust und anschließende Löschung | ✅ |
| Alle sechs Verbrauchsbestandteile | ✅ |
| Vollständigkeit vor dem letzten Abgleich bei bestehender Verbindung | ✅ |
| Unabhängige Verzögerung zwischen Ereignisentstehung und Zustellung | Offen |
| Mehrere Sessions und Neustart innerhalb einer Simulation | Offen |

### Weshalb W212 auch bei 40.000 Abläufen unentdeckt bleibt

In `tests/run-history.test.ts:1043–1051` werden Vormerkung, Laufbeginn und Zustellung unmittelbar hintereinander ausgeführt:

```ts
if (trigger === "manual") history.expect("s");
active = { busy: clock, ... };
```

Anschließend wird das Start-Event sofort übergeben.

Ein beitretender Knopfdruck wird in Zeilen 1075–1081 erst simuliert, nachdem das Start-Event bereits an `history.handle()` übergeben wurde. Zu diesem Zeitpunkt hat die Historie `active` schon aktualisiert.

Die künstliche Verzögerung der Hostantworten verändert diese Reihenfolge nicht.

Die berichteten 40.000 Abläufe je Betriebsart sind ein starker Nachweis für die tatsächlich generierten Kombinationen. Die zeitliche Überschneidung aus W212 gehört bisher nicht dazu.

## 4. Folgepunkte ohne Merge-Blockade

### 🟡 H124 – Hostnachweis für Verbrauch vor dem ersten Absturz vervollständigen

**`scripts/host-smoke.mjs:37–52, 394–413`**

Der erweiterte Hosttest umfasst jetzt richtigerweise auch einen Absturz im ersten Lauf eines neuen Chats.

Allerdings behauptet der Kommentar in Zeile 394 bereits einen Verbrauch durch den automatischen Titel. Laut Bearbeitungsübersicht des Hauptagenten trat bei der tatsächlichen Messung vor dem Absturz kein Verbrauch auf.

Die Prüfung in Zeile 413 akzeptiert außerdem einen unbekannten Verbrauch des Nachfolgers.

Das ist mit dem vereinbarten Verhalten vereinbar. Für den vollständigen Nachweis auf dem echten Host wäre ein gezielt herbeigeführter, nachweislich positiver Verbrauch vor dem Absturz sinnvoll.

**Empfehlung:** Vor dem Abschalten den tatsächlichen Sessiongesamtstand überprüfen und einen positiven Zwischenverbrauch mit dem Ersatz-Modell gezielt erzeugen. Den Kommentar bis dahin an die Messung anpassen.

Der vorhandene Vitest-Test deckt die Berechnung bereits korrekt ab. Deshalb kein Merge-Blocker.

### 🟡 H123 – Weitere Erweiterungen des Zufallstests

Die bereits dokumentierten Folgepunkte bleiben bestehen:

- mehrere gleichzeitig aktive Sessions;
- Neustart mit gespeichertem offenen Lauf;
- tatsächlich dauerhaft ausstehende Hostantworten;
- Nachkommastellen bei Kosten;
- verbindliche Prüfung eines vorhandenen Dateiinhalts nach erfolgreichen Schreibvorgängen.

**`tests/run-history.test.ts:1012–1035, 1063–1071, 1134`**

Diese Erweiterungen können nachgelagert erfolgen.

## 5. Qualität und Dokumentation

| Prüfung | Ergebnis |
|---|---|
| Branch und Arbeitsbaum | `feat/run-history`, sauber |
| Lint | Bestanden |
| Server- und GUI-Typecheck | Bestanden |
| Vitest | **606/606 bestanden** |
| Regulärer Zufallstest | Bestanden |
| 40.000 Abläufe je Betriebsart | Laut Hauptagent bestanden |
| Host-Smoke-Test | Laut Hauptagent bestanden |
| `STATUS.md:32` | Teststatistik korrekt |
| `docs/DATA-FORMAT.md:38` | Unbekannter Auslöser dokumentiert |
| `PLAN.md:290–291` | Implementierung vorhanden |

Die umfangreiche zusätzliche Zufallsausführung habe ich nicht unabhängig wiederholt. W212 ist aus der Implementierung und dem dokumentierten Hostverhalten hergeleitet.

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

## 6. Merge-Urteil

W211, H121 und die Implementierung zu H122 sind behoben. Bei Verbrauch, Eigentumsprüfung und Begrenzung der Historie habe ich keinen neuen Merge-Blocker festgestellt.

**Ein verbleibender Blocker ist W212:** Ein späterer Knopfdruck darf keinen zeitlich früher begonnenen Lauf als manuell kennzeichnen. Dafür genügt eine gerichtete Zeitprüfung mit Regressionstest.

H123 und H124 können als Folgepunkte weitergeführt werden.

**Merge-Freigabe für `7e22321`: Nein.**

---

## Umgang mit den Befunden (Hauptagent)

| Befund | Ergebnis |
|---|---|
| W212 | Behoben: Nur ein Knopfdruck vor dem Laufbeginn zählt; bei gleicher Millisekunde bleibt der Auslöser unbekannt. Mehrere Knopfdrücke werden einzeln verfolgt |
| H123 | Teilweise: Der Zufallstest stellt Events jetzt verspätet zu oder verliert sie beim Abbruch. Rest bleibt Folgepunkt |
| H124 | Kommentar berichtigt; Hostnachweis mit Verbrauch vor dem Absturz bleibt Folgepunkt |

Mit der verspäteten Zustellung fand der Zufallstest einen weiteren Fall (zweiter Knopfdruck, bevor der Start des ersten gemeldet ist), der mit behoben ist. Einmalig mit 20000 Abläufen je Betriebsart ausgeführt. Ohne die Korrektur zu W212 schlägt ein Test fehl.
