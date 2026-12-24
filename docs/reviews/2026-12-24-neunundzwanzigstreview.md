# Neunundzwanzigstreview – OpenCode Bots

**Datum:** 24.12.2026
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main`, 0 Commits
**Vergleichsbasis:** `docs/reviews/2026-12-24-achtundzwanzigstreview.md`
**Geprüfter Stand:** 112 gestagte Dateien, 78.106 hinzugefügte Zeilen

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Quality-Chain ist vollständig grün. Alle 399 Tests in 32 Dateien bestehen. Die konkret getesteten Korrekturen K137–K140 sind nachvollziehbar implementiert.

Die neue Reihenfolge der Automationslöschung und die dauerhafte Memory-Rücknahme bringen jedoch zusätzliche Fehlerfälle mit sich. Besonders kritisch ist, dass die Startup-Recovery nach einem bereits erfolgreich persistierten Save das neue Memory wieder überschreiben kann.

| Schweregrad | Anzahl | Findings |
|---|---:|---|
| 🔴 Kritisch | 5 | K141–K145 |
| 🟠 Warnung | 7 | W168–W172 weiterhin vollständig oder teilweise offen, W173–W174 neu |
| 🟡 Hinweis | 6 | H89–H93 weiterhin vollständig oder teilweise offen, H94 neu |
| Offene Host-Prüfung | 1 | W107 |

Die vorhandenen Tests habe ich unabhängig ausgeführt. Die zusätzlichen Fehlerabläufe sind **statisch anhand des aktuellen Codes nachvollzogen**. Ich habe dafür keine neuen Testdateien angelegt.

---

## 2. Prüfgrundlage und Verifikation

### 2.1 Git-Stand

| Prüfung | Ergebnis |
|---|---|
| Git-Repository | ✅ Bestätigt |
| Branch | ✅ `main` |
| Commit-Historie | ✅ Noch keine Commits |
| Gestagte Dateien | ✅ 112 |
| Hinzugefügte Zeilen | ✅ 78.106 |
| Ungestagte Änderungen | ✅ Keine |
| Unversionierte Dateien | ✅ Keine angezeigt |
| Achtundzwanzigstreview gestagt | ✅ |
| `tests/review29.test.ts` gestagt | ✅ |

Der Git-Stand wurde nach den Testläufen erneut kontrolliert.

### 2.2 Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen folgende verkürzte Git-Blob-IDs zur Identifikation:

| Datei | Index-Blob |
|---|---|
| `src/index.ts` | `c439bb6cb9d1` |
| `tests/review29.test.ts` | `1b7e32558add` |
| `tests/review28.test.ts` | `ce1af5b03178` |
| `tests/review27.test.ts` | `e89598482ec5` |
| `tests/review26.test.ts` | `9f52b4a72c6f` |
| `tests/review17.test.ts` | `04cd9b2714ae` |
| `tests/review16.test.ts` | `0d6f10d92f85` |
| `tests/review9.test.ts` | `3cfaaaa015e3` |
| `tests/review7.test.ts` | `89c419d1a9f0` |
| `tests/harness.ts` | `ab51a6750712` |
| `README.md` | `4027b6a7cf8e` |
| `PLAN.md` | `5ae193661846` |
| `STATUS.md` | `cb67333a965d` |
| Achtundzwanzigstreview | `c2bede4c698a` |
| `AGENTS.md` | `fac6e39a7ca0` |

Gegenüber dem vorherigen Review sind zehn Dateien neu oder besitzen abweichende Index-Blobs:

- `src/index.ts`
- `README.md`
- `PLAN.md`
- `STATUS.md`
- `tests/review7.test.ts`
- `tests/review9.test.ts`
- `tests/review16.test.ts`
- `tests/review17.test.ts`
- `tests/review29.test.ts`
- `docs/reviews/2026-12-24-achtundzwanzigstreview.md`

### 2.3 Unabhängig ausgeführte Quality-Chain

Ausgeführt:

```bash
npm run check
```

Ergebnis:

```text
Test Files  32 passed (32)
     Tests  399 passed (399)
  Duration  5.55s
```

Zusätzlich:

```bash
npx vitest run --reporter=default
```

Ergebnis:

```text
Test Files  32 passed (32)
     Tests  399 passed (399)
  Duration  5.58s
```

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Erfolgreich, keine Warnungen ausgegeben |
| TypeScript Server und Tests | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Erster Vitest-Lauf | ✅ 399/399 |
| Zweiter Vitest-Lauf | ✅ 399/399 |
| Testdateien | ✅ 32/32 |
| Neue Review-29-Tests | ✅ 4/4 |
| Deaktivierte/exklusive Testdeklarationen | ✅ Keine gefunden |

### 2.4 Whitespace-Prüfung

Unabhängig ausgeführt:

```bash
npm run check:whitespace
```

Ergebnis:

```text
Staged whitespace check passed for 112 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

**Bestätigt:** Alle 112 gestagten Textdateien bestehen den projektspezifischen Whitespace-Check.

### 2.5 Eingeschränkte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `git diff --staged --check` | Vom Auftraggeber als sauber gemeldet; eigener Aufruf abgewiesen |
| `npm audit --omit=dev --audit-level=high` | Exit 0 gemeldet; eigener Aufruf abgewiesen |
| Lokale Gitleaks-Scans | Laut Auftraggeber ohne Funde |
| Gitleaks-Rohprotokoll | Zugriff auf `/tmp/open-code-bots-review-30.raw.txt` verweigert |
| Historischer Git-Blob-Diff | Durch Berechtigungsprofil abgewiesen |
| GitHub-CI | Vor Bootstrap-Push ausstehend |
| Panel nach Reload | Laut Auftraggeber sichtbar |
| Vollständiger Desktop-Klicktest | Offen |
| Read/Grep-Host-Semantik | Offen |

Gitleaks habe ich entsprechend der bisherigen ausdrücklichen Vorgabe nicht selbst ausgeführt.

Die gemeldeten Audit-, Git-Whitespace- und Gitleaks-Ergebnisse konnte ich nicht unabhängig bestätigen.

---

## 3. Erhalt der bisherigen 395 Tests

### 3.1 Testzahlen

| Stand | Tests | Dateien |
|---|---:|---:|
| Siebenundzwanzigstreview | 391 | 30 |
| Achtundzwanzigstreview | 395 | 31 |
| Neunundzwanzigstreview | **399** | **32** |
| Veränderung | **+4** | **+1** |

Der zweite Vitest-Lauf bestätigt folgende Verteilung:

| Bereich | Tests |
|---|---:|
| Server/RPC/Tools | 72 |
| Review 7 | 24 |
| Review 8–10 | 57 |
| Review 11 | 17 |
| Review 12 | 11 |
| Review 13 | 16 |
| Review 14 | 13 |
| Review 15–16 | 22 |
| Review 17 | 13 |
| Review 18 | 10 |
| Review 19 | 12 |
| Review 20 | 9 |
| Review 21 | 12 |
| Review 22 | 9 |
| Review 23–25 | 24 |
| Review 26 | 6 |
| Review 27 | 4 |
| Review 28 | 4 |
| Review 29 | 4 |
| GUI | 20 |
| Permissions | 17 |
| Sonstige Tests | 23 |
| **Gesamt** | **399** |

### 3.2 Änderungen bestehender Testdateien

| Datei | Vorher | Jetzt |
|---|---|---|
| `review7.test.ts` | `c1e6a7e877e8` | `89c419d1a9f0` |
| `review9.test.ts` | `7d25518d47d2` | `3cfaaaa015e3` |
| `review16.test.ts` | `88fadf73407c` | `0d6f10d92f85` |
| `review17.test.ts` | `411459ebda65` | `04cd9b2714ae` |

Die Anpassung bestehender Tests an die geänderte Löschreihenfolge ist grundsätzlich erforderlich.

Folgende Änderungen sind im aktuellen Stand nachvollziehbar:

- `tests/review7.test.ts:500–525` prüft nach fehlgeschlagener Sessionbereinigung genau eine aktive Automation und deren Zielsession.
- `tests/review9.test.ts:209–245` prüft bei fehlgeschlagenem Session-Journal eine aktive Automation, den Erhalt der Session und einen erfolgreichen erneuten Löschversuch.
- `tests/review16.test.ts:583–603` erwartet bei fehlgeschlagener Automationsvormerkung ausdrücklich keine bereits gelöschten Sessions.
- `tests/review17.test.ts:209–253` kontrolliert beim fehlgeschlagenen Bestätigungs-Write weiterhin das vorhandene Löschjournal, erlaubt beim aktiven Automationsbestand inzwischen jedoch auch null Automationen.

Beim K89-Test fehlt die zuvor dokumentierte Neustarttiefe. Siehe H94.

**Bewertung:** Der zahlenmäßige Erhalt aller 395 bisherigen Tests ist bestätigt. Die vollständige inhaltliche Gleichwertigkeit der geänderten Regressionen ist eingeschränkt.

---

## 4. Ergebnis der Nachprüfung

