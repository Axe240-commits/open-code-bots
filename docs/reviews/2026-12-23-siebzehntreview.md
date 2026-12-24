# Siebzehntreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** Repo-Reviewer `bot-repo-reviewer-0sxab`
**Prüfgrundlage:** Vollständig gestagter Bootstrap-Stand gegen das [Sechzehntreview](docs/reviews/2026-12-23-sechzehntreview.md), insbesondere die Checkliste ab Zeile 912.

## 1. Gesamturteil

> **🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Quality-Chain ist vollständig grün. Die bisherigen Fehlerfälle wurden erheblich verbessert. Besonders K89, die eigentlichen Schreibfehler aus K90, der Konfigurationsvergleich aus K91 sowie W119 und W121 sind nachvollziehbar korrigiert.

Allerdings enthält der neue Stand eine kritische Regression beim regulären Speichern eines Lead-Wechsels. Außerdem bestehen weiterhin Risiken bei der Zuordnung neu angelegter Host-Ressourcen und bei widersprüchlichen Eigentumsnachweisen.

| Schweregrad | Anzahl | Kennungen |
|---|---:|---|
| 🔴 Kritisch | 4 | K94–K97 |
| 🟠 Warnung | 6 | W123–W128 |
| 🟡 Hinweis | 3 | H62–H64 |
| Bekannte offene Host-Prüfung | 1 | W107 |

Die neuen Findings ergeben sich aus der statischen Prüfung der Implementierung, ihrer Aufrufer und der vorhandenen Regressionstests. Ich habe dafür keine zusätzlichen Testdateien angelegt. Die beschriebenen neuen Fehlerabläufe wurden nicht durch eigens erstellte Laufzeittests reproduziert.

---

## 2. Geprüfter Stand

### 2.1 Git-Arbeitsstand

Zu Beginn und zum Abschluss unabhängig kontrolliert:

| Merkmal | Ergebnis |
|---|---|
| Repository | `open-code-bots` |
| Branch | `main` |
| Vorhandene Commits | 0 |
| Gestagte Dateien | 88 |
| Hinzugefügte Zeilen | 53.877 |
| Ungestagte Änderungen | Keine |
| Unversionierte Dateien | Keine |
| Sechzehntreview-Bericht | Vorhanden und gestagt |
| Eigene Dateiänderungen | Keine |
| Commit oder Push | Keiner |

`git log -5 --oneline` meldet erwartungsgemäß, dass der aktuelle Branch noch keine Commits enthält.

Der Stand befindet sich weiterhin in der einmaligen Bootstrap-Situation gemäß `AGENTS.md:50–52`.

### 2.2 Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen die Git-Blob-IDs des Index zur eindeutigen Identifikation der zentralen geprüften Dateien.

| Datei | Geprüfter Blob |
|---|---|
| `src/index.ts` | `735700bfab34` |
| `tests/review17.test.ts` | `591a5b49ed98` |
| `tests/review16.test.ts` | `bcff9c013130` |
| `tests/harness.ts` | `632ba901e2b0` |
| `tests/review15.test.ts` | `7cfa67b8b2bf` |
| `tests/review14.test.ts` | `4448a5fe3b23` |
| `tests/review13.test.ts` | `65a4defdd81e` |
| `tests/server.test.ts` | `c7502a9cf7c1` |
| `README.md` | `06bf87b9f899` |
| `PLAN.md` | `4252ff7d1dc0` |
| `STATUS.md` | `82789924a130` |
| Sechzehntreview-Bericht | `59f4aad91a79` |

Die im Sechzehntreview dokumentierten Blobs für die Review-13-, Review-14-, Review-15- und Server-Tests stimmen mit dem aktuellen Index überein.

Der fachliche Schwerpunkt lag auf den geänderten Server- und Wiederherstellungspfaden, den RPC-Aufrufern, der Eigentumsverwaltung, dem Harness und den neuen beziehungsweise angepassten Tests.

---

## 3. Unabhängige technische Verifikation

### 3.1 Quality-Chain

`npm run check` wurde unabhängig erfolgreich ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| `oxlint src tests gui` | ✅ Erfolgreich, keine Warnungen ausgegeben |
| `tsc --noEmit` | ✅ Erfolgreich |
| `tsc -p gui/tsconfig.json --noEmit` | ✅ Erfolgreich |
| Vitest | ✅ 305/305 |
| Testdateien | ✅ 20/20 |
| Gesamtergebnis | ✅ Erfolgreich |

Vitest-Version: `5.1.2`
Testlauf innerhalb der Quality-Chain: 3,23 Sekunden.

Ein zusätzlicher unabhängiger Lauf mit `npx vitest run --reporter=default` war ebenfalls erfolgreich:

```text
Test Files  20 passed (20)
     Tests  305 passed (305)
```

Dauer des zweiten Laufs: 3,39 Sekunden.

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
| Review 16 | 11 |
| **Review 17** | **13** |
| GUI-Plugin | 20 |
| Sonstige Tests | 40 |
| **Gesamt** | **305** |

**Die bisherigen 292 Tests sind zahlenmäßig erhalten. Tatsächlich hinzugekommen sind 13 Tests.**

Die Suche nach üblichen `skip`, `todo`, `only`, `fails`, `skipIf`, `runIf`, `xit`- und `xdescribe`-Markierungen ergab ausschließlich drei Treffer für Fehler-Injektionszähler in `tests/harness.ts`.

Es wurden keine deaktivierten oder exklusiv ausgeführten Testdeklarationen gefunden.

Die geänderten Review-16-Tests habe ich fachlich mit den vorherigen Findings abgeglichen. Der Erhalt jeder einzelnen früheren Assertion ist aufgrund der fehlenden zugänglichen Commit-Historie und des eingeschränkten historischen Blob-Vergleichs nur teilweise nachweisbar.

### 3.3 Whitespace, Audit und Gitleaks

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| `npm run check:whitespace` | ✅ Erfolgreich | Unabhängig ausgeführt |
| `git diff --staged --check` | ✅ Laut Auftraggeber sauber | Eigene Ausführung abgewiesen |
| `npm audit --omit=dev --audit-level=high` | ✅ Laut Auftraggeber Exit 0 | Nicht unabhängig wiederholt |
| `gitleaks dir . --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| `gitleaks git --pre-commit --staged --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |

Der erlaubte Projekt-Whitespace-Check meldete:

