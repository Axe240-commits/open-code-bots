# Zwölftreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** `bot-repo-reviewer-0sxab`
**Prüfgrundlage:** Vollständiger gestagter Bootstrap-Stand gegen `docs/reviews/2026-12-23-elftreview.md`, insbesondere die Checkliste in Zeilen 890–927.

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Korrekturen verbessern die Eigentumsprüfung, die Wiederherstellung von Routinen und die Behandlung unvollständiger Agentenkonfigurationen erheblich. Die lokale Quality-Chain ist vollständig grün.

Es verbleiben jedoch konkrete Fehlerpfade, bei denen fremde Sessions oder Automationen gelöscht, Reparaturjournale vorzeitig entfernt oder Wiederherstellungsinformationen verloren werden können.

| Ergebnis | Anzahl |
|---|---:|
| 🔴 Kritische Findings | 8 |
| 🟠 Warnungen | 7 |
| 🟡 Hinweise | 3 |
| Erfolgreiche Tests | 241/241 |
| Erfolgreiche Testdateien | 15/15 |
| Bootstrap-Freigabe | **Nein** |

Die nachfolgend beschriebenen neuen Fehlerpfade ergeben sich aus der statischen Prüfung der Implementierung und der Host-Verträge. Ich habe dafür keine zusätzlichen Testdateien angelegt.

---

## 2. Geprüfter Stand

### 2.1 Git-Arbeitsstand

Zu Beginn und zum Abschluss des Reviews unabhängig geprüft:

| Merkmal | Ergebnis |
|---|---|
| Repository | `open-code-bots` |
| Branch | `main` |
| Bestehende Commits | 0 |
| Gestagte Dateien | 78 |
| Hinzugefügte Zeilen | 40.227 |
| Ungestagte Änderungen | Keine |
| Unversionierte Dateien | Keine |
| Elftreview-Bericht | Vorhanden und gestagt |

Wesentliche Git-Blobs des geprüften Stands:

| Datei | Blob |
|---|---|
| `src/index.ts` | `92c196a4ee06` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `src/shell-policy.ts` | `4cdbcce0180a` |
| `gui/init.ts` | `0047420bf22f` |
| `tests/harness.ts` | `c3ce1b2961e3` |
| `tests/review8.test.ts` | `ffc98d70d88d` |
| `tests/review9.test.ts` | `9e7f6f09842e` |
| `tests/review10.test.ts` | `201d31a37ed5` |
| `tests/review11.test.ts` | `552a54d8e415` |
| `tests/review12.test.ts` | `0f1d8f279e67` |
| `README.md` | `22efb248d935` |
| `PLAN.md` | `b256d65e68eb` |
| `STATUS.md` | `7513d02687fb` |
| Elftreview | `a052cc91d6f4` |

Mangels Commit-Historie dienen diese Blob-IDs als Referenz für das nächste Review.

### 2.2 Quality-Chain und Sicherheitsprüfungen

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| `npm run check` | ✅ Erfolgreich | Selbst ausgeführt |
| Oxlint | ✅ Erfolgreich | Selbst ausgeführt |
| Server-Typecheck | ✅ Erfolgreich | Selbst ausgeführt |
| GUI-Typecheck | ✅ Erfolgreich | Selbst ausgeführt |
| Vitest | ✅ 241/241 | Selbst ausgeführt |
| `npm run check:whitespace` | ✅ 78 Textdateien | Selbst ausgeführt |
| `git diff --staged --check` | ✅ Laut Hauptagent | Eigener Aufruf abgewiesen |
| Gitleaks-Verzeichnisscan | ✅ Laut Hauptagent | Keine eigene Ausführung |
| Gitleaks-Scan des Index | ✅ Laut Hauptagent | Keine eigene Ausführung |
| Panel nach Reload sichtbar | ✅ Laut Auftraggeber | Keine eigene Desktop-Prüfung |
| Vollständiger Desktop-Klicktest | ⬜ Offen | Laut Auftraggeber |
| Tatsächliche Read/Grep-Host-Semantik | ⬜ Offen | Siehe W101 |

Vitest 5.1.2 meldete 15 erfolgreiche Testdateien und 241 erfolgreiche Tests bei einer Laufzeit von 1,78 Sekunden.

Der Projekt-Whitespace-Check meldete:

> Staged whitespace check passed for 78 text file(s) (0 binary file(s) skipped), including hidden and extensionless files.

### 2.3 Prüfgrenzen

- Der allgemeine Git-Whitespace-Check wurde durch das nichtinteraktive Berechtigungsprofil abgewiesen.
- Das externe Gitleaks-Protokoll war für den Reviewer nicht lesbar. Gitleaks wurde entsprechend dem Auftrag nicht ausgeführt.
- Der direkte Vergleich historischer Git-Blobs wurde abgewiesen. Die vollständige Identität sämtlicher früherer Test-Assertions ist dadurch eingeschränkt überprüfbar.
- Es fand keine eigene Bedienung der laufenden Desktop-Oberfläche statt.
- Die neuen Findings wurden anhand der Aufrufketten, Zustandsübergänge und vorhandenen Tests ermittelt.

---

## 3. Abgleich mit dem Elftreview

### 3.1 Kritische Findings K53–K61