| Finding | Bewertung | Ergebnis |
|---|---|---|
| K137 | 🟠 Teilweise bestätigt | Automationslöschung erfolgt vor Sessionlöschung. Delete-404 mit weiterhin sichtbarer Automation wird erkannt. Fehler beim Dateistaging und weitere Rollback-Pfade bleiben kritisch. |
| K138 | 🟠 Teilweise bestätigt | Anfangs aktive und später fehlende A wird bei Save und `newChat` direkt erkannt. Post-Create-Prüfung der ursprünglichen ID ist vorhanden. Weitere Lösch- und Wiederherstellungspfade bleiben unvollständig. |
| K139 | 🟢 Konkrete vier Fehlerkombinationen behoben | Statusfelder, ungeeigneter Code und widersprüchliche Ursachen werden im getesteten Umfang abgewiesen. W172 bleibt offen. |
| K140 | 🟠 Teilweise bestätigt | Dauerhafter Memory-Nachweis und verzögerter Journalabschluss vorhanden. Die Startup-Reihenfolge kann erfolgreich gespeichertes Memory überschreiben. |
| W168 | 🔴 Offen | Wiederherstellungs-Endzustand und `incompleteConfig` bleiben inkonsistent. |
| W169 | 🔴 Offen | Technischer Listenfehler und inhaltliche Konflikte können weiterhin erst nach Host-Mutationen erkannt werden. |
| W170 | 🔴 Offen | Technische Fehler können den automatischen Wiederanlauf dauerhaft sperren. |
| W171 | 🟠 Teilweise bestätigt | Zusätzliche Auslösungs- und Eigentumsnachweise fehlen. |
| W172 | 🟠 Teilweise bestätigt | Zyklen werden erkannt; tiefe Fehlerketten und werfende Eigenschaften bleiben problematisch. |
| H89 | 🔴 Offen | Ungeeignete Get-Abwesenheitsfehler unverändert. |
| H90 | 🔴 Offen | Zusätzliche verlangte Regressionen fehlen überwiegend. |
| H91 | 🔴 Offen | Neue doppelte und widersprüchliche Fortschrittseinträge. |
| H92 | 🔴 Offen | Ältere Fehlerinjektionen weiterhin nicht vollständig angepasst. |
| H93 | 🟠 Teilweise bestätigt | Neuer K138-Test prüft die tatsächliche Host-Map. Der beanstandete K135-Test ist unverändert. |
| W107 | ⚪ Offen | Tatsächliche Host-Semantik weiterhin ungeprüft. |

---

## 5. Bestätigte Verbesserungen

### 5.1 K137 – Automationslöschung vor Sessionlöschung

**Datei:** `src/index.ts:11103–11188, 11224–11251`

Nach der Automationslöschung wird jetzt eine vollständige Liste abgerufen:

```ts
await deleteAutomation(automationID);

const afterDelete = await automationListForDeletion();

if (
  !afterDelete ||
  afterDelete.some((item) => automationIDOf(item) === automationID)
) {
  step.state = "failed";
  // ...
}
```

Damit werden eine weiterhin sichtbare Automation und ein technischer Fehler beim Abschlussabruf als ungeklärt behandelt.

Die reguläre Sessionlöschung folgt erst unter Zeile 11250.

Der Test unter `tests/review29.test.ts:109–122` erzeugt eine echte Automation und simuliert eine typisierte Delete-404-Antwort bei weiterhin vorhandener Automation.

Er bestätigt:

- ursprüngliche Session vorhanden;
- ursprüngliche Automation vorhanden;
- Agent vorhanden;
- Löschjournal vorhanden.

**Ergebnis:** Der konkrete Delete-404-Fehler des direkten `remove` ist behoben.

### 5.2 K138 – Ursprüngliche ID während Save und `newChat`

**Datei:** `src/index.ts:7857–7865, 8778, 8888–8903, 8961–8965, 10176, 10403–10421, 10483–10487`

Die anfänglich aktive Automation wird jetzt gespeichert.

Bei späterer direkter `"missing"`-Verifikation wird ein Widerspruch ausgelöst:

```ts
if (verification === "missing" && oldAutomationInitiallyActive) {
  throw Object.assign(
    new Error(/* ... */),
    { contradiction: true },
  );
}
```

Die Post-Create-Prüfung kontrolliert außerdem die übergebenen ursprünglichen Automations-IDs:

```ts
const forbidden = new Set(
  (options.originalAutomationIDs ?? []).filter((id) => !!id),
);
```

Eine wieder sichtbare ursprüngliche ID führt zu `automationOutcomeUnknown`.

Der neue Test unter `tests/review29.test.ts:124–146` bestätigt den frühen Save-Abbruch, den tatsächlichen Erhalt der ursprünglichen Automation, die Session und die aktivierte alte Routinenkonfiguration.

**Ergebnis:** Der konkret getestete Abbruch ist behoben. Die Post-Create-Prüfung ist für regulären Save und `newChat` implementiert.

### 5.3 K139 – Konsistente Fehlerobjekt-Prüfung

**Datei:** `src/index.ts:7741–7781`

Die neue Implementierung berücksichtigt:

- vorhandene Statusfelder;
- ganzzahlige numerische HTTP-Statuswerte;
- Übereinstimmung von `status` und `statusCode`;
- vorhandene, tatsächlich verwertbare Fehlercodes;
- exakte Allowlist;
- rekursive Fehlerursachen;
- bereits besuchte Fehlerobjekte.

Der Test unter `tests/review29.test.ts:148–188` prüft nach tatsächlicher Host-Anlage:

| Fehlerobjekt | Ergebnis |
|---|---|
| `{ status: 400, statusCode: 502 }` | ✅ Unbestätigt |
| `{ status: 400, code: 500 }` | ✅ Unbestätigt |
| `{ status: 400, cause: { code: "INVALID_RESPONSE" } }` | ✅ Unbestätigt |
| `{ code: "BAD_REQUEST", cause: { status: 502 } }` | ✅ Unbestätigt |

Die neu erstellte Zielsession und das Journal bleiben jeweils erhalten.

**Ergebnis:** Die vier konkret beanstandeten Kombinationen sind korrigiert.

### 5.4 K140 – Dauerhafter Memory-Rücknahmenachweis

**Datei:** `src/index.ts:4679–4682, 4890–4904, 4950–4952, 9154–9160, 9368–9386, 9455–9469`

Vor dem eigentlichen Memory-Write wird jetzt eine Rücknahmeinformation gespeichert:

```ts
tx.memoryRollbackPending = true;
tx.memoryBefore = current;
tx.memoryAfter = intended;

await writeRoutineJournal(tx);
```

Die inneren Routine-Rollbacks verwenden `settleTx()`:

```ts
if (tx?.memoryRollbackPending) {
  pendingRoutineClear = true;
  return;
}
```

Bei einer nachfolgenden erfolgreichen Memory-Rücknahme können die Felder entfernt und das Journal abgeschlossen werden.

Bei einem gemeldeten Rücknahmefehler wird ein offener Reparaturfall vorgesehen.

Der neue Test unter `tests/review29.test.ts:190–234` bestätigt anhand eines manuell konstruierten Journals die Wiederherstellung von `Neu` auf `Alt` und den Erhalt dieses Zustands nach einem weiteren Start.

**Ergebnis:** Der dauerhafte Nachweis ist vorhanden. Die Unterscheidung zwischen erfolgreicher Speicherung und notwendiger Rücknahme ist weiterhin fehlerhaft.

---

# 6. Kritische Findings

## 🔴 K141 – Die Startup-Recovery kann erfolgreich gespeichertes Memory überschreiben

**Bezug:** K140, W168, W100
**Datei:** `src/index.ts:5942–5962, 5966–5982, 6042–6059, 9368–9386, 9419–9424, 9475–9487`

### Problem

`memoryRollbackPending` wird vor jeder kombinierten Memory-Änderung gesetzt.

Auch nach einem erfolgreich abgeschlossenen `persist()` unter Zeile 9421 befindet sich das Flag zunächst weiterhin im gespeicherten Journal.

Erst unter Zeilen 9478–9482 wird die Rücknahmeinformation entfernt und das Journal erneut geschrieben.

Die Startup-Recovery behandelt ein vorhandenes Flag jedoch unmittelbar als erforderliche Rücknahme:

```ts
if (journal.memoryRollbackPending) {
  const currentMemory = await readMemory(journal.agentId, true);

  if (currentMemory === journal.memoryAfter) {
    await writeMemoryRaw(journal.agentId, journal.memoryBefore);
  }
  // ...
}
```

Die Prüfung des tatsächlich persistierten vollständigen Endzustands beginnt erst danach unter Zeile 5961.

### Konkreter Fehlerablauf

1. Agent besitzt Routine A und Memory `Alt`.
2. Der Nutzer speichert die neue Routine B und Memory `Neu`.
3. B wird erfolgreich erzeugt und verifiziert.
4. Das Journal enthält `memoryRollbackPending: true`.
5. Die Memory-Datei wird erfolgreich auf `Neu` geändert.
6. Die Skill-Dateien werden erfolgreich übernommen.
7. `agents.json` wird erfolgreich mit B gespeichert.
8. Der Prozess endet vor der Aktualisierung des Journals unter Zeile 9482.

Beim Neustart entsprechen sämtliche tatsächlich gespeicherten Ressourcen dem gewünschten neuen Endzustand.

Die Recovery überschreibt dennoch `Neu` mit `Alt`, weil der aktuelle Inhalt `memoryAfter` entspricht.

Die anschließend ausgeführte Endzustandsprüfung findet dann eine Abweichung:

```ts
hashText(await readMemory(target.id, true))
  === journal.finalState.memoryHash
```

Der erwartete Hash gehört zu `Neu`, der tatsächliche Inhalt lautet inzwischen `Alt`.

### Ergebnis

| Ressource | Nach dem Neustart |
|---|---|
| Agentenkonfiguration | Neuer Stand |
| Automation | B aktiv |
| Skills | Neuer Stand |
| Memory | **Alter Stand** |
| Routine-Journal | Kann dauerhaft offen bleiben |

Damit erzeugt die Recovery selbst einen inkonsistenten Zustand und überschreibt die bereits erfolgreich gespeicherte Memory-Änderung.

### Fix

Die Prüfung des vollständigen persistierten Endzustands muss vor jeder automatischen Memory-Rücknahme erfolgen.

Empfohlene Reihenfolge:

1. Agentendatensatz, Session, Skills, Automation und Memory-Hash des beabsichtigten Endzustands prüfen.
2. Bei vollständig bestätigter Speicherung das Journal ohne Memory-Rücknahme abschließen.
3. Bei bestätigtem Rollback die vorgemerkte Memory-Rücknahme durchführen.
4. Bei uneindeutigem Zustand das Journal und den aktuellen Memory-Inhalt erhalten.

Zusätzlich sollte eine ausdrückliche Transaktionsphase zwischen vorbereiteter Änderung und tatsächlich eingeleiteter Rücknahme unterscheiden.

### Regressionstest

Einen echten kombinierten Save durchführen und den tatsächlichen Dateizustand unmittelbar nach dem erfolgreichen `agents.json`-Write, vor dem Entfernen von `memoryRollbackPending`, erfassen.

Diesen Stand über zwei Neustarts laden.

Erwartung:

- Memory bleibt `Neu`;
- B bleibt aktiv;
- gespeicherte und tatsächliche Automations-ID stimmen überein;
- kein verbleibendes Routine-Journal;
- keine weitere Anlage.

---

## 🔴 K142 – Ein Dateistaging-Fehler nach erfolgreicher Automationslöschung kann die Routine samt Reparaturnachweis verlieren

**Bezug:** K137
**Datei:** `src/index.ts:1951–1979, 11161–11180, 11190–11221, 11461–11487`

### Problem

Die tatsächliche Automationslöschung erfolgt jetzt vor dem Verschieben der zu löschenden Memory-, Skill- und Teamdateien.

Bei erfolgreicher Automationslöschung wird gesetzt:

```ts
automationDeleted = true;
step.state = "confirmed";
```

Scheitert anschließend `stageDeletionPath()`, verarbeitet der eigene Catch-Block unter Zeile 11206 den Fehler.

Dieser Block berücksichtigt bei der Entscheidung über den Erhalt des Journals:

```ts
const requiresRepair =
  restoreNotes.length > 0 ||
  rollbackNotes.length > 0 ||
  intent.handoffSteps.length > 0 ||
  intent.sessionUpdates.length > 0 ||
  intent.sessionSteps.length > 0 ||
  intent.deletedSessions.length > 0;
```

Die bereits gelöschte Automation und die dokumentierten Automationslöschschritte fehlen in dieser Bedingung.

### Konkreter Fehlerablauf

1. Agent besitzt eine aktive Automation A, eine Session S und Memory.
2. A wird erfolgreich gelöscht.
3. Die anschließende Liste bestätigt die Abwesenheit.
4. Das Verschieben der Memory-Datei nach `deletion-trash` schlägt fehl.
5. Die ursprüngliche Datei ist weiterhin vorhanden.
6. Die Dateirücknahme verursacht keine weiteren Fehler.
7. Es gibt keine betroffenen Teams und noch keine Sessionlöschschritte.
8. `requiresRepair` ergibt `false`.
9. Unter Zeile 11217 wird das Löschjournal entfernt.
10. Der RPC endet mit einer Fehlermeldung.

Die spätere Wiederherstellung unter Zeile 11465 wird wegen des unmittelbaren `throw` nie erreicht.

### Ergebnis

- Agent weiterhin vorhanden;
- ursprüngliche Session weiterhin vorhanden;
- ursprüngliches Memory weiterhin vorhanden;
- gespeicherte Routine weiterhin aktiviert;
- gespeicherte Automations-ID verweist auf die gelöschte A;
- keine aktive Automation;
- kein Löschjournal für die notwendige Wiederherstellung.

### Bestehende Testabdeckung

`tests/server.test.ts:2524–2552` enthält bereits einen passenden Fehler beim Verschieben der Memory-Datei.

Der dort verwendete Agent besitzt keine Routine. Dadurch kann der Fehler nicht sichtbar werden.

### Fix

Den Fehler beim Dateistaging in dieselbe gemeinsame Rücknahmebehandlung wie nachfolgende Session- und Teamfehler überführen.

Mindestens erforderlich:

- bereits bestätigte Automationslöschung in `requiresRepair` berücksichtigen;
- die gelöschte Automation sicher wiederherstellen;
- die tatsächliche Ersatz-ID persistieren;
- das Journal bis zur bestätigten vollständigen Rücknahme erhalten.

### Regressionstest

Den vorhandenen Memory-Staging-Test mit aktiver Routine wiederholen.

Zusätzliche Varianten:

- fehlgeschlagene Skill-Verschiebung;
- fehlgeschlagene Teamverzeichnis-Verschiebung;
- fehlgeschlagener Journal-Write nach erfolgreicher Dateiverschiebung;
- gleichzeitig fehlgeschlagene Wiederherstellung der Automation.

---

## 🔴 K143 – Der neue Cleanup-Rollback kann eine wieder sichtbare ursprüngliche Automation durch eine zweite aktive Automation ergänzen

**Bezug:** K137, K138, K130
**Datei:** `src/index.ts:7677–7695, 8345–8353, 8401–8427, 11465–11487, 11568–11595`

### Problem

Die neue Wiederherstellung nach einem späteren Cleanup-Fehler ruft auf:

```ts
const restored = await recreateOldRoutineAutomation(
  oldRoutine,
  oldSnapshot,
  record,
  async (snapshot, preparation) => {
    // Journal schreiben
  },
);
```

Der fünfte Parameter `priorAttempt` fehlt.

Genau dieser Parameter enthält die ursprünglichen Automations-IDs, anhand derer `recreateOldRoutineAutomation()` unter Zeilen 8401–8411 ein Wiedererscheinen verhindert.

Der bereits vorhandene Wiederherstellungspfad nach einem Persistierungsfehler übergibt unter Zeilen 11579–11594 diese Informationen dagegen ausdrücklich.

### Konkreter Fehlerablauf

1. Die ursprüngliche Automation A wird als aktiv bestätigt.
2. Eine Löschanfrage erhält eine unzuverlässige Antwort.
3. Die unmittelbar anschließende Liste ist vorübergehend leer.
4. Der Code setzt `automationDeleted = true`.
5. Die Entfernung der Session schlägt fehl.
6. Der neue Cleanup-Rollback beginnt.
7. Die frische Wiederherstellungs-Baseline enthält A erneut.
8. Mangels `priorAttempt.originalAutomationIDs` wird A nicht als Widerspruch erkannt.
9. A gelangt in die Baseline.
10. Die Ersatzautomation B wird erzeugt.
11. Die Markerklassifikation schließt A als Baseline-Ressource aus.

A und B können anschließend gleichzeitig aktiv sein.

### Zusätzliche Lücke nach der Ersatzanlage

Auch innerhalb der gemeinsamen Wiederherstellungsfunktion werden die ursprünglichen IDs beim abschließenden Create-Aufruf nicht weitergereicht:

```ts
const automationId = await createRoutineAutomation(temp, sessionID, {
  baselineIDs,
  createMarker,
});
```

Damit fehlt die neue K138-Post-Create-Kontrolle in den Wiederherstellungspfaden selbst.

Bei erst nach dem Create wieder sichtbarer A mit abweichender Zielsession oder Signatur kann ebenfalls ein Konflikt übergangen werden.

### Fix

- Den neuen Cleanup-Rollback mit vollständig gebundenem `PriorAutomationAttempt` aufrufen.
- Ursprüngliche IDs aus `automationDeletes`, `oldRoutine` und `oldAutomationSnapshot` berücksichtigen.
- Diese IDs bis zum inneren `createRoutineAutomation()` weiterreichen.
- Die beiden unterschiedlichen Rollback-Implementierungen der direkten Agentenlöschung zusammenführen.
- Bei widersprüchlicher Sichtbarkeit den Reparaturfall erhalten und jede weitere Anlage unterlassen.

### Regressionstests

- A erscheint erst wieder in der Wiederherstellungs-Baseline.
- A erscheint erst nach der Ersatzanlage.
- A besitzt inzwischen eine andere Zielsession.
- A besitzt eine abweichende Signatur.
- Erfolgreiche Wiederherstellung bei tatsächlich gelöschter A erzeugt genau eine B.

---

## 🔴 K144 – Bei fehlgeschlagener Persistierung der Ersatzautomation kann der neue Cleanup-Rollback das letzte Löschjournal entfernen

**Bezug:** K137, K17
**Datei:** `src/index.ts:11227–11235, 11488–11532, 11631–11649`

### Problem

Nach erfolgreicher Ersatzanlage wird die Agentenkonfiguration zunächst im Arbeitsspeicher geändert.