```text
Staged whitespace check passed for 88 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

Der allgemeine Git-Whitespace-Check wurde wegen fehlender interaktiver Freigabemöglichkeit abgewiesen.

Der Zugriff auf `/tmp/open-code-bots-review-18.raw.txt` war wegen der Verzeichnisbeschränkung ebenfalls nicht erlaubt.

**Gitleaks wurde entsprechend dem ausdrücklichen Auftrag von mir nicht ausgeführt.**

---

## 4. Abgleich mit dem Sechzehntreview

### 4.1 Kritische Befunde K89–K93

| Befund | Ergebnis | Bewertung |
|---|---|---|
| K89 – Absturz vor Session-Bestätigung | ✅ Bestätigt | Geplante, tatsächlich fehlende Sessions werden vor der Recovery und vor der Referenzbereinigung berücksichtigt. |
| K90 – Fehler bei Eigentumspersistierung | 🟠 Kernfälle bestätigt | Kompensation und dauerhafte Reparatur bei kombinierter Host- und Eigentümerdateistörung funktionieren in den getesteten Fällen. Weitere Fehlerfenster bleiben offen. |
| K91 – Fehlender `agentSnapshot` | ✅ Ursprünglicher Fehler bestätigt behoben | Vollständiger Vergleich der ursprünglichen Routinenkonfiguration vorhanden. Wiederaufnahme eines bereits persistierten Ersatzes bleibt problematisch. |
| K92 – Normalisierung offener Lead-Fälle | 🟠 Teilweise bestätigt | Unabhängiges Speichern erhält den ursprünglich beanstandeten Teamzustand. Die neue Schutzlogik verhindert jedoch auch legitime eigene Lead-Änderungen. |
| K93 – Widersprüchliche Eigentumsnachweise | 🟠 Teilweise bestätigt | Konflikterkennung und Ablehnung von `inferred: true` vorhanden. Konflikterhalt und alternative Nachweispfade bleiben unzureichend abgesichert. |

### 4.2 Warnungen W118–W122

| Befund | Ergebnis | Bewertung |
|---|---|---|
| W118 – Gemeinsame Snapshot-Auswahl | 🟠 Kernfall bestätigt | Gemeinsame Auswahlfunktion vorhanden; tatsächlich unvollständige Snapshots besitzen weiterhin eine problematische Sonderbehandlung. |
| W119 – Legacy-Lead-Journale | ✅ Bestätigt | Eindeutig übereinstimmende Legacy-Fälle schließen, mehrdeutige bleiben offen. |
| W120 – Automations-Payloads | 🟠 Weitgehend bestätigt | Koerzierung der entscheidenden Konfigurationsfelder beseitigt. Abweichungen vom installierten Host-Vertrag bleiben bestehen. |
| W121 – Automatischer Titelabgleich | ✅ Gemeldeter Kernfall bestätigt | Konkrete offene Lösch-, Routine- und Lead-Fälle werden im relevanten Titelabgleich berücksichtigt. |
| W122 – Create-Antworten | 🟠 Teilweise bestätigt | Fehlerhafte numerische, objektförmige und widersprüchliche IDs werden behandelt. Die tatsächliche Ressourcenzuordnung ist noch nicht ausreichend abgesichert. |
| W107 – Read/Grep-Host-Semantik | ⚪ Offen | Keine unabhängige Bestätigung des laufenden Hosts. |

### 4.3 Hinweise H58–H61

| Befund | Ergebnis |
|---|---|
| H58 – Review-16-Testzählung | ✅ Bestätigt |
| H59 – Isolierte Regressionen | ✅ Wesentliche Anforderungen bestätigt |
| H60 – Optional abwesende Felder und reservierte IDs | 🟠 Wesentlich verbessert; einzelne Testpfade bleiben unvollständig |
| H61 – Dokumentation | 🟠 Review-Historie und Testzahlen korrigiert; einzelne technische Aussagen weiterhin zu weitreichend |

---

# 5. Kritische Findings

## 🔴 K94 – Regulärer Lead-Wechsel eines bereits geladenen Teams wird nicht dauerhaft gespeichert

**Bezug:** K92
**Datei:** `src/index.ts:703–704, 3633–3646, 4220–4229, 9983–10013, 10076–10091`

**Dies ist der wichtigste neue Bootstrap-Blocker.**

Die neue `persistTeams()`-Implementierung verwendet die beim Laden gespeicherte Rohdarstellung für jedes Team mit einem offenen Lead-Journal:

```ts
const openLeadTeamIds = new Set(
  Array.from(teamLeadJournals.values()).map((entry) => entry.teamId),
);

const persistedTeams = teams.map((team) =>
  openLeadTeamIds.has(team.id) && storedTeamRaw.has(team.id)
    ? JSON.parse(JSON.stringify(storedTeamRaw.get(team.id)))
    : team,
);
```

Diese Bedingung trifft auch während eines regulären, erfolgreich laufenden Lead-Wechsels zu.

### Konkreter Fehlerablauf

1. OpenCode startet mit einem bereits gespeicherten Team T.
2. `loadTeams()` übernimmt dessen ursprünglichen Datensatz mit Lead A in `storedTeamRaw`.
3. Der Nutzer ändert den Lead auf B.
4. `saveTeam()` legt ordnungsgemäß ein Lead-Journal an.
5. Der Host wechselt erfolgreich auf B.
6. Das Journal wird auf `confirmed` gesetzt.
7. Der Laufzeitdatensatz wird auf B aktualisiert.
8. `persistTeams()` erkennt das noch vorhandene Lead-Journal.
9. Die Funktion schreibt deshalb den ursprünglichen Datensatz mit Lead A.
10. `saveTeam()` entfernt das Journal und meldet Erfolg.

Unmittelbar danach ergibt sich folgender Zustand:

| Ressource | Zustand |
|---|---|
| RPC-Rückgabewert | Lead B |
| Laufzeitdatensatz | Lead B |
| Host-Session | Lead B |
| `teams.json` | Lead A |
| Lead-Journal | Entfernt |

Beim nächsten Neustart wird der alte Lead A geladen. Der nächste Aufruf von `ensureTeamSession()` kann den Host anschließend wieder auf A umstellen.

Auch gleichzeitig geänderte Mitgliedschaften, Name, Ziel, Ordner und andere Teamfelder können verloren gehen.

Zusätzlich wird `storedTeamRaw` nach erfolgreicher Persistierung nicht aktualisiert. Dadurch können bereits zuvor gespeicherte Teamänderungen auf den Stand des letzten Ladevorgangs zurückgesetzt werden.

**Auswirkung:** Reguläre Benutzeränderungen gehen trotz erfolgreicher Speicherbestätigung verloren. Der Host und die gespeicherten Daten können dauerhaft auseinanderlaufen.

**Fix:** Zwischen einem bereits ungelösten Reparaturjournal und dem Journal der gerade bestätigten eigenen Transaktion unterscheiden.

Beispielsweise:

- `persistTeams()` erhält die ausdrücklich freigegebene eigene Transaktions-ID.
- Ausschließlich das zu dieser Transaktion gehörende, bestätigte Team darf mit seinem neuen Datensatz geschrieben werden.
- Andere offene Lead-Fälle behalten ihre Rohdarstellung.
- `storedTeamRaw` wird nach erfolgreicher atomarer Persistierung auf den tatsächlich geschriebenen Stand aktualisiert.

Das Journal muss bis zur erfolgreichen Persistierung erhalten bleiben.

**Regression:**

- Team mit bestehendem Chat und Lead A anlegen.
- Vollständigen Neustart durchführen.
- Lead auf B ändern, A gleichzeitig aus der Mitgliedschaft entfernen und weitere Teamfelder ändern.
- Unmittelbar `teams.json`, Host-Lead und Journalinhalt prüfen.
- Zwei weitere Neustarts durchführen.
- Zusätzlich vorherige Änderungen an demselben Team und ein bereits offenes Journal eines unabhängigen Teams berücksichtigen.

Der aktuelle K92-Test in `tests/review17.test.ts:519–590` prüft ausschließlich die Speicherung eines unabhängigen Teams. Der reguläre erfolgreiche Lead-Wechsel eines bereits geladenen Teams fehlt.

---

## 🔴 K95 – Eine fremde, syntaktisch gültige Session-ID kann übernommen oder sogar gelöscht werden

**Bezug:** K90, K93, W122
**Datei:** `src/index.ts:981–1025, 633–650, 5987–6048, 6492–6555, 9655–9673`

Die Session-Erstellung verwendet jetzt einen Erstellungsmarker und eine Wiederauffindung über `session.list`.

Das schützt die getesteten numerischen und objektförmigen Create-Antworten.

Bei einer syntaktisch gültigen String-ID wird der zurückgegebene Wert jedoch unmittelbar übernommen:

```ts
const rawId = info?.id;
let id = typeof rawId === "string" && rawId.trim() ? rawId : "";

