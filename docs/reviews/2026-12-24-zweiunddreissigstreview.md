Zweiunddreißigstreview – OpenCode Bots

**Datum:** 24.12.2026
**Branch:** `main`, 0 Commits
**Geprüfter Stand:** 118 gestagte Dateien, 82.744 hinzugefügte Zeilen
**Vergleichsbasis:** `docs/reviews/2026-12-24-einunddreissigstreview.md`

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Bootstrap-Freigabe.**

Die Quality-Chain ist erfolgreich. Alle 405 Tests bestehen. K149 ist für die bestätigte Wiederherstellungs-ID korrigiert, K152 ist vollständig behoben. K150 und K151 sind teilweise bestätigt.

Drei weitere kritische Findings verhindern die Freigabe:

| ID | Befund |
|---|---|
| K153 | Schreibfehler beim Entfernen von `abortGuard` nach erfolgreicher Automationslöschung |
| K154 | Fehlender initialer `abortGuard` im `newChat`-Journal |
| K155 | Vorübergehend unsichtbare bestätigte `newAutomationId` kann weiterhin Doppelanlagen oder verlorene Zuordnungen verursachen |

Zusätzlich bleibt K150 bei konkurrierenden Ersatzautomationen unvollständig.

---

## 2. Unabhängige Prüfungen

### 2.1 Git-Stand

| Prüfung | Ergebnis |
|---|---|
| Git-Repository | ✅ |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 118 |
| Hinzugefügte Zeilen | 82.744 |
| Ungestagte Änderungen | Keine |
| Unversionierte Dateien | Keine |
| Abschließender Git-Status | Unverändert |

`git log -5 --oneline` meldet erwartungsgemäß, dass noch keine Commits existieren.

### 2.2 Identifikation des geprüften Stands

| Datei | Index-Blob |
|---|---|
| `src/index.ts` | `3f7d94581672` |
| `tests/review32.test.ts` | `4ca14020c6d4` |
| `tests/review31.test.ts` | `83e613264d74` |
| `tests/review30.test.ts` | `9f515be14793` |
| `tests/review29.test.ts` | `1b7e32558add` |
| `tests/review28.test.ts` | `579e9165a3a3` |
| `tests/review27.test.ts` | `e89598482ec5` |
| `tests/review26.test.ts` | `9f52b4a72c6f` |
| `tests/review23.test.ts` | `d5ad48abc7a2` |
| `tests/server.test.ts` | `3188669920f1` |
| `tests/harness.ts` | `ab51a6750712` |
| `README.md` | `7a4ef78f59f0` |
| `PLAN.md` | `b1ad066f133c` |
| `STATUS.md` | `384ed229079d` |
| Dreißigstreview | `9fe204328040` |
| Einunddreißigstreview | `c1c67304d28f` |
| `AGENTS.md` | `fac6e39a7ca0` |

Gegenüber dem vorherigen Index haben sich neben der Implementierung und Dokumentation auch `tests/review23.test.ts` und der bereinigte Dreißigstreview-Bericht geändert.

### 2.3 Quality-Chain

Unabhängig ausgeführt:

```bash
npm run check
```

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Keine Warnungen ausgegeben |
| TypeScript Server | ✅ |
| TypeScript GUI | ✅ |
| Vitest | ✅ 405/405 |
| Testdateien | ✅ 35/35 |
| Dauer des Vitest-Laufs | 7,75 s |

Zusätzlicher vollständiger Lauf:

```bash
npx vitest run --reporter=default
```

**405/405 Tests in 35 Dateien erfolgreich, 6,23 Sekunden.**

### 2.4 Whitespace-Prüfung

`npm run check:whitespace` erfolgreich:

```text
Staged whitespace check passed for 118 text file(s)
(0 binary file(s) skipped), including hidden and
extensionless files.
```

### 2.5 Eingeschränkte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `git diff --staged --check` | 🟡 Laut Auftraggeber sauber; eigene Ausführung abgewiesen |
| `npm audit --omit=dev --audit-level=high` | 🟡 Laut Auftraggeber Exit 0; eigene Ausführung abgewiesen |
| Lokale Gitleaks-Scans | 🟡 Laut Auftraggeber ohne Funde |
| Gitleaks-Protokoll | 🟡 Zugriff auf `/tmp/open-code-bots-review-33.raw.txt` verweigert |
| Direkter Vergleich der früheren Git-Blobs | 🟡 Berechtigung verweigert |
| Persönliche absolute Benutzerpfade | ✅ Keine persönlichen Treffer bei eigener Suche |
| Desktop-Klicktest | ⚪ Offen |
| Read/Grep-Host-Semantik W107 | ⚪ Offen |
| GitHub-CI | ⚪ Erst nach Bootstrap-Push möglich |

