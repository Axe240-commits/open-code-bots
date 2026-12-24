# Vierzehntreview – OpenCode Bots

**Datum:** 23.12.2026
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main` – Bootstrap, noch kein Commit
**Reviewer:** `bot-repo-reviewer-0sxab`
**Referenz:** `docs/reviews/2026-12-23-dreizehntreview.md`

## 1. Gesamturteil

**🔴 Nachreview erforderlich. Keine Freigabe für den Bootstrap-Commit.**

Die lokale Quality-Chain ist erfolgreich. Alle 270 automatisierten Tests bestehen. Die Änderungen beheben mehrere konkrete Fehler des Dreizehntreviews, insbesondere die verfrühte Skill-Synchronisation, die ursprüngliche Legacy-Migrationslücke und den Verlust des Reparaturnachweises bei einem unklaren Lead-Wechsel.

Bei der unabhängigen Prüfung der angrenzenden Ausführungspfade bleiben jedoch sechs kritische Findings bestehen.

| Schweregrad | Anzahl | Kennungen |
|---|---:|---|
| 🔴 Kritisch | 6 | K77–K82 |
| 🟠 Warnung | 5 | W108–W112 |
| 🟡 Hinweis | 4 | H50–H53 |

Die wesentlichen Blocker betreffen die Wiederherstellung nach fehlgeschlagenen Transaktionen, widersprüchliche Automations-Snapshots, unzureichend gebundene Lead-Journale sowie den Umgang mit fehlenden Eigentumsnachweisen.

Die nachfolgenden neuen Fehlerabläufe ergeben sich aus der statischen Prüfung der tatsächlichen Kontrollflüsse. Ich habe dafür keine zusätzlichen Testdateien angelegt.

---

## 2. Geprüfter Stand

### 2.1 Git-Arbeitsstand

Zu Beginn und nach Abschluss der Prüfung kontrolliert:

| Merkmal | Ergebnis |
|---|---|
| Git-Repository | ✅ |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 82 |
| Hinzugefügte Zeilen | 46.273 |
| Ungestagte Änderungen | Keine |
| Zusätzliche unversionierte Dateien | Keine |
| Dreizehntreview-Bericht | Vorhanden und gestagt |
| Vierzehntreview-Bericht | Noch abzulegen |

Wesentliche geprüfte Git-Blobs:

| Datei | Blob-ID, gekürzt |
|---|---|
| `src/index.ts` | `a555cd53c259` |
| `src/types.ts` | `ac959f41d206` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `src/shell-policy.ts` | `4cdbcce0180a` |
| `tests/harness.ts` | `a66789c1d315` |
| `tests/review8.test.ts` | `4f5b72823758` |
| `tests/review13.test.ts` | `82ebf5628f90` |
| `tests/review14.test.ts` | `9dd0aa705194` |
| `README.md` | `7a476f57251d` |
| `PLAN.md` | `480fc5570c8a` |
| `STATUS.md` | `25d5588765eb` |
| Dreizehntreview-Bericht | `882a5eaf7d89` |

Der geprüfte Stand ist über diese Objektkennungen und den vollständigen Git-Index identifizierbar. Ein Commit-Hash existiert noch nicht.

Gegenüber dem Dreizehntreview sind unter anderem die GUI-Implementierung, das Manifest, die Berechtigungs- und Shell-Policy, die Paketdateien, die CI-Konfiguration sowie die 18 SVG-Icons unverändert.

### 2.2 Unabhängig ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `git status --short --branch` | ✅ Vollständig gestagt |
| `git diff --stat` | ✅ Keine ungestagten Änderungen |
| `git diff --staged --shortstat` | ✅ 82 Dateien, 46.273 Zeilen |
| `git diff --staged --raw --abbrev=12` | ✅ Geprüft |
| `git log -5 --oneline` | Erwartungsgemäß keine Historie |
| `npm run check` | ✅ Erfolgreich |
| `oxlint src tests gui` | ✅ |
| `tsc --noEmit` | ✅ |
| `tsc -p gui/tsconfig.json --noEmit` | ✅ |
| Vitest innerhalb der Quality-Chain | ✅ 270/270 |
| Zusätzlicher Vitest-Lauf mit Dateiergebnissen | ✅ 270/270 |
| `npm run check:whitespace` | ✅ 82 Textdateien |
| `git diff --staged --check` | ⚠️ Berechtigungsprofil hat Ausführung abgewiesen |
| Historischer Git-Blob-Diff der geänderten Tests | ⚠️ Berechtigungsprofil hat Ausführung abgewiesen |

Der unabhängige Projekt-Whitespace-Check meldete:

```text
Staged whitespace check passed for 82 text file(s)
(0 binary file(s) skipped), including hidden and
extensionless files.
```

Der allgemeine Git-Whitespace-Check ist laut Hauptagent ebenfalls sauber. Eine eigenständige Bestätigung war in diesem Lauf nicht möglich.

### 2.3 Gitleaks und manuelle Prüfungen

| Prüfung | Ergebnis | Herkunft |
|---|---|---|
| `gitleaks dir . --redact --config .gitleaks.toml` | Ohne Funde | Hauptagent |
| `gitleaks git --pre-commit --staged --redact --config .gitleaks.toml` | Ohne Funde | Hauptagent |
| Allgemeiner Git-Whitespace-Check | Sauber | Hauptagent |
| Desktop-Panel nach Reload sichtbar | Bestätigt | Auftraggeber |
| Vollständiger Desktop-Klicktest | Offen | Auftraggeber |
| Tatsächliche Read/Grep-Host-Semantik | Offen | Auftraggeber und unabhängige Prüfung |
| GitHub-CI für Bootstrap-Commit | Noch nicht möglich | Kein Commit/Push |

Wie beauftragt habe ich **Gitleaks nicht selbst ausgeführt**. Der Zugriff auf das externe Scanprotokoll `/tmp/open-code-bots-review-15.raw.txt` wurde durch die Verzeichnisberechtigung abgewiesen.

---

## 3. Tests und Erhalt der bisherigen Abdeckung

### 3.1 Unabhängig bestätigte Testzahlen

Der zusätzliche Lauf mit `npx vitest run --reporter=default` ergab:

| Testdatei | Tests | Ergebnis |
|---|---:|---|
| `tests/server.test.ts` | 72 | ✅ |
| `tests/review7.test.ts` | 24 | ✅ |
| `tests/review8.test.ts` | 19 | ✅ |
| `tests/review9.test.ts` | 19 | ✅ |
| `tests/review10.test.ts` | 19 | ✅ |
| `tests/review11.test.ts` | 17 | ✅ |
| `tests/review12.test.ts` | 11 | ✅ |
| `tests/review13.test.ts` | 16 | ✅ |
| `tests/review14.test.ts` | 13 | ✅ |
| `tests/gui-plugin.test.ts` | 20 | ✅ |
| `tests/permissions.test.ts` | 17 | ✅ |
| `tests/helpers.test.ts` | 6 | ✅ |
| `tests/templates.test.ts` | 4 | ✅ |
| `tests/notifications.test.ts` | 4 | ✅ |
| `tests/avatars.test.ts` | 3 | ✅ |
| `tests/state.test.ts` | 3 | ✅ |
| `tests/isolation.test.ts` | 3 | ✅ |
| **Gesamt** | **270** | **✅** |

Vitest 5.1.2:

```text
Test Files  17 passed (17)
     Tests  270 passed (270)
