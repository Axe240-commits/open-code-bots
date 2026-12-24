# Viertreview – OpenCode Bots

**Datum:** 17.12.2026
**Reviewer:** Repo-Reviewer · GPT-6.3 Astra
**Prüfstand:** `main`, vollständig gestaged, noch kein Commit
**Umfang:** 44 Dateien, 18.083 hinzugefügte Zeilen
**Berichtspfad:** `docs/reviews/2026-12-17-viertreview.md`

## Gesamtergebnis: 🔴 Nachreview erforderlich

Die Überarbeitung verbessert den Stand erheblich. Besonders die neuen Regressionstests für Automationsfehler, Session-Rollbacks, konkurrierende Memory-Änderungen und Delegationsabbrüche sind überzeugend.

**Es verbleiben zwei kritische Findings, acht Warnungen und drei Hinweise.** Die beiden Freigabeblocker betreffen die Shell-Validierung und die dauerhafte Zuordnung von Automationen bei Persistenzfehlern.

| Kategorie | Drittreview | Viertreview |
|---|---:|---:|
| Kritisch | 4 | 2 |
| Warnungen | 7 | 8 |
| Hinweise | 3 | 3 |
| Bestandene Tests | 51 | 61 |
| Server-Tests | 28 | 38 |
| Freigabe | Nein | **Nein** |

---

## 1. Ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| Git-Status und Branch | ✅ `main`, noch kein Commit |
| Gestagter Arbeitsstand | ✅ 44 Dateien |
| Ungestagter Diff vor und nach Prüfung | ✅ Leer |
| `git diff --staged --check` | ✅ Bestanden |
| `npm run check` | ✅ Bestanden |
| Oxlint | ✅ Bestanden |
| TypeScript inklusive Tests | ✅ Bestanden |
| Vitest | ✅ 61/61 Tests |
| Server-/RPC-/Tool-Tests | ✅ 38 Tests |
| Vite-Build | ✅ Bestanden, bekannte Warnung |
| Bundle gegen Index | ✅ Identisch |
| Gitleaks lokal | Vom Auftraggeber als sauber gemeldet |
| Hindsight-Abgrenzung | ✅ Keine zweite Integration gefunden |

### Tatsächliches Testergebnis

```text
Test Files  6 passed (6)
     Tests  61 passed (61)
  Duration  421ms

vite v7.3.8
✓ 11 modules transformed.
./gui-experimental.cjs  136.67 kB │ gzip: 40.45 kB
✓ built in 217ms
```

Die bestehende Vite-Warnung zum Ausgabeverzeichnis ist weiterhin dokumentiert. Sowohl der vollständige ungestagte Diff als auch der separate Bundle-Abgleich waren anschließend leer.

### Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen die gestagten Git-Blob-IDs als Referenz:

| Datei | Blob-ID |
|---|---|
| `src/index.ts` | `5133f176b7f7` |
| `src/shell-policy.ts` | `9d351580d537` |
| `src/permissions.ts` | `4e18877b8999` |
| `src/gui.tsx` | `94789556d5ee` |
| `src/gui/AgentsPanel.tsx` | `51dab76438b8` |
| `tests/server.test.ts` | `d8e1265f7333` |
| `tests/permissions.test.ts` | `703477098939` |
| `tests/harness.ts` | `4132ff179cd1` |
| `gui-experimental.cjs` | `02928a955e7c` |

---

## 2. Abgleich mit dem Drittreview

### Kritische Findings

| ID | Bewertung | Ergebnis |
|---|---|---|
| K7 | 🟠 Teilweise behoben | Positive Allowlists vorhanden. Git-Argumentauswertung und ein Vitest-Reporter bleiben problematisch. |
| K8 | ✅ Kernfälle behoben | Unbekannter Pausenzustand verhindert die Löschung. Fehlgeschlagene Pause und Bereinigung erhalten die neue Automation-ID. |
| K9 | ✅ Geforderte Kernfälle behoben | Statische externe Symlinks werden bei den geprüften Lese-, Schreib- und Löschpfaden abgewiesen. |
| K10 | ✅ Kernfehler behoben | Vergleich und Schreiben unter gemeinsamer Dateisperre; konkurrierender Append im getesteten GUI-Save bleibt erhalten. |

