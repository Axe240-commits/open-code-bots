# Einundzwanzigstreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** Repo-Reviewer `bot-repo-reviewer-0sxab`
**Referenz:** `docs/reviews/2026-12-23-zwanzigstreview.md`
**Ergebnis: 🔴 Nachreview erforderlich – keine Bootstrap-Freigabe**

Die Korrekturen des Zwanzigstreviews sind in wesentlichen Teilen wirksam. Alle 348 Tests laufen erfolgreich. Bei der Prüfung weiterer Wiederherstellungs- und Fehlerpfade habe ich jedoch vier kritische Findings festgestellt.

| Schweregrad | Anzahl | Kennungen |
|---|---:|---|
| 🔴 Kritisch | 4 | K108–K111 |
| 🟠 Warnung | 5 | W147–W151 |
| 🟡 Hinweis | 3 | H74–H76 |
| Weiterhin offene Host-Prüfung | 1 | W107 |

Die neuen Findings beruhen auf der Prüfung der Implementierung und ihrer Kontrollflüsse. Ich habe dafür keine zusätzlichen Testdateien angelegt. Die beschriebenen neuen Fehlerkonstellationen sind deshalb als statisch nachvollzogene Befunde gekennzeichnet.

---

## 1. Geprüfter Stand

| Merkmal | Ergebnis |
|---|---|
| Repository | `~/Projekte/open-code-bots` |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 96 |
| Hinzugefügte Zeilen | 63.482 |
| Zusätzliche Arbeitsbaumänderungen | Keine |
| Zwanzigstreview gestagt | Ja |
| Neue Testdatei | `tests/review21.test.ts` |
| Neue Tests | 12 |
| Gesamte Tests | 348 in 24 Dateien |

Der abschließende Git-Status bestätigt weiterhin ausschließlich die gestagten Dateien.

### Identifikation des geprüften Indexstands

Da noch kein Commit existiert, dienen die folgenden Git-Blob-IDs zur Identifikation:

| Datei | Blob-ID |
|---|---|
| `src/index.ts` | `97faa7da63a3` |
| `tests/review21.test.ts` | `dd3144d0535c` |
| `tests/review20.test.ts` | `0c7c025a10ec` |
| `tests/review19.test.ts` | `7ba91d070638` |
| `tests/review17.test.ts` | `fa0077d43a68` |
| `tests/harness.ts` | `632ba901e2b0` |
| `README.md` | `3239425f3ae1` |
| `PLAN.md` | `8ca5344f1335` |
| `STATUS.md` | `8c4152501a7e` |
| Zwanzigstreview | `16f444589cf3` |

Der vollständige gestagte Bestand wurde erfasst. Die fachliche Detailprüfung konzentrierte sich auf die seit dem Zwanzigstreview geänderten Dateien und die davon betroffenen Aufrufer, Persistierungs-, Eigentums- und Recovery-Pfade.

---

## 2. Unabhängige Prüfungen

### 2.1 Quality-Chain

`npm run check` wurde unabhängig erfolgreich ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Erfolgreich |
| TypeScript Server und Tests | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Vitest 5.1.2 | ✅ 348/348 |
| Testdateien | ✅ 24/24 |
| Testdauer des Quality-Laufs | 5,20 Sekunden |

Ein zusätzlicher Lauf mit `npx vitest run --reporter=default` war ebenfalls erfolgreich.

### 2.2 Erhalt der bisherigen Tests

| Testbereich | Zwanzigstreview | Aktuell |
|---|---:|---:|
| Server/RPC/Tools | 72 | 72 |
| Review 7 | 24 | 24 |
| Review 8 | 19 | 19 |
| Review 9 | 19 | 19 |
| Review 10 | 19 | 19 |
| Review 11 | 17 | 17 |
| Review 12 | 11 | 11 |
| Review 13 | 16 | 16 |
| Review 14 | 13 | 13 |
| Review 15 | 11 | 11 |
| Review 16 | 11 | 11 |
| Review 17 | 13 | 13 |
| Review 18 | 10 | 10 |
| Review 19 | 12 | 12 |
| Review 20 | 9 | 9 |
| Review 21 | – | 12 |
| GUI | 20 | 20 |
| Sonstige Tests | 40 | 40 |
| **Gesamt** | **336** | **348** |

Die bisherigen **336 Tests sind zahlenmäßig erhalten**.

Die Suche nach deaktivierten, exklusiven oder als ausstehend markierten Testdeklarationen ergab keine Treffer.

Die geänderten älteren Tests wurden zusätzlich inhaltlich geprüft. Der historische Git-Blob-Diff wurde vom Berechtigungsprofil abgewiesen. Ein vollständiger Nachweis jeder einzelnen früheren Assertion war deshalb nicht möglich.

### 2.3 Whitespace, Secret-Scans und Audit

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| `npm run check:whitespace` | ✅ 96 Textdateien, 0 Binärdateien übersprungen | Unabhängig ausgeführt |
| `git diff --staged --check` | ✅ Laut Auftraggeber | Eigene Ausführung abgewiesen |
| `gitleaks dir . --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| `gitleaks git --pre-commit --staged --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| `npm audit --omit=dev --audit-level=high` | ✅ Laut Auftraggeber Exit 0 | Nicht unabhängig bestätigt |

Der Zugriff auf das genannte externe Gitleaks-Protokoll `/tmp/open-code-bots-review-22.raw.txt` wurde durch die Verzeichnisberechtigung verweigert.

Gitleaks habe ich entsprechend dem Auftrag nicht ausgeführt.

Der gestagte Pre-Commit-Hook unter `scripts/githooks/pre-commit:1–16` blockiert weiterhin bei fehlendem Gitleaks. Die CI-Konfiguration unter `.github/workflows/ci.yml` enthält weiterhin den Job `quality` einschließlich Audit und Secret-Scan.

