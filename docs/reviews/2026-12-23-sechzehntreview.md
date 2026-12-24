# Sechzehntreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** Repo-Reviewer `bot-repo-reviewer-0sxab`
**Prüfgrundlage:** Vollständig gestagter Bootstrap-Stand gegen das [Fünfzehntreview](docs/reviews/2026-12-23-fuenfzehntreview.md), insbesondere dessen Checkliste ab Zeile 853.

## 1. Gesamturteil

> **🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Quality-Chain ist vollständig grün. Die ursprünglich gemeldeten Fehlerfälle sind überwiegend korrigiert. Besonders positiv sind die strengere Automationslistenprüfung, die Behandlung weiterhin vorhandener bestätigter Automationen und die zusätzlichen Datenbestandssperren.

Bei der unabhängigen Prüfung ergeben sich jedoch weitere kritische Fehlerabläufe. Sie betreffen insbesondere den Absturz zwischen Session-Löschung und deren Journalbestätigung, das neue Eigentumsregister, die Wiederherstellung aus unvollständigen ursprünglichen Routinen-Snapshots und die nachträgliche Normalisierung offener Team-Reparaturfälle.

| Schweregrad | Anzahl | Kennungen |
|---|---:|---|
| 🔴 Kritisch | 5 | K89–K93 |
| 🟠 Warnung | 5 | W118–W122 |
| 🟡 Hinweis | 4 | H58–H61 |
| Bekannte offene Host-Prüfung | 1 | W107 |

Die neu beschriebenen Fehlerabläufe ergeben sich aus der statischen Prüfung der Implementierung und ihrer Aufrufer. Ich habe dafür keine zusätzlichen Testdateien angelegt.

---

## 2. Geprüfter Stand

### 2.1 Git-Arbeitsstand

Zu Beginn und zum Abschluss unabhängig kontrolliert:

| Merkmal | Ergebnis |
|---|---|
| Repository | `open-code-bots` |
| Branch | `main` |
| Vorhandene Commits | 0 |
| Gestagte Dateien | 86 |
| Hinzugefügte Zeilen | 51.107 |
| Ungestagte Änderungen | Keine |
| Unversionierte Dateien | Keine |
| Fünfzehntreview-Bericht | Vorhanden und gestagt |
| Eigene Dateiänderungen | Keine |
| Commit oder Push | Keiner |

Der Stand befindet sich weiterhin in der einmaligen Bootstrap-Situation gemäß `AGENTS.md`.

### 2.2 Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen die Git-Blob-IDs des Index zur Identifikation.

| Datei | Geprüfter Blob |
|---|---|
| `src/index.ts` | `55f189cd78b8` |
| `tests/review16.test.ts` | `1108aaca39f6` |
| `tests/review15.test.ts` | `7cfa67b8b2bf` |
| `tests/review14.test.ts` | `4448a5fe3b23` |
| `tests/review13.test.ts` | `65a4defdd81e` |
| `tests/harness.ts` | `dcb1454a3f09` |
| `tests/server.test.ts` | `c7502a9cf7c1` |
| `README.md` | `acf07d01428d` |
| `PLAN.md` | `d9f660e5cea0` |
| `STATUS.md` | `fa0807266c6e` |
| Fünfzehntreview-Bericht | `5d5782f7d561` |

Der Vergleich mit den im vorherigen Review identifizierten Blobs bestätigt unter anderem unveränderte Stände für `src/permissions.ts`, `src/shell-policy.ts`, `src/types.ts`, die GUI, Manifest und Paketdateien.

Der fachliche Schwerpunkt lag auf den geänderten Transaktions- und Wiederherstellungspfaden, den neuen Eigentumsnachweisen, den zugehörigen RPC- und Tool-Aufrufern sowie den Regressionstests.

---

## 3. Unabhängige technische Verifikation

### 3.1 Quality-Chain

`npm run check` wurde unabhängig ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| `oxlint src tests gui` | ✅ Erfolgreich |
| `tsc --noEmit` | ✅ Erfolgreich |
| `tsc -p gui/tsconfig.json --noEmit` | ✅ Erfolgreich |
| Vitest | ✅ 292/292 |
| Testdateien | ✅ 19/19 |
| Gesamtergebnis | ✅ Erfolgreich |

Vitest-Version: `5.1.2`
Testlauf innerhalb der Quality-Chain: 3,37 Sekunden.

Ein zusätzlicher unabhängiger Lauf mit `npx vitest run --reporter=default` war ebenfalls erfolgreich:

```text
Test Files  19 passed (19)
     Tests  292 passed (292)
```

Dauer des zweiten Laufs: 2,85 Sekunden.

### 3.2 Erhalt der bisherigen Tests

Die tatsächlichen Vitest-Ergebnisse:

| Testbereich | Anzahl |
|---|---:|
| Server/RPC/Tools | 72 |
| Review 7 | 24 |
| Review 8 | 19 |
| Review 9 | 19 |
| Review 10 | 19 |
| Review 11 | 17 |
| Review 12 | 11 |
| Review 13 | 16 |
| Review 14 | 13 |
| Review 15 | 11 |
| **Review 16** | **11** |
| GUI-Plugin | 20 |
| Sonstige Tests | 40 |
| **Gesamt** | **292** |

**Die bisherigen 281 Tests sind zahlenmäßig erhalten. Tatsächlich hinzugekommen sind elf Tests.**

Die Angabe von zwölf Review-16-Tests in `STATUS.md:30` stimmt mit der Testausführung nicht überein. W113 und W114 sind gemeinsam in einem `it()`-Block untergebracht.

Die Suche nach üblichen `skip`, `todo`, `only`, `fails`, `skipIf`, `runIf`, `xit`- und `xdescribe`-Markierungen ergab keine deaktivierten oder exklusiv ausgeführten Testdeklarationen. Die drei Treffer in `tests/harness.ts` betreffen Fehler-Injektionszähler.

**Prüfgrenze:** Der direkte Vergleich historischer Git-Blobs wurde erneut durch das Berechtigungsprofil abgewiesen. Die vollständige Erhaltung jeder einzelnen früheren Assertion kann ich daher nicht bescheinigen. Die aktuellen Tests und die dokumentierten Fehlerfälle der vorherigen Reviews wurden fachlich abgeglichen.

### 3.3 Whitespace und Gitleaks

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| `npm run check:whitespace` | ✅ Erfolgreich | Unabhängig ausgeführt |
| `git diff --staged --check` | ✅ Laut Auftraggeber sauber | Eigene Ausführung abgewiesen |
| `gitleaks dir . --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| `gitleaks git --pre-commit --staged --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |

