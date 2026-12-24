# Zehntreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** Repo-Reviewer `bot-repo-reviewer-0sxab`
**Prüfgegenstand:** Vollständiger gestagter Bootstrap-Stand
**Referenz:** `docs/reviews/2026-12-23-neuntreview.md`

## 1. Gesamturteil

# 🔴 Nachreview erforderlich – keine Bootstrap-Freigabe

Die Quality-Chain ist vollständig grün. Die Änderungen beheben mehrere konkrete Fehler des Neuntreviews, insbesondere den Verlust fremder Dateisicherungen, die nachträgliche Persistierung unvollständiger Laufzeitdatensätze im geprüften Fehlerpfad und die unzureichende Behandlung von Whitespace-Lesefehlern.

Bei der unabhängigen Prüfung der angrenzenden Fehlerpfade bleiben jedoch erhebliche Risiken für bestehende Nutzerdaten und externe OpenCode-Ressourcen.

| Ergebnis | Anzahl |
|---|---:|
| Kritische Findings | **8** |
| Warnungen | **7** |
| Hinweise | **3** |
| Erfolgreiche Tests | **212/212** |
| Erfolgreiche Testdateien | **13/13** |
| Gestagte Dateien | **74** |
| Bootstrap-Freigabe | **Nein** |

Besonders relevant sind weiterhin unzureichend abgesicherte Session-Eingriffe, die Wiederherstellung aus unvollständigen oder veralteten Löschjournalen und die Übernahme unbestätigter Routinen nach einem Neustart.

Die nachfolgend beschriebenen neuen Fehlerabläufe ergeben sich aus der statischen Prüfung der Implementierung. Ich habe dafür keine zusätzlichen Testdateien angelegt oder den Repository-Inhalt verändert.

---

## 2. Geprüfter Stand

### 2.1 Git-Zustand

Unabhängig anhand von Git-Status, gestagtem und ungestagtem Diff sowie Git-Historie geprüft:

| Merkmal | Ergebnis |
|---|---|
| Repository | `~/Projekte/open-code-bots` |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 74 |
| Hinzugefügte Zeilen | 35.509 |
| Ungestagte Änderungen | Keine |
| Unversionierte Dateien | Keine |
| Bootstrap-Ausnahme | Grundsätzlich anwendbar |

Der abschließende Git-Status zeigt weiterhin ausschließlich die gestagten Dateien.

### 2.2 Identifikation des geprüften Arbeitsstands

Da noch kein Commit existiert, dienen die Git-Blob-IDs zur Identifikation.

| Datei | Geprüfter Blob |
|---|---|
| `src/index.ts` | `c98632124bbd` |
| `src/shell-policy.ts` | `0cc736ceecb9` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `gui/init.ts` | `0047420bf22f` |
| `tests/review10.test.ts` | `047586683005` |
| `tests/review9.test.ts` | `e9459f5fddb9` |
| `tests/review8.test.ts` | `4be356d0682a` |
| `tests/review7.test.ts` | `54097fd9db08` |
| `tests/permissions.test.ts` | `32c79716196c` |
| `tests/gui-plugin.test.ts` | `b12e5b27ce86` |
| `tests/harness.ts` | `b3a2293c04bc` |
| `scripts/check-staged-whitespace.mjs` | `0bd583a2feac` |
| `README.md` | `8f2cff98caf1` |
| `PLAN.md` | `52617f3e1af7` |
| `STATUS.md` | `a5716b11c1a7` |
| Neuntreview-Bericht | `ad766a8948af` |

### 2.3 Unabhängige Verifikation

| Prüfung | Ergebnis | Herkunft |
|---|---|---|
| `git status --short --branch` | ✅ Vollständig gestagt | Selbst geprüft |
| `git diff --stat` | ✅ Leer | Selbst geprüft |
| `git diff --staged --stat` | ✅ 74 Dateien | Selbst geprüft |
| `git log -5 --oneline` | ✅ Noch keine Historie | Selbst geprüft |
| `npm run check` | ✅ Erfolgreich | Selbst ausgeführt |
| Oxlint | ✅ Erfolgreich | Selbst ausgeführt |
| TypeScript Server und Tests | ✅ Erfolgreich | Selbst ausgeführt |
| TypeScript GUI | ✅ Erfolgreich | Selbst ausgeführt |
| Vitest 5.1.2 | ✅ 212/212 | Selbst ausgeführt |
| `npm run check:whitespace` | ✅ 74 Textdateien | Selbst ausgeführt |
| `git diff --staged --check` | 🟡 Laut Hauptagent sauber | Eigene Ausführung gesperrt |
| Gitleaks-Verzeichnisscan | 🟡 Laut Hauptagent ohne Funde | Nicht selbst ausgeführt |
| Gitleaks-Indexscan | 🟡 Laut Hauptagent ohne Funde | Nicht selbst ausgeführt |
| Desktop-Panel nach Reload | 🟡 Bestätigt | Nutzerangabe |
| Vollständiger Desktop-Klicktest | ⏳ Ausstehend | Nutzerangabe |
| GitHub CI `quality` | ⏳ Ausstehend | Erst nach Bootstrap-Push |

**Vitest-Laufzeit:** 1,60 Sekunden.

Das Ergebnis des projektbezogenen Whitespace-Checks lautet:

> Staged whitespace check passed for 74 text file(s) (0 binary file(s) skipped), including hidden and extensionless files.

Der allgemeine Git-Whitespace-Check wurde durch das Berechtigungssystem abgewiesen. Das externe Scanprotokoll war ebenfalls nicht zugänglich. Die gemeldeten Ergebnisse übernehme ich daher ausschließlich als Angaben des Hauptagenten.

Gitleaks habe ich auftragsgemäß nicht ausgeführt.

---

## 3. Abgleich mit dem Neuntreview

### 3.1 Kritische Findings K36–K44

| ID | Gegenstand | Ergebnis |
|---|---|---|
| K36 | Session-Eigentumsprüfung | 🟡 Wesentliche Verbesserungen, weitere Eingriffspfade offen |
| K37 | Fremde und direkte Löschwiederholungen | ✅ Bestätigt |
| K38 | Fehlende Datendateien | 🟡 Direkter Fall behoben, datenbestandsübergreifende Lücke |
| K39 | Lead-, Titel- und Instruktionsrücknahme | 🟡 Journalisierung verbessert, Ausgangszustand unvollständig |
| K40 | Wiederholung fehlgeschlagener Persistierungen | 🟡 Geprüfte Persistierungsfehler behoben, weitere Recovery-Lücken |
| K41 | Veraltete Lösch-Snapshots | 🟡 Teilweise abgesichert |
| K42 | Explizite Git-Objektargumente | ✅ Ursprünglicher Fehler behoben; weitere Optionsprüfung erforderlich |
| K43 | Journalisierung der tatsächlichen Zielsession | 🟡 Session-Journalisierung bestätigt, Wiederauffindung weiterhin gefährdet |
| K44 | Unvollständige Reparaturdatensätze | 🟡 Fremd-Save behoben, Startup-Übernahme teilweise offen |

