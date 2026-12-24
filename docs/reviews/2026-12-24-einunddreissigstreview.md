Einunddreißigstreview – OpenCode Bots

**Datum:** 24.12.2026
**Branch:** `main`, 0 Commits
**Geprüfter Stand:** 116 gestagte Dateien, 82.020 hinzugefügte Zeilen
**Vergleichsbasis:** `docs/reviews/2026-12-24-dreissigstreview.md`

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Bootstrap-Freigabe.**

Die Korrekturen K146–K148 sind für die konkret beanstandeten Codepfade nachvollziehbar. Beide neuen Regressionstests bestehen. Die 401 bisherigen Tests sind zahlenmäßig erhalten.

Ich habe vier weitere Freigabeblocker gefunden:

- **K149:** Doppelanlage einer bereits journalisierten Ersatzautomation im separaten Routine-Recovery-Pfad.
- **K150:** Eine widersprüchliche Löschbestätigung kann beim Routine-Startup zum Verlust des Reparaturnachweises führen.
- **K151:** Eine abgebrochene Routinenänderung kann nach einem Journal-Schreibfehler beim Neustart trotzdem ausgeführt werden.
- **K152:** Persönlicher lokaler Benutzerpfad im gestagten Review-Bericht des öffentlichen Repositorys.

Die Warnungen W168–W175 und wesentliche Testlücken aus dem Dreißigstreview bestehen fort.

---

## 2. Unabhängige Prüfungen

### 2.1 Git-Stand

| Prüfung | Ergebnis |
|---|---|
| Git-Repository | ✅ |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 116 |
| Hinzugefügte Zeilen | 82.020 |
| Ungestagte Änderungen | Keine |
| Unversionierte Dateien | Keine |
| Abschließender Git-Status | Unverändert |

`git log -5 --oneline` meldet erwartungsgemäß, dass der Branch noch keine Commits besitzt.

### 2.2 Identifikation des geprüften Stands

Da kein Commit existiert, dienen folgende verkürzte Git-Blob-IDs zur Identifikation:

| Datei | Index-Blob |
|---|---|
| `src/index.ts` | `6c410c45c16c` |
| `tests/review31.test.ts` | `83e613264d74` |
| `tests/review30.test.ts` | `9f515be14793` |
| `tests/review29.test.ts` | `1b7e32558add` |
| `tests/review28.test.ts` | `579e9165a3a3` |
| `tests/review27.test.ts` | `e89598482ec5` |
| `tests/review26.test.ts` | `9f52b4a72c6f` |
| `tests/server.test.ts` | `3188669920f1` |
| `tests/harness.ts` | `ab51a6750712` |
| `README.md` | `8194723def33` |
| `PLAN.md` | `c310cc4bcc43` |
| `STATUS.md` | `fc9e1f1d44e5` |
| Dreißigstreview | `3d76f17a1ac9` |
| `AGENTS.md` | `fac6e39a7ca0` |

Die überprüfbaren bisherigen Test-Blobs stimmen mit den im Dreißigstreview dokumentierten Werten überein.

### 2.3 Quality-Chain

`npm run check` wurde zweimal unabhängig erfolgreich ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Keine Warnungen ausgegeben |
| TypeScript Server | ✅ |
| TypeScript GUI | ✅ |
| Vitest | ✅ 403/403 |
| Testdateien | ✅ 34/34 |
| Erster vollständiger Lauf | 5,59 s |
| Zweiter vollständiger Lauf | 5,46 s |

Zusätzlich wurde `npx vitest run --reporter=default` ausgeführt.

`npm run check:whitespace` wurde ebenfalls zweimal erfolgreich ausgeführt:

```text
Staged whitespace check passed for 116 text file(s)
(0 binary file(s) skipped), including hidden and
extensionless files.
```

Keine deaktivierten oder exklusiven Testdeklarationen bei der durchgeführten Suche gefunden.

### 2.4 Eingeschränkte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `git diff --staged --check` | 🟡 Laut Auftraggeber sauber; eigene Ausführung abgewiesen |
| `npm audit --omit=dev --audit-level=high` | 🟡 Laut Auftraggeber Exit 0; eigene Ausführung abgewiesen |
| Lokale Gitleaks-Scans | 🟡 Laut Auftraggeber ohne Funde |
| Gitleaks-Protokoll | 🟡 Leseberechtigung für `/tmp/open-code-bots-review-32.raw.txt` verweigert |
| Direkter Diff der alten und neuen Implementierungs-Blobs | 🟡 Berechtigung verweigert |
| Desktop-Klicktest | ⚪ Offen |
| Read/Grep-Host-Semantik W107 | ⚪ Offen |
| GitHub-CI | ⚪ Erst nach Bootstrap-Push möglich |

Gitleaks wurde entsprechend der bisherigen ausdrücklichen Vorgabe nicht selbst ausgeführt.

---

## 3. Erhalt der bisherigen Tests

| Stand | Tests | Dateien |
|---|---:|---:|
| Dreißigstreview | 401 | 33 |
| Neu hinzugekommen | 2 | 1 |
| **Einunddreißigstreview** | **403** | **34** |