```

Beide unabhängigen Testläufe waren erfolgreich.

### 3.2 Erhalt der bisherigen 257 Tests

**Zahlenmäßig bestätigt.**

- Die bisherigen 16 Testdateien besitzen weiterhin zusammen 257 Tests.
- Die neue Datei ergänzt 13 Tests.
- Die Suche nach üblichen Skip-, Only-, Todo- und vergleichbaren Markierungen ergab keine deaktivierten Tests.
- Die Änderungen am früheren Konflikttest in `tests/review8.test.ts:172–227` entsprechen der strengeren Anforderung aus K74.
- Die überarbeiteten Regressionstests aus Review 13 enthalten zusätzliche Kontrollen für Session-Zuordnungen, Instruktionen, ID-Reservierungen und Skill-Dateien.

Eine vollständige historische Bestätigung jeder einzelnen früheren Assertion ist aufgrund der abgewiesenen Git-Blob-Vergleiche nicht möglich. Ich habe die geänderten Testbereiche im aktuellen Stand fachlich geprüft.

### 3.3 Neue Regressionstests

| Fall | `tests/review14.test.ts` | Bewertung |
|---|---:|---|
| K70 – ausgelagerte Skills und Memory | 178–240 | ✅ |
| K71 – tatsächlich gespeicherte Teammitglieder | 242–333 | 🟠 Teilabdeckung |
| K72 – umgekehrte Datenabhängigkeit | 335–437 | ✅ Kernfall |
| K73 – Snapshot- und Eigentumsbindung | 439–529 | 🟠 Teilabdeckung |
| K74 – Konfliktprüfung vor Änderungen | 531–650 | 🟠 Teilabdeckung |
| H47 – mehrere aktive Treffer | 654–704 | ✅ |
| K75 – abweichendes Legacy-Migrationsziel | 706–760 | ✅ Kernfall |
| K76 – verlorene Lead-Wechsel-Antwort | 762–811 | ✅ Kernfall |
| W102 – Legacy-Namen aktiv/pausiert | 813–863 | ✅ |
| W103 – wiederhergestelltes Memory | 865–909 | ✅ Erfolgsfall |
| W104 – `done` und fehlende Zielsession | 911–928 | 🟠 Teilabdeckung |
| W105 – pausierte und abgeschlossene Treffer | 930–1001 | 🟠 Teilabdeckung |
| W106 – fehlender Teamchat und Journalbereinigung | 1003–1038 | ✅ Kernfall |

---

## 4. Abgleich mit dem Dreizehntreview

### 4.1 Kritische Befunde K70–K76

| Befund | Bewertung | Ergebnis der Nachprüfung |
|---|---|---|
| K70 | 🟠 Teilweise behoben | Reguläre Skill-Synchronisation wurde erfolgreich verschoben. Der negative Abschlussnachweis kann weiterhin umgangen werden; siehe K80. |
| K71 | 🟠 Teilweise behoben | Verwaiste Mitglieder bleiben zunächst erhalten. Lead und doppelte Mitgliedschaften werden weiterhin vor dem Vergleich normalisiert; siehe K77. |
| K72 | 🟠 Kernfall behoben | Die umgekehrte Abhängigkeit sowie die Startup-Sperren für Routine-Recovery und Delegationsbereinigung sind vorhanden. Weitere Schreibpfade bleiben offen; siehe W108. |
| K73 | 🟠 Teilweise behoben | Agenten-ID, ursprüngliche Automations-ID und Session-Snapshot werden strenger geprüft. Die Routinenkonfiguration selbst bleibt widersprüchlich verwendbar; siehe K78. |
| K74 | 🟠 Teilweise behoben | Geplante Automationskonflikte und mehrere Dateipaare werden besser vorgeprüft. Weitere Kombinationen sind offen; siehe K79. |
| K75 | 🟠 Kernfall behoben | `finalState` ist im Legacy-Vergleich ausgeschlossen. Der reguläre Abschlussabgleich besitzt weiterhin eine Ausweichmöglichkeit; siehe K80. |
| K76 | 🟠 Kernfall behoben | Dauerhafte Vormerkung, Reparaturanzeige und Neustartabgleich vorhanden. Bindung und Sperrwirkung reichen noch nicht aus; siehe K81. |

### 4.2 Warnungen W102–W107

| Befund | Bewertung | Ergebnis |
|---|---|---|
| W102 | ✅ | Hostname bestehender aktiver und pausierter Legacy-Routinen wird nach Zuordnungsprüfung übernommen. |
| W103 | 🟠 | Wiederhergestelltes Memory steht im erfolgreichen Fall bei Registrierung und Export bereit. Lesefehler werden teilweise verschluckt; siehe W110. |
| W104 | 🔴 | `done` und fehlende Listentreffer sind verbessert. Fehlender Eigentumsnachweis kann weiterhin zur Löschung führen; siehe K82. |
| W105 | 🟠 | `paused` und `done` werden bei der Signatursuche ausgeschlossen. Fehlender Status wird weiterhin als aktiv behandelt; siehe W109. |
| W106 | 🟠 | Der ursprünglich beschriebene Fall funktioniert. Eine weitere zeitliche Variante bleibt offen; siehe W111. |
| W107 | ⬜ | Tatsächliche Read/Grep-Matcher-Semantik weiterhin unbestätigt; Dokumentationsgrenze korrekt. |

### 4.3 Hinweise H46–H49

| Befund | Bewertung | Ergebnis |
|---|---|---|
| H46 | ✅ | K62 verwendet konsistente Team-IDs; K65 besitzt abgestimmte Zielsession und eine positive Kontrolle. |
| H47 | ✅ | Mehrdeutigkeit wird ohne `incompleteConfig` geprüft; die alte K67-Automations-ID wird reserviert und die Ersatz-ID verglichen. |
| H48 | 🟠 | Instruktionen, W99-Neustart und W100-Skill-Kontrollen verbessert. Die allgemeine Übernahme optionaler Host-Felder und alter IDs bleibt lückenhaft. |
| H49 | 🟠 | Offener Review- und Desktop-Status korrekt dokumentiert. Mehrere technische Garantien sind weiterhin zu umfassend formuliert. |

---

# 5. Kritische Findings

## 🔴 K77 – Team-Endzustände werden weiterhin vor dem Vergleich normalisiert

**Bezug:** K71, K65
**Datei:** `src/index.ts:1256–1281, 2921–2951, 2996–3008, 3846–3875, 6890–6897`

Die geänderte Startreihenfolge ist grundsätzlich richtig:

```ts
await loadTeams(true);
await recoverDeletionIntents();
await loadRecords();
await reconcileDeletionIntents();
```

`loadTeams(true)` verhindert die vorzeitige Entfernung unbekannter Mitglieds-IDs. Andere Normalisierungen bleiben jedoch aktiv:

```ts
const memberIDs = Array.isArray(input.memberIDs)
  ? Array.from(new Set(input.memberIDs.map(...)))
  : [];