Gitleaks wurde entsprechend der bisherigen ausdrücklichen Vorgabe nicht selbst ausgeführt.

---

## 3. Erhalt der bisherigen 403 Tests

| Stand | Tests | Dateien |
|---|---:|---:|
| Einunddreißigstreview | 403 | 34 |
| Neu hinzugekommen | 2 | 1 |
| **Zweiunddreißigstreview** | **405** | **35** |

Keine deaktivierten, übersprungenen oder exklusiven Testdeklarationen bei der durchgeführten Suche gefunden.

### Änderung eines bestehenden Tests

**Datei:** `tests/review23.test.ts:457–540`

Der W152-Test wurde gegenüber dem letzten Index verändert.

Er unterscheidet jetzt bei den aufgezeichneten Journal-Zwischenständen:

```ts
if (journal.abortGuard)
  expect(hasRoutineRepair, journal.txId).toBe(true);
else
  expect(hasRoutineRepair, journal.txId).toBe(false);
```

Die Prüfung der vorhandenen Host-Automationen und der zwei Ladezustände ist weiterhin vorhanden.

Die Anpassung ist für die neue Guard-Semantik nachvollziehbar. Allerdings wird damit akzeptiert, dass ein regulärer Zwischenstand mit Guard über mehrere Neustarts dauerhaft offen bleibt. Eine kontrollierte spätere Auflösung wird nicht nachgewiesen.

Der direkte Vergleich mit dem früheren Blob `949a89ec93b6` wurde durch das Berechtigungspreset verhindert.

**Bewertung:** Zahlenmäßiger Erhalt bestätigt. Vollständiger inhaltlicher Erhalt aller bisherigen Nachweise nur eingeschränkt bestätigt.

---

# 4. Verifikation K149–K152

## ✅ K149 – Bestätigte Wiederherstellungs-ID

**Datei:** `src/index.ts:6173–6232`
**Test:** `tests/review32.test.ts:112–173`

Die neue Prüfung lautet:

```ts
if (journal.recoveredOldAutomationId && !liveNew) {
  if (!findAutomation(journal.recoveredOldAutomationId)) {
    unresolvedJournals.push(journal);
    continue;
  }
}
```

Damit wird die zuvor beanstandete Neuanlage einer weiteren Automation bei fehlender bestätigter `recoveredOldAutomationId` verhindert.

Der neue Test bestätigt:

- ursprünglicher Agentendatensatz mit A;
- journalisierte Wiederherstellungs-ID B;
- keine Neuanlage bei fehlender B;
- bytegenauer Erhalt des Journals;
- spätere Übernahme der sichtbaren B;
- tatsächliche Persistierung der B-ID;
- erfolgreicher Journalabschluss.

### Verbleibende Einschränkung

Der Test konstruiert das Journal manuell. Er enthält keinen tatsächlich ausgelösten Agentenpersistierungsfehler, keinen Create-Marker und keine Baseline.

Die B wird erst für den nächsten Start als Host-Automation eingefügt. Ein weiterer Neustart nach erfolgreicher Übernahme fehlt.

**Ergebnis:** Der konkret beanstandete K149-Fehler ist korrigiert. Der entsprechende Fall einer regulären bestätigten `newAutomationId` bleibt offen, siehe K155.

## 🟠 K150 – Auswertung der Löschbestätigungsliste

**Datei:** `src/index.ts:6264–6292`

Die zurückgegebene Liste wird jetzt ausgewertet:

```ts
const advertised = lastList?.find(
  (item) => automationIDOf(item) === keepID
);
if (!advertised) return "conflict";
if (automationStatusOf(advertised) !== "active")
  return "conflict";
if (canonicalJson(advertised) !== canonicalJson(keepBefore))
  return "conflict";
```

Damit werden im angegebenen Fall nach der Löschung von A erkannt:

- fehlende B;
- pausierte oder abgeschlossene B;
- veränderte Zielsession;
- veränderte Signatur;
- veränderter Marker.

### Weiterhin problematisch

Die Prüfung betrachtet ausschließlich die zu behaltende ID.

Beispiel:

```text
Erste Host-Liste:           [A, B]
Löschbestätigung von A:     [B, C]
```

B bleibt unverändert. C ist eine zusätzliche aktive Automation mit demselben Create-Marker oder derselben unbestätigt passenden Signatur.

Die frühere Markerklassifikation unter `src/index.ts:5956–5976` kennt C noch nicht. Die neue Prüfung akzeptiert die unveränderte B. Anschließend kann die Recovery unter `6399–6405` beziehungsweise `6426–6446` das Journal abschließen.

