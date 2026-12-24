# Review 50 – Nachreview der Laufhistorie

**Stand:** 24.12.2026 · `feat/run-history` · HEAD `6213594` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt und bestanden. Lint, beide Typechecks und **578/578 Tests in 41 Dateien** sind grün.

**Host-Smoke-Test:** Laut Hauptagent bestanden.

## 1. Einzelprüfung der Befunde aus Review 49

| Befund | Ergebnis | Beleg |
|---|---|---|
| K166 – Fremde Sessions | 🔴 **Teilweise offen** | Die Prüfung schützt offene Agenten- und Teamläufe. Ein nachfolgendes Ende-Event kann den geschützten Abschluss wieder überschreiben. Mitgliederläufe sind ausgenommen. `src/run-history.ts:265–269, 314–336, 352–355` |
| K170 – Alter Kern überschreibt neuen Stand | ✅ **Behoben** | Der alte Kern wartet auf den begonnenen Schreibvorgang. Der neue Kern wartet auf `closing`. `src/index.ts:7213–7223, 13293–13302`; `src/shared-instance.ts:170–175, 188–196` |
| K171 – Unterschiedliche Datenverzeichnisse | ✅ **Behoben** | Nach dem Warten wird der Schlüssel erneut bestimmt. Bis zur Bindung des Datenverzeichnisses folgt kein weiterer asynchroner Wartepunkt. `src/shared-instance.ts:170–176, 205–206`; `src/index.ts:472–477` |
| W192 – Schnelle aufeinanderfolgende Läufe | ✅ **Gemeldeter Ablauf behoben** | Ein vorher abgeschlossener Lauf blockiert die Erfassung des mittleren Laufs nicht mehr. `src/run-history.ts:275–282`; `tests/run-history.test.ts:606–622` |
| W199 – Manuelle Vormerkung | 🟠 **Teilweise offen** | Die Reihenfolge empfangener Ereignisse wird berücksichtigt. Nach einem erneuten Abgleich fehlt die Information über weiterhin aktive Läufe. `src/run-history.ts:415–418, 461–463, 476–483` |
| W201 – Nachgelieferte Verbrauchs- und Fehlerdaten | ✅ **Gemeldeter Ablauf behoben** | `incomplete` ermöglicht das Ergänzen eines bereits abgeschlossenen Laufs. `src/run-history.ts:224–227, 280–290, 324–338`; `tests/run-history.test.ts:640–651` |
| W202 – Vollständig unbeobachtete Delegation | ✅ **Gemeldeter Ablauf behoben** | Die Bereinigung kann einen fehlenden Mitgliederlauf samt Verbrauch nachtragen. `src/run-history.ts:423–439`; `tests/run-history.test.ts:653–662`. Verbleibender Verlustpfad siehe W206. |
| W203 – Unnötiges Lesen fremder Chats | ✅ **Behoben** | Ohne Zuordnung, aktiven Start oder offenen Eintrag erfolgt kein Sessionabruf. `src/run-history.ts:445–447`; `tests/run-history.test.ts:664–673` |
| W204 – Selbst erzeugte übergroße Datei | ✅ **Behoben** | Die UTF-8-Bytegröße wird vor dem Schreiben geprüft. `src/index.ts:7215–7216`; `tests/run-history.test.ts:675–680` |
| W205 – Blockierende Named Pipe | ✅ **Behoben** | Auch die Konfliktprüfung öffnet Dateien nicht blockierend und prüft den Dateityp. `src/index.ts:4707–4723`; `tests/run-history.test.ts:682–691` |
| H109 – Tatsächliches Wiederöffnen | ✅ **Behoben** | Zwei neue Ordner warten über die Timeoutgrenze hinaus; der neue Kern schreibt anschließend erfolgreich. `tests/run-history.test.ts:556–582` |
| H110 – Semantische Validierung | ✅ **Gemeldete Widersprüche behoben** | Leere IDs, negative Startzeiten und unzulässige Kombinationen von Abschlussverbrauch und Anfangsstand werden abgewiesen. `src/run-history.ts:119–140` |
| H111 – Sofortiges Schließen | ✅ **Behoben im geprüften Ablauf** | Der Integrationstest schließt unmittelbar nach den Ereignissen. `tests/run-history.test.ts:444–457`; `src/run-history.ts:515–523` |