| ID | Bewertung | Ergebnis |
|---|---|---|
| K53 | 🟠 Teilweise behoben | Reguläre Agentenoperationen prüfen das Session-Eigentum. Frühere Chats bleiben ungeprüft zugänglich. |
| K54 | 🔴 Offen | Verbesserte Bindung, aber `inferred`, Lead-Beziehungen und Automationslöschungen lassen weiterhin widersprüchliche Schritte zu. |
| K55 | 🟠 Teilweise behoben | Der konkrete Fall unbekannter primärer Datengrundlage ist korrigiert. Weitere Konflikte werden erst nach dem Umschreiben erkannt. |
| K56 | 🔴 Teilweise behoben | Der beanstandete `removeTeam`-Fall ist korrigiert. Recovery und weitere Session-Pfade prüfen abhängige Bestände noch zu spät. |
| K57 | 🟠 Teilweise behoben | Ersatz-ID ohne Snapshot erhält die Historie. Unvollständige Snapshots und unbestätigte Zuordnungen bleiben problematisch. |
| K58 | ✅ Kernkorrektur bestätigt | Neue Agenten mit Memory oder Skills erhalten frühzeitig `incompleteConfig`. |
| K59 | 🔴 Offen | Reguläre Speicher- und Chatpfade wurden verbessert. Die Startup-Recovery verliert weiterhin unbestätigte Automationsanlagen. |
| K60 | 🔴 Offen | Reguläre Zuordnungsprüfungen verbessert. Destruktive Recovery-Pfade und die Interpretation des Automationsziels bleiben fehlerhaft. |
| K61 | ✅ Kernkorrektur bestätigt | Cursorfolge, Zyklen, Seitenlimit und erneute Eigentumsprüfung wurden umgesetzt. |

### 3.2 Warnungen W88–W94

| ID | Bewertung | Ergebnis |
|---|---|---|
| W88 | 🟠 Teilweise behoben | Erwartete Abwesenheit des gelöschten Agenten berücksichtigt; tatsächlicher Team-Endzustand bleibt ungeprüft. |
| W89 | 🟠 Teilweise behoben | `completed` funktioniert beim isolierten Entfernungsfehler. Kombinierte Abschlussfehler bleiben offen. |
| W90 | 🟠 Teilweise behoben | Arrays und JSON-Objekte werden erhalten. JSON-`null`, fehlende Rechte und weitere Neustarts bleiben problematisch. |
| W91 | ✅ Kernkorrektur bestätigt | Aktive Vormerkungen werden ausgeblendet; `stopTeam` übernimmt die Vormerk-ID. |
| W92 | ⬜ Offen | Host-Matcher weiterhin unbestätigt. |
| W93 | ✅ Kernkorrektur bestätigt | Beide beanstandeten Save-Rücknahmepfade verwenden jetzt den ursprünglichen Agentendatensatz. |
| W94 | 🟠 Teilweise behoben | Die beiden ursprünglich beanstandeten Felder werden verglichen. Das neue Feld `completed` fehlt. |

### 3.3 Hinweise H40–H42

| ID | Bewertung | Ergebnis |
|---|---|---|
| H40 | 🟠 Teilweise behoben | Mehrere Tests wurden verbessert. Einzelne neue Fixtures beweisen den behaupteten Fehlerablauf weiterhin nicht. |
| H41 | 🟠 Teilweise behoben | Frühere Harness-Leaks korrigiert; zwei neue Leaks in Review 12. |
| H42 | 🟠 Teilweise behoben | Historische Review-Angaben verbessert. Aktuelle Schutzgarantien überschätzen weiterhin die Implementierung. |

---

# 4. Kritische Findings

## 🔴 K62 – `inferred: true` umgeht die Bindung eines Löschschritts

**Bezug:** K54
**Datei:** `src/index.ts:1093–1107, 1287–1339, 1390–1399, 1413–1464`

Der Parser übernimmt das Feld `inferred` unmittelbar aus dem gespeicherten Journal:

```ts
...(item.inferred === true ? { inferred: true } : {}),
```

Anschließend werden entsprechende Schritte vollständig aus der Bindungsprüfung ausgeschlossen:

```ts
const bindingSessionSteps = sessionSteps.filter(
  (step) => step.inferred !== true
);
```

Die spätere Ausführung verarbeitet trotzdem sämtliche `intent.sessionSteps`.

### Konkreter Ablauf

1. Ein Agenten-Löschjournal enthält einen zusätzlichen geplanten Session-Schritt mit `inferred: true`.
2. Der Schritt verweist auf einen anderen Chat desselben Agenten, der im ursprünglichen Snapshot nicht enthalten ist.
3. Der Agent fehlt inzwischen im gültigen Datenbestand.
4. Die Snapshot-Bindungsprüfung überspringt den zusätzlichen Schritt.
5. Die Host-Prüfung bestätigt lediglich die Agentenidentität.
6. Die Recovery kann den zusätzlichen Chat löschen.

Auch ein Team-Schritt lässt sich auf diese Weise von der Bindung an den konkreten Team-Snapshot ausnehmen.

Daneben fehlt bei Übergaben in Zeilen 1332–1338 die Bedingung, dass `snapshot.leadID` tatsächlich dem zu löschenden Agenten entspricht. Bei Team-Session-Löschschritten wird außerdem die Bedingung des regulären Löschpfads aus Zeilen 7030–7032 nicht nachgebildet: Ein Teamchat darf dort nur bei Wegfall des letzten Mitglieds gelöscht werden.

**Fix:**

- `inferred` ausschließlich intern aus validierten Legacy-Daten ableiten.
- Synthetische Schritte ausschließlich als bereits bestätigte historische Informationen behandeln.
- Jeden ausführbaren Schritt unabhängig von seiner Herkunft vollständig binden.
- Bei Übergaben ursprünglichen Lead und Nachfolger prüfen.
- Bei indirekten Teamchat-Löschungen das tatsächliche Entfallen des Teams prüfen.

**Regression:** Zusätzlich zu den vorhandenen K54-Tests einen gültigen Snapshot mit einem fremden geplanten `inferred`-Schritt, einen Nicht-Lead als Übergabequelle und einen fortbestehenden Teamchat prüfen. Originaljournal und Host-Ressourcen müssen unverändert bleiben.

---

## 🔴 K63 – Die Lösch-Recovery entfernt Automationen weiterhin ausschließlich anhand ihrer ID

**Bezug:** K54, K60
**Datei:** `src/index.ts:1246–1259, 1348–1356, 1585–1616, 2155–2159, 4516–4527`

Die Parse-Prüfung verlangt inzwischen, dass die zu löschende Automations-ID im alten Automations-Snapshot oder unter den Ersatz-IDs vorkommt.

Diese Prüfung bestätigt noch keine tatsächliche Zuordnung beim Host.

Der entscheidende Recovery-Zweig lautet:

```ts
} else if (live) {
  try {
    await deleteAutomation(step.automationId);
    step.state = "confirmed";
```