Die im Einunddreißigstreview ausdrücklich geforderte Kontrolle konkurrierender Ersatzautomationen fehlt somit weiterhin.

Außerdem wird innerhalb der Schleife nur die letzte Rückgabeliste aufbewahrt.

**Fix:** Jede tatsächlich zurückgegebene Löschbestätigungsliste unmittelbar auswerten. Neben der Keep-ID auch Markermehrdeutigkeiten, konkurrierende Signaturen und widersprüchliche Wiedererscheinungen prüfen.

**Ergebnis:** Teilweise bestätigt. Der offene Teil bleibt freigaberelevant.

## 🟠 K151 – Dauerhafter Abbruchschutz

**Datei:** `src/index.ts:4710–4711, 4934–4938, 4987, 6071–6074, 8908–8916, 8962–8975, 9045–9048, 10500–10514, 10591–10594`

Der neue `abortGuard` wird typgeprüft, im Routine-Journal gespeichert und beim Startup berücksichtigt.

Bei Save ist er bereits im ersten Journal enthalten, sofern eine ursprüngliche Automations-ID existiert.

Der ursprünglich beanstandete Fall einer fehlgeschlagenen Aktualisierung nach einer ungültigen Verifikation ist damit für Save nachvollziehbar abgesichert.

### Einschränkungen

- `newChat` setzt den Guard erst nach dem ersten Journal-Write.
- Der Schreibvorgang beim Entfernen des Guards besitzt keine entsprechende Fehlerbehandlung.
- Der neue Test trifft einen früheren Schreibfehler als der im Vorreview verlangte Fehlerfall.

Siehe K153, K154 und H101.

**Ergebnis:** Teilweise bestätigt.

## ✅ K152 – Persönlicher Benutzerpfad entfernt

**Datei:** `docs/reviews/2026-12-24-dreissigstreview.md:1`

Der Bericht beginnt jetzt unmittelbar mit:

```markdown
# Dreißigstreview – OpenCode Bots
```

Die zuvor beanstandeten 353 Protokollzeilen sind entfernt.

Die eigene Suche nach typischen absoluten macOS-, Linux- und Windows-Benutzerpfaden ergab als einzigen entsprechenden Treffer:

`docs/DEPLOYMENT.md:73` – einen neutralen `<user>`-Platzhalter.

**Ergebnis:** K152 vollständig bestätigt.

---

# 5. Neue kritische Findings

Die folgenden Fehlerabläufe sind anhand der aktuellen Implementierung statisch nachvollzogen. Eigene zusätzliche Regressionstests wurden aufgrund der ausschließlich lesenden Reviewer-Rolle nicht angelegt.

## 🔴 K153 – Schreibfehler beim Entfernen des Guards nach erfolgreicher Löschung

**Datei:** `src/index.ts:6071–6074, 8993–8996, 9045–9048, 10540–10543, 10591–10594`

Sowohl Save als auch `newChat` führen nach der bestätigten Löschung der bisherigen Automation Folgendes aus:

```ts
delete tx.abortGuard;
await writeRoutineJournal(tx);
```

Dieser Schreibvorgang kann scheitern, nachdem die externe Automation bereits erfolgreich entfernt wurde.

### Fehlerablauf

1. Agent besitzt die aktive Automation A.
2. Eine Routinenänderung wird begonnen.
3. Das Journal mit `abortGuard: true` wird erfolgreich persistiert.
4. A wird erfolgreich gelöscht.
5. Die vollständige Host-Liste bestätigt die Abwesenheit von A.
6. Das Schreiben des Journals ohne Guard scheitert.
7. Die Methode verlässt den Vorgang mit einer Ausnahme.
8. Auf dem Datenträger verbleibt das Journal mit gesetztem Guard.
9. `agents.json` verweist weiterhin auf A.
10. Beim nächsten Start verhindert der Guard die Wiederherstellung.

Die bisherige Routine ist dadurch tatsächlich außer Betrieb. Weitere Neustarts führen erneut zum selben offenen Zustand.

### Zusätzliche Auswirkung bei `newChat`

`src/index.ts:10334–10337, 10499, 10591–10594`

Die neue Session wurde bereits erzeugt und der unmittelbar aus `records` stammende Agentendatensatz verändert.

Beim fehlgeschlagenen Guard-Write werden weder `cleanupNewSession()` noch `applySessionSnapshot(record, before)` ausgeführt.

`persist()` schreibt unter `src/index.ts:4629–4640` sämtliche Agentendatensätze. Eine spätere unabhängige Agentenänderung kann daher den unvollständigen Laufzeitzustand des fehlgeschlagenen `newChat` dauerhaft übernehmen.

### Fix

