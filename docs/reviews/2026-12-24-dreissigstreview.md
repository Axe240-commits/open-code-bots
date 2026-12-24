# Dreißigstreview – OpenCode Bots

**Datum:** 24.12.2026
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main`, 0 Commits
**Vergleichsbasis:** `docs/reviews/2026-12-24-neunundzwanzigstreview.md`
**Geprüfter Stand:** 114 gestagte Dateien, 79.891 hinzugefügte Zeilen

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Alle 401 Tests in 33 Dateien bestehen. Die Quality-Chain ist grün. Die Änderungen an K141–K145 sind im Code nachvollziehbar und beheben wesentliche Teile der bisherigen Fehler.

Insbesondere die Reihenfolge der Memory-Recovery und die dauerhafte Journalisierung der Ersatzautomation wurden verbessert.

Es verbleiben jedoch drei kritische Fehlerabläufe. Die neue zentrale Löschprüfung kann durch nachfolgende Abfragen ausgehebelt werden. Außerdem können bei der Recovery bereits bestätigte Ersatzautomationen erneut angelegt oder zwischenzeitlich beobachtete Ersatzautomationen übergangen werden.

| Schweregrad | Anzahl | Findings |
|---|---:|---|
| 🔴 Kritisch | 3 | K146–K148 |
| 🟠 Warnung | 8 | W168–W174 weiterhin vollständig oder teilweise offen, W175 neu |
| 🟡 Hinweis | 7 | H89–H94 weiterhin vollständig oder teilweise offen, H95 neu |
| Offene Host-Prüfung | 1 | W107 |

Die vorhandenen Tests habe ich unabhängig ausgeführt. Die zusätzlichen kritischen Fehlerabläufe habe ich **statisch anhand des gestagten Codes nachvollzogen**. Dafür wurden keine Dateien angelegt oder verändert.

---

# 2. Prüfgrundlage und Verifikation

## 2.1 Git-Stand

| Prüfung | Ergebnis |
|---|---|
| Git-Repository | ✅ Bestätigt |
| Branch | ✅ `main` |
| Commit-Historie | ✅ Noch keine Commits |
| Gestagte Dateien | ✅ 114 |
| Hinzugefügte Zeilen | ✅ 79.891 |
| Ungestagte Änderungen | ✅ Keine |
| Unversionierte Dateien | ✅ Keine angezeigt |
| Neunundzwanzigstreview gestagt | ✅ |
| `tests/review30.test.ts` gestagt | ✅ |

Der Git-Stand wurde nach den Testläufen erneut kontrolliert.

## 2.2 Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen folgende verkürzte Git-Blob-IDs zur Identifikation:

| Datei | Index-Blob |
|---|---|
| `src/index.ts` | `4e7a42b2667d` |
| `tests/review30.test.ts` | `9f515be14793` |
| `tests/review29.test.ts` | `1b7e32558add` |
| `tests/review28.test.ts` | `579e9165a3a3` |
| `tests/review27.test.ts` | `e89598482ec5` |
| `tests/review26.test.ts` | `9f52b4a72c6f` |
| `tests/review17.test.ts` | `04cd9b2714ae` |
| `tests/review16.test.ts` | `0d6f10d92f85` |
| `tests/review9.test.ts` | `3cfaaaa015e3` |
| `tests/review7.test.ts` | `89c419d1a9f0` |
| `tests/server.test.ts` | `3188669920f1` |
| `tests/harness.ts` | `ab51a6750712` |
| `README.md` | `3a52928f1f58` |
| `PLAN.md` | `ac00d6b4f6b9` |
| `STATUS.md` | `9e222cde1a2e` |
| Neunundzwanzigstreview | `85c2ba968641` |
| `AGENTS.md` | `fac6e39a7ca0` |

Gegenüber dem dokumentierten Vorreview sind insbesondere die Implementierung, die Fortschrittsdokumentation, `tests/review28.test.ts` und `tests/server.test.ts` verändert. Der vorherige Bericht und die Review-30-Testdatei sind hinzugekommen.

## 2.3 Unabhängig ausgeführte Quality-Chain

Ausgeführt:

```bash
npm run check
```

Ergebnis:

```text
Test Files  33 passed (33)
     Tests  401 passed (401)
  Duration  5.56s
```

Zusätzlich ausgeführt:

```bash
npx vitest run --reporter=default
```

Ergebnis:

```text
Test Files  33 passed (33)
     Tests  401 passed (401)
  Duration  5.52s
```

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Erfolgreich, keine Warnungen ausgegeben |
| TypeScript Server und Tests | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Erster Vitest-Lauf | ✅ 401/401 |
| Zweiter Vitest-Lauf | ✅ 401/401 |
| Testdateien | ✅ 33/33 |
| Neue Review-30-Tests | ✅ 2/2 |
| Deaktivierte oder exklusive Testdeklarationen | ✅ Keine gefunden |

## 2.4 Whitespace-Prüfung

Unabhängig ausgeführt:

```bash
npm run check:whitespace
```

Ergebnis:

```text
Staged whitespace check passed for 114 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

**Bestätigt:** Alle 114 gestagten Textdateien bestehen den projektspezifischen Whitespace-Check.

Auch die Implementierung unter `scripts/check-staged-whitespace.mjs:6–55` habe ich kontrolliert. Sie liest die gestagten Git-Blobs und behandelt Lesefehler als Fehler.

## 2.5 Eingeschränkte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `git diff --staged --check` | Vom Auftraggeber als sauber gemeldet; eigener Aufruf abgewiesen |
| `npm audit --omit=dev --audit-level=high` | Exit 0 gemeldet; eigener Aufruf abgewiesen |
| Lokale Gitleaks-Scans | Laut Auftraggeber ohne Funde |
| Gitleaks-Rohprotokoll | Zugriff auf `/tmp/open-code-bots-review-31.raw.txt` verweigert |
| Historischer Git-Blob-Diff | Durch Berechtigungsprofil abgewiesen |
| GitHub-CI | Vor Bootstrap-Push ausstehend |
| Panel nach Reload | Laut Auftraggeber sichtbar |
| Vollständiger Desktop-Klicktest | Offen |
| Read/Grep-Host-Semantik | Offen |

Gitleaks habe ich entsprechend der bisherigen ausdrücklichen Vorgabe nicht selbst ausgeführt.

Die Ergebnisse von Audit, allgemeinem Git-Whitespace-Check und Gitleaks bleiben deshalb als gemeldete Ergebnisse gekennzeichnet.

---

# 3. Erhalt der bisherigen 399 Tests

## 3.1 Testzahlen

| Stand | Tests | Dateien |
|---|---:|---:|
| Achtundzwanzigstreview | 395 | 31 |
| Neunundzwanzigstreview | 399 | 32 |
| Dreißigstreview | **401** | **33** |
| Veränderung | **+2** | **+1** |

Der zweite vollständige Testlauf bestätigt folgende Verteilung:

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
| Review 30 | 2 |
| GUI | 20 |
| Permissions | 17 |
| Sonstige Tests | 23 |
| **Gesamt** | **401** |

## 3.2 Änderungen bestehender Tests

### Server – typisierte Automationsabwesenheit

**Datei:** `tests/server.test.ts:1778–1824`

Der positive Test für eine typisierte Automationsabwesenheit entfernt die Automation jetzt tatsächlich aus der simulierten Host-Map:

```ts
h.automations.delete(automationID);

throw Object.assign(new Error("weg"), {
  status: 404,
  _tag: "AutomationNotFound",
});
```

Die Negativkontrolle mit `AutomationNotFoundButDifferent` erhält die Automation und prüft die Ablehnung.

Diese Anpassung ist für den neuen K145-Vertrag sachgerecht.

### Review 28 – K135

**Datei:** `tests/review28.test.ts:203–224`

Der Test liefert jetzt bei der zweiten und dritten Abfrage leere Listen. Damit umfasst die simulierte Abwesenheit auch die ergänzende Verzeichnisabfrage.

Allerdings wird dadurch der frühe Widerspruchsabbruch aus K138 erreicht. Die im Testnamen beschriebene Wiedererscheinung in der späteren Baseline wird weiterhin nicht gezielt nachgewiesen. Siehe H93.

### Review 27 – K131

Die Datei ist gegenüber dem vorherigen Stand unverändert.

Durch die zusätzliche Listenabfrage innerhalb von `deleteAutomation()` trifft ihre Fehlerinjektion jetzt einen früheren Zweig. Siehe H95.

### Bewertung

**Der zahlenmäßige Erhalt aller 399 bisherigen Tests ist bestätigt.**

Die vollständige inhaltliche Gleichwertigkeit sämtlicher älterer Regressionen kann ich wegen der veränderten Ausführungsreihenfolge und des gesperrten historischen Blob-Diffs nicht bestätigen.

---

# 4. Ergebnis der Nachprüfung K141–K145

