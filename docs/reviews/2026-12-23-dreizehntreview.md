# Dreizehntreview – OpenCode Bots

**Datum:** 23.12.2026
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main`, noch kein Commit
**Referenz:** `docs/reviews/2026-12-23-zwoelftreview.md`
**Geprüfter Stand:** vollständiger gestagter Bootstrap-Arbeitsstand

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die automatisierte Quality-Chain ist vollständig grün. Zahlreiche Korrekturen des Zwölftreviews sind fachlich nachvollziehbar und durch bessere Regressionstests abgesichert.

Es verbleiben jedoch Fehler, durch die Sicherungen vorzeitig entfernt, Wiederherstellungen blockiert, Host-Ressourcen trotz widersprüchlicher Journale verändert und Reparaturnachweise verloren werden können.

| Schweregrad | Anzahl | Findings |
|---|---:|---|
| 🔴 Kritisch | 7 | K70–K76 |
| 🟠 Warnung | 6 | W102–W107 |
| 🟡 Hinweis | 4 | H46–H49 |

Die kritischen Befunde ergeben sich aus der unabhängigen Prüfung der konkreten Codepfade. Für die neu identifizierten Fehlerfälle habe ich entsprechend meiner schreibgeschützten Reviewer-Rolle keine zusätzlichen Testdateien angelegt.

---

## 2. Geprüfter Stand und Verifikation

### 2.1 Git-Arbeitsstand

Zu Beginn und zum Abschluss geprüft:

- Branch `main`.
- Noch kein Git-Commit.
- **80 vollständig gestagte Dateien.**
- **43.446 hinzugefügte Zeilen.**
- Keine zusätzlichen ungestagten Änderungen.
- Keine zusätzlichen unversionierten Dateien.

Der geprüfte Stand ist über folgende gestagte Git-Blob-IDs identifizierbar:

| Datei | Blob-ID, gekürzt |
|---|---|
| `src/index.ts` | `f4b182260e24` |
| `src/types.ts` | `1f8ddbd4b3fa` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `src/shell-policy.ts` | `4cdbcce0180a` |
| `gui/init.ts` | `0047420bf22f` |
| `tests/harness.ts` | `7dd271be526b` |
| `tests/review8.test.ts` | `a1ab2ec7e623` |
| `tests/review9.test.ts` | `7d25518d47d2` |
| `tests/review10.test.ts` | `07ce71c04095` |
| `tests/review12.test.ts` | `1d5d1273ce2e` |
| `tests/review13.test.ts` | `94420fd4b74b` |
| `README.md` | `1026e07dcfe8` |
| `PLAN.md` | `28a064ae97ce` |
| `STATUS.md` | `f7e7084cde59` |
| Zwölftreview-Bericht | `5a1a50e5f706` |

### 2.2 Quality-Chain

| Prüfung | Ergebnis | Verifikation |
|---|---|---|
| `npm run check` | ✅ Erfolgreich | Selbst ausgeführt |
| `oxlint src tests gui` | ✅ Erfolgreich | Quality-Chain |
| `tsc --noEmit` | ✅ Erfolgreich | Quality-Chain |
| GUI-Typecheck | ✅ Erfolgreich | Quality-Chain |
| Vitest | ✅ 257/257 Tests | Selbst ausgeführt |
| Zusätzlicher Vitest-Lauf mit Dateireporter | ✅ 257/257 Tests | Selbst ausgeführt |
| `npm run check:whitespace` | ✅ 80 Textdateien | Selbst ausgeführt |
| `git diff --staged --check` | ✅ Laut Hauptagent | Eigene Ausführung abgewiesen |
| Gitleaks-Verzeichnisscan | ✅ Laut Hauptagent | Kein eigener Scan |
| Gitleaks-Staging-Scan | ✅ Laut Hauptagent | Kein eigener Scan |
| GitHub-CI | ⬜ Ausstehend | Erst nach Bootstrap-Push |
| Panel nach Reload sichtbar | ✅ Laut Auftraggeber | Keine eigene Sichtprüfung |
| Vollständiger Desktop-Klicktest | ⬜ Ausstehend | Vom Auftraggeber bestätigt |
| Tatsächliche Read/Grep-Host-Semantik | ⬜ Ausstehend | Unabhängig unbestätigt |

Der allgemeine Git-Whitespace-Check wurde durch das Berechtigungsprofil mit `permission.rejected` abgewiesen. Der Zugriff auf das externe Prüfprotokoll war ebenfalls gesperrt.

Die beiden ausdrücklich ausgenommenen Gitleaks-Scans habe ich nicht ausgeführt. Ihre gemeldeten Ergebnisse übernehme ich als Angaben des Hauptagenten.

### 2.3 Erhalt der bisherigen Tests

Der zusätzliche Vitest-Lauf bestätigt folgende Verteilung:

| Testdatei | Tests |
|---|---:|
| `server.test.ts` | 72 |
| `review7.test.ts` | 24 |
| `review8.test.ts` | 19 |
| `review9.test.ts` | 19 |
| `review10.test.ts` | 19 |
| `review11.test.ts` | 17 |
| `review12.test.ts` | 11 |
| **`review13.test.ts`** | **16** |
| `gui-plugin.test.ts` | 20 |
| `permissions.test.ts` | 17 |
| `helpers.test.ts` | 6 |
| `notifications.test.ts` | 4 |
| `templates.test.ts` | 4 |
| `avatars.test.ts` | 3 |
| `isolation.test.ts` | 3 |
| `state.test.ts` | 3 |
| **Gesamt** | **257** |

Die bisherigen **241 Tests sind zahlenmäßig erhalten**, zusätzlich laufen die 16 neuen Review-13-Tests.

Ich habe keine üblichen Skip-, Todo-, Only- oder vergleichbaren Deaktivierungsmarkierungen gefunden.

Der vollständige historische Vergleich jeder einzelnen Assertion in den geänderten älteren Testdateien war aufgrund der eingeschränkten Git-Objektberechtigungen nicht möglich. Die Testzahlen, die unveränderten Blob-IDs und die geprüften aktuellen Assertions bestätigen wesentliche Teile des Erhalts.

---

## 3. Abgleich mit dem Zwölftreview

### 3.1 Kritische Findings K62–K69

| Finding | Bewertung | Ergebnis der Gegenprüfung |
|---|---|---|
| K62 – `inferred` und Schrittbindung | 🟠 Teilweise behoben | Gespeichertes `inferred` wird ignoriert; ursprünglicher Lead und Teamauflösung werden geprüft. Weitere Lücken bei Snapshot-Identität und widersprüchlichen Schritten. |
| K63 – Automationszuordnung | 🟠 Teilweise behoben | Ziel, Prompt, Name, Trigger, Eigentümer und Pause werden im neuen Recovery-Pfad geprüft. Widersprüchliche Automations-Snapshots und weitere Löschpfade bleiben problematisch. |
| K64 – Ersteller-/Zielsession | ✅ Bestätigt | `automationTargetSession()` verwendet ausschließlich explizite Prompt-Ziele und schließt Subagent-Ziele aus. |
| K65 – Abhängige Datenbestände | 🔴 Weiter offen | Fehlende Teamdatei wird im untersuchten Hauptfall erkannt. Der tatsächliche Team-Endzustand wird vor dem Vergleich verändert; die umgekehrte Abhängigkeit fehlt in globalen Sperren. |
| K66 – Konfliktprüfung vor Wiederherstellung | 🔴 Weiter offen | Team- und Session-Vorprüfungen verbessert. Dateiwiederherstellung und weitere Host-Mutationen erfolgen weiterhin vor vollständigem Konfliktabgleich. |
| K67 – Unbestätigte Startup-Anlage | ✅ Kern bestätigt | Unbestätigte Ersatzanlage bleibt mit Journal und `incompleteConfig` erhalten. Zwei weitere Starts werden geprüft. |
| K68 – Verlorene Host-Antworten | 🟠 Teilweise behoben | Save, `newChat` und Lead-Übergabe während Agentenlöschung verbessert. Beim normalen `saveTeam` fehlt die dauerhafte Absicherung des unklaren Ausgangs. |
| K69 – Legacy-Vergleich mit `completed` | ✅ Ursprünglicher Fehler behoben | `completed`, `recoveredOldAutomationId` und `incompleteConfig` werden geprüft. Das neue `finalState` eröffnet jedoch einen vergleichbaren Fehlerfall. |

### 3.2 Warnungen W95–W101

| Finding | Bewertung | Ergebnis |
|---|---|---|
| W95 – Umbenennung mit Routine | 🟠 Teilweise | Neue Routinen funktionieren; ältere Datensätze ohne `automationName` bleiben betroffen. |
| W96 – Frühere Chats | ✅ Bestätigt | Eigentümer, fremde Referenzen, Team-/Delegationsmetadaten und Archivierung werden berücksichtigt. |
| W97 – JSON-Werte, Rechte, Titel | ✅ Kern bestätigt | JSON-`null` und Abwesenheit werden unterschieden; Titelmarkierungen überstehen Neustarts. Fehlende Rechte werden dokumentiert durch `[]` ersetzt. |
| W98 – Legacy-Historien | ✅ Bestätigt | Fehlende `previousSessions` werden im geprüften Ersatzpfad von einer ausdrücklich leeren Historie unterschieden. |
| W99 – Konfliktsuche | ✅ Kern bestätigt | Erwartete Ersatzkandidaten, aktive Konflikte und unklare Eigentümerabfragen werden im neuen Lösch-Recovery-Pfad unterschieden. |
| W100 – Journalabschluss | 🟠 Teilweise | Kombinierter Abschlussfehler wird sichtbar. Die tatsächliche Skill-Verifikation und Bindung von `finalState` bleiben fehlerhaft. |
| W101 – Read/Grep-Host | ⬜ Offen | Dokumentation verbessert; tatsächliche Host-Schutzwirkung weiterhin unbestätigt. |

### 3.3 Hinweise H43–H45

| Finding | Bewertung | Ergebnis |
|---|---|---|
| H43 – Harness-Cleanup | ✅ Bestätigt für Review 12/13 | Alle über die neuen Wrapper erzeugten Instanzen werden registriert und in umgekehrter Reihenfolge bereinigt. |
| H44 – Aussagekraft der Regressionstests | 🟠 Teilweise | Deutlich verbessert; mehrere Tests besitzen weiterhin unabhängige Fehlerursachen oder unrealistische Folgezustände. |
| H45 – Dokumentationsgenauigkeit | 🟠 Teilweise | Historie und offene Host-Prüfung sind klarer. Mehrere technische Garantien gehen über die Umsetzung hinaus. |

---

# 4. Kritische Findings

## 🔴 K70 – Der Start erzeugt selbst einen Konflikt mit ausgelagerten Skill-Dateien

**Bezug:** K66, W100
**Datei:** `src/index.ts:1023–1059, 3537–3543, 3737–3743, 3802–3815, 6215–6229, 7583–7593`

Beim Löschen eines Agenten wird dessen Skill-Verzeichnis zunächst nach `deletion-trash/` verschoben.

Beim nächsten Start gilt jedoch folgende Reihenfolge:

```ts
await loadTeams(true);
await recoverDeletionIntents();
await loadRecords();
await loadTeams();
await reconcileDeletionIntents();
```

`loadRecords()` führt für jeden gespeicherten Agenten vorher aus:

```ts
for (const skill of record.customSkills)
  await writeSkillFile(record.id, skill);