### Warnungen

| ID | Bewertung | Ergebnis |
|---|---|---|
| W26 | ✅ | Readonly-Grundregel und Hook sind konsistent. Host-`deny` bleibt erhalten. |
| W27 | ✅ Kernfall | Ergänzende Verzeichnisliste erzeugt bei Ausfall der autoritativen Abfragen kein falsches `missing`. |
| W28 | 🟠 | Rollback bei Automationsfehler funktioniert; Fehler bei Session-Erstellung noch offen. |
| W29 | 🟠 | Die drei getesteten Rollback-Kombinationen funktionieren. Fehler beim Rollback selbst werden weiterhin verschluckt. |
| W30 | 🟠 | Abbruch während Erstellung und Warten funktioniert. Später Abbruch während Ergebnisübernahme bleibt offen. |
| W31 | ✅ Implementierung | Registrierung und Entfernung erzeugen Events. Refresh und erneute Zuordnung sind vorhanden. GUI-Regressionstest fehlt. |
| W32 | 🟠 | Mehrdeutige Fehlermeldung im Test korrekt behandelt. Tags und Codes werden weiterhin über Teiltreffer erkannt. |

### Hinweise

| ID | Bewertung | Ergebnis |
|---|---|---|
| H10 | 🟠 | README, STATUS, PLAN und dynamische Anweisungen korrigiert. Eine Agentenvorlage enthält weiterhin die alte Formulierung. |
| H11 | 🟠 | Testname und Review-Historie verbessert. Einige Abschlussbehauptungen gehen über die tatsächliche Testabdeckung hinaus. |
| H12 | ✅ | Whitespace-Fehler vollständig beseitigt. |

---

# 3. 🔴 Kritische Findings

## K11 – Git-Argumentparser überspringt sicherheitsrelevante Positionsargumente

**Dateien:**

- `src/shell-policy.ts:123–147`
- `src/shell-policy.ts:332–383`
- `src/shell-policy.ts:397–402`
- `tests/permissions.test.ts:132–151`

### Befund

Die Git-Unterbefehle besitzen jetzt eigene positive Optionslisten. Das ist eine deutliche Verbesserung.

Der gemeinsame Parser behandelt allerdings jede Option aus `valueFlags` so, als würde sie zwingend das nachfolgende Argument konsumieren:

```ts
if (valueFlags.has(arg)) {
  const value = rest[index + 1];
  if (value === undefined || value.startsWith("-")) return false;
  index++;
  continue;
}
```

Für dieses übersprungene Argument wird keine Positions- beziehungsweise Dateipfadprüfung mehr ausgeführt.

Git besitzt Optionen, deren Wert optional ist oder unmittelbar an die Option gebunden sein muss. Git und der eigene Parser können dasselbe Argument deshalb unterschiedlich interpretieren.

### Unabhängige Verifikation

Mit der öffentlichen, bereits gestagten `index.ts` habe ich folgende harmlose Leseabfrage ausgeführt:

```bash
git show --pretty :index.ts
```

Ergebnis:

```ts
export { default } from "./src/index.ts";
```

Git interpretiert das zweite Argument hier als anzuzeigendes Objekt. Der Plugin-Parser überspringt es dagegen als vermeintlichen Wert von `--pretty`.

Dadurch greift die vorgesehene Prüfung auf geschützte Dateinamen an dieser Stelle nicht.

### Risiko

Die automatische Shell-Freigabe kann den vorgesehenen Secret-Schutz umgehen. Das betrifft sowohl das Review- als auch das Readonly-Preset.

### Fix