### 3.2 Warnungen W74–W80

| ID | Gegenstand | Ergebnis |
|---|---|---|
| W74 | Legacy-Migrationsziel | ✅ Kernkorrektur bestätigt |
| W75 | Dauerhafte Delegationsvormerkung | 🟡 Kombinierter Fehler getestet, Host-Paginierung und Erstellungsfehler offen |
| W76 | Tatsächliche Secret-Regeln des Hosts | 🔴 Weiterhin unbestätigt |
| W77 | Erhalt des Skill-Stagings | ✅ Geprüfter Fehlerpfad behoben |
| W78 | Ältere Löschjournale | 🟡 Erfolgsfall behoben, unsichere Zuordnung weiterhin möglich |
| W79 | Gemeinsame Memory-Sperre | ✅ Implementierung bestätigt |
| W80 | Team-Snapshot-Validierung | 🟡 Strukturell verbessert, fachliche Zuordnung und Originalerhalt offen |

### 3.3 Hinweise H33–H36

| ID | Gegenstand | Ergebnis |
|---|---|---|
| H33 | GUI-Fehlerregressionen | ✅ Geforderte Ergänzungen vorhanden |
| H34 | Aussagekraft der Regressionstests | 🟡 Deutlich verbessert, einzelne Lücken bleiben |
| H35 | Whitespace-Lesefehler | ✅ Bestätigt |
| H36 | Dokumentation und Schutzgarantien | 🟡 Teilweise korrigiert |

---

# 4. Kritische Findings

## 🔴 K45 – Weiterbestehende Teamchats werden ohne Eigentumsprüfung verändert

**Bezug:** K36, K39
**Dateien:** `src/index.ts:699–705, 3762–3775, 4995–5005, 6047–6072, 6232–6283, 6836–6875`

Die Eigentumsprüfung wurde für direkte und indirekte Session-Löschungen und für die wesentlichen Stop-Pfade ergänzt.

Bei einer Agentenlöschung mit verbleibenden Teammitgliedern fehlt sie jedoch vor der Lead-Übergabe:

```ts
await ctx.session.switchAgent({
  sessionID: plan.team.sessionID,
  agent: plan.leadID,
});
```

Auch das anschließende Ändern der Team-Anweisungen verwendet die gespeicherte Session-ID unmittelbar.

### Konkreter Ablauf

1. Ein Team enthält Lead A und Mitglied B.
2. Die gespeicherte Team-Session-ID verweist durch einen inkonsistenten Datenstand auf einen regulären Chat.
3. A wird entfernt.
4. Der Chat wird auf B umgestellt.
5. Titel, Berechtigungen und Anweisungen können verändert werden.

Der neue Test `tests/review10.test.ts:140–163` kontrolliert ausschließlich ein Team mit einem einzigen Mitglied. Dort führt die Entfernung zur Teamlöschung. Der Pfad eines weiterbestehenden Teams wird damit nicht erreicht.

Zusätzlich aktualisiert der Startup-Code ab Zeile 4995 die Titel gespeicherter Agenten- und Team-Sessions ohne vorherige Eigentumsprüfung.

### Fix

- Vor jedem Wechsel von Agent, Modell, Arbeitsordner, Titel, Berechtigungen oder Anweisungen die Session-Zuordnung bestätigen.
- Die gemeinsamen Eigentumshelper auch in `ensureTeamSession`, `saveTeam` und beim Startup verwenden.
- Bei widersprüchlichen Metadaten oder regulären Fremdreferenzen keine Host-Mutation ausführen.
- Regression mit mindestens zwei Teammitgliedern und einer fremden Session ergänzen.

---

## 🔴 K46 – Ein Löschjournal kann auf die Session eines anderen Teams zugreifen

**Bezug:** K36, K41, W80
**Dateien:** `src/index.ts:1017–1026, 1078–1105, 1110–1157, 1229–1239, 1289–1303, 1428–1435`

Beim Einlesen der Löschschritte wird eine im Journal gespeicherte `teamId` akzeptiert. Eine verbindliche Prüfung, ob diese Team-ID tatsächlich zur Löschtransaktion gehört, fehlt.

Die Eigentumsprüfung verwendet anschließend:

```ts
return isTeamOwnSession(
  step.teamId ?? intent.id,
  step.sessionID,
  info,
);
```

`isTeamOwnSession()` ignoriert bei der Prüfung regulärer Referenzen das übergebene Team.

### Konkreter Ablauf

- Löschjournal für Team A.
- Team A fehlt bereits in der gültigen `teams.json`.
- Ein inkonsistenter Session-Schritt enthält die ID von Team B und dessen Session.
- Die Session trägt korrekte Metadaten für Team B.
- Der Abgleich akzeptiert B als erwarteten Eigentümer und kann dessen Session entfernen.

Eine vergleichbare fehlende Bindung besteht bei gespeicherten Ersatzagenten und Automationslöschschritten.

Damit genügt eine gültige Eigentumsprüfung für die im Schritt genannte Ressource, obwohl der übergeordnete Löschvorgang eine andere Ressource betrifft.

### Fix

- Bei Team-Löschungen `step.teamId === intent.id` verbindlich verlangen.
- Bei Agentenlöschungen Team-Schritte ausschließlich für nachweislich betroffene Team-Snapshots zulassen.
- Session-ID, Agenten-ID, Ersatzagent und Automations-ID gegen den jeweiligen Ausgangsdatensatz prüfen.
- Widersprüchliche Journale unverändert als Reparaturfall erhalten.
- Regression mit zwei vollständig gültigen Teams und einem falsch zugeordneten Journalschritt ergänzen.

---

## 🔴 K47 – Fehlende Agentendaten können zum Verlust bestehender Teammitgliedschaften führen

**Bezug:** K38, K41
**Dateien:** `src/index.ts:2084–2089, 2457–2468, 2525–2565, 2949–2954, 4980–4985, 6894–6909, 7009–7015`

Die neue Sperre `assertNoUnknownDeletionBase()` überprüft nur Journale derselben Art:

```ts
if (intent.kind !== kind) continue;
```

Beim Laden von Teams werden gleichzeitig sämtliche Mitglieder entfernt, für die kein Agent geladen wurde:

```ts
.filter((id) => isSafeRecordID(id) && !!getRecord(id))
```

### Konkreter Ablauf

1. `agents.json` fehlt.
2. Ein offener Agenten-Löschvorgang mit Sicherung existiert.
3. Die gültige `teams.json` enthält mehrere Teams.
4. `loadRecords()` lädt keine Agenten.
5. `loadTeams()` entfernt die Mitglieder aus den Laufzeitdefinitionen.
6. Ein anderer, zulässiger Team-Löschvorgang persistiert die verbleibenden Teams.
7. Deren Mitgliedschaften werden dauerhaft als leere Listen gespeichert.

Die Sperre für `agents.json` greift hierbei korrekt. Die davon abhängige `teams.json` bleibt beschreibbar.

Umgekehrt kann ein Agenten-Löschjournal mit Team-Snapshots bei fehlender `teams.json` den Teamdatenbestand aus einer unvollständigen Teilmenge wiederherstellen und persistieren.