const leadID =
  typeof input.leadID === "string" && memberIDs.includes(input.leadID)
    ? input.leadID
    : (memberIDs[0] ?? null);
```

### Konkreter Fehlerablauf

1. Agent A wurde gelöscht.
2. Laut Löschjournal besaß das Team ursprünglich die Mitglieder A und B mit Lead A.
3. Der erwartete Endzustand ist Mitglied B mit Lead B.
4. Die gespeicherte `teams.json` enthält:

```json
{
  "memberIDs": ["b"],
  "leadID": "a"
}
```

5. Der Validator akzeptiert die syntaktisch gültige Lead-ID.
6. `loadTeams(true)` ersetzt den tatsächlich gespeicherten Lead A durch B.
7. `teamMatchesCommittedAgentDeletion()` erkennt den normalisierten Zustand als korrekt.
8. Die Recovery darf die Automation löschen und anschließend Sicherung und Journal entfernen.

Die weiterhin fehlerhafte gespeicherte Teamdefinition wird dadurch als bestätigter Endzustand behandelt.

Dasselbe Grundproblem besteht bei doppelten Mitglieds-IDs. Außerdem vergleicht `teamMatchesCommittedAgentDeletion()` das `sessionDirectory` nicht.

**Auswirkung:** Der letzte Wiederherstellungsnachweis kann entfernt werden, obwohl der persistierte Teamzustand der Transaktion widerspricht.

**Fix:** Für die Wiederherstellungsprüfung eine separat validierte, unveränderte Darstellung der gespeicherten Teamdaten verwenden. Mitgliedsduplikate, Lead-Zuordnung und Session-Verzeichnis vor jeder Normalisierung prüfen.

**Regression:**

- Richtige Mitglieder, aber alter Lead.
- Richtiger Lead mit doppelt eingetragenem Mitglied.
- Richtige Session-ID mit abweichendem Session-Verzeichnis.
- Positiver Kontrollfall mit vollständig übereinstimmenden Daten.
- Originaljournal, Sicherung und Host-Ressourcen über zwei Neustarts vergleichen.

---

## 🔴 K78 – Widersprüchliche Routinenkonfiguration kann eine neue Automation erzeugen

**Bezug:** K73, K63
**Datei:** `src/index.ts:1647–1669, 1935–1957, 2323–2337, 2523–2575, 2648–2669, 5921–5949`

Die neue Bindungsprüfung vergleicht bei vorhandenem Agenten- und ursprünglichem Automations-Snapshot:

- Automations-ID,
- Session-ID,
- Session-Verzeichnis,
- Session-Historie.

Ein vollständiger Vergleich der eigentlichen Routinenkonfiguration fehlt.

Bei `agentRecordMatchesDeletion()` wird stattdessen eine Menge mehrerer erlaubter Konfigurationen aufgebaut:

```ts
const allowedRoutines = new Set<string>([
  normalizeRoutine(snap.routine),
]);

if (intent.replacement?.routine)
  allowedRoutines.add(normalizeRoutine(intent.replacement.routine));

if (intent.oldAutomationSnapshot?.routine)
  allowedRoutines.add(normalizeRoutine(intent.oldAutomationSnapshot.routine));
```

Die spätere Wiederherstellung bevorzugt:

```ts
const desiredRoutine =
  intent.replacement?.routine ??
  intent.oldAutomationSnapshot?.routine ??
  record.routine;