- Git-Optionen entsprechend ihrer tatsächlichen Argumentsemantik klassifizieren.
- Optionen mit optionalem Wert ausschließlich in eindeutigen Formen zulassen.
- Werte jeder freigegebenen Option individuell validieren.
- Potenzielle Positionsargumente niemals ungeprüft überspringen.
- Mehrdeutige Formen im Review-Preset auf `ask`, im Readonly-Preset auf `deny` setzen.

### Pflicht-Regressionstests

- Option mit optionalem Wert vor einem geschützten Objektpfad.
- Option mit zwingendem Wert vor einem weiteren Positionsargument.
- Dieselben Fälle für beide restriktiven Presets.
- Reguläre, eindeutig formulierte Git-Leseabfragen bleiben erlaubt.

**Bewertung:** K7 ist noch nicht vollständig abgeschlossen.

---

## K12 – Erfolgreich erstellte Automation kann bei anschließendem Persistenzfehler dauerhaft ihre Zuordnung verlieren

**Dateien:**

- `src/index.ts:452–456`
- `src/index.ts:1136–1175`
- `src/index.ts:1348–1364`
- `src/index.ts:1416–1476`
- `src/index.ts:2089–2129`

### Befund

Die frühere Fehlerbehandlung für unbekannten Pausenzustand und fehlgeschlagene Bereinigung wurde korrekt verbessert.

Der erfolgreiche Erstellungsweg bleibt jedoch unvollständig gegen Persistenzfehler abgesichert.

### Konkreter Ablauf bei `newChat`

1. Eine bestehende Automation ist aktiv.
2. Eine neue Session wird erstellt.
3. Die bisherige Automation wird erfolgreich gelöscht.
4. Eine neue Automation wird erfolgreich angelegt.
5. Die neue ID befindet sich im Arbeitsspeicher.
6. Das abschließende `persist()` schlägt fehl.

```ts
await persist();
await pushChanged({ id: record.id, source: "chat" });
```

Der Fehler wird jetzt zwar sichtbar weitergegeben. Die neue Automation bleibt jedoch aktiv, während auf der Festplatte weiterhin die bisherige Zuordnung stehen kann.

Wird OpenCode vor einer weiteren erfolgreichen Persistierung neu gestartet, kann die neue Automation ihre lokale Zuordnung verlieren. Die Reparaturlogik kann anschließend die alte, inzwischen fehlende Automation erneut anlegen.

Ein vergleichbarer Fehlerpfad besteht beim normalen Speichern.

### Risiko

- Unkontrollierte Hintergrundausführungen.
- Doppelte Automationen nach Neustart und Reparatur.
- Zusätzliche Modellkosten.
- Abweichende Session-Zuordnungen zwischen OpenCode und Plugin-Datenbestand.

### Fix

- Vor externen Änderungen die lokalen Persistenzvoraussetzungen prüfen.
- Mehrstufige Routinenänderungen über einen wiederherstellbaren Zwischenzustand absichern.
- Bei fehlgeschlagener abschließender Persistierung die neue Automation kontrolliert bereinigen oder eine dauerhaft wiederauffindbare Reparaturinformation vorhalten.
- Den tatsächlich erreichten Zustand bei fehlgeschlagener Kompensation berücksichtigen.

### Pflicht-Regressionstests

1. Erfolgreiche Automationserstellung mit anschließendem Fehler beim Schreiben von `agents.json`.
2. Dieselbe Kombination für `newChat` und normale Routineänderungen.
3. Plugin-Neustart mit dem verbliebenen Datenbestand simulieren.
4. Anschließendes erneutes Speichern darf keine zweite aktive Automation erzeugen.
5. Zusätzlich fehlgeschlagene Bereinigung der neuen Automation simulieren.

**Bewertung:** Das Sichtbarmachen eines Persistenzfehlers ist umgesetzt. Die dauerhafte Wiederherstellbarkeit fehlt in diesem Ablauf noch.

---

# 4. 🟠 Warnungen

## W33 – Freigegebener Vitest-Reporter gehört nicht zu den eingebauten Reportern

**Dateien:** `src/shell-policy.ts:513–522, 543–549`