### Fix

- Abhängigkeiten der Datenbestände beim Recovery ausdrücklich berücksichtigen.
- Bei unbekanntem Agentenbestand keine Teammitgliedschaften dauerhaft herausfiltern.
- Agenten-Löschjournale mit Team-Snapshots ebenfalls als relevante Sperre für Team-Persistierungen behandeln.
- Fehlenden Bestand und nachweislich gültige leere Liste getrennt behandeln.

**Regression:** Zwei Teams, fehlende `agents.json`, offenes Agentenjournal und anschließende Löschung eines anderen Teams. Die ursprünglichen Mitgliedschaften des verbleibenden Teams müssen vollständig erhalten bleiben.

---

## 🔴 K48 – Bereits gelöschte frühere Chats können den Reparaturfall dauerhaft blockieren

**Bezug:** K40, K41
**Dateien:** `src/index.ts:1667–1673, 1855–1859, 1885–1906, 5523–5527, 6138–6177, 6357–6371`

Die neue Kompatibilitätsprüfung für Agenten-Snapshots entfernt bereits bestätigte Session-Löschungen aus der Liste erlaubter früherer Sessions:

```ts
const allowedPrevious = [
  ...(snap.previousSessions ?? [])
    .filter((id) => !deletionSet.has(id)),
  ...
];

if (!record.previousSessions.every(
  (id) => allowedPrevious.includes(id)
)) return false;
```

Die eigentliche Entfernung der gelöschten Referenzen aus dem Agentendatensatz erfolgt erst **nach** dieser Prüfung.

### Konkreter Ablauf

1. Ein Agent besitzt einen aktuellen Chat und mindestens einen früheren Chat.
2. Beide werden beim Löschen erfolgreich aus OpenCode entfernt.
3. Die Persistierung von `agents.json` scheitert.
4. Der ursprüngliche Agentendatensatz enthält weiterhin die frühere Session-ID.
5. Beim Neustart lehnt `agentRecordMatchesDeletion()` diesen erwartbaren Ausgangszustand ab.
6. Der Code erreicht die Bereinigung der veralteten Referenzen nicht.

Der Fall kann dadurch bei jedem Neustart erneut offenbleiben. Auch eine direkte Löschwiederholung wird vom verbliebenen Journal blockiert.

### Testlücke

`tests/review10.test.ts:899–954` verwendet einen einzelnen aktuellen Chat und ein Journal ohne vollständigen Agenten-Snapshot. Die problematische Bedingung wird nicht ausgeführt.

### Fix

- Den unveränderten ursprünglichen Session-Snapshot als gültigen Vorzustand akzeptieren.
- Zusätzlich den exakt um bestätigte Löschungen bereinigten Zustand akzeptieren.
- Nach erfolgreicher Bereinigung persistieren und erst danach das Journal entfernen.
- Mit aktuellem Chat, mehreren früheren Chats, Persistierungsfehler und weiterem Neustart testen.

---

## 🔴 K49 – Beschädigte Team-Snapshots verlieren ihre Originaldaten; fremde Snapshots können übernommen werden

**Bezug:** K41, W80
**Dateien:** `src/index.ts:930–955, 1110–1157, 1676–1749, 1788–1795, 1832–1836, 2484–2496`

### A. Verlust der ursprünglichen Reparaturdaten

Bei einem Validierungsfehler wird die gesamte Snapshot-Liste entfernt:

```ts
} catch {
  snapshotConflict = true;
  teamSnapshots = [];
}
```

Beim folgenden Recovery wird das normalisierte Journal wieder geschrieben:

```ts
if (check.state === "unknown" || intent.snapshotConflict) {
  await writeDeletionIntent(intent).catch(() => undefined);
  continue;
}
```

Die Reparaturmeldung bleibt sichtbar. Die ursprünglichen Snapshot-Inhalte können dabei dauerhaft verloren gehen.

Enthält ein Journal mehrere gültige und einen beschädigten Snapshot, betrifft das auch die gültigen Sicherungsdaten.

Der Verlust der Snapshot-Zuordnung schwächt zusätzlich die Mutationssperren, die betroffene Teams über `intent.teamSnapshots` identifizieren.

### B. Fehlende fachliche Zuordnung

Die Validierung kontrolliert unter anderem sichere IDs und Array-Formen. Folgende Bedingungen werden nicht verbindlich geprüft:

- Gehört der Snapshot zur betroffenen Löschtransaktion?
- Enthält ein Agenten-Löschsnapshot den betroffenen Agenten?
- Ist der Lead Mitglied des Teams?
- Sind alle referenzierten Mitglieder vorhanden?
- Handelt es sich um eine zulässige Session-Zuordnung?

Fehlt ein Team im aktuellen Bestand, fügt `buildRestoredTeams()` den Snapshot unmittelbar ein.

### C. Zu großzügige Übernahme eines neueren Lead-Zustands

`teamSnapshotMatchesCurrent()` akzeptiert bei Agentenlöschungen neben dem ursprünglichen Lead auch das erste verbleibende Mitglied und `null`.

Dadurch kann beispielsweise ein neuer Lead bei unveränderter Mitgliederliste als kompatibel gelten, obwohl die Löschung des betroffenen Mitglieds keinen Lead-Wechsel erfordert hätte. Der alte Snapshot überschreibt anschließend den neueren Zustand.

### Testlücke

`tests/review10.test.ts:764–799` prüft die Existenz der Journaldatei und die Anzeige des Reparaturfalls. Der ursprüngliche Dateiinhalt wird nicht verglichen.

Der Test ab Zeile 346 verändert Agent und Team gleichzeitig. Wegen der vorausgehenden abgelehnten Agentenprüfung wird der Teamvergleich in diesem Szenario nicht erreicht.

### Fix

- Beschädigte Originaljournale unverändert erhalten.
- Diagnosedaten separat erfassen.
- Fachliche Beziehungen zwischen Journal, Snapshot, Team, Mitgliedern und Lead validieren.
- Ausschließlich den tatsächlichen Vorzustand und den exakt berechneten Zwischenzustand der Transaktion akzeptieren.
- Unabhängige Regressionen für einen veralteten Team-Snapshot bei unverändertem Agenten ergänzen.

---

## 🔴 K50 – Legacy-Ersatzautomationen können einem falschen Agenten zugeordnet werden

**Bezug:** W78, K41
**Dateien:** `src/index.ts:1173–1193, 1442–1500, 1527–1557, 1594–1610, 3528–3558`

Die erfolgreiche Zuordnung einer älteren Ersatzautomation anhand des aktuellen Agentendatensatzes funktioniert im neuen Regressionstest.

Bei einer bekannten Ersatz-ID erfolgt die Suche jedoch unmittelbar über die Automations-ID:

```ts
live = automationData.find(
  (item) => automationIDOf(item) === wanted
);
```

Die vollständige Signaturprüfung wird nur verwendet, wenn diese Suche keine Automation liefert.

Findet der Code die ID, prüft er anschließend lediglich die Zielsession. Fehlt im Legacy-Journal auch die Session-ID, kann die Zielsession aus der gefundenen Automation übernommen werden.