Bei bereits entferntem Agenten werden hier weder Zielsession noch Eigentümer, Prompt, Name, Trigger oder Pausenzustand geprüft.

### Konkreter Ablauf

1. `agents.json` ist gültig und enthält den gelöschten Agenten nicht mehr.
2. Ein verbliebenes Journal enthält eine geplante Automationslöschung.
3. Dieselbe ID ist im Automations-Snapshot des Journals eingetragen.
4. Der Host liefert unter dieser ID eine abweichend konfigurierte Automation.
5. Die Recovery findet die ID und löscht die Automation.

Der neue Test `tests/review12.test.ts:484–549` deckt die reguläre Agentenlöschung und ein Routine-Journal ab. Der beschriebene Löschjournal-Zweig bleibt ungeprüft.

**Fix:** Vor einer externen Automationslöschung dieselbe verbindliche Zuordnungsprüfung in allen Pfaden verwenden. Alte und neue Snapshots müssen untereinander konsistent sein. Bei fehlendem Eigentumsnachweis oder widersprüchlicher Konfiguration muss das Journal offen bleiben.

**Regression:** Bereits gelöschter Agent, formal passende Journal-ID, aber jeweils anderer Eigentümer, andere Zielsession, anderer Prompt, Name, Trigger oder Pausenzustand. Keine der fremden Automationen darf entfernt werden.

---

## 🔴 K64 – Die Ersteller-Session einer Automation wird mit der Zielsession verwechselt

**Bezug:** K60
**Dateien:** `src/index.ts:4013–4017, 4056–4081, 4620–4645`; `node_modules/@opencode/schema/dist/automation.js:51–55, 91–102`

Die Zielermittlung verwendet:

```ts
const target = action?.to?.session ?? info.sessionID ?? null;
```

Der installierte Host-Vertrag unterscheidet zwei Eigenschaften:

- `action.to.session`: tatsächliche Zielsession eines Prompts.
- `info.sessionID`: Session, aus der die Automation erstellt wurde.

Zusätzlich erlaubt der Vertrag eine Prompt-Action mit `to.subagent`. Eine solche Automation kann eine Ersteller-Session besitzen, obwohl sie keinen Prompt an diese Session zustellt.

### Auswirkung

Eine andere Automation mit passendem Namen, Prompt und Trigger sowie derselben Ersteller-Session kann als Routine des Agenten akzeptiert werden, obwohl sie tatsächlich einen Subagenten startet.

Weil `automationMatchesRoutine()` dieselbe Hilfsfunktion verwendet, betrifft dies Wiederauffindung, Übernahme, Pausenprüfung und Löschung.

**Fix:** Für die von diesem Plugin erzeugten Prompt-Routinen ausdrücklich eine gültige `action.to.session` verlangen. `to.subagent` und nicht eindeutig interpretierbare Ziele ausschließen. Einen Legacy-Fallback nur bei nachgewiesenem abweichendem Host-Vertrag einsetzen.

**Regression:** Automation mit passender Ersteller-Session und ansonsten identischer Signatur, deren Action jedoch auf einen Subagenten verweist.

---

## 🔴 K65 – Unbekannte abhängige Datenbestände verhindern destruktive Recovery-Schritte nicht zuverlässig

**Bezug:** K56, W88
**Datei:** `src/index.ts:903–913, 2004–2021, 2081–2091, 2142–2159, 2806–2829, 5669–5675, 6681–6684, 7814–7818`

Die neuen Sperren in `remove`, `removeTeam`, `stop` und `stopTeam` sind grundsätzlich sinnvoll.

Die Recovery prüft jedoch zunächst nur:

```ts
const check = await deletionTargetState(intent.kind, intent.id);
```

Bei einem Agentenjournal mit Team-Snapshots bestätigt dies ausschließlich den Zustand von `agents.json`.

### Konkreter Ablauf

1. Ein Agenten-Löschjournal enthält Team-Snapshots und Sicherungen.
2. `agents.json` ist lesbar; der gelöschte Agent fehlt.
3. `teams.json` fehlt.
4. `loadTeams()` behandelt den fehlenden Bestand als leere Teamliste.
5. `teamSnapshotsMembersExist(intent, true)` erlaubt das erwartete Fehlen des gelöschten Agenten.
6. Die Recovery führt externe Schritte aus und kann anschließend `clearDeletionIntent()` aufrufen.
7. Dabei wird der Sicherungsordner rekursiv entfernt.

Es fehlt die Bestätigung, dass die abhängige Teamdatei vorhanden ist und den erwarteten Endzustand enthält.

Bei einer direkten Lösch-Wiederholung wird `reconcileOpenDeletionIntentsFromDisk()` ebenfalls vor den neuen Datenbestandssperren aufgerufen.

Weitere Lücken:

- `newChatInternal()` prüft über `assertPersistWritable()` die Schreibbarkeit, jedoch keine unbekannten abhängigen Löschgrundlagen, bevor die alte Automation entfernt wird (`src/index.ts:6230–6254, 6430–6445`).
- Die Routine-Recovery läuft innerhalb von `loadRecords()` vor `loadTeams()`. Damit steht bei ihrer Eigentumsprüfung die vollständige Teamreferenzliste noch nicht zur Verfügung.
- Die Startup-Delegationsbereinigung erreicht `retryPendingDelegationCleanups()` ohne die entsprechenden globalen Vorprüfungen.

**Fix:** Zuerst sämtliche benötigten Datenbestände einlesen und validieren. Erst danach externe Recovery-Schritte und Bereinigung zulassen. Einen Löschabschluss anhand des tatsächlichen Agenten- und Team-Endzustands bestätigen.

**Regression:** Agent entfernt, Teamdatei fehlt oder enthält den alten Teamzustand, Sicherung und geplante Host-Schritte vorhanden. Nach zwei Neustarts müssen Dateien, Sicherungen und Host-Ressourcen erhalten bleiben.

---

## 🔴 K66 – Konfliktprüfung erfolgt teilweise erst nach Wiederherstellung und Umschreiben des Originaljournals