| Finding | Bewertung | Ergebnis |
|---|---|---|
| K141 | 🟢 Konkreter Fehler behoben | Vollständige Endzustandsprüfung erfolgt vor der Memory-Rücknahme. Der echte kombinierte Save-Zwischenstand fehlt als Test. |
| K142 | 🟢 Regulärer Fehlerpfad behoben | Geworfene Staging-Fehler erreichen die gemeinsame Rücknahme. Sonderfall `ENOENT` bleibt offen. |
| K143 | 🟢 Konkrete Übergabefehler behoben | Ursprüngliche IDs erreichen den Cleanup-Rollback und den inneren Create-Aufruf. Weitere Identitätsprobleme bei späterer Recovery siehe K148. |
| K144 | 🟢 Konkreter Journalverlust behoben | Bestätigte Ersatz-ID wird vor `persist()` geschrieben. Die Löschschritte bleiben bis zum Erfolg erhalten. |
| K145 | 🟠 Teilweise bestätigt | Zentrale Abwesenheitsprüfung vorhanden. Nachfolgende Lookups können einen festgestellten Widerspruch wieder aufheben. |
| W168 | 🔴 Offen | Vollständig nachweisbarer Wiederherstellungs-Endzustand fehlt weiterhin. |
| W169 | 🔴 Offen | Unbrauchbare oder widersprüchliche Ausführungsliste kann weiterhin Host-Mutationen vorausgehen. |
| W170 | 🔴 Offen | Technische Fehler können den automatischen Wiederanlauf dauerhaft sperren. |
| W171 | 🟠 Teilweise bestätigt | Auslösungs- und Eigentumsnachweise bleiben unvollständig. |
| W172 | 🟠 Teilweise bestätigt | Zyklen abgesichert, tiefe Fehlerketten und werfende Eigenschaften weiterhin offen. |
| W173 | 🔴 Offen | Fehlgeschlagene Automationslöschschritte können intakte Agenten dauerhaft sperren. |
| W174 | 🟠 Teilweise bestätigt | K141 verbessert die Reihenfolge. Vollständige Transaktionsbindung und Migration fehlen. |
| H89–H94 | 🟠 Überwiegend offen | Einzelne Anpassungen vorhanden, zahlreiche Nachweise fehlen. |
| W107 | ⚪ Offen | Tatsächliche Host-Semantik weiterhin ungeprüft. |

---

# 5. Bestätigte Verbesserungen

## 5.1 K141 – Erfolgreich gespeichertes Memory bleibt erhalten

**Datei:** `src/index.ts:5942–6059`

Die vollständige Endzustandsprüfung befindet sich jetzt vor der automatischen Memory-Rücknahme.

Überprüft werden unter anderem:

- Agenten-ID;
- Agentenkonfiguration;
- Session und Session-Verzeichnis;
- bisherige Sessions;
- Routinenkonfiguration und Automations-ID;
- Memory-Hash;
- vorhandene Custom-Skill-Dateien;
- tatsächliche Host-Automation;
- Marker und Eigentum der Zielsession;
- Abwesenheit weiterer zur Transaktion gehörender Automations-IDs.

Bei erfolgreicher Verifikation wird das Journal abgeschlossen:

```ts
if (verified) {
  try {
    await completeRoutineJournal(journal);
  } catch {
    unresolvedJournals.push(journal);
  }
  continue;
}
```

Erst unter Zeile 6036 folgt die Behandlung von `memoryRollbackPending`.

Der neue Test unter `tests/review30.test.ts:110–158` bestätigt:

- gespeichertes Memory `Neu`;
- offene Memory-Rücknahmemarkierung;
- bestätigter `finalState`;
- Memory nach dem ersten Start weiterhin `Neu`;
- Routine-Journal entfernt;
- Memory nach erneutem Start weiterhin `Neu`;
- ursprüngliche Automation weiterhin vorhanden.

**Ergebnis:** Der konkret beanstandete K141-Fehler ist korrigiert.

Die übrigen Einschränkungen bei unvollständigen oder widersprüchlichen Transaktionen sind unter W168 und W174 aufgeführt.

## 5.2 K142 – Gemeinsame Rücknahme nach Dateistaging-Fehler

**Datei:** `src/index.ts:11235–11260, 11493–11583`

Der frühere separate Fehlerzweig mit eigener Journalbereinigung wurde entfernt.

Ein Fehler beim Verschieben der Dateien wird jetzt in die gemeinsame Fehlerliste aufgenommen:

```ts
} catch (error) {
  cleanupErrors.push(errorMessage(error));
}
```

Die folgenden Sessionlöschungen werden durch die vorhandenen Fehlerprüfungen übersprungen.

Die gemeinsame Rücknahme beginnt unter Zeile 11493 und umfasst:

- Wiederherstellung der verschobenen Dateien;
- Rücknahme von Sessionänderungen;
- Rücknahme von Team-Übergaben;
- Wiederherstellung einer bereits gelöschten aktiven Automation.

**Ergebnis:** Der im Neunundzwanzigstreview beschriebene Fehlerablauf mit einem gewöhnlichen fehlgeschlagenen `rename()` ist korrigiert.

Ein eigener Regressionstest mit aktiver Routine fehlt weiterhin.

## 5.3 K143 – Ursprüngliche Automationsidentitäten in der Wiederherstellung

**Datei:** `src/index.ts:8409–8435, 11519–11531, 11628–11643`

Der neue Cleanup-Rollback übergibt jetzt die ursprünglichen Automations-IDs aus:

- den vorgemerkten Löschschritten;
- der alten Routine;
- dem ursprünglichen Automations-Snapshot.

Zusätzlich erhält der innere Create-Aufruf die ursprünglichen IDs:

```ts
const automationId = await createRoutineAutomation(temp, sessionID, {
  baselineIDs,
  createMarker,
  originalAutomationIDs: priorAttempt?.originalAutomationIDs ?? [],
});
```

Die Post-Create-Prüfung unter Zeilen 7865–7873 erkennt damit auch erneut sichtbare ursprüngliche IDs während einer Wiederherstellungsanlage.

**Ergebnis:** Beide konkret beanstandeten Übergabefehler sind behoben.

## 5.4 K144 – Ersatz-ID vor Agentenpersistierung journalisiert

**Datei:** `src/index.ts:11533–11580`

Die relevante Reihenfolge lautet jetzt:

```ts
intent.replacementAutomationId = restored.automationId;
intent.replacementSnapshot = restored.snapshot;

await writeDeletionIntent(intent);
await persist();

intent.automationDeletes = [];
automationDeleted = false;
```

Die Entscheidung über den Journalerhalt berücksichtigt zusätzlich:

```ts
!!intent.replacement ||
!!intent.replacementAutomationId
```

Der Parser akzeptiert den verwendeten Ersatzstatus `"confirmed"` unter `src/index.ts:2311–2316`.

**Ergebnis:** Der konkrete Verlust des letzten dauerhaften Zuordnungsnachweises bei fehlgeschlagenem `persist()` ist korrigiert.

Die spätere Wiederaufnahme mit einer vorübergehend unsichtbaren, bereits bestätigten Ersatzautomation bleibt kritisch. Siehe K148.

## 5.5 K145 – Zentrale Bestätigung der Automationslöschung

**Datei:** `src/index.ts:7607–7626`

Die zentrale Löschfunktion verlangt nach einer erfolgreichen Delete-Antwort oder einer typisierten 404-Antwort jetzt eine gültige Automationsliste:

```ts
const listed = await automationListForDeletion();

if (!listed) {
  throw new Error(/* ... */);
}

if (listed.some((item) => automationIDOf(item) === automationID)) {
  throw new Error(/* ... */);
}
```

Damit profitieren auch folgende Aufrufstellen von der zusätzlichen Kontrolle:

- reguläre Deaktivierung und Entfernung;
- Save-Rollback;
- `newChat`-Rollback;
- Wiederherstellungsbereinigung;
- Startup-Recovery;
- direkte Agentenlöschung.

Der neue Test unter `tests/review30.test.ts:160–173` bestätigt den grundlegenden Deaktivierungsfall bei Delete-404 und weiterhin sichtbarer Automation.

Die kompensierenden Löschpfade unter `src/index.ts:9197–9249, 10568–10596, 10610–10634` erhalten bei einem geworfenen Bereinigungsfehler die betreffende Automation beziehungsweise deren Reparaturnachweis.

**Ergebnis:** Die zentrale Prüfung ist implementiert. Die übergeordnete Fehlerbehandlung von Save und `newChat` bleibt unvollständig.

---

# 6. Kritische Findings

## 🔴 K146 – Save und `newChat` können eine festgestellte widersprüchliche Automationslöschung nachträglich als erfolgreich behandeln

**Bezug:** K145, K138
**Datei:** `src/index.ts:7062–7093, 7607–7626, 8890–8969, 10422–10509`

### Problem

Die neue `deleteAutomation()`-Funktion erkennt eine weiterhin sichtbare Automation korrekt und wirft eine Ausnahme.

Der übergeordnete Catch-Block unterscheidet anschließend jedoch nicht zuverlässig zwischen einem technischen Delete-Fehler und einer bereits ausdrücklich festgestellten widersprüchlichen Löschbestätigung.