Eine Bestätigung des Session-Eigentümers fehlt.

### Mögliche Folgen

- Eine fremde Automation wird als Routine des aktuellen Agenten gespeichert.
- Eine fremde Session wird als aktueller Agentenchat übernommen.
- Die tatsächliche Automation und die gespeicherte Routine können unterschiedliche Prompts oder Trigger besitzen.
- Eine spätere Routineänderung kann die falsch zugeordnete Automation entfernen.

### Fix

Auch bei einer bekannten Automations-ID verbindlich prüfen:

1. Tatsächlicher Session-Eigentümer.
2. Ausschluss regulärer Fremdreferenzen.
3. Action-Typ und Prompt.
4. Automationsname.
5. Vollständiger Trigger einschließlich Zeitzone.
6. Kompatibilität zum bestehenden Agenten- und Automationszustand.

Bei unvollständigen oder widersprüchlichen Informationen muss das Journal offenbleiben.

**Regression:** Legacy-Journal ausschließlich mit Ersatz-ID sowie Varianten mit fremder Session, falschem Prompt und abweichendem Trigger.

---

## 🔴 K51 – Wiederherstellung einer umbenannten Routine kann weiterhin Doppelautomationen erzeugen

**Bezug:** K43, K35
**Dateien:** `src/index.ts:3033–3056, 3164–3185, 3538–3542, 3997–4018, 4129–4157, 4171–4189, 4209–4225, 4592–4598, 4750–4756`

Die tatsächliche Zielsession wird inzwischen vorab journalisiert. Der Pflicht-Callback ist vorhanden.

Bei der Wiederherstellung nach einer Agentenumbenennung können jedoch der journalisierte Name und der tatsächliche Automationsname voneinander abweichen.

`restoreOldRoutineWithJournal()` erhält den geänderten Agenten als `template` und den ursprünglichen Namen separat als `agentName`.

Das Journal verwendet den ursprünglichen Namen:

```ts
name: agentName
```

Die Wiederherstellung erzeugt den temporären Agenten dagegen aus dem übergebenen Template. Der Standardname der Automation wird daraus gebildet:

```ts
name: routine.name?.trim() || `Agent-Routine: ${record.name}`
```

### Konkreter Ablauf

1. Agent „Alt“ besitzt eine aktive Routine ohne eigenen Routinennamen.
2. Er wird in „Neu“ umbenannt; gleichzeitig ändert sich die Routine.
3. Ein Fehler erzwingt die Wiederherstellung der alten Routine.
4. Die erzeugte Ersatzautomation erhält den Standardnamen „Agent-Routine: Neu“.
5. Das Journal erwartet „Agent-Routine: Alt“.
6. Die Aktualisierung der Automations-ID im Journal und die anschließende Kompensation scheitern.
7. Beim Neustart findet die Signatursuche die bereits laufende Ersatzautomation nicht.
8. Eine weitere Automation kann angelegt werden.

Damit bleibt das ursprüngliche Doppelanlagenrisiko unter einer zusätzlichen Konfigurationsänderung bestehen.

### Fix

- Für die Wiederherstellung konsequent den ursprünglichen Agentendatensatz verwenden.
- Die tatsächlich an den Host übergebene vollständige Automationskonfiguration vorab journalisieren.
- Name, Prompt, Trigger, Verzeichnis und Zielsession aus derselben bestätigten Beschreibung ableiten.
- Fehlerkombination einschließlich Umbenennung und mindestens zwei Neustarts testen.

---

## 🔴 K52 – Frühe Routinefehler können nach Neustart eine unvollständige Konfiguration aktivieren

**Bezug:** K44, W70
**Dateien:** `src/index.ts:3022–3027, 3118–3162, 3355–3416, 4444–4465, 4533–4584, 4702–4738, 4869–4892`; `tests/review9.test.ts:694–744`

Die Trennung durch `incompleteRecords` behebt den im Neuntreview beschriebenen Fremd-Save im späteren Fehlerpfad.

Die Markierung `incompleteConfig` wird jedoch erst in einem bestimmten Rücknahmepfad gesetzt.

Scheitern bereits unmittelbar nach Automationsanlage das Journal-Update und die Entfernung der neuen Automation, gelangt der Code in den Zweig `keepNewAutomation`.

Dort bleibt ein Journal mit der aktiven neuen Routine zurück. Die zusätzlichen Konfigurationsänderungen sind zu diesem Zeitpunkt noch nicht vollständig gespeichert. `incompleteConfig` wird hier nicht gesetzt.

### Konkreter Ablauf

1. Bestehender Agent besitzt altes Memory, alte Skills und bisherige Berechtigungen.
2. Beim Speichern werden diese Felder und die Routine geändert.
3. Die neue Automation entsteht.
4. Journalaktualisierung und Kompensation scheitern.
5. Die bisherigen regulären Agentendaten bleiben zunächst erhalten.
6. Nach einem Neustart übernimmt die Recovery die neue Routine und gegebenenfalls den neuen Namen.
7. Memory, Skills, Aufgabenbeschreibung oder Berechtigungen können weiterhin dem alten Stand entsprechen.
8. Der Reparaturfall wird bereinigt.

Das kann eine laufende Automation mit einer anderen Agentenkonfiguration verbinden als beim ursprünglichen Speichern vorgesehen.

Auch bei einem späteren Fehler bleibt die Absicherung abhängig davon, dass das nachträgliche Schreiben von `incompleteConfig` erfolgreich ist.

### Testbeleg

`tests/review9.test.ts:694–744` simuliert bereits den kombinierten frühen Fehler und erwartet anschließend die Übernahme der neuen Automation und die Bereinigung des Journals.

Die geänderte Memory-Konfiguration wird nach dem Neustart dabei nicht überprüft.

### Fix

- Bereits vor der ersten externen Automationsänderung den Status der gesamten Konfiguration dauerhaft erfassen.
- Zwischen vorbereiteter, extern angelegter und vollständig persistierter Konfiguration unterscheiden.
- Bei zusätzlichen unbestätigten Konfigurationsänderungen keine automatische Teilübernahme durchführen.
- Den bestehenden Regressionstest um Memory, Skills, Berechtigungen, Agentenfelder, fremden Save und weiteren Neustart erweitern.

---

# 5. Warnungen

## 🟠 W81 – Der Team-Wiederherstellungsvorschlag kann nach dem Host-Abgleich veraltet sein

**Bezug:** K40
**Dateien:** `src/index.ts:1250–1276, 1720–1751, 1860–1878, 1906`

`buildRestoredTeams(intent)` wird vor `reconcileDeletionExternalSteps()` aufgerufen.

Der Host-Abgleich kann anschließend weitere Session-Löschungen bestätigen und `intent.deletedSessions` erweitern.

Der bereits berechnete Teamvorschlag berücksichtigt diese zusätzlichen Bestätigungen nicht.

Bei einem Absturz zwischen erfolgreicher externer Teamchat-Löschung und dauerhafter Bestätigung kann dadurch eine bereits entfernte Session-ID im Teamdatensatz erhalten bleiben. Das Journal kann anschließend verschwinden.