**Bezug:** K55
**Datei:** `src/index.ts:947–977, 2092–2105, 2151–2154, 2167–2181, 2244–2252`

Der spezielle Fall einer fehlenden primären Datengrundlage wurde korrigiert.

Bei vorhandenem Ziel und gespeicherten Dateieinträgen erfolgt jedoch bereits während `recoverDeletionIntents()`:

```ts
const notes = await restoreStagedDeletion(intent);
await writeDeletionIntent(intent);
```

Die Prüfung der tatsächlichen Mitgliedsbeziehungen und des aktuellen Agenten- beziehungsweise Team-Snapshots erfolgt später.

Damit können beispielsweise folgende Konflikte erst nach Änderung des Journals erkannt werden:

- Ein Snapshot verweist auf ein inzwischen fehlendes weiteres Mitglied.
- Der tatsächliche Agentendatensatz widerspricht dem gespeicherten Snapshot.
- Der aktuelle Teamdatensatz enthält einen abweichenden Lead.
- Eine Sicherung gehört zu einem überholten Transaktionszustand.

Auch in mehreren späteren Konfliktzweigen wird ausdrücklich `writeDeletionIntent(intent)` aufgerufen.

**Auswirkung:** Der ursprüngliche Nachweis des fehlgeschlagenen Vorgangs kann verändert werden. Zusätzlich können veraltete Dateien zurückverschoben werden, bevor die Transaktion als kompatibel bestätigt wurde.

**Fix:** Eine vollständige, zunächst rein lesende Prüfung von Journal, Dateieinträgen, Abhängigkeiten und aktuellen Datensätzen durchführen. Bei Widerspruch das eingelesene Original unverändert lassen. Dateieinträge zusätzlich an die zulässigen Ressourcen der jeweiligen Transaktion binden.

**Regression:** Gültige primäre Datendatei, vorhandene Sicherung, formal gültiger Snapshot mit widersprüchlichem aktuellem Mitglied oder Lead. Bytegenauen Originalerhalt und unveränderte Sicherung über zwei Neustarts prüfen.

---

## 🔴 K67 – Die Startup-Recovery verwirft einen unbestätigten Ausgang der Ersatzautomationsanlage

**Bezug:** K59
**Datei:** `src/index.ts:3378–3387, 3723–3783, 4589–4617, 4777–4779, 4830–4839`

`createRoutineAutomation()` kennzeichnet einen unbekannten Ausgang inzwischen ausdrücklich:

```ts
unknown.automationOutcomeUnknown = true;
throw unknown;
```

Der reguläre Rücknahmepfad berücksichtigt das in `restoreOldRoutineWithJournal()`.

Der Startup-Pfad verwendet dagegen `recreateOldRoutineAutomation()` direkt und behandelt dessen Fehler folgendermaßen:

```ts
} catch (error) {
  if (journalWriteFailed) {
    // ...
    continue;
  }
  void error;
}
```

Danach wird bei fehlendem `restored` eine deaktivierte Routine konstruiert, gespeichert und das Journal abgeschlossen.

### Konkreter Ablauf

1. Eine offene Routine-Transaktion benötigt beim Start eine Ersatzautomation.
2. Der Host erstellt die Automation.
3. Die Create-Antwort geht verloren.
4. Die anschließende Listenabfrage schlägt fehl oder ist mehrdeutig.
5. `createRoutineAutomation()` meldet `automationOutcomeUnknown`.
6. Die Startup-Recovery verwirft diese Information.
7. Sie speichert die Routine als deaktiviert und entfernt das Journal.

Die tatsächlich laufende Automation kann dadurch ihre lokale Zuordnung verlieren.

**Fix:** Den unbestätigten Ausgang in sämtlichen Wiederherstellungspfaden gleich behandeln. Tatsächliche Zielsession und erwartete Signatur im Journal erhalten, keinen deaktivierten Endzustand bestätigen und keine weitere Automation erzeugen.

**Regression:** Reales offenes Routine-Journal, verlorene Ersatz-Create-Antwort und anschließend fehlgeschlagene beziehungsweise mehrdeutige Listenabfrage. Zwei Neustarts mit den tatsächlich entstandenen Host-Ressourcen durchführen.

---

## 🔴 K68 – Verlorene Antworten beim Löschen und bei Lead-Übergaben können das letzte Reparaturjournal entfernen

**Bezug:** K59, W89
**Datei:** `src/index.ts:4516–4527, 5180–5188, 6430–6442, 6921–6943`

Die neue Behandlung unbekannter Host-Ergebnisse konzentriert sich auf die Anlage von Automationen.

Für weitere externe Mutationen werden Fehler weiterhin teilweise als Nachweis behandelt, dass die Operation nicht stattgefunden hat.

### Fall A – Automationslöschung

Beim Speichern einer geänderten Routine und bei `newChat` führen Fehler von `deleteAutomation()` zur Rücknahme der lokalen Änderungen und zum Abschluss des Journals.

Hat der Host die alte Automation bereits entfernt und lediglich die Antwort verloren, bleibt lokal eine aktivierte Routine mit nicht mehr existierender Automations-ID zurück.

### Fall B – Lead-Übergabe

`ctx.session.switchAgent()` kann den neuen Lead bereits gesetzt haben, bevor ein Fehler zurückkommt.

Der aktuelle Schritt wird erst nach erfolgreicher Antwort zu `handedOffSessions` hinzugefügt. Im Fehlerzweig wird er aus dem Journal entfernt und bei leerer Schrittliste das gesamte Journal bereinigt.

Der Teamchat kann dadurch beim neuen Lead verbleiben, während die gespeicherte Teamdefinition weiterhin den alten Lead nennt.

**Fix:** Nach einem unklaren Fehler den tatsächlichen Host-Zustand erneut lesen. Nur bei bestätigtem Ausgang abschließen. Ist auch die Nachprüfung unklar, den geplanten Schritt und das Journal erhalten.

**Regression:** Host-Mock führt `delete` beziehungsweise `switchAgent` tatsächlich aus und wirft erst anschließend einen Fehler. Zusätzlich eine fehlschlagende Nachprüfung und zwei Neustarts testen.