Der erlaubte Projekt-Whitespace-Check meldete:

```text
Staged whitespace check passed for 86 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

Der allgemeine Git-Whitespace-Check wurde wegen fehlender interaktiver Freigabemöglichkeit abgewiesen.

Der Zugriff auf `/tmp/open-code-bots-review-17.raw.txt` war wegen der Verzeichnisbeschränkung ebenfalls nicht erlaubt.

**Gitleaks wurde entsprechend dem ausdrücklichen Auftrag von mir nicht ausgeführt.**

---

## 4. Abgleich mit dem Fünfzehntreview

### 4.1 Kritische Befunde K83–K88

| Befund | Ergebnis | Bewertung |
|---|---|---|
| K83 – Fehlender oder `null`-Lead | 🟠 Teilweise bestätigt | Der erste Transaktionsabgleich erhält den fehlenden Lead korrekt. Der spätere Lade- und Persistierungspfad bleibt problematisch. |
| K84 – Ersatzroutine bei unvollständigen Snapshots | 🟠 Teilweise bestätigt | Der gemeldete Fall mit fehlendem `oldAutomationSnapshot` ist korrigiert. Die umgekehrte Konstellation bleibt offen. |
| K85 – Bestätigte, weiterhin vorhandene Automation | ✅ Bestätigt | Vorprüfung und Ausführung behandeln die weiterhin vorhandene Automation als Konflikt. |
| K86 – Aktive Routine auf gelöschter Session | 🟠 Teilweise bestätigt | Bereits journalisierte Session-Löschung schützt den Reparaturfall. Die Lücke vor der Bestätigung bleibt offen. |
| K87 – Dauerhafter Eigentumsnachweis | 🟠 Teilweise bestätigt | Reguläre fehlende Sessions benötigen jetzt einen Nachweis. Fehler beim Speichern und widersprüchliche Nachweise sind unzureichend behandelt. |
| K88 – Ungültige Automationslisteneinträge | 🟠 Weitgehend bestätigt | ID-, Status-, Duplikat- und äußere Strukturprüfung sind vorhanden. Einzelne verwendete Konfigurationsfelder werden weiterhin unzureichend validiert. |

### 4.2 Warnungen W113–W117

| Befund | Ergebnis | Bewertung |
|---|---|---|
| W113 – Alte und neue Mitgliedschaften | ✅ Kernfall bestätigt | Neue Journale können reguläre Mitgliedschaftsänderungen unterscheiden. Ältere Journale benötigen weiterhin eine Kompatibilitätsstrategie. |
| W114 – Existenz der Lead-Datensätze | ✅ Bestätigt | Beide Lead-Datensätze werden vor dem Abgleich verlangt. |
| W115 – Zusätzliche Reparatursperren | ✅ Gemeldete Kernfälle bestätigt | Skill-Synchronisation, Migration-Persistierung und Delegationswerkzeug verwenden die zusätzlichen Prüfungen. |
| W116 – Status ohne String-Koerzierung | ✅ Bestätigt | Statusanzeige und geprüfte mutierende Pfade behandeln ungültige Werte als unbekannt. |
| W117 – Zielsession vor Handoff | 🟠 Teilweise bestätigt | Fremde geplante Zielsessions im getesteten Hauptpfad werden blockiert. Vorprüfung und Ausführung verwenden weiterhin unterschiedliche Snapshot-Auswahlregeln. |
| W107 – Read/Grep-Host-Semantik | ⚪ Offen | Keine unabhängige Bestätigung des laufenden Hosts. |

### 4.3 Hinweise H54–H57

| Befund | Ergebnis |
|---|---|
| H54 – Isolierte K73-/K79-Varianten | ✅ Bestätigt |
| H55 – Entscheidende Ausführungspfade | 🟠 Wesentlich verbessert; weitere Testlücken vorhanden |
| H56 – Vollständige Neustartzustände | 🟠 Verbessert; optionale Felder und reservierte IDs bleiben teilweise problematisch |
| H57 – Dokumentation | 🟠 PLAN und STATUS aktualisiert; README und Testzählung weiterhin widersprüchlich |

---

# 5. Kritische Findings

## 🔴 K89 – Absturz nach Session-Löschung und vor deren Bestätigung umgeht den K86-Schutz

**Bezug:** K86
**Datei:** `src/index.ts:2067–2079, 2119–2124, 2337–2361, 3253–3269, 3297–3320, 8486–8503, 8733–8749`

Die neue Funktion `deletionLeavesActiveRoutineOnDeletedSession()` prüft ausschließlich die bereits vorhandenen Einträge in `intent.deletedSessions`.

```ts
if (intent.deletedSessions.length === 0) return false;
```

Diese Prüfung findet vor `reconcileDeletionExternalSteps()` statt.

Erst die anschließende Verarbeitung erkennt eine tatsächlich verschwundene, bislang lediglich als `planned` vorgemerkte Session und ergänzt sie in `deletedSessions`.

### Konkreter Fehlerablauf

1. Agent A besitzt die aktive Routine R mit Zielsession S.
2. `remove()` schreibt einen geplanten Löschschritt für S.
3. Der Host löscht S erfolgreich.
4. Der Prozess bricht vor der erfolgreichen Persistierung von `confirmSessionStep()` ab.
5. Das dauerhafte Journal enthält:

```text
sessionSteps = [{ sessionID: S, ownerKind: agent, state: planned }]
deletedSessions = []
automationDeletes = []
```

6. Beim Neustart überspringt der neue K86-Schutz die Automationsprüfung.
7. Auch die Automationsvorprüfung findet keine vorgemerkte Automationsarbeit.
8. Die Session-Recovery erkennt S als fehlend und ergänzt `deletedSessions`.
9. Der Agent verliert seine gespeicherte `sessionID`.
10. Das Journal wird geschlossen, obwohl R weiterhin auf S zeigt.

Der dauerhafte Eigentumsnachweis kann zwar noch vorhanden sein. `automationPauseState()` verlangt jedoch in `src/index.ts:6115–6122` weiterhin eine gespeicherte Session-ID.

Damit kann erneut ein Agent mit aktiver, regulär blockierter Routine entstehen.

**Auswirkung:** Der im Fünfzehntreview gemeldete Reparaturverlust bleibt in einem realistischen Absturzfenster erreichbar.

**Fix:** Vor dem ersten externen Wiederherstellungsschritt die tatsächlich fehlenden geplanten Session-Löschungen klassifizieren. Die Prüfung der verbleibenden Routine muss sämtliche bereits bestätigten und beim Host als gelöscht festgestellten Sessions berücksichtigen. Unmittelbar vor dem Entfernen der Referenzen und des Journals die Konsistenz erneut prüfen.

**Regression:**

- Tatsächlicher Hostzustand nach erfolgreichem `session.remove()`.
- Dauerhafter Session-Schritt weiterhin `planned`.
- Leere `deletedSessions` und `automationDeletes`.
- Weiterhin vorhandene aktive Routine.
- Zwei weitere Neustarts mit Prüfung von Journal, Agentendatei und Automationsziel.

---

## 🔴 K90 – Schreibfehler im neuen Eigentumsregister hinterlässt eine unjournalisierte Session und einen veränderten Laufzeitdatensatz

**Bezug:** K87
**Datei:** `src/index.ts:571–583, 6205–6227, 6251–6258, 6302–6312, 6678–6693, 7906–7922`

Die neue Eigentümerdatei wird nach der Session-Erstellung geschrieben.

```ts
record.sessionID = id;
record.sessionDirectory = directory;
await recordSessionOwner(id, record.id);
return id;
```

Bei einem Fehler von `persistSessionOwners()` wird die Änderung an der internen Eigentümer-Map zurückgenommen.

Die bereits erstellte Host-Session und die vorherigen Session-Felder des Agentendatensatzes werden an dieser Stelle nicht zurückgesetzt.

### Konkreter Fehlerablauf

1. Agent A besitzt den bisherigen Chat S1.
2. `newChat()` fordert einen neuen Chat S2 an.
3. Der Host erstellt S2 erfolgreich.
4. Der Laufzeitdatensatz wird auf S2 umgestellt.
5. Das Schreiben von `session-owners.json` scheitert, beispielsweise beim atomaren Umbenennen.
6. `createFreshSession()` wirft einen Fehler.
7. Der aufrufende Code erreicht seine Bereinigungsfunktion noch nicht.

Die Bereinigungslogik von `newChatInternal()` wird erst nach dem erfolgreichen Rückgabewert von `createFreshSession()` aufgebaut.

Bei `saveAgent()` entsteht ein ähnliches Problem: Die neue Session-ID wird erst nach erfolgreichem `ensureSession()` für eine mögliche Bereinigung vorgemerkt. Der Fehlerpfad kann das bestehende Routine-Journal bereits schließen.

**Auswirkung:**

- Verwaiste Host-Session.
- Abweichung zwischen Laufzeitdatensatz und `agents.json`.
- Bei aktiver Routine möglicherweise unterschiedliche Chat- und Automationsziele.
- Fehlender dauerhafter Reparaturnachweis.

**Fix:** Die Session-Erstellung und die Aufzeichnung des Eigentums gemeinsam absichern. Den Agentendatensatz erst nach erfolgreicher Eigentumspersistierung umstellen oder bei Fehler vollständig zurücksetzen. Die neu angelegte Session nach bestätigter Zuordnung kompensieren. Scheitert auch die Bereinigung, muss ein dauerhafter Reparaturfall mit der tatsächlichen Session-ID erhalten bleiben.

**Regression:**

- Fehler beim Schreiben von `session-owners.json` nach erfolgreichem Session-Create.
- Separat für `newChat`, `ensureSession`, routinenbezogenes `saveAgent` und die Wiederherstellung einer alten Routine.
- Zusätzlich kombinierter Fehler bei der anschließenden Host-Bereinigung.
- Laufzeitdatensatz, Agentendatei, Sessionliste und Routine nach Neustart prüfen.

---

## 🔴 K91 – Fehlender `agentSnapshot` erlaubt weiterhin die Wiederherstellung einer abweichenden Routine

**Bezug:** K84
**Datei:** `src/index.ts:1783–1834, 2147–2154, 2551–2559, 2751–2808, 2839–2857`

Der neue Parser vergleicht eine Ersatzroutine jetzt auch dann mit der ursprünglichen Routine, wenn nur einer der beiden Original-Snapshots vorhanden ist.

Das behebt den gemeldeten Fall mit vorhandenem `agentSnapshot` und fehlendem `oldAutomationSnapshot`.

Die umgekehrte Konstellation bleibt offen.

In `agentRecordMatchesDeletion()` wird bei fehlendem `agentSnapshot` hauptsächlich die Automations-ID kontrolliert:

```ts
if (!snap) {
  // ...
  if (currentID && allowed.size > 0 && !allowed.has(currentID)) {
    return false;
  }
  return true;
}
```

Ein vollständiger Vergleich der Routine aus `oldAutomationSnapshot` mit dem tatsächlich gespeicherten Agenten fehlt in diesem Zweig.

### Konkreter Fehlerablauf

- `agents.json` enthält Agent A mit Routine „Original“.
- `agentSnapshot` fehlt.
- `oldAutomationSnapshot` enthält dieselbe Automations-ID und Session, aber den Prompt „Abweichend“.
- Der Automationslöschschritt ist bestätigt.
- Die alte Automation fehlt tatsächlich.
- Die Zielsession gehört A.
- Es gibt keine konkurrierende aktive Automation.

Der Parser akzeptiert `oldAutomationSnapshot` als ursprüngliche Konfigurationsgrundlage. Der spätere Agentenvergleich prüft die übereinstimmende ID.

Die Ausführung kann anschließend die abweichende Routine erstellen und in `agents.json` übernehmen.

Eine zusätzlich vorhandene Ersatzroutine mit derselben abweichenden Konfiguration würde diesen Widerspruch ebenfalls nicht aufdecken.

**Auswirkung:** Eine beschädigte oder veraltete Transaktionsbeschreibung kann eine andere automatisierte Aufgabe aktivieren.

**Fix:** Bei fehlendem `agentSnapshot` die noch vorhandene, tatsächlich gespeicherte Routine vollständig gegen die ursprüngliche Journalroutine prüfen. Prompt, Trigger, Zeitzone, Name, bestätigter Automationsname, Aktivierungszustand und Session-Bindung einbeziehen. Legacy-Ausnahmen ausdrücklich definieren.

**Regression:** Den neuen K84-Test spiegeln: `agentSnapshot: null`, vorhandener `oldAutomationSnapshot`, identische ID und Session, ausschließlich abweichender Prompt. Zusätzlich die konsistente positive Kontrolle und die Varianten für Trigger, Zeitzone und Automationsnamen aufnehmen.

---

## 🔴 K92 – Automatische Team-Normalisierung kann einen offenen Lead-Reparaturfall nachträglich scheinbar bestätigen

**Bezug:** K83, W113, W114
**Datei:** `src/index.ts:763–773, 3498–3504, 4099–4112, 7264–7272, 9421–9431, 9683–9696`

Der erste Aufruf von `loadTeams(true)` behandelt einen fehlenden oder `null`-Lead jetzt korrekt.

Der anschließende zweite Ladevorgang berücksichtigt jedoch ausschließlich verbliebene Löschjournale:

```ts
const remainingDeletions =
  await listOpenDeletionIntentsForMutation().catch(() => null);