**Fix:** Vorprüfung der Snapshot-Kompatibilität beibehalten, den endgültigen Teamzustand nach dem Host-Abgleich erneut berechnen und anschließend persistieren.

**Regression:** Geplanter Team-Session-Schritt, nicht mehr vorhandene Host-Session und zunächst leeres `deletedSessions`.

---

## 🟠 W82 – Die Delegationssuche verarbeitet nur die erste Host-Seite

**Bezug:** W75
**Dateien:** `src/index.ts:562–590, 617–637, 707–717, 5842–5852`; `tests/harness.ts:224`

Die tatsächliche installierte OpenCode-Schnittstelle wurde überprüft.

Der Promise-Adapter verfügt über `session.list`:

- `node_modules/@opencode/plugin/dist/promise/adapter.js:524–528`

Die Antwort enthält `data` und einen Cursor:

- `node_modules/@opencode/client/dist/effect/api/api.d.ts:168–186`

Die Protokolldefinition dokumentiert standardmäßig die neuesten **50 Sessions**:

- `node_modules/@opencode/protocol/dist/groups/session.js:80–83, 102–110`

Die Implementierung ruft dagegen einmalig `api.list({})` auf.

Eine ältere Delegationssession bleibt dadurch möglicherweise dauerhaft unauffindbar. Eine auf der ersten Seite scheinbar eindeutige Vormerk-ID kann außerdem auf einer weiteren Seite erneut vorkommen.

Der Harness liefert alle Sessions in einer einzigen Antwort. Der neue Test kann diese Abweichung daher nicht erkennen.

Zusätzlich prüft `isDelegationOwnSession()` eine vorhandene `pendingId` beim abschließenden Eigentumsabgleich nicht.

**Fix:** Alle Seiten über `cursor.next` abarbeiten, Eindeutigkeit über den vollständigen Bestand feststellen und vorhandene Vormerk-IDs unmittelbar vor der Bereinigung erneut vergleichen.

---

## 🟠 W83 – Unklarer Ausgang einer externen Anlage kann die letzte Vormerkung entfernen

**Bezug:** W75, K43
**Dateien:** `src/index.ts:3880–3884, 4014–4018, 4531–4563, 4662–4669, 5227–5233`

Bei einem Fehler aus `createDelegationSession()` entfernt der Aufrufer die zuvor dauerhaft angelegte Vormerkung wieder.

Ein Fehler oder eine unvollständige Antwort beweist jedoch nicht in jedem Fall, dass der Host keine Session angelegt hat.

Ein vergleichbares Risiko besteht bei der Routine-Anlage: Die Automation kann extern entstanden sein, obwohl der Aufrufer keine verwertbare ID erhalten hat.

**Fix:** Eindeutig abgelehnte und unbestätigte externe Anlagen unterscheiden. Bei unklarem Ausgang die Vormerkung erhalten und über technische Metadaten beziehungsweise eine eindeutige Automationszuordnung abgleichen.

**Regression:** Host legt die Ressource an und liefert anschließend einen Fehler oder eine unvollständige Antwort.

---

## 🟠 W84 – Abort- und Bereinigungspfade unterscheiden aktive Delegationen weiterhin unvollständig

**Bezug:** K36, W75
**Dateien:** `src/index.ts:793–800, 5172–5177, 5234–5247, 5830–5852, 6905–6910`

Der Abort-Handler unterbricht `delegation.sessionID` unmittelbar. Die gemeinsamen Eigentumsprüfungen werden dabei nicht verwendet.

Außerdem verarbeitet `retryPendingDelegationCleanups()` sämtliche passenden Einträge, einschließlich `active: true`.

Die Darstellung in `list()` wurde verbessert: Aktive Session-Zuordnungen werden ausgeblendet. Die noch laufenden Vormerkungen vor der Session-Anlage werden weiterhin als offene Reparaturfälle angezeigt.

**Fix:** Aktive Vorgänge, abgebrochene Vorgänge und tatsächlich fehlgeschlagene Bereinigungen eindeutig unterscheiden. Beim Abort dieselbe Eigentumsprüfung wie bei `stopTeam` verwenden und aktive Vorgänge nur nach einem ausdrücklich eingeleiteten Abbruch bereinigen.

---

## 🟠 W85 – Die Rücknahme rekonstruiert Titel und Anweisungen aus lokalen Daten

**Bezug:** K39
**Dateien:** `src/index.ts:1306–1398, 5934–5946, 6016–6043, 6233–6245`

Die neue Journalisierung von Lead-Wechseln und gewöhnlichen Mitgliedschaftsänderungen ist vorhanden.

Die als ursprüngliche Werte gespeicherten Daten entstehen jedoch über:

```ts
instruction: lead ? buildTeamInstructions(plan.team, lead) : null,
title: teamSessionTitle(plan.team),
```

Ein tatsächlich im Host abweichender Titel oder eine abweichende Instruktion wird dadurch nicht gesichert.

Außerdem unterscheidet der Rücknahmepfad nicht zuverlässig zwischen einem ursprünglich fehlenden Instruktionseintrag und einem Eintrag mit einem bestimmten Inhalt.

**Fix:** Vor der ersten Mutation den tatsächlichen Host-Titel und den vorhandenen Instruktionseintrag lesen. Die Abwesenheit eines Eintrags explizit journalisieren und bei der Rücknahme gegebenenfalls `entry.remove` verwenden.

---

## 🟠 W86 – `git show` übernimmt weiterhin Optionen zur Auswahl von Referenzgruppen

**Bezug:** K42
**Dateien:** `src/shell-policy.ts:99–106, 156, 579–585, 636–653`; `tests/permissions.test.ts:418–458`; `tests/review7.test.ts:1120–1148`

Explizite Positionsargumente und Pfade werden inzwischen zuverlässig aus der automatischen Freigabe ausgeschlossen.

`GIT_SHOW_FLAGS` übernimmt jedoch die gesamte Flag-Menge von `GIT_LOG_FLAGS`, darunter:

- `--all`
- `--branches`
- `--tags`
- `--remotes`

In Kombination mit einem Metadatenflag passieren solche Referenzauswahlen die lokale Prüfung.

Damit ist die im Kommentar beschriebene Beschränkung auf implizites `HEAD` nicht vollständig umgesetzt.

Eine konkrete Inhaltsausgabe über eine solche Referenzgruppe habe ich in diesem Repository nicht praktisch nachgewiesen. Der Repository-Stand enthält noch keine Commits und keine entsprechende Testhistorie.

**Fix:** Eine eigenständige minimale `git show`-Allowlist definieren und sämtliche Optionen zur Erweiterung der Objektauswahl ausschließen. Die vier Varianten durch Policy- und registrierte Permission-Hook-Tests absichern.

---

## 🟠 W87 – Die tatsächliche Secret-Matcher-Semantik bleibt unbestätigt

**Bezug:** W76, W68
**Dateien:** `src/permissions.ts:83–176`, `src/index.ts:5469–5485`, `tests/permissions.test.ts:17–47`, `README.md:79`