## 2. Vor dem Merge zu beheben

### 🔴 K166 – Eigentumsverlust kann nachträglich überschrieben werden

**`src/run-history.ts:265–269, 310–336, 352–355`**
**`tests/run-history.test.ts:526–538`**

Die neuen Tests prüfen Eigentumsverlust über ein Ende-Event und über `sync()` getrennt. Ihre Kombination bleibt fehlerhaft.

**Auslöser:**

1. Für Agent A existiert ein offener Lauf.
2. Die Session gehört inzwischen einem anderen Agenten.
3. `sync()` erkennt den Eigentumsverlust und schließt den Lauf korrekt mit `unknown`, `ended: null` und `usage: null`.
4. Anschließend trifft ein Ende-Event derselben Session ein.
5. `lost()` greift nicht mehr, weil der Eintrag bereits abgeschlossen wurde.
6. Zeile 326 lässt gerade die Kombination `unknown` und `ended: null` ausdrücklich zur nachträglichen Ergänzung zu.
7. `update()` übernimmt Ergebnis, Endzeit und gegebenenfalls Fehlerart des fremden Laufs.

**Folge:** Der geschützte Abschluss wird wieder verändert. Fremde Ergebnisse erscheinen unter dem bisherigen Besitzer. Das widerspricht `docs/DATA-FORMAT.md:34`.

Hinzu kommt, dass `confirmed()` und `lost()` Mitgliederläufe grundsätzlich von der Eigentumsprüfung ausnehmen. Bei einem aus `runs.json` geladenen offenen Mitgliederlauf reicht die gespeicherte Zuordnung damit weiterhin aus, um aktuelle Sessionwerte zu übernehmen. Die geeignete Prüfung existiert bereits in `src/index.ts:1821–1841`.

**Fix:** Einen aufgrund eines Eigentumskonflikts abgeschlossenen Lauf von späteren Ergänzungen ausschließen. Bei vorhandenen Mitglieder-Sessions ebenfalls die Delegationszugehörigkeit prüfen. Die Behandlung bereits gelöschter, zuvor bestätigter Delegationen beibehalten.

**Regressionstests:** Eigentumswechsel → `sync()` → fremdes Fehler-Event sowie ein gespeicherter offener Mitgliederlauf mit widersprechenden Hostmetadaten.

---

### 🔴 K172 – Der Schließtimeout verwirft bereits eingereihte Schreibvorgänge

**`src/index.ts:7213–7223, 13293–13302`**
**`src/run-history.ts:186–204, 469–473, 488–489`**
**`tests/run-history.test.ts:556–582`**

K170 ist behoben: Ein alter Dateiersatz kann keinen neueren Kern mehr überholen. Die neue Freigabelogik erzeugt jedoch einen weiteren Verlustpfad.

**Auslöser:**

1. Ein Start-Event löst das Schreiben von `runs.json` aus.
2. Der Dateiersatz dauert länger als drei Sekunden.
3. Währenddessen treffen das Ende-Event und gegebenenfalls weitere Läufe ein. Sie stehen bereits in der Historienqueue.
4. Der letzte Ordner wird geschlossen.
5. Der Timer gewinnt gegen `runHistory.settled()`.
6. `runsReleased` wird auf `true` gesetzt.
7. Der erste Dateiersatz wird erfolgreich beendet.
8. Die wartenden Ereignisse werden anschließend verarbeitet. Ihre Schreibversuche scheitern an `runsReleased`.