```

### Konkreter Fehlerablauf

- Der gespeicherte Agent und `agentSnapshot` enthalten Routine A.
- `oldAutomationSnapshot` enthält dieselbe Automations-ID und dieselbe Session, aber einen anderen Prompt oder Trigger.
- Die ursprüngliche Automation ist bestätigt gelöscht.
- Es gibt keine weitere aktive Automation.

Die Bindungsprüfung akzeptiert die übereinstimmenden IDs und Sessions. Der gespeicherte Agent passt zu einem Eintrag der erlaubten Konfigurationsmenge.

Anschließend kann `recreateOldRoutineAutomation()` die abweichende Routine aus `oldAutomationSnapshot` anlegen und `persist()` diese im Agentendatensatz übernehmen.

**Auswirkung:** Eine beschädigte Transaktionsbeschreibung kann zur Erzeugung und Aktivierung einer abweichenden automatisierten Aufgabe führen.

Eine zusätzliche Lücke besteht zwischen `replacementSnapshot` und `replacement.snapshot`: Beide können widersprüchliche Session-Daten enthalten, ohne dass der Parser ihre Gleichheit generell verlangt.

**Fix:**

- Ursprüngliche Routine in beiden ursprünglichen Snapshots vollständig vergleichen.
- `enabled`, Prompt, Trigger einschließlich Zeitzone, Name und bestätigten Automationsnamen berücksichtigen.
- Ersatzroutine ausschließlich als zulässige Wiederherstellung der bestätigten ursprünglichen Konfiguration akzeptieren.
- Doppelt vorhandene Ersatz-Snapshots auf widerspruchsfreie Session-Daten prüfen.
- Unvollständige Legacy-Daten nur über ausdrücklich definierte Kompatibilitätsregeln ergänzen.

**Regression:** Bei identischen IDs ausschließlich Prompt, Trigger, Zeitzone, Automationsname oder Ersatz-Session variieren. Keine Anlage, keine Persistierung und keine Journalbereinigung zulassen.

---

## 🔴 K79 – Die Lösch-Recovery prüft weiterhin einzelne Konflikte erst nach Host-Änderungen

**Bezug:** K74, K66
**Datei:** `src/index.ts:1119–1129, 1883–1945, 2063–2085, 2152–2254, 2257–2302, 2449–2485, 2996–3009`

Die neuen Vorprüfungen decken den direkt gemeldeten K74-Fall besser ab. Zwei weitere Fälle bleiben offen.

### Fall A – Fehlende geplante Automation löst erst nach dem Handoff eine Konfliktprüfung aus

Die Vorprüfung bestimmt den Wiederherstellungsbedarf mit:

```ts
const needsRestore = intent.automationDeletes.some(
  (step) => step.state === "confirmed",
);
```

Fehlt eine lediglich geplante Automation bereits beim Host, führt die Vorprüfung ohne vorhandenen Ersatz-Snapshot zu:

```ts
if (!needsRestore && !hasReplacement) return true;
```

Der Ausführungspfad behandelt dieselbe Konstellation anschließend anders:

```ts
step.state = "confirmed";
deletedAutomationRequiresRestore = true;
```

Bis zu diesem Zeitpunkt können jedoch bereits:

- Lead-Wechsel zurückgenommen,
- Session-Berechtigungen geändert,
- Titel zurückgesetzt,
- Instruktionen verändert

worden sein.

Erst die anschließende Konfliktsuche kann eine weitere aktive widersprüchliche Automation feststellen.

Auch Automationsschritte im Zustand `failed` werden bei der Vorprüfung übersprungen und im Ausführungspfad erneut fachlich bewertet.

### Fall B – Fehlende Dateipaarprüfung bei bereits entferntem Ziel

`preflightAbsentDeletionSteps()` prüft Automationen und Sessions. Die Dateipaare aus `intent.entries` werden hier nicht geprüft.

Somit kann bei einem entfernten Agenten gleichzeitig Folgendes vorhanden sein:

```text
memory/<agent>.md
deletion-trash/<tx>/memory/<agent>.md
```

Die Recovery kann trotzdem die geplanten Host-Löschungen durchführen. Anschließend löscht `clearDeletionIntent()` das gesamte Sicherungsverzeichnis rekursiv.

Der widersprüchliche lokale Zustand bleibt ungeklärt, die Sicherung ist verloren.

**Fix:**

1. Geplante, bestätigte und fehlgeschlagene Automationsschritte bereits während der Vorprüfung anhand des tatsächlichen Host-Zustands klassifizieren.
2. Den daraus abgeleiteten Wiederherstellungsbedarf für die vollständige Konfliktprüfung verwenden.
3. Auch beim entfernten Ziel die Dateizustände vor Host-Mutationen prüfen.
4. Bereits erfolgreich entfernte Sicherungen nach einem isolierten Journalbereinigungsfehler dabei weiterhin als legitimen, gesonderten Zustand behandeln.

**Regression:**

- Geplante, inzwischen fehlende Automation plus konkurrierende aktive Automation und bestätigter Handoff.
- Fehlgeschlagener Automationsschritt plus widersprüchliche Live-Konfiguration.
- Entfernter Agent mit gleichzeitig vorhandener Quelle und Sicherung.
- Erfolgreiche Sicherungsentfernung mit anschließend fehlgeschlagener Journalentfernung als positive Kontrolle.

---

## 🔴 K80 – Fehlgeschlagener `finalState`-Nachweis kann durch die reguläre Recovery umgangen werden

**Bezug:** K70, K75, W100
**Datei:** `src/index.ts:3417–3443, 4380–4474, 4612–4649, 5105–5133, 6269–6309, 6898–6899`

Der Legacy-Migrationsschutz wurde korrekt ergänzt:

```ts
existingJournal.finalState === undefined
```

Die tatsächliche Prüfung der Skill-Dateien erfolgt außerdem vor der regulären Startup-Synchronisation.

Das verbleibende Problem ist der Kontrollfluss nach einem negativen Abschlussnachweis.

Bei erfolgreich verifiziertem Endzustand wird das Journal abgeschlossen. Schlägt die Verifikation fehl, folgt:

```ts
if (journal.incompleteConfig) {
  unresolvedJournals.push(journal);
  continue;
}
```

Ohne `incompleteConfig` läuft die reguläre Routine-Recovery weiter.

Ein späterer Vergleich über `recordMatchesJournalState()` berücksichtigt lediglich Name, Session-Snapshot und ausgewählte Routinenfelder. Memory und Skill-Dateien sind dort kein Bestandteil des Vergleichs.

Bei `matchesNew` kann anschließend ausgeführt werden:

```ts
await completeRoutineJournal(journal);
```

### Konkreter Fehlerablauf

1. Ein Agent besitzt bereits einen eigenen Skill.
2. Eine reine Routinenänderung wird erfolgreich persistiert.
3. Abschlussmarkierung und Journalentfernung schlagen fehl.
4. Die übrige Agentenkonfiguration wurde nicht geändert. `incompleteConfig` fehlt daher.
5. Die Skill-Datei fehlt beim nächsten Start oder enthält abweichenden Inhalt.
6. Die `finalState`-Verifikation erkennt die Abweichung.
7. Die reguläre Recovery erkennt trotzdem den neuen Routinenzustand.
8. Das Journal wird entfernt.
9. `syncStoredSkillFiles()` kann die abweichende Skill-Datei anschließend überschreiben.

Der neue W100-Test deckt diese Konstellation nicht ab. Er setzt durch die zusätzliche Memory-Änderung ausdrücklich `incompleteConfig: true`.

Darüber hinaus vergleicht `routinesEqual()` den bestätigten `automationName` nicht. Die erfolgreiche `finalState`-Verifikation verlangt auch keinen ausdrücklich aktiven Automationsstatus.

**Auswirkung:** Der letzte Reparaturnachweis kann trotz einer erkannten Abweichung verloren gehen. Eine abweichende Datei kann anschließend automatisch überschrieben werden.

**Fix:** Zwischen einem noch nicht erreichten vorgesehenen Endzustand und einem bereits übernommenen, aber widersprüchlichen Endzustand unterscheiden. Bei einem tatsächlich zum neuen Datensatz passenden Zustand mit fehlgeschlagenem Abschlussnachweis den Reparaturfall erhalten und die Synchronisation sperren. Die reguläre Wiederherstellung eines noch vorhandenen alten Zustands muss weiterhin möglich bleiben.

**Regression:** W100 mit unverändertem Memory und unveränderten vorhandenen Skills wiederholen, sodass `incompleteConfig` fehlt. Fehlende Skill-Datei, abweichender Inhalt, falscher Memory-Hash und abweichender Automationsstatus jeweils einzeln prüfen.

---

## 🔴 K81 – Lead-Journale sind unzureichend an den gespeicherten Teamzustand gebunden

**Bezug:** K76
**Datei:** `src/index.ts:570–605, 640–696, 953–981, 3735–3767, 6893–6897, 7940–7979, 8179–8205`

Die Vormerkung vor `switchAgent()` und die Behandlung einer verlorenen Antwort sind im getesteten Kernfall deutlich verbessert.

Beim Neustart fehlt jedoch eine vollständige Bindung an die tatsächlich gespeicherte Teamdefinition.

### Fall A – Abweichende Team-Session

`reconcileTeamLeadJournals()` prüft die technische Team-Metadatenzuordnung. Eine ausdrückliche Prüfung auf

```ts
team.sessionID === entry.sessionID
```

fehlt.

`isTeamOwnSession()` verhindert die Zuordnung zu einer anderen Ressource, schließt aber eine frühere, inzwischen durch eine andere Session ersetzte Session desselben Teams nicht aus.

Dadurch kann ein altes Lead-Journal einen inzwischen nicht mehr verwendeten Teamchat verändern und anschließend geschlossen werden.

### Fall B – Dritter gespeicherter Lead

Bei einem Journal A → B, einem tatsächlich gespeicherten Lead C und einem Host-Lead B genügt für den Rückwechsel:

```ts
if (!team || !team.memberIDs.includes(entry.fromLeadId)) continue;
```

Ist A weiterhin Mitglied, kann die Recovery den Host auf A umstellen, obwohl der gespeicherte Lead C ist.

Anschließend wird das Journal nach bestätigtem Rückwechsel entfernt.

Umgekehrt kann bei aktuellem Host-Lead A das Journal bereits in Zeile 671 geschlossen werden, obwohl der gespeicherte Lead ebenfalls C ist oder das Team fehlt.

### Fall C – Indirekte Teamänderung durch Agentenlöschung

`assertNoOpenDeletionForTeam()` berücksichtigt Lead-Journale.

Der Agentenlöschpfad verwendet dagegen:

```ts
await assertNoOpenJournal(record.id);
```

Diese Funktion prüft Routine- und Löschjournale. Sie prüft keine offenen Lead-Journale der betroffenen Teams.

Die anschließend verwendeten `withTeamResourceLocks()` koordinieren Board- und Nachrichtendateien. Sie ersetzen keine fachliche Reparatursperre.

Ein Agent kann daher im Umfeld eines offenen Lead-Wechsels entfernt werden. Dabei kann dieselbe Team-Session nochmals umgestellt oder gelöscht werden.

**Fix:**

- Team-Existenz, gespeicherte Session-ID, tatsächliche Mitgliedschaft und gespeicherten Lead gemeinsam prüfen.
- Nur einen eindeutigen alten oder neuen Transaktionszustand automatisch abgleichen.
- Bei drittem Lead, ersetzter Session oder unbekannter Datenbasis den Reparaturfall erhalten.
- Vor der Agentenlöschung sämtliche betroffenen Teams auf offene Lead-Journale prüfen.
- Überschneidungen zwischen Lösch- und Lead-Journalen bereits vor der jeweiligen Startup-Mutation erkennen.

**Regression:** Tatsächlich entstandenes Lead-Journal mit ersetzter Session, drittem Lead, fehlendem Team, fehlgeschlagenem Neustart-Rückwechsel und direkter Agentenlöschung kombinieren.

---

## 🔴 K82 – Reguläre Automationslöschung kann weiterhin ohne bestätigte Zielsession erfolgen

**Bezug:** W104, K73
**Datei:** `src/index.ts:1852–1877, 5784–5813, 6250–6264, 6355–6359, 7478–7492, 7659–7663, 8547–8578`

Die Unterscheidung zwischen `active`, `paused` und `done` in `automationPauseState()` wurde verbessert.

Die Eigentumsprüfung bleibt bei fehlender Zielsession jedoch unvollständig:

```ts
if (checked.exists && !isAgentOwnSession(...)) {
  return "unknown";
}
```

Wenn die Session fehlt, kann die Funktion weiterhin `"active"` liefern.

Im regulären Löschpfad wird anschließend ausdrücklich akzeptiert:

```ts
sessionChecked.exists
  ? isAgentOwnSession(...)
  : record.sessionID === null ||
    intent.deletedSessions.includes(targetSession)