Die neue Reporter-Allowlist enthält:

```ts
"basic"
```

Die installierte Vitest-Version 5.1.2 führt `basic` jedoch nicht in ihrer eingebauten `ReportersMap`.

Unabhängig geprüft in:

`node_modules/vitest/dist/chunks/cli-api.9v9AxcPO.js:10863–10900`

Unbekannte Reporter werden dort weiterhin über den Modul-Loader aufgelöst.

Damit garantiert die aktuelle Allowlist noch nicht, dass ausschließlich eingebaute Reporter freigegeben werden.

**Fix:** `basic` entfernen und die Liste gegen die tatsächlich unterstützten eingebauten Reporter der verwendeten Vitest-Version abgleichen.

**Pflicht-Regressionstest:** Nicht eingebaute Reporter müssen `ask` auslösen. Alle freigegebenen Reporternamen müssen nachweislich eingebaute Reporter sein.

---

## W34 – Memory-Änderungen werden vor einem später möglicherweise scheiternden Routinewechsel gespeichert

**Datei:** `src/index.ts:1377–1445`

Die Sperre für den Memory-Vergleich ist korrekt umgesetzt.

Allerdings wird `commitMemoryChange()` bereits vor der Abfrage des Pausenzustands und vor der Löschung der bisherigen Routine ausgeführt.

Scheitert anschließend die Automationsabfrage oder die Löschung:

- wird die Session-Verschiebung zurückgerollt;
- wird der Agenten-Save als fehlgeschlagen gemeldet;
- bleibt die neue Memory-Datei bereits gespeichert;
- bleibt ein Teil der übrigen Konfiguration beim alten Stand.

Dadurch kann ein fehlgeschlagener Speichervorgang trotzdem dauerhaft Memory-Inhalte verändern.

**Fix:** Die notwendigen Vorprüfungen vor dem Memory-Commit durchführen. Bei späteren Fehlern einen konsistenten Zustand herstellen, ohne zwischenzeitliche Tool-Appends zu überschreiben.

**Pflicht-Regressionstest:** Memory und Routine gleichzeitig ändern, anschließend die Automationslöschung fehlschlagen lassen. Der tatsächlich gespeicherte Gesamtzustand muss der definierten Fehlersemantik entsprechen.

---

## W35 – Fehlgeschlagene Session-Erstellung verändert bereits `previousSessions`

**Datei:** `src/index.ts:2064–2093`

`newChat()` sichert inzwischen die bisherige Zuordnung korrekt.

Der alte Chat wird jedoch bereits vor erfolgreicher Erstellung der Ersatzsession zu `previousSessions` hinzugefügt:

```ts
record.previousSessions = [
  ...record.previousSessions,
  record.sessionID,
];
```

Erst danach folgt:

```ts
const sessionID = await createFreshSession(record);
```

Diese Erstellung liegt außerhalb des nachfolgenden Rollback-Blocks.

Schlägt `ctx.session.create()` fehl, kann die weiterhin aktuelle Session gleichzeitig in der Liste früherer Chats stehen. Eine spätere Persistierung kann diesen Zwischenzustand dauerhaft übernehmen.

**Fix:** Die bisherige Session erst nach erfolgreicher Neuerstellung in `previousSessions` übernehmen oder den gesamten Wechsel einschließlich Session-Erstellung in den Wiederherstellungsbereich aufnehmen.

**Pflicht-Regressionstest:** `session.create()` gezielt fehlschlagen lassen und anschließend aktuelle Session-ID, Verzeichnis, frühere Sessions und Routine sowohl im Speicher als auch nach erneuter Persistierung vergleichen.

---

## W36 – Fehler während eines Rollbacks bleiben unsichtbar

**Dateien:** `src/index.ts:1336–1345, 1930–1945, 2338–2341`

Die neuen Rollbacks für mehrstufige Änderungen sind sinnvoll und die vorgesehenen einfachen Fehlerfälle sind getestet.