---

## 3. Abgleich mit dem Zwanzigstreview

| Finding | Bewertung | Ergebnis der Nachprüfung |
|---|---|---|
| K105 | 🟢 Kern bestätigt | Direkte und verschachtelte Ersatz-IDs werden gegen Baseline und vorhandenen Marker geprüft. Weitere Lücke beim abwesenden Agenten: K111. |
| K106 | 🟠 Teilweise bestätigt | Bereits bestehende Markersperren werden korrekt erkannt. Neu entstehende offene Erstellungsfälle bleiben problematisch: K109. |
| K107 | 🟠 Teilweise bestätigt | `automationOutcomeUnknown` verhindert inzwischen die Session-Kompensation. Die Klassifikation unbestätigter Ergebnisse bleibt unvollständig: K110. |
| W141 | 🟢 Ursprüngliche Fälle bestätigt | Baseline für wiederhergestellte IDs, `finalState`-Marker und `completed`-Konflikte berücksichtigt. Weitere ID-Bindungslücke: K108. |
| W142 | 🟢 Bestätigt | Leere und unbrauchbare erfolgreiche Get-Antworten werden zurückgewiesen. |
| W143 | 🟠 Teilweise bestätigt | Gemischte Status beim Create und zwei bestätigte Session-Kandidaten werden erkannt. Weitere Mehrdeutigkeiten: W148, W150. |
| W144 | 🟠 Teilweise bestätigt | Ungültige Listen-IDs, `cursor: null` und technische Get-Fehler im unmittelbaren Fehlerfall berücksichtigt. W148, W149. |
| W145 | 🟠 Teilweise bestätigt | Persistierte Konfliktkennzeichnung und fehlgeschlagene Marker-Löschung verbessert. Weiterer Abschlussweg: W147. |
| W146 | 🟢 Bestätigt | Beschädigte Herkunftsfelder verhindern die Migration und erhalten beide Dateien. |
| H71 | 🟠 Teilweise bestätigt | K101 und K90 verbessert; K103-Aufrufer noch unvollständig. |
| H72 | 🟠 Teilweise bestätigt | Zusätzliche Neustart-, Persistierungs- und Teamkontrollen vorhanden; weitere Lücken bleiben. |
| H73 | 🟠 Teilweise bestätigt | Reviewstatus korrekt eingegrenzt; einzelne fachliche Aussagen bleiben zu weitgehend. |
| W107 | ⏳ Offen | Tatsächliche Read/Grep-Host-Semantik weiterhin ungeprüft. |

---

## 4. Bestätigte Verbesserungen

### K105 – Ersatzautomationen

**Datei:** `src/index.ts:2355–2399, 2678–2687, 2854–2872, 3263–3285`

Der Parser berücksichtigt jetzt:

- `parsed.replacementAutomationId`;
- `replacement.automationId`;
- `normalizedReplacementAutomationId`.

Alle drei Darstellungen werden gegen die Baseline geprüft.

Der tatsächliche Host-Marker wird sowohl bei der direkten Ersatzübernahme in der Vorprüfung als auch in der Ausführung und bei Automationslöschschritten verglichen.

Die neuen Tests unter `tests/review21.test.ts:172–263` enthalten funktionierende positive und negative Kontrollen für direkte Ersatz-IDs.

### K106 – Bereits bestehende Markersperre

**Datei:** `src/index.ts:748–756, 5902–5913, 8243–8252, 8424–8434, 9450–9465`

Der strukturierte Fehlercode

```ts
SESSION_CREATION_REPAIR_OPEN
```

wird jetzt durch die Markersperre erzeugt und in den relevanten Wiederherstellungspfaden berücksichtigt.

Die beiden Routine-Save-Rollbacks sowie die Startup-Recovery erhalten bei diesem Fehler die aktive bisherige Routinenkonfiguration und das Journal.

### K107 – Verlust der Create-Antwort mit ausgefallener Liste

**Datei:** `src/index.ts:7623–7631, 7685–7695`

Die entscheidende Änderung ist vorhanden:

```ts
if (
  createdSession &&
  !(error as { automationOutcomeUnknown?: boolean })
    .automationOutcomeUnknown
) {
  await compensateCreatedSession(...);
}
```

Der neue Test unter `tests/review21.test.ts:482–548` kombiniert:

- archivierte Alt-Session;
- fehlgeschlagene Agentenpersistierung;
- tatsächlich angelegte Ersatzautomation;
- verlorene Create-Antwort;
- fehlgeschlagene anschließende Automationsliste;
- zwei Neustarts.

Die Ersatzsession bleibt in diesem Szenario erhalten. Die Automation bleibt auf diese Session gerichtet. Eine Doppelanlage findet in diesem Test nicht statt.

### W141 – Herkunft beim Routine-Journalabschluss

**Datei:** `src/index.ts:4423–4430, 4672–4675, 5411–5419, 5481–5484, 5597–5607`

Die drei konkreten Beanstandungen des Zwanzigstreviews wurden umgesetzt:

- `recoveredOldAutomationId` wird gegen die Baseline geprüft.
- `finalState` berücksichtigt den tatsächlichen Host-Marker.
- `completed` beseitigt einen erkannten Herkunftskonflikt nicht mehr automatisch.

### W142 – Leere Get-Antworten

**Datei:** `src/index.ts:1597–1615, 6682–6693, 7500–7511, 9302–9313`

Die relevanten Get-Aufrufer unterscheiden nun zwischen bestätigtem Fehlen und unbrauchbaren erfolgreichen Antworten.