```

### Konkreter Fehlerablauf

- Der gespeicherte Agent besitzt eine aktive Routine und eine Automations-ID.
- `record.sessionID` ist `null`.
- Die Automation verweist auf eine inzwischen fehlende Session.
- Die übrige Routinenkonfiguration stimmt überein.
- Für diese Zielsession existiert kein explizit bestätigter Löschschritt.

Die erste Prüfung lässt den Zustand passieren. Die abschließende Prüfung akzeptiert die fehlende Session wegen `record.sessionID === null`.

Die Automation kann gelöscht werden, obwohl kein unabhängiger Eigentumsnachweis für das tatsächliche Ziel vorliegt.

Auch bei `saveAgent()` und `newChatInternal()` erfolgt die eigentliche Automationslöschung nach der früheren Vorprüfung ohne erneute gemeinsame Zuordnungsprüfung unmittelbar vor dem Host-Aufruf.

**Fix:**

Eine gemeinsame verbindliche Prüfung für reguläre Löschungen, Routinenänderungen und Wiederherstellungen verwenden:

- korrekte Automations-ID,
- explizites Prompt-Ziel,
- vollständige Konfiguration,
- bestätigter Status,
- vorhandene eindeutig eigene Session oder ein ausdrücklich bestätigter, zu dieser Session gehöriger Löschschritt.

`record.sessionID === null` darf allein keinen Eigentumsnachweis ersetzen.

**Regression:** Fehlende Session mit fehlender gespeicherter Session-ID und fehlendem Journalnachweis muss blockieren. Der bereits vorhandene positive Fall mit explizit journalisierter Session-Entfernung muss weiterhin funktionieren.

---

# 6. Warnungen

## 🟠 W108 – Datenbestandssperren werden nicht vor allen externen Änderungen angewandt

**Bezug:** K72
**Datei:** `src/index.ts:1075–1077, 3242–3257, 3696–3733, 4073–4081, 6890–6901, 6911–6946, 7064–7105, 8751–8772, 9430–9476`

Die umgekehrte Datenabhängigkeit wurde in `assertNoUnknownDeletionBase()` ergänzt. Der ursprünglich gemeldete Fehler bei Agentenneuanlage und Delegationsbereinigung ist damit im Kern behoben.

Weitere Mutationspfade verwenden die beiden Sperren jedoch nicht durchgängig.

Beispiele:

- automatische Aktualisierung von Agenten- und Teamchat-Titeln beim Start,
- `reconcileTeamLeadJournals()`,
- `setMemory` und das Memory-Tool,
- `setTeamBoard`,
- `teamSession` und `runTeam`,
- das Delegationswerkzeug.

Der neue K72-Test prüft unter anderem die Existenz der Delegationssession und das Ausbleiben einer Agentendatei. Eine bereits erfolgte Titeländerung der übergebenen Team-Session wird dadurch nicht erkannt.

**Fix:** Die erforderlichen Datenabhängigkeiten vor den jeweiligen externen Änderungen zentral prüfen. Bei unbekannter Grundlage insbesondere automatische Titeländerungen und Lead-Kompensationen zurückstellen. Wenn unabhängige lokale Änderungen ausdrücklich zulässig bleiben sollen, diese Ausnahme dokumentieren und testen.

---

## 🟠 W109 – Fehlende Automationsstatus werden weiterhin als aktiv interpretiert

**Bezug:** W104, W105
**Datei:** `src/index.ts:1856, 2007, 2411, 2441, 4492, 5208, 5267, 5711, 5757`

Mehrere Pfade verwenden weiterhin:

```ts
String(item.status ?? "active") === "active"
```

Dadurch werden fehlende oder auf `null` gesetzte Statuswerte als bestätigte Aktivität behandelt.

Das betrifft unter anderem:

- Lösch-Recovery,
- Auswahl von Ersatzautomationen,
- automatische Signatursuche,
- Nachsuche nach verlorener Create-Antwort,
- Legacy-Namensübernahme.

`automationPauseState()` verwendet dagegen bereits einen unbekannten Zustand als sichere Voreinstellung.

**Fix:** Für mutierende und wiederherstellende Pfade ausdrücklich `status === "active"` verlangen. Fehlende, ungültige und unbekannte Werte als unbestätigt behandeln.

**Regression:** Einzelne passende Automationen mit fehlendem Status, `null` und unbekanntem Status ergänzen.

---

## 🟠 W110 – Lesefehler nach Memory-Wiederherstellung werden verschluckt

**Bezug:** W103
**Datei:** `src/index.ts:3030–3040, 3073, 4041–4058, 5017–5018, 6949–6958, 8891–8895`

Nach der Dateiwiederherstellung wird das Memory erneut gelesen:

```ts
await readMemory(intent.id, true).catch(() => undefined);
```

Der spätere Journalabschluss ist nicht vom Erfolg dieses Lesens abhängig.

Ist das Memory vor der Wiederherstellung noch ausgelagert, kann bereits ein leerer Wert im Cache vorhanden sein. Schlägt das erneute Lesen nach erfolgreicher Wiederherstellung fehl, können die Laufzeitinstruktionen weiterhin mit leerem Memory registriert werden.

Der Export wurde korrekt auf frisches Lesen umgestellt und meldet entsprechende Fehler.

**Fix:** Einen Lesefehler nach bestätigter Wiederherstellung als offenen Reparaturfall behandeln. Die Registrierung mit einem veralteten Cachewert verhindern.

**Regression:** Erfolgreiches Zurückverschieben der Memory-Datei und einmaliger echter Lesefehler unmittelbar danach.

---

## 🟠 W111 – Zwischenzeitlich verschwindende Team-Sessions werden nicht vollständig erfasst

**Bezug:** W106
**Datei:** `src/index.ts:8396–8437, 8472–8503`

Der neue `missingTeamSessions`-Pfad behandelt einen bereits beim Handoff oder bei der Vorprüfung fehlenden Chat korrekt.

Eine Session kann jedoch nach erfolgreicher Eigentumsprüfung und vor `session.update()` oder `instructions.entry.put()` verschwinden.

In diesen Fehlerzweigen wird ein bestätigtes `Session not found` ignoriert. Anschließend kann der Änderungsschritt als bestätigt gelten, während `update.sessionID` weiterhin die inzwischen fehlende Session referenziert.

**Fix:** Auch in diesen Zweigen den fehlenden Chat über dieselbe gemeinsame Journalfunktion erfassen und Session-ID sowie Session-Verzeichnis des geplanten Teamzustands zurücksetzen.

**Regression:** Session nach erfolgreichem `get()` und unmittelbar vor der Aktualisierung entfernen; anschließend Journalentfernungsfehler und Neustart simulieren.

---

## 🟠 W112 – Ungültige Automationslisten können als bestätigte leere Liste gelten

**Bezug:** K74, W104, W105
**Datei:** `src/index.ts:1785–1790, 4370–4378, 5079–5082, 5217–5246, 8533–8574`

Die gemeinsame Hilfsfunktion lautet:

```ts
const list = Array.isArray(payload)
  ? payload
  : ((payload as { data?: unknown[] })?.data ?? []);