Anschließend wird die ursprüngliche Löschhistorie bereits geleert:

```ts
intent.automationDeletes = [];
```

Danach werden die Ersatzinformationen gesetzt:

```ts
intent.replacementAutomationId = restored.automationId;
intent.replacementSnapshot = restored.snapshot;

await persist();
automationDeleted = false;
```

Scheitert `persist()`, wird der Fehler lediglich zu `cleanupErrors` hinzugefügt.

Die anschließende Entscheidung über den Erhalt des Journals berücksichtigt weder `intent.replacement` noch `intent.replacementAutomationId` noch den weiterhin gesetzten Wert `automationDeleted`.

```ts
const hasExternalRepair =
  restoreNotes.length > 0 ||
  sessionNotes.length > 0 ||
  rollbackNotes.length > 0 ||
  intent.deletedSessions.length > 0 ||
  intent.sessionSteps.length > 0 ||
  intent.handoffSteps.length > 0 ||
  intent.sessionUpdates.length > 0 ||
  intent.automationDeletes.some(/* ... */);
```

### Konkreter Fehlerablauf

1. Agent besitzt A und S.
2. A wird erfolgreich entfernt.
3. Die unmittelbar vor dem Sessionlöschschritt ausgeführte Get-Abfrage schlägt einmal technisch fehl.
4. Unter Zeilen 11231–11235 wird ein Cleanup-Fehler eingetragen.
5. Ein Sessionlöschschritt wurde zu diesem Zeitpunkt noch nicht angelegt.
6. Die Dateirücknahme gelingt.
7. Die nächste Sessionabfrage gelingt wieder.
8. Die Ersatzautomation B wird erfolgreich erzeugt.
9. `intent.automationDeletes` wird geleert.
10. Der Write von `agents.json` mit B schlägt fehl.
11. Alle Bedingungen innerhalb von `hasExternalRepair` können `false` ergeben.
12. Unter Zeile 11528 wird das Löschjournal entfernt.

### Ergebnis

| Ressource | Zustand |
|---|---|
| Host-Automation | B aktiv |
| `agents.json` | Verweist weiterhin auf A |
| Laufzeitdatensatz | Verweist auf B |
| Löschjournal | Entfernt |
| Neustart | Zuordnung von B nicht zuverlässig wiederherstellbar |

Der Persistierungs-Rollback unter Zeilen 11631–11649 berücksichtigt die Ersatzinformationen bereits. Die neue Cleanup-Variante ist hier unvollständig.

### Fix

- Bestätigte ursprüngliche Löschschritte bis zur erfolgreichen Persistierung erhalten.
- Tatsächlich erzeugte Ersatz-ID vor `persist()` dauerhaft in das Löschjournal schreiben.
- `automationDeleted`, `replacementAutomationId`, `replacement` und fehlgeschlagene Persistierung in die Entscheidung über den Journalerhalt aufnehmen.
- Bei Persistierungsfehler das Journal zwingend offen halten.

### Regressionstest

Nach einer erfolgreich gelöschten A eine einmalige technische Session-Get-Störung injizieren, anschließend die Wiederherstellungsanlage erlauben und den Write von `agents.json` scheitern lassen.

Über zwei Neustarts prüfen:

- B wird nicht erneut erzeugt;
- B bleibt über das Journal eindeutig zugeordnet;
- keine weitere Automation;
- bei wieder funktionierender Persistierung wird die korrekte ID übernommen.

---

## 🔴 K145 – Deaktivierung und kompensierende Löschungen übernehmen weiterhin unbestätigte Delete-Ergebnisse

**Bezug:** K137, K138
**Datei:** `src/index.ts:7607–7618, 8896, 8934–8955, 9145–9150, 9170–9181, 10523–10552, 10565–10590`

### Problem

Die neue Abwesenheitsprüfung wurde im direkten `remove`-RPC implementiert.

Die allgemeine Hilfsfunktion `deleteAutomation()` behandelt eine typisierte Automationsabwesenheit weiterhin als erfolgreichen Abschluss.

Andere destruktive Aufrufstellen überprüfen danach die tatsächliche Abwesenheit nicht durchgehend.

### A. Deaktivierung einer Routine

1. A wird anfangs als aktiv bestätigt.
2. Die unmittelbare Löschprüfung bestätigt A ebenfalls.
3. Der Host wirft beim Delete `Automation not found` mit HTTP 404.
4. A bleibt tatsächlich vorhanden.
5. `deleteAutomation()` gibt regulär zurück.
6. Die zu speichernde Routine ist deaktiviert oder entfernt.
7. Deshalb wird unter Zeile 8939 keine neue Baseline erfasst.
8. Die gespeicherte Automations-ID wird auf `null` gesetzt.
9. Der deaktivierte Zustand kann erfolgreich persistiert und das Journal abgeschlossen werden.

Die Automation A kann ihre geplanten Aufgaben weiterhin ausführen, obwohl der Nutzer die Routine deaktiviert hat.

Die neue K138-Prüfung auf `"missing"` greift hier nicht: Die Verifikation vor dem Löschaufruf war `"valid"`.

### B. Kompensierende Löschung bei `newChat`

Beim Journal- oder Persistierungsfehler nach erfolgreicher Neuanlage wird verwendet:

```ts
await deleteAutomation(createdAutomationID);
createdAutomationID = null;
```

Bei einer widersprüchlichen Delete-404 gilt die Bereinigung als abgeschlossen.

Unter Zeilen 10551 beziehungsweise 10588 kann anschließend die neue Zielsession entfernt werden, obwohl die neue Automation tatsächlich weiterhin aktiv ist.

Der entsprechende Save-Rollback unter Zeilen 9170–9181 besitzt denselben unvollständigen Löschvertrag.

### C. Fehler vor einem tatsächlich ausgeführten Löschaufruf

Unter `src/index.ts:8882–8897` führt eine `"invalid"`-Verifikation zu einer Ausnahme. Der allgemeine Catch-Block führt anschließend unter Zeile 8905 einen erneuten Lookup durch.

Liefert dieser `"missing"`, kann der Vorgang fortgesetzt werden, obwohl kein eigener Löschaufruf stattgefunden hat.

Die neue Widerspruchsbehandlung greift ausschließlich bei dem unmittelbar ausgewerteten `"missing"`-Ergebnis. Der entsprechende `newChat`-Pfad besitzt unter Zeilen 10394–10454 dieselbe Struktur.

### Fix

Eine gemeinsame Löschfunktion verwenden, die nachvollziehbar unterscheidet:

- Löschung tatsächlich angefordert;
- Abwesenheit nach Löschanfrage bestätigt;
- vor der Anfrage fehlende Ressource;
- widersprüchlicher oder technisch ungeklärter Zustand.

Die Bestätigung muss auch für Deaktivierung, vollständige Routinenentfernung und kompensierende Löschungen vorliegen.

Eine zugehörige Session darf erst nach der bestätigten Entfernung der möglicherweise aktiven Automation bereinigt werden.

### Regressionstests

- Deaktivierung mit Delete-404 bei weiterhin gelisteter A.
- Routinenentfernung mit bestätigter Delete-Antwort bei weiterhin vorhandener A.
- `newChat` mit fehlgeschlagener Persistierung und widersprüchlicher Bereinigung von B.
- Save-Rollback mit derselben Kombination.
- Ungültige Verifikation und anschließend vorübergehend leere Listen ohne eigenen Delete-Aufruf.

---

# 7. Warnungen

## 🟠 W168 – Wiederherstellungen mit geänderter übriger Konfiguration bleiben blockierbar

**Status:** Weiterhin offen
**Datei:** `src/index.ts:6055–6059, 8472–8485, 8523–8532, 8793–8827, 9270–9276, 9455–9469`

Bei einer kombinierten Routine- und Memory-Änderung wird weiterhin zu Beginn gesetzt:

```ts
...(nonRoutineConfigChanged ? { incompleteConfig: true } : {})
```

Bei der erfolgreichen Wiederherstellung der alten Routine wird unter Zeile 8477 entfernt:

```ts
delete tx.finalState;
```

Ein vollständiger überprüfbarer Wiederherstellungs-Endzustand wird anschließend nicht neu aufgebaut.

### Relevanz für K140

Bei einem tatsächlichen kombinierten Save mit geändertem Memory, fehlgeschlagener abschließender Persistierung und erfolgreicher Routinenwiederherstellung kann das Journal enthalten:

- `memoryRollbackPending: true`;
- `memoryBefore` und `memoryAfter`;
- `incompleteConfig: true`;
- bestätigte Ersatzautomation;
- keinen `finalState`.

Die Startup-Recovery kann das Memory erfolgreich zurückschreiben. Danach beendet sie die weitere Verarbeitung unter Zeile 6055 aufgrund von `incompleteConfig`.

Der Agent bleibt für weitere Änderungen gesperrt.

Der neue K140-Test konstruiert sein Journal ohne `incompleteConfig` und ohne den tatsächlich geschriebenen Wiederherstellungs-Endzustand.

**Fix:** Einen prüfbaren Endzustand der vollständigen Wiederherstellung persistieren. Die erfolgreiche Memory-Rücknahme, die übrige Konfiguration und die tatsächliche Automationszuordnung müssen gemeinsam bestätigt werden können.