if (!id) {
  id = (await findCreatedSessionByMarker(createMarker)) ?? "";
}
```

Eine anschließende Prüfung der tatsächlichen Host-Session, ihres Erstellungsmarkers, ihres Agenten und ihrer konkurrierenden Referenzen fehlt.

### Variante A – Fremde Session wird gelöscht

1. Agent A besitzt die Session S1.
2. Für Agent B wird eine neue Session angefordert.
3. Der Host erstellt S2, liefert aber irrtümlich die gültige String-ID S1 zurück.
4. `recordSessionOwner(S1, B)` erkennt den vorhandenen Eigentümer A und wirft einen Fehler.
5. `createFreshSession()` behandelt diesen Zuordnungskonflikt wie einen gewöhnlichen Schreibfehler.
6. Der Fehlerpfad führt unmittelbar aus:

```ts
await ctx.session.remove({ sessionID: id } as any);
```

Damit kann die fremde Session S1 gelöscht werden.

Die tatsächlich neu erzeugte Session S2 bleibt gleichzeitig zurück.

### Variante B – Fremde Session wird als eigene verwendet

Fehlt zu S1 ein Eintrag im Eigentumsregister, kann die Funktion S1 zunächst B zuordnen und in dessen Datensatz übernehmen.

`run()` kann anschließend einen Prompt an diese Session senden.

### Variante C – Fremde Team-Session

`ensureTeamSession()` übernimmt eine syntaktisch gültige Create-ID ebenfalls ohne erneute Eigentumsprüfung.

`prepareTeamSession()` schreibt anschließend Team-Instruktionen und Berechtigungen in die zurückgegebene Session. `runTeamInternal()` kann dort zusätzlich Modell und Prompt setzen.

Der Delegationspfad besitzt bereits eine strengere Prüfung unter `src/index.ts:6117–6135`.

**Auswirkung:** Verlust fremder Chats, ungewollte Änderung fremder Session-Berechtigungen oder Übermittlung von Aufgaben an die falsche Session.

**Fix:**

- Direkte Create-ID und über den Marker gefundene ID grundsätzlich über `session.get()` verifizieren.
- Tatsächliche Session-ID, Erstellungsmarker, erwarteten Agenten, Team-Metadaten und konkurrierende Referenzen prüfen.
- Eigentümerkonflikte von gewöhnlichen Dateischreibfehlern unterscheiden.
- Eine Session ausschließlich nach bestätigter Zuordnung zur konkreten Erstellung kompensierend löschen.
- Bei unbestätigter Zuordnung einen Reparaturfall mit dem Erstellungsmarker erhalten.

**Regression:**

- Bereits vorhandene fremde Agenten-Session mit gültiger String-ID als Create-Antwort.
- Dieselbe Variante mit und ohne bestehenden Eigentumsnachweis.
- Fremde Team-Session und reguläre Agenten-Session als Team-Create-Antwort.
- Falsche ID mit gleichzeitigem Eigentümerkonflikt.
- Keine Löschung, Änderung von Rechten, Instruktionen oder Prompt-Zustellung an die fremde Session.

---

## 🔴 K96 – Eine bereits vorher vorhandene Automation kann nach fehlgeschlagenem Create übernommen und später gelöscht werden

**Bezug:** W122
**Datei:** `src/index.ts:6248–6319, 6953–6968, 7109–7122, 7286–7303, 7512–7541`

Die Wiederauffindung einer Automation nach einer fehlerhaften Create-Antwort prüft die vollständige Signatur und den aktiven Status.

Es fehlt jedoch die Unterscheidung zwischen einer gerade erzeugten und einer bereits vor dem Create vorhandenen Automation.

```ts
if (matches && activeMatches &&
    matches.length === 1 && activeMatches.length === 1) {
  return automationIDOf(activeMatches[0]);
}
```

Die Nachsuche wird ebenfalls ausgeführt, wenn der Create-Aufruf einen Fehler geworfen hat.

### Konkreter Fehlerablauf

1. Agent A besitzt bereits die Session S.
2. Auf S existiert eine unabhängig angelegte aktive Automation X.
3. X hat denselben Namen, Prompt, Trigger und dieselbe Zeitzone wie die gewünschte neue Routine.
4. A besitzt bisher keine gespeicherte Routine.
5. `saveAgent()` versucht, die Routine einzurichten.
6. Der Host-Create scheitert vor der tatsächlichen Anlage.
7. Die Nachsuche findet genau eine passende aktive Automation: X.
8. `createRoutineAutomation()` liefert ihre ID als erfolgreich angelegte Ressource zurück.

Anschließend kann X dauerhaft als Plugin-Routine übernommen werden.

Besonders kritisch ist ein nachfolgender Journal- oder Persistenzfehler. Der Rollback behandelt X als gerade erzeugte Automation und kann sie über `deleteAutomation(createdAutomationID)` entfernen.

Ein syntaktisch gültiger, aber falscher direkter Create-Rückgabewert führt zu einem vergleichbaren Risiko. Die direkte ID wird unter `src/index.ts:6290–6296` ohne Host-Abgleich übernommen.

**Auswirkung:** Eine unabhängige bestehende Automation kann ungewollt übernommen oder gelöscht werden.

**Fix:**

- Vor der Anlage die vorhandenen passenden Automationen beziehungsweise ihre IDs erfassen und im Transaktionszustand festhalten.
- Bei eindeutiger Nachsuche ausschließlich neu hinzugekommene, vollständig passende Automationen als Kandidaten zulassen.
- Direkte Create-IDs ebenfalls auf passende Ressource und widerspruchsfreie Identität prüfen.
- Vor automatischer kompensierender Löschung die Zuordnung zur konkreten Erstellung verifizieren.
- Bei unklarem Ausgang den Reparaturfall erhalten.

**Regression:**

- Eine passende aktive Automation existiert bereits vor dem Create.
- Create scheitert ohne tatsächliche Anlage.
- Fehlerhafte Create-Antwort ohne tatsächliche Anlage.
- Bereits vorhandene Automation plus tatsächlich neu erzeugte Automation.
- Nachgelagerter Journal- beziehungsweise Persistenzfehler.
- Die vorher vorhandene Automation muss in allen Varianten erhalten bleiben.

---

## 🔴 K97 – Ein expliziter Session-Löschschritt kann widersprüchliche Eigentumsnachweise umgehen

**Bezug:** K93
**Datei:** `src/index.ts:653–657, 2178–2194, 2444–2458, 2668–2677, 3211–3247, 6446–6466`

Die neue Funktion `hasSessionOwnerProof()` lehnt widersprüchliche Zuordnungen und konkurrierende Agenten- beziehungsweise Teamreferenzen korrekt ab.

Bei fehlender Host-Session verwendet die Lösch-Recovery jedoch anschließend einen alternativen Nachweispfad:

```ts
if (hasSessionOwnerProof(liveTarget, intent.id)) return true;