await loadTeams(
  remainingDeletions === null || remainingDeletions.length > 0
);
```

Offene Lead-Journale werden bei dieser Entscheidung nicht berücksichtigt.

Existiert ausschließlich ein offenes Lead-Journal, wird das Team erneut mit regulärer Normalisierung geladen. Dabei wird der fehlende Lead durch das erste Mitglied ersetzt.

### Konkreter Fehlerablauf

1. Team T besitzt Mitglieder A und B, gespeicherter Lead ist `null`.
2. Das Lead-Journal beschreibt A → B.
3. Tatsächlicher Host-Lead ist B.
4. Beim ersten Start bleibt das Journal richtigerweise offen.
5. Die zweite Teamladung setzt A als Laufzeit-Lead ein.
6. Der Nutzer speichert ein anderes, unabhängiges Team U.
7. `persistTeams()` schreibt die vollständige Teamliste einschließlich des normalisierten Teams T.
8. Beim nächsten Neustart erscheint A als ausdrücklich gespeicherter Lead.
9. Die Recovery kann den Host auf A zurückstellen und das Journal schließen.

Der vermeintliche Beleg für den alten Transaktionszustand wurde dabei durch die automatische Normalisierung erzeugt.

Bei fehlenden Agentendatensätzen können in diesem zweiten Ladepfad zusätzlich Mitgliedschaften entfernt werden.

**Auswirkung:** Eine Änderung an einem unabhängigen Team kann die Entscheidungsgrundlage eines offenen Reparaturfalls verändern und eine spätere falsche Host-Kompensation ermöglichen.

**Fix:** Bei ungelösten Lead-Journalen die ursprünglichen Teamdaten bis zur bestätigten Auflösung unverändert erhalten. Entweder betroffene Teams bei der Normalisierung ausnehmen oder beim Persistieren unabhängiger Teams deren unveränderte gespeicherte Darstellung übernehmen.

**Regression:** Die vorhandenen K83-Lead-Varianten um eine erfolgreiche Speicherung eines unabhängigen Teams zwischen den Neustarts erweitern. Anschließend den tatsächlich gespeicherten Lead, die Mitgliedschaften, den Host-Lead und das Journal prüfen.

---

## 🔴 K93 – Widersprüchliche oder synthetische Eigentumsnachweise können weiterhin als gültig gelten

**Bezug:** K87
**Datei:** `src/index.ts:528–549, 571–586, 1080–1099, 1496–1535, 2045–2060, 6124–6130, 6167–6178`

Die strenge Prüfung von `ownerKind` und `state` ist eine sinnvolle Verbesserung.

Die neue Nachweislogik hat jedoch zwei weitere Schwächen.

### A. Doppelte widersprüchliche Eigentümereinträge

`loadSessionOwners()` validiert die einzelnen Einträge und übernimmt sie anschließend mittels:

```ts
sessionOwners.set(item.sessionID, item.agentId);
```

Eine bestehende Zuordnung derselben Session-ID wird dabei überschrieben.

Folgender widersprüchlicher Bestand wird akzeptiert:

```json
{
  "version": 1,
  "entries": [
    { "sessionID": "session-X", "agentId": "agent-A" },
    { "sessionID": "session-X", "agentId": "agent-B" }
  ]
}
```

Nach dem Laden gilt B als bestätigter Eigentümer. Die Reihenfolge der Einträge entscheidet damit über die spätere Zulässigkeit einer Automationslöschung bei fehlender Host-Session.

`recordSessionOwner()` erlaubt zudem bei bereits abweichender Zuordnung die automatische Ersetzung des Eigentümers.

### B. Eingelesenes `inferred: true` verliert seine Bedeutung

Beim Einlesen von `sessionSteps` wird `inferred` nicht übernommen oder als unzulässige Eingabe zurückgewiesen.

Ein gespeicherter Eintrag mit:

```json
{
  "sessionID": "session-X",
  "ownerKind": "agent",
  "state": "confirmed",
  "inferred": true
}
```

wird dadurch zu einem scheinbar ausdrücklichen bestätigten Schritt.

Die spätere Prüfung:

```ts
step.inferred !== true
```

erkennt seinen ursprünglichen synthetischen Zustand nicht mehr.

Selbst erzeugte synthetische Schritte werden beim Schreiben korrekt herausgefiltert. Das verhindert jedoch nicht die Annahme eines bereits vorhandenen widersprüchlichen Journals.

**Auswirkung:** Mehrdeutige oder ausdrücklich synthetische Zuordnungen können als ausreichender Nachweis für eine destruktive Automationsentscheidung dienen.

**Fix:**

- Eigentümerdatei auf unterstützte Version und eindeutige Session-IDs prüfen.
- Widersprüchliche bestehende Eigentümerzuordnungen als Reparaturfall behandeln.
- Bei fehlender Host-Session auch konkurrierende gespeicherte Ressourcenreferenzen kontrollieren.
- `inferred: true` beim Einlesen konsequent als synthetisch behandeln oder den Eintrag zurückweisen.

**Regression:** Widersprüchliche Eigentümer in beiden Reihenfolgen, konkurrierende Team-/Agentenreferenzen und einen ausdrücklich synthetisch markierten bestätigten Session-Schritt prüfen. Die Automation und das Reparaturjournal müssen erhalten bleiben.

---

# 6. Warnungen

## 🟠 W118 – Vorprüfung und Ausführung wählen unterschiedliche Ersatz-Snapshots

**Bezug:** W117
**Datei:** `src/index.ts:2155–2165, 2268–2283, 2391–2427, 2565–2585, 2751–2768`

Die neue Vorprüfung verwendet unmittelbar den ersten vorhandenen Ersatz-Snapshot:

```ts
const rawSnapshot =
  intent.replacementSnapshot ??
  intent.replacement?.snapshot ??
  intent.oldAutomationSnapshot?.snapshot ??
  // ...