Unter Zeile 8932 wird erneut abgefragt:

```ts
const lookup = await queryAutomation(
  existing ?? record,
  oldAutomationID,
);
```

Bei `"present"` wird abgebrochen. Bei `"unknown"` bleibt ein Reparaturfall offen.

Ein anschließendes `"missing"` erlaubt dagegen die Fortsetzung der Transaktion.

### A. Delete-404 mit kurzzeitig leerer Folgeabfrage

Konkreter Ablauf:

1. Die ursprüngliche Automation A wird als aktiv bestätigt.
2. Die unmittelbare Löschprüfung bestätigt A.
3. Der Host beantwortet die Löschung mit einer typisierten 404-Antwort.
4. Die erste vollständige Liste enthält A weiterhin.
5. `deleteAutomation()` erkennt den Widerspruch und wirft unter Zeile 7624.
6. Der äußere Catch führt einen erneuten Lookup durch.
7. Globale Liste und ergänzende Verzeichnisliste sind vorübergehend leer.
8. `queryAutomation()` liefert `"missing"`.
9. Der Save wird fortgesetzt.
10. Bei Deaktivierung oder vollständiger Routinenentfernung entfällt die spätere Create-Baseline.

Die deaktivierte Routine kann damit ohne Automations-ID gespeichert werden, obwohl A weiterhin tatsächlich vorhanden ist.

### B. Ungültige Verifikation ohne eigenen Delete-Aufruf

Der neue Schutz bei `automationDeleteAttempted === false` besitzt einen weiteren Durchgang.

Unter Zeilen 8911–8921 wird zunächst `rawLookup` ausgeführt. Ergibt dieser `"present"`, läuft die Verarbeitung weiter.

Unter Zeile 8932 folgt ein zweiter Lookup.

Damit ist folgende Abfolge möglich:

| Schritt | Ergebnis |
|---|---|
| Ursprüngliche Prüfung | A aktiv |
| Unmittelbare Verifikation | Ungültig |
| Tatsächlicher Delete-Aufruf | Keiner |
| Erster Lookup im Catch | A vorhanden |
| Zweiter Lookup im Catch | A fehlt |
| Ergebnis | Verarbeitung kann fortgesetzt werden |

Der entsprechende `newChat`-Pfad besitzt unter Zeilen 10444–10499 dieselbe Struktur.

Eine fehlgeschlagene Verifikation kann dadurch trotz des fehlenden eigenen Löschaufrufs zu einer Umstellung führen.

### Testabdeckung

`tests/review30.test.ts:160–173` lässt die tatsächliche Automation durchgehend sichtbar. Die vorübergehend leere Folgeabfrage ist darin nicht enthalten.

### Fix

Die Löschfunktion sollte einen eindeutig auswertbaren Ergebniszustand liefern, beispielsweise:

- bestätigte Löschung;
- bereits vor dem Aufruf bestätigte Abwesenheit;
- technischer Fehler mit ungeklärtem Ausgang;
- ausdrücklicher Widerspruch durch weiterhin sichtbare ID.

Bei einer festgestellten widersprüchlichen Löschung muss der laufende Vorgang abbrechen.

Eine ungültige Verifikation ohne eigenen Delete-Aufruf muss ebenfalls unmittelbar abbrechen. Die zusätzlichen Lookups dürfen keine Freigabe zur Umstellung erzeugen.

### Erforderliche Regressionstests

- Delete-404, anschließend A sichtbar, danach beide Lookups leer.
- Erfolgreiche Delete-Antwort mit derselben widersprüchlichen Listenfolge.
- Deaktivierung und vollständige Routinenentfernung.
- Ungültige Verifikation, danach `"present"` und `"missing"`, ohne Delete-Aufruf.
- Entsprechende `newChat`-Varianten.

Zu prüfen sind die tatsächliche Host-Map, die Anzahl der Lösch- und Create-Aufrufe, der gespeicherte Agent und der Journalzustand.

---

## 🔴 K147 – Die zusätzliche Abwesenheitsliste innerhalb von `deleteAutomation()` kann eine sichtbare Ersatzautomation übergehen

**Bezug:** K145, K119, K129, K133
**Datei:** `src/index.ts:2838–2855, 3357–3435, 4171–4270, 7607–7626`

### Problem

Die Recovery eines bereits entfernten Agenten besitzt eine durchgehende Beobachtung für widersprüchliche Automationslisten und sichtbare Ersatzautomationen.

Dabei werden unter anderem gespeichert:

```ts
seen
lost
deleted
observedReplacement
```

Die neue zusätzliche Listenabfrage innerhalb von `deleteAutomation()` verwendet diese Beobachtungsdaten jedoch nicht.

Sie prüft ausschließlich, ob die gerade zu löschende Automations-ID noch vorhanden ist.

Andere Einträge der Liste werden anschließend verworfen.

### Konkreter Fehlerablauf

Ausgangszustand:

- Agent wurde bereits aus `agents.json` entfernt.
- Das Löschjournal enthält einen geplanten Löschschritt für A.
- Eine Ersatzautomation B ist mit eigener ID oder Marker und einer abweichenden Zielsession im Journal dokumentiert.
- Die zugehörigen Sessionlöschungen und Dateisicherungen stehen noch aus.

Die Host-Listen liefern:

| Abfrage | Sichtbare Automationen |
|---|---|
| Erste Prüfung des entfernten Agenten | A |
| Vorprüfung | A |
| Ausführungsliste | A |
| Neue interne Liste nach Löschung von A | **B** |
| Abschließende Liste | Leer |

A kann anhand der ursprünglichen, passenden Session und Routine korrekt gelöscht werden.

Die neue interne Liste enthält B. Weil A fehlt, gibt `deleteAutomation()` erfolgreich zurück.

B wird weder unter `recordDeletionAutomations()` noch unter `absentReplacementEvidence()` erfasst.

Die abschließende leere Liste kann dadurch als widerspruchsfrei gelten.

Unter Zeile 3434 folgt die Sessionbereinigung. Anschließend kann unter Zeile 4353 das Löschjournal einschließlich der Sicherung entfernt werden.

### Auswirkung

Eine tatsächlich beobachtete Ersatzautomation kann ihren Reparaturnachweis verlieren. Betroffene Sessions können bereinigt werden, obwohl eine aktive Ersatzautomation weiterhin existiert.

Der Fehler entsteht durch die zusätzliche interne Listenabfrage aus K145.

### Fix

Die gemeinsame Löschfunktion sollte die zur Bestätigung verwendete vollständige Liste an den Aufrufer zurückgeben oder eine geeignete Prüffunktion entgegennehmen.

Bei der Startup-Lösch-Recovery muss auch diese Liste vollständig ausgewertet werden:

- beobachtete IDs erfassen;
- die eigene bestätigte Löschung berücksichtigen;
- Ersatz-ID und Marker prüfen;
- Widersprüche dauerhaft für den aktuellen Durchlauf speichern;
- vor einer Sessionbereinigung bei jedem Ersatzkonflikt abbrechen.

### Regressionstest

Die K129-/K133-Fixtures um folgende Variante ergänzen:

- A und B mit unterschiedlichen Zielsession-IDs;
- B ausschließlich in der internen Löschbestätigung sichtbar;
- abschließende Liste leer;
- B in der tatsächlichen Host-Map weiterhin vorhanden.

Erwartung:

- keine Sessionlöschung;
- B weiterhin vorhanden;
- Journal und Sicherung erhalten;
- keine weitere Anlage;
- Reparaturfall nach anschließendem Neustart weiterhin nachvollziehbar.

---

## 🔴 K148 – Eine bereits bestätigte Ersatzautomation kann bei vorübergehend leeren Listen erneut angelegt werden

**Bezug:** K143, K144, K121
**Datei:** `src/index.ts:2928–2967, 3019–3109, 3519–3543, 3652–3709, 7703–7715, 8385–8435, 11540–11556`

### Problem

Der neue K144-Pfad schreibt eine erfolgreich erzeugte Ersatzautomation B mit ihrer tatsächlichen ID und dem Zustand `"confirmed"` in das Löschjournal.

Das ist für die Wiederherstellung nach fehlgeschlagener Agentenpersistierung wichtig.

Die anschließende Recovery behandelt das vorübergehende Fehlen dieser bereits bestätigten Ersatz-ID jedoch nicht zwingend als Konflikt.

Die Vorprüfung sucht unter Zeile 3020 nach B:

```ts
const candidate = automationData.find(
  (item) => automationIDOf(item) === journaledReplacementID,
);

if (candidate) {
  // prüfen
}
```

Fehlt der Kandidat vollständig, sind weitere Prüfungen und anschließend eine erneute Wiederherstellungsanlage möglich.

### Wesentliche Ursache

Auch die Markerklassifikation erzeugt bei einer dokumentierten ID ohne aktuell sichtbaren Marker-Treffer keinen Konflikt:

```ts
const recordedConflict =
  !!recorded &&
  (
    (ownMarkedNew.length === 1 &&
      automationIDOf(ownMarkedNew[0]) !== recorded) ||
    (matching.length === 1 &&
      automationIDOf(matching[0]) !== recorded)
  );
```

Bei null Treffern ergibt diese Bedingung `false`.

Unter Zeilen 3680–3687 wird die bereits dokumentierte Ersatz-ID zwar als `recordedID` übergeben. Die Liste der ausdrücklich ausgeschlossenen ursprünglichen IDs enthält dagegen im normalen Fall A.

### Konkreter Fehlerablauf

1. Agent besitzt A und Session S.
2. Die Löschung von A gelingt.
3. Eine spätere Sessionprüfung oder Dateiverschiebung schlägt fehl.
4. Der Cleanup-Rollback erzeugt erfolgreich B.
5. B wird mit ID, Marker und Zielsession im Löschjournal bestätigt.
6. Das Schreiben von `agents.json` schlägt fehl.
7. Der Prozess wird neu gestartet.
8. `agents.json` enthält weiterhin A.
9. Das Journal enthält B.
10. Die Vorprüfung, Ausführungsliste und erneute Baseline liefern vorübergehend leere Listen.
11. Die Recovery erreicht unter Zeile 3654 `recreateOldRoutineAutomation()`.
12. Der bisherige Marker wird durch einen neuen Erstellungsversuch ersetzt.
13. Eine weitere Automation C wird erzeugt.

Kein eigener Löschaufruf hat B zuvor entfernt.

Wenn B anschließend erneut sichtbar wird, können B und C gleichzeitig aktiv sein. Die Post-Create-Prüfung kann einen später sichtbaren Konflikt erkennen, die bereits erfolgte Doppelanlage bleibt dabei möglich.

### Bestehende Testabdeckung

`tests/review8.test.ts:292–352` prüft die erfolgreiche Übernahme einer nach Persistierungsfehler vorhandenen Ersatzautomation. Dort bleibt die Ersatzautomation beim Neustart sichtbar.

`tests/review25.test.ts:308–369` prüft eine geplante Ersatzanlage, die bei der erneuten Baseline sichtbar wird.

Der Fall einer bereits bestätigten, vorübergehend unsichtbaren Ersatz-ID ist dadurch nicht abgesichert.

### Fix

Die Recovery muss zwischen einem bislang ungeklärten Create-Versuch und einer bereits bestätigten Ersatzautomation unterscheiden.

Bei vorhandener bestätigter Ersatz-ID:

- keine neue Anlage während widersprüchlicher oder ungeklärter Sichtbarkeit;
- vorhandene ID, Marker und Baseline erhalten;
- erneute Bestätigung der bisherigen Ersatzautomation versuchen;
- eine tatsächlich notwendige weitere Ersatzanlage erst nach eindeutig geklärtem Ausgang zulassen.

Die bestehende Ersatz-ID muss außerdem bei jeder weiteren Create-Prüfung als relevante Transaktionsidentität berücksichtigt werden.

### Regressionstest

Einen echten K144-Fehlerzustand aufzeichnen:

- aktive A;
- erfolgreicher Delete;
- anschließender Cleanup-Fehler;
- erfolgreich bestätigte B;
- fehlgeschlagene Persistierung von B.

Danach beim Neustart mehrere vorübergehend leere Listen liefern, während B in der tatsächlichen Host-Map verbleibt.

Erwartung:

- keine Anlage von C;
- B bleibt eindeutig journalisiert;
- bei später wieder konsistenter Host-Auskunft wird B übernommen;
- nach zwei Neustarts genau eine aktive Automation;
- tatsächlich persistierte ID entspricht B;
- Journal nach bestätigter vollständiger Wiederherstellung entfernt.

---

# 7. Warnungen

## 🟠 W168 – Wiederherstellungen mit geänderter übriger Konfiguration bleiben blockierbar

**Status:** Weiterhin offen
**Datei:** `src/index.ts:6036–6059, 8481–8497, 8533–8541, 8802–8842, 9284–9303, 9482–9496`

Bei einem kombinierten Save mit geänderter Routine und geändertem Memory wird weiterhin `incompleteConfig: true` gesetzt.

Während der Wiederherstellung der alten Routine wird unter Zeile 8486 entfernt:

```ts
delete tx.finalState;
```

Ein vollständiger überprüfbarer Wiederherstellungs-Endzustand wird anschließend nicht aufgebaut.

Nach einem Prozessabbruch zwischen erfolgreicher Routinenwiederherstellung und abgeschlossener Memory-Rücknahme kann die Startup-Recovery das Memory erfolgreich zurückschreiben.

Danach greift weiterhin:

```ts
if (journal.incompleteConfig) {
  unresolvedJournals.push(journal);
  continue;
}
```

Der Agent kann dauerhaft gesperrt bleiben, obwohl die alte Routine und das alte Memory inzwischen wieder vollständig hergestellt sind.

**Fix:** Einen überprüfbaren Endzustand für die Rücknahme speichern, einschließlich tatsächlicher Ersatz-ID, Session, ursprünglicher Agentenkonfiguration, Memory und Skills. Nach bestätigter Wiederherstellung das Journal kontrolliert abschließen.

---

## 🟠 W169 – Ausführungsliste vor Team- und Sessionänderungen weiterhin unvollständig geprüft

**Status:** Weiterhin offen
**Datei:** `src/index.ts:2693–2699, 2838–2855, 3183–3189, 3277–3290, 3324–3336, 3384–3395`

Bei technischem Listenfehler liefert `automationListForDeletion()` weiterhin `null`.

Die Beobachtungsfunktion beendet sich dann sofort:

```ts
if (!observation || !data) return;
```

Die vorgezogene Prüfung kann somit ohne erkannten Konflikt beendet werden.

Danach sind weiterhin möglich:

- Wechsel des Team-Leads;
- Wiederherstellung von Session-Rechten;
- Titeländerungen;
- Änderung der Team-Instruktionen.

Auch eine unverändert sichtbare Automations-ID mit inzwischen abweichender Signatur wird durch die reine ID-Beobachtung nicht erkannt.

Die inhaltliche Bestätigung erfolgt erst im späteren Verarbeitungsteil.

**Fix:** Bei vorhandener Automationsarbeit die vollständige Ausführungsliste vor der ersten Team- oder Sessionmutation prüfen. Eine unbrauchbare Liste sowie Status-, Marker-, Eigentums- und Signaturkonflikte müssen den Durchlauf unmittelbar stoppen.

---

## 🟠 W170 – Technische Host-Fehler können den automatischen Wiederanlauf dauerhaft sperren

**Status:** Weiterhin offen; durch K145 zusätzlicher betroffener Pfad
**Datei:** `src/index.ts:6055–6059, 6529–6539, 8374–8384, 8519–8528, 8939–8957`

Technische Baseline-Fehler werden weiterhin als ungeklärter Ausgang behandelt und können zur dauerhaften Setzung von `incompleteConfig` führen.

Zusätzlich kann jetzt die neue Löschbestätigung dieses Verhalten auslösen:

1. A wird tatsächlich gelöscht.
2. Die interne Abwesenheitsliste schlägt technisch fehl.
3. Die anschließenden Lookups sind ebenfalls nicht verfügbar.
4. Das Journal erhält `incompleteConfig: true`.
5. `agents.json` verweist weiterhin auf A.
6. Beim nächsten Start ist der Host wieder erreichbar.
7. Das Journal wird wegen `incompleteConfig` übersprungen.

Die gespeicherte Routine kann als aktiviert erscheinen, obwohl keine ausführbare Automation vorhanden ist.

**Bestehende Tests:**

- `tests/review26.test.ts:313–330` erlaubt beim Neustart weiterhin null erzeugte Automationen.
- `tests/review27.test.ts:295–312` prüft Aktivierungskennzeichen und Prompt, jedoch keine ausführbare Host-Automation.

**Fix:** Vorübergehende Host-Fehler, unbekannte Create-/Delete-Ausgänge und tatsächlich unvollständige Agentenkonfiguration als getrennte Zustände behandeln.

Nach wiederhergestellter Host-Verfügbarkeit muss eine konsistente Recovery möglich sein.

---

## 🟠 W171 – Die vollständige Trennung der K113- und W137-Fehlerpfade fehlt weiterhin

**Status:** Teilweise bestätigt
**Dateien:** `tests/review23.test.ts:282–329`, `tests/review20.test.ts:626–648`, `src/index.ts:8374–8429`

Beim K113-Test wird weiterhin ein Fehler beim Schreiben von `session-repairs.json` vorbereitet. Ein konkreter Zähler für den tatsächlich fehlgeschlagenen Schreibversuch fehlt.

Die wiederholten Neustarts prüfen vor allem den Aktivierungszustand und die Existenz eines Routine-Reparaturfalls.

Weiterhin fehlen insbesondere:

- Bestätigung der tatsächlichen Eigentümer-ID;
- Vergleich der konkreten Transaktions-ID;
- Nachweis der ausbleibenden weiteren Automationsanlage;
- Bestätigung des tatsächlich ausgelösten Reparaturdateifehlers.

Der W137-Test beschreibt unter Zeile 644 weiterhin die Kompensation einer zwischenzeitlich angelegten Wiederherstellungssession.

Die aktuelle Reihenfolge führt den Baseline-Abruf vor `ensureSession()` aus. Bei dem injizierten Baseline-Fehler sollte daher bereits die Anlage dieser Session unterbleiben.

**Fix:** Die jeweiligen Host-Aufrufzähler ergänzen, tatsächliche IDs über die Neustarts vergleichen und den Testzweck an die aktuelle Reihenfolge anpassen.

---

## 🟠 W172 – Tiefe Fehlerketten und werfende Fehlerattribute bleiben ungeschützt

**Status:** Teilweise bestätigt
**Datei:** `src/index.ts:139–143, 7749–7789, 7829–7855, 7901–7924, 9018–9027`

Die Zyklenerkennung über `seen` ist weiterhin vorhanden.

Die Fehlerklassifikation traversiert `cause` allerdings rekursiv und ohne erkennbare Tiefenbegrenzung.

Weiterhin problematisch sind:

- sehr tiefe azyklische Ursachenketten;
- werfende Getter für `status`, `statusCode`, `code` oder `cause`;
- Fehlerobjekte mit fehlschlagender String-Konvertierung;
- unlesbare Eigenschaften einer Create-Antwort.

Beispielsweise kann der Zugriff auf eine tatsächlich vorhandene Eigenschaft selbst eine Ausnahme auslösen:

```ts
const error = Object.defineProperty(
  new Error("Hostfehler"),
  "status",
  {
    get() {
      throw new Error("Status nicht lesbar");
    },
  },
);
```

Die daraus entstandene Ausnahme trägt kein verlässliches `automationOutcomeUnknown`.

Nach einer bereits tatsächlich erzeugten Automation kann dadurch der gewöhnliche Rollback erreicht werden.

**Fix:** Begrenzte iterative Traversierung, abgesicherte Eigenschaftszugriffe und fehlertolerante Fehlerdarstellung. Jede Ausnahme während der Auswertung einer bereits angestoßenen Create-Operation muss zu einem ungeklärten Ausgang führen.

---

## 🟠 W173 – Fehlgeschlagene Automationslöschschritte können Agenten dauerhaft sperren

**Status:** Weiterhin offen
**Datei:** `src/index.ts:2923–2925, 4273–4286, 4371–4380, 5232–5244, 10806–10810, 11206–11230`

Die Recovery beendet sich weiterhin vor dem erneuten Abruf der Automationsliste:

```ts
if (
  intent.automationDeletes.some((step) => step.state === "failed")
) return false;
```

Dadurch können bereits vollständig erhaltene Agenten nach einem vorübergehenden Delete-Fehler dauerhaft gesperrt bleiben.

### Zusätzlicher Fall durch K145

Die direkte Agentenlöschung führt jetzt zwei aufeinanderfolgende vollständige Abwesenheitsprüfungen durch:

1. innerhalb von `deleteAutomation()` unter Zeile 7619;
2. anschließend unter Zeile 11208.

Wenn die erste Liste die Entfernung von A bestätigt und die zweite Liste technisch fehlschlägt, wird der Schritt als `"failed"` persistiert.

`automationDeleted` bleibt dabei `false`.

Damit wird die Wiederherstellung unter Zeile 11497 übersprungen, obwohl A bereits tatsächlich entfernt wurde.

Beim nächsten Start verhindert der allgemeine `"failed"`-Abbruch eine erneute Klassifikation.

### Bestehender Test

`tests/review16.test.ts:524–552` erwartet weiterhin eine Sperre über mehrere Neustarts und verweigerte Folge-RPCs. Der Test bildet inzwischen einen früheren Fehlerzeitpunkt ab als seine Beschreibung.

**Fix:** Fehlgeschlagene Schritte anhand des tatsächlichen Host-Zustands erneut klassifizieren. Bereits bestätigte Löschungen und anschließend fehlgeschlagene Zusatzprüfungen getrennt speichern. Eine vollständig bestätigte Rücknahme muss einen kontrollierten erneuten Löschversuch ermöglichen.

---

## 🟠 W174 – Memory-Rücknahmefelder bleiben unvollständig an die Journalherkunft gebunden

**Status:** Teilweise bestätigt
**Datei:** `src/index.ts:4890–4904, 5038–5055, 5147–5153, 5560–5578, 5942–6054`

K141 hat die Reihenfolge verbessert. Der vollständige neue Endzustand wird jetzt vor der Rücknahme geprüft.

Die anschließende Rücknahme bleibt jedoch möglich, wenn kein passender neuer Endzustand bestätigt wurde und die aktuelle Memory-Datei `memoryAfter` entspricht.

Vor der Mutation ist weiterhin keine vollständige Bestätigung erforderlich, dass der vorhandene Agent tatsächlich dem alten oder einem gültigen Wiederherstellungszustand der Transaktion entspricht.

Ein fehlender Zielagent verhindert die Memory-Rücknahme ebenfalls nicht grundsätzlich.

Zusätzlich liefert `readMemory()` bei fehlender Datei einen leeren String. Dadurch sind eine fehlende Datei und eine tatsächlich leere Datei für diesen Vergleich nicht unterscheidbar.

### Migration

Die bestehende Gleichwertigkeitsprüfung eines bereits vorhandenen Legacy-Migrationsziels unter Zeilen 5038–5055 berücksichtigt weiterhin weder `memoryRollbackPending` noch `memoryBefore` oder `memoryAfter`.

Auch die widersprüchliche Kombination aus `completed` und ausstehender Memory-Rücknahme wird vom Parser nicht ausdrücklich als Herkunftskonflikt erfasst.

**Fix:**

- Agenten- und Transaktionsbindung vor jeder automatischen Memory-Mutation bestätigen;
- fehlende und leere Dateien getrennt abbilden;
- neue Rücknahmefelder in den Migrationsvergleich aufnehmen;
- widersprüchliche Abschlusszustände zurückweisen;
- bei unklarer Zuordnung Memory und Journal unverändert erhalten.

---

## 🟠 W175 – `ENOENT` beim Dateistaging kann trotz weiterhin vorhandener Quelldatei als Erfolg behandelt werden

**Bezug:** K142
**Datei:** `src/index.ts:1951–1979, 11235–11254, 11708–11715, 12334–12346`

### Problem

Die gemeinsame Staging-Funktion behandelt `ENOENT` im Catch-Block pauschal als erfolgreichen Abschluss:

```ts
if (sourceStillThere && !backupThere) {
  intent.entries = intent.entries.filter(
    (item) => item !== entry,
  );
  await writeDeletionIntent(intent).catch(() => undefined);
}

if (errorCode(error) === "ENOENT") return;
```

`ENOENT` kann beim Verschieben auch durch einen zwischenzeitlich fehlenden Zielordner entstehen.

In diesem Fall kann die Quelldatei weiterhin vorhanden sein.

Der Code hat diesen Zustand durch `sourceStillThere && !backupThere` sogar bereits ausdrücklich festgestellt.

Anschließend wird der Journaleintrag entfernt und die Funktion gibt regulär zurück.

### Auswirkung

Die Agenten- oder Teamlöschung kann fortgesetzt und erfolgreich abgeschlossen werden, obwohl beispielsweise die ursprüngliche Memory-Datei oder das Skill-Verzeichnis am ursprünglichen Speicherort verblieben ist.

Das betrifft auch die neu zusammengeführte Rücknahme aus K142: Sie wird bei diesem Fall gar nicht erreicht.

### Fix

`ENOENT` ausschließlich bei eindeutig bestätigtem und zulässigem Abwesenheitszustand akzeptieren.

Wenn die Quelldatei noch existiert und keine Sicherung vorhanden ist, muss der Fehler an die gemeinsame Rücknahme weitergegeben werden.

Fehlgeschlagene Nachprüfungen sollten als ungeklärt behandelt werden.

### Regressionstest

Während `rename()` einen `ENOENT`-Fehler simulieren und die Quelldatei unverändert erhalten.

Varianten:

- Memory mit aktiver Routine;
- Custom-Skills;
- Teamverzeichnis;
- unmittelbare Teamlöschung.

Erwartung: Keine erfolgreiche Löschmeldung, solange der bestätigte Dateizustand aussteht.

---

# 8. Hinweise zu Tests und Dokumentation

## 🟡 H89 – W166 und W163 simulieren weiterhin keine erkannte typisierte Session-Abwesenheit

**Dateien:** `tests/review26.test.ts:460`, `tests/review25.test.ts:625`, `src/index.ts:162–185`

Die beiden beanstandeten Fehlertexte sind unverändert:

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

Beide Testmeldungen erfüllen diese Bedingung nicht.

**Fix:** Einen tatsächlich erkannten ressourcenspezifischen Fehler verwenden:

```ts
Object.assign(new Error("Session not found"), {
  status: 404,
});
```

Zusätzlich die entsprechende Teamvariante und die spätere konsistente Auflösung prüfen.

---

## 🟡 H90 – Die angeforderten zusätzlichen Regressionen fehlen weiterhin überwiegend

### Bewertung der neuen Review-30-Tests

| Test | Datei und Zeilen | Bewertung |
|---|---|---|
| K141 | `tests/review30.test.ts:110–158` | ✅ Positiver Startup-Endzustand mit zwei Ladezuständen |
| K145 | `tests/review30.test.ts:160–173` | ✅ Deaktivierung mit Delete-404 und durchgehend sichtbarer Automation |

Der K141-Test konstruiert sein Routine-Journal manuell.

Enthalten sind unter anderem:

- `memoryRollbackPending`;
- `memoryBefore`;
- `memoryAfter`;
- ein passender `finalState`;
- eine bereits vorhandene aktive Automation.

Das Journal enthält jedoch keinen tatsächlichen vorherigen Automationswechsel A → B, keinen Create-Marker, keine Baseline und kein durch die kombinierte Änderung gesetztes `incompleteConfig`.

Die geforderte Aufnahme eines echten Save-Zwischenstands fehlt.

### Abgleich mit der Checkliste des Neunundzwanzigstreviews

| Geforderter Nachweis | Stand |
|---|---|
| Bisherige 399 Tests zahlenmäßig erhalten | ✅ |
| K141 bestätigter Endzustand vor Memory-Rücknahme | ✅ |
| K141 echter Prozessabbruch nach `agents.json`-Write | ❌ |
| K141 neues Memory über zwei Neustarts | ✅ Synthetischer Zustand |
| K141 keine zusätzliche Automation nach Neustart | 🟠 Existenz geprüft, genaue Anzahl fehlt |
| K142 Memory-Staging-Fehler bei aktiver Routine | ❌ |
| K142 Skill-Staging-Fehler bei aktiver Routine | ❌ |
| K142 Teamdateifehler bei aktiver Routine | ❌ |
| K142 fehlgeschlagene Automationswiederherstellung | ❌ |
| K143 Wiedererscheinung vor der Cleanup-Ersatzanlage | ❌ |
| K143 Wiedererscheinung nach der Cleanup-Ersatzanlage | ❌ |
| K143 abweichende Zielsession oder Signatur | ❌ |
| K144 gescheiterte Persistierung im neuen Cleanup-Pfad | ❌ |
| K144 tatsächliche Ersatz-ID nach zwei Neustarts | ❌ |
| K145 Deaktivierung mit Delete-404 und sichtbarer A | ✅ |
| K145 vollständige Routinenentfernung | ❌ Gezielter Konflikttest fehlt |
| K145 erfolgreiche Delete-Antwort mit weiterhin aktiver A | ❌ |
| K145 fehlgeschlagene kompensierende Save-Löschung mit widersprüchlicher 404 | ❌ |
| K145 entsprechende `newChat`-Kombination | ❌ |
| K145 ungültige Verifikation ohne eigenen Löschaufruf | ❌ |
| W168 vollständiger Wiederherstellungs-Endzustand | ❌ |
| W169 vollständige Prüfung vor Host-Mutationen | ❌ |
| W170 tatsächlich ausführbare Automation nach Wiederanlauf | ❌ |
| W171 vollständige Auslösungs- und Eigentumsnachweise | ❌ |
| W172 tiefe und unbrauchbare Fehlerobjekte | ❌ |
| W173 kontrollierte Auflösung fehlgeschlagener Delete-Schritte | ❌ |
| W174 vollständiger Migrationsvergleich | ❌ |
| H89 typisierte Session-Abwesenheit bei Agent und Team | ❌ |
| H94 frühere K89-Neustarttiefe wiederhergestellt | ❌ |

Die vorhandenen älteren Tests decken einzelne benachbarte Abläufe ab:

- `tests/review7.test.ts:500–525` – fehlgeschlagene Sessionbereinigung mit aktiver Routine;
- `tests/review8.test.ts:292–352` – Ersatzautomation nach mehrfach fehlgeschlagener Persistierung im anderen Löschpfad;
- `tests/review9.test.ts:209–245` – fehlgeschlagene Sessionvormerkung und direkter erneuter Löschversuch;
- `tests/server.test.ts:2529–2556` – Memory-Staging-Fehler ohne aktive Routine.

Diese Tests bleiben wertvoll. Die zentralen neuen Kombinationen K142–K144 sind damit noch nicht hinreichend abgesichert.

---

## 🟡 H91 – Fortschrittsdokumentation weiterhin widersprüchlich

**Dateien:** `README.md:131–135`, `PLAN.md:229–243`, `STATUS.md:30, 83, 216–230`

### Bestätigt

- Neunundzwanzigstreview vorhanden und gestagt.
- Dreißigstreview als ausstehend dokumentiert.
- `STATUS.md:30` nennt korrekt 401 Tests in 33 Dateien.
- Zwei neue Review-30-Tests vorhanden.
- Keine vorzeitige Bootstrap-Freigabe dokumentiert.
- Desktop-Klicktest und W107 weiterhin offen ausgewiesen.

### Widersprüche

**1. Doppelte Einträge in PLAN**

`PLAN.md:233–234` dokumentiert das Achtundzwanzigstreview weiterhin zweimal.

**2. Fehlerhafte historische Testzahl für das Achtundzwanzigstreview**

`STATUS.md:220` enthält:

> 395/401 Tests in 33 Dateien grün

Die folgende Zeile 221 enthält den korrekten historischen Wert:

> 395/395 Tests in 31 Dateien grün

**3. Neue doppelte und widersprüchliche Einträge für das Neunundzwanzigstreview**

`STATUS.md:223` enthält:

> 399/401 Tests in 33 Dateien grün

Die folgende Zeile 224 enthält den korrekten historischen Wert:

> 399/399 Tests in 32 Dateien grün

**4. Veraltete ausstehende Bestätigungen**

Unter anderem `PLAN.md:229–232, 235` und `STATUS.md:217, 222` führen bereits durchgeführte Reviews weiterhin als ausstehend.

**5. Veraltetes Veröffentlichungsgate**

`PLAN.md:243` verlangt weiterhin ein bestätigtes Achtundzwanzigstreview.

**6. Veralteter nächster Schritt**

`STATUS.md:230` fordert weiterhin die Anforderung des Siebenundzwanzigstreviews.

**7. Überhöhter Umfang der Testabdeckung**

`README.md:135`, `PLAN.md:237` und `STATUS.md:225` beschreiben K141–K145 insgesamt als mit Review-30-Tests abgesichert.

Die aktuelle Review-30-Datei enthält ausschließlich Tests für K141 und K145.

**8. Aktuelle Testzahlen**

Die konkrete Zahl 401 konnte ich in `STATUS.md` bestätigen. In `README.md` und `PLAN.md` konnte ich sie nicht finden.

### Fix

- Historische Testzahlen unverändert beibehalten.
- Doppelte Fortschrittseinträge entfernen.
- Veröffentlichungsgate und nächsten Schritt aktualisieren.
- Zwischen implementierten und tatsächlich getesteten Korrekturen unterscheiden.
- Globale Ersetzungen historischer Testzahlen vermeiden.

---

## 🟡 H92 – Ältere Fehlerinjektionen und Neustart-Helfer treffen weiterhin unvollständig die vorgesehenen Zweige

### A. K123 – Ausführungslistenfehler

**Dateien:** `tests/review25.test.ts:434–499`, `src/index.ts:3133, 3361, 4333–4345`

Die zweite vorbereitete fehlerhafte Listenantwort trifft weiterhin die vorgelagerte Vorprüfung.

Der Fehler der eigentlichen Ausführungsliste wird damit nicht nachgewiesen.

### B. W158 – Offener Session-Reparaturpfad

**Datei:** `tests/review24.test.ts:571–595`

Weiterhin wird verwendet:

```ts
throw new Error("W158 Anlage kaputt");
```

Die aktuelle Klassifikation behandelt diesen Fehler als ungeklärten Create-Ausgang. Der ursprünglich beabsichtigte normale Rollback mit offenem Session-Reparaturfall wird dadurch nicht zuverlässig erreicht.

### C. Neuer Review-30-Neustart-Helfer

**Datei:** `tests/review30.test.ts:8–28, 70–78`

Der neue Helfer übernimmt das bekannte Problem aus Review 29.

Er befüllt eine `reservedByHarness`-Map, wertet deren gespeicherte Informationen beim Neustart jedoch nicht aus.

Außerdem übergibt `restartFrom()` nur ausgewählte Optionen an den neuen Harness.

Vorbereitete Host-Fehlerfolgen und weitere Zustände werden nicht allgemein weitergegeben.

**Fix:** Einen gemeinsamen Neustart-Helfer verwenden, der reservierte IDs, Sessions, Automationen, Host-Einstellungen und gezielte Fehlerfolgen vollständig übernimmt.