Die im Vorbericht einzeln dokumentierten bisherigen Testdateien einschließlich der Reviews 26–30, `server.test.ts` und `harness.ts` besitzen unveränderte Blob-IDs.

Damit ist der zahlenmäßige Erhalt bestätigt. Die im Dreißigstreview beschriebenen inhaltlichen Nachweislücken bleiben bestehen.

---

## 4. Verifikation K146–K148

### ✅ K146 – Widersprüchliche Automationslöschung

**Dateien:** `src/index.ts:7634–7670, 8933–9001, 10454–10530`
**Test:** `tests/review31.test.ts:85–119`

Die Implementierung unterscheidet jetzt:

- `automationDeleteOutcome: "contradiction"`
- `automationDeleteOutcome: "unknown"`

Save und `newChat` führen jeweils `automationDeleteAttempted` mit.

Bei einem festgestellten Widerspruch oder einer fehlgeschlagenen Verifikation ohne eigenen Löschversuch wird unmittelbar abgebrochen. Der spätere Lookup kann diese Entscheidung im laufenden Vorgang nicht mehr aufheben.

Der technische Wiederaufnahmepfad aus K68 bleibt erhalten. Der bestehende Test unter `tests/review13.test.ts:794 ff.` besteht weiterhin.

Der neue K146-Test ist aussagekräftig: Er simuliert eine typisierte 404, eine anschließend sichtbare Automation und danach leere Listen. Die Assertion `listAfterDelete === 1` überprüft ausdrücklich, dass keine weitere Abfrage die Entscheidung verändert.

**Bewertung:** Der konkrete Fehler aus dem Dreißigstreview ist im laufenden Vorgang behoben.

Noch offen sind die vollständigen Varianten für erfolgreiche Delete-Antworten, Routinenentfernung, `newChat`, ungültige Verifikation und die dauerhafte Absicherung bei Journal-Schreibfehlern. Siehe K151.

### ✅ K147 – Interne Löschbestätigungsliste

**Datei:** `src/index.ts:2838–2855, 3417–3455, 4255–4297`

`deleteAutomation()` gibt jetzt die vollständige Bestätigungsliste zurück.

Die Lösch-Recovery verarbeitet sie in folgender Reihenfolge:

1. Eigene bestätigte Löschung in `observation.deleted` eintragen.
2. Automationsschritt als bestätigt markieren.
3. Gesamte zurückgegebene Liste beobachten.
4. Ersatzautomationen und Widersprüche auswerten.
5. Bei Konflikt `unresolved` setzen.
6. Vor der Sessionbereinigung abbrechen.

Damit wird die im Vorreview beanstandete Folge

```text
[A] → [A] → [A] → [B] → []
```

für die Lösch-Recovery nachvollziehbar abgefangen, wenn B ausschließlich in der internen Löschbestätigung sichtbar wird.

**Bewertung:** Implementierung für den konkreten Fehler bestätigt.

**Einschränkung:** Ein gezielter neuer Regressionstest fehlt. Die vorhandenen K119-Tests unter `tests/review24.test.ts:397–469` verwenden bereits bestätigte Löschschritte. Sie durchlaufen damit nicht denselben internen Delete-Pfad.

### ✅ K148 – Vorübergehend unsichtbare bestätigte Ersatzautomation

**Dateien:** `src/index.ts:3019–3028, 3540–3547, 3679–3756`
**Test:** `tests/review31.test.ts:121–172`

Die Vorprüfung und die Ausführung der Lösch-Recovery behandeln eine fehlende bestätigte Ersatz-ID jetzt als ungelösten Zustand.

Damit wird die Neuanlage C verhindert, solange die journalisierte B fehlt.

Der neue Test überprüft:

- bestätigte Ersatz-ID;
- leere Host-Listen;
- keine weitere Anlage;
- bytegenau erhaltenes Löschjournal.

**Bewertung:** Der konkrete Fehler im Löschjournal ist behoben.

Der neue Test beendet sich allerdings nach dem ersten Start. Er erzeugt B nicht durch einen tatsächlichen Wiederherstellungsvorgang und prüft keine spätere Übernahme.

Der ältere Test `tests/review8.test.ts:292–352` bestätigt die Übernahme einer tatsächlich erzeugten Ersatzautomation bei wiederholten Persistierungsfehlern, allerdings bei durchgehend sichtbarer B.

Die Kombination beider Abläufe bleibt ungetestet. Außerdem besteht die entsprechende Gefahr weiterhin im separaten Routine-Journal, siehe K149.

---

# 5. Kritische Findings

Die folgenden funktionalen Fehlerabläufe wurden anhand des aktuellen Codes statisch nachvollzogen. Für sie habe ich entsprechend meiner ausschließlich lesenden Reviewer-Rolle keine neuen Testdateien angelegt.

## 🔴 K149 – Routine-Recovery kann eine bereits bestätigte Ersatzautomation erneut erzeugen

**Datei:** `src/index.ts:5948–5968, 6164–6191, 6385–6425, 6499–6537, 6606–6664, 7748–7760, 8432–8481`