Scheitert jedoch das Zurückrollen selbst, wird dieser Fehler weiterhin teilweise ignoriert:

```ts
await ctx.session
  .switchAgent(...)
  .catch(() => undefined);
```

Auch `revertMove()` unterdrückt den Fehler. In den unmittelbar anschließend abgebrochenen Save-Pfaden wird das geänderte lokale `record` anschließend verworfen.

Dadurch können OpenCode-Session und gespeicherte Agenten- oder Teamdefinition weiterhin auseinanderlaufen.

**Fix:** Rollback-Fehler erfassen, den tatsächlichen Session-Zustand erneut abfragen und einen sichtbaren Reparaturzustand herstellen.

**Pflicht-Regressionstests:**

- Zweite Lead-Übergabe schlägt fehl, Rückgabe der ersten ebenfalls.
- Team-Move schlägt fehl und die Rückkehr zum bisherigen Lead scheitert.
- Automationslöschung und anschließende Rückverschiebung scheitern gemeinsam.

---

## W37 – Später Delegationsabbruch kann weiterhin ein Board-Ergebnis erzeugen

**Dateien:** `src/index.ts:1727–1766, 2458–2471`

Nach `session.wait()` wird der Abbruchzustand geprüft. Danach folgen aber noch mehrere asynchrone Operationen:

- Abholen des Antwortkontexts;
- Entfernen der temporären Session;
- Benachrichtigung der GUI;
- Schreiben auf das Team-Board.

Die Delegation wird im `finally` bereits aus `activeDelegations` entfernt:

```ts
activeDelegations.delete(delegationKey);
```

Anschließend wird das Ergebnis ohne erneute Abbruchprüfung übernommen.

Ein Stopp während des abschließenden Kontextabrufs oder der Session-Bereinigung kann dadurch zu spät erkannt werden.

Zusätzlich ignoriert `stopTeam` Fehler von `session.interrupt()`. Die GUI meldet in `src/gui/AgentsPanel.tsx:313–318` anschließend trotzdem einen erfolgreichen Stopp.

**Fix:** Die aktive Delegation bis zum endgültigen Ergebnisabschluss registriert halten, unmittelbar vor der Board-Übernahme erneut prüfen und fehlgeschlagene Unterbrechungen sichtbar melden.

**Pflicht-Regressionstest:** Den abschließenden Kontextabruf beziehungsweise die Session-Bereinigung gezielt anhalten, währenddessen `stopTeam` aufrufen und nachweisen, dass kein Ergebnis übernommen wird.

---

## W38 – Symlink-Prüfung schützt die äußere Grenze, aber nicht die Isolation innerhalb des Datenordners

**Dateien:** `src/index.ts:72–90, 542–565, 606–629`

Die neuen Prüfungen verhindern die im Drittreview beschriebenen statischen Ausbrüche aus `dataDir()`.

`assertNoSymlinkEscape()` akzeptiert jedoch jedes aufgelöste Ziel innerhalb des gemeinsamen Plugin-Datenordners.

Damit kann beispielsweise eine Board-Datei eines Teams auf eine andere Datei innerhalb des Datenordners verweisen. Die äußere Grenzprüfung akzeptiert diesen Pfad, obwohl die Datei nicht zum betreffenden Team gehört.

Zudem erfolgt die Prüfung getrennt vom eigentlichen Dateizugriff. Ein Austausch eines übergeordneten Pfades zwischen Prüfung und Zugriff wird dadurch nicht grundsätzlich ausgeschlossen.

**Fix:** Verwaltete Unterverzeichnisse und Dateien auf unerwartete Symlinks prüfen und die Grenzen möglichst eng auf Agent beziehungsweise Team beziehen.

**Pflicht-Regressionstest:** Zwei getrennte Teams anlegen und innerhalb des temporären Testdatenordners einen Querverweis zwischen ihren Board-Dateien simulieren. Fremde Inhalte dürfen weder gelesen noch überschrieben werden.

---

## W39 – Memory wird trotz separater Datenhaltung zusätzlich in `agents.json` gespeichert