Das entspricht dem installierten Vertrag unter `node_modules/@opencode/protocol/dist/groups/session.js:202–205`.

### W146 – Beschädigte Migrationsziele

**Datei:** `src/index.ts:4401–4422, 4561–4573`

Der zusätzliche Vergleich

```ts
existingJournal.provenanceConflict !== true
```

schließt die konkrete Lücke.

Die neuen Testvarianten unter `tests/review21.test.ts:880–932` prüfen `null`, `42` und `[false]` sowie den bytegenauen Erhalt beider ursprünglichen Dateien.

---

# 5. Kritische Findings

## 🔴 K108 – Widersprüchliche alte Automations-ID kann zur Löschung einer fremden Automation führen

**Bezug:** W141, K105
**Datei:** `src/index.ts:4374–4399, 4423–4430, 4463–4469, 5536–5564, 5597–5626, 5695–5732, 5750–5767, 6024–6045`

### Problem

Ein Routine-Journal enthält die Identität der alten Automation an zwei Stellen:

```ts
journal.oldAutomationId
journal.oldRecord.routine.automationId
```

Der Parser kontrolliert den Datentyp der obersten ID. Eine Konsistenzprüfung zwischen diesen beiden Darstellungen fehlt.

Die spätere Recovery verwendet:

```ts
const oldAutomationId = journal.oldAutomationId;
```

Die Validierung prüft anschließend die Routine anhand von Name, Zielsession, Prompt, Trigger, Status und Session-Eigentum.

`automationMatchesRoutine()` unter `src/index.ts:6401–6434` vergleicht dabei keine Automations-ID mit der im alten Routinen-Snapshot gespeicherten ID.

### Konkreter Fehlerablauf

1. Der alte Routinen-Snapshot nennt Automation A.
2. Eine andere Automation B besitzt dieselbe Konfiguration und dieselbe Zielsession.
3. Das Journal enthält widersprüchlich `oldAutomationId: B`.
4. Der neue Agentenstand ist bereits gespeichert und seine neue Automation gültig.
5. Die Recovery bestätigt B anhand der passenden Konfiguration als alte Automation.
6. Im `matchesNew`-Pfad wird B als zurückgebliebene Automation aufgenommen.
7. `deleteAutomation(B)` entfernt sie.

Das kann eine eigenständig angelegte Automation betreffen, deren Konfiguration zufällig oder bewusst mit der bisherigen Routine übereinstimmt.

Die Herkunftsprüfung für neue und wiederhergestellte IDs verhindert diesen Ablauf nicht.

### Fix

- `oldAutomationId` gegen die ursprüngliche Snapshot-ID validieren.
- Auch widersprüchliche neue ID-Darstellungen vor jeder Abschluss- und Löschentscheidung erkennen.
- Für Zwischenzustände mit noch fehlender ID ausdrücklich definieren, welche Kombinationen erlaubt sind.
- Bei Widerspruch das Journal unverändert offen halten.
- Vor der ersten Host-Löschung sämtliche zu löschenden IDs vollständig prüfen.

### Erforderliche Regressionstests

- Alter Snapshot A, oberste ID B, identische Signatur, gültige neue Automation C.
- Bereits persistierter neuer Zustand.
- Noch persistierter alter Zustand.
- Neue deaktivierte Routine.
- Positive Kontrolle mit übereinstimmenden alten IDs.

Jeweils vollständige Host-Automationen, Journal, Agentendatei und ausbleibende Löschaufrufe prüfen.

---

## 🔴 K109 – Während der Wiederherstellung neu entstehende Session-Reparaturfälle deaktivieren weiterhin die alte Routine

**Bezug:** K106
**Datei:** `src/index.ts:748–756, 7416–7453, 7473–7487, 5902–5953, 8243–8280, 8424–8463, 9450–9473`

### Problem

Der neue Fehlercode wird ausschließlich durch `assertNoPendingSessionCreation()` erzeugt.

Damit wird eine bereits bestehende Sperre zuverlässig erkannt.

Erzeugt die Wiederherstellung selbst einen neuen offenen Session-Erstellungsfall, wirft `createFreshSession()` dagegen gewöhnliche Fehler ohne diesen Code.

Beispiele:

- mehrere Sessions mit demselben Marker;
- zwei verschiedene bestätigte Session-Kandidaten;
- technisch unbestätigte Session-Erstellung;
- fehlgeschlagene Bereinigung bei gleichzeitig fehlgeschlagenem Reparatur-Write.

Die Meldungen verwenden unter anderem:

```text
Offener Erstellungsreparaturfall ...
```

Der zusätzliche Regex in `newChat` erwartet hingegen:

```ts
/Session-Erstellungsreparaturfall/
```

Diese Formulierungen stimmen nicht überein.

### Konkreter Fehlerablauf

1. Eine aktive Routine benötigt wegen ihrer archivierten Alt-Session eine Ersatzsession.
2. Die ursprüngliche Automation wurde bereits entfernt.
3. Der reguläre Rollback beginnt ohne bereits bestehenden offenen Marker.
4. Die Wiederherstellung registriert einen neuen Session-Erstellungsmarker.
5. Der Host legt die Session an; die anschließende Verifikation bleibt technisch unbestätigt.
6. `createFreshSession()` wirft einen gewöhnlichen Fehler und erhält den Marker.
7. Die Wiederherstellung erkennt weder den strukturierten Sperrcode noch einen unbestätigten Automationsausgang.
8. Der jeweilige Aufrufer erzeugt eine Routine mit `enabled: false` und `automationId: null`.
9. Bei erfolgreicher Persistierung wird das Routine-Journal geschlossen.

Damit bleibt eine offene Session-Reparatur zurück, während die bisherige Routinenkonfiguration dauerhaft deaktiviert wurde.