K148 schützt das Löschjournal. Das separate Routine-Journal besitzt weiterhin einen vergleichbaren Fehler.

Nach einer erfolgreichen Wiederherstellung schreibt die Routine-Recovery:

```ts
journal.recoveredOldAutomationId = oldID;
journal.newAutomationId = oldID;
```

Anschließend wird der vollständige Wiederherstellungszustand journalisiert. Die Agentenpersistierung erfolgt danach.

### Fehlerablauf

1. `agents.json` enthält die ursprüngliche Routine A.
2. A wurde entfernt.
3. Die Routine-Recovery erzeugt erfolgreich Ersatzautomation B.
4. Das Routine-Journal enthält die bestätigte B einschließlich `recoveredOldAutomationId`.
5. `persistRecovered()` scheitert beim Schreiben von `agents.json`.
6. Beim nächsten Start meldet der Host vorübergehend leere Automationslisten.
7. B wird als fehlend behandelt.
8. Der Agentendatensatz entspricht weiterhin dem alten Zustand A.
9. Die Recovery erreicht erneut `recreateOldRoutineAutomation()`.
10. Eine weitere leere Baseline erlaubt die Anlage C.

Die vorhandene Markerklassifikation verhindert dies nicht:

```ts
const recordedConflict =
  !!recorded &&
  ((ownMarkedNew.length === 1 &&
    automationIDOf(ownMarkedNew[0]) !== recorded) ||
   (matching.length === 1 &&
    automationIDOf(matching[0]) !== recorded));
```

Bei null Treffern bleibt `recordedConflict` falsch.

Unmittelbar vor der Neuanlage werden unter `6510–6513` die bisherigen Wiederherstellungs-IDs zurückgesetzt und die bisherige Herkunftsinformation ersetzt.

Damit kann die ursprüngliche B später zusätzlich zu C aktiv sein.

### Fix

- Eine bestätigte `recoveredOldAutomationId` bei fehlender Sichtbarkeit als ungeklärten Zustand behandeln.
- Die bisherige ID, den Marker und die Baseline bis zur konsistenten Klärung erhalten.
- Vor einer erneuten Anlage eindeutig zwischen bestätigter Entfernung und vorübergehend fehlender Sichtbarkeit unterscheiden.
- Dieselbe Regel für eine bereits bestätigte neue Automations-ID prüfen.

### Erforderlicher Regressionstest

Ausgehend vom Wiederherstellungsszenario aus `tests/review9.test.ts:596–691`:

- B tatsächlich erzeugen und journalisieren;
- anschließend ausschließlich die Agentenpersistierung scheitern lassen;
- beim Neustart B in der echten Host-Datenstruktur behalten, zunächst aber leere Listen liefern;
- keine C erzeugen;
- B später sichtbar machen;
- tatsächliche B-ID, Zielsession und genau eine aktive Automation über zwei weitere Starts bestätigen.

---

## 🔴 K150 – Routine-Recovery verwirft die aktualisierte Löschbestätigungsliste

**Datei:** `src/index.ts:5938–5947, 6088–6089, 6245–6264, 6358–6377, 6387–6418, 7650–7670`

Die K147-Korrektur verarbeitet die zurückgegebene Liste innerhalb der Lösch-Recovery.

Die Routine-Recovery verwendet weiterhin:

```ts
await deleteAutomation(id);
```

Die vollständige zurückgegebene Host-Liste wird verworfen.

`findAutomation()` und die vorher validierte `liveNew` beziehen sich weiterhin auf die erste Liste des Recovery-Durchlaufs.

### Fehlerablauf

1. Ein offenes Routine-Journal enthält die ursprüngliche A und die gewünschte Ersatzautomation B.
2. Die erste vollständige Liste enthält A und eine korrekt validierte B.
3. Die Routine-Recovery entscheidet, A zu entfernen und B zu behalten.
4. `deleteAutomation(A)` erhält eine vollständige Bestätigungsliste, in der A fehlt.
5. In derselben Liste fehlt inzwischen auch B, oder B besitzt einen widersprüchlichen Status beziehungsweise eine veränderte Zielsession.
6. Die Löschung von A gilt als erfolgreich.
7. Die Routine-Recovery übernimmt B anhand der veralteten ersten Liste und kann das Journal abschließen.

Die Veränderung der zu behaltenden Automation ist dem Plugin bereits bekannt. Sie wird beim Abschluss übergangen.

**Folge:** Ein Agent kann dauerhaft auf eine fehlende oder inzwischen widersprüchliche Automation verweisen. Der zugehörige Reparaturnachweis kann dabei entfernt werden.

### Fix

Die vollständige Rückgabeliste in `deleteAutomationIDsValidated()` auswerten.

Nach jeder Löschung mindestens prüfen:

- zu behaltende ID weiterhin vorhanden;
- Status weiterhin `active`;
- Marker, Signatur und Zielsession unverändert;
- keine widersprüchliche Wiedererscheinung bereits entfernter IDs;
- keine konkurrierende Ersatzautomation.

Bei Abweichung Journal erhalten und die Übernahme abbrechen.

### Erforderlicher Regressionstest

Mit einem gültigen Routine-Journal und nachweislich eigener A und B:

```text
Erste Liste:                 [A, B]
Löschbestätigung von A:      []
```

Zusätzlich die Varianten B pausiert, geänderte Signatur, abweichende Session und konkurrierender Marker prüfen.

---

## 🔴 K151 – Abgebrochene Routinenänderung kann nach fehlgeschlagenem Journal-Update beim Neustart ausgeführt werden

**Datei:** `src/index.ts:8863–8887, 8933–8969, 10485–10497, 6082–6087, 6672–6692`

Die neue K146-Abbruchbehandlung setzt:

```ts
tx.incompleteConfig = true;
await writeRoutineJournal(tx).catch(() => undefined);
```

Bei einem Schreibfehler bleibt die vorherige Journalversion auf dem Datenträger erhalten. Der Schreibfehler wird nicht gemeldet.

Besonders kritisch ist das bei einer reinen Deaktivierung oder Routinenentfernung.

### Fehlerablauf

1. Der Agent besitzt eine aktive Routine A.
2. Der Nutzer deaktiviert ausschließlich diese Routine.
3. Das ursprüngliche Journal wird erfolgreich geschrieben. Es enthält den deaktivierten Zielzustand und zunächst kein `incompleteConfig`.
4. Die unmittelbare Löschverifikation schlägt fehl, oder der Host meldet nach dem Delete weiterhin A.
5. Der neue K146-Pfad bricht korrekt ab.
6. Das Schreiben von `incompleteConfig: true` scheitert.
7. Die Oberfläche erhält einen Fehler; der bestehende Agentendatensatz bleibt aktiv.
8. Beim nächsten Start ist A wieder vollständig und korrekt sichtbar.
9. Das auf dem Datenträger verbliebene Journal beschreibt weiterhin die geplante Deaktivierung.
10. Die Startup-Recovery kann unter `6672–6692` A löschen, den deaktivierten Zustand persistieren und das Journal abschließen.

Damit wird ein Vorgang nachträglich ausgeführt, dessen Abbruch dem Nutzer bereits gemeldet wurde.

### Fix

- Die Journalphase vor der kritischen Verifikation dauerhaft als noch nicht zur Fortsetzung freigegeben kennzeichnen.
- Den Übergang zur fortsetzbaren Phase erst nach bestätigtem Löschzustand persistieren.
- Fehler beim Schreiben des Abbruchzustands sichtbar melden.
- Bei unklarer Journalphase keine nachträgliche destruktive Fortsetzung erlauben.

### Erforderlicher Regressionstest

- Reine Deaktivierung mit gültigem ursprünglichem Journal.
- Ungültige unmittelbare Verifikation ohne Delete-Aufruf.
- Gezielter Schreibfehler ausschließlich beim Setzen des Abbruchzustands.
- Zwei Neustarts mit wieder konsistent sichtbarer A.
- Keine nachträgliche Löschung und keine deaktivierte Persistierung.

Zusätzlich dieselbe Kombination mit widersprüchlicher Delete-Antwort und vollständiger Routinenentfernung prüfen.

---

## 🔴 K152 – Persönlicher lokaler Benutzerpfad im gestagten Review-Bericht

**Dateien:** `docs/reviews/2026-12-24-dreissigstreview.md:1–353`, insbesondere Zeile 4; `AGENTS.md:7,22`

Der gestagte Bericht beginnt mit einem vollständigen Terminal- und Werkzeugprotokoll. Die eigentliche Überschrift des Dreißigstreviews beginnt erst in Zeile 354.

In Zeile 4 steht ein absoluter lokaler macOS-Benutzerpfad mit persönlichem Benutzernamen.

Das Repository ist öffentlich vorgesehen. `AGENTS.md:22` untersagt persönliche Daten ausdrücklich auch in Dokumentation und Commits.

Die repositoryweite Suche nach absoluten Benutzerpfaden ergab außerdem einen neutralen Platzhalter in `docs/DEPLOYMENT.md:73`. Dieser ist unproblematisch.

**Fix:** Die vorangestellten 353 Protokollzeilen aus dem Review-Bericht entfernen. Den eigentlichen Bericht ab Zeile 354 übernehmen und anschließend die gestagten Dokumente erneut auf persönliche Daten prüfen.

Der gemeldete erfolgreiche Gitleaks-Scan deckt diese Veröffentlichungsvorgabe allein nicht ab.

---

# 6. Warnungen

## 🟠 W168 – Wiederherstellungen mit kombinierter Konfigurationsänderung

**Status:** Weiter offen
**Datei:** `src/index.ts:6082–6087, 8530–8542, 8578–8587, 8847–8886`

`incompleteConfig` blockiert die reguläre Recovery weiterhin. Die Wiederherstellung entfernt den bisherigen `finalState`, baut aber keinen gleichwertigen vollständigen Wiederherstellungs-Endzustand auf.

**Fix:** Alten Konfigurationsstand inklusive tatsächlicher Ersatz-ID, Session, Skills und passendem Memory-Hash dauerhaft verifizierbar festhalten. Einen echten kombinierten Save-Rollback über Neustarts testen.