Der installierte Permission-Hook verarbeitet ausschließlich `shell`.

Die Read- und Grep-Tests verwenden weiterhin einen eigenen Matcher, dessen Implementierung unter anderem folgende Annahmen enthält:

- Zeichenklassen werden ausgewertet.
- `*` kann Verzeichnisgrenzen überschreiten.
- Die letzte passende Regel entscheidet.

Die tatsächliche OpenCode-Auswertung von `read` und `grep` wurde damit weiterhin nicht unabhängig bestätigt.

Die Einschränkung in der README ist sinnvoll und vorhanden.

**Fix:** Die bestehende Secret-Matrix gegen den tatsächlich eingesetzten OpenCode-Host prüfen. Dabei insbesondere absolute Pfade, Groß-/Kleinschreibung, verschachtelte geschützte Verzeichnisse, Beispieldateien und die tatsächliche Ressourcenbildung bei `grep` einbeziehen.

---

# 6. Hinweise

## 🟡 H37 – Mehrere Regressionstests erreichen den angekündigten Fehlerpfad nicht vollständig

**Bezug:** H34

| Datei | Zeilen | Verbleibende Lücke |
|---|---|---|
| `tests/review10.test.ts` | 237–262 | Team-Neuanlage ohne Mitglieder; die erwartete Fehlermeldung akzeptiert auch die normale Mitgliedervalidierung. |
| `tests/review10.test.ts` | 266–344 | Persistierungsfehler nur einmal; der weitere Neustart übernimmt die zuvor wiederhergestellte Board-Datei nicht in die Fixture. |
| `tests/review10.test.ts` | 346–393 | Agent und Team gleichzeitig verändert; die separate Team-Kompatibilitätsprüfung wird nicht erreicht. |
| `tests/review10.test.ts` | 457–533 | Später Save-Fehler abgedeckt; früher Journalfehler und fehlgeschlagene Speicherung der Reparaturmarkierung fehlen. |
| `tests/review10.test.ts` | 643–680 | Testname verspricht Neustart; tatsächlich wird `list()` im selben Harness aufgerufen. |
| `tests/review10.test.ts` | 682–725 | Ersatz-ID und Ersatz-Snapshot vorhanden; die dokumentierte Variante ausschließlich mit Ersatz-ID fehlt. |
| `tests/review10.test.ts` | 728–762 | `toBeTruthy()` prüft die Promise-Objekte; das tatsächliche Tool-Ergebnis und ein nachgewiesenes Warten der Löschung fehlen. |
| `tests/review10.test.ts` | 764–799 | Dateiexistenz geprüft, ursprünglicher beschädigter Snapshot-Inhalt nicht geprüft. |
| `tests/review10.test.ts` | 899–954 | Kein vollständiger Agenten-Snapshot, keine früheren Chats, im ersten Recovery noch eine als gelöscht markierte Host-Session vorhanden. |
| `tests/review9.test.ts` | 363–423 | Testname nennt beide Persistierungsreihenfolgen; die Fixture beschreibt einen einzelnen vorbereiteten Zustand. |

Für K43 fehlt weiterhin eine vollständige Regression der zusätzlichen Rücknahmepfade nach Routinefehler, spätem Save-Fehler und Chatwechsel mit kombiniertem Journal- und Kompensationsfehler.

**Empfehlung:** Für jeden Fehlerpfad den tatsächlich erreichten Schritt, die Anzahl der externen Ressourcen, die Dateiinhalte und mindestens einen weiteren Neustart ausdrücklich prüfen.

---

## 🟡 H38 – Dokumentierte Schutzgarantien und Review-Status nachführen

**Bezug:** H36
**Dateien:** `README.md:126–128`, `PLAN.md:185–195`, `STATUS.md:57–65, 98`

Folgende Angaben benötigen eine Aktualisierung:

- `README.md:126` nennt weiterhin eine ausstehende Bestätigung durch das Neuntreview.
- `PLAN.md:185` enthält ebenfalls diesen inzwischen überholten Status.
- `STATUS.md:58` beschreibt die Eigentumsprüfung umfassender als die Implementierung.
- `STATUS.md:59` beschreibt die Datenbestandssperre und Snapshot-Kompatibilität zu weitgehend.
- `STATUS.md:60` suggeriert eine vollständige Wiederherstellung der vorherigen Host-Werte.
- `STATUS.md:62–64` formuliert die Wiederherstellungs- und Legacy-Garantien umfassender als die geprüften Pfade.
- `STATUS.md:65` überschätzt einzelne Regressionen hinsichtlich Persistierungsreihenfolgen und Neustarts.
- `STATUS.md:98` fordert den vollständigen Desktop-Test vor dem Zehntreview. Dieser ist weiterhin offen.

Positiv ist, dass das Neuntreview inzwischen korrekt dokumentiert und unter `docs/reviews/` abgelegt wurde.

**Empfehlung:** Bestätigte, teilweise bestätigte und weiterhin offene Korrekturen pro Finding unterscheiden. Die verbleibenden Freigabebedingungen ausdrücklich dem Elftreview zuordnen.

---

## 🟡 H39 – Legacy-Migration stärker gegen abweichende Zielzustände testen

**Bezug:** W74
**Dateien:** `src/index.ts:2292–2345`, `tests/review10.test.ts:537–587`

Die alte unmittelbare Löschung des Legacy-Journals bei vorhandenem Migrationsziel wurde entfernt.

Das Ziel wird jetzt gelesen, geparst und anhand der Agenten-ID, Automations-IDs und Routinen verglichen. Auch die frühere Kürzung der Agenten-ID bei der Transaktions-ID entfällt.

Der neue Test verwendet allerdings gleichzeitig einen anderen Agenten und abweichende Routinen.

Zusätzliche isolierte Regressionen sollten prüfen:

- beschädigtes Ziel-JSON;
- identische Agenten-ID mit abweichender Automation;
- identische Routinen mit widersprüchlicher Session-Zuordnung;
- vollständig identisches Migrationsziel;
- unterbrochene Migration zwischen Zielschreiben und Entfernung der Quelldatei.

Die Dokumentation sollte außerdem präzisieren, welche Felder tatsächlich verglichen werden. Session-Snapshots und weitere Recovery-Metadaten gehören aktuell nicht zum vollständigen Vergleich.

---

# 7. Testbestand und Regressionserhalt

## 7.1 Erhalt der bisherigen 192 Tests

| Testbereich | Neuntreview | Zehntreview |
|---|---:|---:|
| `tests/server.test.ts` | 72 | 72 |
| `tests/review7.test.ts` | 24 | 24 |
| `tests/review8.test.ts` | 19 | 19 |
| `tests/review9.test.ts` | 19 | 19 |
| `tests/review10.test.ts` | – | 19 |
| `tests/gui-plugin.test.ts` | 19 | 20 |
| Übrige Tests | 39 | 39 |
| **Gesamt** | **192** | **212** |

Der bisherige Testumfang ist zahlenmäßig erhalten. Die Erweiterung besteht aus 19 neuen Review-10-Tests und einem zusätzlichen GUI-Test.