### Fix

Einen gemeinsamen strukturierten Fehlerzustand für sämtliche weiterhin offenen Session-Erstellungsfälle verwenden.

Die Entscheidung sollte sich auf den tatsächlichen verbleibenden Reparaturzustand beziehen. Bereits vorhandene und während der Wiederherstellung neu entstandene Marker müssen dieselbe Schutzbehandlung erhalten.

Den Regex-Fallback anschließend entfernen.

### Erforderliche Regressionstests

Für Startup-Recovery, beide Routine-Save-Rollbacks und `newChat`:

- Alt-Session archiviert beziehungsweise fehlend;
- zunächst kein offener Marker;
- Fehler erst während der Ersatzsession-Erstellung;
- mehrere Marker-Treffer;
- technischer Get-Fehler;
- fehlgeschlagene Session-Bereinigung und Reparaturpersistierung.

Die alte Routine muss ausdrücklich `enabled === true` bleiben. Das Routine-Journal muss separat nachgewiesen werden, auch über zwei Neustarts.

---

## 🔴 K110 – Eine tatsächlich angelegte Automation kann bei verlorener Antwort weiterhin ihre Zielsession verlieren

**Bezug:** K107, W143
**Datei:** `src/index.ts:7090–7096, 7123–7142, 7159–7176, 7623–7631`

### Problem

Die neue K107-Schutzbedingung arbeitet korrekt, sobald `automationOutcomeUnknown` gesetzt wurde.

`createRoutineAutomation()` setzt dieses Merkmal jedoch weiterhin nicht in allen unbestätigten Situationen.

Die Kandidatensuche beginnt mit einer vollständigen Signaturprüfung:

```ts
const isMatchingRoutine = (...) => {
  ...
  return automationMatchesRoutine(...);
};
```

Auch die Suche nach Automationen mit dem eigenen Erstellungsmarker verwendet bereits diesen Filter.

Anschließend folgt:

```ts
if (ownNewMatches.length === 0) {
  if (createError) throw createError;
  if (responseIdProblem) throw new Error(responseIdProblem);
  ...
}
```

Damit kann eine tatsächlich vorhandene Automation mit dem eigenen eindeutigen Marker durch eine abweichende Signatur aus sämtlichen Trefferlisten herausfallen.

### Konkreter Fehlerablauf

1. Eine Ersatzsession S wird für die Wiederherstellung angelegt.
2. Baseline und Erstellungsmarker M werden gespeichert.
3. Der Host legt eine aktive Automation A für S mit Marker M an.
4. Die Create-Antwort geht verloren.
5. Die anschließende Liste enthält A, jedoch beispielsweise mit einem abweichenden Namen oder Trigger.
6. Die vollständige Signaturprüfung verwirft A.
7. Der ursprüngliche Create-Fehler wird ohne `automationOutcomeUnknown` weitergegeben.
8. `recreateOldRoutineAutomation()` kompensiert S.
9. Die weiterhin aktive Automation A verliert ihre Zielsession.

Auch die Kombination aus verlorener Antwort und einer vorübergehend leeren Post-Liste fällt durch den gewöhnlichen Fehlerpfad. Ob dieser zweite Fall beim tatsächlichen Host auftreten kann, ist noch ungeprüft.

### Fix

Die Auswertung in zwei getrennte Prüfungen aufteilen:

1. Sämtliche gegenüber der Baseline neuen Ressourcen mit dem eigenen Erstellungsmarker ermitteln.
2. Anschließend Signatur, Ziel, Status und Eindeutigkeit prüfen.

Eine vorhandene Ressource mit eigenem Marker und widersprüchlicher Konfiguration muss als offener Konflikt behandelt werden.

Eine Session darf erst kompensiert werden, wenn die Nichtanlage oder die erfolgreiche Entfernung der zugehörigen Automation ausreichend bestätigt ist.

### Erforderliche Regressionstests

Den bestehenden K107-Test erweitern:

- tatsächliche Anlage und verlorene Antwort;
- erfolgreicher Listenabruf;
- eigener Marker;
- richtige Zielsession;
- jeweils abweichender Name, Prompt oder Trigger;
- ungültige Create-Antwort bei tatsächlich vorhandener Automation.

Session, Eigentumsnachweis, Host-Automation und Journal müssen erhalten bleiben.

---

## 🔴 K111 – Lösch-Recovery kann bei abwesendem Agenten trotz vorhandener Ersatzautomation Journal und Sicherung entfernen

**Bezug:** K105, K107
**Datei:** `src/index.ts:1846–1856, 2183–2226, 2947–2984, 3154–3209, 3476–3484, 3947–3960`

### Problem

Die neuen K105-Prüfungen schützen die Ersatzübernahme bei einem noch vorhandenen Agenten.

Für einen bestätigten abwesenden Agenten existiert ein separater Abschlussweg:

```ts
if (check.state === "absent") {
  ...
  if (!(await preflightAbsentDeletionSteps(intent))) continue;
  const stepsResolved =
    await reconcileDeletionExternalSteps(intent, "absent", undefined);
  if (stepsResolved)
    await clearDeletionIntent(intent).catch(() => undefined);
}
```

`preflightAbsentDeletionSteps()` überprüft die ausdrücklich in `automationDeletes` enthaltenen Automationen.

Eine gesondert in `replacementAutomationId` oder `replacement.automationId` gespeicherte Ersatzautomation wird dabei nicht zwingend erfasst.

Die nachfolgende Ersatzprüfung beginnt mit:

```ts
if (
  targetState === "present" &&
  intent.kind === "agent" &&
  record
) {
  ...
}
```

Sie wird beim abwesenden Agenten vollständig übersprungen.

### Konkreter Fehlerablauf