---

## 🟡 H93 – Der geänderte K135-Test erreicht den frühen K138-Abbruch

**Dateien:** `tests/review28.test.ts:203–224`, `tests/review29.test.ts:124–146`, `src/index.ts:7062–7093, 8892–8905`

Die aktuelle K135-Fehlerinjektion lautet:

```ts
if (calls === 1) return { data: [cloneHost(originalAuto)] };
if (calls === 2 || calls === 3) return { data: [] };

return { data: [cloneHost(originalAuto)] };
```

Damit erhält die anfängliche Prüfung A.

Die unmittelbare Verifikation erhält anschließend sowohl global als auch bei der ergänzenden Verzeichnisprüfung eine leere Liste.

Das Ergebnis ist `"missing"` bei zuvor aktiver Automation.

Die Transaktion bricht bereits unter Zeilen 8898–8905 ab.

Die im Testnamen beschriebene Wiedererscheinung bei der Baseline wird daher nicht gezielt erreicht.

Der vorhandene K138-Test prüft den frühen Abbruch einschließlich der tatsächlichen Host-Map bereits.

**Fix:** Beide Fälle getrennt prüfen:

1. Frühes Verschwinden ohne eigenen Delete-Aufruf.
2. Erfolgreich bestätigte Löschung und erneute Sichtbarkeit erst beim Baseline-Abruf.

Zusätzlich tatsächliche Delete-Aufrufe, Create-Aufrufe und die erreichte Abrufphase kontrollieren.

---

## 🟡 H94 – Frühere Recovery-Nachweise geänderter Reihenfolgetests fehlen weiterhin

**Dateien:** `tests/review7.test.ts:500–525, 629–654`, `tests/review9.test.ts:209–245`, `tests/review16.test.ts:524–604`, `tests/review17.test.ts:209–253`

Die betreffenden Dateien besitzen gegenüber dem Neunundzwanzigstreview unveränderte Blob-IDs.

### K89

Der aktuelle Test endet weiterhin mit:

```ts
expect(activeOrRestored.length).toBeLessThanOrEqual(1);
```

Damit ist auch ein Zustand mit null aktiven Automationen zulässig.

Die früher dokumentierten Neustartprüfungen einschließlich der gespeicherten Agentendatei und des tatsächlichen Automationsziels fehlen weiterhin.

### K86

Der Testname beschreibt weiterhin eine aktive Automation auf einer bereits gelöschten Session.

Die aktuelle Reihenfolge verhindert beim injizierten Automationslöschfehler bereits die anschließende Sessionlöschung.

Damit wird ein anderer Zustand geprüft.

### Review 7, Review 9 und Review 10

Einzelne Testbeschreibungen und Kommentare beziehen sich weiterhin auf die alte Reihenfolge.

Insbesondere der Review-9-Test prüft bei fehlgeschlagener Sessionvormerkung die Anzahl aktiver Automationen, jedoch keine vollständige Bindung der Ersatz-ID an den persistierten Agenten und die Zielsession.

**Fix:** Frühere Absturzzustände als explizite historische Journal-Fixtures erhalten und über tatsächliche Neustarts prüfen. Testnamen und Kommentare an die gegenwärtige Ausführungsreihenfolge anpassen.

Die Projektregel unter `AGENTS.md:24–26` bleibt hierfür relevant.

---

## 🟡 H95 – Der K131-Test trifft durch K145 inzwischen die Löschbestätigung statt der vorgesehenen Baseline-Fehler

**Dateien:** `tests/review27.test.ts:272–314`, `src/index.ts:7618–7625, 8906–8957, 8966–8976`

### Problem

Der Test setzt nach erfolgreicher tatsächlicher Löschung:

```ts
if (arg?.automationID === oldAuto) oldDeleted = true;
```

Anschließend schlägt jede weitere Listenabfrage fehl:

```ts
if (oldDeleted) {
  baselineErrorCount += 1;
  throw new Error("K131 Baseline technisch nicht erreichbar");
}
```

Seit K145 erfolgt die erste solche Listenabfrage bereits innerhalb von `deleteAutomation()`.

Danach versucht der Catch-Block einen erneuten Lookup. Dieser kann ebenfalls mehrere fehlgeschlagene Listenabfragen erzeugen.

Die Assertion:

```ts
expect(baselineErrorCount).toBeGreaterThanOrEqual(2);
```

kann dadurch erfüllt werden, bevor überhaupt die reguläre Baseline unter Zeile 8968 oder die Wiederherstellungs-Baseline erreicht wurde.

### Auswirkung

Der Test bleibt grün, obwohl der in seinem Namen beschriebene Ablauf mit zwei aufeinanderfolgenden Baseline-Fehlern nicht mehr ausgeführt wird.

Auch die anschließenden Neustartprüfungen kontrollieren weiterhin ausschließlich die gespeicherte Aktivierung und den Prompt.

### Fix

- Die Abwesenheitsbestätigung nach dem Delete ausdrücklich erfolgreich beantworten.
- Den Fehler gezielt beim nächsten regulären Baseline-Abruf auslösen.
- Den zweiten Fehler beim tatsächlichen Wiederherstellungsabruf auslösen.
- Beide Auslösungen getrennt bestätigen.
- Nach Wiederherstellung der Host-Verfügbarkeit die tatsächliche aktive Automation, ID, Zielsession und den Journalabschluss prüfen.

Den derzeit erreichten Fehler der Löschbestätigung als eigene zusätzliche Regression erhalten.

---

# 9. Sicherheit, CI und Host-Integration

## 9.1 Unveränderte Projektkomponenten

Gegenüber dem dokumentierten Vorreview besitzen unter anderem folgende Dateien identische Blob-IDs:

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

Keine Änderung an den dokumentierten Abhängigkeiten gegenüber dem Vorreview festgestellt.

## 9.2 CI-Konfiguration

**Datei:** `.github/workflows/ci.yml:5–51`

Erneut kontrolliert:

- Ausführung bei Pull Requests und Push auf `main`;
- lesende Repository-Berechtigungen;
- vollständige Git-Historie;
- Node.js 22;
- `npm ci`;
- Lint, Typecheck und Tests;
- Produktionsabhängigkeits-Audit;
- festgelegte Gitleaks-Version;
- SHA-256-Prüfung des heruntergeladenen Archivs;
- Secret-Scan über die Git-Historie.

Der tatsächliche GitHub-CI-Lauf steht weiterhin aus.

## 9.3 Pre-Commit-Hook

**Datei:** `scripts/githooks/pre-commit:1–16`

Der Hook ist im Index ausführbar gespeichert und verwendet weiterhin eine fehlerschließende Prüfung.

Bei fehlendem Gitleaks wird der Commit blockiert.

Ob der Hook lokal tatsächlich als aktiver Git-Hook eingerichtet ist, habe ich in diesem Durchlauf nicht unabhängig verifiziert.

## 9.4 Lokale Speicherung vollständiger Memory-Inhalte

**Datei:** `src/index.ts:4583–4591, 4680–4682, 5114–5122, 9395–9410`

Offene Routine-Journale können weiterhin vollständige frühere und beabsichtigte Memory-Inhalte enthalten.

Die Speicherung erfolgt über die lokale atomare Schreibfunktion.

Ich habe in den geprüften Änderungspfaden keinen Hinweis auf eine neue externe Übertragung dieser Memory-Inhalte festgestellt.

Die zusätzliche lokale Kopie sollte weiterhin ausdrücklich in der Betriebs- und Sicherungsdokumentation berücksichtigt werden:

- Speicherort;
- Zugriffsschutz;
- Lebensdauer;
- Verhalten bei fehlgeschlagener Journalbereinigung;
- Behandlung bei Backup und Wiederherstellung.

Die tatsächlichen Dateisystemberechtigungen im laufenden Plugin-Datenverzeichnis habe ich nicht geprüft.

## 9.5 Audit und Gitleaks

Der Auftraggeber meldet:

- Audit Exit 0;
- lokale Gitleaks-Scans ohne Funde;
- allgemeinen Git-Whitespace-Check sauber.

Meine entsprechenden unabhängigen Aufrufe beziehungsweise der Rohprotokollzugriff wurden durch das Berechtigungsprofil abgewiesen.

Die bestehenden Schutzregeln wurden unverändert beibehalten.

## 9.6 W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: weiterhin offen.**

Alle 17 Permission-Tests bestehen.

Eine unabhängige Bestätigung der tatsächlichen Secret-Matcher-Auswertung durch den laufenden OpenCode-Host liegt weiterhin nicht vor.

Offen bleiben insbesondere:

- Read-Zugriffe auf geschützte Dateien;
- Grep-Zugriffe mit verschachtelten Pfaden;
- relevante Env-Dateivarianten;
- tatsächliche Auswertung in beiden restriktiven Presets.

Die Dokumentation weist diese Prüfgrenze weiterhin aus.

## 9.7 Desktop-Test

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