**Dateien:** `src/types.ts:47–74`, `src/index.ts:308–325, 452–456, 681–694, 1309–1333`

`AgentRecord` schließt das Feld `memory` ausdrücklich aus:

```ts
Omit<AgentInput, "routine" | "memory">
```

`normalizeInput()` liefert dieses Feld jedoch weiterhin zurück. Das Ergebnis wird anschließend vollständig in `AgentRecord` übernommen:

```ts
record = {
  ...existing,
  ...normalized,
  // ...
};
```

TypeScript entfernt zusätzliche Eigenschaften zur Laufzeit nicht.

`persist()` serialisiert anschließend die vollständigen Objekte:

```ts
const payload = { version: 1, agents: records };
```

Dadurch kann ein zusätzlicher Memory-Stand in `agents.json` verbleiben. Das Memory-Tool aktualisiert dagegen die separate Memory-Datei und den Cache.

**Risiko:** Veraltete oder bewusst ersetzte Memory-Inhalte können weiterhin in der JSON-Konfiguration vorhanden sein.

**Fix:** `memory` vor dem Erstellen des persistenten Records ausdrücklich entfernen und bestehende Datensätze beim Laden entsprechend bereinigen.

**Pflicht-Regressionstest:** Memory speichern, anschließend ersetzen oder leeren und kontrollieren, dass `agents.json` weder das Feld noch frühere Memory-Inhalte enthält.

---

## W40 – Not-found-Erkennung verwendet weiterhin nicht verankerte Teiltreffer

**Datei:** `src/index.ts:125–152`

Die im Drittreview beanstandete mehrdeutige Meldung wird inzwischen korrekt abgewiesen.

Für Tags und Codes verwendet der Code jedoch weiterhin Teiltreffer:

```ts
/SessionNotFound/i
/SESSION[_-]?NOT[_-]?FOUND/i
```

Dadurch können längere Fehlerbezeichnungen mit derselben Zeichenfolge ebenfalls als eindeutig fehlende Session klassifiziert werden.

Diese Prüfung erfolgt sogar vor der HTTP-Statusprüfung.

**Fix:** Unterstützte SDK-Tags und Fehlercodes exakt vergleichen beziehungsweise vollständig verankern. Nur eindeutig bekannte Fehlerformen dürfen eine bestehende Zuordnung entfernen.

**Pflicht-Regressionstests:**

- Eindeutiger Session- beziehungsweise Automation-Not-found-Code.
- Längerer Code mit derselben Zeichenfolge, aber anderer Bedeutung.
- Untergeordnete Ressource fehlt.
- Unbekannter Fehler mit HTTP 404.

---

# 5. 🟡 Hinweise

## H13 – Agentenvorlage enthält weiterhin veraltetes Delegationslimit

**Datei:** `src/templates.ts:713`

Die Team-Lead-Vorlage enthält noch:

> Maximal 8 Delegationen pro Lauf.

README, STATUS, PLAN sowie die dynamisch erzeugten Teamanweisungen verwenden inzwischen korrekt das Limit pro Team-Chat mit Reset bei `runTeam` und `stopTeam`.

**Fix:** Auch die Vorlage aktualisieren und anschließend das GUI-Bundle neu bauen.

---

## H14 – W31-Regressionstest prüft das Server-Event, aber nicht die GUI-Benachrichtigung

**Dateien:** `tests/server.test.ts:585–615`, `src/gui.tsx:122–160`

Der neue Test beweist, dass das `changed`-Event vor dem ersten Mitglieds-Prompt ausgelöst wurde.

Er prüft jedoch nicht, ob eine tatsächlich eintreffende `permission.asked`-Nachricht bei noch veralteter GUI-Zuordnung erfolgreich verarbeitet wird.

Die Implementierung für Refresh und erneute Zuordnung ist vorhanden.

**Fix:** Den Zuordnungs- und Benachrichtigungspfad mit einem GUI-Mock oder einer extrahierten, testbaren Funktion prüfen.