`save()` fängt diesen Fehler ab. Der alte Kern endet, ohne die Änderungen dieser Ereignisse dauerhaft gespeichert zu haben.

Der neue K170-Test sendet das Ende-Event erst **nach** dem Wiederöffnen, in Zeile 574. Damit deckt er diesen Ablauf nicht ab.

**Folge:** Bereits empfangene Ergebnisse, Fehlerarten und Verbrauchsdaten können verloren gehen. Bei inzwischen gelöschten Delegations-Sessions ist eine Wiederherstellung unter Umständen unmöglich.

Der Fehler ist auch ohne dauerhaft ausgefallenen Host erreichbar. Eine ausreichend langsame Dateisystemoperation genügt.

**Fix:** Den Timeout gezielt auf ausstehende Hostantworten anwenden. Bereits eingereihte Arbeiten mit verfügbaren Daten müssen nach dem laufenden Dateiersatz noch gespeichert werden können, bevor die Schreibberechtigung des alten Kerns endet.

**Regressionstest:** Den vorhandenen Test erweitern: Start schreiben und `rename()` anhalten, Ende vor `leave()` senden, mehr als drei Sekunden warten, Dateiersatz freigeben und den gespeicherten Abschluss vor einem weiteren Event des neuen Kerns kontrollieren.

---

### 🟠 W206 – Delegationsbereinigung verliert Verbrauch bei gleichzeitigem Abgleich

**`src/run-history.ts:342–349, 423–439, 479–485`**
**`src/index.ts:1881–1884, 1903–1906`**

Die neue `observe()`-Implementierung unterscheidet zwei Fälle:

- Ein offener Lauf existiert: Gesamtverbrauch im Arbeitsspeicher vormerken.
- Noch kein Lauf existiert: Delegation vollständig nachtragen.

Ein bereits unvollständig abgeschlossener Lauf wird übergangen.

**Auslöser:**

1. Der Start einer Delegation wurde erfasst.
2. Beim Wechsel eines Ordners wird das Event-Abo unterbrochen; das Ende geht verloren.
3. Der erneute Abgleich wird eingereiht und bearbeitet zunächst andere Sessions.
4. Die Delegationsbereinigung liest den bestätigten Endstand von beispielsweise 700 Tokens und reiht `observe()` hinter dem Abgleich ein.
5. Die temporäre Session wird gelöscht.
6. `syncSession()` erreicht die Delegation, findet die Session nicht mehr und schließt den Lauf mit unbekanntem Verbrauch ab.
7. `observe()` wird ausgeführt. Es findet weder einen offenen Lauf noch eine Session ohne bisherigen Historieneintrag.

Die verfügbaren 700 Tokens werden verworfen. Auch das tatsächlich ermittelte Ergebnis kann fehlen.

**Folge:** Dauerhafter Verlust nachweislich verfügbarer Verbrauchsdaten bei einem regulären Ordnerwechsel mit laufender Delegation.

Der neue W202-Test beginnt mit einer vollständig leeren Historie. Der K169-Test erfasst die Bereinigung vor dem Abgleich. Beide Reihenfolgen funktionieren.

**Fix:** Eine bestätigte Bereinigung muss auch einen bereits unvollständig abgeschlossenen Mitgliederlauf desselben Besitzers und Startzeitpunkts ergänzen können. Verbrauch und vorliegendes Ergebnis anschließend speichern.

**Regressionstest:** Start erfassen, Abgleich verzögern, Bereinigung mit Endstand einreihen, Session entfernen, Abgleich freigeben und anschließend den gespeicherten Verbrauch prüfen.

---

### 🟠 W199 – Nach Wiederverbindung kann eine manuelle Vormerkung erneut veralten

**`src/run-history.ts:229–233, 368–376, 415–418, 461–463, 476–483`**