---

## 🔴 K69 – Die Legacy-Migration kann beide Journale ohne Recovery entfernen

**Bezug:** W94
**Datei:** `src/index.ts:2565–2570, 2656–2675, 2760–2766, 3373–3377`

Der Vergleich vorhandener Migrationsziele prüft inzwischen:

```ts
existingJournal.recoveredOldAutomationId === null &&
existingJournal.incompleteConfig !== true
```

Das neu eingeführte Feld `completed` fehlt.

### Konkreter Ablauf

1. Ein Legacy-Journal ist vorhanden.
2. Das bereits bestehende Migrationsziel stimmt in den verglichenen Feldern mit dem erwarteten Ziel überein.
3. Das Migrationsziel enthält zusätzlich `completed: true`.
4. Die Migration akzeptiert das Ziel und entfernt das Legacy-Original.
5. `listRoutineJournals()` erkennt `completed` und entfernt auch das Migrationsziel.
6. Ein Host-Abgleich findet für diesen Vorgang nicht statt.

Damit können beide Wiederherstellungsnachweise verschwinden.

**Fix:** Für ein erwartetes frisch migriertes Journal auch `completed !== true` verlangen. Abweichende Abschlusszustände separat anhand des tatsächlichen Datensatzes und der Host-Ressourcen verifizieren. Bis dahin beide Dateien erhalten.

**Regression:** Identisches Migrationsziel mit ausschließlich abweichendem `completed`, außerdem isolierte Varianten mit `recoveredOldAutomationId` und `incompleteConfig`.

---

# 5. Warnungen

## 🟠 W95 – Umbenennen eines Agenten kann die bestehende Routine dauerhaft blockieren

**Dateien:** `src/index.ts:4056–4069, 4536–4559, 4571, 4628–4644, 4946–4959`; `tests/server.test.ts:439–447`

Bei Routinen ohne expliziten Namen wird der Automationsname aus dem Agentennamen gebildet.

Die Erkennung einer Routineänderung berücksichtigt den geänderten Agentennamen jedoch nicht. Eine reine Umbenennung behält daher die bisherige Automation samt bisherigem Namen.

Spätere Prüfungen erwarten bereits den neuen Namen:

```ts
const expectedName =
  routine.name?.trim() || `Agent-Routine: ${agentName}`;
```

Damit können nach der Umbenennung das Ändern der Routine, ein neuer Chat oder die Agentenlöschung an einem vermeintlich unbekannten Automationszustand scheitern.

Der bestehende Test bestätigt ausdrücklich, dass bei einer pausierten Routine die Umbenennung zulässig ist und die Automations-ID erhalten bleibt. Die anschließende weitere Verwendung wird dort nicht geprüft.

**Fix:** Den tatsächlich bestätigten Automationsnamen unabhängig vom aktuellen Anzeigenamen des Agenten speichern oder die Namensänderung kontrolliert migrieren. Pausierte Routinen gesondert berücksichtigen.

---

## 🟠 W96 – Frühere Chats werden ohne Eigentumsprüfung angeboten

**Bezug:** K53
**Dateien:** `src/index.ts:7444–7464`; `gui/init.ts:842–860`

`listChats()` liest sämtliche IDs aus `previousSessions`, prüft auf Existenz und Archivierung und liefert anschließend Titel und ID zurück.

Eine Prüfung über `isAgentOwnSession()` fehlt.

Bei einem beschädigten oder veralteten Datensatz kann dadurch ein Chat eines anderen Agenten oder Teams unter den früheren Chats erscheinen. Die GUI öffnet die ausgewählte ID unmittelbar.

**Fix:** Auch historische Chat-Referenzen vor der Rückgabe gegen den tatsächlichen Host-Eigentümer und andere Ressourcenreferenzen prüfen.

**Regression:** Fremde Agenten-, Team- und Delegationssession in `previousSessions`. Keine fremde Session darf in der Liste erscheinen.

---

## 🟠 W97 – Berechtigungen, JSON-`null` und individuelle Titel werden noch nicht vollständig erhalten

**Bezug:** W90
**Datei:** `src/index.ts:703–740, 1496–1513, 1545–1563, 5685–5716, 6760–6766, 6849–6869, 7133–7137`

Drei verbleibende Punkte:

1. **JSON-`null`:** Bei vorhandenem Anweisungseintrag wird `previous.value ?? ""` geschrieben. Ein tatsächlicher JSON-Wert `null` wird damit zur leeren Zeichenkette. Der Host erlaubt allgemeine JSON-Werte gemäß `node_modules/@opencode/schema/dist/instruction-entry.js:12–15`.

2. **Fehlende Berechtigungen:** Sind ursprünglich keine Session-Berechtigungen vorhanden, wird `previousPermissions: null` gespeichert. Nach dem Setzen von `TEAM_LEAD_PERMISSIONS` überspringt die Rücknahme bei `null` das Zurücksetzen. Das Host-Schema erlaubt die Abwesenheit dieser Eigenschaft.

3. **Weitere Neustarts:** `restoredHostTitles` ist ein flüchtiges Set. Beim ersten Neustart bleibt der zurückgesetzte Titel erhalten. Nach erfolgreicher Journalbereinigung fehlt beim nächsten Neustart die Markierung und der automatische Titelabgleich kann den individuellen Titel überschreiben.

**Fix:** Vorhandensein und Wert getrennt behandeln, JSON-`null` unverändert schreiben und eine vertraglich bestätigte Rücknahme fehlender Rechte ermöglichen. Individuelle Titel dauerhaft von automatisch verwalteten Titeln unterscheiden.

---

## 🟠 W98 – Teilweise vorhandene Legacy-Snapshots können weiterhin die Chat-Historie verlieren

**Bezug:** K57
**Datei:** `src/index.ts:1082–1091, 1261–1278, 1630–1646, 1767–1775, 1825–1832`

Die neue Rückfalllogik verwendet `record.previousSessions`, wenn überhaupt kein aussagekräftiger Ersatz-Snapshot vorhanden ist.