Die Suche nach üblichen Skip-, Todo-, Only- und vergleichbaren Markierungen ergab keine relevanten Treffer.

Mehrere überarbeitete Tests enthalten zusätzliche Assertions. Die unveränderten Blob-IDs unter anderem von `tests/server.test.ts` bestätigen dort den bisherigen Bestand.

**Prüfgrenze:** Wegen der fehlenden Commit-Historie und eingeschränkter historischer Blob-Zugriffe kann ich nicht für jede einzelne frühere Assertion einen vollständigen historischen Identitätsnachweis liefern.

## 7.2 Neue Review-10-Regressionen

| Bereich | Tests | Bewertung |
|---|---:|---|
| Session-Eigentum und Interrupts | 3 | Gute Erweiterung |
| Löschkonflikte und fehlende Datendateien | 3 | Direkte Fälle überwiegend abgedeckt |
| Snapshot-Wiederherstellung und veraltete Daten | 2 | Zusätzliche isolierte Fälle erforderlich |
| Handoff und unvollständige Agenten | 2 | Geprüfte Fehlerpfade funktionieren |
| Legacy-Migration und Delegationsvormerkung | 2 | Host-Paginierung fehlt |
| Skill-Staging | 1 | Dateiinhalte geprüft, Neustart fehlt |
| Legacy-Ersatzautomation | 1 | Erfolgsfall vorhanden |
| Memory-Synchronisierung | 1 | Assertion verbessern |
| Beschädigte Snapshots | 1 | Originalinhalt ergänzen |
| Automations-Journal und Persistierungsfehler | 3 | Gute gezielte Fehler-Injektionen |
| **Gesamt** | **19** | |

## 7.3 Bestätigte Verbesserungen früherer Regressionen

- `tests/review7.test.ts:487` kontrolliert inzwischen unerwünschte Interrupts.
- `tests/review8.test.ts:677–700` prüft die explizite erwartete Zeitzone gegenüber einer fehlenden Host-Zeitzone.
- `tests/review9.test.ts:582–592` kontrolliert alle 105 Memory-Appends einschließlich Reihenfolge und Anzahl.
- `tests/review9.test.ts:868–919` verwendet eine koordinierte Überlappung beim Board-Schreiben und Lead-Wechsel.
- `tests/review10.test.ts:803–837` unterbricht gezielt den eigenständigen Automations-Journalschritt.
- `tests/review10.test.ts:839–897` simuliert einen erfolgreichen Team-Persist, fehlgeschlagenen Agenten-Persist und fehlgeschlagene Team-Rücknahme.

Diese Ergänzungen erhöhen die Aussagekraft gegenüber dem Neuntreview wesentlich.

---

# 8. GUI-Prüfung

## 8.1 Automatisierte GUI-Tests

`tests/gui-plugin.test.ts` enthält inzwischen 20 erfolgreiche Tests, darunter zwei strukturelle Prüfungen und 18 GUI-Tests.

| Funktion | Ergebnis |
|---|---|
| Manifest und Exports | ✅ |
| SVG-Avatare | ✅ |
| Panel-, Menü- und Dialogregistrierung | ✅ |
| Agent bearbeiten und speichern | ✅ |
| Agenten-Speicherfehler | ✅ |
| Bestehenden Chat öffnen | ✅ |
| Neuen Chat erzeugen | ✅ |
| Chatfehler | ✅ |
| Team-Board laden | ✅ |
| Team-Board speichern | ✅ |
| Board-Ladefehler und Retry | ✅ |
| Board-Speicherkonflikt und Retry | ✅ |
| Verspätete Agenten-Speicherantworten | ✅ |
| Verspätete Team-Speicherantworten | ✅ |
| Verspätete Board-Ladefehler | ✅ |
| Verspätete Board-Speicherfehler | ✅ |
| Skill-Dialog und Validierung | ✅ |
| Import und Export | ✅ |
| Workspace-Exportfehler | ✅ |
| Bestätigungsdialoge | ✅ |
| Abgelehnte Host-Capabilities | ✅ Mock |
| Zeitzonen und Intervalle | ✅ |

### H33 – Geforderte Ergänzungen

Alle drei Ergänzungen sind vorhanden:

1. **Verschwinden des Konflikttextes nach erfolgreichem Retry:**
   `tests/gui-plugin.test.ts:775–782`

2. **Verspätete fehlgeschlagene Board-Speicherantwort nach Navigation:**
   `tests/gui-plugin.test.ts:950–977`

3. **Tatsächlicher Fehler des simulierten Workspace-Speichervorgangs:**
   `tests/gui-plugin.test.ts:1102–1119`

Die Implementierung in `gui/init.ts:750–799` enthält die passenden Prüfungen von Team-ID, Ladegeneration und Editorgeneration sowie die Bereinigung des Fehlerzustands nach erfolgreichem Save.

**H33 ist damit für den geforderten automatisierten Umfang bestätigt.**

## 8.2 Manueller Desktop-Test

| Schritt | Status |
|---|---|
| Plugin nach Reload sichtbar | ✅ Nutzerbestätigung |
| Agent im Desktop-Editor anlegen und bearbeiten | ⏳ Offen |
| Bestehenden Chat öffnen | ⏳ Offen |
| Neuen Chat erzeugen | ⏳ Offen |
| Team erstellen und Board bearbeiten | ⏳ Offen |
| Routine anlegen und ändern | ⏳ Offen |
| Routine pausieren und fortsetzen | ⏳ Offen |
| Dateiimport und -export | ⏳ Offen |
| Abbruch und Fehlerdialoge | ⏳ Offen |

Der vollständige manuelle Desktop-Klicktest bleibt eine offene Freigabebedingung.

---

# 9. Weitere bestätigte technische Verbesserungen

## 9.1 K37 – Erhalt offener Dateisicherungen

**Dateien:** `src/index.ts:871–907, 1813–1827, 1849–1854, 1919–1923`; `tests/review10.test.ts:167–201`

Der Abgleich offener Löschjournale ist auf die angeforderte Art und Ziel-ID eingeschränkt.

Vor der Bereinigung werden noch offene Dateieinträge erneut geprüft und gegebenenfalls wiederhergestellt.

Der Regressionstest kontrolliert:

- Konflikt bei Agent A;
- erfolgreiche Löschung von Agent B;
- Erhalt der neuen Datei von A;
- Erhalt der ursprünglichen Sicherung von A;
- Erhalt des Journals bei direkter Wiederholung von A.

**K37 ist für den ursprünglichen Fehlerablauf bestätigt.**

## 9.2 K42 – Explizite Git-Objektargumente

**Dateien:** `src/shell-policy.ts:579–585`; `tests/permissions.test.ts:418–458`; `tests/review7.test.ts:1120–1148`

Die bisherige automatische Freigabe expliziter Objektargumente ist entfernt.

Die Policy lehnt Positionsargumente, Argumente nach `--` und Patch-erzeugende Optionen bei `git show` ab.

Auch die registrierte Permission-Hook-Integration wird getestet.