**Testfall:** Unbekannte Delegationssession, zunächst veraltete Teamliste, anschließender Refresh und genau eine Benachrichtigung für das richtige Team und die richtige Session.

---

## H15 – Neue Git-Allowlist blockiert vorgesehene Reviewer-Befehle

**Dateien:** `src/shell-policy.ts:84–139, 350–383, 386–435`, `AGENTS.md:48`

Während des Reviews wurden unter anderem folgende rein lesende Befehle durch das Reviewer-Preset abgewiesen:

- `git log -5`
- `git diff --staged --raw --abbrev=12`
- `git diff --exit-code -- gui-experimental.cjs`

Die benötigten Informationen konnte ich mit anderen erlaubten Git-Formen vollständig ermitteln.

Insbesondere die Schreibweise `git log -5` ist aber ausdrücklich Bestandteil der Reviewer-Anweisungen.

**Fix:** Nach Behebung von K11 gezielt benötigte Leseformen freigeben, insbesondere numerische Log-Limits und korrekt behandelte Git-Pfadtrenner. Die erlaubten Formen durch Positiv- und Negativtests absichern.

---

# 6. Bewertung der Regressionstests

Die Testentwicklung ist insgesamt positiv.

Die Server-Suite ist von 28 auf 38 Tests gewachsen. Die neuen Tests verwenden gezielte Fehler-Injektionen und kontrollierte asynchrone Unterbrechungen.

### Besonders überzeugend

| Testbereich | Fundstelle |
|---|---|
| Host-`deny` und Readonly-Grundeffekt | `tests/server.test.ts:191–200` |
| Session-Rollback bei Automationslöschfehler | `tests/server.test.ts:294–318` |
| Unbekannter Pausenzustand | `tests/server.test.ts:320–354` |
| Fehlgeschlagene Pause und Bereinigung | `tests/server.test.ts:356–398` |
| Gemischte Automationsabfragen | `tests/server.test.ts:440–462` |
| Memory-Append während angehaltenem Save | `tests/server.test.ts:464–502` |
| Delegationsstopp während Erstellung | `tests/server.test.ts:753–815` |
| Externe Symlink-Ziele | `tests/server.test.ts:1035–1108` |
| Mehrstufige Rollbacks | `tests/server.test.ts:1111–1180` |
| Mehrdeutige 404-Antwort | `tests/server.test.ts:1183–1204` |

### Noch erforderliche Regressionstests

| Priorität | Testfall |
|---|---|
| 🔴 K11 | Git-Option mit unterschiedlicher Argumentinterpretation |
| 🔴 K12 | Persistenzfehler nach erfolgreicher Automationserstellung inklusive Neustart |
| 🟠 W33 | Ausschließlich tatsächlich eingebaute Vitest-Reporter |
| 🟠 W34 | Kombinierte Memory- und Routineänderung mit anschließendem Fehler |
| 🟠 W35 | Fehlgeschlagene Session-Erstellung bei `newChat` |
| 🟠 W36 | Fehler während einer bereits notwendigen Rückabwicklung |
| 🟠 W37 | Stopp während abschließender Ergebnisübernahme |
| 🟠 W38 | Symlink zwischen unterschiedlichen verwalteten Datenbereichen |
| 🟠 W39 | Keine Memory-Duplikate in `agents.json` |
| 🟠 W40 | Mehrdeutige Fehlercodes und Tags |
| 🟡 H14 | Unmittelbare GUI-Freigabeanforderung vor erstem Refresh |
| 🟡 H15 | Vorgesehene Git-Leseformen |

---

# 7. Dokumentation und Projektregeln

## ✅ Bestätigte Verbesserungen