Besitzt ein Legacy-Snapshot dagegen eine Session-ID oder einen Arbeitsordner, aber keine Eigenschaft `previousSessions`, wird diese beim Parsen zu `[]` normalisiert.

Der Snapshot gilt anschließend als aussagekräftig und kann beim Übernehmen der Ersatzautomation die vorhandene Chat-Historie leeren.

**Fix:** Fehlende Historienangaben von einer ausdrücklich bestätigten leeren Historie unterscheiden. Bei nicht angegebenem Feld die bestätigte Historie des Agentendatensatzes erhalten.

---

## 🟠 W99 – Konfliktsuche bei Ersatzautomationen behandelt unklare Eigentümerschaft als fehlenden Konflikt

**Bezug:** K57, K59
**Datei:** `src/index.ts:1675–1699, 1726–1742, 1778–1802`

Die Prüfung weiterer Automationen behandelt einen fehlgeschlagenen Eigentumsabruf mit:

```ts
} catch {
  return false;
}
```

Damit wird eine nicht überprüfbare weitere Automation bei der Konfliktsuche übersprungen.

Zudem betrachtet die Schleife jede weitere Automation mit passender Agentenzuordnung als Konflikt, ohne ihren Status oder die erwartete Ersatzsignatur differenziert auszuwerten.

Insbesondere kann eine bereits erzeugte, aber noch nicht mit ihrer ID journalisierte Ersatzautomation als Konflikt erkannt werden, bevor die anschließende Signatursuche sie eindeutig wiederfinden kann.

**Fix:** Drei Zustände unterscheiden: bestätigter Konflikt, bestätigt unbeteiligte Automation und unklarer Zustand. Den erwarteten Ersatzkandidaten vor der allgemeinen Konfliktsuche identifizieren.

---

## 🟠 W100 – Gleichzeitiger Fehler beim Abschluss und Entfernen eines Routine-Journals bleibt unsichtbar

**Bezug:** W89
**Datei:** `src/index.ts:2762–2766, 2859–2867, 3412–3416`

`completeRoutineJournal()` setzt `completed` zunächst im Arbeitsspeicher. Fehler beim Schreiben dieses Zustands und beim anschließenden Entfernen werden beide verschluckt.

Scheitern beide Operationen, verbleibt das alte Journal ohne bestätigte Abschlussmarkierung auf der Platte.

Bei zuvor gesetztem `incompleteConfig` kann ein erfolgreich gespeicherter Agent beim nächsten Start wieder dauerhaft als offener Reparaturfall geführt werden.

**Fix:** Den kombinierten Fehler sichtbar machen und eine überprüfbare Abschluss-Recovery anhand von Datensatz, Memory, Skills und Automation ermöglichen.

**Regression:** Erfolgreicher Save mit Routine- und Memoryänderung; anschließend Fehler beim Schreiben von `completed` und beim Entfernen des Journals. Zwei Neustarts prüfen.

---

## 🟠 W101 – Tatsächliche Read/Grep-Schutzwirkung bleibt offen

**Bezug:** W92
**Dateien:** `src/permissions.ts:83–176`, `src/index.ts:6212–6213`, `tests/permissions.test.ts:17–48`, `README.md:79`

Der installierte Permission-Hook behandelt weiterhin ausschließlich `shell`.

Die Read/Grep-Tests verwenden ein eigenes Glob-Modell mit Zeichenklassen und verzeichnisübergreifendem `*`. Die tatsächliche Ressourcenbildung und Musterauswertung des eingesetzten Hosts wurde weiterhin nicht unabhängig bestätigt.

Die Dokumentation enthält inzwischen einen entsprechenden Hinweis. Gleichzeitig formuliert die Tabelle die Schutzwirkung für Secret-Dateien weiterhin als bestehende Garantie.

**Fix:** Die Matrix mit ungefährlichen Testdateien gegen die eingesetzte Host-Version prüfen und bis dahin die Beschreibung auf die nachgewiesenen Eigenschaften begrenzen.

Eine tatsächliche Umgehung des Host-Schutzes wurde in diesem Review nicht praktisch nachgewiesen.

---

# 6. Hinweise

## 🟡 H43 – Zwei neue Tests verlieren Harness-Instanzen

**Bezug:** H41
**Dateien:** `tests/review12.test.ts:7–11, 162–181, 210–229, 512–546`; `tests/harness.ts:61–66, 548–554`

Der globale `afterEach` bereinigt ausschließlich die zuletzt in `harness` gespeicherte Instanz.

Zwei neue Fälle überschreiben diese Referenz ohne vorheriges Cleanup:

- K54-Test: `h` wird durch `h2` ersetzt.
- K60-Test: `h2` wird durch `h3` ersetzt.

Dadurch bleiben temporäre Verzeichnisse zurück. Außerdem kann die Wiederherstellung von `XDG_CONFIG_HOME` auf einen früheren Test-Harness zeigen.

Die ursprünglich beanstandeten Stellen in Review 11 wurden verbessert.

**Fix:** Jeden Harness vor dem nächsten vollständig schließen oder eine gemeinsame Liste aller erzeugten Instanzen führen und in umgekehrter Reihenfolge bereinigen.

---

## 🟡 H44 – Mehrere Regressionstests beweisen den behaupteten Fehlerablauf noch nicht vollständig

**Bezug:** H40