- Die Journalphase vor dem tatsächlichen Delete dauerhaft festhalten.
- Einen bereits begonnenen Löschversuch von einer noch nicht begonnenen Verifikation unterscheiden.
- Fehler nach bestätigter externer Löschung ausdrücklich behandeln.
- Laufzeitdatensatz und Session-Snapshot bei Fehlern konsistent zurücksetzen.
- Einen kontrollierten Wiederherstellungspfad für die tatsächlich entfernte Automation ermöglichen.

### Erforderliche Regressionstests

Für Save und `newChat` getrennt:

- erfolgreiche Löschung von A;
- bestätigte Abwesenheit;
- gezielter Fehler beim ersten Write ohne Guard;
- Vergleich von Host, Laufzeit und `agents.json`;
- unabhängigen zweiten Agenten speichern;
- zwei Neustarts;
- tatsächliche Wiederherstellung beziehungsweise sicherer, auflösbarer Reparaturzustand.

---

## 🔴 K154 – `newChat` schreibt zunächst ein ungeschütztes Journal

**Datei:** `src/index.ts:10371–10386, 10486–10513, 6448–6565`

Im Gegensatz zur Save-Implementierung fehlt bei der initialen Konstruktion des `newChat`-Journals:

```ts
...(oldAutomationID ? { abortGuard: true } : {})
```

Das erste Journal wird unter Zeile 10487 geschrieben. Der Guard wird erst unter Zeile 10501 gesetzt.

### Fehlerablauf

1. Der Agent besitzt die aktive Automation A.
2. Eine neue Chat-Session wird angelegt.
3. Das erste Routine-Journal wird erfolgreich ohne Guard geschrieben.
4. Der folgende Guard-Write scheitert.
5. `newChat` entfernt die neue Session und stellt die bisherige Laufzeitansicht wieder her.
6. Das ungeschützte Journal bleibt auf dem Datenträger bestehen.
7. Beim Neustart ist A vorübergehend in den Host-Listen unsichtbar.
8. Die Recovery erreicht den Wiederherstellungspfad und kann eine zusätzliche Automation erzeugen.

A wurde in diesem Ablauf nie durch den Vorgang gelöscht.

Eine spätere Sichtbarkeit von A kann daher zu zwei aktiven Automationen führen.

### Fix

Den Guard auch bei `newChat` bereits mit dem ersten Routine-Journal persistieren.

Die Initialisierung sollte für Save und `newChat` dieselben Sicherheitsbedingungen verwenden.

### Erforderlicher Regressionstest

- Ersten Journalstand tatsächlich aufzeichnen.
- `abortGuard: true` bereits dort nachweisen.
- Folgenden Schreibfehler auslösen.
- A im Host behalten, aber vorübergehend aus den Listen ausblenden.
- Zwei Neustarts ohne Neuanlage, ohne Löschung von A und ohne erneute Übernahme der bereits kompensierten Session prüfen.

---

## 🔴 K155 – Bestätigte reguläre `newAutomationId` bleibt ungeschützt

**Datei:** `src/index.ts:6176–6186, 6226–6232, 6413–6455, 6532–6565, 6724–6785, 7776–7788, 8460–8509, 9081–9086`

Der K149-Schutz greift ausschließlich bei gesetzter `recoveredOldAutomationId`.

Ein regulärer erfolgreicher Automationswechsel kann hingegen folgenden Journalzustand erzeugen:

```ts
oldAutomationId: "A",
newAutomationId: "B",
recoveredOldAutomationId: null
```

B wurde dabei bereits tatsächlich erzeugt, anhand der Host-Liste bestätigt und im Journal festgehalten.

### Variante A – Doppelanlage beim bestehenden Agenten

1. A wird erfolgreich entfernt.
2. B wird erfolgreich erzeugt und journalisiert.
3. Der Prozess endet vor dem Schreiben von `agents.json`.
4. Beim Neustart enthält `agents.json` weiterhin A.
5. B ist vorübergehend in der ersten Host-Liste unsichtbar.
6. Die K149-Prüfung greift wegen `recoveredOldAutomationId === null` nicht.
7. Eine weitere leere Baseline erlaubt die Wiederherstellung der alten Routine als C.
8. Die bisherige bestätigte B-ID wird unter `6538–6541` überschrieben.

Auch die Markerklassifikation wertet null Treffer bei vorhandener bestätigter ID weiterhin nicht als Konflikt.

B kann anschließend zusätzlich zu C aktiv sein.

### Variante B – Verlorene Zuordnung bei einem neu angelegten Agenten

Unter `src/index.ts:6780–6785` kann ein Journal eines neu angelegten Agenten abgeschlossen werden, wenn keine bisherige Automation vorhanden ist und die neue Automation aktuell nicht sichtbar ist.