## 🟠 W169 – Unvollständige Prüfung vor Team- und Sessionänderungen

**Status:** Weiter offen
**Datei:** `src/index.ts:3191–3197, 3283–3299, 3331–3344, 3363–3378, 3459–3476`

Die Ausführungsliste wird vorab geladen. Eine `null`-Liste führt dort weiterhin nicht unmittelbar zum Abbruch. Die Beobachtung prüft primär IDs.

Vor der vollständigen inhaltlichen Automationsprüfung können bereits folgende Host-Mutationen stattfinden:

- `switchAgent`;
- Berechtigungsänderungen;
- Titeländerungen;
- Wiederherstellung von Instruktionen.

**Fix:** Die Ausführungsliste und sämtliche relevanten Automationsbindungen vor dem ersten Host-Schreibvorgang vollständig validieren.

## 🟠 W170 – Technische Fehler können den automatischen Wiederanlauf dauerhaft sperren

**Status:** Weiter offen
**Datei:** `src/index.ts:6082–6087, 6544–6566, 8565, 8960, 8988, 10490, 10511`

Technische Unsicherheiten und tatsächlich unvollständige Konfigurationen verwenden weiterhin teilweise dasselbe Sperrfeld.

Auch nach wiederhergestellter Host-Erreichbarkeit kann die Recovery deshalb vor der erneuten Zustandsprüfung abbrechen.

**Fix:** Wiederholbare technische Unsicherheit, fachlichen Konflikt und unvollständige Agentenkonfiguration getrennt modellieren. Die erfolgreiche Wiederaufnahme einschließlich tatsächlicher aktiver Automation und Journalabschluss testen.

## 🟠 W171 – K113- und W137-Fehlerpfade unvollständig nachgewiesen

**Status:** Weiter offen
**Dateien:** `tests/review23.test.ts:282–329`, `tests/review20.test.ts:626–648`

K113 zählt den tatsächlich fehlgeschlagenen Schreibversuch der Reparaturdatei weiterhin nicht.

Der W137-Test beschreibt unter Zeile 644 eine kompensierte Wiederherstellungssession. Der aktuelle Code ruft die Baseline bereits vor `ensureSession()` ab.

**Fix:** Tatsächliche Fehlerauslösung, Session-Erstellungszähler, Eigentümer, Transaktions-ID und Automationsanzahl ausdrücklich prüfen.

## 🟠 W172 – Tiefe Fehlerketten und werfende Eigenschaften

**Status:** Weiter offen
**Datei:** `src/index.ts:139–143, 7794–7834, 7874–7899, 7945–7954`

Die Zyklenerkennung ist vorhanden. Die Traversierung von `cause` bleibt rekursiv und unbegrenzt.

Werfende Getter und fehlschlagende String-Konvertierungen können die Klassifikation einer bereits angestoßenen Create-Operation unterbrechen.

**Fix:** Begrenzte iterative Traversierung, abgesicherte Eigenschaftszugriffe und fehlertolerante Fehlerdarstellung. Jede fehlgeschlagene Auswertung eines bereits angestoßenen Create-Vorgangs muss als ungeklärter Ausgang erhalten bleiben.

## 🟠 W173 – Fehlgeschlagene Automationslöschschritte bleiben dauerhaft blockiert

**Status:** Weiter offen
**Datei:** `src/index.ts:2923, 7650–7670, 11235–11260`

Die Vorprüfung bricht weiterhin vor jeder erneuten Host-Prüfung ab:

```ts
if (intent.automationDeletes.some(
  (step) => step.state === "failed"
)) return false;
```

Die direkte Agentenlöschung führt außerdem weiterhin zwei vollständige Abwesenheitsprüfungen durch.

Wenn die interne Prüfung erfolgreich ist und ausschließlich die zweite Abfrage technisch scheitert, wird der Löschschritt als `failed` persistiert.

Eine tatsächlich entfernte Automation kann dadurch ohne automatische Wiederherstellung bleiben.

**Fix:** Die bereits verfügbare Bestätigungsliste verwenden und fehlgeschlagene Schritte bei später konsistenter Host-Auskunft kontrolliert neu bewerten. Widersprüche dabei separat erhalten.

## 🟠 W174 – Memory-Rücknahmeinformationen unvollständig gebunden

**Status:** Weiter offen
**Datei:** `src/index.ts:4920–4931, 5065–5082, 5176–5179, 6063–6080`

Weiterhin bestehen folgende Probleme:

- Rücknahmefelder werden hauptsächlich auf ihren Datentyp geprüft.
- Der Migrationsvergleich berücksichtigt die zusätzlichen Memory-Felder nicht.
- Ein mit `completed` markiertes Journal kann trotz ausstehender Memory-Rücknahme entfernt werden.
- Die Rücknahme erfolgt vor einer vollständigen Prüfung des zugehörigen alten Agentenzustands.

**Fix:** Rücknahmeinformationen an den verifizierten Transaktions- und Agentenzustand binden. Widersprüchliche Abschlusszustände ablehnen und die Felder vollständig in die Migrationsprüfung aufnehmen.

## 🟠 W175 – `ENOENT` trotz vorhandener Staging-Quelle