| Datei | Zeilen | Verbleibende Lücke |
|---|---:|---|
| `tests/review12.test.ts` | 130–229 | Team-Automationslöschung und falscher Nachfolger geprüft; `inferred`, falscher ursprünglicher Lead und fortbestehender Teamchat fehlen. |
| `tests/review12.test.ts` | 232–280 | Zweiter Start verwendet erneut die ursprüngliche Fixture; tatsächliche Folgedateien werden nicht übernommen. |
| `tests/review12.test.ts` | 343–372 | Die Ersatzautomation verweist auf `newSession`, die bereitgestellten Sessions enthalten jedoch `conflictingSession` und die alte Session. Der Konflikttest kann bereits aufgrund des fehlenden Ersatzziels bestehen. |
| `tests/review12.test.ts` | 375–440 | Zwei Neustarts und Fremd-Saves sind enthalten; tatsächliche Memory- und Skill-Dateien werden nicht vollständig weitergereicht und verglichen. |
| `tests/review12.test.ts` | 442–482 | Verlorene Create-Antwort mit Listenfehler geprüft; mehrere passende Automationen und Startup-Rücknahme fehlen. Memory setzt `incompleteConfig` bereits unabhängig vom Create-Fehler. |
| `tests/review12.test.ts` | 484–549 | Name und Prompt sind gleichzeitig falsch. Einzelne Zuordnungskriterien und Löschjournal-Recovery fehlen. |
| `tests/review12.test.ts` | 551–628 | Falsche Metadaten einer direkt gelieferten Create-Antwort sowie Cursor-Zyklus geprüft; der kombinierte Fall einer verlorenen Antwort mit anschließend falschem Wiederfund fehlt. |
| `tests/review12.test.ts` | 632–679 | Erfolgreiche Löschung wird nachträglich mit künstlichem Journal nachgebaut. Der fortbestehende Teamchat ist darin als gelöscht markiert. |
| `tests/review12.test.ts` | 681–719 | Erfolgreiche Neuanlage ohne Memory oder Skills. Der zuvor problematische `incompleteConfig`-Abschluss ist damit nicht direkt geprüft. |
| `tests/review12.test.ts` | 721–789 | Künstlicher Snapshot mit JSON-Objekt und Rechte-Array; JSON-`null`, fehlende Rechte, ursprüngliche Abwesenheit und zweiter Neustart fehlen. |
| `tests/review11.test.ts` | 454–488 | Umbenennung mit erfolgreicher Rücknahme; kein kombinierter Ordner-/Modellwechsel bei fehlender oder archivierter Session. |

Positiv hervorzuheben ist `tests/review11.test.ts:309–358`: Der K48-Test übernimmt inzwischen tatsächlich das erzeugte Löschjournal einschließlich seiner ursprünglichen Transaktions-ID.

**Empfehlung:** Für die kritischen Fehlerpfade jeweils einen vollständigen Folgezustand aus dem vorherigen Harness übernehmen. Konfliktursachen einzeln variieren und die tatsächlich ausgeführten Host-Operationen mitprüfen.

---

## 🟡 H45 – Dokumentierte Schutzgarantien und Review-Status benötigen weitere Präzisierung

**Bezug:** H42
**Dateien:** `README.md:79, 126–128`, `PLAN.md:193–201`, `STATUS.md:107–119`

Die historische Zuordnung des Elftreviews und die ausstehende Bestätigung durch das Zwölftreview wurden verbessert.

Folgende Aussagen sind nach Prüfung des aktuellen Codes weiterhin zu umfassend:

- Vollständige Bindung sämtlicher Journalschritte.
- Bytegenauer Originalerhalt bei sämtlichen Konflikten.
- Datenbestandssperren vor allen externen Schritten.
- Vollständige Bestätigung jeder Automationszuordnung.
- Dauerhafter Erhalt beliebiger JSON-Anweisungswerte und individueller Titel.
- Vollständige Beseitigung der Harness-Leaks.
- Abdeckung aller W88–W94-Fälle durch die neuen Regressionstests.

`STATUS.md:119` nennt den vollständigen Desktop-Test als Voraussetzung vor dem Zwölftreview. Dieser Test steht laut Auftraggeber weiterhin aus.

**Fix:** Nach Ablage dieses Berichts die bestätigten Teilkorrekturen, die verbleibenden Findings und die offenen Host-/Desktop-Prüfungen getrennt dokumentieren.

---

# 7. Bestätigte Verbesserungen

Die folgenden Korrekturen sind im geprüften Stand nachvollziehbar umgesetzt.

### 7.1 Eigentumsprüfung regulärer Agentensessions

**Datei:** `src/index.ts:4694–4718, 4890–4897, 5691–5698, 6230–6244, 6570–6583`

Bestehende Sessions werden bei den zentralen Agentenoperationen gegen Agentenidentität, Team- und Delegationsmetadaten sowie konkurrierende Ressourcenreferenzen geprüft.

Der neue Test `tests/review12.test.ts:97–128` bestätigt die Ablehnung einer fremden Session bei Save, Run, Ensure und NewChat.

### 7.2 Konkreter K56-Fehler bei der Teamlöschung

**Dateien:** `src/index.ts:7809–7825`, `tests/review11.test.ts:280–307`

Die Datenbestandssperren stehen jetzt vor der regulären Delegationsbereinigung und Session-Löschung.

Der verbesserte Test verwendet einen tatsächlich vorhandenen Teamchat und prüft dessen Fortbestand.

### 7.3 Frühe Markierung neuer unvollständiger Agenten

**Datei:** `src/index.ts:5099–5134`

Neue Agenten mit Memory, eigenen Skills oder ausgewählten Skills erhalten bereits im ersten Routine-Journal `incompleteConfig`.

Die Recovery hält entsprechende Vorgänge offen. Der neue Test prüft zusätzlich Fremd-Saves und zwei Neustarts.

### 7.4 Delegationssuche und erneute Host-Prüfung

**Datei:** `src/index.ts:571–617, 4431–4449`

Die Suche:

- verfolgt Cursorseiten,
- erkennt wiederholte Cursor,
- behandelt das Erreichen des Seitenlimits ohne vollständigen Abschluss als unklar,
- lehnt mehrere Treffer ab,
- bestätigt anschließend Team, Mitglied und Vormerk-ID über `session.get`.

Damit ist der Kern des ursprünglichen K61-Findings behoben.

### 7.5 Aktive Delegationsvormerkungen

**Datei:** `src/index.ts:5951–5975, 6620–6643, 8055–8067`

Aktive Vormerkungen erscheinen nicht mehr unmittelbar als Reparaturfälle. `stopTeam` übergibt die gespeicherte Vormerk-ID an die Eigentumsprüfung.

### 7.6 Ursprüngliche Routine-Konfiguration

**Datei:** `src/index.ts:4792–4798, 5282–5288, 5440–5446`