```

Eine leere, fehlende oder strukturell unvollständige Antwort kann dadurch als gültige leere Automationsliste behandelt werden.

`queryAutomation()` setzt außerdem `globalOk = true`, bevor die Liste erfolgreich ausgewertet wurde.

Insbesondere im neuen regulären Löschpfad kann ein fehlender Listentreffer anschließend als bereits erfolgreich entfernte Automation journalisiert werden.

**Auswirkung:** Ein unvollständiges Host-Ergebnis kann die Bereinigung eines weiterhin benötigten Journals ermöglichen oder eine unnötige Ersatzanlage auslösen.

**Fix:** Nur die ausdrücklich unterstützten Antwortformen akzeptieren. Andere Antworten als unbekannt behandeln. Eine erfolgreiche Abfrage erst nach der strukturellen Validierung bestätigen.

**Regression:** Antwortvarianten `{}`, `{ data: null }`, `undefined`, eine falsch typisierte `data`-Eigenschaft und eine tatsächlich gültige leere Liste getrennt prüfen.

---

# 7. Hinweise zu Tests und Dokumentation

## 🟡 H50 – Der K73-Test isoliert die abweichende Agenten-ID nicht

**Bezug:** H46
**Datei:** `tests/review14.test.ts:439–490, 506–528`

Die gemeinsame Fixture verwendet bereits:

```text
agentSnapshot.routine.automationId = aut-A
oldAutomationSnapshot.routine.automationId = aut-B
```

Der Fall `wrongAgent` verändert zusätzlich die Agenten-ID.

Damit kann dieser Test aufgrund des bestehenden Automationskonflikts erfolgreich bleiben, falls die neue Agenten-ID-Prüfung entfernt würde.

Die im Dreizehntreview geforderten isolierten Varianten für abweichende ursprüngliche Zielsession sowie widersprüchliche Ersatz-ID fehlen in diesem Test ebenfalls.

**Fix:** Eine vollständig konsistente Basis-Fixture erstellen und pro Variante genau ein Feld verändern. Einen positiven Kontrollfall mit denselben Ressourcen ergänzen.

---

## 🟡 H51 – Der Test der verlorenen Create-Antwort erreicht die Statusprüfung nicht zuverlässig

**Bezug:** W105
**Datei:** `tests/review14.test.ts:930–1001`

Die Startup-Fälle für `paused` und `done` sind sinnvoll.

Der zusätzliche Test für eine verlorene Create-Antwort erzeugt jedoch gleichzeitig:

```ts
info.status = "paused";
h.failNextAutomationList(new Error("Liste kaputt"));
throw new Error("Antwort verloren");
```

Die Nachsuche kann den Kandidaten aufgrund des absichtlich erzeugten Listenfehlers gar nicht bewerten.

Der Test bestätigt damit hauptsächlich den bekannten unklaren Create-Ausgang. Die neue Statusfilterung in `createRoutineAutomation()` könnte entfallen, ohne dass dieser Test zwingend fehlschlägt.

**Fix:**

- Create-Antwort verlieren lassen.
- Anschließende Liste erfolgreich zurückgeben.
- Je einen einzelnen passenden Kandidaten mit `paused` und `done` prüfen.
- Einen einzelnen aktiven Kandidaten als positive Kontrolle verwenden.
- Den zusätzlichen Listenfehler als eigenen Fehlerfall behalten.

---

## 🟡 H52 – Neustarttests übernehmen optionale Host-Felder und reservierte IDs weiterhin nur teilweise

**Bezug:** H48
**Dateien:** `tests/harness.ts:119–124, 169–178`, `tests/review14.test.ts:17–52, 127–132`, `tests/review13.test.ts:739–765, 1195–1227, 1394–1403, 1524–1536`

Verbesserungen sind bestätigt:

- Explizites `permissions: undefined` ist im Harness darstellbar.
- W97 übergibt die tatsächlichen Instruktionen an weitere Neustarts.
- W99 verwendet den tatsächlich entstandenen Erfolgszustand.
- W100 enthält positive und negative Skill-Prüfungen.
- K67 reserviert vor der Ersatzanlage die alte Automations-ID.

Verbleibende Einschränkungen:

1. `sessionsOf()` verwendet JSON-Serialisierung. Eigenschaften mit `undefined` gehen dabei verloren.
2. Bei vollständig fehlender `permissions`-Eigenschaft setzt der Harness wieder `[]`.
3. `restartFrom()` übernimmt reservierte IDs nur bei ausdrücklicher Übergabe.
4. Mehrere kombinierte Fehlerfälle werden lediglich über einen weiteren Neustart geprüft.
5. Der K76-Test prüft die erfolgreiche Rücknahme beim ersten Neustart. Eine zusätzlich fehlgeschlagene Rücknahme mit weiter bestehendem Journal fehlt.
6. Der Testname in `tests/review8.test.ts:172` beschreibt weiterhin die frühere teilweise Wiederherstellung, während die Assertions inzwischen korrekt sämtliche Verschiebungen verhindern.

**Fix:** Vollständige Host-Snapshots einschließlich optionaler Felder und einer fortgeschriebenen Menge bereits vergebener IDs zentral übernehmen. Kritische Mehrfachfehler über zwei weitere Neustarts prüfen und den veralteten Testnamen aktualisieren.

---

## 🟡 H53 – Schutzgarantien und Verifikationsstatus genauer trennen

**Bezug:** H49
**Dateien:** `README.md:79, 128–130`, `PLAN.md:199–207`, `STATUS.md:122–134`

Positiv bestätigt:

- Der Dreizehntreview-Bericht ist vorhanden und gestagt.
- Die Testzahlen stimmen.
- Das Vierzehntreview ist noch als ausstehend gekennzeichnet.
- Die Erledigt-Markierungen wurden noch nicht vorzeitig gesetzt.
- Die Read/Grep-Hostgrenze wird ausdrücklich genannt.
- Die vollständige Desktop-Prüfung wird als offen geführt.

Folgende Aussagen sind nach Prüfung des aktuellen Arbeitsstands weiterhin zu weit gefasst:

- unveränderte Teamdatei-Darstellung vor dem Transaktionsabgleich,
- vollständige Bindung der Automations-Snapshots,
- vollständige Vorprüfung sämtlicher Host- und Dateikonflikte,
- einheitlicher Eigentumsnachweis bei Automationslöschungen,
- ausschließlich bestätigt aktive Ersatzkandidaten,
- dauerhafte Absicherung aller relevanten Lead-Wechsel,
- ausschließlich nach erfolgreichem Abschlussnachweis erfolgende Skill-Synchronisation.

Der allgemeine Hinweis auf getestete Pfade ist hilfreich. Die einzelnen technischen Garantien sollten zusätzlich auf die tatsächlich bestätigten Varianten begrenzt werden.

`STATUS.md:134` nennt außerdem den vollständigen Desktop-Test als Voraussetzung vor dem Vierzehntreview. Dieser Test war zum Zeitpunkt des Reviews weiterhin offen.

**Fix:** Den vorliegenden Bericht dokumentieren, bestätigte Teilkorrekturen von den offenen Folgefindings trennen und die tatsächliche Reihenfolge der manuellen und unabhängigen Prüfungen aktualisieren.

---

# 8. Bestätigte Verbesserungen

Die folgenden Änderungen sollten bei der nächsten Überarbeitung erhalten bleiben.

### Lösch- und Dateiwiederherstellung

- `loadRecords()` führt keine reguläre Skill-Synchronisation mehr vor dem Löschabgleich aus.
- Offene Lösch- und Routinejournale sperren die reguläre Skill-Synchronisation der zugeordneten Agenten.
- `restoreStagedDeletion()` prüft sämtliche Dateipaare vor der ersten Verschiebung.
- Der ursprünglich beschriebene Konflikt mit bereits verschobenen Skill-Verzeichnissen wird durch den neuen K70-Test erfolgreich abgedeckt.
- Die Agenten-ID des Snapshots wird ausdrücklich an die Ziel-ID gebunden.
- Synthetisch erzeugte Session-Schritte werden bei fehlender Automations-Zielsession nicht mehr allein als Löschbestätigung akzeptiert.

### Routinen und Migration

- `finalState === undefined` ist Bestandteil des Legacy-Migrationsvergleichs.
- Agenten-ID, Session-Snapshot und Automations-ID werden beim Abschlussnachweis umfassender verglichen.
- Die ursprüngliche W100-Skill-Prüfung erfolgt vor der regulären Synchronisation.
- Legacy-Routinen ohne gespeicherten Automationsnamen übernehmen im geprüften Erfolgsfall den bestätigten Hostnamen.
- `paused` und `done` werden bei den getesteten Startup-Signaturtreffern abgelehnt.

### Teams und Memory

- Der neue Lead-Wechsel wird vor dem ersten Host-Aufruf dauerhaft vorgemerkt.
- Ein unklarer Wechsel bleibt als Reparaturfall sichtbar.
- Der geprüfte Neustartfall führt den Host zum gespeicherten ursprünglichen Lead zurück.
- Wiederhergestelltes Memory wird im Erfolgsfall bereits bei der Laufzeitregistrierung verwendet.
- `exportAgent` liest das Memory frisch.
- Bereits fehlende Team-Sessions werden im getesteten Löschpfad separat journalisiert.

### Tests

- Die K62- und K65-Fixtures wurden fachlich verbessert.
- Die positive K65-Kontrolle ist vorhanden.
- Die K67-Ersatz-ID wird von der ursprünglichen ID unterschieden.
- Die Mehrdeutigkeit mehrerer aktiver Automationen wird ohne zusätzliche `incompleteConfig`-Sperre geprüft.
- W97, W99 und W100 verwenden wesentlich vollständigere tatsächliche Wiederherstellungszustände.

---

# 9. Sicherheits- und Hostgrenzen

## 9.1 Read/Grep – W107 bleibt offen

**Dateien:** `src/permissions.ts:83–176`, `src/index.ts:7439`, `tests/permissions.test.ts:17–48`, `README.md:79`

Der installierte Permission-Hook bleibt auf Shell-Aktionen begrenzt:

```ts
if (loadError || event.action !== "shell") return;
```

Die vorhandenen Tests bestätigen die projektseitig modellierten Secret-Muster und Zeichenklassen.

Die tatsächliche Auswertung von Read- und Grep-Ressourcen durch den installierten OpenCode-Host ist weiterhin nicht unabhängig bestätigt.

Die derzeitige Formulierung in `README.md:79` beschreibt diese Grenze angemessen.

Für eine Bestätigung sind isolierte Host-Prüfungen mit ausschließlich künstlichen Testdateien erforderlich. Dabei sollten Groß-/Kleinschreibung, geschützte Verzeichnisbestandteile, Dateinamen und zulässige Beispieldateien eingeschlossen werden.

## 9.2 Desktop-Prüfung

| Bereich | Status |
|---|---|
| Panel erscheint nach Plugin-Reload | ✅ Laut Auftraggeber |
| Editor erstellen, bearbeiten, speichern | ⬜ |
| Bestehender Chat | ⬜ |
| Neuer und früherer Chat | ⬜ |
| Team anlegen und Lead wechseln | ⬜ |
| Team-Board und Delegation | ⬜ |
| Routinen aktiv/pausiert | ⬜ |
| Memory und eigene Skills | ⬜ |
| Import und Export | ⬜ |
| Dateioperationen und Fehlerdialoge | ⬜ |

Die 20 erfolgreichen GUI-Tests und der bestätigte Panel-Reload sind positive Nachweise. Der vollständige manuelle Desktop-Durchlauf steht weiterhin aus.

---

# 10. Checkliste für das Fünfzehntreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K77:** Unveränderten gespeicherten Teamzustand einschließlich Lead, Mitgliedschaften und Session-Verzeichnis vergleichen.
- [ ] **K78:** Vollständige ursprüngliche Routinenkonfiguration sowie beide Ersatz-Snapshots widerspruchsfrei binden.
- [ ] **K79:** Tatsächlich fehlende geplante und fehlgeschlagene Automationen vor Host-Änderungen bewerten; Dateikonflikte beim entfernten Ziel prüfen.
- [ ] **K80:** Negativen Abschlussnachweis vor einer unbeabsichtigten Journalbereinigung und Skill-Überschreibung schützen.
- [ ] **K81:** Lead-Journale an Team, aktuelle Session und eindeutigen gespeicherten Lead binden; indirekte Agentenlöschungen sperren.
- [ ] **K82:** Fehlende Zielsession ausschließlich mit bestätigtem Eigentums- beziehungsweise Löschschrittnachweis akzeptieren.

## Priorität 2 – Funktionale Korrekturen

- [ ] W108 – Datenbestandssperren vor relevanten automatischen und manuellen Änderungen vereinheitlichen.
- [ ] W109 – Fehlenden Automationsstatus als unbekannt behandeln.
- [ ] W110 – Memory-Lesefehler nach Wiederherstellung als Reparaturfall erhalten.
- [ ] W111 – Zwischenzeitlich verschwundene Team-Sessions journalisieren.
- [ ] W112 – Automationslisten vor der Auswertung strukturell validieren.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] H50–H53 berücksichtigen.
- [ ] Alle bisherigen 270 Tests erhalten.
- [ ] Zusätzliche Regressionstests mit jeweils isolierter Fehlerursache ergänzen.
- [ ] Positive Kontrollfälle für die kritischen Sperren ergänzen.
- [ ] Ersatz-ID und ursprüngliche ID über alle Neustarts getrennt halten.
- [ ] Tatsächlich entstandene Journale, Sicherungen und Host-Zustände übernehmen.
- [ ] Kritische kombinierte Fehler über mindestens zwei weitere Neustarts prüfen.
- [ ] Memory, Skills, Session-Instruktionen, Berechtigungen, Titel und Automationen vergleichen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` erfolgreich wiederholen.
- [ ] `npm run check:whitespace` erfolgreich wiederholen.
- [ ] `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-23-vierzehntreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Arbeitsstand | ✅ |
| Lint | ✅ |
| Server- und GUI-Typecheck | ✅ |
| 270 automatisierte Tests | ✅ |
| Zahlenmäßiger Erhalt der bisherigen 257 Tests | ✅ |
| Projekt-Whitespace-Prüfung | ✅ |
| Allgemeine Git-Whitespace-Prüfung | ✅ Laut Hauptagent |
| Lokale Gitleaks-Scans | ✅ Laut Hauptagent |
| Ursprünglicher Skill-Sicherungskonflikt | ✅ Behoben |
| Ursprünglicher Legacy-Migrationsfehler | ✅ Behoben |
| Umgekehrte Datenbestandsabhängigkeit im geprüften Kernfall | ✅ Behoben |
| Unveränderte Team-Endzustandsprüfung | ❌ |
| Vollständige Routinen- und Snapshot-Bindung | ❌ |
| Vollständige Konfliktprüfung vor externen Änderungen | ❌ |
| Verbindlicher negativer Abschlussnachweis | ❌ |
| Durchgängiger Schutz offener Lead-Transaktionen | ❌ |
| Einheitlicher Eigentumsnachweis bei Automationslöschungen | ❌ |
| Tatsächliche Read/Grep-Host-Semantik | ⬜ |
| Vollständiger Desktop-Klicktest | ⬜ |
| Dokumentierte Schutzgarantien | 🟠 |

**Ergebnis: Nachreview erforderlich.**

Die Bootstrap-Ausnahme aus `AGENTS.md:50–52` setzt ein bestandenes unabhängiges Review und eine erfolgreiche lokale Quality-Chain voraus. Die Quality-Chain ist bestanden. Die fachliche Freigabe bleibt wegen K77–K82 ausstehend.

**Kein Bootstrap-Commit, kein Push und keine Freigabe für den geprüften Stand.**

Ich habe keine Repository-Dateien geändert, keine Commits erstellt, keine Pushes vorgenommen und keine Gitleaks-Scans ausgeführt.