Eine bereits bestätigte `newAutomationId` verhindert diesen Abschluss nicht.

Damit kann die einzige dauerhafte Zuordnung zu einer tatsächlich noch vorhandenen Automation verloren gehen.

Die Sperre für erneute Agentenanlage unter `8679–8688` greift anschließend ebenfalls nicht mehr, weil das Journal bereits entfernt wurde.

### Fix

Eine bestätigte neue Automations-ID unabhängig von ihrer Entstehungsart schützen.

Bei fehlender aktueller Sichtbarkeit:

- ursprüngliche ID, Marker und Baseline erhalten;
- keine weitere Anlage;
- kein Journalabschluss;
- keine Übernahme eines abweichenden Zustands;
- spätere konsistente Wiederaufnahme ermöglichen.

### Erforderlicher Regressionstest

Zwei getrennte Varianten:

1. Bestehender Agent mit tatsächlichem Wechsel A → B.
2. Neu angelegter Agent mit erfolgreich bestätigter B vor der ersten Agentenpersistierung.

B muss während der simulierten Unsichtbarkeit weiterhin im Host vorhanden sein. Nach erneut konsistenter Auskunft muss exakt B übernommen werden.

---

# 6. Warnungen

## Bestehende Warnungen W168–W175

| ID | Status | Aktueller Befund und Fix |
|---|---|---|
| **W168** | 🟠 Offen | `src/index.ts:6094–6098, 8559, 8606–8614`: Bei kombinierter Konfigurationsänderung fehlt weiterhin ein vollständig verifizierbarer Wiederherstellungs-Endzustand einschließlich Memory und Skills. |
| **W169** | 🟠 Offen | `src/index.ts:3191–3197, 3285–3299, 3332–3344`: Eine nicht verfügbare Ausführungsliste oder eine geänderte Signatur kann weiterhin vor der vollständigen Automationsprüfung Team- und Sessionänderungen zulassen. |
| **W170** | 🟠 Offen | `src/index.ts:6094–6098, 6575, 6587, 8593, 9030, 10570`: Technische Unsicherheit und unvollständige Konfiguration werden weiterhin teilweise gemeinsam dauerhaft gesperrt. |
| **W171** | 🟠 Offen | `tests/review23.test.ts:282–329`, `tests/review20.test.ts:626–648`: Tatsächliche Fehlerauslösung, Eigentumsnachweis und Session-Erstellungszähler unvollständig. |
| **W172** | 🟠 Offen | `src/index.ts:139–143, 7822–7861, 7902–7927`: Rekursive Fehlerklassifikation ohne Tiefenbegrenzung und ungeschützte Eigenschaftszugriffe. |
| **W173** | 🟠 Offen | `src/index.ts:2923, 11299–11322`: Fehlgeschlagene Löschschritte bleiben dauerhaft gesperrt. Die direkte Löschung verlangt weiterhin zwei Abwesenheitsprüfungen. |
| **W174** | 🟠 Offen | `src/index.ts:4922–4933, 5073–5096, 5184–5187, 6075–6092`: Memory-Rücknahmefelder werden weiterhin unvollständig an Herkunft, Abschlusszustand und Migration gebunden. |
| **W175** | 🟠 Offen | `src/index.ts:1968–1976`: `ENOENT` wird weiterhin auch bei vorhandener Quelle und fehlender Sicherung akzeptiert. |

## 🟠 W176 – `abortGuard` fehlt im Migrationsvergleich

**Datei:** `src/index.ts:4934–4938, 5073–5097`

Der Parser berücksichtigt das neue Feld. Der Vergleich mit einem bereits vorhandenen Migrationsziel berücksichtigt es dagegen nicht.

Ein ansonsten passendes Zieljournal mit `abortGuard: true` kann als gleichwertig akzeptiert werden. Anschließend wird das alte Einzeljournal entfernt.

Die Startup-Recovery behandelt das übernommene Ziel dagegen als dauerhaft gesperrt.

**Fix:** Neue Journalfelder vollständig in den Migrationsvergleich aufnehmen. Bei Zusatzinformationen, die nicht aus dem Legacy-Journal stammen, beide Dateien erhalten und einen Konflikt melden.

## 🟠 W177 – Guard-Zustände bleiben ohne kontrollierten Auflösungsweg

**Datei:** `src/index.ts:5323–5333, 6071–6074`

Ein vorhandener Guard führt bei der regulären Startup-Recovery unmittelbar zu einem offenen Reparaturfall.

Selbst bei einem später eindeutig bestätigten unveränderten ursprünglichen Hostzustand findet an dieser Stelle keine erneute Bewertung statt.