```

Die Ausführung verwendet dagegen zusätzlich `isMeaningfulSnapshot()`.

Ein vorhandener Ersatz-Snapshot mit:

```json
{
  "sessionID": null,
  "sessionDirectory": null,
  "previousSessions": []
}
```

wird in der Vorprüfung verwendet, in der Ausführung jedoch übersprungen.

Die Ausführung kann dadurch auf die ursprüngliche Session zurückfallen, obwohl deren Eigentum vor der Handoff-Rücknahme nicht geprüft wurde.

Auch der Fallback bei vollständig fehlendem ursprünglichem Session-Snapshot unterscheidet sich: Die Vorprüfung verwendet den aktuellen Datensatz, während die Ausführung einen Snapshot mit leerer Session-ID erzeugen kann.

**Risiko:** Eine fremde ursprüngliche Zielsession wird erneut erst nach Änderungen an Team-Lead, Titel, Berechtigungen oder Instruktionen erkannt.

**Fix:** Eine gemeinsame Funktion zur Bestimmung des tatsächlich verwendeten Ziel-Snapshots einsetzen und dasselbe Ergebnis in Vorprüfung und Ausführung verwenden. Fehlende, ausdrücklich leere und unvollständige Legacy-Snapshots eindeutig unterscheiden.

---

## 🟠 W119 – Ältere Lead-Journale können dauerhaft blockiert bleiben

**Bezug:** W113
**Datei:** `src/index.ts:627–628, 661–675, 768–773, 3996–4002, 9594–9604`

Die neuen Mitgliedschaftsfelder sind optional und werden beim Laden älterer Journale akzeptiert.

Die Recovery verlangt anschließend jedoch zwingend eine der beiden Mitgliedschaftslisten:

```ts
const oldMembers = entry.oldMemberIDs ?? entry.newMemberIDs;
const newMembers = entry.newMemberIDs ?? entry.oldMemberIDs;