Die verbleibende Einschränkung zur Referenzauswahl ist unter W86 dokumentiert.

## 9.3 W77 – Erhalt des reservierten Skill-Stagings

**Dateien:** `src/index.ts:2820–2845, 4920–4926`; `tests/review10.test.ts:643–680`

Der äußere Fehlerpfad prüft die reservierten Staging-Verzeichnisse jetzt vor dem Entfernen.

Der Test bestätigt den ursprünglichen Inhalt der Sicherung und den neuen Inhalt des Stagings.

**W77 ist für diesen Fehlerablauf behoben.**

## 9.4 W79 – Gemeinsame Memory-Sperre

**Dateien:** `src/index.ts:2757–2772, 5882–5896`

Die Agentenlöschung und das Memory-Tool verwenden dieselbe dateibezogene Sperre.

Das Memory-Tool kontrolliert innerhalb dieser Sperre erneut:

- Existenz des Agenten;
- offene Journale;
- aktuellen Dateiinhalt.

Die Implementierung schließt den im Neuntreview beschriebenen Wettlauf für die reguläre Agentenlöschung.

Die Testqualität sollte entsprechend H37 verbessert werden.

## 9.5 H35 – Whitespace-Prüfung

**Datei:** `scripts/check-staged-whitespace.mjs:6–55`

Das Skript:

- erfasst die gestagten Dateien über Git;
- berücksichtigt versteckte und endungslose Dateien;
- liest die gestagten Blobs;
- zählt Binärdateien separat;
- sammelt Lesefehler;
- beendet sich bei Fehlern mit Exit-Code 1.

Die frühere stille Behandlung eines fehlgeschlagenen Blob-Zugriffs wurde entfernt.

**H35 ist bestätigt.**

---

# 10. Repository-Regeln und Veröffentlichung

## 10.1 AGENTS.md

Die Bootstrap-Ausnahme erlaubt den erstmaligen Commit auf `main` nach erfolgreichem Review und grüner lokaler Quality-Chain.

Der vorliegende Stand erfüllt die lokale Quality-Chain. Die erforderliche unabhängige Freigabe steht wegen der kritischen Findings weiterhin aus.

Die Review-Rolle und die beschriebenen Berechtigungsgrenzen wurden eingehalten.

## 10.2 Gitleaks

Folgende Ergebnisse wurden durch den Hauptagenten gemeldet:

| Scan | Gemeldetes Ergebnis |
|---|---|
| `gitleaks dir . --redact --config .gitleaks.toml` | Ohne Funde |
| `gitleaks git --pre-commit --staged --redact --config .gitleaks.toml` | Ohne Funde |

Keine eigene Ausführung und keine unabhängige Einsicht in das externe Scanprotokoll.

Nach den erforderlichen Korrekturen sind beide Scans für den dann aktuellen Index erneut durch den zuständigen Hauptagenten auszuführen.

## 10.3 Dokumentationsstand

| Dokument | Bewertung |
|---|---|
| `AGENTS.md` | Review- und Bootstrap-Regeln vorhanden |
| `README.md` | Schutzgarantien teilweise nachzuführen |
| `PLAN.md` | Neuntreview abgelegt, ältere Statusaussage widersprüchlich |
| `STATUS.md` | Testzahlen korrekt, einzelne Garantien zu weitgehend |
| `docs/reviews/2026-12-23-neuntreview.md` | Vorhanden und gestagt |
| `docs/reviews/README.md` | Ablagekonvention vorhanden |
| Zehntreview-Bericht | Durch Hauptagenten abzulegen |
| CI-Workflow | Vorhanden; tatsächlicher GitHub-Lauf ausstehend |

---

# 11. Voraussetzungen für das Elftreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K45:** Eigentumsprüfung vor sämtlichen Änderungen bestehender Agenten- und Team-Sessions.
- [ ] **K46:** Verbindliche Bindung aller externen Journalschritte an die tatsächliche Löschtransaktion.
- [ ] **K47:** Abhängige Datenbestände bei fehlenden Agenten- oder Teamdateien schützen.
- [ ] **K48:** Frühere gelöschte Chats beim Recovery korrekt akzeptieren und bereinigen.
- [ ] **K49:** Beschädigte Originaljournale erhalten und Team-Snapshots fachlich vollständig validieren.
- [ ] **K50:** Legacy-Ersatzautomationen einschließlich Signatur und Session-Eigentümer eindeutig bestätigen.
- [ ] **K51:** Identische journalisierte und tatsächlich erzeugte Automationskonfiguration auch bei Umbenennung gewährleisten.
- [ ] **K52:** Unbestätigte Kombinationen aus Routine, Agentenkonfiguration, Skills und Memory bereits vor externen Änderungen absichern.

## Priorität 2 – Funktionale Korrekturen

- [ ] W81 – Teamzustand nach dem externen Session-Abgleich erneut berechnen.
- [ ] W82 – Tatsächliche Session-Paginierung und vollständige Vormerk-ID-Prüfung implementieren.
- [ ] W83 – Unklare externe Erstellungsresultate dauerhaft nachvollziehbar halten.
- [ ] W84 – Abort, aktive Delegationen und fehlgeschlagene Bereinigungen konsistent trennen.
- [ ] W85 – Tatsächliche vorherige Host-Titel und Instruktionen sichern.
- [ ] W86 – Referenzgruppen aus der automatischen `git show`-Freigabe ausschließen.
- [ ] W87 – Tatsächliche Host-Semantik der Secret-Regeln verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] H37–H39 berücksichtigen.
- [ ] Bestehende 212 Tests erhalten.
- [ ] Gezielte Regressionen für sämtliche kritischen Fehlerkombinationen ergänzen.
- [ ] Recovery-Tests einschließlich Dateiinhalten, Host-Ressourcen und weiterer Neustarts durchführen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` erneut erfolgreich durchführen.
- [ ] `npm run check:whitespace` erneut erfolgreich durchführen.
- [ ] Allgemeines `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS einschließlich korrekter Schutzgarantien aktualisieren.
- [ ] Zehntreview unter `docs/reviews/2026-12-23-zehntreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 12. Abschließende Entscheidung

**🔴 Nachreview erforderlich. Keine Freigabe für den Bootstrap-Commit.**

Die 212 erfolgreichen Tests und die bestätigten Verbesserungen bei Dateisicherungen, Memory-Synchronisierung, Skill-Staging, expliziten Git-Objektargumenten und GUI-Fehlerzuständen sind ein belastbarer Fortschritt.

Ausschlaggebend für die verweigerte Freigabe sind die verbleibenden Risiken für bestehende Sessions, Teamdefinitionen, Reparaturdaten und Automationszuordnungen. Mehrere dieser Fehler treten bei realistischen Kombinationen aus Host-Änderungen, Persistierungsfehlern und Neustarts auf.

Vor dem ersten Commit müssen die acht kritischen Findings behoben und durch gezielte Regressionstests abgesichert werden.

**Reviewer-Aktionen:** Keine Repository-Dateien geändert, kein Commit, kein Push und keine eigene Gitleaks-Ausführung.
