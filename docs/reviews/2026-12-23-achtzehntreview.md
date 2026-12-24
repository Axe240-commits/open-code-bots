# Achtzehntreview – OpenCode Bots

**Datum:** 23.12.2026
**Repository:** `~/Projekte/open-code-bots`
**Vergleichsbasis:** `docs/reviews/2026-12-23-siebzehntreview.md`
**Ergebnis:** 🔴 **Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit**

## 1. Zusammenfassung

Die Korrekturen des Siebzehntreviews verbessern die Transaktionssicherheit erheblich. Insbesondere der reguläre Lead-Wechsel, die dauerhafte Erhaltung widersprüchlicher Eigentümereinträge und die Behandlung leerer Ersatz-Snapshots sind im geprüften Umfang erfolgreich korrigiert.

Die automatisierte Quality-Chain ist vollständig grün. Alle **315 Tests in 21 Testdateien** bestehen.

Bei der Prüfung der erweiterten Fehler- und Wiederherstellungspfade verbleiben jedoch kritische Probleme. Die größten Risiken betreffen die Übernahme unbestätigter Automations-IDs, die Wiederherstellung nach einem Abbruch vor der dauerhaften Baseline-Speicherung und die Eigentumsprüfung vorhandener Host-Sessions.

| Schweregrad | Anzahl |
|---|---:|
| 🔴 Kritisch | 4 |
| 🟠 Warnung | 6 |
| 🟡 Hinweis | 3 |
| Bereits bekannte offene Host-Prüfung | W107 |
| **Bootstrap-Freigabe** | **Nein** |

Die nachfolgend beschriebenen neuen Fehlerabläufe ergeben sich aus der statischen Prüfung der tatsächlichen Kontrollflüsse. Ich habe dafür keine zusätzlichen Testdateien angelegt oder bestehende Tests verändert.

---

# 2. Geprüfter Stand

## 2.1 Git-Arbeitsstand

| Eigenschaft | Unabhängig geprüft |
|---|---|
| Branch | `main` |
| Vorhandene Commits | 0 |
| Gestagte Dateien | 90 |
| Hinzugefügte Zeilen | 57.101 |
| Ungestagte Änderungen | Keine |
| Unversionierte Dateien | Keine |
| Siebzehntreview-Bericht | Vorhanden und gestagt |
| Eigene Dateiänderungen | Keine |
| Commit oder Push | Keiner |

`git log -5 --oneline` meldet erwartungsgemäß einen Branch ohne Commits.

Gegenüber dem Siebzehntreview umfasst der Stand zwei zusätzliche Dateien und 3.224 zusätzliche Zeilen.

Die einmalige Bootstrap-Ausnahme gemäß `AGENTS.md:50–52` ist weiterhin grundsätzlich anwendbar, sobald das Review bestanden wurde.

## 2.2 Identifikation des geprüften Index

Da noch kein Commit existiert, dokumentiere ich die Git-Blob-IDs der zentralen geprüften Dateien.

| Datei | Geprüfter Blob |
|---|---|
| `src/index.ts` | `f43ce9699a7d` |
| `src/types.ts` | `9fd773eaa2f9` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `tests/review18.test.ts` | `1d02cb3eedfa` |
| `tests/review17.test.ts` | `474fdf3d5a68` |
| `tests/review16.test.ts` | `88fadf73407c` |
| `tests/review15.test.ts` | `7cfa67b8b2bf` |
| `tests/review14.test.ts` | `4448a5fe3b23` |
| `tests/review13.test.ts` | `65a4defdd81e` |
| `tests/server.test.ts` | `a355a433b3db` |
| `tests/harness.ts` | `632ba901e2b0` |
| `README.md` | `8027e6c637fa` |
| `PLAN.md` | `382a059e3fa6` |
| `STATUS.md` | `532d90694f73` |
| Siebzehntreview-Bericht | `e29f95360571` |

Die Review-13-, Review-14-, Review-15-Tests und der Harness stimmen mit den im Siebzehntreview dokumentierten Blobs überein.

Der fachliche Schwerpunkt der Prüfung lag auf den geänderten Serverpfaden, der Session- und Automationsverwaltung, der Wiederherstellung, den RPC-Aufrufern und den neuen beziehungsweise angepassten Regressionstests.

---

# 3. Unabhängige technische Verifikation

## 3.1 Quality-Chain

`npm run check` wurde unabhängig erfolgreich ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| `oxlint src tests gui` | ✅ Erfolgreich, keine Warnungen ausgegeben |
| `tsc --noEmit` | ✅ Erfolgreich |
| `tsc -p gui/tsconfig.json --noEmit` | ✅ Erfolgreich |
| Vitest | ✅ 315/315 |
| Testdateien | ✅ 21/21 |
| **Gesamtergebnis** | **✅ Erfolgreich** |

Vitest-Version: `5.1.2`

Der Testlauf innerhalb der Quality-Chain benötigte 3,94 Sekunden.

Ein zusätzlicher unabhängiger Lauf mit `npx vitest run --reporter=default` bestätigte das Ergebnis:

```text
Test Files  21 passed (21)
     Tests  315 passed (315)
  Duration  4.65s
```

## 3.2 Erhalt der bisherigen Tests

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
| Review 17 | 13 |
| **Review 18** | **10** |
| GUI | 20 |
| Permissions | 17 |
| Helpers | 6 |
| Templates | 4 |
| Avatars | 3 |
| Notifications | 4 |
| State | 3 |
| Isolation | 3 |
| **Gesamt** | **315** |

**Bewertung:** Die bisherigen 305 Tests sind zahlenmäßig erhalten. Die zehn neuen Review-18-Tests wurden tatsächlich ausgeführt.

Die Suche nach deaktivierten, exklusiven oder übersprungenen Testdeklarationen ergab keine entsprechenden Treffer. Die gefundenen `skip`-Verwendungen im Harness betreffen die Fehler-Injektion.

Für die gegenüber dem Siebzehntreview geänderten älteren Testdateien ist der vollständige historische Erhalt jeder einzelnen Assertion ohne direkten historischen Blob-Vergleich weiterhin nur eingeschränkt nachweisbar.

## 3.3 Whitespace, Gitleaks und Audit

| Prüfung | Ergebnis | Herkunft |
|---|---|---|
| `npm run check:whitespace` | ✅ 90 Textdateien, 0 Binärdateien übersprungen | Unabhängig |
| `git diff --staged --check` | ✅ Laut Auftraggeber | Eigener Aufruf abgewiesen |
| `gitleaks dir . --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| `gitleaks git --pre-commit --staged --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| `npm audit --omit=dev --audit-level=high` | ✅ Laut Auftraggeber Exit 0 | Nicht unabhängig wiederholt |