Die beiden beanstandeten Rücknahmepfade verwenden nun `existing ?? record`. Dadurch stehen der ursprüngliche Arbeitsordner und das ursprüngliche Modell als Vorlage zur Verfügung.

Die zusätzliche Fehlerkombination aus W93 benötigt noch einen gezielten Regressionstest.

### 7.7 Legacy-Migrationsvergleich

**Datei:** `src/index.ts:2656–2668`

`recoveredOldAutomationId` und `incompleteConfig` werden inzwischen ausdrücklich berücksichtigt. Die neue Lücke betrifft das nachträglich eingeführte Abschlussfeld `completed`.

---

# 8. Testbestand

## 8.1 Erhalt der bisherigen 230 Tests

| Bereich | Tests |
|---|---:|
| Server/RPC/Tools | 72 |
| Review 7 | 24 |
| Review 8 | 19 |
| Review 9 | 19 |
| Review 10 | 19 |
| Review 11 | 17 |
| GUI-Plugin | 20 |
| Sonstige bisherige Tests | 40 |
| **Bisheriger Bestand** | **230** |
| Neue Review-12-Tests | 11 |
| **Gesamt** | **241** |

Die Suche nach üblichen Skip-, Todo-, Only-, erwarteten Fehler- und bedingten Testmarkierungen ergab keine relevanten Treffer.

Mehrere wichtige Testdateien besitzen weiterhin dieselben Git-Blobs wie beim Elftreview, darunter Server-, GUI-, Permission- und Review-7-Tests.

**Bewertung:** Der bisherige Testumfang ist zahlenmäßig erhalten. Die vollständige semantische Identität aller früheren Assertions konnte wegen des eingeschränkten historischen Blob-Zugriffs nicht unabhängig bestätigt werden.

## 8.2 GUI und Desktop

Die 20 automatisierten GUI-Tests sowie der GUI-Typecheck sind erfolgreich.

Das Erscheinen des Panels nach Reload wurde laut Auftraggeber bestätigt.

Weiterhin ausstehend:

- Agenteneditor einschließlich Speichern und Abbrechen
- Bestehende und neue Chats
- Frühere Chats
- Team-Board und Delegation
- Routinen einschließlich Fehler- und Pausenzuständen
- Import, Export und Dateioperationen

---

# 9. Checkliste für das Dreizehntreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K62:** Sämtliche ausführbaren Löschschritte einschließlich `inferred` vollständig binden.
- [ ] **K63:** Automationszuordnung auch bei abgeschlossenen Agentenlöschungen vor jeder Host-Löschung bestätigen.
- [ ] **K64:** Ersteller-Session und tatsächliche Prompt-Zielsession eindeutig unterscheiden.
- [ ] **K65:** Abhängige Datenbestände und Team-Endzustände vor Recovery, Host-Mutationen und Sicherungsbereinigung prüfen.
- [ ] **K66:** Sämtliche Konfliktprüfungen vor Wiederherstellung und Umschreiben der Originaljournale durchführen.
- [ ] **K67:** Unbestätigte Automationsanlagen in der Startup-Recovery dauerhaft nachvollziehbar halten.
- [ ] **K68:** Verlorene Host-Antworten bei Automationslöschung und Lead-Wechsel sicher behandeln.
- [ ] **K69:** `completed` in den Legacy-Migrationsvergleich aufnehmen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W95 – Agentenumbenennung mit bestehender aktiver und pausierter Routine.
- [ ] W96 – Eigentumsprüfung früherer Chats.
- [ ] W97 – JSON-`null`, fehlende Rechte und individuelle Titel über weitere Neustarts.
- [ ] W98 – Unvollständige Legacy-Historien erhalten.
- [ ] W99 – Unklare Automationszuordnung und erwartete Ersatzkandidaten unterscheiden.
- [ ] W100 – Kombinierte Fehler beim Journalabschluss behandeln.
- [ ] W101 – Read/Grep-Matrix gegen den tatsächlichen Host prüfen.

## Priorität 3 – Tests und Dokumentation

- [ ] H43–H45 berücksichtigen.
- [ ] Bestehende 241 Tests erhalten.
- [ ] Tatsächlich entstandene Journale und Host-Zustände für Folgestarts übernehmen.
- [ ] Kombinierte Fehler über mindestens zwei Neustarts prüfen.
- [ ] Agenten- und Teamdaten, Memory, Skills, Sessions und Automationen vergleichen.
- [ ] Alle Harness-Instanzen vollständig bereinigen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` erfolgreich wiederholen.
- [ ] `npm run check:whitespace` erfolgreich wiederholen.
- [ ] `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Zwölftreview unter `docs/reviews/2026-12-23-zwoelftreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 10. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Arbeitsstand | ✅ |
| Lint | ✅ |
| Server- und GUI-Typecheck | ✅ |
| 241 automatisierte Tests | ✅ |
| Zahlenmäßiger Erhalt der bisherigen 230 Tests | ✅ |
| Projekt-Whitespace-Prüfung | ✅ |
| Allgemeine Git-Whitespace-Prüfung | ✅ Laut Hauptagent |
| Lokale Gitleaks-Scans | ✅ Laut Hauptagent |
| Vollständige Session- und Automationszuordnung | ❌ |
| Vollständige Journalintegrität | ❌ |
| Sichere Wiederherstellung bei kombinierten Fehlern | ❌ |
| Tatsächliche Read/Grep-Host-Semantik | ⬜ |
| Vollständiger Desktop-Klicktest | ⬜ |
| Dokumentierte Schutzgarantien | 🟠 |

**Ergebnis: Nachreview erforderlich.**

Die Bootstrap-Ausnahme aus `AGENTS.md:50–52` setzt ein bestandenes unabhängiges Review voraus. Diese Voraussetzung ist für den geprüften Stand noch nicht erfüllt.

**Kein Bootstrap-Commit, kein Push und keine Freigabe.**

Es wurden keine Repository-Dateien geändert, keine Commits erstellt, keine Pushes durchgeführt und keine Gitleaks-Scans durch den Reviewer ausgeführt.