1. `agents.json` ist gültig und enthält den betroffenen Agenten nicht mehr.
2. Ein Löschjournal enthält einen bestätigten Löschschritt der ursprünglichen Automation.
3. Zusätzlich enthält es eine inzwischen tatsächlich angelegte Ersatzautomation.
4. Diese Ersatzautomation besitzt keinen eigenen Eintrag in `automationDeletes`.
5. Die ursprüngliche Automation fehlt erwartungsgemäß.
6. Die Ersatzautomation bleibt aktiv.
7. Die Recovery schließt die übrigen Schritte erfolgreich ab.
8. `clearDeletionIntent()` entfernt das Journal und gegebenenfalls das zugehörige Sicherungsverzeichnis.

Die Ersatzautomation bleibt ohne den bisherigen journalisierten Reparaturzusammenhang zurück.

Ein ähnliches Problem besteht bei bereits gespeicherter Ersatzvorbereitung mit Marker und Baseline, wenn die tatsächliche Anlage noch keine gespeicherte ID besitzt.

### Fix

Vor dem Abschluss einer Löschung bei abwesendem Agenten sämtliche Ersatzinformationen berücksichtigen:

- direkte und verschachtelte Ersatz-ID;
- Ersatzsnapshot;
- Erstellungsmarker;
- Baseline;
- geplanter beziehungsweise bestätigter Ersatzstatus.

Bei vorhandener oder unbestätigter Ersatzautomation das Journal und die Sicherung erhalten. Eine automatische Entfernung der Ersatzautomation erfordert einen vollständig geprüften und vorher journalisierten Löschschritt.

### Erforderliche Regressionstests

- Gültige `agents.json` ohne Zielagenten.
- Bestätigte Entfernung der Originalautomation.
- Vorhandene Ersatzautomation außerhalb von `automationDeletes`.
- Varianten mit passendem, fehlendem und falschem Marker.
- Verlorene Create-Antwort bei vorhandener Ersatzautomation.
- Ausgefallene Automationsliste.
- Bytegenauer Erhalt von Löschjournal und Sicherung über zwei Neustarts.

---

# 6. Warnungen

## 🟠 W147 – Der globale Markerabschluss kann weiterhin ungeprüfte oder widersprüchliche Fälle entfernen

**Bezug:** W145
**Datei:** `src/index.ts:732–745, 775–804, 832–856, 884–898, 4201–4208, 4211–4234, 8636–8648`

`finalizePendingSessionCreations()` überspringt nun Einträge mit `conflict === true`. Das verbessert den getesteten Normalfall.

Drei weitere Konstellationen bleiben offen.

### A. Fehlgeschlagene Speicherung des Konflikts

`markPendingSessionCreationConflict()` setzt das Konfliktmerkmal und stellt bei einem Schreibfehler den vorherigen Eintrag wieder her:

```ts
catch {
  pendingSessionCreations.set(entry.marker, previous);
}
```

Damit verliert auch der laufende Prozess das soeben erkannte Konfliktmerkmal.

Ein anschließender erfolgreicher unabhängiger Speichervorgang kann den Marker entfernen.

### B. Technisch unbekannter Hostzustand

Bei fehlgeschlagenem Get oder unbekannter Liste verwendet die Reconciliation teilweise lediglich `continue`.

Der Marker erhält kein schützendes Merkmal. Stimmt seine `foundSessionID` mit dem Agenten- oder Teamdatensatz überein, kann eine spätere Persistierung ihn beseitigen.

### C. Startup-Reihenfolge

`loadRecords()` und `reconcileDeletionIntents()` können bereits persistieren, bevor `reconcilePendingSessionCreations()` die geladenen Marker gegen den Host geprüft hat.

Auch hierbei kann der globale Abschluss einen noch ungeprüften Eintrag entfernen.

**Fix:** Marker ausschließlich anhand des konkret erfolgreich gespeicherten und bestätigten Vorgangs abschließen. Beim Laden vorhandene Marker bis zur abgeschlossenen Hostprüfung schützen. Ein erkanntes Konfliktmerkmal bei fehlgeschlagener Persistierung im Arbeitsspeicher erhalten und den Schreibfehler sichtbar melden.

**Regression:** Den W145-Test aus `tests/review21.test.ts:799–849` um fehlgeschlagenen Konflikt-Write, technischen Get-Fehler, unabhängige Teamspeicherung und eine vorher persistierende Startup-Recovery erweitern.

---

## 🟠 W148 – Technisch unbekannte Session-Kandidaten können übergangen oder beim Neustart vergessen werden

**Bezug:** W143, W144
**Datei:** `src/index.ts:832–878, 6650–6664, 6762–6795, 7356–7376, 7422–7455`

Die Kandidatenprüfung unterscheidet inzwischen zwischen `ok`, `foreign`, `missing` und `unknown`.

Das Merkmal `sawUnknown` wird jedoch nur ausgewertet, wenn kein Kandidat bestätigt wurde.

### Variante A: Ein bestätigter und ein unbekannter Kandidat

- Direkte Antwort nennt S1.
- Die Liste nennt S2 mit dem passenden Marker.
- Get für S1 gelingt.
- Get für S2 schlägt technisch fehl.

`verifiedIDs.size` beträgt eins. S1 wird übernommen, obwohl S2 ungeklärt bleibt.

### Variante B: Verlust der direkten Kandidaten-ID beim Neustart

Wenn die direkte Antwort S1 nennt, Get technisch fehlschlägt und die Liste keinen Treffer liefert, bleibt der Marker zunächst korrekt bestehen.

Die ID S1 wird in diesem Fall jedoch nicht als unbestätigter Kandidat dauerhaft gespeichert. `markPendingSessionCreationFound()` wird erst nach erfolgreicher Verifikation aufgerufen.

