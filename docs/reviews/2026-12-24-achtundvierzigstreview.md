# Review 48 – Laufhistorie `runs.json`

**Stand:** 24.12.2026 · `feat/run-history` · HEAD `522a279` · Basis `7aced48` (`main`) · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` bestanden – Lint, beide Typechecks und **546/546 Tests in 41 Dateien**.

Die Prüfung ergibt **vier kritische Befunde, neun Warnungen und vier Hinweise**. Die Nummerierung setzt die bisherigen projektweiten Reihen fort.

## 🔴 Kritisch

### K166 – Fremde Sessions können in der Laufhistorie eines Bots landen

**`src/index.ts:7198–7219`, `src/run-history.ts:205–216, 274–278, 310–322`**

Die Zuordnung eines Laufs erfolgt anhand der gespeicherten Session-ID. `readSessionInfoForOwnership()` prüft die Identität der zurückgegebenen Session, aber die Historie verwendet anschließend keine der vorhandenen Eigentumsprüfungen.

**Auslöser:**

1. Ein Bot enthält eine veraltete oder falsche Session-ID in `previousSessions`.
2. Der betreffende Chat gehört inzwischen einem anderen Agenten oder ist eine Team-Session.
3. Der Host meldet einen Lauf dieses Chats.
4. `owner()` ordnet ihn dem ersten passenden gespeicherten Bot zu.

**Folge:** Auslöser, Verbrauch, Zeiten und gegebenenfalls Fehlermeldungen eines fremden Chats werden dauerhaft dem falschen Bot zugeordnet. Bei einem Bot mit Routine wird zusätzlich der Chatkontext gelesen.

Der bestehende Schutz in `listChats` (`src/index.ts:12412–12418`) verhindert genau diese Zuordnung bereits. `tests/review13.test.ts:1094–1126` enthält geeignete Gegenbeispiele.

**Fix:** Vor der Aufnahme eines Laufs die vorhandenen Eigentumsprüfungen für Agenten, Teams und Delegationen verwenden. Bei Konflikten oder fehlendem Nachweis keine fremden Daten übernehmen. Bereits bestätigte Delegationen benötigen einen bis zur Verarbeitung gültigen Nachweis.

### K167 – `sync` und Start-Event können denselben Lauf doppelt erfassen

**`src/run-history.ts:205–215, 218–239, 274–278, 354–364`**

Die gemeinsame Queue verhindert parallele Änderungen am Array. Sie verhindert keine doppelte Verarbeitung desselben Laufs.

**Auslöser:**

1. Nach einer Wiederverbindung beginnt `sync()`.
2. Während des Abgleichs startet und endet ein kurzer Lauf.
3. Start- und Ende-Event warten bereits in der Queue.
4. `syncSession()` liest die inzwischen abgeschlossene Session und legt den Lauf vollständig an.
5. Das wartende Start-Event findet keinen offenen Lauf. `onStarted()` legt einen zweiten Eintrag an.
6. Das Ende-Event beendet diesen zweiten Eintrag.

**Folge:** Zwei Historieneinträge für einen tatsächlichen Lauf. Bei einem fehlenden Ende-Event bleibt zusätzlich ein falscher laufender Eintrag stehen.

Die Prüfung in `onStarted()` berücksichtigt ausschließlich `openRun()`. Der entsprechende Duplikatschutz für bereits abgeschlossene Läufe fehlt.

**Fix:** Start- und Ende-Events gegen die Identität des bereits erfassten Laufs abgleichen, einschließlich abgeschlossener Einträge. Einen Regressionstest mit verzögertem `sync` und gleichzeitig eintreffenden Events ergänzen.

### K168 – Verzögerte Eventverarbeitung kann den Verbrauch des folgenden Laufs dem vorherigen zuschlagen

**`src/run-history.ts:72–80, 205–215, 218–239, 326–331`**

Der Verbrauch wird beim Abarbeiten der Queue aus dem dann aktuellen Sessionzustand gelesen. Die Zuordnung dieses Zustands zum betreffenden Lauf wird beim Abschluss nicht geprüft.

**Konkreter Ablauf:**

| Zeitpunkt | Session-Gesamtverbrauch |
|---|---:|
| Beginn Lauf A | 100 Tokens |
| Ende Lauf A | 150 Tokens |
| Ende Lauf B | 230 Tokens |

Das Ende-Event von A wird wegen eines langsamen Abgleichs oder Dateizugriffs erst nach Abschluss von B verarbeitet.

`onEnded()` liest 230 Tokens und berechnet für A einen Verbrauch von 130 Tokens. Tatsächlich hat A 50 Tokens verbraucht. Für B kann anschließend `usage: null` entstehen.

**Folge:** Die Historie zeigt einen falschen Verbrauch pro Lauf. Dieselben Daten wären als Grundlage für die geplanten Kosten- und Tokenlimits ungeeignet.

**Fix:** Den gelesenen Sessionzustand anhand von `busy` und Laufbeginn zuordnen. Zugehörige Verbrauchs-Events berücksichtigen. Ist die Zuordnung nicht mehr möglich, den Verbrauch als unbekannt kennzeichnen.

### K169 – Verbrauch von Delegationen geht trotz `observe()` verloren

**`src/index.ts:1880–1883, 1902–1905, 10129–10130, 13250`**
**`src/run-history.ts:72–80, 165–169, 205–215, 284–308`**

Hier bestehen zwei konkrete Verlustpfade.

**Ablauf A – verzögerte Verarbeitung:**

1. Das Start-Event einer Delegation wartet in der Queue.
2. Die Teilaufgabe endet.
3. `observe()` merkt sich beispielsweise 700 Tokens.
4. Die temporäre Session wird gelöscht.
5. Erst jetzt verarbeitet `onStarted()` das Start-Event.
6. `readSession()` findet keine Session mehr, `baseOf()` liefert `null`.
7. `usageBetween(null, total)` liefert ebenfalls `null`.

Der vor der Löschung gesicherte Verbrauch kann damit nicht mehr verwendet werden.

**Ablauf B – Neustart:**

1. Eine Delegation bleibt nach einem Absturz mit einem offenen Historieneintrag zurück.
2. Die Startbereinigung liest und löscht die temporäre Session.
3. `observe()` speichert deren letzten Verbrauch.
4. Erst danach wird `runHistory.load()` ausgeführt.
5. `totals.clear()` verwirft den zuvor gesicherten Wert.

**Folge:** Gerade die Verbrauchsdaten der anschließend unwiederbringlich gelöschten Sessions gehen verloren.

Der Test `tests/run-history.test.ts:127–139` deckt den günstigen zeitlichen Ablauf ab.

**Fix:** Für nachweislich neu angelegte Delegationssessions einen gesicherten Anfangsstand festhalten. Die abschließende Beobachtung mit der Historienverarbeitung koordinieren und die Historie vor der Startbereinigung laden beziehungsweise deren Beobachtungen erhalten.

---

## 🟠 Warnungen

### W192 – Das Ein-Sekunden-Zeitfenster verschluckt eigenständige Läufe

**`src/run-history.ts:9–10, 207–214, 222–225, 263–277`**

Beginnt ein zweiter Lauf beispielsweise 400 Millisekunden nach dem ersten und fehlt das erste Ende-Event, behandelt `onStarted()` den neuen Beginn als Duplikat.

Beim Wiederverbinden kann `syncSession()` aus demselben Grund zwei kurze Läufe zusammenfassen. Außerdem werden nachzutragende Läufe innerhalb der ersten Sekunde nach `since` ausgeschlossen.

**Folge:** Fehlende Läufe, zusammengefasster Verbrauch und falsche Ergebnisse.

**Fix:** Die vom Host gelieferte Startzeit als primäres Identitätsmerkmal verwenden. Die zeitliche Toleranz ausschließlich für die Zuordnung eines Events zu seinem Hostzeitpunkt einsetzen.

### W193 – Ein verspätetes Ende-Event kann den falschen Lauf abschließen

**`src/run-history.ts:218–239`**

`onEnded()` verwendet den offenen Lauf derselben Session, ohne zu prüfen, ob das Ende zeitlich zu ihm gehört.

**Ablauf:** Lauf A endet, sein Ende-Event wird verspätet verarbeitet. Ein Abgleich hat bereits Lauf B als offen erfasst. Das alte Ende-Event beendet B mit Ergebnis und gegebenenfalls Fehlermeldung von A.

`Math.max(created, run.started)` verdeckt dabei sogar den widersprüchlichen Zeitstempel.

**Folge:** Ein aktiver Lauf erscheint als beendet. Sein tatsächlicher Abschluss kann anschließend verworfen werden.

**Fix:** Veraltete Ende-Events erkennen und einem passenden historischen Lauf zuordnen oder ignorieren.

### W194 – Nach einem Ordnerwechsel fehlen Läufe früherer Chats

**`src/index.ts:7209–7219`, `src/shared-instance.ts:121–128, 172–177`, `src/run-history.ts:326–331, 369–380`**

Die Live-Zuordnung berücksichtigt `previousSessions` und Delegationen. Die Sessionliste für den nachträglichen Abgleich enthält dagegen ausschließlich aktuelle Agenten- und Team-Sessions sowie bereits offen erfasste Läufe.

**Auslöser:** Der erste Ordner wird geschlossen. Während des Wiederverbindens startet und endet ein Lauf in einem früheren Chat, dessen Start zuvor noch nicht erfasst wurde.

**Folge:** Der nachfolgende Abgleich berücksichtigt diesen Chat nicht. Der Lauf fehlt dauerhaft.

**Fix:** Auch bestätigte frühere Chats und relevante Delegationssessions in den Abgleich aufnehmen. Den Wechsel des tatsächlich abonnierenden Ordners mit einem laufenden und einem vollständig während der Unterbrechung ausgeführten Lauf testen.

### W195 – Beim Schließen können ausstehende Einträge verloren gehen

**`src/shared-instance.ts:172–178`, `src/index.ts:7192–7197`, `src/run-history.ts:142–159, 355–365`**

Beim Schließen des letzten Ordners wird das Signal sofort abgebrochen und der gemeinsame Kern aus der Registry entfernt. Die bereits eingereihten Historienoperationen werden weder abgewartet noch kontrolliert verworfen.

**Auslöser:** Ein Ende-Event wurde empfangen, wartet aber noch auf die Verarbeitung. Der letzte Ordner wird geschlossen.

**Folge:** Der Schreibcallback kehrt wegen `closed.aborted` erfolgreich zurück, obwohl keine Speicherung erfolgt ist. Bei einer inzwischen gelöschten Session ist der Verlust möglicherweise dauerhaft. Ein bereits begonnener Schreibvorgang kann außerdem noch mit einem neu gestarteten Kern zusammentreffen.

**Fix:** Neue Ereignisse beim Schließen stoppen, die aktive Historienqueue kontrolliert abschließen und den Kern erst danach freigeben. Übersprungene Schreibvorgänge nicht als erfolgreich behandeln.

### W196 – Beschädigte Einträge können als gültig akzeptiert und überschrieben werden

**`src/run-history.ts:103–121, 149–159, 165–169`, `src/types.ts:155–188`**

`parseRuns()` prüft nur einen Teil des Datenvertrags. Unter anderem fehlen Prüfungen für Besitzer, Namen, Auslöser, Ende, Verbrauch, Anfangsverbrauch und mehrere gleichzeitig offene Läufe derselben Session.

Beispielsweise besteht dieser Eintrag sämtliche aktuellen Prüfungen:

```json
{
  "id": "r1",
  "sessionID": "s1",
  "kind": "agent",
  "started": 1000,
  "outcome": "running",
  "base": "defekt"
}
```

**Folge:** Die Datei gilt als verwendbar und kann beim nächsten Ereignis neu geschrieben werden. Eine beschädigte `base` kann beim Abschluss verschwinden; fehlerhafte Zuordnungen beeinflussen zudem die Aufbewahrungsgrenzen.

Das widerspricht der umfassenden Zusicherung aus `docs/DATA-FORMAT.md:37`.

**Fix:** Den bekannten Vertrag vollständig validieren, unbekannte Zusatzfelder weiterhin erhalten und bei ungültigen Einträgen die Datei unangetastet lassen.

### W197 – Eine Spezialdatei namens `runs.json` kann den Pluginstart blockieren

**`src/index.ts:5441–5445, 7188–7190, 7225–7229, 13250`**

`runs.json` wird nach der Pfadprüfung unmittelbar über `fs.readFile()` eingelesen. Anders als beim Rohdatei-Export findet keine Prüfung auf eine reguläre Datei statt.

**Auslöser:** Im Datenordner befindet sich an dieser Stelle eine Named Pipe ohne schreibende Gegenstelle.

**Folge:** Das Lesen kann unbefristet warten. Da `recordRuns()` beim Setup und bei der Besitzübernahme abgewartet wird, kann die optionale Historie den Start beziehungsweise die Übernahme blockieren. Eine außergewöhnlich große Datei kann zusätzlich erhebliche Speicherlast verursachen.

**Fix:** Nicht blockierend öffnen, den Dateideskriptor prüfen und eine angemessene Größenbegrenzung festlegen. Das vorhandene Verfahren in `withRawFile()` bietet dafür eine Grundlage.

### W198 – Fehlermeldungen können sensible Inhalte dauerhaft speichern

**`src/run-history.ts:228–236, 333–339`, `docs/DATA-FORMAT.md:33`, `README.de.md:125`**

Der vollständige Anfang einer vom Host gelieferten Fehlermeldung wird bis zu 500 Zeichen gespeichert. Die Kürzung entfernt keine vertraulichen Inhalte.

**Auslöser:** Ein Provider oder Werkzeug nimmt einen Ausschnitt der Anfrage, vertrauliche Parameter oder andere Nutzdaten in seine Fehlermeldung auf.

**Folge:** Diese Inhalte landen in `runs.json` und werden über `listRuns` zurückgegeben. Der bestehende Test prüft lediglich, dass ein getrenntes `response.body` nicht gespeichert wird (`tests/run-history.test.ts:76–84`).

**Fix:** Fehler auf ausdrücklich vorgesehene, bereinigte Informationen reduzieren. Datenschutztest mit sensiblen Inhalten direkt im Meldungstext ergänzen. Die Dokumentation entsprechend präzisieren.

### W199 – Manuelle Auslöser können dem nächsten fremden Start zugeordnet werden

**`src/index.ts:8086–8087, 12464–12466`, `src/run-history.ts:172–185, 303–304`**

`expect()` speichert vor dem Promptversand einen Zeitpunkt. Bei fehlgeschlagenem Versand wird er nicht entfernt. Dasselbe Problem besteht, wenn ein Prompt einem bereits laufenden Auftrag beitritt und kein neues Start-Event erzeugt.

**Auslöser:** Ein manueller Versand schlägt fehl. Wenige Sekunden später startet in derselben Session eine Routine.

**Folge:** `takeExpected()` verbraucht den veralteten Eintrag und klassifiziert den Routinelauf als `manual`. Ein späterer tatsächlicher manueller Start kann umgekehrt als Chat erscheinen.

**Fix:** Erwartungen bei eindeutig fehlgeschlagenem Versand zurücknehmen, abgelaufene Einträge entfernen und eine vorhandene Automationserkennung berücksichtigen.

### W200 – Externe Löschung und spätere Änderungen können die zugesicherte Schreibsperre aufheben

**`src/index.ts:4717–4724, 7192–7197`, `src/run-history.ts:149–159`, `docs/DATA-FORMAT.md:37`**

Der Konfliktschutz erkennt geänderten Dateiinhalt korrekt. Bei einer fehlenden Datei wird die Prüfung jedoch übersprungen; ein erkannter Schreibkonflikt setzt außerdem nur `writeError`.

**Ablauf:**

1. Eine externe Bearbeitung wird erkannt.
2. Der erste Speicherversuch scheitert erwartungsgemäß.
3. Die externe Datei wird verschoben oder gelöscht.
4. Das nächste Lauf-Event legt `runs.json` aus dem alten Arbeitsspeicher erneut an.

**Folge:** Die Historie schreibt innerhalb desselben Starts wieder auf die Festplatte, obwohl die Dokumentation nach einer externen Änderung ausschließlich Speicherung im Arbeitsspeicher verspricht.

**Fix:** Für die Historie einen erkannten externen Konflikt bis zum nächsten Laden dauerhaft sperren. Die beabsichtigte Behandlung einer externen Löschung ausdrücklich festlegen und testen.

---

## 🟡 Hinweise

### H105 – Die angegebenen Aufbewahrungsgrenzen sind keine festen Höchstwerte

**`src/run-history.ts:83–100, 333–338`, `tests/run-history.test.ts:270–275`, `docs/DATA-FORMAT.md:31`, `PLAN.md:290`**

Offene Läufe bleiben ausdrücklich über den Grenzen erhalten. Der Test bestätigt bereits drei aufbewahrte Einträge bei einer Gesamtgrenze von zwei.

Zusätzlich zählt `ownerKey()` Mitgliederläufe zum Agenten. `listRuns({ teamId })` liefert dagegen auch Mitgliederläufe. Ein Team kann somit mehr als 100 zugeordnete Einträge erhalten.

**Folge:** Die Angaben „höchstens 100“ und „500 insgesamt“ sind zu absolut. Bei mehr als 500 Einträgen kann die Standardabfrage ältere offene Läufe ausblenden.

**Empfehlung:** Zählweise und Ausnahme für offene Läufe dokumentieren. Eine gesonderte Abfrage aller laufenden Einträge vorsehen.

### H106 – Die Verarbeitung besitzt keine Begrenzung für wartende Events

**`src/run-history.ts:137–145, 149–159, 326–331, 357–365`**

`followRuns()` nimmt Events ohne Abwarten entgegen. Gleichzeitig verarbeitet eine gemeinsame Queue sämtliche Sessions, vollständige Dateischreibvorgänge und Abgleiche nacheinander.

**Auslöser:** Viele parallele Sessions oder ein langsamer Hostzugriff während eines Abgleichs.

**Folge:** Die Queue kann wachsen, Verbrauchsdaten werden verspätet gelesen und die zeitlichen Probleme aus K167 und K168 verschärfen sich. `observe()` kann außerdem Verbrauchswerte für bereits abgeschlossene Delegationen hinterlassen, wenn danach kein weiterer Abschluss erfolgt.

**Empfehlung:** Verbrauchsaktualisierungen je Session zusammenfassen, nicht mehr benötigte Einträge entfernen und verzögerte Hostantworten testen.

### H107 – Host-Smoke-Test deckt die Übergabe des Event-Abos nicht ab

**`scripts/host-smoke.mjs:298–322, 381–399`, `tests/harness.ts:684–703`, `tests/run-history.test.ts:244–266`**

Der zweite Ordner wird geöffnet und für einen Lauf verwendet. Der das Event-Abo tragende erste Ordner bleibt dabei geöffnet. Der separate Wiederverbindungstest verwendet einen künstlichen Stream ohne gemeinsamen Plugin-Kern.

**Folge:** Die Kombination aus `gone`, Wechsel zur nächsten Instanz, genau einem neuen Abo und abschließendem `closed` ist nicht nachgewiesen.

**Empfehlung:** Einen Integrationstest mit zwei Instanzen ergänzen: erste schließen, Wiederverbindung abwarten, Lauf erfassen, zweite schließen und anschließend auf ausbleibende weitere Abos prüfen.

### H108 – Vollständigkeit des nachträglichen Abgleichs ist begrenzt

**`src/run-history.ts:243–280`, `docs/OPENCODE-API.md:44–47, 82–88`, `STATUS.md:266`**

Die Session liefert ausschließlich den letzten bekannten Laufzustand.

**Auslöser:** Während einer längeren Unterbrechung werden drei Läufe derselben Session vollständig ausgeführt.

**Folge:** Der Abgleich kann höchstens den letzten davon rekonstruieren. Selbst nach Behebung der zeitlichen Fehler bleiben die beiden früheren Läufe ohne zusätzliche Ereignisquelle unbekannt.

**Empfehlung:** Diese Grenze ausdrücklich dokumentieren und bei der späteren Einführung verbindlicher Tageslimits berücksichtigen. Die unterbrochene Aufzeichnung sollte für den Nutzer erkennbar sein.

---

## Positiv geprüft

- Die reguläre Versionsprüfung weist neuere und ungültige Dateiversionen zurück.
- Syntaxfehler und die bisher erkannten Strukturfehler von `runs.json` verhindern keine normalen Bot-RPCs.
- `runs.json` erweitert den Rohdatei-Export aus Goal 1 nicht.
- Unbekannte Felder der Datei und bestehender Laufeinträge werden grundsätzlich erhalten.
- Ein normaler externer Inhaltswechsel wird vor dem Ersetzen erkannt.
- Der gemeinsame Kern startet grundsätzlich nur ein Event-Abo.
- Bereits beobachtete Abstürze werden anhand des Prozessstarts berücksichtigt.
- Kosten und Tokenarten werden getrennt geführt; fehlende Werte führen grundsätzlich zu `usage: null`.
- Der Ersatz-Modellserver des Smoke-Tests ist an `127.0.0.1` gebunden und verwendet eine getrennte Testkonfiguration.
- `STATUS.md:32` nennt korrekt 546 Tests in 41 Dateien.

## Testumfang und Grenzen der Prüfung

| Prüfung | Ergebnis |
|---|---|
| `npm run check` | ✅ Bestanden |
| Lint | ✅ Bestanden |
| Beide Typechecks | ✅ Bestanden |
| Vitest | ✅ 546/546 |
| Direkte Prüfung der genannten Dateien | ✅ Durchgeführt |
| `npm run test:host` | ⚠️ Ausführung vom Review-Preset abgewiesen |
| Zusätzliche isolierte Laufzeit-Gegenproben | ⚠️ Ausführung vom Review-Preset abgewiesen |
| Arbeitsbaum nach der Prüfung | ✅ Sauber |

Die zusätzlichen Fehlerabläufe sind aus dem Code hergeleitet. Eine unabhängige Laufzeitreproduktion war aufgrund der Ausführungsrechte nicht möglich. Die Schutzregeln wurden unverändert gelassen.

## Bewertung von Goal 2

Die beiden abgehakten Punkte in `PLAN.md:290–291` sind **noch nicht vollständig erfüllt**.

Die Grundlage für eine Laufhistorie ist vorhanden. Für verlässliche Kosten- und Tokenlimits müssen insbesondere Fremdzuordnungen, doppelte Läufe, falsche Verbrauchsdifferenzen und verlorene Delegationsdaten behoben sein.

## Merge-Urteil

**❌ Keine Merge-Freigabe für `522a279`.**

Vor dem Merge sind mindestens **K166–K169** sowie die wichtigen Warnungen zur Datenintegrität, Startblockade und zum Datenschutz zu beheben und mit Regressionstests abzusichern.

Anschließend gezieltes Nachreview einschließlich der zeitlichen Überschneidungen zwischen Eventverarbeitung, Abgleich, Delegationsbereinigung und Ordnerwechsel.

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

---

## Umgang mit den Befunden (Hauptagent)

| Befund | Ergebnis |
|---|---|
| K166 | Behoben: Läufe von Bots und Teams nur bei bestätigter Session; Delegationen gelten über die Zuordnung dieses Prozesses als bestätigt |
| K167, W192, W193 | Behoben: Läufe werden über die Startzeit des Hosts erkannt, auch bereits abgeschlossene; ein Ende trifft nur einen Lauf, der vorher begann |
| K168 | Behoben: Session wird beim Eintreffen des Events gelesen und dem Lauf zugeordnet; sonst zählen die Verbrauchs-Events, und ist der Anfangsstand unklar, bleibt der Verbrauch unbekannt |
| K169 | Behoben: neue Delegationen beginnen bei null; vor dem Laden abgelesene Werte bleiben erhalten |
| W194 | Behoben: Abgleich umfasst frühere Chats und Delegationen |
| W195 | Behoben: Der Kern schreibt beim Schließen zu Ende (höchstens 3 Sekunden), ein neuer wartet darauf |
| W196, W197 | Behoben: vollständige Prüfung der Einträge; nur normale Dateien bis 20 MB, ohne zu blockieren |
| W198 | Behoben: nur Art und Statuscode des Fehlers, keine Meldung |
| W199 | Behoben: Vormerkung wird bei Absage verworfen, Routinen haben Vorrang |
| W200 | Behoben für Konflikte (gesperrt bis zum nächsten Start); Verhalten bei gelöschter Datei dokumentiert |
| H105, H108 | Dokumentiert in `docs/DATA-FORMAT.md` |
| H106 | Teilweise: Sessions werden sofort gelesen und übrige Werte aufgeräumt; die Warteschlange bleibt unbegrenzt |
| H107 | Integrationstest mit zwei Ordnern ergänzt (Vitest, nicht im Host-Test) |

Zu K166–K169, W193–W195, W197, W199 und W200 ist geprüft, dass ein Test ohne die Korrektur fehlschlägt.