Die neue Menge `active` löst das ursprüngliche Problem mit einer verzögerten Historienqueue. Beim Abgleich wird sie jedoch vollständig geleert.

**Auslöser:**

1. Ein Bot läuft.
2. Das Abo wechselt zu einem anderen offenen Ordner.
3. `sync()` leert `active`.
4. Der Host bestätigt beim Abgleich, dass der vorhandene Lauf weiterhin aktiv ist. `active` wird dabei nicht wieder ergänzt.
5. Der Nutzer sendet über den manuellen Startknopf einen weiteren Auftrag. Der Host reiht ihn in den laufenden Lauf ein.
6. `expect()` hinterlegt trotzdem eine Vormerkung.
7. Der nächste gewöhnliche Chatlauf beginnt innerhalb von zehn Sekunden und verbraucht diese Vormerkung.

**Folge:** Ein regulärer Chatlauf wird als manueller Start ausgewiesen.

Die relevante Hostsemantik ist in `docs/OPENCODE-API.md:88` dokumentiert.

**Fix:** Die Information über aktive Sessions beim Abgleich wiederherstellen und dabei inzwischen empfangene Start- und Ende-Events berücksichtigen. Alternativ die Vormerkung unmittelbar mit dem bestätigten Ausführungszustand verknüpfen.

**Regressionstest:** Lauf beginnen → Abgleich bei weiterhin aktivem Lauf → manuellen Auftrag einreihen → bisherigen Lauf beenden → normalen Chatlauf beginnen.

## 3. Folgepunkte ohne Merge-Blockade

### 🟠 W207 – Delegationsnachtrag berücksichtigt den Aufzeichnungsbeginn nicht

**`src/run-history.ts:397–411, 423–435`**
**`src/index.ts:10172–10173, 13292`**
**`docs/DATA-FORMAT.md:31`**

Beim Start werden ausstehende Delegationsbereinigungen bereits vor dem Laden der Historie ausgeführt. Die neue Nachtragslogik übernimmt die dabei gelesenen Sessions nachträglich.

Anders als `syncSession()` prüft sie nicht, ob `busy` vor `since` liegt.

**Folge:** Bei erstmaliger Einrichtung oder nach einem bewussten Neuanfang der Historie kann eine ältere ausstehende Delegation nachgetragen werden.

**Empfehlung:** Für vollständig neue Nachträge dieselbe zeitliche Grenze wie beim Abgleich verwenden. Bereits vorhandene offene Einträge weiterhin abschließen.

Das betrifft eine besondere Wiederherstellungssituation und verursacht keinen Verlust vorhandener Historieneinträge. Ein Folgepunkt genügt.

### 🟡 H112 – Größenbegrenzung bei der Konfliktprüfung ergänzen

**`src/index.ts:4707–4719, 7211–7220`**

`readRegularFile()` erhält beim Laden von `runs.json` die Grenze von 20 MiB. Bei der späteren Konfliktprüfung bleibt der Standardwert `Infinity`.

Wird die Datei im Betrieb von außen durch eine sehr große reguläre Datei ersetzt, kann die Konfliktprüfung sie vollständig in den Speicher lesen.

Die ursprüngliche Blockade durch eine Named Pipe ist behoben.

**Empfehlung:** Für `runs.json` auch beim Konfliktlesen die Größenbegrenzung anwenden. Zusätzlich `O_NOFOLLOW` entsprechend dem vorhandenen Verfahren in `src/index.ts:5489` prüfen.

### 🟡 H113 – Ergänzende Tests für H110 fehlen

**`src/run-history.ts:119–155`**
**`tests/run-history.test.ts:459–476`**

Die neue Validierung weist die gemeldeten ungültigen Kombinationen ab. Die vorhandene Testtabelle enthält allerdings keine gezielten Fälle für leere IDs, negative Startzeiten, Abschlussverbrauch bei laufendem Eintrag oder einen verbliebenen Anfangsstand bei abgeschlossenem Lauf.