**Status:** Weiter offen
**Datei:** `src/index.ts:1951–1979`

Der Fehlerpfad enthält weiterhin:

```ts
if (sourceStillThere && !backupThere) {
  intent.entries = intent.entries.filter(
    (item) => item !== entry
  );
  await writeDeletionIntent(intent).catch(() => undefined);
}

if (errorCode(error) === "ENOENT") return;
```

Damit kann ein fehlgeschlagenes Verschieben als erfolgreich behandelt werden, obwohl die Quelldatei weiterhin existiert und keine Sicherung angelegt wurde.

**Fix:** `ENOENT` nur bei bestätigter, widerspruchsfreier Abwesenheit akzeptieren. Bei weiterhin vorhandener Quelle oder unbestimmtem Dateizustand die Löschung abbrechen und die gemeinsame Rücknahme auslösen.

---

# 7. Hinweise zu Tests und Dokumentation

## 🟡 H89–H95 – Bestehende Nachweislücken

| ID | Bewertung | Datei und erforderliche Korrektur |
|---|---|---|
| H89 | Offen | `tests/review26.test.ts:460`, `tests/review25.test.ts:625`: `"W166 not found"` und `"K163 not found"` erfüllen die ressourcenspezifische Erkennung unter `src/index.ts:162–181` weiterhin nicht. Typisierte Session-Abwesenheit und Teamvariante ergänzen. |
| H90 | Offen | `tests/review30.test.ts:110–173`: K141 verwendet einen synthetischen Endzustand. Die angeforderten realen Zwischenstände und Kombinationen K142–K145 fehlen weiterhin. |
| H91 | Offen | `PLAN.md:233–245`, `STATUS.md:220–236`, `README.md:131–135`: Historische Dopplungen, falsche Testzahlen und überholte Veröffentlichungsschritte. |
| H92 | Offen | `tests/review25.test.ts:472–473`, `tests/review24.test.ts:574`: K123 trifft die Vorprüfung; W158 verwendet weiterhin einen ungeklärten Create-Ausgang. Neustart-Helfer vereinheitlichen. |
| H93 | Offen | `tests/review28.test.ts:203–224`: K135 liefert bereits bei den Aufrufen 2 und 3 leere Listen. Der frühe Abbruch verhindert den vorgesehenen Baseline-Nachweis. |
| H94 | Offen | `tests/review17.test.ts:209–253`, `tests/review16.test.ts:524–604`: K89 akzeptiert weiterhin null aktive Automationen; frühere Neustartnachweise und historische K86-Zustände fehlen. |
| H95 | Offen | `tests/review27.test.ts:272–314`: K131 lässt nach dem Delete sofort jede Listenabfrage fehlschlagen. Dadurch scheitert bereits die Löschbestätigung. |

### Besonders relevant: H95

Der K131-Test zählt weiterhin lediglich, dass nach der Löschung mindestens zwei Listenfehler auftreten.

Die beiden Fehler können inzwischen vollständig aus der internen Löschbestätigung und dem anschließenden K68-Lookup stammen.

Die vorgesehenen zwei Baseline-Fehler werden damit nicht nachgewiesen.

Der Test muss zunächst die erfolgreiche Abwesenheitsbestätigung der gelöschten Automation zulassen und anschließend gezielt die beiden Baseline-Abrufe scheitern lassen.

## 🟡 H96 – Gezielter K147-Regressionstest fehlt

**Dateien:** `tests/review31.test.ts:84–173`, `tests/review24.test.ts:397–469`

Die neue Testdatei enthält genau zwei Tests: K146 und K148.

Ein eigenständiger K147-Test fehlt. `AGENTS.md:24` verlangt für Bugfixes Regressionstests.

**Fix:** Einen geplanten, tatsächlich ausgeführten Automationslöschschritt mit ausschließlich während der internen Bestätigung sichtbarer Ersatzautomation simulieren.

Prüfen:

- unterschiedliche ursprüngliche und vorgesehene Ersatzsession;
- tatsächlicher Delete-Aufruf für A;
- B bleibt erhalten;
- keine Sessionlöschung;
- Journal und Sicherung bleiben erhalten;
- Reparaturfall bleibt sichtbar.

## 🟡 H97 – K146-Testmatrix unvollständig

**Datei:** `tests/review31.test.ts:85–119`

Der vorhandene Test deckt die Deaktivierung per Save mit widersprüchlicher 404 ab.

Ergänzen:

| Variante | Stand |
|---|---|
| Save, Deaktivierung, widersprüchliche 404 | ✅ |
| Save, erfolgreiche Delete-Antwort, A weiterhin sichtbar | Offen |
| Vollständige Routinenentfernung | Offen |
| Änderung einer weiterhin aktiven Routine | Offen |
| `newChat` mit widersprüchlicher Antwort | Offen |
| Ungültige Verifikation ohne Delete-Aufruf | Offen |
| Fehlgeschlagenes Schreiben des Abbruchzustands | Offen |

## 🟡 H98 – K148-Test endet vor erfolgreicher Wiederaufnahme

**Datei:** `tests/review31.test.ts:121–172`