Der Agent bleibt für weitere durch `assertNoOpenJournal()` geschützte Änderungen gesperrt.

**Fix:** Eine kontrollierte Abbruchauflösung definieren. Wenn ursprünglicher Datensatz, Session, Eigentümer, Routine und Automation vollständig übereinstimmen und keine weitere Ressource entstanden ist, sollte ein nachweislich abgebrochener Vorgang sicher abgeschlossen werden können.

---

# 7. Tests und Nachweislücken

## 🟡 H101 – K151-Test trifft den vorbereitenden Guard-Write

**Datei:** `tests/review32.test.ts:175–226`

Der Test löst den Schreibfehler beim zweiten Journal mit gesetztem Guard aus.

Bei der getesteten reinen Deaktivierung ist die tatsächliche Reihenfolge:

| Schritt | Codezeile |
|---|---:|
| Erstes Journal mit Guard | 8916 |
| Erneute Guard-Vormerkung | 8966 |
| Unmittelbare Automationsverifikation | 8979 |
| Tatsächlicher Delete | 8995 |
| Aktualisierung des Abbruchzustands | 9003 |
| Entfernen des Guards | 9047 |

Der injizierte Fehler tritt somit bereits vor der unmittelbaren Verifikation auf.

Der Test bestätigt den Schutz eines vorbereitenden Journalstands über zwei Neustarts. Den ursprünglich verlangten Fehler beim Schreiben eines bereits festgestellten Abbruchzustands erreicht er nicht.

**Fix:** Fehler anhand des konkreten Journalinhalts beziehungsweise der erreichten Host-Phase auslösen. Verifikations-, Delete- und Schreibversuche separat zählen.

## 🟡 H102 – Eigenständiger K150-Regressionstest fehlt

**Datei:** `tests/review32.test.ts:111–227`

Die neue Datei enthält ausschließlich K149 und K151.

Erforderlich bleiben:

- A erfolgreich gelöscht, B fehlt;
- B pausiert;
- B mit geänderter Signatur;
- B mit abweichender Zielsession;
- B mit verändertem Marker;
- unveränderte B und konkurrierende C;
- positiver Abschluss mit unveränderter, eindeutiger B.

## 🟡 H103 – K149-Test erzeugt den tatsächlichen Fehlerzustand nicht

**Datei:** `tests/review32.test.ts:112–173`

Der neue Test bestätigt einen synthetischen Wiederherstellungszustand.

Die im Vorreview geforderte Kombination aus tatsächlicher B-Erstellung, erfolgreicher Journalisierung, danach fehlgeschlagener Agentenpersistierung und mehreren Neustarts fehlt weiterhin.

**Fix:** Den realen Ablauf aus `tests/review9.test.ts:596–691` um gezielte Agentenpersistierungsfehler und wechselnde Automationslisten erweitern.

## 🟡 H104 – Neustart-Helfer verwirft weitere Optionen und reservierte IDs

**Datei:** `tests/review32.test.ts:8, 20–27, 49–56`

`reservedByHarness` wird befüllt, aber im Neustart-Helfer nicht ausgelesen.

`restartFrom()` reicht lediglich die ausgewählten Datei-, Session-, Automations- und ID-Optionen weiter. Zusätzliche vorbereitete Host-Fehlerfolgen werden nicht übernommen.

**Fix:** Einen gemeinsamen Neustart-Helfer verwenden, der sämtliche bisherigen reservierten IDs erhält und ausdrücklich übergebene Host-Simulationen weiterreicht.

## Bestehende Hinweise H89–H100

| ID | Ergebnis |
|---|---|
| H89 | Offen – `W166 not found` und `K163 not found` treffen weiterhin keine typisierte Session-Abwesenheit. |
| H90 | Offen – reale Zwischenzustände und Kombinationen K141–K145 weiterhin unvollständig. |
| H91 | Offen – historische Testzahlen, Dopplungen und Veröffentlichungsgates. |
| H92 | Offen – K123, W158 und Neustart-Helfer weiterhin unvollständig. |
| H93 | Offen – K135 erreicht weiterhin den früheren Abbruch vor der vorgesehenen Baseline. |
| H94 | Offen – K89-Neustarttiefe und historische K86-Zustände. |
| H95 | Offen – K131 scheitert weiterhin bereits an der Löschbestätigung. |
| H96 | Offen – gezielter K147-Test fehlt. |
| H97 | Offen – vollständige K146-Testmatrix fehlt. |
| H98 | Offen – K148-Wiederaufnahme nach realem Persistierungsfehler fehlt. |
| H99 | Teilweise – README aktualisiert, abweichende Berichtsdateinamen in PLAN und STATUS bestehen fort. |
| H100 | Offen – zusätzliche vollständige Memory-Kopien weiterhin undokumentiert. |