Der erlaubte Projekt-Whitespace-Check meldete:

```text
Staged whitespace check passed for 90 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

Der allgemeine Git-Whitespace-Check wurde durch das Berechtigungsprofil abgewiesen.

Der ausschließlich lesende Zugriff auf `/tmp/open-code-bots-review-19.raw.txt` wurde ebenfalls abgewiesen (`external_directory`). Eine unabhängige Einsicht in dieses Protokoll war daher nicht möglich.

Entsprechend dem Auftrag habe ich **Gitleaks nicht selbst ausgeführt**.

---

# 4. Bewertung der Korrekturen aus dem Siebzehntreview

## 4.1 Kritische Befunde K94–K97

| ID | Bewertung | Ergebnis |
|---|---|---|
| K94 | ✅ Bestätigt | Eigener Lead-Wechsel wird gespeichert; unabhängige offene Journale und Rohdaten bleiben erhalten. |
| K95 | 🟠 Teilweise bestätigt | Fremde Create-IDs werden in den getesteten Fällen abgefangen. Die Bindung an die tatsächlich von `session.get()` gelieferte Ressourcen-ID fehlt weiterhin. |
| K96 | 🔴 Nicht vollständig geschlossen | Baseline und Post-Create-Prüfung funktionieren in mehreren regulären Fällen. Ausnahmen bei leeren Listen und in der Recovery ermöglichen weiterhin unbestätigte Übernahmen. |
| K97 | 🟠 Ursprünglicher Fehler bestätigt behoben | Bei fehlender Host-Session hat der Konflikt Vorrang vor expliziten Löschschritten. Bei vorhandener Host-Session fehlt dieser Vorrang weiterhin. |

## 4.2 Warnungen W123–W128

| ID | Bewertung | Ergebnis |
|---|---|---|
| W123 | ✅ Bestätigt | Konflikteinträge bleiben über unabhängige Schreibvorgänge und Neustarts erhalten. |
| W124 | 🟠 Teilweise bestätigt | Direkte `ensureSession`- und Team-Persistenzfehler werden kompensiert. Weitere Aufrufer verlieren weiterhin Reparaturinformationen. |
| W125 | 🟠 Teilweise bestätigt | Dauerhafte Marker und Wiederauffindung vorhanden. Verbleibende Lücken beim Abschluss und bei erfolglosen Anlagen. |
| W126 | ✅ Bestätigt | `{}` und die geprüften unvollständigen Varianten ohne Zielsession fallen konsistent zurück. |
| W127 | 🟠 Teilweise bestätigt | JSON-Argumentvarianten und exklusive Zielvarianten korrigiert; Modellformat und ID-Validierung unvollständig. |
| W128 | 🟠 Teilweise bestätigt | Der getestete bereits persistierte Ersatzstand wird erkannt. Legacy-Journale mit bestätigtem ursprünglichem Session-Löschschritt bleiben blockierbar. |

## 4.3 Hinweise H62–H64

| ID | Bewertung |
|---|---|
| H62 | 🟠 Neustartabdeckung deutlich erweitert; eine ausdrücklich geforderte Kombination fehlt weiterhin. |
| H63 | 🟠 Wesentliche isolierte Vergleichsfälle ergänzt; einzelne Kontrollen und Host-Zustände fehlen. |
| H64 | 🟠 Dokumentation verbessert; mehrere Aussagen gehen weiterhin über die tatsächlich abgesicherten Garantien hinaus. |

---

# 5. Kritische Findings

## 🔴 K98 – Unbestätigte Automations-ID wird bei zwei leeren Listen akzeptiert

**Bezug:** K96, W122
**Dateien:** `src/index.ts:6646–6670, 7572–7583, 7755–7759, 8958–8963, 8994–8999`
**Tests:** `tests/review15.test.ts:1204–1217`, `tests/review18.test.ts:521–540`

Die neue Automationsprüfung enthält eine explizite Ausnahme:

```ts
if (id && listedAfter.length === 0 && baselineIDs.size === 0) {
  // Host list is an empty but valid snapshot (legacy mock/test)
  return id;
}
```

Damit wird eine syntaktisch gültige Create-ID akzeptiert, obwohl die anschließende Host-Abfrage keine entsprechende Automation enthält.

### Konkreter Fehlerablauf

1. Ein Agent besitzt eine reguläre Session, aber keine Routine.
2. Die Baseline-Abfrage liefert `[]`.
3. `automation.create()` meldet beispielsweise `{ id: "aut_fake" }`, ohne eine entsprechende Automation angelegt zu haben.
4. Die anschließende Liste liefert ebenfalls `[]`.
5. `createRoutineAutomation()` gibt trotzdem `aut_fake` zurück.
6. Der Save-Pfad kann diese ID in den Agentendatensatz übernehmen.
7. Bei einem nachfolgenden Journal- oder Persistenzfehler kann die unbestätigte ID außerdem an `deleteAutomation()` übergeben werden.

Eine leere Liste bestätigt die Existenz und Zuordnung der zurückgegebenen Automation nicht.

Der neue K96-Test prüft die fehlerhafte String-ID ausschließlich bei einer bereits vorhandenen Automation. Dadurch wird genau diese Ausnahme nicht erreicht.

Der ältere W112-Test ersetzt die Host-Liste dauerhaft durch eine leere Liste, obwohl im Harness neue Automationen erzeugt werden. Der Produktionscode enthält dafür ausdrücklich eine Sonderbehandlung.

**Auswirkung:** Ungültige Routinenreferenzen und kompensierende Löschversuche mit unbestätigten Ressourcen-IDs.

**Fix:**

- Die Ausnahme in `6666–6670` entfernen.
- Auch bei leerer Ausgangsliste die vollständige Post-Create-Verifikation verlangen.
- Bei fehlender Bestätigung das Journal als Reparaturfall erhalten.
- Den W112-Test so modellieren, dass die leere Liste vor der Anlage weiterhin geprüft wird und eine tatsächlich angelegte Automation anschließend sichtbar werden kann. Die bisherige fachliche Positivkontrolle erhalten.
- Zusätzlich einen dauerhaft leeren Post-Create-Zustand als eigenständige Negativkontrolle aufnehmen.

---

## 🔴 K99 – Die Automations-Baseline ist vor dem Create nicht zuverlässig dauerhaft gespeichert

**Bezug:** K96
**Datei:** `src/index.ts:5220–5257, 5362–5398, 5438–5458, 5514–5527, 7092–7103, 7552–7573, 8941–8959`

Die Baseline wird inzwischen vor mehreren Automationsanlagen ermittelt. Die dauerhafte Speicherung ist jedoch keine zwingende Voraussetzung für die anschließende Host-Mutation.

### Variante A – Fehlgeschlagene Journalaktualisierung

Im regulären Save-Pfad:

```ts
try {
  await writeRoutineJournal(tx);
} catch {
  // The initial journal still protects the transaction;
  // continue unless creation below fails.
}
```

Anschließend wird die Automation trotzdem angelegt.

Der `newChat`-Pfad enthält dieselbe Problematik:

```ts
await writeRoutineJournal(tx).catch(() => undefined);
```

Das zuvor gespeicherte Journal kann deshalb noch keine `baselineAutomationIDs` enthalten.

### Variante B – Prozessabbruch vor der Baseline

Ein Absturz ist auch zwischen dem ursprünglichen Journal und der Baseline-Erfassung möglich.

Beispiel:

1. Ein bestehender Agent besitzt Session S und noch keine aktive Routine.
2. Eine unabhängige Automation X existiert bereits mit passendem Namen, Prompt, Trigger und Ziel S.
3. Der Agent soll eine entsprechende Routine erhalten.
4. Das ursprüngliche Routine-Journal wird gespeichert.
5. Der Prozess endet vor der dauerhaften Speicherung der Baseline.
6. Beim nächsten Start verwendet der Wiederherstellungspfad:

```ts
for (const baselineID of journal.baselineAutomationIDs ?? []) {
  excluded.add(baselineID);
}
```

Eine unbekannte Baseline wird damit wie eine nachweislich leere Baseline behandelt.

Der Signaturscan kann X als neue Automation identifizieren und in den Agentendatensatz übernehmen, obwohl der Create-Aufruf noch gar nicht stattgefunden hat.

### Variante C – Wiederherstellung der alten Routine

`recreateOldRoutineAutomation()` journalisiert zunächst die Session und ruft anschließend `createRoutineAutomation(temp, sessionID)` auf.

Die dabei neu ermittelte Baseline wird dem Journal-Callback nicht übergeben.

Zusätzlich schließt die Suche nach einer passenden alten Automation in `5362–5375` die vorhandenen `baselineAutomationIDs` nicht aus.

Damit kann eine schon vor dem Wiederherstellungsversuch existierende passende Automation als wiederhergestellte Routine behandelt werden.

**Auswirkung:** Übernahme vorher vorhandener Ressourcen während der Recovery und mögliche spätere Löschung dieser Ressourcen durch reguläre Routinenänderungen.

**Fix:**

- Eine erfolgreiche dauerhafte Speicherung der zur konkreten Anlage gehörenden Baseline vor jedem Create erzwingen.
- Bei fehlgeschlagener Journalaktualisierung keine weitere Automationsanlage durchführen.
- Unbekannte Baseline und bestätigte leere Baseline ausdrücklich unterscheiden.
- Den Zustand „Create noch nicht begonnen“ eindeutig journalisieren.
- Auch Wiederherstellungs- und Ersatzanlagen mit einer eigenen dauerhaften Baseline versehen.
- Sämtliche Signatursuchen auf dieselbe Ausschlussregel verpflichten.
- Bei Legacy-Journalen ohne ausreichenden Herkunftsnachweis eine automatische Übernahme unterlassen.

**Erforderliche Regressionen:** Abbruch vor Baseline, fehlgeschlagener Baseline-Write, Abbruch nach Create, Wiederherstellung der alten Routine und jeweils bereits vorhandene passende Automationen.

---

## 🔴 K100 – Vorhandene Host-Session umgeht widersprüchliche Eigentumsnachweise

**Bezug:** K95, K97, W123
**Datei:** `src/index.ts:831–845, 1414–1428, 2366–2374, 2640–2649, 2690–2707, 6771–6776, 6820–6826, 9600–9622`

Die neue dreistufige Eigentumsprüfung unterscheidet korrekt zwischen:

- bestätigtem Eigentum;
- unbekanntem Eigentum;
- widersprüchlichem Eigentum.

Sie wird jedoch bei mehreren vorhandenen Host-Sessions erst gar nicht erreicht.

Beispiel aus `deletionAutomationMatchesJournal()`:

```ts
if (checked.exists) {
  return isAgentOwnSession(intent.id, liveTarget, checked.info);
}
const proofStatus = sessionOwnershipProofStatus(liveTarget, intent.id);
```

Dasselbe Muster existiert in `verifyRoutineAutomationForMutation()`.

`isAgentOwnSession()` prüft Host-Agent, Team-/Delegationsmetadaten und konkurrierende aktuelle Ressourcenreferenzen. Die widersprüchlichen Einträge aus `session-owners.json` berücksichtigt die Funktion nicht.

### Konkreter Fehlerablauf

1. `agents.json` enthält Agent A mit Session S.
2. S existiert beim Host und meldet A als aktuellen Agenten.
3. `session-owners.json` enthält die widersprüchlichen Zuordnungen A und B für S.
4. Es gibt keine weitere aktuelle Datensatzreferenz auf S.
5. Die Reparaturanzeige meldet den Eigentumskonflikt.
6. Der reguläre Löschpfad kann `isAgentOwnSession(A, S, info)` trotzdem erfolgreich abschließen und S über `session.remove()` löschen.

Bei einem Agenten mit Routine kann die spätere Automationsprüfung den Konflikt nach der Session-Löschung erkennen. Die Chat-Löschung ist dann bereits erfolgt.

Dasselbe Grundproblem besteht beim Wiederanlauf geplanter Host-Löschschritte.

**Auswirkung:** Eine ausdrücklich als widersprüchlich erkannte Eigentumslage verhindert die destruktive Session-Mutation nicht zuverlässig.

**Fix:**

- Konflikte des dauerhaften Eigentumsregisters vor jeder alternativen Eigentumsbestätigung prüfen.
- Vorhandene Host-Metadaten dürfen eine unbekannte Zuordnung ergänzen.
- Ein bekannter Konflikt muss vor Löschung, kompensierender Löschung, Übernahme und relevanten Mutationen blockieren.
- Team- und Delegationsprüfungen hinsichtlich widersprüchlicher Agenten-Eigentumseinträge ebenfalls überprüfen.
- Die Eigentumsentscheidung zentralisieren.

**Regression:** Die bisherigen K97- und W123-Fixtures zusätzlich mit tatsächlich vorhandener Host-Session ausführen, sowohl über Startup-Recovery als auch über reguläres `remove`, `save` und `newChat`.

---

## 🔴 K101 – `session.get()` wird nicht an die angeforderte Ressourcen-ID gebunden

**Bezug:** K95
**Datei:** `src/index.ts:1337–1346, 6192–6211, 6290–6315, 6853–6870, 6907–6931, 6947–6955`

Die neuen Prüfungen bestätigen Marker, Agent und Team. Die tatsächlich im Ergebnis von `session.get()` enthaltene ID wird jedoch nicht mit der angefragten ID verglichen.

```ts
const raw = await ctx.session.get({ sessionID });
const info = raw?.data ?? raw;
if (!info) return { exists: false, info: null };
return { exists: true, info };
```

Auch `verifyCreatedAgentSession()` und `verifyCreatedTeamSession()` ergänzen diesen Vergleich nicht.

### Konkreter Fehlerablauf

Unter der bereits durch K95 betrachteten Annahme fehlerhafter Host-Antworten:

1. Die tatsächliche neue Session ist S2.
2. Die Create-Antwort nennt irrtümlich S1.
3. Die Marker-Nachsuche findet S2.
4. `session.get(S1)` liefert fehlerhaft den Datensatz von S2 mit dem passenden Marker und Agenten.
5. Die Kandidatenprüfung akzeptiert den zuerst geprüften Wert S1.
6. Der Datensatz beziehungsweise das Eigentumsregister kann S1 übernehmen.
7. Bei einem anschließenden Schreibfehler wird S1 als kompensierende Lösch-ID verwendet.

Dies setzt eine inkonsistente Get-Antwort voraus. Ein entsprechendes Verhalten des installierten Hosts ist nicht belegt; die aktuelle Schutzlogik würde es jedoch nicht erkennen.

Die ausdrückliche Anforderung aus dem Siebzehntreview, auch die tatsächliche Session-ID zu prüfen, ist damit unvollständig umgesetzt.

**Fix:**

- Bei jeder sicherheitsrelevanten Session-Prüfung eine nicht leere String-ID verlangen.
- `info.id === candidateID` beziehungsweise `info.id === sessionID` prüfen.
- Fehlende oder abweichende IDs als unbestätigten Zustand behandeln.
- Bei widersprüchlichen Kandidaten keine kompensierende Löschung durchführen.
- Die Prüfung auch in die Marker-Recovery und die Delegationsprüfung übernehmen.

**Regression:** Falsche Create-ID kombiniert mit abweichender Get-ID, fehlender Get-ID, falscher Team-ID und anschließendem Persistenzfehler.

---

# 6. Warnungen

## 🟠 W129 – Erstellungsmarker werden vor dem dauerhaften Abschluss entfernt

**Bezug:** W124, W125
**Datei:** `src/index.ts:583–592, 6313–6339, 6933–6976, 7009–7036`

Der Marker wird korrekt vor dem Host-Create gespeichert. Nach erfolgreicher Kandidatenprüfung wird er jedoch bereits vor der dauerhaften Speicherung des Agenten beziehungsweise Teams entfernt.

Beim Team:

```ts
await clearPendingSessionCreation(createMarker).catch(() => undefined);
team.sessionID = verifiedID;
...
await persistTeams();
```

Beim Agenten geschieht dies am Ende von `createFreshSession()`, bevor der jeweilige Aufrufer seinen Datensatz speichert.

Ein Prozessabbruch zwischen beiden Schritten hinterlässt die Host-Session ohne offenen Erstellungsmarker und ohne gespeicherte Datensatzreferenz.

Zusätzlich wird der Marker bei einem Eigentumskonflikt oder fehlgeschlagener Host-Bereinigung vor `recordSessionRepair()` entfernt. Schlägt anschließend das Schreiben von `session-repairs.json` fehl, entfernt `recordSessionRepair()` auch seinen temporären Eintrag.

**Fix:** Den Erstellungsmarker erst nach einem der folgenden dauerhaft bestätigten Ergebnisse entfernen:

1. Datensatz erfolgreich gespeichert;
2. Host-Session bestätigt entfernt;
3. Reparaturfall erfolgreich persistent gespeichert.

Den Marker mit der bestätigten Session-ID ergänzen und bei einem fehlgeschlagenen Übergang erhalten.

---

## 🟠 W130 – `newChat` und Routine-Save verlieren weiterhin fehlgeschlagene Session-Bereinigungen

**Bezug:** W124
**Datei:** `src/index.ts:7328–7338, 7892–7903, 7980–8013, 8741–8766, 8873–8883, 9058–9065`

Die direkte `ensureSession()`-Kompensation ist verbessert. Weitere Aufrufer besitzen weiterhin eigene, schwächere Bereinigungswege.

Im Routine-Save:

```ts
catch (error) {
  if (!isSessionNotFoundError(error)) {
    // best effort; the session is not referenced by any persisted agent
  }
}
createdSessionID = null;
```

Der Fehler wird vollständig verworfen.

Im `newChat`-Pfad wird ein fehlgeschlagenes `session.remove()` lediglich als Meldung an den unmittelbar laufenden RPC-Aufruf angehängt.

### Beispiel

- Neuer Chat für einen Agenten ohne aktive Routine.
- Session-Erstellung und Eigentumsregister erfolgreich.
- `agents.json` kann nicht gespeichert werden.
- Die kompensierende Host-Löschung scheitert.
- Der vorherige Agentenzustand wird wiederhergestellt.
- Nach dem Neustart fehlt ein dauerhafter Reparaturfall für die neue Host-Session.

Auch bei erfolgreicher Bereinigung entfernen diese separaten Pfade den neu angelegten Eigentumsnachweis nicht durchgängig.

**Fix:** Eine gemeinsame Session-Kompensation für `ensureSession`, `newChat`, Routine-Save und Wiederherstellung verwenden. Fehlgeschlagene Bereinigungen mit tatsächlicher ID dauerhaft vormerken; nach bestätigter Entfernung den zugehörigen neuen Eigentumsnachweis bereinigen.

---

## 🟠 W131 – Ein tatsächlich erfolgloser Session-Create kann das Ziel dauerhaft blockieren

**Bezug:** W125
**Datei:** `src/index.ts:665–677, 1169–1214, 6305–6311, 6922–6928`
**Test:** `tests/server.test.ts:1441–1471`

`findCreatedSessionByMarker()` liefert für mehrere unterschiedliche Situationen denselben Wert `null`:

- vollständige erfolgreiche Liste ohne Treffer;
- fehlgeschlagene Liste;
- Cursor-Schleife;
- mehrere Marker-Treffer;
- unvollständige Suche.

`reconcilePendingSessionCreations()` führt bei `null` unmittelbar `continue` aus.

Damit bleibt auch nach einer tatsächlich fehlgeschlagenen Session-Erstellung ohne angelegte Host-Ressource ein Marker dauerhaft offen.

`assertNoPendingSessionCreation()` verhindert anschließend weitere Anlagen für dasselbe Ziel.

Der dokumentierte manuelle Weg über die Entfernung einer verwaisten Host-Session kann bei null vorhandenen Sessions nicht angewendet werden.

Der W35-Test prüft diesen Zustand nicht: Beim rekonstruierten Neustart übernimmt er lediglich `agents.json` und Automationen. Die neue `session-creations.json` fehlt in dieser Rekonstruktion.

**Fix:**

- Suchergebnisse als `unique`, `none`, `ambiguous`, `unknown` unterscheiden.
- Für nachweislich erfolglose Anlagen einen sicheren Abschlussweg schaffen.
- Bei unklarem Host-Ausgang die automatische Sperre erhalten.
- Einen dokumentierten, ausdrücklich bestätigten manuellen Abschluss für Marker ohne Host-Treffer ermöglichen.
- Einen vollständigen Neustart mit anschließendem erneuten Anlageversuch testen.

---

## 🟠 W132 – Automationsvalidierung entspricht dem installierten Modell- und ID-Vertrag weiterhin nur teilweise

**Bezug:** W127
**Dateien:** `src/index.ts:5754–5767, 5803–5827`, `tests/review18.test.ts:1247–1289`

Der installierte Vertrag definiert in `node_modules/@opencode/schema/dist/automation.js:48–55` das Modellformat:

```ts
/^[^/#]+\/[^#]+(?:#[^#]+)?$/u
```

Der aktuelle Plugin-Code prüft lediglich:

```ts
typeof to.model !== "string" || !to.model.trim()
```

Somit gelten beispielsweise folgende Werte weiterhin als zulässig:

- `"model"`
- `"provider#variant"`
- `"provider/model#"`
- `"provider/model#one#two"`

Die neuen Negativtests prüfen einen leeren String und eine Zahl. Ein syntaktisch ungültiger, nicht leerer Modellstring fehlt.

Zusätzlich verlangt der installierte Vertrag:

- Automations-ID mit Präfix `aut_` (`automation.js:8`);
- Session-ID mit Präfix `ses` (`session-id.js:4`).

Der Plugin-Code akzeptiert hier weiterhin beliebige nicht leere Strings.

Die ursprünglichen Verbesserungen sind bestätigt: JSON-Arrays, Zahlen, Strings und boolesche Code-Argumente werden akzeptiert; überlappende Prompt-Zielvarianten werden abgewiesen. `code.args` wird allerdings gegenwärtig überhaupt nicht mehr auf seine JSON-Verträglichkeit geprüft.

**Fix:** Die tatsächlich unterstützten Modell- und Ressourcenformate zentral validieren. Benötigte Legacy-Kompatibilität ausdrücklich behandeln und die Test-Fixtures auf realistische Host-IDs umstellen.

---

## 🟠 W133 – Legacy-Recovery mit bestätigter alter Session-Löschung bleibt nach Ersatzpersistierung blockierbar

**Bezug:** W128
**Datei:** `src/index.ts:3143–3203, 3450–3459, 3582–3605, 3645–3669, 3938–3944`
**Test:** `tests/review18.test.ts:1369–1381`

Der neue `agentRecordMatchesDeletion()`-Zweig erkennt den bereits gespeicherten Ersatzstand erfolgreich, einschließlich `automationName`-Legacy-Variante.

Vor diesem Vergleich läuft jedoch `deletionRuntimeBindingsValid()`.

Bei fehlendem `agentSnapshot` verlangt diese Funktion, dass jeder Agenten-Session-Schritt noch über die aktuelle oder frühere Session des geladenen Agenten zugeordnet werden kann:

```ts
if (!allowed.has(step.sessionID)) return false;
```

### Fehlerablauf

1. Legacy-Journal ohne `agentSnapshot`.
2. Alter Agentenzustand mit Session S1.
3. S1 wurde bestätigt gelöscht; ein entsprechender `sessionStep` besteht.
4. Die Wiederherstellung erzeugt S2 und Automation X2.
5. `agents.json` wird erfolgreich mit S2/X2 gespeichert.
6. Der Prozess endet vor der Journalbereinigung.
7. Beim Neustart enthält der Agent S2 und keine Referenz mehr auf die bestätigte gelöschte S1.
8. Die Laufzeitbindung lehnt das Journal bereits vor dem neuen W128-Vergleich ab.

Der neue Regressionstest verwendet ausdrücklich:

```ts
deletedSessions: [],
sessionSteps: [],
```

Er erreicht diese Kombination nicht.

**Fix:** Bereits bestätigte ursprüngliche Löschschritte bei einem vollständig nachgewiesenen Ersatzstand zusätzlich an den validierten alten Automations-Snapshot binden. Geplante und widersprüchliche Schritte weiterhin strikt prüfen.

**Regression:** W128 mit explizitem bestätigtem Schritt für S1, einschließlich einer weiteren Variante mit bereinigter früherer Session-Historie.

---

## 🟠 W134 – Eine neue passende Automation beweist bei konkurrierender Anlage noch keine eigene Erstellung

**Bezug:** K96
**Datei:** `src/index.ts:6585–6589, 6601–6607, 6634–6655, 7755–7759`

Die Baseline verhindert die Übernahme vieler vorher vorhandener Automationen.

Eine zwischen Baseline und Post-Create-Liste unabhängig erzeugte Automation kann jedoch weiterhin als eigene Anlage gelten.

```ts
if (newMatches.length === 1) {
  return automationIDOf(newMatches[0]);
}
```

Diese Entscheidung wird auch getroffen, wenn der eigene Create-Aufruf eine Exception ausgelöst hat.

Bei einer konkurrierenden Anlage mit identischem Namen, Prompt, Trigger und Sessionziel kann der einzige neue Treffer daher einer anderen Operation gehören.

Ein nachfolgender Rollback löscht die übernommene ID unmittelbar.

Der tatsächlich installierte Host bietet in dem geprüften Adapter nur `create`, `list` und `delete`; ein eindeutiger Idempotenznachweis wurde hier nicht festgestellt.

**Fix:** Die Herkunft einer ausschließlich über Signatur gefundenen Automation gesondert bewerten. Bei fehlender eindeutiger Zuordnung keine automatische destruktive Kompensation durchführen. Falls der Host keinen geeigneten Erstellungsnachweis anbietet, die verbleibende Mehrdeutigkeit als Reparaturfall behandeln und dokumentieren.

---

# 7. Hinweise

## 🟡 H65 – Die geforderte Neustartabdeckung ist noch nicht vollständig

**Bezug:** H62
**Dateien:** `tests/review17.test.ts:379–432, 650–764, 1330–1362`, `tests/review18.test.ts:872–921, 957–1002`

Die zusätzlichen Neustarts sind eine klare Verbesserung.

Insbesondere der kombinierte Eigentums- und Bereinigungsfehler bei `newChat` sowie die K93-Konfliktfälle prüfen inzwischen mehrere rekonstruierte Zustände.

Der kombinierte K90-Fehler beim Routine-Save endet dagegen weiterhin unmittelbar mit:

```ts
await closeHarness(h);
```

Ein Neustart nach diesem spezifischen kombinierten Fehler fehlt.

Die neuen W124-Tests prüfen die Persistenz ihrer Reparaturfälle über zwei Ladezustände. Beim Team-Fall fehlen dabei unter anderem ein vollständiger Vergleich der gespeicherten Teamdatei und der gesamte Host-Zustand.

**Fix:** Für alle kombinierten Fehler mindestens zwei weitere Neustarts mit denselben vollständigen Assertions durchführen:

- Agenten- und Teamdateien;
- Eigentumsregister;
- Session-Marker und Reparaturdateien;
- Host-Sessions;
- Automationen einschließlich tatsächlicher Zielsession;
- relevante RPC-Sperren.

---

## 🟡 H66 – Einzelne Regressionstests prüfen die versprochene Fehlerursache noch nicht isoliert

**Bezug:** H63
**Datei:** `tests/review18.test.ts:207–373, 423–475, 607–643, 1268–1338, 1383–1451`

Folgende Ergänzungen sind sinnvoll:

### K94 – Verzeichniswechsel

Der reguläre Lead-Wechsel prüft Mitgliedschaften, Name, Beschreibung, Ziel, Emoji und Farbe.

Der gleichzeitig geänderte Arbeitsordner aus der Checkliste des Siebzehntreviews fehlt im neuen Test.

### K95 – Fremde Team-Session

Der Team-Test verwendet eine reguläre fremde Agenten-Session als falsche Create-Antwort.

Zusätzlich sollte eine bestehende Session eines anderen Teams mit eigenen Berechtigungen und Instruktionen geprüft werden.

Der konfliktbehaftete dritte Fall erzeugt einen Eigentümerkonflikt für die tatsächlich neue Session. Eine gleichzeitig falsche Create-ID wird dort nicht injiziert.

### K96 – Recovery-Nachweis

Im Post-Create-Listenfehlerfall wird nach dem Neustart zweimal die Existenz der vorher vorhandenen Automation geprüft.

Ob die neu erzeugte Automation korrekt zugeordnet wurde, welche Routine-ID gespeichert ist und wie das Journal anschließend aussieht, wird nicht vollständig kontrolliert.

### W127 – Konfliktscan

Die letzte Negativkontrolle verwendet die fehlerhafte Prompt-Aktion als eigentliche zu löschende Automation.

Eine zusätzliche gültige Zielautomation zusammen mit einer separaten widersprüchlichen Prompt-Aktion würde den allgemeinen Konfliktscan deutlicher isolieren.

### W128 – Rekonstruktion

Der Test erzeugt zunächst ein separates Harness `h`, simuliert den tatsächlichen Fehler dann in `hp` und ruft anschließend `restartFrom(h, ...)` auf.

Dateien, Sessions und Automationen werden ausdrücklich aus `hp` übernommen. Die automatisch übernommenen Instruktionen und reservierten Ressourceninformationen stammen aber aus `h`.

**Fix:** Die Wiederaufnahme direkt aus dem tatsächlich fehlgeschlagenen Harness rekonstruieren und sämtliche Host-Zustände aus derselben Instanz übernehmen.

Positiv bestätigt sind dagegen die angeglichenen reservierten IDs bei K84, die zusätzlichen K91-Vergleichsfelder und die isolierte Standardprompt-Arrayvariante bei W120.

---

## 🟡 H67 – Dokumentationsaussagen gehen teilweise über die tatsächliche Absicherung hinaus

**Bezug:** H64
**Dateien:** `README.md:126–135`, `PLAN.md:210–213`, `STATUS.md:152–162`

Die Dokumentation enthält die korrekten Testzahlen und kennzeichnet das Achtzehntreview ordnungsgemäß als ausstehend.

Auch der strukturelle Erhalt offener Team-Rohdaten wird jetzt treffend beschrieben.

Folgende Aussagen sollten für den nächsten Stand angepasst werden:

| Dokumentierte Aussage | Verbleibende Einschränkung |
|---|---|
| Baseline vor jeder Automationsanlage dauerhaft gespeichert | K99: Journalfehler werden teilweise ignoriert; Wiederherstellungsanlagen haben keine eigene dauerhafte Baseline. |
| Ausschließlich bestätigte neue Automationen werden übernommen | K98 und W134: leere Listen und konkurrierende Anlagen. |
| Fremde Session-IDs werden niemals verwendet oder gelöscht | K101: zurückgelieferte tatsächliche Get-ID wird nicht verglichen. |
| Eigentümerkonflikte sperren Löschung und Mutation | K100: vorhandene Host-Sessions umgehen den Registerkonflikt. |
| Fehlgeschlagene Session-Bereinigung erzeugt einen dauerhaften Reparaturfall | W129 und W130: nicht für sämtliche Aufrufer und Schreibfehler. |
| Unbestätigte Erstellungen können manuell geklärt werden | W131: dokumentierter Abschluss für Marker ohne Host-Treffer fehlt. |
| Automationsvalidierung folgt dem installierten Host-Vertrag | W132: Modellformat und Ressourcen-IDs unvollständig geprüft. |
| Ersatzstand ohne `agentSnapshot` ist wiederaufnehmbar | W133: bestätigter ursprünglicher Session-Schritt kann die Prüfung vorher blockieren. |
| Kombinierte K90-Fälle über zusätzliche Neustarts geprüft | H65: kombinierter Routine-Save-Fall endet ohne Neustart. |

**Fix:** Die Aussagen auf die tatsächlich bestätigten Varianten begrenzen und nach erfolgreichem Nachreview entsprechend erweitern.

---

# 8. Positiv bestätigte Korrekturen

## 8.1 K94 – Regulärer Lead-Wechsel

**Dateien:** `src/index.ts:3847–3869, 10485–10578`, `tests/review18.test.ts:207–373`

Die neue Implementierung berücksichtigt die eigene Team-ID ausdrücklich:

```ts
await persistTeams({ allowLeadJournalTeamId: team.id });
```

Unabhängige offene Lead-Journale verwenden weiterhin die gespeicherten Rohdaten.

Nach erfolgreicher atomarer Persistierung wird `storedTeamRaw` aktualisiert. Der eigene Journalabschluss erfolgt anschließend.

Bestätigt sind:

- regulärer Lead-Wechsel eines bereits geladenen Teams;
- gleichzeitige Änderung mehrerer Teamfelder;
- geänderte Mitgliedschaft;
- struktureller Erhalt eines unabhängigen offenen Teamdatensatzes;
- Erhalt einer ursprünglich fehlenden `leadID`;
- Host-Agent und Titel;
- zwei weitere Neustarts;
- fehlgeschlagener Journalabschluss und anschließendes unabhängiges Speichern.

**Bewertung:** Der konkrete kritische Fehler aus K94 ist behoben.

## 8.2 K95 – Fremde direkte Create-IDs

**Dateien:** `src/index.ts:6192–6211, 6290–6312, 6853–6871, 6907–6945`, `tests/review18.test.ts:375–476`

Die bisherigen unmittelbaren Übernahmen syntaktisch gültiger Create-IDs wurden durch Kandidatenprüfungen ersetzt.

Die geprüften Regressionen bestätigen:

- fremde Agenten-Session mit bestehendem Eigentumsnachweis;
- fremde Agenten-Session ohne Eigentumsnachweis;
- falsche Agenten-Session als Team-Create-Antwort;
- Erhalt fremder Berechtigungen und Instruktionen;
- Wiederauffindung der tatsächlichen Marker-Session;
- Unterscheidung zwischen Eigentümerkonflikt und Schreibfehler.

Die verbleibende Einschränkung ist unter K101 beschrieben.

## 8.3 K96 – Vorher vorhandene Automationen im regulären Create-Pfad

**Dateien:** `src/index.ts:6561–6665`, `tests/review18.test.ts:478–645`

Erfolgreich geprüft sind:

- bereits vorhandene passende Automation bei einem Create-Fehler;
- fehlerhafte String-ID bei nicht leerer Ausgangsliste;
- tatsächliche Neuanlage zusätzlich zu einer vorher vorhandenen passenden Automation;
- Journalfehler nach erfolgreicher Neuanlage mit Entfernung der neu angelegten Ressource;
- Post-Create-Listenfehlermeldung mit gespeichertem Baseline-Eintrag.

Die neue Baseline ist fachlich sinnvoll. K98, K99 und W134 betreffen die verbleibenden Grenzen ihrer Anwendung.

## 8.4 K97 und W123 – Konflikte bei fehlender Host-Session

**Dateien:** `src/index.ts:747–845, 2366–2385, 6820–6827`, `tests/review18.test.ts:647–835`

Die Einführung von `sessionOwnershipProofStatus()` behebt die ursprüngliche Gleichbehandlung unbekannter und widersprüchlicher Nachweise.

Die Regressionen enthalten:

- widersprüchliche Eigentümer in beiden Reihenfolgen;
- konkurrierende aktuelle Agenten-Session;
- konkurrierende frühere Agenten-Session;
- konkurrierende Team-Session;
- expliziten bestätigten Legacy-Schritt als Positivkontrolle;
- Erhalt der ursprünglichen Konflikteinträge nach unabhängiger Session-Erstellung;
- Kontrolle über mehrere Neustarts.

Die geprüften Konfliktvarianten erhalten Automationen und Journal.

**Bewertung:** Der ursprüngliche K97-Fehler bei fehlender Session und der W123-Datenverlust sind behoben.

## 8.5 W124 und W125 – Session-Reparaturfälle

Die direkten Persistenzfehler von `ensureSession()` und `ensureTeamSession()` stellen den bisherigen Laufzeitzustand wieder her und kompensieren die neue Session.

Bei den getesteten kombinierten Bereinigungsfehlern bleiben dauerhafte Reparaturfälle mit den tatsächlichen Session-IDs erhalten.

Die Marker-Recovery deckt außerdem ab:

- verlorene Create-Antwort;
- fehlgeschlagene Liste;
- mehrere Marker-Treffer;
- Cursor-Schleifen;
- blockierte Wiederholungsanlage;
- Wiederauffindung nach Neustart;
- automatische Bereinigung des Reparaturfalls nach tatsächlicher Host-Entfernung.

Die früher vollständig fehlende Wiederauffindung ist damit wesentlich verbessert.

## 8.6 W126 – Tatsächlich leere Ersatz-Snapshots

**Dateien:** `src/index.ts:2492, 2888–2889, 5899–5932`, `tests/review18.test.ts:1155–1205`

Die gemeinsame Auswahlfunktion wertet einen Snapshot nur mit vorhandener, nicht leerer Session-ID als explizites Ziel.

Die neuen Tests prüfen jeweils positive und negative Varianten für:

- `{}`;
- fehlendes `previousSessions` ohne Session-ID;
- ausschließlich vorhandenes Verzeichnis;
- vollständig leere Snapshot-Struktur.

Vorprüfung und Ausführung verwenden dieselbe Auswahlfunktion.

**Bewertung:** Der ursprüngliche W126-Fehler ist behoben.

## 8.7 W127 – JSON-Argumente und exklusive Prompt-Ziele

Die Unterstützung gültiger JSON-Argumentvarianten ist bestätigt.

Ebenso werden widersprüchliche Zielvarianten mit gleichzeitig vorhandenem `session`- und `subagent`-Schlüssel jetzt abgewiesen, auch wenn einer der beiden Werte leer ist.

Die verbliebene Vertragsabweichung bei Modell- und Ressourcenformaten ist unter W132 dokumentiert.

## 8.8 W128 – Bereits gespeicherter Ersatzstand

Die neue Regression simuliert einen fehlgeschlagenen Journalabschluss nach erfolgreicher Speicherung der Ersatzautomation und Ersatzsession.

Für die geprüften Varianten mit und ohne gespeicherten ursprünglichen Automationsnamen wird der Ersatzstand über zwei weitere Neustarts wiedererkannt.

Eine zusätzliche Automation wird dabei nicht erzeugt.

Der verbleibende Fall eines ursprünglichen bestätigten Session-Löschschritts ist unter W133 beschrieben.

---

# 9. Desktop- und Host-Prüfung

## 9.1 Desktop

| Prüfung | Status |
|---|---|
| Panel erscheint nach Plugin-Reload | ✅ Laut Auftraggeber bestätigt |
| Agenteneditor | ⏳ Offen |
| Chat und frühere Chats | ⏳ Offen |
| Team-Board und Delegation | ⏳ Offen |
| Routinen | ⏳ Offen |
| Import und Export | ⏳ Offen |
| Dateioperationen | ⏳ Offen |

Die 20 erfolgreichen GUI-Tests bestätigen die automatisiert geprüften GUI-Verhaltensweisen. Der vollständige manuelle Desktop-Klicktest steht weiterhin aus.

## 9.2 W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: weiterhin offen.**

**Dateien:** `src/permissions.ts:73–151`, `src/index.ts:8665–8674`, `README.md:79`

Der installierte Permission-Hook des Plugins beschränkt sich ausdrücklich auf Shell-Aktionen:

```ts
if (loadError || event.action !== "shell") return;
```

Die Secret-Regeln und die zugehörigen Tests sind vorhanden. Die tatsächliche Interpretation der Read-/Grep-Ressourcen und Muster durch den installierten OpenCode-Host ist weiterhin nicht unabhängig bestätigt.

Die Dokumentation benennt diese Grenze zutreffend.

**Erforderliche Prüfung:** Mit ausschließlich synthetischen Testdateien in einer isolierten Host-Umgebung die tatsächlichen Entscheidungen für geschützte Dateien, Unterverzeichnisse, Groß-/Kleinschreibung, Beispielkonfigurationen und Grep-Ressourcen überprüfen.

---

# 10. Dokumentation und Review-Gate

| Bereich | Bewertung |
|---|---|
| `AGENTS.md` | ✅ Review- und Bootstrap-Regeln vorhanden |
| `PLAN.md` | ✅ Achtzehntreview korrekt als ausstehend geführt |
| `STATUS.md` | ✅ Testzahlen und historischer Review-Status korrekt |
| `README.md` | 🟠 Aktualisiert, Präzisierungen gemäß H67 erforderlich |
| Siebzehntreview-Bericht | ✅ Vorhanden und gestagt |
| Review-18-Regressionstests | ✅ Zehn Tests vorhanden und erfolgreich |
| Vollständige Bootstrap-Freigabe | ❌ Voraussetzungen nicht erfüllt |

Die Projektregeln verlangen vor dem Bootstrap-Commit ein bestandenes unabhängiges Review und die erfolgreiche lokale Quality-Chain.

Die Quality-Chain ist bestanden. Das fachliche Review bleibt aufgrund der kritischen Findings offen.

---

# 11. Checkliste für das Neunzehntreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K98:** Direkte Automations-ID bei leerer Post-Create-Liste nicht ungeprüft akzeptieren.
- [ ] **K98:** Den bisherigen W112-Test mit einer konsistenten Host-Simulation erhalten und um einen unbestätigten Create-Ausgang ergänzen.
- [ ] **K99:** Dauerhafte Baseline vor jeder tatsächlichen Automationsanlage erzwingen.
- [ ] **K99:** Unbekannte Baseline von bestätigter leerer Baseline unterscheiden.
- [ ] **K99:** Absturz vor Baseline-Erfassung und fehlgeschlagenen Baseline-Write prüfen.
- [ ] **K99:** Alte Routine, Ersatzautomation und sämtliche Recovery-Signatursuchen absichern.
- [ ] **K100:** Eigentümerkonflikte auch bei vorhandener Host-Session vor destruktiven Schritten berücksichtigen.
- [ ] **K100:** Reguläre Löschung und Startup-Recovery mit vorhandener widersprüchlicher Session testen.
- [ ] **K101:** Tatsächliche Get-ID an die angefragte Ressourcen-ID binden.
- [ ] **K101:** Fehlende und abweichende Get-IDs einschließlich kompensierender Löschpfade testen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W129 – Erstellungsmarker bis zum dauerhaft bestätigten Abschluss erhalten.
- [ ] W129 – Fehlgeschlagene Reparaturpersistierung und Prozessabbruch berücksichtigen.
- [ ] W130 – Gemeinsame Session-Kompensation für `ensureSession`, `newChat`, Routine-Save und Wiederherstellung.
- [ ] W131 – Erfolglosen Create ohne Host-Ressource sicher auflösbar machen.
- [ ] W132 – Modellformate, unterstützte ID-Formate und JSON-Vertrag vervollständigen.
- [ ] W133 – Legacy-Wiederaufnahme mit bestätigtem ursprünglichem Session-Schritt ermöglichen.
- [ ] W134 – Konkurrierende passende Automationsanlage bei unbestätigtem eigenen Create absichern.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] H65–H67 berücksichtigen.
- [ ] Alle bisherigen 315 Tests erhalten.
- [ ] Sämtliche neuen Fehlerpfade durch Regressionstests absichern.
- [ ] Kombinierte Routine-Save-Fehler über mindestens zwei weitere Neustarts prüfen.
- [ ] Lead-Wechsel mit gleichzeitig geändertem Arbeitsordner testen.
- [ ] Bestehende fremde Team-Session als falsche Create-Antwort testen.
- [ ] Berechtigungen, Instruktionen und ausbleibende fremde Prompt-Zustellung kontrollieren.
- [ ] Vollständige Host-Zustände aus derselben fehlgeschlagenen Harness-Instanz übernehmen.
- [ ] Vollständigen manuellen Desktop-Klicktest durchführen und dokumentieren.
- [ ] `npm run check` erfolgreich wiederholen.
- [ ] `npm run check:whitespace` erfolgreich wiederholen.
- [ ] `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Diesen Bericht als `docs/reviews/2026-12-23-achtzehntreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 12. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Bootstrap-Stand erfasst | ✅ |
| Keine zusätzlichen Arbeitsbaumänderungen | ✅ |
| Quality-Chain erfolgreich | ✅ |
| 315 Tests erfolgreich | ✅ |
| Bisherige 305 Tests zahlenmäßig erhalten | ✅ |
| Zehn zusätzliche Review-18-Tests | ✅ |
| Projekt-Whitespace-Check erfolgreich | ✅ |
| Allgemeiner Git-Whitespace-Check | ✅ Laut Auftraggeber |
| Beide lokalen Gitleaks-Scans | ✅ Laut Auftraggeber |
| Produktionsabhängigkeiten-Audit | ✅ Laut Auftraggeber |
| Siebzehntreview dokumentiert | ✅ |
| Reguläre Lead-Persistierung korrigiert | ✅ |
| Sämtliche kritischen Findings geschlossen | ❌ |
| Vollständiger Desktop-Klicktest | ⏳ |
| Tatsächliche Read/Grep-Hostprüfung | ⏳ |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

**Endergebnis: 🔴 Nachreview erforderlich.**

Die höchste Priorität haben K98 und K99, weil sie die Herkunft und sichere Kompensation von Automationen unmittelbar betreffen. K100 betrifft den möglichen Verlust vorhandener Chats trotz eines bereits erkannten Eigentumskonflikts. K101 vervollständigt die noch fehlende Identitätsprüfung bei fehlerhaften Host-Antworten.

Die 315 erfolgreichen Tests bestätigen einen umfangreichen und weiter verbesserten automatisierten Teststand. Die identifizierten zusätzlichen Fehlerpfade müssen vor der Bootstrap-Freigabe abgesichert werden.

Ich habe keine Dateien geändert, keinen Commit erstellt, keinen Push durchgeführt und Gitleaks nicht selbst ausgeführt. Der abschließende Git-Status bestätigt weiterhin ausschließlich die 90 gestagten Dateien.