Der Test erstellt ein synthetisches Journal und liefert eine leere Automationsstruktur.

Er enthält keine tatsächlich existierende B, die lediglich in den Listen vorübergehend unsichtbar ist.

**Fix:** Den realen Persistierungsfehler aus `tests/review8.test.ts:292–352` mit vorbereiteten Listenantworten aus `tests/harness.ts:452–462` kombinieren.

Anschließend über zwei weitere Starts bestätigen:

- B wird übernommen;
- B besitzt die richtige Zielsession;
- genau eine aktive Automation existiert;
- keine C entsteht;
- das Journal wird nach erfolgreicher Übernahme geschlossen.

## 🟡 H99 – Dokumentation verweist auf abweichenden Dateinamen

**Dateien:** `README.md:135`, `PLAN.md:238`, `STATUS.md:226–227`

Tatsächlich gestagt ist:

```text
docs/reviews/2026-12-24-dreissigstreview.md
```

Mehrere Dokumentationsstellen verwenden:

```text
docs/reviews/2026-12-24-dreißigstreview.md
```

**Fix:** Alle Verweise auf den tatsächlich versionierten Dateinamen vereinheitlichen.

## 🟡 H100 – Zusätzliche Speicherung vollständiger Memory-Inhalte weiterhin undokumentiert

**Dateien:** `src/index.ts:9437–9452, 9527–9551`, `README.md:131`

Die Routine-Journale können vollständige Inhalte in `memoryBefore` und `memoryAfter` enthalten.

Die README beschreibt den Memory-Hash, erwähnt diese zusätzlichen vollständigen Kopien jedoch nicht ausdrücklich.

**Fix:** Speicherort, Zweck, Aufbewahrungsdauer und Löschung der Rücknahmeinformationen dokumentieren. Auch auf die Bedeutung für Backups hinweisen.

---

# 8. Dokumentationsprüfung

## README.md

**Teilweise aktualisiert.**

Positiv:

- Dreißigstreview als durchgeführt beschrieben.
- Einunddreißigstreview als ausstehend gekennzeichnet.
- Desktop-Klicktest und Host-Prüfung weiterhin ausdrücklich offen.

Offen:

- K147 wird als durch Review-31-Tests abgesichert beschrieben, obwohl der gezielte Test fehlt.
- K148 ist nur für die vorübergehende Unsichtbarkeit im Löschjournal neu getestet.
- Abweichender Dateiname.
- Zusätzliche Memory-Kopien fehlen.
- Die gemeldete aktuelle Zahl 403 ist in der README nicht enthalten.

## PLAN.md

**Noch widersprüchlich.**

- Zeilen 233–234: Achtundzwanzigstreview doppelt.
- Zeile 237: Dreißigstreview weiterhin als ausstehend beschrieben.
- Zeile 238: Dreißigstreview anschließend als durchgeführt beschrieben.
- Zeile 239: Testabdeckung K146–K148 überzeichnet.
- Zeile 245: Veröffentlichungsgate verlangt weiterhin das Achtundzwanzigstreview.

Das Veröffentlichungsgate muss auf das jeweils aktuelle bestandene Review verweisen.

## STATUS.md

**Aktuelle Gesamtzahl korrekt, historische Angaben fehlerhaft.**

Zeile 30 enthält korrekt 403 Tests in 34 Dateien.

Die historische Übersicht enthält dagegen:

| Review | Fehlerhafte Angabe | Korrekte Angabe |
|---|---|---|
| Achtundzwanzigstreview | 395/403 in 34 Dateien | 395/395 in 31 Dateien |
| Neunundzwanzigstreview | 399/403 in 34 Dateien | 399/399 in 32 Dateien |
| Dreißigstreview | 401/403 in 34 Dateien | 401/401 in 33 Dateien |

Die Reviews sind unter `STATUS.md:220–227` jeweils doppelt aufgeführt.

Unter `STATUS.md:233` fordert der Abschnitt „Nächste Schritte“ weiterhin das Siebenundzwanzigstreview an.

**Fix:** Historische Ergebnisse einmalig und unverändert festhalten. Aktuelle Testzahlen ausschließlich im aktuellen Status aktualisieren.

---

# 9. Desktop- und Host-Prüfung

## W107 – Read/Grep-Host-Semantik

**Weiter offen.**

Die tatsächliche Auswertung der Secret-Matcher durch den installierten OpenCode-Host ist weiterhin nicht unabhängig bestätigt.

Die vorhandenen Tests bestätigen die Plugin- und Regelimplementierung innerhalb des Testkontexts. Die tatsächliche Host-Auswertung bleibt gesondert nachzuweisen.

## Manueller Desktop-Klicktest

Die Sichtbarkeit des Panels nach Reload ist laut Auftraggeber bestätigt.

Weiterhin ausstehend:

- Agenteneditor;
- Chats und frühere Chats;
- Team-Board und Delegation;
- Routinen;
- Import und Export;
- Dateioperationen;
- sichtbare Fehler- und Reparaturzustände.

---

# 10. Checkliste für das Zweiunddreißigstreview

## Priorität 1 – Freigabeblocker