return (
  intent.deletedSessions.includes(liveTarget) &&
  intent.sessionSteps.some(
    (step) =>
      step.sessionID === liveTarget &&
      step.ownerKind === "agent" &&
      !step.teamId &&
      step.inferred !== true &&
      step.state === "confirmed",
  )
);
```

Damit werden zwei fachlich unterschiedliche Situationen gleich behandelt:

- Es existiert kein älterer dauerhafter Eigentumsnachweis.
- Es existiert ein ausdrücklich widersprüchlicher Eigentumsnachweis oder eine konkurrierende Ressourcenreferenz.

### Konkreter Fehlerablauf

- Agent A wurde bereits aus `agents.json` entfernt.
- Eine aktive Automation X zeigt auf die fehlende Session S.
- Der Löschvorgang enthält passende ursprüngliche Snapshots und einen ausdrücklich bestätigten Session-Schritt für S.
- `session-owners.json` enthält widersprüchliche Eigentümer für S oder Agent B führt S weiterhin als eigenen beziehungsweise früheren Chat.
- Der Automationslöschschritt steht auf `planned`.

`hasSessionOwnerProof(S, A)` ergibt richtigerweise `false`.

Der alternative bestätigte Session-Schritt genügt anschließend trotzdem. Vorprüfung und Ausführung können X löschen und die Transaktion schließen.

`deletionRuntimeBindingsValid()` prüft bei bestehendem Agenten-Snapshot die konkurrierenden aktuellen Ressourcenreferenzen in diesem Zweig ebenfalls nicht.

**Auswirkung:** Ein bereits festgestellter Eigentumskonflikt verhindert eine destruktive Automationsentscheidung nicht zuverlässig.

**Fix:** Eigentumsprüfung mindestens dreistufig gestalten:

```text
bestätigt
unbekannt
widersprüchlich
```

Ein ausdrücklich bestätigter Legacy-Löschschritt darf einen fehlenden Nachweis ergänzen. Ein bereits festgestellter Konflikt muss die automatische Löschung vor jedem alternativen Nachweispfad sperren.

Dies sollte sowohl für `deletionAutomationMatchesJournal()` als auch für `verifyRoutineAutomationForMutation()` gelten.

**Regression:**

- K93-Fixture mit tatsächlich explizitem `confirmed`-Schritt ohne `inferred`.
- Widersprüchliche Eigentümer in beiden Reihenfolgen.
- Konkurrierende aktuelle Agenten-Session.
- Konkurrierende frühere Agenten-Session.
- Konkurrierende Team-Session.
- Automation und Originaljournal über mindestens zwei Neustarts erhalten.
- Positive Legacy-Kontrolle ohne Eigentumsregister und ohne konkurrierende Referenzen.

---

# 6. Warnungen

## 🟠 W123 – Eigentümerkonflikte verschwinden beim Speichern einer unabhängigen Session

**Bezug:** K93
**Datei:** `src/index.ts:583–650, 8647–8657`

Beim Laden widersprüchlicher Einträge wird die Session aus `sessionOwners` entfernt und ausschließlich in `sessionOwnerConflicts` aufgenommen.

```ts
sessionOwners.delete(item.sessionID);
sessionOwnerConflicts.add(item.sessionID);
```

`persistSessionOwners()` serialisiert anschließend ausschließlich `sessionOwners.entries()`.

Die Konfliktmenge und die ursprünglichen widersprüchlichen Einträge werden nicht mitgeschrieben.

### Fehlerablauf

1. `session-owners.json` enthält zwei widersprüchliche Einträge für S.
2. Beim Start erscheint ein sichtbarer Reparaturfall.
3. Für einen unabhängigen Agenten wird eine neue Session T angelegt.
4. Die Eigentümerdatei wird erfolgreich neu geschrieben.
5. Die beiden ursprünglichen Einträge für S fehlen jetzt.
6. Beim nächsten Neustart verschwindet der Reparaturfall.

Die unklare Zuordnung wurde dabei nicht tatsächlich geklärt.

**Risiko:** Verlust der Reparaturinformationen und der ursprünglichen Eigentümerdaten. Der Konflikt kann später als bloß fehlender Nachweis erscheinen.

**Fix:** Konflikte einschließlich ihrer ursprünglichen Zuordnungen dauerhaft erhalten. Entweder die ursprünglichen widersprüchlichen Einträge unverändert übernehmen oder eine versionierte, separat persistierte Konfliktstruktur verwenden.

**Regression:** Die bestehende K93-Duplikatprüfung um die erfolgreiche Erstellung eines unabhängigen Chats und zwei anschließende Neustarts erweitern.

---

## 🟠 W124 – Fehler beim Schreiben von `agents.json` oder `teams.json` hinterlassen neu erzeugte Host-Sessions

**Bezug:** K90
**Datei:** `src/index.ts:6018–6032, 6586–6594, 6877–6887, 9600–9613`

Die Fehlerbehandlung beim Schreiben von `session-owners.json` ist verbessert.

Die unmittelbar folgende Persistierung des eigentlichen Agenten- oder Teamdatensatzes kann jedoch weiterhin eine verwaiste Host-Session hinterlassen.

Bei `ensureSession()`:

```ts
const sessionID = await createFreshSession(record);
if (persistSession) await persist();
return sessionID;
```

Der gemeinsame Fehlerpfad setzt lediglich die ursprünglichen Session-Felder zurück.

Scheitert `persist()` nach erfolgreichem Create und erfolgreicher Eigentumspersistierung, bleiben:

- die neue Host-Session;
- der neue Eigentümereintrag;
- der frühere Agentendatensatz;
- kein eigener Session-Reparaturfall.

Bei `ensureTeamSession()` wird die neue Host-Session nach fehlgeschlagener Team-Persistierung ebenfalls nicht aufgeräumt.

Dort werden außerdem die vermeintlich früheren Session-Felder erst nach der Behandlung einer fehlenden oder archivierten Session erfasst. Eine ursprünglich gespeicherte Session-ID kann dadurch bereits vor dem Rollback verloren sein.

**Fix:** Die vollständige Erstellung bis zur erfolgreichen Datensatzpersistierung als zusammenhängenden Vorgang betrachten. Ursprüngliche Felder vor der ersten Änderung erfassen. Bei Persistenzfehlern die bestätigte neu erzeugte Session aufräumen und kombinierte Fehler dauerhaft journalisieren.

**Regression:** Fehler beim atomaren Umbenennen von `agents.json` beziehungsweise `teams.json` nach erfolgreicher Erstellung, jeweils mit erfolgreicher und fehlgeschlagener Host-Bereinigung.

---

## 🟠 W125 – Unbestätigte Session-Erstellung verliert ihren Erstellungsmarker

**Bezug:** K90, W122
**Datei:** `src/index.ts:981–1025, 5987–6017, 6492–6527, 7014–7021`

Die neuen Erstellungsmarker ermöglichen eine Wiederauffindung nach unvollständigen Create-Antworten.

Der Marker existiert während des Aufrufs allerdings ausschließlich im Arbeitsspeicher und in den angeforderten Host-Metadaten.

### Fehlerablauf

1. Der Host erstellt eine Session erfolgreich.
2. Die Create-Antwort geht verloren oder enthält eine ungültige ID.
3. `session.list()` scheitert ebenfalls, liefert eine unvollständige Pagination oder mehrere passende Kandidaten.
4. `findCreatedSessionByMarker()` liefert `null`.
5. `createFreshSession()` wirft einen Fehler.
6. Bei routinenbezogenem `saveAgent()` kann das bestehende Routine-Journal anschließend bereits geschlossen werden.

Die möglicherweise erzeugte Session bleibt ohne dauerhaft gespeicherte Zuordnung zum ursprünglichen Vorgang zurück.

Die Delegationssession-Erstellung besitzt bereits eine dauerhafte Vormerkung vor der Host-Anlage unter `src/index.ts:7930 ff.`

**Fix:** Den Erstellungsmarker vor dem Host-Aufruf dauerhaft vormerken. Bei unbestätigtem Ausgang den Vorgang bis zur eindeutigen Wiederauffindung beziehungsweise manuellen Klärung erhalten. Weitere automatische Anlagen für denselben Vorgang verhindern.

**Regression:** Erfolgreiche Host-Anlage mit verlorener Antwort und anschließendem Listenfehler, Cursor-Schleife oder mehreren Markertreffern; danach Neustart mit wieder funktionierender Liste.

---

## 🟠 W126 – Ein tatsächlich leerer Ersatz-Snapshot kann die ursprüngliche Zielsession aus der Prüfung verdrängen

**Bezug:** W118, W117
**Datei:** `src/index.ts:1604–1626, 1865–1873, 2302, 2405–2419, 5652–5688, 6631–6652`

Die gemeinsame Auswahlfunktion wird jetzt in Vorprüfung und Ausführung verwendet. Das behebt die ursprüngliche unterschiedliche Auswahl.

Die Definition eines aussagekräftigen Snapshots behandelt allerdings einen fehlenden Verlauf als eigenständigen Grund für die Auswahl:

```ts
snapshot.previousSessionsMissing === true
```

Ein tatsächlich leerer Snapshot

```json
{}
```

wird beim Einlesen zu:

```json
{
  "sessionID": null,
  "sessionDirectory": null,
  "previousSessions": [],
  "previousSessionsMissing": true
}
```

Dieser Eintrag wird als aussagekräftig ausgewählt.

Anschließend entfernt die Auswahlfunktion die Markierung und ergänzt den bisherigen Verlauf. Die fehlende Session-ID bleibt jedoch `null`.

### Auswirkung auf die W118-Fixture

Wird in `tests/review17.test.ts:762` die vollständig ausgeschriebene leere Struktur durch `{}` ersetzt, kann die ursprüngliche fremde Zielsession aus der geplanten Eigentumsprüfung herausfallen.

Die Vorprüfung überspringt bei `plannedSessionID === null` die betreffende Prüfung. Die Recovery kann anschließend den Handoff zurücknehmen und eine neue Session anlegen.

Damit entsteht ein anderes Ergebnis allein aufgrund des fehlenden Felds `previousSessions`.

**Fix:** Die Bedeutung des eigentlichen Session-Ziels von der Vollständigkeit des historischen Verlaufs trennen. Ein fehlender Verlauf sollte für sich allein keinen Ziel-Snapshot auswählen. Unvollständige Zielangaben entweder eindeutig auf die bestätigte ursprüngliche Session zurückführen oder als Reparaturfall behandeln.

**Regression:** Die W118-Negativ- und Positivkontrollen jeweils mit `{}`, fehlendem `previousSessions`, ausschließlich vorhandenem Verzeichnis und vollständig ausgeschriebener leerer Struktur durchführen.

---

## 🟠 W127 – Die neue Automationsvalidierung weicht an mehreren Stellen vom installierten Host-Vertrag ab

**Bezug:** W120
**Dateien:** `src/index.ts:5532–5585, 5595–5607, 5773–5804`, `node_modules/@opencode/schema/dist/automation.js:38–55, 79–86, 124–139`

Die Prüfung von Prompt-, Cron-, Intervall- und Zeitzonenwerten ist deutlich verbessert.

Beim Abgleich mit dem installierten OpenCode-Vertrag ergeben sich jedoch zwei relevante Abweichungen.

### A. Gültige Code-Argumente können die gesamte Routinenprüfung blockieren

Der installierte Vertrag definiert für Code-Aktionen:

```ts
args: Schema.Json.pipe(optional)
```

Damit sind grundsätzlich auch JSON-Arrays, Strings, Zahlen oder boolesche Werte zulässig.

Die neue Prüfung verlangt dagegen ein nicht leeres Objekt im Sinne eines vorhandenen Nicht-Array-Objekts:

```ts
if (
  action.args !== undefined &&
  (!action.args ||
    typeof action.args !== "object" ||
    Array.isArray(action.args))
) {
  return null;
}
```

Eine gültige unabhängige Code-Automation mit beispielsweise `args: [1, 2]` kann daher die gesamte Automationsliste ungültig machen.

Sind globale und ergänzende Verzeichnisabfrage davon betroffen, erscheinen reguläre Bot-Routinen als `unknown` und notwendige Änderungen werden blockiert.

### B. Gleichzeitig vorhandene Zielfelder mit leerem zweiten Feld

Der Host-Vertrag verlangt für die beiden Prompt-Zielvarianten ausdrücklich die Abwesenheit des jeweils anderen Felds.

Die aktuelle Prüfung akzeptiert beispielsweise:

```json
{
  "session": "ses_example",
  "subagent": ""
}
```

als formal eindeutiges Ziel, da der leere Subagent als nicht vorhanden gezählt wird.

`automationTargetSession()` verwirft dasselbe Objekt anschließend wegen des vorhandenen `subagent`-Schlüssels.

Ein solcher Eintrag kann im Konfliktscan dadurch als Aktion ohne relevantes Sessionziel übersprungen werden.

**Fix:** Die jeweilige Host-Variante einschließlich ausdrücklich abwesender Felder prüfen. Für `code.args` den tatsächlichen JSON-Vertrag berücksichtigen. Bei gespeicherten Host-Ressourcen die unterstützten ID-Formate und optionalen Modellangaben konsistent validieren.

**Regression:**

- Gültige unabhängige Code-Aktionen mit Array-, Zahl-, String- und Boolean-Argumenten.
- Session mit leerem `subagent`.
- Subagent mit leerem `session`.
- Ungültige Modellformate.
- Kontrolle, dass eine fremde oder widersprüchliche Prompt-Aktion im Recovery-Konfliktscan nicht übersprungen wird.

---

## 🟠 W128 – Bereits persistierte Wiederherstellung ohne `agentSnapshot` kann beim nächsten Neustart dauerhaft blockieren

**Bezug:** K91
**Datei:** `src/index.ts:2891–2922, 2942–2948, 2953–2990, 3431–3455`

Der neue K91-Vergleich prüft bei fehlendem `agentSnapshot` den aktuellen Datensatz vollständig gegen `oldAutomationSnapshot`.

Die zugelassenen Automations-IDs umfassen bereits eine bestätigte Ersatzautomation. Für die Session-Bindung wird jedoch ausschließlich der alte Snapshot akzeptiert.

```ts
const oldSnap = intent.oldAutomationSnapshot.snapshot;