---

# 8. Dokumentationsprüfung

## README.md

**Teilweise aktualisiert.**

Unter Zeile 135 sind das abgeschlossene Einunddreißigstreview und das ausstehende Zweiunddreißigstreview korrekt beschrieben.

Der Verweis auf `2026-12-24-einunddreissigstreview.md` ist korrekt.

Weiterhin zu korrigieren:

- Die Aussage zur Review-32-Testabdeckung umfasst K150, obwohl der gezielte Test fehlt.
- Der Guard-Schutz wird umfassender beschrieben, als die geprüften Pfade bestätigen.
- Die zusätzlichen vollständigen Memory-Kopien werden weiterhin nicht ausdrücklich beschrieben.
- Die aktuelle Testzahl 405 ist in der README nicht enthalten.

## PLAN.md

**Weiterhin widersprüchlich.**

- Zeilen 233–234: Achtundzwanzigstreview doppelt.
- Zeile 238: Verweis auf `dreißigstreview.md`, tatsächlich versioniert ist `dreissigstreview.md`.
- Zeile 239: Einunddreißigstreview weiterhin als ausstehend bezeichnet.
- Zeile 240: Einunddreißigstreview anschließend als durchgeführt bezeichnet.
- Zeile 241: Review-32-Testabdeckung überzeichnet.
- Zeile 247: Veröffentlichungsgate verlangt weiterhin das Achtundzwanzigstreview.

## STATUS.md

**Aktuelle Gesamtzahl korrekt, historische Angaben weiterhin fehlerhaft.**

Zeile 30 enthält korrekt 405 Tests in 35 Dateien.

Die historischen Einträge enthalten inzwischen folgende widersprüchliche Zahlen:

| Review | Fehlerhafte Angabe | Korrekte Angabe |
|---|---|---|
| 28 | 395/405 in 35 Dateien | 395/395 in 31 Dateien |
| 29 | 399/405 in 35 Dateien | 399/399 in 32 Dateien |
| 30 | 401/405 in 35 Dateien | 401/401 in 33 Dateien |
| 31 | 403/405 in 35 Dateien | 403/403 in 34 Dateien |

Alle vier Reviews stehen unter `STATUS.md:220–230` doppelt.

Unter `STATUS.md:236` wird weiterhin das Siebenundzwanzigstreview als nächster Schritt verlangt.

**Fix:** Historische Ergebnisse einmalig festhalten und bei Aktualisierungen der aktuellen Testzahl unverändert lassen.

## AGENTS.md

Die Projektregeln sind unverändert.

Die Bootstrap-Ausnahme ist weiterhin grundsätzlich anwendbar, da noch kein Commit existiert. Die Voraussetzung eines bestandenen Reviews ist aktuell nicht erfüllt.

---

# 9. Desktop- und Host-Prüfung

## W107 – Read/Grep-Host-Semantik

**Weiterhin offen.**

Die tatsächliche Auswertung der Secret-Matcher durch den installierten OpenCode-Host ist weiterhin unabhängig zu bestätigen.

Die automatisierten Berechtigungstests bestehen. Daraus lässt sich die tatsächliche Host-Semantik nicht vollständig ableiten.

## Manueller Desktop-Klicktest

Die Sichtbarkeit des Panels nach Reload ist laut Auftraggeber bestätigt.

Weiterhin ausstehend:

- Agenteneditor;
- Chats und frühere Chats;
- Team-Board und Delegation;
- Routinen;
- Import und Export;
- Dateioperationen;
- Fehler- und Reparaturzustände.

---

# 10. Checkliste für das Dreiunddreißigstreview

## Priorität 1 – Freigabeblocker