Außerdem akzeptiert Zeile 155 weiterhin einen negativen Wert für `since`.

**Empfehlung:** Diese Fälle in die bestehende Testtabelle aufnehmen und `since` ebenfalls auf nicht negative Zeitwerte begrenzen.

### 🟡 H114 – Dokumentation zum nachgetragenen Verbrauch präzisieren

**`docs/DATA-FORMAT.md:35–37`**
**`src/run-history.ts:246–259, 430–435`**

Die Dokumentation beschreibt nachgetragene Läufe allgemein als Läufe ohne Verbrauch. Die neue Delegationsbereinigung kann dagegen den vollständigen Verbrauch einer unbeobachteten Teilaufgabe nachtragen.

**Empfehlung:** Diese sinnvolle Ausnahme ausdrücklich dokumentieren.

## 4. Tests und Projektstand

| Prüfung | Ergebnis |
|---|---|
| Arbeitsbaum und Branch | Sauber, `feat/run-history` |
| Lint | Bestanden |
| Server-Typecheck | Bestanden |
| GUI-Typecheck | Bestanden |
| Vitest | **578/578 bestanden** |
| Host-Smoke-Test | Laut Hauptagent bestanden |
| `STATUS.md:32` | Teststatistik korrekt |
| `STATUS.md:266` | Fehlende Hostprüfung der Delegationen korrekt ausgewiesen |
| `PLAN.md:290–291` | Umsetzung vorhanden; Zuordnung und dauerhafte Verbrauchserfassung noch mit den genannten Einschränkungen |

Die neuen Regressionstests verbessern insbesondere die Absicherung des Wiederöffnens, schneller Läufe und der Konfliktprüfung. Der bestehende Folgepunkt H106 zur unbegrenzten Warteschlange bleibt außerhalb dieses Nachreviews bestehen.

Die zusätzlichen Fehlerabläufe sind aus der Implementierung und den vorhandenen Testabläufen hergeleitet. Ich habe dafür keine eigenen Testdateien angelegt.

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

## 5. Merge-Urteil

Vor dem Merge müssen vier Punkte geschlossen werden:

1. **K166:** Eigentumsverlust auch gegenüber später eintreffenden Ereignissen und bei vorhandenen Mitgliederläufen absichern.
2. **K172:** Bereits empfangene Historienänderungen beim Schließtimeout erhalten.
3. **W206:** Bestätigten Delegationsverbrauch bei gleichzeitigem Abgleich dauerhaft sichern.
4. **W199:** Manuelle Vormerkungen nach der Wiederverbindung korrekt behandeln.

W207 und H112–H114 können als Folgepunkte weitergeführt werden.

**Merge-Freigabe für `6213594`: Nein.**

---

## Umgang mit den Befunden (Hauptagent)

| Befund | Ergebnis |
|---|---|
| K166 | Behoben: Nach einem Besitzwechsel abgeschlossene Läufe werden nicht mehr ergänzt; Teilaufgaben werden ebenfalls gegen ihre Session geprüft |
| K172 | Behoben: Die Zeitgrenze gilt nur noch für Antworten des Hosts; bereits Eingereihtes wird vor der Freigabe gespeichert |
| W206 | Behoben: Die Bereinigung ergänzt auch einen vom Abgleich bereits geschlossenen Lauf |
| W199 | Behoben: Der Abgleich stellt fest, welche Sessions noch laufen; neuere Events haben Vorrang |
| W207 | Behoben: Nachträge nur ab Beginn der Aufzeichnung |
| H112 | Größengrenze auch bei der Konfliktprüfung; Verknüpfungen prüft weiterhin `assertNoSymlinkEscape` |
| H113, H114 | Testfälle, Prüfung von `since` und Dokumentation ergänzt |

Zu K166, K172, W199, W206 und W207 ist geprüft, dass ein Test ohne die Korrektur fehlschlägt.