---

## 🟠 W169 – Die Ausführungsliste wird weiterhin nur teilweise vor Host-Mutationen geprüft

**Status:** Weiterhin offen
**Datei:** `src/index.ts:2693–2699, 2838–2854, 3183–3189, 3277–3290, 3324–3336, 3359–3395`

Der technische Listenfehler ergibt weiterhin `null`.

Die Beobachtungsfunktion beendet sich dann unmittelbar:

```ts
if (!observation || !data) return;
```

Die vorgezogene Prüfung kann deshalb ohne erkannten Widerspruch beendet werden.

Danach sind weiterhin folgende Host-Operationen möglich:

- `switchAgent()`;
- Wiederherstellung von Session-Rechten;
- Titeländerungen;
- Wiederherstellung von Team-Instruktionen.

Auch eine unverändert sichtbare Automations-ID mit inzwischen abweichender Konfiguration wird durch die reine ID-Beobachtung nicht erkannt.

Die inhaltliche Prüfung erfolgt weiterhin erst unter anderem unter Zeile 3390.

**Fix:** Die vorgeladene Ausführungsliste vollständig vor der ersten Host-Mutation validieren. Technischer Fehler, Markerabweichung, Eigentumskonflikt, Status- oder Signaturänderung müssen den Durchlauf unmittelbar stoppen.

---

## 🟠 W170 – Automatischer Wiederanlauf nach einem technischen Baseline-Fehler weiterhin gesperrt

**Status:** Weiterhin offen
**Datei:** `src/index.ts:6055–6059, 6532, 8366–8375, 8510–8519`

Ein technischer Fehler beim Wiederherstellungsabruf erzeugt weiterhin:

```ts
unknown.automationOutcomeUnknown = true;
```

Die reguläre Wiederherstellung setzt anschließend:

```ts
tx.incompleteConfig = true;
```

Beim nächsten Start folgt:

```ts
if (journal.incompleteConfig) {
  unresolvedJournals.push(journal);
  continue;
}
```

Die reguläre Wiederaufnahme kann dadurch dauerhaft ausbleiben.

### Bestehende Tests

`tests/review26.test.ts:323–330` erwartet weiterhin das gesetzte `incompleteConfig` und erlaubt beim Neustart:

```ts
expect(h.createdAutomations.length)
  .toBeLessThanOrEqual(1);
```

Der unveränderte K131-Test unter `tests/review27.test.ts:295–312` kontrolliert nach der tatsächlichen Entfernung der ursprünglichen Automation ausschließlich Aktivierungskennzeichen und Prompt.

Null tatsächlich ausführbare Automationen erfüllen diese Testbedingungen.

**Fix:** Technisch wiederholbare Fehler und unvollständige Agentenkonfiguration getrennt modellieren. Nach später konsistenter Host-Auskunft muss die Recovery die alte Automation eindeutig bestätigen oder genau einmal wiederherstellen können.

---

## 🟠 W171 – Die vollständige Trennung der K113- und W137-Fehlerpfade fehlt weiterhin

**Status:** Teilweise bestätigt
**Dateien:** `tests/review23.test.ts:262–329`, `tests/review20.test.ts:611–648`, `src/index.ts:8366–8423`

Die betreffenden Testdateien besitzen unveränderte Blob-IDs.

Weiterhin fehlen insbesondere:

- tatsächlicher Auslösungsnachweis des fehlgeschlagenen `session-repairs.json`-Writes bei K113;
- konkrete Eigentümer- und Transaktions-IDs nach beiden Neustarts;
- Nachweis der ausgebliebenen zusätzlichen Automationsanlage;
- ausdrücklicher Nachweis, dass bei Baseline-Fehler vor `ensureSession()` keine Wiederherstellungssession erzeugt wird.

Der W137-Kommentar beschreibt weiterhin eine kompensierte zwischenzeitliche Wiederherstellungssession. Die aktuelle Reihenfolge verhindert deren Anlage bereits bei einem fehlgeschlagenen Baseline-Abruf.

**Fix:** Host-Aufrufzähler ergänzen, tatsächliche IDs vergleichen und die Kommentare an die aktuelle Ausführungsreihenfolge anpassen.

---

## 🟠 W172 – Tiefe Fehlerketten und werfende Fehlerattribute bleiben ungeschützt

**Status:** Teilweise bestätigt
**Datei:** `src/index.ts:139–143, 7741–7781, 7893–7916, 8991–9000`

Die Zyklenerkennung über `seen` ist weiterhin vorhanden und korrekt auf wiederholte Objektreferenzen ausgerichtet.

Es fehlen jedoch eine maximale Verschachtelungstiefe und eine geschützte Auswertung der Fehlerattribute.

Beispielsweise:

```ts
const error = Object.defineProperty(
  new Error("Unbekannter Hostfehler"),
  "status",
  {
    get() {
      throw new Error("Status nicht lesbar");
    },
  },
);
```

`hasOwnProperty()` erkennt die Eigenschaft. Der anschließende Zugriff unter Zeile 7762 wirft jedoch selbst eine Ausnahme.

Diese neue Ausnahme besitzt kein `automationOutcomeUnknown`.

Auch eine ausreichend tiefe azyklische `cause`-Kette kann weiterhin einen `RangeError` erzeugen.

Zusätzlich kann `errorMessage()` unter Zeile 142 bei einem nicht in einen String umwandelbaren Fehlerobjekt selbst scheitern.

### Folge

Nach einer bereits tatsächlich erzeugten Automation kann der gewöhnliche Rollback erreicht und deren Zielsession entfernt werden.

**Fix:**

- iterative Traversierung mit begrenzter Tiefe;
- Erkennung besuchter Objekte;
- abgesicherter Zugriff auf Fehlerattribute;
- fehlertolerante Fehlerdarstellung;
- jede Ausnahme während der Klassifikation als ungeklärten Create-Ausgang behandeln.

**Regression:** Direkter Zyklus, gegenseitiger Zyklus, tiefe Fehlerkette, werfende Getter sowie nicht konvertierbare Fehlerobjekte nach tatsächlicher Host-Anlage.

---

## 🟠 W173 – Fehlgeschlagene Automationslöschschritte können einen ansonsten vollständig erhaltenen Agenten dauerhaft sperren

**Bezug:** K137, K32
**Datei:** `src/index.ts:2275–2282, 2917–2925, 4273–4286, 4371–4380, 5288–5298, 10763–10764, 11163–11171, 11518–11530`

Bei einem fehlgeschlagenen Automationslöschschritt wird nun regelmäßig ein Journal mit `state: "failed"` erhalten.

Das ist für den Schutz der betroffenen Ressourcen zunächst sinnvoll.

Die Vorprüfung für ein weiterhin vorhandenes Ziel beendet sich allerdings unmittelbar:

```ts
if (
  intent.automationDeletes.some((step) => step.state === "failed")
) return false;
```

Dieser Abbruch erfolgt vor dem erneuten Abruf der Automationsliste.

### Fehlerablauf

1. Die Automationslöschung schlägt vor der Sessionlöschung fehl.
2. Agent, Automation, Session und Memory bleiben vollständig erhalten.
3. Das Journal enthält einen fehlgeschlagenen Automationsschritt.
4. Der Host ist beim nächsten Start wieder erreichbar.
5. Die Vorprüfung beendet sich aufgrund von `"failed"` unmittelbar.
6. Ein direkter erneuter `remove` erreicht denselben Abbruch.
7. Weitere Mutationen bleiben durch das offene Journal gesperrt.

Die ältere Löschreihenfolge führte häufig bereits zu einer fehlenden Zielsession. Die neue Reihenfolge kann jetzt einen vollständig intakten Ausgangszustand mit derselben dauerhaften Sperre hinterlassen.

### Fix

Fehlgeschlagene Löschschritte erneut sicher prüfen.

Wenn die ursprüngliche Automation, Konfiguration, Zielsession und Eigentümerschaft vollständig bestätigt sind und sämtliche übrigen Rücknahmen abgeschlossen wurden, kann der fehlgeschlagene Löschversuch kontrolliert abgeschlossen werden.

Bei tatsächlichen Konflikten muss das Journal weiterhin offen bleiben.

### Regression

- Technischer Delete-Fehler bei vollständig erhaltener Session.
- Technisch fehlgeschlagene Abschlussliste.
- Spätere konsistente Host-Auskunft.
- Erfolgreicher kontrollierter erneuter Löschversuch.
- Weiterhin blockierte Mutation bei tatsächlich abweichender Automation.

---

## 🟠 W174 – Die neuen Memory-Rücknahmefelder sind unvollständig an Journalherkunft und Migration gebunden

**Bezug:** K140
**Datei:** `src/index.ts:4890–4904, 4950–4952, 5038–5061, 5147–5153, 5942–5962`

Der Parser prüft die beiden Rücknahmeinhalte derzeit im Wesentlichen auf ihren String-Typ.

Eine zusätzliche Bindung an einen bestätigten alten beziehungsweise neuen Agentenzustand fehlt vor der eigentlichen Memory-Mutation.

Die Startup-Recovery führt die Rücknahme sogar vor folgender Zielsuche aus:

```ts
const target = loaded.find(
  (record) => record.id === journal.agentId
);
```