Liefert die Liste beim Neustart erneut keinen Treffer, kann die Reconciliation unter `src/index.ts:877` den Marker entfernen, ohne S1 erneut abzufragen.

**Fix:** Unbestätigte Kandidaten getrennt von bestätigten Eigentumsnachweisen dauerhaft speichern. Bei mehreren unterschiedlichen Kandidaten den unbekannten Zustand bis zur Klärung berücksichtigen. Keine unbestätigte ID für eine Löschung oder Eigentumsübernahme verwenden.

**Regression:** Beide Varianten für Agenten und Teams über zwei Neustarts prüfen, einschließlich ausbleibender Doppelanlage.

---

## 🟠 W149 – Fehlerhafte Cursorobjekte können weiterhin eine vollständige negative Markersuche vortäuschen

**Bezug:** W144
**Datei:** `src/index.ts:1401–1423, 1458–1471`

Die Prüfung auf `cursor: null` wurde ergänzt. Verschiedene ungültige Cursorobjekte werden weiterhin als reguläres Listenende akzeptiert.

Beispiele:

```ts
{ data: [], cursor: { next: null } }
```

```ts
{ data: [], cursor: { previous: 42 } }
```

Der Parser überspringt ein explizites `next: null` und validiert `previous` überhaupt nicht.

Der installierte Vertrag unter `node_modules/@opencode/protocol/dist/groups/session.js:102–110` definiert `next` und `previous` als optionale Cursorwerte.

Die Negativaussage `none` kann damit weiterhin auf einer beschädigten Host-Antwort beruhen und einen Session-Erstellungsmarker schließen.

**Fix:** Vor einer vollständigen Negativaussage sämtliche vorhandenen Cursorfelder gegen die unterstützte Vertragsform prüfen. Leere Cursorobjekte als reguläres Ende zulassen, unbrauchbare vorhandene Werte als `unknown` behandeln.

**Regression:** Die drei W144-Varianten unter `tests/review21.test.ts:738–764` um beschädigte Cursor-Unterfelder und entsprechende verschachtelte Antworten erweitern.

---

## 🟠 W150 – Direkt journalisierte Automations-IDs umgehen die Eindeutigkeitsprüfung mehrerer Marker-Treffer

**Bezug:** W143, K105
**Datei:** `src/index.ts:2853–2875, 2907–2926, 3263–3287, 3323–3352, 5468–5509, 5586–5596, 5636–5662`

Die neue Create-Prüfung berücksichtigt mehrere passende Automationen vor der Statusauswahl.

Die Recovery besitzt für direkt bekannte IDs weiterhin einen eigenen Weg.

Sobald eine direkte ID als gültig erkannt wird, wird die allgemeine Eindeutigkeitssuche nicht mehr durchlaufen.

Ein konkretes Beispiel:

- journalisierte Ersatzautomation A ist aktiv;
- Automation B ist pausiert;
- beide besitzen dieselbe Signatur und denselben Erstellungsmarker;
- beide liegen außerhalb der Baseline.

Die Lösch-Recovery akzeptiert A über die direkte ID und überspringt B anschließend wegen ihres pausierten Status.

Auch die Routine-Recovery kann eine direkt referenzierte Automation akzeptieren, ohne sämtliche weiteren passenden Marker-Treffer zu berücksichtigen.

**Fix:** Vor direkter Übernahme und vor Journalabschluss die Menge aller passenden neuen Marker-Treffer bestimmen. Erst bei eindeutigem Ergebnis die gespeicherte ID und den Status auswerten.

**Regression:** Den W143-Test auf direkte Routine- und Löschjournal-IDs mit `active + paused`, `active + done` sowie zwei aktiven Treffern erweitern.

---

## 🟠 W151 – Startup-Reconciliation bestätigt Session-Marker mit schwächeren Eigentumskriterien als die reguläre Erstellung

**Bezug:** W145, K103
**Datei:** `src/index.ts:845–850, 900–915, 1683–1704, 6659–6664, 7370–7376`

Die reguläre Session-Erstellung prüft unter anderem die Ressourcenzuordnung, Team- beziehungsweise Delegationsmetadaten und konkurrierende Referenzen.

Die Startup-Reconciliation verwendet dagegen lediglich einen Teil dieser Kriterien.

Bei Agenten genügen dort Marker und Agenten-ID. Bei Teams genügen Marker und Team-ID.

Eine Session mit richtiger Agenten-ID und richtigem Marker kann beispielsweise inzwischen gleichzeitig als Team- oder Delegationssession gekennzeichnet sein.

Die reguläre Eigentumsprüfung würde diese Session zurückweisen. Die Startup-Reconciliation kann den Marker bei passender Datensatzreferenz trotzdem abschließen.

**Fix:** Die gemeinsamen Eigentumsprüfungen auch beim Startup verwenden. Einen Marker erst schließen, wenn Ressourcentyp, Agent beziehungsweise Team, Eigentumsnachweise und konkurrierende Referenzen konsistent sind.

**Regression:** Richtiger Marker mit widersprüchlichen Team-, Delegations- oder Eigentumsinformationen; nach Neustart und unabhängiger Speicherung muss der Reparaturfall sichtbar bleiben.

---

# 7. Hinweise

## 🟡 H74 – Der neue verschachtelte K105-Test isoliert die ursprüngliche Parserlücke nicht

**Datei:** `tests/review21.test.ts:265–338`

Das Testjournal enthält gleichzeitig:

```ts
replacement: {
  automationId: nestedID,
  ...
},
replacementAutomationId: nestedID,
baselineAutomationIDs: [nestedID],
```