- [ ] **K150:** Konkurrierende Ersatzautomation in der Löschbestätigungsliste erkennen.
- [ ] **K150:** Fehlende, pausierte oder veränderte B sowie konkurrierende C gezielt testen.
- [ ] **K153:** Fehlgeschlagenen Journal-Write nach bestätigter Automationslöschung behandeln.
- [ ] **K153:** Save und `newChat` einschließlich Laufzeitdatensatz, Session und anschließender unabhängiger Persistierung prüfen.
- [ ] **K154:** `abortGuard` bereits im ersten `newChat`-Journal setzen.
- [ ] **K154:** Fehlgeschlagene weitere Vormerkung mit vorübergehend unsichtbarer A über Neustarts prüfen.
- [ ] **K155:** Bestätigte reguläre `newAutomationId` vor Doppelanlage und vorzeitigem Journalabschluss schützen.
- [ ] **K155:** Bestehenden und neu angelegten Agenten mit tatsächlich erzeugter, vorübergehend unsichtbarer B testen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W168 – Vollständigen Wiederherstellungs-Endzustand aufbauen.
- [ ] W169 – Ausführungsliste vor jeglichen Team-/Session-Mutationen validieren.
- [ ] W170 – Technische Host-Unsicherheit von unvollständiger Konfiguration trennen.
- [ ] W171 – Tatsächliche K113-/W137-Fehlerauslösung nachweisen.
- [ ] W172 – Fehlerklassifikation gegen tiefe Ursachenketten und werfende Eigenschaften absichern.
- [ ] W173 – Fehlgeschlagene Automationslöschschritte kontrolliert erneut prüfen.
- [ ] W174 – Memory-Rücknahme und Migrationsvergleich vervollständigen.
- [ ] W175 – `ENOENT` bei vorhandener Staging-Quelle korrekt behandeln.
- [ ] W176 – `abortGuard` in den Migrationsvergleich aufnehmen.
- [ ] W177 – Kontrollierte Auflösung eindeutig abgebrochener Guard-Zustände ermöglichen.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik bestätigen.

## Priorität 3 – Tests und Dokumentation

- [ ] Alle bisherigen 405 Tests erhalten.
- [ ] K149 mit tatsächlich erzeugter B und fehlgeschlagener Agentenpersistierung prüfen.
- [ ] K151-Fehlerinjektion auf den tatsächlichen Abbruchzustand ausrichten.
- [ ] H89–H104 einschließlich K131, K135 und K147 abarbeiten.
- [ ] Gemeinsamen Neustart-Helfer mit vollständiger Optionsweitergabe verwenden.
- [ ] Historische Testzahlen und doppelte Review-Einträge bereinigen.
- [ ] Veraltete Veröffentlichungsgates und nächste Schritte aktualisieren.
- [ ] Berichtsdateinamen vereinheitlichen.
- [ ] Vollständige Memory-Kopien dokumentieren.
- [ ] Manuellen Desktop-Klicktest abschließen.
- [ ] Quality-Chain und Projekt-Whitespace-Prüfung wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check, Audit und beide lokalen Gitleaks-Scans bestätigen.

---

# 11. Abschließende Freigabeentscheidung

| Gate | Ergebnis |
|---|---|
| Vollständig gestagter Bootstrap-Stand | ✅ |
| Quality-Chain | ✅ |
| 405 Tests in 35 Dateien | ✅ |
| Zweiter vollständiger Testlauf | ✅ |
| 403 bisherige Tests zahlenmäßig erhalten | ✅ |
| Inhaltlicher Erhalt aller bisherigen Nachweise | 🟠 Eingeschränkt |
| Projekt-Whitespace-Prüfung aller 118 Dateien | ✅ |
| Allgemeiner Git-Whitespace-Check | 🟡 Gemeldet |
| Audit | 🟡 Gemeldet |
| Lokale Gitleaks-Scans | 🟡 Gemeldet |
| K149 bestätigte Wiederherstellungs-ID | ✅ |
| K150 vollständige Löschlistenprüfung | 🟠 Teilweise |
| K151 dauerhafter Abbruchschutz | 🟠 Teilweise |
| K152 persönlicher Benutzerpfad entfernt | ✅ |
| Schutz bei fehlgeschlagenem Guard-Übergang | ❌ |
| Vollständiger Guard-Schutz bei `newChat` | ❌ |
| Schutz sämtlicher bestätigter Automations-IDs | ❌ |
| Vollständige angeforderte Regressionen | ❌ |
| Widerspruchsfreie Fortschrittsdokumentation | ❌ |
| Tatsächliche Read/Grep-Host-Prüfung | ⚪ Offen |
| Vollständiger Desktop-Klicktest | ⚪ Offen |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

## Abschließendes Urteil

Die Korrekturen K149 und K152 sind für die beanstandeten Kernfälle bestätigt. K150 und K151 verbessern die Implementierung, benötigen weitere Absicherung.

Besonders kritisch ist der neu eingeführte Übergang beim Entfernen von `abortGuard`: Ein einzelner fehlgeschlagener Schreibvorgang kann eine bereits gelöschte Routine dauerhaft ohne automatische Wiederherstellung hinterlassen.

**K150 sowie K153–K155 müssen vor einer Bootstrap-Freigabe korrigiert und erneut unabhängig geprüft werden.**

**Empfohlener Ablagepfad:** `docs/reviews/2026-12-24-zweiunddreissigstreview.md`

Ich habe keine Projektdateien verändert, keinen Commit erstellt und nichts gepusht.