Dadurch kann ein veraltetes oder inkonsistentes Journal den Memory-Inhalt bereits ändern, bevor die Zugehörigkeit zur aktuellen Agentenkonfiguration vollständig geprüft wurde.

Auch die bestehende Migrationsprüfung des Einzeljournals berücksichtigt unter Zeilen 5038–5055 die neuen Memory-Felder nicht.

Ein ansonsten strukturell passendes Migrationsziel mit zusätzlichem Memory-Rücknahmeauftrag kann als gleichwertig akzeptiert werden. Anschließend wird das alte Einzeljournal entfernt.

### Fix

- Vor Memory-Mutationen die gesamte Agenten- und Transaktionsbindung prüfen.
- Bei nicht eindeutig zuordenbarem Journal den Memory-Inhalt unverändert lassen.
- Widersprüchliche Kombinationen aus `completed` und ausstehender Rücknahme als Konflikt behandeln.
- Die neuen Felder in den Gleichwertigkeitsvergleich der Legacy-Migration einbeziehen.
- Fehlende und tatsächlich leere Memory-Dateien bei Bedarf getrennt abbilden.

---

# 8. Hinweise zu Tests und Dokumentation

## 🟡 H89 – W166 und W163 simulieren weiterhin keine erkannte typisierte Session-Abwesenheit

**Dateien:** `tests/review26.test.ts:460`, `tests/review25.test.ts:625`, `src/index.ts:162–185`

Die beiden beanstandeten Fehlermeldungen sind unverändert:

```ts
new Error("W166 not found")
```

und:

```ts
new Error("K163 not found")
```

Die produktive Erkennung verlangt bei rein meldungsbasierter Zuordnung:

```ts
/^session\s+not\s+found(\s*[:.(]|\s*$)/i
```

Die Testmeldungen erfüllen diese Bedingung nicht.

Damit können die Tests weiterhin den allgemeinen Get-Fehlerpfad erreichen.

**Fix:** Tatsächlich ausgewertete ressourcenspezifische Fehler verwenden, beispielsweise:

```ts
Object.assign(new Error("Session not found"), {
  status: 404,
});
```

Zusätzlich die entsprechende Teamvariante und die spätere konsistente Auflösung prüfen.

---

## 🟡 H90 – Die angeforderten zusätzlichen Regressionen fehlen weiterhin überwiegend

### Bewertung der neuen Review-29-Tests

| Test | Datei und Zeilen | Bewertung |
|---|---|---|
| K137 | `review29.test.ts:109–122` | ✅ Delete-404 mit tatsächlich weiterhin vorhandener Automation |
| K138 | `review29.test.ts:124–146` | ✅ Früher Save-Abbruch bei anfänglich aktiver und später fehlender A |
| K139 | `review29.test.ts:148–188` | ✅ Vier Fehlerkombinationen nach tatsächlicher Host-Anlage |
| K140 | `review29.test.ts:190–234` | 🟠 Erfolgreiche Memory-Rücknahme anhand eines konstruierten Journals |

### Abgleich mit der Checkliste des Achtundzwanzigstreviews

| Geforderter Nachweis | Stand |
|---|---|
| Bisherige 395 Tests zahlenmäßig erhalten | ✅ |
| K137 Delete-404 mit weiterhin vorhandener Automation | ✅ |
| K137 erfolgreiche Delete-Antwort mit weiterhin gelisteter ID | ❌ |
| K137 technischer Fehler der Abschlussliste | ❌ |
| K137 späteres Verschwinden nach erfolgreicher Vorprüfung | ❌ |
| K137 Wiederherstellung bei Sessionbereinigungsfehler | ✅ Teilpfad |
| K137 Wiederherstellung bei Dateistaging-Fehler | ❌ |
| K138 direkte widersprüchliche Abwesenheit bei Save | ✅ |
| K138 ursprüngliche A erscheint erst nach Create von B | ❌ |
| K138 entsprechender `newChat`-Test | ❌ |
| K138 Deaktivierung und vollständige Routinenentfernung | ❌ |
| K139 vier beanstandete Fehlerobjekt-Kombinationen | ✅ |
| K139 neuer Agent | ❌ |
| K139 `newChat` | ❌ |
| K140 echter Save-Zwischenstand vor Memory-Rücknahme | ❌ |
| K140 synthetische Startup-Memory-Rücknahme | ✅ |
| K140 fehlgeschlagener Memory-Rollback mit Neustart | ❌ |
| K140 extern geändertes Memory | ❌ |
| K140 bereits erfolgreich persistierter neuer Endzustand | ❌ |
| W168 vollständiger Wiederherstellungs-Endzustand | ❌ |
| W169 technische Listenfehler vor Team-Mutationen | ❌ |
| W170 tatsächlich ausführbare Automation nach Neustart | ❌ |
| W171 vollständige Aufruf- und Eigentumsnachweise | ❌ |
| W172 tiefe und unbrauchbare Fehlerobjekte | ❌ |
| H89 typisierte Get-Abwesenheit bei Agent und Team | ❌ |
| H92 korrigierte ältere Injektionen | ❌ |
| H93 tatsächliche Host-Map bei fehlender ursprünglicher A | ✅ Teilpfad |

Auch die älteren ausdrücklich verlangten Kombinationen bleiben überwiegend offen:

- K129 mit unterschiedlichen ursprünglichen und vorgesehenen Ersatzsessions;
- K130 zusätzliche Startup-Routine-Recovery;
- K131 bei `newChat`;
- K132 bei neuem Agenten und `newChat`;
- K120 identische Routinenkonfiguration bei ausschließlich abweichender Session;
- K124 gezielter Eigentümer-Write der zweiten Session;
- W162 leere Session-Liste vor `plugin.setup()`;
- W161 tatsächlich geschriebener Save-Zwischenstand;
- K118 konsistente aufgezeichnete ID bei abweichender Host-ID;
- W158 ursprünglicher offener Session-Reparaturpfad;
- W155 gezielt fehlgeschlagener Startup-Write von `agents.json`;
- K117 bei `newChat` und Startup-Recovery;
- Delegationsbereinigung und Startup-Lösch-Recovery mit fehlerhaften Get-IDs;
- gezielte W165- und W167-Regressionen.

---

## 🟡 H91 – Neue doppelte und widersprüchliche Fortschrittseinträge

**Dateien:** `README.md:131–135`, `PLAN.md:232–241`, `STATUS.md:30, 83, 217–227`

### Bestätigt

- Achtundzwanzigstreview vorhanden und gestagt.
- Neunundzwanzigstreview als ausstehend dokumentiert.
- `STATUS.md:30` nennt korrekt 399 Tests in 32 Dateien.
- Vier neue Review-29-Tests vorhanden.
- Keine vorzeitige Bootstrap-Freigabe dokumentiert.
- Vollständiger Desktop-Test und W107 weiterhin offen ausgewiesen.

### Widersprüche

**1. Doppelte Einträge in PLAN**

`PLAN.md:233–234` dokumentiert das Achtundzwanzigstreview zweimal.

Beide Einträge beziehen sich auf denselben Bericht und dasselbe Datum.

**2. Doppelte und widersprüchliche Einträge in STATUS**

`STATUS.md:220` enthält:

> 395/399 Tests in 32 Dateien grün

Die unmittelbar folgende Zeile 221 enthält:

> 395/395 Tests in 31 Dateien grün

Der zweite Eintrag entspricht dem tatsächlich geprüften vorherigen Stand.

**3. Veraltete ausstehende Bestätigung**

`PLAN.md:232` und `STATUS.md:217` führen die Bestätigung durch das bereits durchgeführte Achtundzwanzigstreview weiterhin als ausstehend.

**4. Veraltetes Veröffentlichungsgate**

`PLAN.md:241` verlangt weiterhin ein bestätigtes Achtundzwanzigstreview.

**5. Veralteter nächster Schritt**

`STATUS.md:227` fordert weiterhin die Anforderung des Siebenundzwanzigstreviews.

**6. Umfang der dokumentierten Testabdeckung**

`README.md:135` und `PLAN.md:235` beschreiben die ursprüngliche ID-Prüfung über Save und `newChat` sowie die dauerhafte Memory-Rücknahme als mit Review-29-Tests abgesichert.

Der neue Testbestand enthält ausschließlich den regulären Save-Abbruch und den konstruierten Memory-Recovery-Fall. Die weitergehenden beschriebenen Kombinationen fehlen.

**7. Aktuelle Testzahl**

Die konkrete Zahl 399 konnte ich in `STATUS.md:30, 83` bestätigen. In `README.md` und `PLAN.md` konnte ich sie nicht finden.

**Fix:** Doppelte Einträge entfernen, historische Ergebnisse unverändert korrekt führen und den aktuellen Prüfungsumfang präzise dokumentieren.

---

## 🟡 H92 – Ältere Fehlerinjektionen und Neustart-Helfer treffen weiterhin unvollständig die vorgesehenen Zweige

### A. K123 – Ausführungslistenfehler

**Dateien:** `tests/review25.test.ts:434–499`, `src/index.ts:3133, 3361, 4333–4345`

Die zweite vorbereitete fehlerhafte Listenantwort trifft weiterhin die vorgelagerte Vorprüfung.

Der ursprünglich zu prüfende Fehler des eigentlichen Ausführungsabrufs wird dadurch nicht nachgewiesen.