Bereits die alte Prüfung ausschließlich von `parsed.replacementAutomationId` hätte diesen Fall als Baseline-Konflikt erkannt.

Die ursprünglich beanstandete Variante bestand gerade darin, dass ausschließlich die verschachtelte ID vorhanden war.

Die Implementierung unter `src/index.ts:2383–2390` ist inzwischen korrekt erweitert. Der neue Test schützt diese Erweiterung noch nicht zuverlässig gegen eine spätere Regression.

**Fix:** `replacementAutomationId` im negativen Kontrollfall vollständig weglassen beziehungsweise separat auf `null` setzen. Zusätzlich einen positiven Fall mit ausschließlich verschachtelter ID außerhalb der Baseline und passendem Marker ergänzen.

---

## 🟡 H75 – Neustart-, Hostzustands- und Fehlerkontrollen bleiben unvollständig

**Dateien:** `tests/review17.test.ts:1402–1428`, `tests/review19.test.ts:432–451`, `tests/review20.test.ts:470–479, 611–647`, `tests/review21.test.ts:342–548, 979–1030`

### Positiv bestätigt

- **K101:** Der vollständige tatsächlich erzeugte Session-Datensatz wird nun für die abweichende angefragte ID zurückgegeben.
- **K90:** Die dritte Eigentümer-Write-Injektion besitzt ein eigenes Flag und eine passende Zählprüfung.
- **K103:** Fehlende IDs bei `saveTeam` und `removeTeam` sind ergänzt.
- **K104:** Fehlgeschlagene Agentenpersistierung bei archivierter Alt-Session ist ergänzt.
- **W135:** Ein Team-Doppelmarker mit gültiger direkter Antwort wird geprüft.
- **K107:** Tatsächliche Ersatzsession und Zielautomation werden über zwei Neustarts kontrolliert.

### Verbleibende Lücken

1. **K106-Startup:** Der vorbereitete Zustand unter `tests/review21.test.ts:359–416` enthält keine tatsächlich neu erzeugte Session mit entsprechendem `foundSessionID`. Der konkrete Prozessabbruch vor der Kompensation wird dadurch nur angenähert.
2. **K106-Startup:** Die Prüfung `not.toBe(false)` akzeptiert auch eine fehlende Routine. Zudem ist die Journalprüfung vom Vorhandensein eines Journals abhängig.
3. **K106-Routine-Save:** Der kombinierte Fehler bei der späteren Agentenpersistierung nach erfolgreicher neuer Automationsanlage ist für diesen Rollbackpfad nicht entsprechend abgedeckt.
4. **K107:** Nach den Neustarts wird `routine || session` akzeptiert. Ein alleiniger Session-Reparaturfall könnte den Verlust des Routine-Journals verdecken.
5. **K107:** Eigentümerdatei und konkreter Automationsmarker werden nach beiden Neustarts nicht erneut vollständig verglichen.
6. **K103:** Direkte Delegationsbereinigung und echte Startup-Lösch-Recovery mit fehlender beziehungsweise abweichender Get-ID fehlen weiterhin.
7. **K104:** Der ältere Neustarttest verwendet unter `tests/review20.test.ts:479` weiterhin `not.toBe(false)` für den persistierten Zustand.
8. **W137:** Der bestehende Baseline-Test prüft die erfolgreiche Kompensation. Der kombinierte Fehler bei der Ersatzsession-Bereinigung fehlt weiterhin.

### Fix

Für die kritischen Fehlerfälle jeweils ausdrücklich prüfen:

- `routine.enabled === true`;
- konkrete Automations-ID und Zielsession;
- vollständige erhaltene Host-Datensätze;
- Eigentümereinträge;
- Journaldatei und Transaktions-ID;
- tatsächliche Markerwerte;
- gesperrte Folge-RPCs;
- keine zusätzlichen Create- oder Delete-Aufrufe;
- zwei vollständige Neustarts aus dem jeweils letzten tatsächlichen Zustand.

Der neue Restart-Helfer unter `tests/review21.test.ts:69–103` bietet dafür eine geeignete Grundlage.

---

## 🟡 H76 – Dokumentation und Reviewstatus benötigen nach der Nachprüfung weitere Präzisierung

**Dateien:** `README.md:131–135`, `PLAN.md:215–228`, `STATUS.md:178–191`

Der allgemeine Reviewstatus wurde korrekt aktualisiert:

- Zwanzigstreview dokumentiert;
- Einundzwanzigstreview als ausstehend gekennzeichnet;
- keine vorzeitige Bootstrap-Freigabe;
- korrekte Testzahlen;
- Desktop-Klicktest und Hostprüfung weiterhin offen;
- Fortschritt im Plan mit `[~]` gekennzeichnet.

Einzelne fachliche Aussagen benötigen jedoch weitere Einschränkungen.

| Dokumentierte Aussage | Verbleibende Einschränkung |
|---|---|
| Widersprüchliche Herkunft bleibt offen | K108, K111 |
| Blockierte Ersatzsession erhält die bisherige Routine | K109 |
| Unbestätigte Automationsausgänge erhalten die Ersatzsession | K110 |
| Alle Marker-Treffer werden vor der Statusauswahl berücksichtigt | W150 |
| Vollständige Listen- und Cursorprüfung | W149 |
| Unbekannte Get-Ausgänge bleiben geschützt | W147, W148 |
| Widersprüchliche Marker überstehen unabhängige Speicherungen | W147, W151 |
| Vollständige Absicherung durch Review-21-Tests | H74, H75 |

**Fix:** Den neuen Bericht unter `docs/reviews/2026-12-23-einundzwanzigstreview.md` dokumentieren, K108–K111, W147–W151 und H74–H76 aufnehmen und die betroffenen Fortschrittsmarkierungen offen halten.