Der tatsächliche Automationsmarker-Roundtrip und der reale Fehlervertrag der Create-, List- und Delete-Schnittstellen sind ebenfalls weiterhin nicht unabhängig bestätigt.

---

# 10. Checkliste für das Einunddreißigstreview

## Priorität 1 – Kritische Korrekturen

- [ ] **K146:** Festgestellte widersprüchliche Löschung bis zum Ende des jeweiligen Vorgangs verbindlich erhalten.
- [ ] **K146:** Keine Fortsetzung nach ungültiger Verifikation ohne eigenen Löschaufruf.
- [ ] **K146:** Delete-404 mit sichtbarer Automation und anschließend leeren globalen und verzeichnisbezogenen Listen testen.
- [ ] **K146:** Erfolgreiche Delete-Antwort mit derselben widersprüchlichen Folge testen.
- [ ] **K146:** Deaktivierung, vollständige Routinenentfernung, Save und `newChat` getrennt prüfen.
- [ ] **K147:** Interne Abwesenheitsliste in die vollständige Beobachtung der Lösch-Recovery einbeziehen.
- [ ] **K147:** Ersatzautomation ausschließlich während der internen Löschbestätigung sichtbar machen.
- [ ] **K147:** Unterschiedliche ursprüngliche und vorgesehene Ersatzsessions prüfen.
- [ ] **K147:** Session, Ersatzautomation, Journal und Sicherung bei Konflikt erhalten.
- [ ] **K148:** Bestätigte Ersatz-ID bei vorübergehend fehlender Sichtbarkeit schützen.
- [ ] **K148:** Wiederherstellungsversuch mit tatsächlich erzeugter und journalisierter B bei fehlgeschlagenem Agenten-Write aufzeichnen.
- [ ] **K148:** Bei mehreren leeren Listen keine C erzeugen.
- [ ] **K148:** Nach später konsistenter Auskunft B übernehmen und über zwei Neustarts bestätigen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W168 – Vollständigen Wiederherstellungs-Endzustand einschließlich Memory, Skills und Automations-ID aufbauen.
- [ ] W168 – Tatsächlichen kombinierten Save-Rollback vor Memory-Rücknahme erfassen und neu starten.
- [ ] W169 – Technische Listenfehler und inhaltliche Konflikte vor sämtlichen Team-/Session-Mutationen erkennen.
- [ ] W170 – Wiederholbare technische Host-Fehler von unvollständiger Agentenkonfiguration unterscheiden.
- [ ] W170 – Tatsächliche aktive Automation, ID-Zuordnung und Journalabschluss nach erfolgreichem Wiederanlauf prüfen.
- [ ] W171 – K113- und W137-Fehlerpfade mit expliziten Auslösungszählern und Eigentumsnachweisen absichern.
- [ ] W172 – Tiefe Fehlerketten, werfende Eigenschaften und unbrauchbare Fehlerdarstellungen sicher behandeln.
- [ ] W173 – Fehlgeschlagene Automationslöschschritte bei konsistent wiederhergestelltem Host-Zustand kontrolliert erneut prüfen.
- [ ] W173 – Fehler der zweiten Abwesenheitsprüfung nach bereits bestätigter Löschung absichern.
- [ ] W174 – Memory-Rücknahmeinformationen an vollständige Journalherkunft und Migrationsvergleich binden.
- [ ] W175 – `ENOENT` bei weiterhin vorhandener Staging-Quelle als Fehler behandeln.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] Alle aktuellen 401 Tests erhalten.
- [ ] K141 – Echten Save-Zwischenstand nach erfolgreichem `agents.json`-Write aufzeichnen.
- [ ] K141 – Marker, Baseline, `incompleteConfig` und tatsächlichen Wechsel A → B einschließen.
- [ ] K142 – Memory-, Skill- und Team-Staging-Fehler bei aktiver Routine prüfen.
- [ ] K143 – Wiedererscheinung vor und nach der tatsächlichen Cleanup-Ersatzanlage testen.
- [ ] K144 – Fehlgeschlagene Persistierung im neuen Cleanup-Rollback über zwei Neustarts prüfen.
- [ ] K145 – Kompensierende Save- und `newChat`-Löschungen mit widersprüchlicher 404 absichern.
- [ ] H89 – W166 und W163 mit tatsächlich erkanntem Session-Not-found-Fehler prüfen.
- [ ] H89 – Entsprechende Teamvariante ergänzen.
- [ ] H90 – Verbleibende Einzelpunkte aus Abschnitt 8 abarbeiten.
- [ ] H91 – Doppelte und widersprüchliche Einträge in PLAN und STATUS bereinigen.
- [ ] H91 – Historische Testzahlen korrekt erhalten.
- [ ] H91 – Veraltete nächste Schritte und Veröffentlichungsgates aktualisieren.
- [ ] H91 – README auf den tatsächlich getesteten Umfang begrenzen.
- [ ] H92 – K123 auf die tatsächliche Ausführungsliste ausrichten.
- [ ] H92 – W158 mit bestätigter Ablehnung und offenem Session-Reparaturfall absichern.
- [ ] H92 – Gemeinsamen Neustart-Helfer mit vollständiger Weitergabe reservierter IDs und Host-Fehlerfolgen verwenden.
- [ ] H93 – K135 tatsächlich bis zur Wiedererscheinung in der Baseline führen.
- [ ] H94 – Frühere K89-Neustartnachweise und historische K86-Zustände erhalten.
- [ ] H95 – K131 nach erfolgreicher Löschbestätigung gezielt beide Baseline-Fehler auslösen lassen.
- [ ] Zusätzliche lokale Speicherung vollständiger Memory-Inhalte dokumentieren.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check, Audit und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-24-dreissigstreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Freigabeentscheidung

| Gate | Ergebnis |
|---|---|
| Vollständig gestagter Bootstrap-Stand | ✅ |
| Quality-Chain | ✅ |
| 401 Tests in 33 Dateien | ✅ |
| Zweiter vollständiger Testlauf | ✅ |
| Bisherige 399 Tests zahlenmäßig erhalten | ✅ |
| Bisherige Regressionen vollständig inhaltlich erhalten | 🟠 Eingeschränkt |
| Zwei neue Review-30-Tests | ✅ |
| Projekt-Whitespace-Prüfung aller 114 Dateien | ✅ |
| Allgemeiner Git-Whitespace-Check | 🟡 Gemeldet |
| Audit | 🟡 Gemeldet |
| Lokale Gitleaks-Scans | 🟡 Gemeldet |
| K141 konkreter Startup-Memory-Fehler | ✅ |
| K142 regulärer Staging-Fehlerpfad | ✅ |
| K143 Übergabe ursprünglicher IDs | ✅ |
| K144 dauerhafte Ersatz-ID vor Persistierung | ✅ |
| K145 zentrale Löschabwesenheitsprüfung | ✅ |
| Durchgehender Schutz vor widersprüchlichen Löschungen | ❌ |
| Vollständige Beobachtung aller Recovery-Listen | ❌ |
| Schutz bestätigter Ersatzautomationen vor Doppelanlage | ❌ |
| Automatischer Wiederanlauf nach technischem Fehler | ❌ |
| Vollständige angeforderte Regressionen | ❌ |
| Widerspruchsfreie Fortschrittsdokumentation | ❌ |
| Tatsächliche Read/Grep-Host-Prüfung | ⚪ Offen |
| Vollständiger Desktop-Klicktest | ⚪ Offen |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

## Abschließendes Urteil

Die Korrekturen K141–K144 sind für die konkret beanstandeten Implementierungsfehler nachvollziehbar. K145 verbessert die zentrale Löschprüfung erheblich.

Die drei verbleibenden kritischen Freigabeblocker sind:

1. **K146:** Eine bereits festgestellte widersprüchliche Löschung kann durch nachfolgende leere Listen wieder als erfolgreich behandelt werden.
2. **K147:** Die zusätzliche interne Löschbestätigung kann eine tatsächlich sichtbare Ersatzautomation übergehen und anschließend eine destruktive Sessionbereinigung erlauben.
3. **K148:** Eine bereits bestätigte und dauerhaft journalisierte Ersatzautomation kann bei vorübergehend fehlender Sichtbarkeit durch eine weitere aktive Automation ergänzt werden.

Für die nächste Korrekturrunde empfehle ich insbesondere eine gemeinsame, durchgehend ausgewertete Zustandsverwaltung für Automationslöschungen und Wiederherstellungen. Jede relevante Host-Beobachtung sollte bis zum Abschluss der Transaktion verfügbar bleiben. Bereits bestätigte Ressourcenidentitäten müssen auch bei vorübergehend widersprüchlichen Listen geschützt bleiben.

**Gesamturteil: 🔴 Nachreview erforderlich.**

Die Bootstrap-Ausnahme für `main` sollte bis zur Behebung und unabhängigen Nachprüfung der kritischen und wichtigen Findings ungenutzt bleiben.

Ich habe keine Repository-Dateien verändert, keinen Commit erstellt, nichts gepusht und Gitleaks nicht selbst ausgeführt.