if (
  (oldSnap.sessionID ?? null) !== (record.sessionID ?? null) ||
  (oldSnap.sessionDirectory ?? null) !==
    (record.sessionDirectory ?? null)
) {
  return false;
}
```

### Fehlerablauf

1. Das Legacy-Löschjournal besitzt keinen `agentSnapshot`.
2. Der bestätigte alte Snapshot beschreibt Session S1.
3. S1 und die frühere Automation sind tatsächlich verschwunden.
4. Die Recovery erzeugt S2 und die Ersatzautomation X2.
5. Die Ersatzdaten werden im Löschjournal festgehalten.
6. `agents.json` wird erfolgreich mit S2 und X2 geschrieben.
7. Der Prozess bricht vor der abschließenden Journalbereinigung ab.
8. Beim nächsten Neustart akzeptiert die ID-Prüfung X2.
9. Der anschließende Session-Vergleich verwirft S2, weil der ursprüngliche Snapshot S1 enthält.

Damit bleibt ein bereits erfolgreich wiederhergestellter Zustand dauerhaft als Reparaturfall gesperrt.

Eine ähnliche Situation ist bei nachträglich ergänzten bestätigten Automationsnamen älterer Routinen möglich.

**Fix:** Zwei vollständig konsistente Zustände unterscheiden:

- den bestätigten ursprünglichen Datensatz;
- den vollständig bestätigten, journalisierten Ersatzdatensatz.

Die Zuordnung muss jeweils Routine, Automations-ID, Session, Verzeichnis, Verlauf und tatsächliche Host-Ressource gemeinsam prüfen.

**Regression:** K91-Positivkontrolle mit fehlender ursprünglicher Session ergänzen und einen Abbruch nach erfolgreicher Agentenpersistierung, aber vor Journalabschluss simulieren. Bei weiteren Neustarts darf weder eine Doppelanlage noch eine dauerhafte Sperre entstehen.

---

# 7. Hinweise zu Tests und Dokumentation

## 🟡 H62 – Kombinierte Fehlerfälle erfüllen die geforderte Neustartabdeckung noch nicht vollständig

**Datei:** `tests/review17.test.ts:260–281, 382–428, 593–661, 1271–1315`

Die Checkliste des Sechzehntreviews fordert für kritische kombinierte Fehler mindestens zwei weitere Neustarts.

Die neuen Tests erreichen dies nur teilweise.

| Testfall | Tatsächliche Abdeckung |
|---|---|
| K89 – Geplante Session-Löschung | Drei rekonstruierte Ladezustände |
| K90 – Kombinierter Eigentums- und Bereinigungsfehler | Ein Neustart |
| K90 – Kombinierter Fehler beim Routine-Save | Kein Neustart |
| K93 – Widersprüchliche Eigentümer | Kein Neustart |
| K93 – Konkurrierende Agentenreferenz | Kein Neustart |
| K93 – Synthetischer Schritt | Ein Neustart |

Der K89-Test kontrolliert die vollständige Agentendatei und das tatsächliche Automationsziel beim ersten erneuten Laden. Für die beiden weiteren Neustarts werden anschließend vor allem Journal, Reparaturanzeige und Existenz der Automation geprüft.

Zusätzlich enthält `tests/review17.test.ts:265–267` eine wirkungslose Assertion:

```ts
if (content === journalText) expect(content).toBe(journalText);
```

Der anschließende direkte Dateivergleich ist aussagekräftig und verhindert hier eine vollständige Testlücke.

**Fix:** Einen gemeinsamen Prüfhelfer verwenden, der nach jedem Neustart dieselben relevanten Dateien, Host-Ressourcen, Eigentumsinformationen, Automationsziele und RPC-Sperren kontrolliert. Die wirkungslose Assertion entfernen.

---

## 🟡 H63 – Einige neue Regressionen benötigen zusätzliche isolierte Kontrollen

**Dateien:** `tests/review16.test.ts:389–405, 414–426`, `tests/review17.test.ts:467–473, 920–990, 1036–1145, 1150–1251`

### K84 – Unterschiedliche reservierte IDs

Die abweichende Routine unterscheidet sich jetzt fachlich ausschließlich im Prompt.

Die positive Kontrolle reserviert jedoch die alte Automations-ID ausdrücklich, die negative Variante beim ersten Neuaufbau noch nicht.

Beide Varianten sollten möglichst dieselben Ausgangsbedingungen verwenden.

### K91 – Weitere Vergleichsfelder

Der Test deckt die fünf Varianten Prompt, Trigger, Zeitzone, Name und Automationsname ab.

Separate Varianten für folgende Felder fehlen weiterhin:

- `enabled`;
- Session-ID;
- Session-Verzeichnis;
- abweichende Session-Historie;
- dauerhaft übernommene Ersatz-ID mit zugehöriger Ersatzsession.

### W120 – Prompt-Test

Die ursprüngliche Routine wird mit dem Standardprompt `"Routine ausführen"` erzeugt.

Die fehlerhafte Array-Variante verwendet `["Rout"]`.

Ein Vergleich mit der früheren `String()`-Koerzierung hätte hier bereits einen unterschiedlichen Prompt ergeben. Die Anzeigeprüfung auf `unknown` ist weiterhin sinnvoll; für die isolierte Absicherung des früheren Konfigurationsfehlers wäre zusätzlich `["Routine ausführen"]` erforderlich.

### W122 – Create-Antworten

Die fehlerhaften Session-Antworten werden aktuell bei erfolgreicher Marker-Nachsuche geprüft.

Nicht abgedeckt sind insbesondere:

- gültig aussehende fremde String-IDs;
- fehlgeschlagene Marker-Nachsuche;
- mehrere Marker-Kandidaten;
- bereits vorhandene passende Automationen;
- erfolgreicher Create mit widersprüchlicher tatsächlicher Ressourcenzuordnung.

### H60 – Neustarthelfer

Der neue gemeinsame Helfer übernimmt live vorhandene, erzeugte und entfernte IDs sowie Instruktionen. Das ist eine deutliche Verbesserung.

Einzelne direkte Rekonstruktionen umgehen ihn weiterhin, beispielsweise `tests/review17.test.ts:1084–1094`.

**Fix:** Die genannten Fälle als eigenständige Negativ- und Positivkontrollen ergänzen und gemeinsame Neustarthelfer möglichst durchgängig verwenden.

---

## 🟡 H64 – Einzelne Dokumentationsaussagen gehen über die tatsächliche Absicherung hinaus

**Dateien:** `README.md:126–134`, `PLAN.md:209–211`, `STATUS.md:146–152`

Die Dokumentation enthält jetzt die korrekte Testanzahl und den richtigen historischen Review-Status.

Folgende Aussagen sollten im nächsten Stand präzisiert werden:

1. **Bytegenauer Erhalt der Teamdaten:** `persistTeams()` erzeugt die gesamte Datei über `JSON.stringify(..., null, 2)` neu. Der K92-Test vergleicht den geparsten Teamdatensatz und die Abwesenheit einzelner Felder. Ein bytegenauer Erhalt beliebig formatierter ursprünglicher Teamdaten ist damit nicht nachgewiesen.

2. **Erhalt der Eigentümerkonflikte:** Die Sichtbarkeit beim ersten Laden ist bestätigt. Die dauerhafte Erhaltung bei unabhängigen Eigentümerschreibvorgängen fehlt gemäß W123.

3. **Unvollständige Ersatz-Snapshots:** Die Aussage, dass leere und unvollständige Snapshots konsistent auf den alten Snapshot zurückfallen, trifft auf `{}` derzeit nicht zu.

4. **Sichere Wiederauffindung:** Die aktuelle Create-Validierung deckt die getesteten strukturell ungültigen IDs ab. Die tatsächliche Ressourcenidentität ist gemäß K95 und K96 noch nicht vollständig bestätigt.

5. **Session-Reparaturfälle:** `session-repairs.json` wird eingelesen und angezeigt. Ein automatischer Abgleich oder eine zum Legacy-Lead-Verfahren vergleichbare dokumentierte Bereinigung für erledigte Session-Reparaturen ist in den geprüften Pfaden nicht vorhanden.

**Fix:** Nach den funktionalen Korrekturen die Aussagen auf die tatsächlich geprüften Garantien begrenzen und einen sicheren operativen Reparaturweg für Session-Fälle dokumentieren.

---

# 8. Besonders positiv bestätigte Korrekturen

## 8.1 K89 – Tatsächlich fehlende geplante Session-Löschungen

**Dateien:** `src/index.ts:2200–2226, 3390–3402, 3431–3455`, `tests/review17.test.ts:209–282`

Die neue Prüfung berücksichtigt jetzt:

- vorhandene `deletedSessions`;
- bestätigte Session-Schritte;
- geplante Session-Schritte, deren Session beim Host tatsächlich fehlt;
- unbekannte Hostzustände mit konservativer Sperre.

Die zusätzliche Kontrolle unmittelbar vor der Session-Referenzbereinigung ist vorhanden.

Der Test erzeugt einen tatsächlichen Host-Löschvorgang und verhindert die nachfolgenden Journalbestätigungen.

Der persistierte Zustand wird ausdrücklich geprüft:

```text
sessionSteps = [{ sessionID: S, ownerKind: agent, state: planned }]
deletedSessions = []
automationDeletes = []
```

Auch die folgenden RPCs sind kontrolliert:

- `newChat`
- `ensureSession`
- `run`
- `remove`

**Bewertung:** Der konkrete K89-Absturzfall ist behoben.

---

## 8.2 K90 – Fehler beim Schreiben des Eigentumsregisters

**Dateien:** `src/index.ts:571–581, 633–650, 6528–6594`, `tests/review17.test.ts:284–428, 1271–1370`

Die neuen Tests erzeugen tatsächliche Fehler beim atomaren Schreiben von `session-owners.json`.

Bestätigt sind:

- `newChat` ohne Routine;
- `ensureSession` bei fehlendem ursprünglichem Chat;
- routinenbezogenes Speichern;
- `newChat` mit aktiver Routine;
- kombinierter Eigentums- und Host-Bereinigungsfehler;
- kombinierter Fehler bei routinenbezogenem Speichern;
- Wiederherstellung einer alten Routine bei fehlgeschlagenem Eigentumsschreiben.

Der neue Agenten-Session-Datensatz wird erst nach erfolgreichem Eigentumsschreiben übernommen.

Bei fehlgeschlagener Kompensation wird die tatsächliche Session-ID in `session-repairs.json` gespeichert und über die Reparaturanzeige ausgegeben.

**Bewertung:** Die ursprünglich beanstandeten Schreibfehler sind im getesteten Umfang korrigiert. Die Fälle K95, W124 und W125 betreffen angrenzende Fehlerpfade.

---

## 8.3 K91 – Vollständiger Routinenvergleich ohne Agenten-Snapshot

**Dateien:** `src/index.ts:2953–2990`, `tests/review17.test.ts:430–517`

Der neue Vergleich berücksichtigt:

- Aktivierungszustand;
- Prompt;
- Routinenname;
- bestätigten Automationsnamen;
- Trigger;
- Zeitzone;
- Automations-ID;
- Session-ID;
- Session-Verzeichnis;
- bestätigten bisherigen Verlauf.

Der Test verwendet einen tatsächlich vorhandenen Agenten und isolierte abweichende Konfigurationsfelder.

Die positive Kontrolle erzeugt eine Ersatzautomation mit einer anderen ID und erhält den ursprünglichen Prompt.

**Bewertung:** Die im Sechzehntreview beschriebene Aktivierung einer abweichenden Routine ist in diesem Pfad behoben.

---

## 8.4 K92 – Unabhängiges Speichern während eines offenen Lead-Falls

**Dateien:** `src/index.ts:4206–4229, 7601–7610`, `tests/review17.test.ts:519–590`

Der zweite Aufruf von `loadTeams()` berücksichtigt offene Lead-Journale.

Die beiden ausdrücklich geprüften Varianten sind:

- `leadID: null`;
- vollständig fehlendes `leadID`-Feld.

Das unabhängige Team wird erfolgreich gespeichert. Der betroffene Teamdatensatz erhält den fehlenden beziehungsweise leeren Lead, die ursprüngliche Mitgliedschaft und den individuellen Host-Titel.

**Bewertung:** Der ursprüngliche K92-Fehlerablauf ist abgesichert. K94 betrifft die zusätzlich eingeführte Wirkung auf reguläre eigene Transaktionen.

---

## 8.5 K93 – Eigentümerkonflikte und synthetische Schritte

**Dateien:** `src/index.ts:583–611, 633–657, 1628–1639, 1891–1893, 8647–8657`, `tests/review17.test.ts:593–715`

Positiv bestätigt:

- Version 1 des Eigentumsregisters wird verlangt.
- Doppelte Session-IDs werden erkannt.
- Beide Reihenfolgen widersprüchlicher Einträge werden getestet.
- Abweichende bestehende Eigentümer werden bei der Registrierung abgelehnt.
- Konkurrierende gespeicherte Session-Referenzen entwerten den dauerhaften Nachweis.
- `inferred: true` wird beim Parsen als Bindungskonflikt erkannt.
- Das widersprüchliche Journal und die zugehörige Automation bleiben im getesteten synthetischen Fall erhalten.

**Bewertung:** Die Kernkorrekturen sind vorhanden. K97 und W123 betreffen die weitere Verwendung und dauerhafte Erhaltung der Konfliktinformationen.

---

## 8.6 W118 – Gemeinsame Auswahl des Ersatz-Snapshots

**Dateien:** `src/index.ts:2302, 2698–2699, 5652–5688`, `tests/review17.test.ts:719–850`

Vorprüfung und Ausführung verwenden jetzt `selectDeletionReplacementSnapshot()`.

Der Test prüft bei einer fremden ursprünglichen Session mit vollständig ausgeschriebenem leerem Ersatz-Snapshot:

- tatsächlichen Host-Lead;
- individuellen Titel;
- Berechtigungen;
- Instruktionen;
- ausbleibende Session-Updates;
- unverändertes Journal.

Eine positive Kontrolle mit tatsächlich eigener Zielsession bestätigt den ausführbaren Recovery-Pfad.

**Bewertung:** Der ursprünglich gemeldete Unterschied zwischen Vorprüfung und Ausführung ist korrigiert. W126 betrifft die Definition eines unvollständigen Snapshots.

---

## 8.7 W119 – Kompatibilität älterer Lead-Journale

**Dateien:** `src/index.ts:835–865`, `tests/review17.test.ts:852–918`, `README.md:132`

Die Recovery verlangt weiterhin:

- vorhandenes Team;
- passende Team-Session;
- bestätigte Team-Zuordnung;
- beide Lead-Agentendatensätze;
- gespeicherten Lead innerhalb der aktuellen Mitgliedschaft.

Ein Legacy-Journal ohne Mitgliedschafts-Snapshots wird geschlossen, wenn gespeicherter Lead und tatsächlicher Host-Agent eindeutig übereinstimmen.

Beide konsistenten Richtungen werden getestet. Die mehrdeutige Variante bleibt über einen Neustart offen.

Der manuelle Reparaturweg ist dokumentiert.

**Bewertung:** W119 bestätigt behoben.

---

## 8.8 W120 – Typgerechte Konfigurationsvergleiche

**Dateien:** `src/index.ts:5497–5589, 5595–5608, 5707–5741`, `tests/review17.test.ts:920–993`

Bestätigt sind unter anderem die Ablehnung von:

- Cron-Arrays;
- Zeitzonen-Arrays;
- Prompt-Arrays;
- fehlenden Prompt-Zielen;
- gleichzeitig gesetztem nichtleerem Session- und Subagent-Ziel;
- unerlaubtem Modell bei Sessionziel;
- leerem Event-Server;
- leerem Shell-Befehl.

Die positive Kontrolle lässt unabhängige Code- und Shell-Automationen im getesteten Umfang bestehen.

**Bewertung:** Die ursprünglich beanstandete String-Koerzierung ist bei den entscheidenden Konfigurationsvergleichen beseitigt. W127 betrifft die verbleibende Vertragskompatibilität.

---

## 8.9 W121 – Titelabgleich bei offenen Reparaturfällen

**Dateien:** `src/index.ts:7624–7695`, `tests/review17.test.ts:995–1034`

Der automatische Titelabgleich berücksichtigt jetzt konkrete offene Reparaturfälle.

Der Test verwendet einen individuellen Teamtitel und kontrolliert ausdrücklich die Anzahl der tatsächlich ausgeführten `session.update`-Aufrufe.

Die positive Kontrolle zeigt, dass eine reguläre Agenten-Session ohne Reparaturfall weiterhin ihren erwarteten Titel erhält.

**Bewertung:** W121 im gemeldeten Kernfall bestätigt behoben.

---

## 8.10 W122 – Strukturell ungültige Create-Antworten

**Dateien:** `src/index.ts:981–1025, 6002–6017, 6274–6336, 6511–6527`, `tests/review17.test.ts:1036–1145`

Die neuen Regressionen kontrollieren:

- numerische Automations-ID;
- objektförmige Automations-ID;
- widersprüchliche `id`- und `automationID`-Felder;
- fehlerhafte Create-Antwort bei zusätzlich ausgefallener Automationsliste;
- numerische Session-ID eines Agenten;
- objektförmige Session-ID eines Teams.

Die tatsächlich angelegten Sessions werden bei erfolgreicher Marker-Nachsuche wiedergefunden. Ungültige numerische IDs werden in den geprüften Fällen nicht als reguläre Ressourcen-IDs gespeichert.

**Bewertung:** Die ursprüngliche strukturelle Validierung ist verbessert. K95, K96 und W125 verhindern die vollständige Freigabe dieses Bereichs.

---

## 8.11 H58–H60 – Testqualität

**Dateien:** `tests/review16.test.ts:350–433, 552–600, 1044–1107`, `tests/review17.test.ts:71–105, 1150–1269`, `tests/harness.ts:111–133`

Positiv bestätigt:

- korrekt dokumentierte elf Review-16-Tests;
- tatsächlich 13 Review-17-Tests;
- K84 mit ausschließlich abweichendem Prompt in der Routine;
- K86 mit tatsächlich kontrollierter persistierter leerer Automationsvormerkung;
- K78-Varianten mit vorhandenem Agenten;
- W117 mit bestätigtem Handoff und unterscheidbaren Host-Werten;
- tatsächliche Abwesenheit optionaler Session-Felder über zwei Neustarts;
- Übernahme von Instruktionen und reservierten Ressourcen-IDs im gemeinsamen Neustarthelfer.

Die verbleibenden Testlücken sind unter H62 und H63 aufgeführt.

---

# 9. Dokumentation und Veröffentlichungsstatus

## 9.1 README, PLAN und STATUS

| Bereich | Ergebnis |
|---|---|
| Sechzehntreview-Bericht vorhanden | ✅ |
| Fünfzehntreview als durchgeführt dokumentiert | ✅ |
| Sechzehntreview als durchgeführt dokumentiert | ✅ |
| Siebzehntreview als ausstehend geführt | ✅ Zum geprüften Zeitpunkt korrekt |
| Review-16-Testanzahl korrigiert | ✅ |
| Review-17-Testanzahl korrekt | ✅ |
| Gesamtzahl 305 Tests in 20 Dateien | ✅ |
| Eigentümerdatei dokumentiert | ✅ |
| Session-Reparaturdatei dokumentiert | ✅ |
| Legacy-Lead-Reparaturweg dokumentiert | ✅ |
| Technische Aussagen vollständig bestätigt | 🟠 Siehe H64 |
| Desktop- und Host-Prüfungen als offen ausgewiesen | ✅ |

Die Fortschrittsführung unter `PLAN.md:208–211` und `STATUS.md:144–152` trennt das durchgeführte Sechzehntreview von den anschließend implementierten Korrekturen.

Die bisherige Kennzeichnung der Korrekturen als noch ausstehende Bestätigung ist sachgerecht.

## 9.2 Desktop-Prüfung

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

Wegen K94 sollte der manuelle Desktop-Test ausdrücklich einen Lead-Wechsel eines bereits vor dem Reload bestehenden Teams mit anschließendem weiteren Reload enthalten.

## 9.3 W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: weiterhin offen.**

Die tatsächliche Schutzwirkung der Read/Grep-Regeln hängt von der Ressourcen- und Pattern-Auswertung des installierten OpenCode-Hosts ab.

Der vorhandene Plugin-Hook und die automatisierten Berechtigungstests reichen für eine unabhängige Bestätigung dieser Host-Auswertung weiterhin nicht aus.

`README.md:79, 134` und `STATUS.md:152` dokumentieren die Einschränkung.

## 9.4 Bootstrap- und Push-Gate

Die Ausnahme für den erstmaligen Commit auf `main` gemäß `AGENTS.md:50–52` bleibt grundsätzlich anwendbar.

Ihre Voraussetzung eines erfolgreich abgeschlossenen unabhängigen Reviews ist noch nicht erfüllt.

- Kein Bootstrap-Commit freigegeben.
- Kein Push freigegeben.
- GitHub-CI `quality` mangels erstem Push noch ausstehend.
- Branch-Schutz nach dem Bootstrap weiterhin ausstehend.
- Der vor einem Push vorgeschriebene Git-Historienscan ist anschließend durch den zuständigen Hauptagenten durchzuführen.

---

# 10. Checkliste für das Achtzehntreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K94:** Eigene bestätigte Lead-Transaktionen korrekt persistieren und die Rohdarstellung ausschließlich für weiterhin ungelöste andere Reparaturfälle erhalten.
- [ ] **K94:** `storedTeamRaw` nach erfolgreicher Persistierung aktualisieren.
- [ ] **K95:** Session-Erstellungsmarker und tatsächliche Eigentumszuordnung vor Übernahme, Verwendung oder kompensierender Löschung verifizieren.
- [ ] **K95:** Fremde gültige String-IDs für Agenten- und Team-Sessions einschließlich Eigentümerkonflikt testen.
- [ ] **K96:** Bereits vorhandene Automationen von tatsächlich neu angelegten Ressourcen unterscheiden.
- [ ] **K96:** Direkte und wiedergefundene Automations-IDs vor automatischer Rollback-Löschung absichern.
- [ ] **K97:** Widersprüchliche Eigentumsinformationen vor sämtlichen alternativen Nachweispfaden berücksichtigen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W123 – Eigentümerkonflikte bei unabhängigen Schreibvorgängen dauerhaft erhalten.
- [ ] W124 – Neu angelegte Sessions bei Fehlern der Agenten- oder Teampersistierung kompensieren.
- [ ] W125 – Erstellungsmarker vor Host-Anlage dauerhaft vormerken und bei unklarem Ausgang erhalten.
- [ ] W126 – Tatsächlich leere und unvollständige Ersatz-Snapshots eindeutig behandeln.
- [ ] W127 – Automationsvalidierung mit dem installierten Host-Vertrag abstimmen.
- [ ] W128 – Bereits persistierte Ersatzsession bei Legacy-Recovery sicher wiedererkennen.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] H62–H64 berücksichtigen.
- [ ] Alle bisherigen 305 Tests erhalten.
- [ ] Regulären erfolgreichen Lead-Wechsel eines bereits geladenen Teams über mindestens zwei Neustarts prüfen.
- [ ] Gleichzeitig geänderte Mitgliedschaften, Name, Beschreibung, Ziel und Verzeichnis kontrollieren.
- [ ] Vorher gespeicherte Teamänderungen und unabhängige offene Lead-Journale kombinieren.
- [ ] Gültig aussehende fremde Create-IDs für Agenten, Teams und Automationen testen.
- [ ] Vorher vorhandene passende Automation bei fehlgeschlagener Anlage und anschließendem Rollback erhalten.
- [ ] Expliziten bestätigten Session-Schritt mit widersprüchlichem Eigentumsregister und konkurrierenden Ressourcenreferenzen kombinieren.
- [ ] Eigentümerkonflikte nach unabhängiger Session-Erstellung und Neustarts prüfen.
- [ ] Kombinierte Eigentums-, Datensatzpersistierungs- und Host-Bereinigungsfehler über mindestens zwei weitere Neustarts prüfen.
- [ ] Tatsächlich leeren Ersatz-Snapshot `{}` in der W118-Regression verwenden.
- [ ] K91-Wiederaufnahme nach erfolgreicher Ersatzpersistierung und abgebrochenem Journalabschluss prüfen.
- [ ] Gültige JSON-Argumentvarianten unabhängiger Code-Automationen testen.
- [ ] Ressourcen-IDs und Instruktionen bereits beim ersten rekonstruierten Neustart vollständig übernehmen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` erfolgreich wiederholen.
- [ ] `npm run check:whitespace` erfolgreich wiederholen.
- [ ] `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Diesen Bericht als `docs/reviews/2026-12-23-siebzehntreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Bootstrap-Stand geprüft | ✅ |
| Keine zusätzlichen Arbeitsbaumänderungen | ✅ |
| Quality-Chain erfolgreich | ✅ |
| 305 Tests erfolgreich | ✅ |
| Bisherige 292 Tests zahlenmäßig erhalten | ✅ |
| 13 zusätzliche Review-17-Tests | ✅ |
| Projekt-Whitespace-Check erfolgreich | ✅ |
| Allgemeiner Git-Whitespace-Check | ✅ Laut Auftraggeber |
| Beide lokalen Gitleaks-Scans | ✅ Laut Auftraggeber |
| Produktionsabhängigkeiten-Audit | ✅ Laut Auftraggeber |
| Sechzehntreview dokumentiert | ✅ |
| Sämtliche kritischen Findings geschlossen | ❌ |
| Vollständiger Desktop-Klicktest | ⏳ |
| Tatsächliche Read/Grep-Hostprüfung | ⏳ |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

**Endergebnis: 🔴 Nachreview erforderlich.**

Die höchste Priorität hat K94, weil dieser Fehler bei einem regulären erfolgreichen Bedienvorgang ohne simulierte Host- oder Dateisystemstörung auftreten kann.

K95 und K96 betreffen die mögliche Übernahme oder Löschung fremder Ressourcen. K97 betrifft die Verlässlichkeit der Eigentumsprüfung bei destruktiven Wiederherstellungsschritten.

Die 305 erfolgreichen Tests bestätigen den aktuellen automatisierten Testumfang. Die offenen kritischen Fehlerpfade benötigen eigene Regressionstests und eine erneute unabhängige Prüfung.

Ich habe keine Dateien geändert, keinen Commit erstellt, keinen Push durchgeführt und Gitleaks nicht selbst ausgeführt.