**Fix:** Die Abrufphasen mit gezielten Zählern unterscheiden und den Fehler ausdrücklich im vorgesehenen Ausführungsabruf injizieren.

### B. W158 – Offener Session-Reparaturpfad

**Datei:** `tests/review24.test.ts:573–594`

Weiterhin wird verwendet:

```ts
throw new Error("W158 Anlage kaputt");
```

Die aktuelle Klassifikation behandelt diesen Fehler als ungeklärten Create-Ausgang.

Der frühere gewöhnliche Rollback und der ursprünglich vorgesehene offene Session-Reparaturpfad werden damit nicht vollständig abgesichert.

**Fix:** Eine bestätigte Ablehnung für die Rollback-Variante injizieren und den konkreten offenen Session-Reparaturfall nachweisen.

### C. Neuer Review-29-Neustart-Helfer

**Datei:** `tests/review29.test.ts:7–27, 69–77`

Der Helfer legt eine `reservedByHarness`-Map an, verwendet deren gespeicherte Informationen beim Neustart jedoch nicht wieder.

Die neuen reservierten IDs werden ausschließlich aus den aktuellen Harness-Daten und den unmittelbar übergebenen Optionen zusammengesetzt.

Weitere Neustartoptionen wie vorbereitete Fehlerfolgen, Verzeichnisangaben oder Instruktionszustände werden ebenfalls nicht allgemein weitergegeben.

**Fix:** Einen gemeinsamen Neustart-Helfer mit vollständiger Weitergabe der reservierten IDs, Host-Zustände und vorbereiteten Fehlerfolgen verwenden.

---

## 🟡 H93 – Der ursprüngliche K135-Test bleibt unverändert, der neue K138-Test verbessert den Nachweis

**Dateien:** `tests/review28.test.ts:203–224`, `tests/review29.test.ts:124–146`, `src/index.ts:7062–7093`

Der K135-Test verwendet weiterhin:

```ts
if (calls === 1) return { data: [cloneHost(originalAuto)] };
if (calls === 2) return { data: [] };

return { data: [cloneHost(originalAuto)] };
```

Die ergänzende Verzeichnisprüfung erhält dadurch A wieder und kann den tatsächlichen Löschaufruf erlauben.

Der neue K138-Test liefert nach der ersten erfolgreichen Sichtbarkeit konsequent leere Listen und prüft ausdrücklich:

```ts
expect(h.automations.has(oldAuto)).toBe(true);
```

Damit ist ein wesentlicher Teil des früher fehlenden Nachweises inzwischen vorhanden.

Weiterhin fehlen:

- expliziter Nachweis des ausgebliebenen Delete-Aufrufs;
- getrennte Prüfung der Wiedererscheinung erst bei der Baseline;
- Wiedererscheinung erst nach dem Create;
- entsprechende `newChat`-Variante.

**Bewertung:** Teilweise bestätigt.

---

## 🟡 H94 – Die geänderten Reihenfolgetests verlieren teilweise frühere Recovery-Nachweise

**Dateien:** `tests/review7.test.ts:500–525, 629–654`, `tests/review9.test.ts:209–245`, `tests/review16.test.ts:524–604`, `tests/review17.test.ts:209–253`

Die Anpassung an die geänderte Reihenfolge ist fachlich nachvollziehbar.

Einige Tests besitzen jedoch weiterhin irreführende Beschreibungen oder schwächere Nachweise.

### A. K89 – Frühere Neustartprüfung fehlt

Der aktuelle Test endet nach:

```ts
const activeOrRestored = Array.from(h.automations.values())
  .filter((item) => item.status === "active");

expect(activeOrRestored.length).toBeLessThanOrEqual(1);
```

Damit ist auch ein Zustand mit null aktiven Automationen zulässig.

Eine Prüfung des tatsächlichen anschließenden Neustarts findet in diesem Test nicht mehr statt.

Der historische Bericht unter `docs/reviews/2026-12-23-siebzehntreview.md:745–752` dokumentiert für K89 drei rekonstruierte Ladezustände und die Prüfung der vollständigen Agentendatei sowie des tatsächlichen Automationsziels.

Diese Nachweistiefe ist im aktuellen K89-Test nicht mehr vorhanden.

### B. K86 – Testbeschreibung entspricht teilweise der früheren Reihenfolge

`tests/review16.test.ts:524` beschreibt weiterhin eine aktive Routine auf einer bereits gelöschten Session.

Die neue Reihenfolge beendet den tatsächlich injizierten Automationslöschfehler bereits vor der Sessionlöschung.

Der Kommentar unter Zeile 554 beschreibt ebenfalls den früher möglichen Absturz zwischen Sessionlöschung und Automationsvormerkung.

Unter Zeilen 594–596 wird inzwischen ausdrücklich die umgekehrte Reihenfolge geprüft.

### C. Veraltete Kommentare in Review 7 und Review 10

`tests/review7.test.ts:646–647` und `tests/review10.test.ts:859–860` erklären weiterhin, der fehlgeschlagene Automationslöschvorgang habe die Agenten-Session bereits entfernt.

Die aktuelle Reihenfolge verhindert genau das.

### D. Review 9 – Testname und tatsächlicher Nachweis

`tests/review9.test.ts:209` beschreibt, dass eine Automation bei fehlgeschlagener Sessionvormerkung nicht entfernt werde.

Die neue Implementierung kann die ursprüngliche Automation bereits entfernt und anschließend eine Ersatzautomation erzeugt haben.

Die Assertion unter Zeile 237 zählt ausschließlich aktive Automationen. Die tatsächliche Identität und korrekte Zielbindung der Ersatzautomation fehlen.

### Fix

- Frühere Recovery-Szenarien als explizite historische Journalzustände erhalten.
- K89 wieder mit tatsächlichen Neustarts, gespeicherter Agentendatei und Automationsziel absichern.
- Den Zustand mit null Automationen nur bei nachweislich offenem, dauerhaftem Reparaturfall zulassen.
- Geänderte Reihenfolge und tatsächlichen Testzweck korrekt benennen.
- Bei Ersatzanlagen Automations-ID, Zielsession, Marker und Persistierung prüfen.

Das ist auch für die Projektregel unter `AGENTS.md:24–26` relevant, nach der bestehende Tests nicht abgeschwächt werden dürfen, um einen erfolgreichen Testlauf zu erreichen.

Eine vollständige historische Einzelzeilen-Gegenüberstellung war wegen des gesperrten Blob-Diffs nicht möglich.

---

# 9. Sicherheit, CI und Host-Integration

## 9.1 Unveränderte Projektkomponenten

Gegenüber dem vorherigen Review besitzen unter anderem folgende Dateien identische Blob-IDs:

| Datei | Blob |
|---|---|
| `.github/workflows/ci.yml` | `571f663b16c3` |
| `package.json` | `e422edfc52d5` |
| `package-lock.json` | `d43cb0ecf812` |
| `.gitleaks.toml` | `84b374bfdaed` |
| `scripts/githooks/pre-commit` | `5417a5f16928` |
| `scripts/check-staged-whitespace.mjs` | `0bd583a2feac` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `src/shell-policy.ts` | `4cdbcce0180a` |
| `gui/init.ts` | `0047420bf22f` |
| `tests/harness.ts` | `ab51a6750712` |
| `AGENTS.md` | `fac6e39a7ca0` |

Die lokale Quality-Chain ist erfolgreich.

Die zuvor geprüfte CI-Konfiguration ist unverändert. Ein tatsächlicher GitHub-CI-Lauf steht weiterhin aus.

## 9.2 Dauerhafte Speicherung der Memory-Inhalte

**Datei:** `src/index.ts:4583–4591, 4679–4682, 5114–5122`

Durch K140 enthalten offene Routine-Journale jetzt vollständige frühere und beabsichtigte Memory-Inhalte.

Die Speicherung erfolgt im lokalen Plugin-Datenverzeichnis über die vorhandene atomare Schreibfunktion.

Ich habe keinen Hinweis auf eine neue externe Übertragung dieser Inhalte im geprüften Änderungspfad gefunden.

Die zusätzliche lokale Kopie sollte jedoch in der Betriebs- und Sicherungsdokumentation berücksichtigt werden. Insbesondere sollten Zugriffsschutz, Lebensdauer der Journale und die Behandlung fehlgeschlagener Bereinigungen nachvollziehbar beschrieben sein.

Die tatsächlichen Dateisystemberechtigungen im laufenden Plugin-Datenverzeichnis habe ich nicht unabhängig geprüft.

## 9.3 Audit und Gitleaks

Der Auftraggeber meldet:

- Audit Exit 0;
- lokale Gitleaks-Scans ohne Funde;
- allgemeinen Git-Whitespace-Check sauber.

Die entsprechenden unabhängigen Aufrufe beziehungsweise der Rohprotokollzugriff wurden durch das Berechtigungsprofil abgewiesen.

Diese Ergebnisse erhalten deshalb im Freigabeurteil den Status „gemeldet“.

## 9.4 W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: weiterhin offen.**

Alle 17 Permission-Tests bestehen.

Eine unabhängige Bestätigung der tatsächlichen Secret-Matcher-Auswertung durch den laufenden OpenCode-Host liegt weiterhin nicht vor.

Offen bleiben insbesondere:

- Read-Zugriffe auf geschützte Dateien;
- Grep-Zugriffe mit verschachtelten Pfaden;
- relevante Env-Dateivarianten;
- tatsächliche Auswertung in beiden restriktiven Presets.

Die Dokumentation weist diese Prüfgrenze weiterhin aus.

## 9.5 Desktop-Test

Das sichtbare Panel nach dem Reload ist laut Auftraggeber bestätigt.

Weiterhin ausstehend sind:

- Agenteneditor;
- bestehende und neue Chats;
- frühere Chats;
- Team-Board;
- Delegation und Abbruch;
- Routinen;
- Import und Export;
- Dateioperationen und Fehlerdialoge.

Der tatsächliche Automationsmarker-Roundtrip und der reale Fehlervertrag der Create- und Delete-Schnittstellen sind ebenfalls weiterhin nicht unabhängig bestätigt.

---

# 10. Checkliste für das Dreißigstreview

## Priorität 1 – Kritische Korrekturen

- [ ] **K141:** Vollständigen erfolgreich persistierten Endzustand vor einer Startup-Memory-Rücknahme prüfen.
- [ ] **K141:** Prozessabbruch nach erfolgreichem `agents.json`-Write und vor Journalaktualisierung mit echtem Zwischenstand testen.
- [ ] **K141:** Erfolgreich gespeichertes neues Memory über zwei Neustarts erhalten.
- [ ] **K142:** Dateistaging-Fehler nach bestätigter Automationslöschung in die gemeinsame Rücknahmebehandlung überführen.
- [ ] **K142:** Memory-, Skill- und Teamdateifehler bei aktiver Routine prüfen.
- [ ] **K142:** Bei fehlgeschlagener Wiederherstellung das letzte Reparaturjournal erhalten.
- [ ] **K143:** Vollständige ursprüngliche Automationsidentitäten an den neuen Cleanup-Rollback übergeben.
- [ ] **K143:** Ursprüngliche IDs auch beim inneren Create der Wiederherstellung berücksichtigen.
- [ ] **K143:** Wiedererscheinung vor und nach der Ersatzanlage ohne Doppelanlage prüfen.
- [ ] **K144:** Ersatz-ID vor Persistierung dauerhaft journalisieren.
- [ ] **K144:** Fehlgeschlagenen Write der Ersatzzuordnung ohne Verlust des Löschjournals prüfen.
- [ ] **K144:** Nach zwei Neustarts dieselbe Ersatzautomation und richtige Zielsession bestätigen.
- [ ] **K145:** Bestätigte Abwesenheit auch bei Deaktivierung und vollständiger Routinenentfernung verlangen.
- [ ] **K145:** Kompensierende Automationslöschungen vor zugehöriger Sessionbereinigung bestätigen.
- [ ] **K145:** Ungültige Verifikation mit anschließend leerer Liste ohne eigenen Löschaufruf absichern.

## Priorität 2 – Funktionale Korrekturen

- [ ] W168 – Vollständigen Wiederherstellungs-Endzustand einschließlich Memory, Skills und `incompleteConfig` herstellen.
- [ ] W168 – Tatsächlichen kombinierten Save-Rollback vor Memory-Rücknahme erfassen und neu starten.
- [ ] W169 – Technische Listenfehler und inhaltliche Konflikte vor sämtlichen Team-/Session-Mutationen erkennen.
- [ ] W170 – Wiederholbare technische Host-Fehler von unvollständiger Agentenkonfiguration unterscheiden.
- [ ] W170 – Tatsächliche aktive Automation, ID-Zuordnung und Journalabschluss nach erfolgreichem Wiederanlauf prüfen.
- [ ] W171 – K113- und W137-Fehlerpfade mit expliziten Auslösungszählern und Eigentumsnachweisen absichern.
- [ ] W172 – Tiefe Fehlerketten, werfende Eigenschaften und unbrauchbare Fehlerdarstellungen sicher behandeln.
- [ ] W173 – Fehlgeschlagene Automationslöschschritte bei konsistent wiederhergestelltem Host-Zustand kontrolliert erneut prüfen.
- [ ] W174 – Memory-Rücknahmeinformationen an vollständige Journalherkunft und Migrationsvergleich binden.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] Alle aktuellen 399 Tests erhalten.
- [ ] Änderungen älterer Regressionstests gegenüber dem Vorreview nachvollziehbar dokumentieren.
- [ ] H89 – W166 und W163 mit tatsächlich erkanntem Session-Not-found-Fehler prüfen.
- [ ] H89 – Entsprechende Teamvariante ergänzen.
- [ ] H90 – Die offenen Einzelpunkte aus Abschnitt 8 dieses Berichts abarbeiten.
- [ ] H90 – Tatsächliche Eigentums-, Reparatur- und Transaktions-IDs nach zwei Neustarts kontrollieren.
- [ ] H90 – Destruktive Folge-RPCs und ausbleibende Host-Mutationen prüfen.
- [ ] H91 – Doppelte und widersprüchliche Einträge in PLAN und STATUS bereinigen.
- [ ] H91 – Veraltete nächste Schritte und Veröffentlichungsgates aktualisieren.
- [ ] H91 – README auf den tatsächlich getesteten Umfang begrenzen.
- [ ] H92 – K123 auf die tatsächliche Ausführungsliste ausrichten.
- [ ] H92 – W158 mit bestätigter Ablehnung und offenem Session-Reparaturfall absichern.
- [ ] H92 – Neustart-Helfer für reservierte IDs und gezielte Host-Fehlerfolgen vereinheitlichen.
- [ ] H93 – K135 mit Prüfung tatsächlicher Host-Map und ausgebliebener Löschaufrufe ergänzen.
- [ ] H94 – Frühere K89-Neustartnachweise und historische K86-Zustände erhalten.
- [ ] H94 – Testnamen, Kommentare und Assertions an die tatsächliche Löschreihenfolge anpassen.
- [ ] Zusätzliche lokale Speicherung von Memory-Inhalten in offenen Routine-Journalen dokumentieren.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check, Audit und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-24-neunundzwanzigstreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Freigabeentscheidung

| Gate | Ergebnis |
|---|---|
| Vollständig gestagter Bootstrap-Stand | ✅ |
| Quality-Chain | ✅ |
| 399 Tests in 32 Dateien | ✅ |
| Zweiter vollständiger Testlauf | ✅ |
| Bisherige 395 Tests zahlenmäßig erhalten | ✅ |
| Bisherige Regressionen vollständig inhaltlich erhalten | 🟠 Eingeschränkt |
| Vier neue Review-29-Tests | ✅ |
| Projekt-Whitespace-Prüfung aller 112 Dateien | ✅ |
| Allgemeiner Git-Whitespace-Check | 🟡 Gemeldet |
| Audit | 🟡 Gemeldet |
| Lokale Gitleaks-Scans | 🟡 Gemeldet |
| K137 konkrete Delete-404-Korrektur | ✅ |
| K138 früher Abbruch bei verschwundener aktiver Automation | ✅ |
| K139 vier beanstandete Fehlerkombinationen | ✅ |
| K140 dauerhafter Memory-Rücknahmenachweis | ✅ |
| Schutz erfolgreich gespeicherter Memory-Änderungen | ❌ |
| Vollständige transaktionale Löschrücknahme | ❌ |
| Vollständiger Schutz vor Doppelanlagen | ❌ |
| Vollständige Bestätigung kompensierender Löschungen | ❌ |
| Automatischer Wiederanlauf nach technischem Fehler | ❌ |
| Vollständige angeforderte Regressionen | ❌ |
| Widerspruchsfreie Fortschrittsdokumentation | ❌ |
| Tatsächliche Read/Grep-Host-Prüfung | ⚪ Offen |
| Vollständiger Desktop-Klicktest | ⚪ Offen |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

Die fünf wesentlichen Freigabeblocker sind:

1. **K141:** Die Startup-Recovery kann bereits erfolgreich gespeichertes Memory überschreiben.
2. **K142:** Ein Dateistaging-Fehler kann eine bestätigte Automationslöschung ohne Wiederherstellung und ohne Reparaturjournal zurücklassen.
3. **K143:** Der neue Cleanup-Rollback kann bei erneut sichtbarer ursprünglicher Automation eine Doppelanlage erzeugen.
4. **K144:** Eine fehlgeschlagene Persistierung der Ersatzautomation kann zum Verlust ihres letzten dauerhaften Zuordnungsnachweises führen.
5. **K145:** Deaktivierungen und kompensierende Löschungen können weiterhin unbestätigte Delete-Ergebnisse übernehmen.

**Gesamturteil: Nachreview erforderlich.**

Für die nächste Korrekturrunde empfehle ich insbesondere zwei strukturelle Änderungen:

- Eine gemeinsame Automationslöschung und Wiederherstellung für direkten Löschvorgang, Dateistaging-Fehler, Sessionfehler, Persistierungsfehler und Routine-Rollback.
- Eine eindeutige Unterscheidung zwischen vorbereiteter Memory-Änderung, tatsächlich eingeleiteter Rücknahme und vollständig bestätigter Speicherung.

Die Bootstrap-Ausnahme für `main` sollte bis zur Behebung und unabhängigen Nachprüfung der kritischen und wichtigen Findings ungenutzt bleiben.

Ich habe keine Repository-Dateien verändert, keinen Commit erstellt, nichts gepusht und Gitleaks nicht ausgeführt.