- [ ] **K149:** Bestätigte Ersatz-ID auch im Routine-Journal vor Doppelanlage schützen.
- [ ] **K149:** Tatsächliche B-Erstellung, fehlgeschlagene Agentenpersistierung, vorübergehend leere Listen und spätere B-Übernahme testen.
- [ ] **K150:** Vollständige Löschbestätigungsliste in der Routine-Recovery auswerten.
- [ ] **K150:** Fehlende oder veränderte B nach erfolgreicher A-Löschung absichern.
- [ ] **K151:** Abbruchzustand vor nachträglicher Ausführung bei Journal-Schreibfehlern schützen.
- [ ] **K151:** Ungültige Verifikation und widersprüchlichen Delete jeweils mit fehlgeschlagenem Journal-Update über Neustarts testen.
- [ ] **K152:** Persönlichen Benutzerpfad und vorangestelltes Terminalprotokoll aus dem Dreißigstreview entfernen.

## Priorität 2 – Bestehende funktionale Findings

- [ ] W168 – Vollständigen Wiederherstellungs-Endzustand aufbauen.
- [ ] W169 – Ausführungsliste vor jeglichen Team-/Session-Mutationen vollständig prüfen.
- [ ] W170 – Technische Host-Unsicherheit von unvollständiger Konfiguration trennen.
- [ ] W171 – K113/W137 mit tatsächlichen Auslösungs- und Eigentumsnachweisen absichern.
- [ ] W172 – Fehlerklassifikation gegen tiefe Ursachenketten und werfende Eigenschaften absichern.
- [ ] W173 – Fehlgeschlagene Automationslöschschritte kontrolliert erneut prüfen.
- [ ] W174 – Memory-Rücknahme und Migrationsvergleich vervollständigen.
- [ ] W175 – `ENOENT` bei vorhandener Staging-Quelle korrekt behandeln.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik bestätigen.

## Priorität 3 – Tests und Dokumentation

- [ ] Alle bisherigen 403 Tests erhalten.
- [ ] K146-Testmatrix vervollständigen.
- [ ] Eigenständigen K147-Regressionstest ergänzen.
- [ ] K148 über tatsächliche Persistierungsfehler und spätere Wiederaufnahme prüfen.
- [ ] H89–H95 einschließlich der K131- und K135-Fehlerinjektionen korrigieren.
- [ ] Reale Zwischenzustände und Kombinationen K141–K145 nachweisen.
- [ ] Historische Testzahlen und doppelte Review-Einträge bereinigen.
- [ ] Veraltete Veröffentlichungsgates und nächste Schritte aktualisieren.
- [ ] Dateinamen der Review-Berichte vereinheitlichen.
- [ ] Vollständige Memory-Kopien im Routine-Journal dokumentieren.
- [ ] Manuellen Desktop-Klicktest abschließen.
- [ ] Quality-Chain und Projekt-Whitespace-Prüfung wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check, Audit und beide lokalen Gitleaks-Scans bestätigen.

---

# 11. Abschließende Freigabeentscheidung

| Gate | Ergebnis |
|---|---|
| Vollständig gestagter Bootstrap-Stand | ✅ |
| Quality-Chain, zweimal | ✅ |
| 403 Tests in 34 Dateien | ✅ |
| 401 bisherige Tests zahlenmäßig erhalten | ✅ |
| Dokumentierte bisherige Test-Blobs unverändert | ✅ |
| Projekt-Whitespace-Prüfung aller 116 Dateien | ✅ |
| Allgemeiner Git-Whitespace-Check | 🟡 Gemeldet |
| Audit | 🟡 Gemeldet |
| Lokale Gitleaks-Scans | 🟡 Gemeldet |
| K146 unmittelbarer Abbruch | ✅ |
| K147 interne Löschliste berücksichtigt | ✅ |
| K148 bestätigte Ersatz-ID im Löschjournal | ✅ |
| Vollständige Regressionen K146–K148 | ❌ |
| Schutz vor Doppelanlage im Routine-Journal | ❌ |
| Durchgängige Auswertung der Löschbestätigung | ❌ |
| Dauerhafter Abbruch bei Journal-Schreibfehler | ❌ |
| Keine persönlichen Daten im gestagten Bericht | ❌ |
| Widerspruchsfreie Fortschrittsdokumentation | ❌ |
| Tatsächliche Read/Grep-Host-Prüfung | ⚪ Offen |
| Vollständiger Desktop-Klicktest | ⚪ Offen |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

## Abschließendes Urteil

Die Korrekturen K146–K148 verbessern die geprüften Abläufe. Die verbleibenden Probleme betreffen insbesondere die Konsistenz zwischen Routine-Journal, Löschjournal und tatsächlichem Host-Zustand.

**Vier kritische Findings K149–K152 verhindern die Freigabe.**

Nach deren Behebung und Ergänzung der Regressionstests ist ein erneutes unabhängiges Review erforderlich.

**Empfohlener Ablagepfad:** `docs/reviews/2026-12-24-einunddreissigstreview.md`

Ich habe keine Projektdateien geändert, keinen Commit erstellt und nichts gepusht.