---

## 8. Weiterhin offene Host- und Desktop-Prüfungen

### W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: ⏳ Offen**

Die lokalen Schutzregeln und Tests ersetzen weiterhin keine Prüfung der tatsächlich laufenden OpenCode-Matcher.

Insbesondere bleibt die tatsächliche Behandlung geschützter Dateien und Verzeichnisse durch Read und Grep zu bestätigen.

Die betreffenden Regeln befinden sich unter anderem in `src/permissions.ts:70–168`.

Der installierte Automationsadapter und die Protokolltypen wurden berücksichtigt. Der tatsächliche Roundtrip des Automationsmarkers durch den laufenden Host wurde ebenfalls nicht unabhängig bestätigt.

### Manueller Desktop-Klicktest

| Bereich | Status |
|---|---|
| Panel erscheint nach Reload | ✅ Laut Auftraggeber bestätigt |
| Agenteneditor | ⏳ Offen |
| Chat und neuer Chat | ⏳ Offen |
| Frühere Chats | ⏳ Offen |
| Team-Board und Delegation | ⏳ Offen |
| Routinen | ⏳ Offen |
| Import und Export | ⏳ Offen |
| Dateioperationen | ⏳ Offen |

Die automatisierten GUI-Tests sind erfolgreich. Der vollständige manuelle Desktop-Durchlauf steht weiterhin aus.

---

## 9. Checkliste für das Zweiundzwanzigstreview

### Priorität 1 – Bootstrap-Blocker

- [ ] **K108:** Alte Automations-ID gegen ursprünglichen Routinen-Snapshot binden.
- [ ] **K108:** Widersprüchliche alte und neue ID-Darstellungen vor Host-Löschungen und Abschluss erkennen.
- [ ] **K109:** Während der Wiederherstellung neu entstehende offene Session-Erstellungsfälle strukturiert behandeln.
- [ ] **K109:** Startup-Recovery, beide Routine-Save-Rollbacks und `newChat` mit fehlender und archivierter Alt-Session prüfen.
- [ ] **K110:** Eigene Marker-Treffer vor vollständiger Signaturfilterung erfassen.
- [ ] **K110:** Tatsächlich vorhandene Automation mit verlorener Antwort und abweichender Signatur prüfen.
- [ ] **K111:** Ersatzautomationen auch bei abwesendem Agenten vor dem Löschen von Journal und Sicherung berücksichtigen.
- [ ] **K111:** Direkte, verschachtelte und noch unbekannte Ersatz-ID über Neustarts testen.

### Priorität 2 – Funktionale Korrekturen

- [ ] W147 – Markerabschluss an den tatsächlich bestätigten Vorgang binden.
- [ ] W147 – Fehlgeschlagene Konfliktpersistierung und Startup-Reihenfolge berücksichtigen.
- [ ] W148 – Technisch unbekannte Kandidaten dauerhaft erhalten.
- [ ] W149 – Cursor-Unterfelder vollständig validieren.
- [ ] W150 – Eindeutigkeit auch bei direkt journalisierten Automations-IDs prüfen.
- [ ] W151 – Einheitliche Eigentumsprüfung bei der Startup-Reconciliation.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

### Priorität 3 – Tests und Dokumentation

- [ ] Alle bisherigen 348 Tests erhalten.
- [ ] H74 – Ausschließlich verschachtelte Ersatz-ID isoliert prüfen.
- [ ] H75 – Prozessabbruch mit tatsächlich entstandener Ersatzsession simulieren.
- [ ] H75 – Routine-Journal und Session-Reparatur separat bestätigen.
- [ ] H75 – Eigentumsnachweise und vollständige Hostzustände über zwei Neustarts vergleichen.
- [ ] H75 – Delegationsbereinigung und Startup-Lösch-Recovery mit fehlerhaften Get-IDs ergänzen.
- [ ] H75 – Relevante RPC-Sperren kontrollieren.
- [ ] H76 – README, PLAN und STATUS aktualisieren.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-23-einundzwanzigstreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

## 10. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Bootstrap-Stand erfasst | ✅ |
| Keine zusätzlichen Arbeitsbaumänderungen | ✅ |
| Quality-Chain erfolgreich | ✅ |
| 348 Tests in 24 Dateien erfolgreich | ✅ |
| Bisherige 336 Tests zahlenmäßig erhalten | ✅ |
| Zwölf zusätzliche Review-21-Tests | ✅ |
| Projekt-Whitespace-Check erfolgreich | ✅ |
| Allgemeiner Git-Whitespace-Check | ✅ Laut Auftraggeber |
| Beide lokalen Gitleaks-Scans | ✅ Laut Auftraggeber |
| Produktionsabhängigkeiten-Audit | ✅ Laut Auftraggeber |
| Zwanzigstreview dokumentiert | ✅ |
| Sämtliche kritischen Findings geschlossen | ❌ |
| Vollständiger Desktop-Klicktest | ⏳ |
| Tatsächliche Read/Grep-Hostprüfung | ⏳ |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

**Gesamturteil: 🔴 Nachreview erforderlich.**

Die höchste Priorität haben K108 wegen der möglichen Löschung einer fremden Automation, K109 wegen der dauerhaften Deaktivierung einer bisherigen Routine, K110 wegen der möglichen Entfernung einer weiterhin benötigten Zielsession und K111 wegen des Verlusts von Reparaturjournal und Sicherung bei einer noch vorhandenen Ersatzautomation.

Ich habe keine Dateien geändert, keinen Commit erstellt, keinen Push durchgeführt und Gitleaks nicht selbst ausgeführt. Der abschließende Git-Status bestätigt weiterhin ausschließlich die 96 gestagten Dateien.