```

### Konkreter Fehlerablauf

1. Ein Agent besitzt mindestens einen eigenen Skill.
2. Die Löschung verschiebt `skills/<agentId>` erfolgreich in die Sicherung.
3. Der Prozess endet vor dem Entfernen des Agenten aus `agents.json`.
4. Beim Neustart findet `loadRecords()` den Agenten.
5. Die Skill-Dateien werden am ursprünglichen Speicherort neu angelegt.
6. `restoreStagedDeletion()` findet anschließend Quelle und Sicherung gleichzeitig.
7. Die Wiederherstellung meldet einen Konflikt.
8. Der äußere Startup-Fehlerpfad setzt `loadError` und leert die geladenen Agenten und Teams.

Der folgende Neustart trifft wieder denselben Zustand an.

Ein regulärer Absturz während einer Agentenlöschung kann damit den gesamten Plugin-Datenbestand für die normale Nutzung blockieren.

### Zusätzliches Problem bei W100

Die spätere Prüfung der Skill-Dateien vergleicht Inhalte, die `loadRecords()` unmittelbar zuvor selbst geschrieben hat. Eine fehlende oder beschädigte Skill-Datei kann dadurch vor ihrer Überprüfung ersetzt werden.

Die Prüfung liefert somit keinen unabhängigen Nachweis des zuvor tatsächlich gespeicherten Zustands.

**Fix:**

- Datensätze zunächst ohne Schreiboperationen einlesen.
- Offene Lösch- und Routine-Journale auswerten.
- Für offene Vorgänge die vorhandenen Skill-Dateien vor jeder Neuerzeugung prüfen.
- Reguläre Skill-Synchronisation erst nach erfolgreicher Recovery durchführen.

**Regression:**

- Tatsächliche Löschung eines Agenten mit Memory und mindestens einem eigenen Skill.
- Absturz nach dem Verschieben des Skill-Verzeichnisses simulieren.
- Zwei Neustarts mit den tatsächlich entstandenen Dateien prüfen.
- Zusätzlich W100 mit absichtlich fehlender beziehungsweise abweichender Skill-Datei testen.

---

## 🔴 K71 – Der tatsächliche Team-Endzustand wird vor seiner Prüfung verändert

**Bezug:** K65, W88
**Datei:** `src/index.ts:2429–2455, 2499–2511, 3283–3327, 6217–6221`

Die neue Funktion `teamMatchesCommittedAgentDeletion()` vergleicht die erwarteten Mitglieder und den erwarteten Lead mit dem geladenen Team.

Beim zweiten Aufruf von `loadTeams()` werden zuvor jedoch alle Mitglieder herausgefiltert, für die kein Agentendatensatz mehr existiert:

```ts
preserveAllMemberships ||
preserveUnknownMemberships ||
!!getRecord(id)
```

Anschließend wird gegebenenfalls bereits der erste verbleibende Agent als neuer Lead eingesetzt.

### Konkreter Fehlerablauf

Ausgangszustand:

```text
agents.json: Agent B vorhanden, Agent A entfernt
teams.json: Mitglieder [A, B], Lead A
Löschjournal: Snapshot [A, B], Lead A
```

Erwarteter bestätigter Endzustand:

```text
Mitglieder [B], Lead B
```

Der zweite Aufruf von `loadTeams()` stellt diesen erwarteten Zustand bereits im Arbeitsspeicher her, obwohl die Datei weiterhin den alten Zustand enthält.

`teamMatchesCommittedAgentDeletion()` kann dadurch erfolgreich sein. Danach dürfen externe Schritte ausgeführt und über `clearDeletionIntent()` Sicherungen und Journal entfernt werden.

Die Prüfung bestätigt hier eine automatisch bereinigte Laufzeitdarstellung. Der tatsächliche gespeicherte Team-Endzustand bleibt ungeprüft.

**Fix:** Für die Recovery eine unveränderte, validierte Darstellung von `teams.json` verwenden. Die Bereinigung verwaister Mitgliedschaften und die Ermittlung eines Ersatz-Leads erst nach dem Transaktionsabgleich durchführen.

**Regression:** Einen vollständig konsistenten Automations- und Sessionbestand verwenden und ausschließlich den gespeicherten Team-Endzustand zwischen alt und korrekt variieren. Im alten Zustand müssen Journal, Sicherung und Host-Ressourcen über zwei Neustarts erhalten bleiben.

Der vorhandene K65-Test erkennt diesen Fehler wegen eines zusätzlichen Automationskonflikts nicht zuverlässig; siehe H46.

---

## 🔴 K72 – Die umgekehrte Datenbestandsabhängigkeit fehlt bei globalen Schreib- und Bereinigungssperren

**Bezug:** K65
**Datei:** `src/index.ts:935–944, 2345–2357, 2729–2744, 3167–3190, 3706–3758, 5384–5386, 6217–6223`

`deletionDependenciesKnown()` berücksichtigt inzwischen die Abhängigkeit eines Team-Löschjournals mit Session-Schritten von `agents.json`.

`assertNoUnknownDeletionBase()` berücksichtigt jedoch nur:

- den unmittelbar betroffenen Datenbestand,
- bei einer Agentenlöschung zusätzlich die zugehörigen Team-Snapshots.

Die umgekehrte Abhängigkeit fehlt dort.

### Konkreter Fehlerablauf

1. Ein Team-Löschjournal mit Session-Schritten ist vorhanden.
2. `teams.json` ist gültig.
3. `agents.json` fehlt.
4. Die Lösch-Recovery erkennt den unbekannten Agentenbestand und lässt das Journal offen.
5. Eine spätere Agentenneuanlage ruft beide globalen Datenbestandssperren auf.
6. Die Agentensperre findet ausschließlich das Teamjournal und prüft dessen Agentenabhängigkeit nicht.
7. Die Teamsperre bestätigt die vorhandene Teamdatei.
8. `persist()` darf eine neue `agents.json` mit dem aktuell leeren beziehungsweise neu aufgebauten Agentenbestand schreiben.

Dadurch kann ein zuvor unbekannter Agentenbestand durch eine neu erzeugte Datei ersetzt werden.

Auch die Startup-Delegationsbereinigung verwendet dieselben unvollständigen Sperren.

Darüber hinaus läuft die Routine-Recovery in `loadRecords()` bereits vor der abschließenden Lösch-Recovery. Für diese externen Routineänderungen fehlt eine gemeinsame Vorprüfung aller offenen abhängigen Löschgrundlagen.

**Fix:**

- Abhängigkeiten zentral und in beiden Richtungen bestimmen.
- Dieselbe Prüfung vor Startup-Recovery, Delegationsbereinigung, Agenten- und Team-Persistierung sowie externen mutierenden RPCs verwenden.
- Bei unbekanntem erforderlichem Bestand ausschließlich lesende Diagnose und gesicherte Reparatur zulassen.

**Regression:** Team-Löschjournal mit gültiger Teamdatei und fehlender Agentendatei. Agentenneuanlage, Fremd-Save, laufende Routine-Recovery und Delegationsbereinigung müssen ohne Datei- oder Host-Mutation abgewiesen beziehungsweise zurückgestellt werden.

---

## 🔴 K73 – Widersprüchliche Agenten- und Automations-Snapshots können weiterhin Löschungen autorisieren

**Bezug:** K62, K63
**Datei:** `src/index.ts:1334–1357, 1413–1461, 1507–1570, 2129–2209, 2360–2401`

Der neue Automationsabgleich verbessert den Schutz erheblich. Die Zuordnung der zugrunde liegenden Snapshots ist jedoch weiterhin unvollständig.

### Fall A – Fehlende Bindung der Agenten-ID

Beim Einlesen von `agentSnapshot` wird geprüft, ob dessen ID grundsätzlich gültig ist:

```ts
isSafeRecordID(parsed.agentSnapshot.id)
```

Eine verbindliche Prüfung

```ts
agentSnapshot.id === intent.id
```

fehlt.

Auch `agentRecordMatchesDeletion()` nimmt die Agenten-ID nicht in seinen Vergleich der stabilen Eigenschaften auf.

Damit kann ein formal gültiger Snapshot eines anderen Agenten als Grundlage für Session- oder Automationsschritte akzeptiert werden, sofern die übrigen Prüfungen passen.

### Fall B – Unterschiedliche alte Automations-IDs

Der Parser nimmt die Automations-IDs aus `agentSnapshot` und `oldAutomationSnapshot` jeweils in die erlaubte Menge auf.

Anschließend filtert `deletionAutomationMatchesJournal()` die Snapshots anhand der gerade zu prüfenden ID.

Beispiel:

```text
agentSnapshot.routine.automationId = auto-A
oldAutomationSnapshot.routine.automationId = auto-B
automationDeletes = [auto-B]
```

Beim Prüfen von `auto-B` wird der widersprechende Agenten-Snapshot mit `auto-A` aus der Vergleichsmenge herausgefiltert.

Passt die tatsächlich vorhandene Automation `auto-B` zur zweiten Beschreibung und gehört ihre Session zum betreffenden Agenten, kann sie gelöscht werden.

Im regulären Löschpfad werden beide ursprünglichen Beschreibungen aus demselben Agentendatensatz aufgebaut (`src/index.ts:7355–7378`). Unterschiedliche ursprüngliche IDs sind daher ein Transaktionswiderspruch.

### Fall C – Fehlender Eigentumsnachweis

Bei einer fehlenden Zielsession genügt:

```ts
return intent.deletedSessions.includes(liveTarget);
```

Ein bestätigter gelöschter Chat kann eine sinnvolle historische Grundlage sein. Der aktuelle Code akzeptiert hierfür jedoch auch synthetisch aus dem Journal erzeugte Bestätigungen, ohne die zuvor beschriebenen Identitätswidersprüche vollständig auszuschließen.

**Fix:**

- Agenten-Snapshot zwingend an `intent.id` binden.
- Agenten-Snapshot und ursprünglichen Automations-Snapshot gemeinsam validieren.
- Ersatz-ID, Ersatz-Snapshot und ursprüngliche Routine nach ihrer jeweiligen Rolle vergleichen.
- Widersprüchliche Zuordnungen vor jeder Host-Mutation zurückweisen.
- Ungültige vorhandene Snapshots nicht durch stilles Zurückfallen auf einen Legacy-Pfad ersetzen.

**Regression:** Jeweils isoliert abweichende Agenten-ID, alte Automations-ID, Zielsession und Ersatz-ID testen. In allen Fällen Originaljournal und Host-Ressourcen erhalten.

---

## 🔴 K74 – Die vollständige Konfliktprüfung erfolgt weiterhin nach destruktiven oder wiederherstellenden Schritten

**Bezug:** K66
**Datei:** `src/index.ts:1023–1059, 1573–1608, 1621–1673, 1774–1839, 1876–2004, 2499–2546`

Die neue `preflightPresentDeletionSteps()` prüft Session-Schritte, Lead-Übergaben und Session-Updates.

Die vollständige Automationsprüfung gehört nicht zu dieser Vorprüfung.

### Fall A – Wiederherstellung vor Automationskonflikt

Bei vorhandenem Agenten:

```ts
await restoreStagedDeletion(intent);
```

Erst danach folgt:

```ts
await reconcileDeletionExternalSteps(intent, "present", record);
```

Ein erst dort erkannter Konflikt mit einer aktiven Ersatzautomation oder eine fehlgeschlagene Automationsabfrage kann somit auftreten, nachdem Sicherungsdateien bereits an ihren ursprünglichen Ort verschoben wurden.

Zusätzlich wird ein geplanter Automationslöschschritt bei vorhandenem Agenten und weiterhin vorhandener Automation in Zeilen 1812–1816 allein aufgrund ihrer ID aus der Schrittliste entfernt. Die konkrete Live-Konfiguration wird dabei nicht erneut bestätigt.

### Fall B – Host-Löschung vor späterem Konflikt

Bei bereits entferntem Agenten kann die Recovery:

1. eine gültig zugeordnete geplante Session löschen,
2. anschließend einen widersprüchlichen Automationsschritt feststellen,
3. das Journal offen lassen.

Der ursprüngliche Journaltext kann dabei erhalten bleiben. Die Session ist bereits entfernt.

### Fall C – Teilweise Dateiwiederherstellung

`restoreStagedDeletion()` prüft und verschiebt einzelne Einträge nacheinander. Ein Konflikt bei einem später geprüften Eintrag verhindert keine bereits erfolgte Wiederherstellung anderer Dateien.

Das widerspricht der dokumentierten umfassenden Garantie, sämtliche Konflikte vor der Wiederherstellung zu prüfen.

**Fix:** Die Recovery in zwei fachlich getrennte Phasen aufteilen:

1. Alle relevanten Datensätze, Dateipaare, Session-Zuordnungen und Automationszustände vollständig lesen und bewerten.
2. Erst nach erfolgreicher Gesamtprüfung die vorgesehenen Änderungen journalisiert ausführen.

Unvorhersehbare Fehler während der zweiten Phase müssen weiterhin durch dauerhafte Schrittnachweise abgesichert bleiben.

**Regression:** Mehrere gleichzeitig geplante Schritte mit genau einem späteren Konflikt. Prüfen, dass weder vorherige Host-Löschungen noch Dateiverschiebungen stattgefunden haben.

---

## 🔴 K75 – Das neue `finalState` kann den Legacy-Migrationsschutz erneut umgehen

**Bezug:** K69, W100
**Datei:** `src/index.ts:2916–2930, 3016–3036, 3790–3866`

Der ursprüngliche K69-Fix ist korrekt:

```ts
existingJournal.recoveredOldAutomationId === null &&
existingJournal.incompleteConfig !== true &&
existingJournal.completed !== true
```

Das neu eingeführte Feld `finalState` fehlt jedoch im Migrationsvergleich.

### Konkreter Fehlerablauf

1. Ein gültiges altes Einzeljournal ist vorhanden.
2. Ein bereits vorhandenes Migrationsziel stimmt in sämtlichen bislang verglichenen Feldern mit dem erwarteten Ziel überein.
3. Zusätzlich enthält es einen `finalState`, der den noch vorhandenen alten Agentenzustand beschreibt.
4. Der alte Agent besitzt beispielsweise keine aktive Routine; die neue vorgesehene Automation fehlt.
5. Die Migration akzeptiert das Ziel und entfernt das Legacy-Original.
6. Die Startup-Recovery vergleicht den tatsächlichen Agentendatensatz mit `finalState.record`.
7. Datensatz und Memory-Hash stimmen überein; eine aktive Routine muss für diesen alten Zustand nicht geprüft werden.
8. Die separat referenzierten Automations-IDs sind nicht vorhanden.
9. `verified` bleibt wahr und das Journal wird abgeschlossen.

Das reguläre Recovery-Verhalten hätte bei fehlender neuer Automation und fehlender aktiver Alt-Routine den Vorgang offen gehalten (`src/index.ts:4308–4311`).

Damit können erneut beide Wiederherstellungsnachweise verschwinden.

Das Problem liegt zusätzlich darin, dass `finalState` mit dem tatsächlichen Datensatz verglichen wird, ohne seine fachliche Übereinstimmung mit dem vorgesehenen `newRecord` und dem Transaktionsabschluss vollständig zu prüfen.

**Fix:**

- Bei einem frisch erwarteten Legacy-Migrationsziel auch `finalState === undefined` verlangen.
- Den Inhalt eines vorhandenen `finalState` strukturell validieren.
- Agenten-ID, vorgesehenen Endzustand, Session-Snapshot und Automationsidentität an die jeweilige Transaktion binden.
- Einen abweichenden Abschlusszustand als Reparaturfall erhalten.

**Regression:** Bestehenden K69-Test um eine ausschließlich durch `finalState` abweichende Variante ergänzen. Beide Originaldateien müssen über zwei Neustarts erhalten bleiben.

---

## 🔴 K76 – `saveTeam` verliert bei unklarem Lead-Wechsel den dauerhaften Reparaturnachweis

**Bezug:** K68
**Datei:** `src/index.ts:8331–8369, 8392–8432, 8457–8466`

Die Nachprüfung eines verlorenen `switchAgent`-Ergebnisses wurde beim normalen Teamspeichern ergänzt.

Falls diese Nachprüfung fehlschlägt, versucht der Code unmittelbar einen Rückwechsel zum bisherigen Lead.

### Konkreter Fehlerablauf

1. Das Team hat Lead A.
2. `saveTeam` soll Lead B übernehmen.
3. Der Host setzt Lead B erfolgreich.
4. Die Antwort geht verloren.
5. Das anschließende `session.get()` schlägt fehl.
6. Der Rückwechsel zu A schlägt ebenfalls fehl.
7. Auch der erneute Host-Abruf bleibt unklar.
8. Der RPC gibt eine Fehlermeldung zurück.

Der gespeicherte Teamdatensatz enthält weiterhin Lead A. Der Host kann weiterhin Lead B verwenden.

Für diesen Vorgang wurde kein dauerhafter Reparaturnachweis gespeichert. Nach einem Neustart steht die Fehlermeldung des früheren RPCs nicht mehr für einen gezielten Abgleich zur Verfügung.

Ein weiteres Risiko besteht darin, dass der Rückwechsel auch dann versucht wird, wenn die Nachprüfung eine inzwischen abweichende Eigentumszuordnung ergeben hat.

Der Löschpfad ab `src/index.ts:7522` behandelt den unklaren Zustand inzwischen wesentlich sicherer.

**Fix:**

- Lead-Wechsel mit alter und neuer Lead-ID sowie bestätigter Session-Zuordnung vor dem ersten Host-Aufruf dauerhaft vormerken.
- Bei unklarem Ausgang die Vormerkung erhalten.
- Vor einer Kompensation die aktuelle Eigentümerschaft bestätigen.
- Erst nach bestätigter Rücknahme oder erfolgreicher Team-Persistierung abschließen.

**Regression:** Einen tatsächlichen `saveTeam`-Lead-Wechsel mit verlorener Antwort, fehlgeschlagener Nachprüfung und fehlgeschlagener Rücknahme simulieren. Zwei Neustarts mit unveränderten Host-Ressourcen und dem entstandenen Journal prüfen.

---

# 5. Warnungen

## 🟠 W102 – Ältere Routinen ohne `automationName` bleiben nach Umbenennung blockierbar

**Bezug:** W95
**Datei:** `src/index.ts:238–257, 3691–3698, 4534–4548, 5043–5053, 5453–5456`

Bei neu angelegten Routinen wird der tatsächlich verwendete Automationsname gespeichert. Diese Korrektur funktioniert in den neuen Tests.

Ein älterer Datensatz kann jedoch nur Folgendes enthalten:

```json
{
  "enabled": true,
  "automationId": "auto-1"
}
```

Wenn weder `routine.name` noch `automationName` vorhanden ist, verwendet der Vergleich weiterhin den aktuellen Agentennamen.

Bei einer reinen Umbenennung wird die bestehende Routine unverändert kopiert. Ein bestätigter ursprünglicher Automationsname wird dabei nicht nachgetragen.

Spätere Routineänderungen, `newChat` oder das Entfernen können dadurch erneut an einer abweichenden Namensprüfung scheitern.

**Fix:** Bei vorhandener Legacy-Automation den tatsächlichen bisherigen Host-Namen vor der Umbenennung anhand der bisherigen Konfiguration und Session-Zuordnung bestätigen und dauerhaft übernehmen.

**Regression:** Aktive und pausierte Legacy-Datensätze ohne `automationName` laden, umbenennen, neu starten und anschließend Routineänderung beziehungsweise Pausenschutz prüfen.

---

## 🟠 W103 – Wiederhergestelltes Memory fehlt zunächst in Laufzeit-Instruktionen und Export

**Datei:** `src/index.ts:2530, 3492–3506, 3738, 6271–6279, 8157–8177`

Beim Laden eines Agenten mit ausgelagerter Memory-Datei wird zunächst ein leerer Wert im Cache abgelegt.

Nach erfolgreicher Wiederherstellung wird anschließend lediglich ausgeführt:

```ts
memories.delete(intent.id);
```

Vor der Registrierung der Agenten wird der wiederhergestellte Inhalt nicht erneut eingelesen.

Die Agentenregistrierung verwendet:

```ts
buildInstructions(record, memories.get(record.id) ?? "")
```

Auch `exportAgent` liest unmittelbar aus diesem Cache.

Dadurch kann eine erfolgreich wiederhergestellte Memory-Datei auf der Platte vorhanden sein, während der Agent zunächst ohne das Gedächtnis registriert und ein unmittelbar ausgeführter Export mit leerem Memory erstellt wird.

Ein späterer `get`- oder `list`-Aufruf kann den Fehler im Cache verdecken.

**Fix:** Nach erfolgreicher Memory-Wiederherstellung den tatsächlichen Inhalt über `await readMemory(intent.id, true)` erneut laden. Beim Export den bestätigten Dateistand verwenden.

**Regression:** Nach der Startup-Wiederherstellung vor jedem `list`- oder `get`-Aufruf die registrierten Instruktionen und den Export prüfen.

---

## 🟠 W104 – Reguläre Automationslöschungen prüfen Status und fehlende Zielsession uneinheitlich

**Bezug:** K63, K68
**Datei:** `src/index.ts:1557–1568, 5116–5140, 7268–7280, 7814–7855`

Die verschiedenen Automationsprüfungen verwenden unterschiedliche Kriterien.

`automationPauseState()` wertet jeden Status außer `"paused"` als aktiv. Der installierte Host-Vertrag kennt unter anderem auch `"done"`.

Bei fehlender Zielsession wird ebenfalls kein Fehler ausgelöst, sofern die übrigen Kriterien passen.

Im regulären Agentenlöschpfad wird vor der endgültigen Automationslöschung nochmals geprüft. Dabei:

- fehlt eine erneute Statusprüfung,
- wird eine fehlende Session akzeptiert,
- bleibt `automationVerified` bei fehlendem Listentreffer zunächst wahr.

Eine zunächst bestätigte Automation kann damit unter einem inzwischen veränderten Zustand gelöscht werden.

**Fix:** Eine gemeinsame Zuordnungsfunktion für reguläre Löschung und Recovery verwenden. Status, Zielsession und Eigentum unmittelbar vor der Mutation nach denselben Kriterien prüfen. Eine bereits journalisiert entfernte Zielsession als gesonderten bestätigten Fall behandeln.

---

## 🟠 W105 – Signatursuche kann pausierte oder abgeschlossene Automationen als aktive Ersatzroutine übernehmen

**Bezug:** W99, K67
**Datei:** `src/index.ts:3963–3999, 4058–4103, 4550–4575, 4583–4599, 5085–5100`

Der neue W99-Pfad in der Lösch-Recovery prüft den Status des erwarteten Ersatzkandidaten ausdrücklich.

Die allgemeine Signatursuche `findUniqueMatchingAutomation()` und die Nachsuche nach verlorener Create-Antwort in `createRoutineAutomation()` verwenden hingegen `automationMatchesRoutine()` ohne Statusprüfung.

Eine einzelne gleich konfigurierte pausierte oder abgeschlossene Automation kann dadurch als erfolgreicher Ersatz erkannt werden.

Insbesondere der Startup-Pfad übernimmt einen solchen Kandidaten nach bestätigter Session-Eigentümerschaft als `liveNew` und kann anschließend eine aktivierte Routine persistieren.

**Fix:** Bei der Suche nach einer neu angelegten aktiven Ersatzautomation den bestätigten Status `active` verlangen. Abweichende passende Kandidaten als unklaren beziehungsweise widersprüchlichen Zustand behandeln.

**Regression:** Jeweils einen einzelnen passenden Kandidaten mit `paused` und `done` für Startup-Recovery und verlorene Create-Antwort bereitstellen.

---

## 🟠 W106 – Eine tatsächlich fehlende Team-Session kann ein erfolgreich abgeschlossenes Löschjournal dauerhaft blockieren

**Bezug:** K65, W88
**Datei:** `src/index.ts:2448–2453, 7516–7520, 7551–7555, 7705–7720, 7988–7990`

Bei einer Agentenlöschung kann eine weiterhin bestehende Teamdefinition einen inzwischen fehlenden Host-Chat enthalten.

Der reguläre Löschpfad setzt in diesem Fall:

```ts
update.sessionID = null;
update.sessionDirectory = null;
```

Die fehlende Session wird in diesen Zweigen jedoch nicht zwingend in `intent.deletedSessions` vermerkt.

Die spätere Abschlussprüfung akzeptiert den Wechsel von ursprünglicher Session-ID zu `null` ausschließlich dann, wenn `deletedSessions` diese ID enthält.

Scheitert nach ansonsten erfolgreicher Löschung die Journalentfernung, kann der nächste Start deshalb den tatsächlich erfolgreich gespeicherten Zustand als Konflikt behandeln und das Journal dauerhaft offen lassen.

**Fix:** Eine vom Host bestätigte bereits fehlende Team-Session als eigenen nachvollziehbaren Zustand journalisieren und beim Abschlussvergleich berücksichtigen.

**Regression:** Fehlenden Teamchat bei fortbestehendem Team, erfolgreiche Agentenlöschung und einmalig fehlgeschlagene Journalentfernung kombinieren.

---

## 🟠 W107 – Tatsächliche Read/Grep-Schutzwirkung bleibt offen

**Bezug:** W101
**Dateien:** `src/permissions.ts:83–176`, `src/index.ts:6761`, `tests/permissions.test.ts:17–48`, `README.md:79`

Der Permission-Hook verarbeitet ausschließlich Shell-Aktionen:

```ts
if (loadError || event.action !== "shell") return;
```

Der Schutz der Read-/Grep-Pfade hängt somit weiterhin von der tatsächlichen Muster- und Ressourcenauswertung des OpenCode-Hosts ab.

Die vorhandenen Tests bestätigen das im Projekt verwendete Glob- und Zeichenklassenmodell. Die reale Host-Auswertung konnte im Rahmen dieses Reviews nicht unabhängig bestätigt werden.

Die Einschränkung wird inzwischen in der README ausdrücklich und sachgerecht beschrieben.

**Fix beziehungsweise Verifikation:** Mit einer isolierten Testkonfiguration und ausschließlich künstlichen Testdateien die tatsächlichen Read-/Grep-Entscheidungen des installierten Hosts für Dateinamen, Groß-/Kleinschreibung und geschützte Verzeichnissegmente prüfen und dokumentieren.

Bis dahin bleibt W101 fachlich offen.

---

# 6. Hinweise zu Tests und Dokumentation

## 🟡 H46 – Zwei neue Regressionstests besitzen zusätzliche unabhängige Fehlerursachen

**Bezug:** H44
**Datei:** `tests/review13.test.ts:125–133, 186–216, 245–266, 451–540`

### K62: Ursprünglicher Lead

Der Handoff-Schritt verwendet:

```ts
teamId: team.id
```

Das entspricht `team-k62`.

Der dazu bereitgestellte Snapshot besitzt jedoch die ID `team-k62-lead`.

Damit schlägt bereits die Suche nach dem zugehörigen Team-Snapshot fehl. Die Prüfung des ursprünglichen Leads kann entfernt werden, ohne dass dieser Testfall zwingend fehlschlägt.

**Fix:** Team-ID, Host-Metadaten und Snapshot-ID identisch halten. Ausschließlich `leadID` variieren.

### K65: Alter Team-Endzustand

Die Fixture verwendet:

- Agenten-Snapshot mit standardmäßig `sessionID: null`,
- alten Automations-Snapshot mit `sessionID: "session-k65"`,
- tatsächliche Automation mit dem Standardziel `"session-live"`.

Damit besteht unabhängig vom Team-Endzustand ein Automationskonflikt.

Der Test kann grün bleiben, obwohl der alte Teamstand fälschlich als korrekter Endzustand akzeptiert wird.

**Fix:** Alle drei Session-Zuordnungen konsistent setzen. Zusätzlich einen positiven Kontrollfall mit dem tatsächlich bestätigten Team-Endzustand prüfen, in dem dieselben übrigen Ressourcen erfolgreich abgeglichen werden.

---

## 🟡 H47 – Die Mehrdeutigkeits- und Startup-Tests isolieren die behandelten Fälle noch nicht vollständig

**Dateien:** `tests/review12.test.ts:491–544`, `tests/review13.test.ts:666–741`, `tests/harness.ts:165–189`

### Mehrere passende Automationen

Der aktualisierte K59-Test ergänzt beim Neustart eine zweite passende Automation.

Das Journal besitzt zu diesem Zeitpunkt bereits:

```ts
incompleteConfig: true
```

Die Recovery bricht bei diesem Feld in `src/index.ts:3867–3871` ab, bevor sie die eigentliche Mehrdeutigkeitsprüfung erreicht.

Der Test bestätigt den Erhalt eines unvollständigen Journals, aber nicht eigenständig die Ablehnung mehrerer passender Treffer.

### K67: Wiederverwendung einer alten Automations-ID

Der K67-Test erstellt zunächst eine Automation und startet danach einen neuen Harness ohne diese Automation und ohne Reservierung ihrer früheren ID.

Der Harness beginnt seinen Automationszähler erneut bei null. Die Ersatzautomation kann deshalb dieselbe ID erhalten wie die zuvor verschwundene Automation.

Die vorhandene Unterstützung `reservedAutomationIDs` sollte hier verwendet werden.

**Fix:**

- Mehrdeutigkeit zusätzlich mit einem Journal ohne anderweitige Sperrbedingung prüfen.
- Frühere, inzwischen gelöschte IDs reservieren.
- Ausdrücklich prüfen, dass Ersatz-ID und ursprüngliche ID verschieden sind.

---

## 🟡 H48 – Host-Zustände werden bei mehreren Neustarttests nur teilweise übernommen

**Dateien:** `tests/harness.ts:115–123`, `tests/review13.test.ts:1088–1182, 1342–1345, 1392–1394, 1397–1482`

Die neuen Tests übernehmen tatsächliche Dateien, Sessions und Automationen wesentlich häufiger als zuvor.

Verbleibende Lücken:

- Der Harness normalisiert nicht vorhandene Session-Berechtigungen beim Einlesen direkt zu `[]`.
- Der W97-Test prüft JSON-`null` und Abwesenheit unmittelbar nach der Wiederherstellung. Die Instruktionsdaten werden bei den anschließenden Harness-Wechseln nicht mitgegeben.
- Der erfolgreiche W99-Zweig erzeugt `filesA`, `sessionsA` und `automationsA`, verwendet sie anschließend jedoch nicht für einen Neustart.
- Der W100-Test arbeitet mit geänderter Memory-Datei, aber ohne eigenen Skill. Die tatsächliche Skill-Verifikation wird dadurch nicht geprüft.

**Fix:** Eine gemeinsame Hilfsfunktion für vollständige Neustartzustände verwenden, einschließlich Instruktionen und reservierter IDs. Optionale Host-Felder im Harness bei Bedarf tatsächlich fehlen lassen. W100 um positive und negative Skill-Prüfungen erweitern.

---

## 🟡 H49 – Dokumentation enthält weiterhin zu weitreichende Schutzgarantien

**Bezug:** H45
**Dateien:** `README.md:127–129`, `PLAN.md:196–204`, `STATUS.md:115–126`

Positiv:

- Der Zwölftreview-Bericht ist vorhanden und gestagt.
- Die Testzahlen stimmen.
- Das Dreizehntreview wird korrekt als ausstehend geführt.
- Die Einschränkung der tatsächlichen Read/Grep-Host-Semantik ist ausdrücklich dokumentiert.
- Der vollständige Desktop-Klicktest wird weiterhin als offen ausgewiesen.

Folgende Aussagen sind nach Prüfung des aktuellen Arbeitsstands zu umfassend:

- vollständige Bindung aller ausführbaren Journalschritte,
- Bestätigung des tatsächlich gespeicherten Team-Endzustands,
- Konfliktprüfung vor sämtlichen Wiederherstellungen und Host-Mutationen,
- vollständige Sperre aller unbekannten abhängigen Datenbestände,
- durchgängige Absicherung unklarer Lead-Wechsel,
- unabhängige Verifikation des tatsächlichen Skill-Endzustands,
- vollständige Legacy-Absicherung der neuen Abschlussmetadaten.

`STATUS.md:126` nennt außerdem den manuellen Desktop-Test als vor dem Dreizehntreview abzuschließenden Schritt. Dieser Test steht laut Auftraggeber noch aus.

**Fix:** Nach Ablage dieses Berichts die bestätigten Teilkorrekturen, die verbleibenden Findings und die weiterhin offenen manuellen Prüfungen getrennt dokumentieren.

---

# 7. Bestätigte Verbesserungen

Die folgenden Änderungen sind fachlich überzeugend und sollten bei der nächsten Korrekturrunde erhalten bleiben.

### 7.1 Session- und Journalbindung

- Gespeichertes `inferred` wird beim Parsen nicht mehr übernommen.
- Synthetische Legacy-Schritte durchlaufen die Bindungsprüfung.
- Ein indirekter Teamchat-Löschschritt verlangt den Wegfall der übrigen Mitglieder.
- Der reguläre Übergabeschritt prüft ursprünglichen Lead und erwarteten Nachfolger.
- `listChats` filtert nicht bestätigte und fremd referenzierte historische Chats.

### 7.2 Automationszuordnung

- `automationTargetSession()` trennt Ersteller- und Zielsession korrekt.
- Subagent-Ziele werden ausgeschlossen.
- Der neue K63-Test prüft einzelne Abweichungen von Eigentümer, Ziel, Prompt, Name, Trigger, Zeitzone und Pausenstatus.
- Der positive Kontrollfall bestätigt eine tatsächlich ausgeführte Automationslöschung.
- Der W99-Pfad erkennt erwartete Ersatzkandidaten vor der allgemeinen Konfliktsuche.

### 7.3 Unbestätigte Host-Antworten

- Verlorene Antworten bei Routineänderungen können durch erneute Listenabfrage bestätigt werden.
- Unklare Automationslöschungen beim Speichern behalten den Reparaturnachweis.
- Die Startup-Ersatzanlage wird beim getesteten kombinierten Fehler nicht mehr unmittelbar deaktiviert.
- Die Agentenlöschung prüft den tatsächlichen Lead nach einer verlorenen Übergabeantwort.
- Der neue K61-Kombinationstest erhält einen falsch wiedergefundenen Delegationschat ohne Prompt oder unberechtigte Löschung über weitere Starts.

### 7.4 Wiederherstellung und Tests

- JSON-`null` und ein fehlender Team-Instruktionseintrag werden getrennt beschrieben.
- Dauerhafte Titelmarkierungen verhindern bei den geprüften Wiederherstellungen das erneute Überschreiben des Individualtitels.
- Die Legacy-Historie bleibt im geprüften W98-Fall erhalten.
- Kombinierte Fehler beim Schreiben und Entfernen der Abschlussmarkierung werden sichtbar.
- Die Review-12-/13-Harness-Verwaltung behebt die konkret beanstandeten verlorenen Instanzen.
- Der W93-Test umfasst inzwischen eine kombinierte Änderung von Name, Arbeitsordner und Modell bei archivierter Session.

---

# 8. Checkliste für das Vierzehntreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K70:** Skill-Synchronisation nach die erforderliche Recovery und tatsächliche Dateiverifikation verschieben.
- [ ] **K71:** Gespeicherten Team-Endzustand vor Mitgliederbereinigung und Lead-Normalisierung prüfen.
- [ ] **K72:** Abhängige Datenbestandssperren in beide Richtungen vereinheitlichen.
- [ ] **K73:** Agenten-ID und ursprüngliche Automations-Snapshots vollständig und widerspruchsfrei binden.
- [ ] **K74:** Vollständige Konfliktprüfung vor Dateiwiederherstellung und Host-Mutationen durchführen.
- [ ] **K75:** `finalState` in Legacy-Migrationsvergleich und Abschlussvalidierung aufnehmen.
- [ ] **K76:** Unklare Lead-Wechsel beim regulären `saveTeam` dauerhaft absichern.

## Priorität 2 – Funktionale Korrekturen

- [ ] W102 – Legacy-Umbenennung ohne vorhandenen `automationName`.
- [ ] W103 – Wiederhergestelltes Memory vor Laufzeitregistrierung und Export laden.
- [ ] W104 – Automationsstatus und Eigentumsnachweise bei regulären Löschungen vereinheitlichen.
- [ ] W105 – Pausierte und abgeschlossene Signaturtreffer bei Ersatzanlagen ausschließen.
- [ ] W106 – Bereits fehlende Team-Sessions nachvollziehbar journalisieren.
- [ ] W107 – Tatsächliche Read/Grep-Host-Auswertung unabhängig prüfen.

## Priorität 3 – Tests und Dokumentation

- [ ] H46–H49 berücksichtigen.
- [ ] Alle bisherigen 257 Tests erhalten.
- [ ] Fehlerursachen in Regressionstests einzeln variieren.
- [ ] Positive Kontrollfälle für die kritischen Sperren ergänzen.
- [ ] Tatsächlich entstandene Journale, Sicherungen und Host-Zustände übernehmen.
- [ ] Gelöschte Session- und Automations-IDs über Harness-Wechsel reservieren.
- [ ] Kritische kombinierte Fehler über mindestens zwei weitere Neustarts prüfen.
- [ ] Agenten- und Teamdaten, Memory, Skills, Session-Instruktionen, Berechtigungen und Automationen vergleichen.
- [ ] Vollständigen manuellen Desktop-Klicktest für Editor, Chat, frühere Chats, Teams, Board, Routine und Dateioperationen dokumentieren.
- [ ] `npm run check` erneut erfolgreich ausführen.
- [ ] `npm run check:whitespace` erneut erfolgreich ausführen.
- [ ] `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-23-dreizehntreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 9. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Arbeitsstand | ✅ |
| Lint | ✅ |
| Server- und GUI-Typecheck | ✅ |
| 257 automatisierte Tests | ✅ |
| Zahlenmäßiger Erhalt der bisherigen 241 Tests | ✅ |
| Projekt-Whitespace-Prüfung | ✅ |
| Allgemeine Git-Whitespace-Prüfung | ✅ Laut Hauptagent |
| Lokale Gitleaks-Scans | ✅ Laut Hauptagent |
| Sichere Wiederherstellung ausgelagerter Skill-Dateien | ❌ |
| Bestätigung tatsächlicher abhängiger Datenbestände | ❌ |
| Vollständige Journal- und Automationsbindung | ❌ |
| Vollständige Konfliktprüfung vor externen Änderungen | ❌ |
| Vollständiger Legacy-Migrationsschutz | ❌ |
| Dauerhafte Absicherung unklarer Lead-Wechsel | ❌ |
| Tatsächliche Read/Grep-Host-Semantik | ⬜ |
| Vollständiger Desktop-Klicktest | ⬜ |
| Dokumentierte Schutzgarantien | 🟠 |

**Ergebnis: Nachreview erforderlich.**

Die Bootstrap-Ausnahme aus `AGENTS.md:50–52` setzt ein bestandenes unabhängiges Review voraus. Diese Voraussetzung ist für den geprüften Stand weiterhin nicht erfüllt.

**Kein Bootstrap-Commit, kein Push und keine Freigabe.**

Ich habe keine Repository-Dateien geändert, keine Commits erstellt, keine Pushes durchgeführt und keine Gitleaks-Scans ausgeführt.