- `README.md:101` beschreibt das Delegationslimit korrekt.
- `STATUS.md:22` dokumentiert Reset-Bedingungen korrekt.
- `PLAN.md:100, 110, 126` verwendet die neue Chat-Semantik.
- `src/index.ts:906, 1633` enthält die aktualisierten Teamanweisungen.
- Der Routine-Deaktivierungstest wurde korrekt umbenannt.
- Beide bisherigen Review-Berichte bestehen den Whitespace-Check.
- Das Bootstrap-Verfahren bleibt in `AGENTS.md:50–52` dokumentiert.
- Die vorherigen Reviews sind nachvollziehbar abgelegt.

## Noch anzupassen

`PLAN.md:83–86, 115–121, 147` und `STATUS.md:47` sollten nach diesem Review die teilweise behobenen Findings entsprechend ausweisen.

Insbesondere die Aussagen zur vollständigen Shell-Validierung, zum Delegationsabbruch über sämtliche Phasen und zur vollständigen Regressionstestabdeckung sind derzeit zu weitgehend.

---

# 8. Hindsight-Abgrenzung

## ✅ Weiterhin sauber

Die erneute Suche in TypeScript-, TSX-, JSON- und Bundle-Dateien ergab keine Hinweise auf:

- eine zweite Hindsight-Bridge;
- eigene Retain- oder Recall-Aufrufe;
- zusätzliche Hindsight-Tag-Namespaces;
- direkte Hindsight-API-Zugriffe.

Die vorgesehene Trennung zwischen Plugin und externer Hindsight-Integration bleibt erhalten.

---

# 9. Prüfgrenzen

- Die bestehende vollständige Quality-Chain wurde unabhängig ausgeführt.
- Die Git-Argumentinterpretation aus K11 wurde anhand einer öffentlichen Projektdatei praktisch bestätigt.
- Die übrigen neu identifizierten Fehlerkombinationen wurden durch Code- und Kontrollflussprüfung ermittelt. Es wurden keine zusätzlichen Testdateien angelegt.
- Keine interaktiven Desktop-Läufe mit echten Automationen oder Agenten.
- Kein eigener Gitleaks-Lauf aufgrund der geltenden Policy. Die sauberen Verzeichnis- und Indexscans wurden vom Auftraggeber gemeldet.
- Kein GitHub-CI-Lauf vor dem ersten Push.
- Kein Commit und kein Push.

Aufgrund der verbindlichen Nur-Lese-Rolle des Reviewer-Bots wurde der Bericht als Antwort bereitgestellt. Die Ablage unter `docs/reviews/2026-12-17-viertreview.md` übernimmt der Hauptagent.

---

# 10. Abschließende Entscheidung

| Gate | Ergebnis |
|---|---|
| Lokale Quality-Chain | ✅ Bestanden |
| 61 automatisierte Tests | ✅ Bestanden |
| GUI-Bundle aktuell | ✅ Bestanden |
| Whitespace-Prüfung | ✅ Bestanden |
| Hindsight-Abgrenzung | ✅ Bestanden |
| Drittreview-Fixes | 🟠 Weitgehend umgesetzt |
| Kritische Fehlerpfade | ❌ Offen |
| Review-Freigabe | ❌ Ausstehend |
| Bootstrap-Commit und Push | 🔴 Zurückstellen |

### Empfohlene Reihenfolge

1. **K11 und K12 beheben und mit Regressionstests absichern.**
2. W33–W40 bearbeiten, insbesondere Memory-Konsistenz und Abbruchpfade.
3. H13–H15 sowie den dokumentierten Abschlussgrad korrigieren.
4. Quality-Chain und lokale Secret-Scans erneut durchführen.
5. Gezieltes Fünftreview der verbleibenden Findings.
6. Nach erfolgreicher Freigabe Bootstrap-Commit und ersten Push durchführen.

**Gesamturteil:** Das Projekt hat seit dem Drittreview erheblich an Robustheit gewonnen. Die gemeldeten 61 erfolgreichen Tests und der aktuelle Bundle-Stand sind unabhängig bestätigt. Für den ersten öffentlichen Push müssen insbesondere die verbleibende Berechtigungslücke und die Wiederherstellbarkeit nach fehlgeschlagener Automationspersistierung noch geschlossen werden.