if (!expectedMembers ||
    JSON.stringify(team.memberIDs) !== JSON.stringify(expectedMembers)) {
  continue;
}
```

Für ein vor dieser Änderung erzeugtes Journal ohne beide Felder bleibt `expectedMembers` dauerhaft undefiniert.

Das zugehörige Team bleibt dadurch auch bei vollständig übereinstimmendem gespeicherten Lead, Host-Lead und bestätigter Session gesperrt.

Die konservative Sperre verhindert eine unbestätigte Kompensation. Es fehlt eine definierte Wiederherstellungsstrategie für diese Altbestände.

**Fix:** Eine sichere Legacy-Behandlung ergänzen. Bei eindeutig bereits übereinstimmendem Zustand kann eine eng begrenzte Abschlussprüfung vorgesehen werden. Mehrdeutige Fälle benötigen einen dokumentierten, ausführbaren Reparaturweg.

---

## 🟠 W120 – Automationslisten validieren verwendete Prompt- und Triggerwerte nicht vollständig

**Bezug:** K88, W116
**Datei:** `src/index.ts:5378–5388, 5397–5405, 5466–5488`

Die äußere Struktur und die Identitätsfelder der Automationsliste sind deutlich strenger geworden.

Die eigentlichen Payloads von Trigger und Prompt werden weiterhin teilweise mittels `String()` verglichen.

Beispielsweise:

```ts
String(action.prompt ?? "")
String(trigger.cron ?? "")
String(trigger.every ?? "")
String(trigger.tz ?? "")
```

Ein ungültiger Array-Wert wie `["Rout"]` kann dadurch denselben Vergleichswert wie der bestätigte String `"Rout"` liefern.

Eine unvollständige Prompt-Aktion mit `type: "prompt"` und fehlendem Ziel wird von `automationList()` ebenfalls akzeptiert. Im allgemeinen Konfliktscan kann sie anschließend wie eine unabhängige Aktion ohne Sessionziel behandelt werden.

**Risiko:** Beschädigte Host-Antworten können bei Konfigurations- und Eigentumsentscheidungen weiterhin zu einer fälschlichen Übereinstimmung oder einem übersehenen Konflikt führen.

**Fix:** Die für die jeweilige Aktion verwendeten Felder entsprechend dem installierten Host-Vertrag typgerecht validieren. Die zulässigen Prompt-, Subagent-, Code- und Shell-Varianten ausdrücklich unterscheiden. Für Prompt-, Cron-, Intervall- und Zeitzonenwerte keine implizite String-Konvertierung verwenden.

---

## 🟠 W121 – Automatischer Titelabgleich verändert Sessions trotz offenem konkretem Reparaturfall

**Bezug:** W115, W117
**Datei:** `src/index.ts:7285–7323`, `tests/review16.test.ts:1016–1096`

Die Startup-Titelaktualisierung prüft beide unbekannten Datenbestände und die technische Session-Zuordnung.

Sie prüft jedoch keine offenen Reparaturfälle des konkreten Agenten beziehungsweise Teams.

Ist der Datenbestand lesbar, während die Transaktion wegen einer fremden Zielsession oder eines widersprüchlichen Snapshots offenbleibt, kann der automatische Titelabgleich dennoch einen vorhandenen individuellen Teamchat-Titel ersetzen.

Der W117-Test verwendet bereits den automatisch erzeugten Titel:

```ts
title: "👥 Team: W117"
```

Genau diesen Wert erzeugt auch `teamSessionTitle()`.

Eine unerwünschte zusätzliche Aktualisierung bleibt deshalb in dieser Assertion unsichtbar.

**Fix:** Die automatische Titelaktualisierung für Sessions mit offenen relevanten Lösch-, Routine- oder Lead-Reparaturfällen zurückstellen. Einen individuellen Titel verwenden und zusätzlich die tatsächlich ausgeführten Host-Updates kontrollieren.

---

## 🟠 W122 – Erfolgreich erscheinende Create-Antworten umgehen die strengere Identitätsprüfung

**Bezug:** K88
**Datei:** `src/index.ts:6003–6033, 6220–6227`

Die strengere Validierung gilt für Automationslisten und deren Nachsuche.

Direkte Antworten der Automationsanlage verwenden weiterhin:

```ts
const id = info?.id ?? info?.automationID ?? null;
if (id) return String(id);
```

Ein wahrheitswertiger numerischer oder objektförmiger Wert kann daher unmittelbar als Automations-ID übernommen werden.

Bei der Session-Anlage wird ebenfalls `String(info?.id ?? "")` verwendet. Diese ID wird danach als dauerhafter Eigentumsnachweis gespeichert.

**Risiko:** Eine fehlerhafte Create-Antwort kann eine ungültige Ressourcen-ID dauerhaft in Agentendaten, Journalen oder dem neuen Eigentumsregister hinterlegen.

**Fix:** Create-Antworten und Listenidentitäten mit denselben Mindestanforderungen prüfen. Nur ausdrücklich gültige, nicht leere String-IDs übernehmen. Widersprüchliche Identitätsfelder über die vorhandene sichere Nachsuche beziehungsweise einen offenen Reparaturfall behandeln.

---

# 7. Hinweise zu Tests und Dokumentation

## 🟡 H58 – Die Review-16-Testanzahl ist falsch dokumentiert

**Dateien:** `STATUS.md:30`, `tests/review16.test.ts:201–202, 734, 799–800, 882, 997, 1016`

Vitest meldet elf Review-16-Tests.

Die Aufteilung lautet:

| Bereich | Tests |
|---|---:|
| K83–K88 | 6 |
| K81 – Journalüberschneidung | 1 |
| W113/W114 – gemeinsamer Test | 1 |
| W115 | 1 |
| W116 | 1 |
| W117 | 1 |
| **Gesamt** | **11** |

Damit ist die Gesamtzahl 292 korrekt.

**Fix:** `STATUS.md` auf elf Review-16-Tests korrigieren oder W114 als eigenständigen Test ausgliedern und anschließend die tatsächliche Gesamtzahl aktualisieren.

---

## 🟡 H59 – K84-, K86- und W117-Regressionen isolieren die beabsichtigten Fehlerfälle noch nicht vollständig

**Datei:** `tests/review16.test.ts:350–439, 526–597, 1016–1096`

### K84

Die fehlerhafte Ersatzroutine verwendet gleichzeitig:

- einen abweichenden Prompt;
- einen abweichenden Automationsnamen mit zusätzlichem Leerzeichen;
- eine gegenüber der positiven Kontrolle abweichende eingebettete Automations-ID.

Dadurch beweist der Test nicht isoliert, welches Vergleichsfeld die Sperre ausgelöst hat.

Der ältere K78-Test in `tests/review15.test.ts:393–425` verwendet weiterhin eine leere Agentenliste. Der neue K84-Test ergänzt einen vorhandenen Agenten, deckt jedoch nicht sämtliche ursprünglichen K78-Varianten in diesem Zustand ab.

### K86

Der zweite Teil des Tests injiziert einen einmaligen Schreibfehler bei der Automation-Vormerkung.

Der reguläre Fehlerpfad versucht anschließend in `src/index.ts:9032–9035` erneut, das Journal zu schreiben. Die Testinjektion ist zu diesem Zeitpunkt bereits deaktiviert.

Damit ist nicht abgesichert, dass der tatsächlich neu geladene Journalzustand keine Automationsvormerkung enthält.

Zusätzlich fehlt das Absturzfenster vor der Session-Bestätigung aus K89.

### W117

Die Beschreibung des neuen Tests nennt einen bestätigten Handoff. Die Fixture verwendet in Zeile 1050 jedoch `state: "planned"`.

Überprüft werden vor allem Agenten-ID, Titel und Journalinhalt.

Für die behauptete Erhaltung von Berechtigungen und Instruktionen fehlen eigenständige Assertions und entsprechend unterscheidbare Host-Ausgangswerte.

**Fix:** Einzelne Fehlerursachen isolieren, die tatsächlich entstandenen Journalzustände vor dem Neustart kontrollieren und unterscheidbare Host-Werte für Titel, Berechtigungen sowie Instruktionen verwenden.

---

## 🟡 H60 – Optional abwesende Session-Felder und reservierte IDs werden noch nicht vollständig erhalten

**Bezug:** H56
**Dateien:** `tests/harness.ts:111–131`, `tests/review16.test.ts:20–26, 33–91, 533–540, 587–591, 1100–1102`

Positiv bestätigt:

- `dataFiles()` reicht unerwartete Verzeichnislesefehler weiter.
- `restartFrom()` übernimmt laufende und bereits entfernte Ressourcen-IDs.
- Reservierte IDs werden in den darüber ausgeführten Neustarts fortgeschrieben.
- Die doppelte K82-Map-Fixture wurde entfernt.

Verbleibende Unterschiede:

### Optionale Session-Felder

Der Harness erzeugt auch bei fehlenden Eigenschaften ausdrücklich vorhandene Schlüssel mit `undefined`:

```ts
title: own("title") ? String(raw.title ?? "") : (undefined as any)
```

Eine ursprünglich fehlende Eigenschaft und eine vorhandene Eigenschaft mit `undefined` sind bei `Object.hasOwn()` oder `Object.keys()` unterscheidbar.

Beim nächsten Neustart kann beispielsweise eine ursprünglich fehlende `title`-Eigenschaft dadurch zum leeren String werden, weil der Schlüssel inzwischen vorhanden ist.

### Reservierte IDs

Die erste Rekonstruktion des K86-Falls erfolgt über `harnessFrom()`:

```ts
return newHarness({ files, sessions, automations });
```

Bereits entfernte IDs aus dem ursprünglichen Harness werden hier nicht übernommen. Ein weiterer Aufruf von `restartFrom()` kann diese verlorene Information anschließend nicht rekonstruieren.

**Fix:** Optionale Felder nur dann in das Objekt aufnehmen, wenn sie im Ausgangszustand tatsächlich vorhanden waren. Den Neustart über einen gemeinsamen Helfer durchführen, der bereits beim ersten Übergang vergebene und entfernte IDs, Instruktionen sowie alle benötigten Hostzustände mitnimmt.

---

## 🟡 H61 – README und Fortschrittsdokumentation widersprechen sich weiterhin

**Bezug:** H57
**Dateien:** `README.md:126, 129–131`, `PLAN.md:205–213`, `STATUS.md:30, 137–148`

`PLAN.md` und `STATUS.md` führen das Fünfzehntreview korrekt als durchgeführt und das Sechzehntreview als ausstehend.

Die README enthält in den Zeilen 129 und 131 weiterhin die Aussage:

> „die Bestätigung durch das Fünfzehntreview steht aus.“

Das Fünfzehntreview liegt bereits vollständig gestagt vor.

Zusätzlich beschreibt die README fehlende Automationszielsessions weiterhin ausschließlich über ausdrücklich journalisierte Löschschritte. Die neue alternative Bestätigung über `session-owners.json` ist zwar in der Dateiliste aufgenommen, aber im erklärenden Wiederherstellungsabschnitt nicht korrekt beschrieben.

Weitere Abweichungen:

- Tatsächlich elf Review-16-Tests.
- K86-Absturzvariante nur teilweise nachgewiesen.
- K78-Test mit vorhandenem Agenten nur durch ergänzende K84-Fixture teilweise abgedeckt.
- Vollständige Abwesenheit optionaler Harness-Felder noch nicht erreicht.
- Rechte und Instruktionen im W117-Test nicht ausdrücklich verglichen.

**Fix:** README, PLAN und STATUS gemeinsam auf den tatsächlich geprüften Stand aktualisieren. Die Funktion und Grenzen des Eigentumsregisters einschließlich Fehlerbehandlung und Legacy-Verhalten dokumentieren.

---

# 8. Besonders positiv bestätigte Korrekturen

## 8.1 K85 – Bestätigte Automation weiterhin vorhanden

**Dateien:** `src/index.ts:2129–2141, 2307–2311, 2500–2511`, `tests/review16.test.ts:442–524`

Die Vorprüfung für vorhandene und entfernte Ziele behandelt eine weiterhin vorhandene Automation bei bestätigtem Löschschritt als Konflikt.

Auch der Ausführungspfad kontrolliert dies erneut.

Die neuen Regressionen unterscheiden:

- weiterhin vorhandene pausierte Originalautomation;
- weiterhin vorhandene Originalautomation mit falschem Prompt;
- tatsächlich fehlende ursprüngliche Automation als positive Kontrolle.

Die positive Kontrolle reserviert die ursprüngliche Automations-ID.

**Bewertung:** Der ursprünglich gemeldete K85-Fehlerablauf ist behoben.

## 8.2 K86 – Fehlgeschlagene Automationslöschung bei bereits bestätigter Session-Löschung

**Dateien:** `src/index.ts:2067–2079, 3253–3258`, `tests/review16.test.ts:526–555`

Der neue Test erzeugt eine tatsächliche Agentenlöschung mit fehlgeschlagener Automationslöschung.

Der daraus entstandene Zustand wird erneut geladen. Der Reparaturfall bleibt über weitere Neustarts bestehen.

Die folgenden RPCs werden ausdrücklich kontrolliert:

- `newChat`
- `ensureSession`
- `run`
- `remove`

Auch die weiterhin vorhandene Automation wird geprüft.

**Bewertung:** Dieser konkrete Fehlerablauf ist abgesichert. K89 betrifft ein früheres Absturzfenster.

## 8.3 K87 – Reguläre fehlende Zielsessions

**Dateien:** `src/index.ts:1496–1514, 2045–2061, 6106–6179`, `tests/review16.test.ts:599–703`

Die regulären Pfade verlangen jetzt einen zusätzlichen Nachweis bei fehlender Host-Session.

Der Test bestätigt:

- gespeicherte Session-ID ohne Eigentumsnachweis blockiert;
- `newChat`, `remove` und `saveAgent` blockieren;
- der tatsächlich erzeugte Eigentumsnachweis ermöglicht eine Chat-Reparatur;
- fehlende und ungültige Eigentümer- beziehungsweise Zustandsfelder werden zurückgewiesen.

Die bestehenden automatischen Reparaturtests aus Review 8 bleiben grün.

**Bewertung:** Die Kernanforderung ist umgesetzt. Die Fehlerbehandlung und Integrität des neuen Registers benötigen die Ergänzungen aus K90 und K93.

## 8.4 W113/W114 – Mitgliedschaftswechsel und vorhandene Agenten

**Dateien:** `src/index.ts:763–773, 9594–9604`, `tests/review16.test.ts:800–880`

Neue Lead-Journale speichern die alten und neuen Mitgliedschaften.

Die Recovery vergleicht die Mitgliedschaft passend zum tatsächlich gespeicherten Lead und verlangt beide Agentendatensätze.

Die positiven Kontrollfälle für den entfernten bisherigen Lead sowie die Rücknahme auf den alten Zustand sind vorhanden. Fehlende `agents.json` lässt den Reparaturfall offen.

**Bewertung:** Die ursprünglich gemeldeten Kernfälle sind bestätigt.

## 8.5 W115 – Zusätzliche Schreib- und Delegationssperren

**Dateien:** `src/index.ts:4350–4379, 6095–6102, 7453–7458`, `tests/review16.test.ts:882–995`

Bestätigt:

- Die Skill-Synchronisation prüft beide Datenbestände vor Schreibvorgängen.
- Die Legacy-Namensübernahme prüft beide Datenbestände vor der Persistierung.
- Das Delegationswerkzeug prüft den konkreten Team-Reparaturfall vor der Session-Anlage.

Der Test verifiziert unter anderem ausbleibende Skill-Dateierstellung, ausbleibende Namenspersistierung und ausbleibende Delegationssession.

**Bewertung:** Die drei gemeldeten Kernfälle sind behoben.

## 8.6 W116 – Typgerechte Statusprüfung

**Dateien:** `src/index.ts:5378, 5445–5447, 5584, 6134–6137`, `tests/review16.test.ts:997–1014`

`automationStatusOf()` akzeptiert ausdrücklich die drei unterstützten Statuswerte:

```ts
"active" | "paused" | "done"
```

Ungültige Werte ergeben `"unknown"`.

Der Test kontrolliert Array-, Zahlen- und Objektwerte einschließlich der Anzeige und der Ablehnung mutierender Operationen.

**Bewertung:** Bestätigt.

## 8.7 H54 – Isolierte K73- und K79-Fälle

**Dateien:** `tests/review14.test.ts:573–602`, `tests/review15.test.ts:518–554`

Die K73-Variante verwendet jetzt konsistent `aut-A`.

Beim fehlgeschlagenen K79-Automationsschritt sind die ursprünglichen Snapshots, der gespeicherte Agent, der Löschschritt und die Host-Automation auf `aut-live` abgestimmt.

Der Live-Prompt weicht gezielt ab.

**Bewertung:** Die betreffenden zusätzlichen ID-Konflikte sind beseitigt.

## 8.8 H55 – Gleichzeitig vorhandene Lead- und Löschjournale

**Datei:** `tests/review16.test.ts:734–797`

Der neue Test erzeugt zunächst durch eine verlorene Wechselantwort und eine fehlgeschlagene Nachprüfung ein tatsächliches Lead-Journal.

Anschließend wird ein überlappendes Team-Löschjournal ergänzt.

Geprüft werden:

- beide Reparaturfälle bleiben sichtbar;
- der Host-Lead bleibt unverändert;
- beide Journaldateien bleiben bytegenau erhalten;
- der Konflikt bleibt nach einem weiteren Neustart bestehen.

**Bewertung:** Der zuvor fehlende Überschneidungsfall ist jetzt ausdrücklich abgedeckt.

---

# 9. Desktop-, Host- und Veröffentlichungsstatus

## 9.1 Desktop

Nach Angabe des Auftraggebers erscheint das Agents-Panel nach einem Reload.

| Bereich | Status |
|---|---|
| Panel erscheint nach Reload | ✅ Laut Auftraggeber |
| Agenteneditor | ⏳ Offen |
| Agentenchat | ⏳ Offen |
| Frühere Chats | ⏳ Offen |
| Team-Board und Delegation | ⏳ Offen |
| Routinen | ⏳ Offen |
| Import und Export | ⏳ Offen |
| Dateioperationen | ⏳ Offen |

Die automatisierten GUI-Tests und die GUI-Typprüfung wurden erfolgreich ausgeführt.

Eine vollständige manuelle Desktop-Freigabe kann ich daraus nicht ableiten.

## 9.2 W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: weiterhin offen.**

Die Read/Grep-Schutzwirkung hängt von der tatsächlichen Ressourcen- und Pattern-Auswertung des installierten OpenCode-Hosts ab.

Die vorhandenen Plugin- und Berechtigungstests reichen für eine unabhängige Bestätigung dieser Host-Auswertung weiterhin nicht aus.

`README.md:79` beschreibt diese Einschränkung ausdrücklich.

## 9.3 Repository-Regeln und Veröffentlichung

Die Bootstrap-Ausnahme aus `AGENTS.md` bleibt grundsätzlich anwendbar.

Die Voraussetzung eines erfolgreich abgeschlossenen unabhängigen Reviews ist noch nicht erfüllt.

- Kein Bootstrap-Commit freigegeben.
- Kein Push freigegeben.
- GitHub-CI `quality` mangels erstem Push noch ausstehend.
- Branch-Ruleset nach dem Bootstrap weiterhin ausstehend.

---

# 10. Checkliste für das Siebzehntreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K89:** Tatsächlich fehlende geplante Session-Löschungen vor der Prüfung verbliebener aktiver Routinen berücksichtigen.
- [ ] **K90:** Session-Erstellung und Eigentumspersistierung einschließlich kombinierter Bereinigungsfehler transaktionssicher behandeln.
- [ ] **K91:** Fehlenden `agentSnapshot` durch vollständigen Vergleich der ursprünglichen Journalroutine mit dem tatsächlich gespeicherten Agenten absichern.
- [ ] **K92:** Offene Lead-Reparaturfälle vor Normalisierung und indirekter Persistierung durch unabhängige Teamänderungen schützen.
- [ ] **K93:** Widersprüchliche Eigentümerzuordnungen, konkurrierende Referenzen und synthetisch markierte Session-Schritte zurückweisen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W118 – Identische Ersatz-Snapshot-Auswahl in Vorprüfung und Ausführung verwenden.
- [ ] W119 – Sichere Behandlung älterer Lead-Journale ohne Mitgliedschafts-Snapshots definieren.
- [ ] W120 – Prompt-, Trigger-, Ziel- und Zeitzonenwerte typgerecht validieren.
- [ ] W121 – Automatische Titeländerungen bei offenen konkreten Reparaturfällen verhindern.
- [ ] W122 – Direkte Create-Antworten vor Übernahme der Ressourcen-IDs validieren.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] H58–H61 berücksichtigen.
- [ ] Alle bisherigen 292 Tests erhalten.
- [ ] Review-16-Testzählung korrigieren.
- [ ] Echten Absturzzustand nach erfolgreicher Host-Session-Löschung mit weiterhin geplantem Journal-Schritt testen.
- [ ] Fehler beim Schreiben von `session-owners.json` einschließlich fehlgeschlagener Kompensation prüfen.
- [ ] Widersprüchliche Eigentümer und synthetische Löschschritte isoliert prüfen.
- [ ] Beide Varianten eines fehlenden ursprünglichen Routinen-Snapshots mit vorhandenem Agenten testen.
- [ ] Unabhängige Teamänderung während eines offenen Lead-Reparaturfalls abdecken.
- [ ] W117 mit bestätigtem Handoff, individuellem Titel, tatsächlichen Berechtigungen und Instruktionen ergänzen.
- [ ] Kritische kombinierte Fehler über mindestens zwei weitere Neustarts prüfen.
- [ ] Bereits beim ersten simulierten Neustart alle verwendeten Ressourcen-IDs reservieren.
- [ ] Optionale Host-Felder tatsächlich abwesend erhalten.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` erfolgreich wiederholen.
- [ ] `npm run check:whitespace` erfolgreich wiederholen.
- [ ] `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Diesen Bericht als `docs/reviews/2026-12-23-sechzehntreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Bootstrap-Stand geprüft | ✅ |
| Keine zusätzlichen Arbeitsbaumänderungen | ✅ |
| Quality-Chain erfolgreich | ✅ |
| 292 Tests erfolgreich | ✅ |
| Bisherige 281 Tests zahlenmäßig erhalten | ✅ |
| Zusätzliche Review-16-Regressionstests | ✅ 11 Tests |
| Projekt-Whitespace-Check erfolgreich | ✅ |
| Allgemeiner Git-Whitespace-Check | ✅ Laut Auftraggeber |
| Beide lokalen Gitleaks-Scans | ✅ Laut Auftraggeber |
| Fünfzehntreview dokumentiert | ✅ |
| Sämtliche kritischen Findings geschlossen | ❌ |
| Vollständiger Desktop-Klicktest | ⏳ |
| Tatsächliche Read/Grep-Hostprüfung | ⏳ |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

**Endergebnis: 🔴 Nachreview erforderlich.**

Die höchste Priorität haben K89 und K90. Beide Fehlerabläufe können bei regulären Host- beziehungsweise Dateisystemfehlern auftreten. K91 betrifft die mögliche Aktivierung einer abweichenden automatisierten Aufgabe. K92 und K93 betreffen die dauerhafte Verlässlichkeit der Entscheidungsgrundlagen für Reparaturen und Löschungen.

Ich habe keine Dateien geändert, keinen Commit erstellt, keinen Push durchgeführt und Gitleaks nicht selbst ausgeführt.
