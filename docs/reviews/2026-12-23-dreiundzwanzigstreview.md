# Dreiundzwanzigstreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** Repo-Reviewer `bot-repo-reviewer-0sxab`
**Referenz:** `docs/reviews/2026-12-23-zweiundzwanzigstreview.md`
**Gesamturteil: 🔴 Nachreview erforderlich – keine Bootstrap-Freigabe**

Die Quality-Chain ist erfolgreich. Alle 365 Tests bestehen. Die Korrekturen beheben mehrere konkrete Fehlerwege des Zweiundzwanzigstreviews. Bei der unabhängigen Prüfung weiterer Wiederherstellungszustände bleiben jedoch sicherheits- und datenrelevante Probleme bestehen.

| Schweregrad | Anzahl | Kennungen |
|---|---:|---|
| 🔴 Kritisch | 4 | K116–K119 |
| 🟠 Warnung | 4 | W157–W160 |
| 🟡 Hinweis | 3 | H80–H82 |
| Offene Host-Prüfung | 1 | W107 |

Die zusätzlichen Fehlerabläufe sind anhand der Implementierung und ihrer Kontrollflüsse nachvollzogen. Im Rahmen des ausschließlich lesenden Reviews habe ich keine zusätzlichen Regressionstests angelegt. Die neuen Findings sind daher statische Befunde; die ausgeführten Tests betreffen den vorhandenen Testbestand.

---

## 1. Geprüfter Stand

| Merkmal | Ergebnis |
|---|---|
| Repository | `~/Projekte/open-code-bots` |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 100 |
| Hinzugefügte Zeilen | 67.110 |
| Zusätzliche Arbeitsbaumänderungen | Keine |
| Zweiundzwanzigstreview gestagt | Ja |
| Neue Testdatei | `tests/review23.test.ts` |
| Neue Tests | 8 |
| Gesamte Tests | 365 in 26 Dateien |

### Identifikation des geprüften Indexstands

Da noch kein Commit existiert, dienen folgende Git-Blob-IDs zur Identifikation:

| Datei | Blob-ID |
|---|---|
| `src/index.ts` | `f89a8f0e4c58` |
| `tests/review23.test.ts` | `7b6f04114dd0` |
| `tests/review22.test.ts` | `627496f29a65` |
| `tests/review21.test.ts` | `1a83e2cc4ecf` |
| `tests/review20.test.ts` | `4beedde2f224` |
| `tests/harness.ts` | `632ba901e2b0` |
| `README.md` | `36c18513a108` |
| `PLAN.md` | `f753e4d68111` |
| `STATUS.md` | `4044a8b21e8c` |
| Zweiundzwanzigstreview | `c83ddf80039d` |

Der vollständige gestagte Bestand wurde erfasst. Die fachliche Detailprüfung konzentrierte sich auf die neuen Änderungen und die damit zusammenhängenden Routine-, Session-, Eigentums-, Lösch- und Wiederherstellungspfade.

Die überprüften Index-Blobs der bisherigen Review-20-, Review-21- und Review-22-Tests sowie des Test-Harness stimmen mit dem Zweiundzwanzigstreview überein.

---

## 2. Unabhängige Prüfungen

### 2.1 Quality-Chain

`npm run check` wurde unabhängig erfolgreich ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Erfolgreich, keine Warnungen ausgegeben |
| TypeScript Server und Tests | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Vitest 5.1.2 | ✅ 365/365 |
| Testdateien | ✅ 26/26 |
| Testdauer | 5,06 Sekunden |

Ein zweiter Lauf mit `npx vitest run --reporter=default` war ebenfalls erfolgreich:

- 365 bestandene Tests;
- 26 bestandene Testdateien;
- 5,08 Sekunden Laufzeit.

### 2.2 Erhalt der bisherigen Tests

| Testbereich | Zweiundzwanzigstreview | Aktuell |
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
| Review 21 | 12 | 12 |
| Review 22 | 9 | 9 |
| Review 23 | – | 8 |
| GUI | 20 | 20 |
| Sonstige Tests | 40 | 40 |
| **Gesamt** | **357** | **365** |

**Alle bisherigen 357 Tests sind zahlenmäßig erhalten.** Die Anzahl stimmt für jede einzelne Testdatei mit dem vorherigen Review überein.

Die Suche nach deaktivierten, exklusiven oder als ausstehend markierten Testdeklarationen ergab keine Treffer.

Ein vollständiger historischer Vergleich sämtlicher Assertions war mangels Commit-Historie und aufgrund der eingeschränkten Git-Berechtigungen nicht möglich.

### 2.3 Whitespace, Secret-Scans und Audit

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| `npm run check:whitespace` | ✅ 100 Textdateien, 0 Binärdateien übersprungen | Unabhängig ausgeführt |
| `git diff --staged --check` | ✅ Laut Auftraggeber sauber | Eigene Ausführung abgewiesen |
| Lokaler Gitleaks-Verzeichnisscan | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| Lokaler Gitleaks-Scan des Index | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| `npm audit --omit=dev --audit-level=high` | ✅ Laut Auftraggeber Exit 0 | Nicht unabhängig bestätigt |

Der allgemeine Git-Whitespace-Check wurde vom Berechtigungsprofil mit `permission.rejected` abgewiesen.

Der lesende Zugriff auf `/tmp/open-code-bots-review-24.raw.txt` wurde wegen der externen Verzeichnisberechtigung verweigert.

Gitleaks habe ich auf ausdrückliche Anweisung nicht ausgeführt.

Die Berechtigungsgrenzen entsprechen hinsichtlich des allgemeinen Git-Whitespace-Checks der Beschreibung in `AGENTS.md:31–38`.

---

## 3. Abgleich mit dem Zweiundzwanzigstreview

| Finding | Bewertung | Ergebnis der Nachprüfung |
|---|---|---|
| K112 | 🟢 Konkreter Fehler behoben | Fehlende, leere und typwidrige alte Snapshot-IDs werden berücksichtigt. Weiterer destruktiver Identitätspfad über `recoveredOldAutomationId`: K116. |
| K113 | 🟠 Teilweise bestätigt | Die beanstandete Baseline-/Kompensationskombination ist korrigiert. Die Kompensation innerhalb der Session-Erstellung bleibt problematisch: K117. |
| K114 | 🟠 Teilweise bestätigt | Eigene Marker mit abweichender Signatur oder unbestätigtem Status werden vor der regulären Startup-Recovery erkannt. Fehlende beziehungsweise falsche Marker bleiben problematisch: K118. |
| K115 | 🟠 Teilweise bestätigt | Snapshot-Prüfung und abschließende Wiederholung sind vorhanden. Zwischenzeitlich sichtbare Ersatzressourcen können weiterhin übergangen werden: K119. |
| W152 | 🟠 Teilweise bestätigt | Regulärer Routine-Save korrigiert. Separate `newChat`- und Recovery-Schreibpfade bleiben inkonsistent: W158, W160. |
| W153 | 🟢 Implementierung bestätigt | Markerprüfung erfolgt vor `finalState`. Der neue Test isoliert diese Korrektur allerdings nicht: H80. |
| W154 | 🟠 Teilweise bestätigt | Kandidaten-IDs werden gespeichert. Die Wiederherstellung prüft das gespeicherte `candidateIDs`-Array nicht vollständig: W157. |
| W155 | 🟢 Kern bestätigt | Die Zuordnungsprüfung verwendet die gespeicherten Session-Zuordnungen. Ein gezielter neuer Regressionstest fehlt. |
| W156 | 🟢 Kern bestätigt | Fehlende und abweichende Get-IDs gelten in beiden Create-Verifikatoren als technisch unbekannt. |
| H77 | 🟠 Teilweise bestätigt | Neue Varianten vorhanden, mehrere Tests können jedoch aus unabhängigen Gründen grün bleiben. |
| H78 | 🟠 Teilweise bestätigt | Zusätzliche Neustartprüfungen vorhanden. Eigentums-, Team-, Delegations- und RPC-Varianten bleiben offen. |
| H79 | 🟠 Teilweise bestätigt | Reviewstatus und Testzahlen aktualisiert. Aussagen zum konkreten Abdeckungsumfang sind weiterhin zu weit gefasst. |
| W107 | ⏳ Offen | Tatsächliche Read/Grep-Host-Semantik weiterhin ungeprüft. |

---

## 4. Bestätigte Verbesserungen

### K112 – Fehlende alte Snapshot-ID

**Datei:** `src/index.ts:4655–4682`

Die Prüfung der ursprünglichen Snapshot-Felder erfolgt vor der abschließenden Herkunftsbewertung.

Insbesondere ist jetzt folgende Kontrolle vorhanden:

```ts
if (
  topOldId &&
  !oldSnapshotId &&
  (oldRecord.routine?.enabled || rawOldId.present)
) {
  provenanceConflict = true;
}
```

Zusätzlich werden leere und typwidrige Snapshot-ID-Felder erkannt.

Der konkrete K112-Pfad mit aktiver alter Routine, fehlender Snapshot-ID und fremder oberster ID wird damit vor der Ausführung der Recovery zurückgestellt.

Die Aussagekraft des zugehörigen Regressionstests ist unter H80 eingeschränkt.

### K113 – Fehlgeschlagene Kompensation der Wiederherstellungssession

**Datei:** `src/index.ts:7988–8004`

Die Rückgabe von `compensateCreatedSession()` wird jetzt ausgewertet:

```ts
if (!compensation.ok || markerStillOpen) {
  throw sessionCreationRepairError(...);
}
```

Damit erreicht der im Zweiundzwanzigstreview beschriebene Fehler die strukturierte Reparaturbehandlung.

Die relevanten Aufrufer berücksichtigen diesen Fehlercode:

- Startup-Recovery: `6207–6217`;
- erster Routine-Save-Rollback: `8616–8625`;
- zweiter Routine-Save-Rollback: `8797–8807`;
- `newChat`: `9824–9839`.

Der neue Test unter `tests/review23.test.ts:229–314` erzeugt die konkrete Kombination aus fehlerhafter Automationsanlage, fehlgeschlagener Baseline, fehlgeschlagener Entfernung der Restore-Session und fehlgeschlagener Reparaturpersistierung.

### K114 und W153 – Markerklassifikation vor `finalState`

**Datei:** `src/index.ts:5690–5711, 7361–7390`

Die neue Funktion `classifyMarkerAutomations()` ermittelt zunächst sämtliche außerhalb der Baseline liegenden Automationen mit dem eigenen Marker.

Folgende Zustände führen zum Konflikt:

- mehrere eigene neue Ressourcen;
- eigene Ressource mit abweichender Signatur;
- mehrere passende Ressourcen;
- einzelne passende Ressource ohne bestätigten aktiven Status.

Die Prüfung erfolgt vor dem `finalState`-Abschluss.

Damit ist die zuvor beanstandete Reihenfolge korrigiert.

Allerdings verwendet die unmittelbare Create-Funktion unter `src/index.ts:7483–7522` weiterhin eine eigene Implementierung. Die beschriebene vollständige Zusammenführung der Klassifikation ist noch nicht erfolgt.

### K115 – Abwesender Agent mit unbestätigter Ersatzautomation

**Datei:** `src/index.ts:4059–4104, 4155–4175`

Die frühere vorzeitige Rückgabe nach einer erfolglosen Markersuche wurde entfernt.

Nun erfolgt auch bei vorhandenem Journalmarker eine Prüfung anhand von:

- Ersatzsession;
- Routinenkonfiguration;
- Automationsname;
- Prompt;
- Trigger.

Die Prüfung wird vor dem abschließenden Entfernen von Journal und Sicherung erneut ausgeführt.

Die beiden neuen Testvarianten unter `tests/review23.test.ts:373–436` bestätigen den Erhalt der Sicherung bei fehlendem und falschem Host-Marker.

### W152 – Reguläre Routine-Save-Zwischenstände

**Datei:** `src/index.ts:7937–7954`

`syncJournalWithRecord()` leitet die neue Snapshot-ID jetzt ausdrücklich aus dem Transaktionszustand ab:

```ts
if (newAutomationId !== undefined)
  tx.newAutomationId = newAutomationId;

const journalRoutineValue = cloneRoutine(record.routine);

if (journalRoutineValue)
  journalRoutineValue.automationId = tx.newAutomationId ?? null;
```

Dadurch wird die alte Automations-ID beim regulären Routine-Save vor der Entfernung der bisherigen Automation nicht erneut in den neuen Snapshot übernommen.

### W155 – Tatsächlich persistierte Session-Zuordnungen

**Datei:** `src/index.ts:599–600, 820–839, 1007–1016, 4417–4458, 5165–5169, 5623–5627`

Die beiden neuen Maps werden beim Laden der Daten und nach erfolgreichen Schreibvorgängen aktualisiert.

Ein fehlgeschlagener Schreibversuch erreicht die anschließende Aktualisierung der jeweiligen Map nicht.

Die Startup-Reconciliation verwendet nun:

```ts
persistedAgentSessions.get(entry.targetId) === found
```

beziehungsweise:

```ts
persistedTeamSessions.get(entry.targetId) === found
```

Damit ist der konkrete W155-Fehlerweg einer ausschließlich im Arbeitsspeicher übernommenen Session korrigiert.

Bei ausbleibender Zuordnung kann weiterhin ein dauerhaft gespeicherter Session-Reparaturfall die Vormerkung übernehmen. Das entspricht dem vorgesehenen Reparaturverfahren.

### W156 – Unbrauchbare Get-Antworten

**Datei:** `src/index.ts:6948–6967, 7710–7729`

Beide Create-Verifikatoren behandeln Fehler aus `readSessionInfoForOwnership()` jetzt als `"unknown"`.

Der frühere meldungstextabhängige Sonderfall für fehlende oder abweichende IDs ist entfernt.

Der neue Test unter `tests/review23.test.ts:604–642` bestätigt den offenen Marker für beide Varianten beim Agenten.

Der bisherige K101-Positivfall unter `tests/review19.test.ts:414–453` besteht weiterhin.

---

# 5. Kritische Findings

## 🔴 K116 – Eine widersprüchliche Wiederherstellungs-ID kann weiterhin eine fremde Automation löschen

**Bezug:** K112, W141
**Datei:** `src/index.ts:4647–4682, 5883–5913, 5918–5938, 6013–6027, 6329–6346`

### Problem

Der Parser prüft die alte und neue Automations-ID gegen ihre jeweiligen Snapshots. Die zusätzliche `recoveredOldAutomationId` wird hingegen nur teilweise in diese Konsistenzprüfung einbezogen.

Insbesondere fehlt eine Kontrolle, ob eine gesetzte Wiederherstellungs-ID zu einem tatsächlich beschriebenen Wiederherstellungszustand gehört.

Die regulären Wiederherstellungspfade schreiben zusammengehörige Identitäten:

```ts
journal.recoveredOldAutomationId = oldID;
journal.newAutomationId = oldID;
journal.newRecord = {
  ...restoredSnapshot,
  routine: {
    ...attachRoutineAutomation(...),
    enabled: true,
  },
};
```

Siehe `src/index.ts:6268–6277` sowie `8072–8078`.

Der Parser akzeptiert dagegen auch eine isolierte Wiederherstellungs-ID bei einer Transaktion, deren neuer Zustand überhaupt keine aktive Routine enthält.

### Konkreter Fehlerablauf

1. Die ursprüngliche aktive Routine besitzt die ID A.
2. Alter Snapshot und `oldAutomationId` stimmen korrekt auf A überein.
3. Der neue Snapshot beschreibt eine gelöschte Routine.
4. `newAutomationId` ist `null`.
5. Ein beschädigtes Feld `recoveredOldAutomationId` verweist auf B.
6. B ist eine unabhängige Automation mit identischem Namen, Trigger, Prompt und derselben eigenen Zielsession.
7. Das Journal enthält für diesen Entfernungsvorgang keinen Create-Marker und keine Baseline.
8. Der Parser erkennt keinen Herkunftskonflikt.
9. Die Recovery untersucht B zuerst:

```ts
for (const oldID of [restoredOldId, oldAutomationId]) {
```

10. `validateJournalAutomation()` bestätigt B anhand der Konfiguration und des Session-Eigentums.
11. B wird anschließend in `leftovers` oder `toDelete` aufgenommen.
12. `deleteAutomation(B)` entfernt die unabhängige Automation.

Das gilt sowohl beim bereits gespeicherten neuen Zustand als auch beim Rollforward aus dem alten Zustand.

### Fix

- `recoveredOldAutomationId` in die phasenabhängige Identitätsprüfung aufnehmen.
- Eine isolierte Wiederherstellungs-ID bei deaktivierter oder entfernter neuer Routine zurückstellen.
- Für regulär erzeugte Wiederherstellungszustände die Übereinstimmung von Wiederherstellungs-ID, neuer ID und neuem Routinen-Snapshot verlangen.
- Abweichende Legacy-Zustände nur mit einem eigenständigen, eindeutigen Herkunftsnachweis akzeptieren.
- Vor der ersten Host-Löschung sämtliche zu löschenden Identitäten gemeinsam validieren.

### Erforderliche Regressionstests

- Alter Snapshot A, oberste alte ID A, Wiederherstellungs-ID B.
- Neuer Zustand ohne Routine.
- Neuer Zustand mit deaktivierter Routine.
- Bereits gespeicherter neuer Zustand und noch gespeicherter alter Zustand.
- Gleich konfigurierte unabhängige Automation B.
- Positive Kontrolle mit tatsächlich konsistentem Wiederherstellungszustand.

Über zwei Neustarts müssen B, Journal und ursprüngliche Host-Konfiguration unverändert bleiben. Es darf kein Löschaufruf für B erfolgen.

---

## 🔴 K117 – Ein erfolgreich gespeicherter Session-Reparaturfall kann die alte Routine weiterhin dauerhaft deaktivieren

**Bezug:** K113, K109
**Datei:** `src/index.ts:849–871, 7818–7850, 7895–7924, 7973–8005, 8616–8654, 8797–8836, 9824–9847`

### Problem

Die neue K113-Kontrolle setzt voraus, dass `ensureSession(temp, false)` die erzeugte Session erfolgreich zurückgegeben hat.

Erst danach wird `createdSession` gesetzt:

```ts
const sessionID = await ensureSession(temp, false);

if (sessionID !== sessionBefore)
  createdSession = sessionID;
```

Ein Fehler beim Schreiben des Eigentumsnachweises wird bereits innerhalb von `createFreshSession()` behandelt.

Dort kann die Kompensation fehlschlagen, während die Reparaturdatei erfolgreich geschrieben wird.

`compensateCreatedSession()` entfernt in diesem Fall die Erstellungsmarkierung:

```ts
if (repairID)
  await clearPendingSessionCreationsForSession(sessionID);
```

Anschließend entscheidet `createFreshSession()` ausschließlich anhand des noch vorhandenen Markers über den strukturierten Fehler:

```ts
if (pendingSessionCreations.has(createMarker))
  throw sessionCreationRepairError(msg);

throw new Error(msg);
```

Der offene, erfolgreich gespeicherte Session-Reparaturfall geht damit bei der Fehlerklassifikation verloren.

### Konkreter Fehlerablauf

1. Die bisherige aktive Routine besitzt eine archivierte Session.
2. Die bisherige Automation wird entfernt.
3. Die neue Automationsanlage schlägt fehl.
4. Die erste neue Session wird erfolgreich kompensiert.
5. Die Wiederherstellung erzeugt eine weitere Session S.
6. Das Schreiben von `session-owners.json` für S schlägt fehl.
7. Die Entfernung von S beim Host schlägt ebenfalls fehl.
8. Das Schreiben von `session-repairs.json` gelingt.
9. Die Erstellungsmarkierung wird entfernt.
10. `createFreshSession()` wirft einen gewöhnlichen Fehler.
11. `recreateOldRoutineAutomation()` hat `createdSession` noch nicht gesetzt und erreicht seine neue K113-Kompensationskontrolle nicht.
12. Der aufrufende Rollback persistiert eine deaktivierte Routine und kann das Routine-Journal schließen.

Die Session S und ihr Reparaturfall bleiben bestehen. Die vorherige aktive Routinenkonfiguration kann dauerhaft verloren gehen.

Ein verwandter Fehlerweg existiert bei einem erfolgreich protokollierten Eigentumskonflikt unter `src/index.ts:7823–7834`.

### Fix

Den strukturierten Reparaturzustand unmittelbar aus dem Ergebnis von Eigentumsprüfung und Kompensation ableiten.

Insbesondere muss eine nicht bestätigte Session-Entfernung auch bei erfolgreich gespeicherter Reparatur den Rollback über den offenen Reparaturzustand informieren.

Eine mögliche zentrale Bedingung ist:

```ts
if (
  !compensation.ok ||
  pendingSessionCreations.has(createMarker)
) {
  throw sessionCreationRepairError(msg);
}
```

Eigentumskonflikte mit bestehender Host-Session entsprechend behandeln.

### Erforderliche Regressionstests

Den neuen K113-Test um folgende Kombination ergänzen:

- erfolgreiche Erstellung der Wiederherstellungssession;
- gezielt fehlgeschlagener Eigentümer-Write für diese Session;
- fehlgeschlagene Host-Entfernung;
- **erfolgreiche** Reparaturpersistierung;
- bestätigtes Entfernen des Erstellungsmarkers;
- weiterhin aktive alte Routinenkonfiguration;
- dauerhaft vorhandenes Routine-Journal;
- separat vorhandener Session-Reparaturfall;
- zwei Neustarts ohne Doppelanlage.

Dieselbe Kombination für Startup-Recovery und `newChat` prüfen.

---

## 🔴 K118 – Startup-Recovery kann bei einem fehlenden oder falschen Host-Marker eine zweite Automation anlegen

**Bezug:** K114, K110
**Datei:** `src/index.ts:5690–5709, 5941–5998, 6094–6116, 6173–6200, 6435–6439, 7361–7390, 7483–7522`

### Problem

Die neue Markerklassifikation schützt eigene Marker-Treffer mit unpassender Signatur.

Eine neue, vollständig passend konfigurierte Automation mit fehlendem oder falschem Marker wird von dieser Funktion jedoch vollständig ausgeblendet:

```ts
const ownMarkedNew = data.filter((item) => {
  const id = automationIDOf(item);

  return !!id &&
    !baseline.has(id) &&
    !!marker &&
    automationCreateMarkerOf(item) === marker;
});
```

Bei null eigenen Marker-Treffern ist `conflict` grundsätzlich `false`.

Die unmittelbare Create-Funktion besitzt eine zusätzliche Kontrolle:

```ts
const unverifiedNewMatches = listedAfter.filter(
  (item) =>
    automationCreateMarkerOf(item) !== createMarker &&
    isMatchingRoutine(item),
);
```

Bei einem solchen Treffer wird dort der Ausgang der Anlage als unbestätigt behandelt.

Diese zusätzliche Kontrolle fehlt in der Startup-Recovery.

### Konkreter Fehlerablauf

1. Der Agent besitzt eine aktive alte Routine.
2. Die alte Automation wird entfernt.
3. Eine neue Routinenkonfiguration wird mit Baseline und Marker M journalisiert.
4. Der Host legt die neue Automation A an.
5. A besitzt die erwartete Signatur, Zielsession und den aktiven Status. Der Host-Marker fehlt oder weicht ab.
6. Der Prozess endet vor dem Speichern der tatsächlichen ID beziehungsweise vor der Fehlerbehandlung.
7. Beim Neustart findet `classifyMarkerAutomations()` keine eigene Ressource und meldet keinen Konflikt.
8. Die nachfolgenden Markersuchen finden A ebenfalls nicht.
9. Die bisherige Automation fehlt weiterhin.
10. Die Recovery erreicht `recreateOldRoutineAutomation()`.
11. Die alte Routine wird erneut angelegt.
12. A verbleibt zusätzlich beim Host.

Der Kontrollfluss ist insbesondere bei einer weiterhin verwendbaren ursprünglichen Session und einem reinen Routinenwechsel ohne weitere Konfigurationsänderungen erreichbar.

Bei einem neu angelegten Agenten kann der Pfad unter `src/index.ts:6435–6439` stattdessen das Journal entfernen, obwohl eine passende neue Automation existiert.

### Fix

Die Klassifikation tatsächlich gemeinsam für Create und Recovery verwenden.

Dabei getrennt ermitteln:

1. Ressourcen innerhalb der Baseline;
2. neue Ressourcen mit dem eigenen Marker;
3. neue passende Ressourcen ohne bestätigten eigenen Marker;
4. Widersprüche zwischen einer gespeicherten ID und einem eindeutig markierten Treffer.

Neue passende Ressourcen ohne gesicherten Herkunftsnachweis müssen eine weitere Anlage und den Abschluss des Journals verhindern.

Eine bereits journalisierte neue ID, die von einem einzelnen tatsächlich vorhandenen eigenen Marker-Treffer abweicht, muss ebenfalls explizit als Konflikt gelten.

### Erforderliche Regressionstests

Jeweils einen Prozessabbruch vor der ID-Persistierung erzeugen:

- fehlender Host-Marker;
- falscher Host-Marker;
- passender eigener Marker mit abweichender gespeicherter ID;
- vorhandener Agent mit alter aktiver Routine;
- neu angelegter Agent mit `createdRecord`.

Über zwei Neustarts sind zu bestätigen:

- keine weitere Automation;
- keine Entfernung der vorhandenen Automation;
- unveränderte Zielsession;
- weiterhin vorhandenes Journal;
- konkrete Reparatur-ID;
- gesperrte Folge-RPCs.

---

## 🔴 K119 – Zwischenzeitlich sichtbare Ersatzautomationen können trotz erneuter Abschlussprüfung übergangen werden

**Bezug:** K115
**Datei:** `src/index.ts:1963–1971, 3086–3122, 3134–3185, 3296–3348, 4059–4104, 4164–4175`

### Problem

Die zusätzliche abschließende Prüfung ist vorhanden. Die verschiedenen Automationslisten innerhalb desselben Löschabgleichs werden jedoch weiterhin unabhängig voneinander bewertet.

Bei einem abwesenden Agenten können folgende vier Abrufe stattfinden:

| Abruf | Stelle | Zweck |
|---|---|---|
| 1 | `4070` über `4164` | Prüfung offener Ersatzressourcen |
| 2 | `3103` | Vorprüfung der Löschschritte |
| 3 | `3296` | Ausführung und Bestätigung der Löschschritte |
| 4 | `4070` über `4171` | Abschließende Ersatzprüfung |

Die mittleren beiden Abrufe überprüfen primär die ausdrücklich in `automationDeletes` genannten Ressourcen.

Die allgemeine Ersatzlogik innerhalb von `reconcileDeletionExternalSteps()` ist weiterhin an `targetState === "present"` gebunden.

### Konkreter Fehlerablauf

Ein gültiges Löschjournal enthält:

- einen abwesenden Agenten;
- eine bestätigte Entfernung der früheren Automation A;
- einen geplanten Ersatz;
- eine Ersatzsession;
- eine Baseline;
- einen Erstellungsmarker;
- eine verlorene Create-Antwort ohne gespeicherte Ersatz-ID.

Die Host-Listen liefern:

| Abruf | Sichtbare Automationen |
|---|---|
| 1 | Keine |
| 2 | Ersatzautomation B mit eigenem Marker |
| 3 | Ersatzautomation B mit eigenem Marker |
| 4 | Keine |

Die erste Prüfung lässt die Verarbeitung zu.

Die beiden mittleren Prüfungen sehen B, berücksichtigen sie jedoch beim Abgleich des Löschschritts für A nicht.

Die letzte Prüfung sieht B vorübergehend nicht mehr. Der Vorgang kann anschließend `clearDeletionIntent()` erreichen.

Dort werden Sicherungsverzeichnis und Journal entfernt.

Die widersprüchlichen Host-Antworten aus demselben Wiederherstellungsvorgang sind damit verloren.

Bei noch geplanten Session-Löschungen kommt hinzu, dass `ctx.session.remove()` unter Zeile 3176 bereits vor der abschließenden Ersatzprüfung ausgeführt werden kann.

### Fix

- Ersatznachweise aus sämtlichen relevanten Listenabrufen eines Löschabgleichs berücksichtigen.
- Einen bereits beobachteten Ersatzkonflikt für die Dauer dieses Abgleichs beibehalten.
- Die Ersatzklassifikation auch in die Vorprüfung und die Ausführung der Löschschritte aufnehmen.
- Vor destruktiven Session-Operationen die bekannte Ersatzbeziehung berücksichtigen.
- Bei widersprüchlichen Host-Antworten Journal und Sicherung erhalten.

### Erforderliche Regressionstests

Mindestens folgende Listenfolgen prüfen:

- `[] → [B] → [B] → []`;
- `[] → [] → [B] → []`;
- `[] → [] → [] → [B]`;
- technisch fehlgeschlagene Zwischenabfrage;
- dauerhaft bestätigte Abwesenheit als positive Kontrolle.

Für alle Konfliktvarianten müssen die Sicherung, das Journal, B und deren noch vorhandene Zielsession erhalten bleiben.

---

# 6. Warnungen

## 🟠 W157 – Gespeicherte Session-Kandidaten werden beim Neustart nicht vollständig überprüft

**Bezug:** W154
**Datei:** `src/index.ts:694–701, 759–770, 874–935, 954–1038, 1570–1571, 7060–7089, 7769–7799`

### Problem

Die neue Kandidatenverwaltung speichert bestätigte IDs in `candidateIDs`.

Die Startup-Reconciliation liest diese IDs in ein Set:

```ts
const preservedCandidates = new Set<string>(
  entry.candidateIDs ?? [],
);
```

Die nachfolgende Get-Prüfung iteriert jedoch ausschließlich über:

```ts
for (const candidateID of unknownCandidates) {
```

Die bereits bestätigten `candidateIDs` werden nicht erneut einzeln überprüft.

Auch ihre Anzahl fließt nicht grundsätzlich in die spätere Konfliktentscheidung ein.

### Variante A – Zwei bestätigte Kandidaten, später leere Liste

1. Create nennt S1.
2. Die Marker-Liste nennt S2.
3. Beide Sessions werden durch Get bestätigt.
4. Beide IDs werden gespeichert.
5. Die Erstellung wird wegen Mehrdeutigkeit abgebrochen.
6. `foundSessionID` ist noch nicht gesetzt.
7. Beim Neustart liefert die Liste vorübergehend keinen Marker-Treffer.
8. Keine der gespeicherten bestätigten Kandidaten-IDs wird per Get abgefragt.
9. Unter Zeile 983 kann die Vormerkung entfernt werden.

Beide Sessions können weiterhin existieren.

### Variante B – Bestätigtes S1 und zunächst unbekanntes S2

Die neue W154-Prüfung speichert beide Kandidaten.

Beim Neustart wird S2 erfolgreich bestätigt und als `foundSessionID` eingetragen. S1 bleibt lediglich im `candidateIDs`-Array.

Liefert die aktuelle Liste ausschließlich S2, kann S2 einem Reparaturfall zugeordnet und die gesamte Vormerkung anschließend entfernt werden. Die noch vorhandene S1 bleibt ungeprüft.

### Variante C – Mehrere direkte Marker-Treffer

`findCreatedSessionByMarkerDetailed()` liefert bei mehreren Treffern lediglich:

```ts
return { state: "ambiguous" };
```

Die bereits gefundenen konkreten IDs werden nicht zurückgegeben.

Die Agenten- und Team-Create-Pfade brechen unmittelbar ab, bevor sie diese IDs dauerhaft erfassen können.

### Fix

Die Wiederherstellung muss die Vereinigungsmenge aus folgenden Informationen betrachten:

- `candidateIDs`;
- `unknownCandidateIDs`;
- `foundSessionID`;
- sämtlichen aktuell ermittelten Marker-Treffern.

Jede bekannte ID muss einzeln geprüft werden. Der Marker darf erst geschlossen werden, wenn sämtliche relevanten Kandidaten eindeutig geklärt sind.

Bei mehreren weiterhin bestätigten Kandidaten muss die Vormerkung offen bleiben oder jeder Kandidat einen eigenen dauerhaften Reparaturnachweis erhalten.

### Regression

Die bestehenden W154-Tests mit wechselnder Listen-Sichtbarkeit und separat kontrollierbaren Get-Antworten für Agenten und Teams wiederholen.

Insbesondere müssen die Kandidaten auch dann erhalten bleiben, wenn die Liste beim Neustart nur einen oder keinen Treffer enthält.

---

## 🟠 W158 – `newChat` erzeugt weiterhin einen widersprüchlichen Journal-Zwischenstand

**Bezug:** W152
**Datei:** `src/index.ts:4677–4678, 7937–7954, 9761–9765, 9824–9833`

Der reguläre Routine-Save verwendet die korrigierte Funktion `syncJournalWithRecord()`.

`newChat` besitzt weiterhin eine eigene Funktion:

```ts
const updateTx = (newAutomationID?: string | null) => {
  tx.newRecord = {
    ...sessionSnapshot(record),
    routine: cloneRoutine(record.routine),
    name: record.name,
  };

  if (newAutomationID !== undefined)
    tx.newAutomationId = newAutomationID;

  refreshJournalFinalState(tx, record);
};
```

Im offenen Reparaturpfad wird zunächst die ursprüngliche Routine einschließlich ihrer alten Automations-ID zurückgesetzt:

```ts
setRoutine(routineBefore);
applySessionSnapshot(record, before);
updateTx(null);
tx.incompleteConfig = true;
await writeRoutineJournal(tx);
```

Damit entsteht erneut:

```ts
newRecord.routine.automationId = oldAutomationID
newAutomationId = null
```

Der Parser klassifiziert diesen Zustand unter Zeile 4678 als Herkunftskonflikt.

Der Vorgang soll in dieser Situation zwar ohnehin offen bleiben. Das selbst erzeugte widersprüchliche Journal erschwert jedoch die spätere eindeutige Wiederherstellung und vermischt einen Reparaturfall mit einer vermeintlichen Beschädigung.

**Fix:** Auch `newChat` über dieselbe phasenabhängige Synchronisationsfunktion führen. Die alte Identität im alten Snapshot aufbewahren und die neue Snapshot-ID aus `tx.newAutomationId` ableiten.

**Regression:** Den vorhandenen K104- beziehungsweise K113-Fehlerfall beim `newChat`-Rollback um die Prüfung sämtlicher tatsächlich geschriebenen Journalzustände ergänzen.

---

## 🟠 W159 – Lösch-Recovery mit vorhandenem Agenten berücksichtigt eigene Marker mit abweichender Signatur unvollständig

**Bezug:** K114, W150
**Datei:** `src/index.ts:2970–3065, 3400–3520, 3558–3584`

Die neue Funktion `classifyMarkerAutomations()` wird im Routine-Startup verwendet.

Die Wiederherstellung eines Löschvorgangs bei weiterhin vorhandenem Agenten verwendet dagegen weiterhin eigene Filter.

Dort werden Marker-Treffer bereits bei der Ermittlung nach Signatur eingeschränkt:

```ts
automationCreateMarkerOf(item) ===
  intent.automationCreateMarker &&
automationMatchesRoutine(...)
```

Der anschließende allgemeine Konfliktabgleich überspringt pausierte Automationen.

### Erreichbare Konstellation

- Die ursprüngliche Automation wurde bestätigt entfernt.
- Eine Ersatzanlage ist mit Marker M vorgemerkt.
- Die Create-Antwort ging verloren.
- Der Host besitzt eine pausierte Automation mit Marker M und abweichendem Namen.
- Die Ersatzsession gehört weiterhin zum Agenten.

Die Signatursuche findet keinen passenden Treffer. Der allgemeine Konfliktabgleich überspringt die pausierte Automation.

Damit kann die Wiederherstellung unter Zeile 3560 erneut eine Automation anlegen.

Auch ein aktiver direkter Treffer zusammen mit einer zweiten pausierten, abweichend signierten Ressource desselben Markers kann die bisherige Mehrfachtrefferprüfung umgehen.

**Fix:** Die gemeinsame Markerklassifikation auch vor der Lösch-Vorprüfung und vor der tatsächlichen Ersatzanlage verwenden. Eigene Marker-Ressourcen müssen vor der allgemeinen Klassifikation pausierter Fremdressourcen vollständig berücksichtigt werden.

**Regression:** Den bestehenden W150-Test unter `tests/review22.test.ts:600–673` um eine pausierte eigene Automation mit abweichendem Namen, Prompt und Ziel sowie um eine verlorene Ersatz-ID ergänzen.

---

## 🟠 W160 – Die Startup-Übernahme einer gefundenen Automation schreibt weiterhin einen unvollständigen neuen Snapshot

**Bezug:** W152
**Datei:** `src/index.ts:5980–5989, 6000–6003, 6039–6043, 6078–6092, 6637–6647`

Bei einer nach einem Prozessabbruch wiedergefundenen Ersatzautomation setzt die Recovery:

```ts
liveNew = match.item;
journal.newAutomationId = automationIDOf(match.item);

await writeRoutineJournal(journal);
```

Die zugehörige `journal.newRecord.routine.automationId` bleibt dabei auf dem vorherigen Stand, typischerweise `null`.

Auch vor der anschließenden Übernahme unter Zeile 6078 wird ausschließlich die oberste ID aktualisiert.

### Fehlerablauf

1. Das ursprüngliche Journal enthält einen Marker und noch keine neue ID.
2. Die Startup-Recovery findet die tatsächlich erzeugte Automation A.
3. Die Recovery schreibt `newAutomationId: A`.
4. `newRecord.routine.automationId` bleibt `null`.
5. Die Recovery übernimmt A in den Agentendatensatz.
6. `agents.json` wird erfolgreich gespeichert.
7. Der Prozess endet vor dem erfolgreichen Journalabschluss.
8. Beim nächsten Neustart stimmt der Agentendatensatz wegen seiner ID A nicht mit dem unvollständigen neuen Snapshot überein.
9. Auch der alte Snapshot stimmt nicht mehr.
10. Die Recovery stellt den Vorgang als ungeklärten Zustand zurück.

Bei einem veralteten `finalState` kann der alternative Abschlussweg diesen Zustand ebenfalls nicht bestätigen.

**Fix:** Bei der Übernahme einer tatsächlich gefundenen Automation vor dem Journal-Write alle zusammengehörigen neuen Felder aktualisieren, insbesondere Automations-ID, bestätigten Automationsnamen und den verifizierbaren Endzustand.

**Regression:** Einen Neustart nach erfolgreicher Agentenpersistierung, aber vor dem Abschluss eines zuvor per Marker wiedergefundenen Ersatzes simulieren. Beim folgenden Start muss die korrekte Zuordnung ohne weitere Anlage abgeschlossen werden können.

---

# 7. Hinweise

## 🟡 H80 – Mehrere neue Regressionstests können aus unabhängigen Gründen grün bleiben

**Datei:** `tests/review23.test.ts:173–227, 316–371, 440–553`

### K112 – Persistierter Agent stimmt nicht mit dem neuen Snapshot überein

Unter Zeile 187 wird Folgendes erzeugt:

```ts
const persistedNew = {
  ...record,
  routine: null,
  sessionID: null,
  sessionDirectory: null,
};
```

Der neue Journal-Snapshot unter Zeile 200 enthält dagegen weiterhin die ursprüngliche Session:

```ts
newRecord: {
  ...snap,
  routine: null,
  name: "K112",
},
```

`recordMatchesJournalState()` vergleicht ausdrücklich Session-ID und Session-Verzeichnis.

Damit ist der persistierte Agent weder der gesuchte alte noch der gesuchte neue Zustand.

Auch ohne die neue K112-Prüfung könnte die Recovery unter `src/index.ts:6039–6043` das Journal wegen des abweichenden Datensatzes zurückstellen.

Die Prüfung der ausbleibenden Löschung isoliert deshalb den ursprünglichen Fehler nicht.

Zusätzlich fehlt die leere Snapshot-ID als eigene Testvariante.

**Fix:** Persistierten Agenten und neuen Snapshot vollständig aufeinander abstimmen. Eine positive Kontrolle mit konsistenter alter ID ergänzen, bei der die erwartete Bereinigung tatsächlich stattfindet.

### K114 – Keine aktive alte Routine im Ausgangszustand

Unter `tests/review23.test.ts:340–343` wird gesetzt:

```ts
oldRecord: {
  ...snap,
  routine: null,
  name: "K114",
},
oldAutomationId: oldAuto,
```

Auch der persistierte Agent wird unter Zeile 352 mit `routine: null` angelegt.

Damit fehlt genau jene aktive alte Routine, deren Wiederherstellung ursprünglich die Doppelanlage auslösen konnte.

Bei nicht gefundener neuer Automation würde die bestehende Recovery bereits unter `src/index.ts:6323–6326` den Vorgang offen lassen.

Der Test weist somit die Verhinderung einer zusätzlichen Wiederherstellungsanlage nicht isoliert nach.

**Fix:** Einen tatsächlich vorhandenen alten Agentendatensatz mit aktiver Routine und inzwischen entfernter Host-Automation verwenden. Eine positive Gegenprobe ohne Konflikt sollte die vorgesehene Wiederherstellung erreichen.

### W152 – Neustartprüfung kontrolliert keinen fachlichen Endzustand

Unter `tests/review23.test.ts:473–489` wird der erste Zwischenstand mit `newAutomationId === null` ausgewählt.

Für den Neustart werden die Host-Ressourcen nach Abschluss des gesamten erfolgreichen Saves verwendet.

Abschließend wird lediglich geprüft:

```ts
await expect(h2.rpc("list")).resolves.toBeTruthy();
```

Auch ein offener Herkunftskonflikt oder eine unbeabsichtigte zusätzliche Automation kann diese Assertion erfüllen.

**Fix:** Den Host-Zustand zu jedem erfassten Journalzeitpunkt separat sichern. Beim Neustart konkrete Automations-IDs, Reparaturen, persistierte Agentendaten und ausgebliebene Host-Aufrufe prüfen.

### W153 – Ungültiger Memory-Hash verhindert einen isolierten `finalState`-Nachweis

Unter `tests/review23.test.ts:528–530` ist der Memory-Hash fest eingetragen:

```ts
memoryHash:
  "44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a"
```

Der Neustart erhält unter Zeilen 534–538 keine Memory-Datei.

`readMemory()` liefert bei fehlender Datei den leeren String, siehe `src/index.ts:5347–5349`.

`hashText()` verwendet SHA-256 über den tatsächlichen UTF-8-Text, siehe `src/index.ts:321–323`.

Der eingetragene Wert stimmt mit dem Hash des leeren Strings nicht überein.

Damit würde die bisherige `finalState`-Prüfung bereits wegen des falschen Memory-Hashes scheitern. Der neue Test könnte auch ohne die vorgezogene Markerprüfung erfolgreich bleiben.

**Fix:** Den Hash wie im bestehenden W141-Test unter `tests/review21.test.ts:628–632` aus dem tatsächlichen Memory-Inhalt berechnen.

Zusätzlich eine positive Kontrolle mit identischem Journal und ausschließlich der direkten aktiven Automation durchführen. Nur in dieser Kontrolle darf das Journal abgeschlossen werden.

---

## 🟡 H81 – Die Neustart-, Eigentums- und RPC-Checkliste H78 bleibt teilweise offen

**Dateien:** `tests/review23.test.ts:229–642`, `tests/review20.test.ts`, `tests/review21.test.ts`, `tests/review22.test.ts`

### Bestätigte Verbesserungen

- Acht neue Regressionstests sind vorhanden.
- K113 kombiniert die drei konkret beanstandeten Fehler.
- K113 prüft die aktive Routine über zwei Neustarts.
- K114 prüft abweichenden Namen, Prompt und Trigger.
- K115 prüft fehlenden und falschen Host-Marker.
- W152 erfasst tatsächlich geschriebene Journaldateien.
- W154 prüft zwei Kandidaten über zwei Neustarts.
- W156 prüft fehlende und abweichende Get-IDs.

### Verbleibende Lücken

| Bereich | Fehlender Nachweis |
|---|---|
| K112 | Vollständig passender bereits persistierter neuer Zustand, leere ID, positive Bereinigungskontrolle |
| K113 | Konkreter Session-Reparaturfall und Eigentumsnachweis nach beiden Neustarts |
| K113 | Explizite Bestätigung, dass der Reparatur-Write tatsächlich fehlgeschlagen ist |
| K113 | Varianten für `newChat`, Startup-Recovery und späteren Persistierungsfehler |
| K114 | Tatsächlich aktive alte Routine sowie ein neuer Agent mit `createdRecord` |
| K115 | Erst später sichtbare Ersatzautomation und wechselnde Listenantworten |
| W152 | Fachliche Endzustände nach den tatsächlich geschriebenen Zwischenständen |
| W153 | Gültiger Memory-Hash und positive Einzelautomation |
| W154 | Zwei bestätigte Kandidaten mit wechselnder Sichtbarkeit |
| W154 | Mehrere direkte Marker-Treffer einschließlich ihrer konkreten IDs |
| W155 | Eigener Regressionstest für fehlgeschlagene Agentenpersistierung beim Startup |
| W156 | Neustart nach fehlender oder abweichender Get-ID |
| Team-Sessions | Entsprechende W154-, W155- und W156-Varianten |
| K103 | Direkte Delegationsbereinigung und echte Startup-Lösch-Recovery mit unbrauchbarer Get-ID |
| RPC-Sperren | Ablehnung destruktiver Folgeoperationen bei offenen Reparaturfällen |

Die acht neuen Tests enthalten keinen eigenständigen W155-Test.

Der W156-Test endet unter `tests/review23.test.ts:640` unmittelbar mit dem Schließen des Harness. Eine Wiederholungsprüfung nach einem Neustart findet dort nicht statt.

Auch die umfassenderen Eigentums- und RPC-Anforderungen aus H78 sind noch nicht vollständig umgesetzt.

**Fix:** Die vorhandenen Neustarthelfer weiterverwenden und konkrete Reparatur-IDs, Eigentümerdateien, Session-Kandidaten, Host-Zustände und Folge-RPCs prüfen. Bei den kritischen Fällen sollten jeweils positive und negative Gegenproben vorhanden sein.

---

## 🟡 H82 – Dokumentation überschätzt weiterhin den Umfang der implementierten und getesteten Garantien

**Dateien:** `README.md:131–135`, `PLAN.md:215–224`, `STATUS.md:30, 83–86, 190–200`

Der allgemeine Dokumentationsstand ist korrekt fortgeschrieben:

- Zweiundzwanzigstreview vorhanden und als durchgeführt dokumentiert;
- Dreiundzwanzigstreview als ausstehend geführt;
- 365 Tests in 26 Dateien in `STATUS.md`;
- acht zusätzliche Review-23-Tests;
- offene Desktop- und Host-Prüfung;
- keine vorzeitige Bootstrap-Freigabe.

Die Fortschrittsmarkierungen `[~]` in `PLAN.md` sind weiterhin angemessen.

Folgende Aussagen benötigen weitere Einschränkungen:

| Dokumentierte Aussage | Verbleibende Einschränkung |
|---|---|
| Konsistente Automationsidentität | K116 |
| Unbestätigte Session-Bereinigungen erhalten die aktive Routine | K117 |
| Gemeinsame Markerklassifikation in Create und Startup | K118; Create verwendet weiterhin eigene Logik |
| Schutz später sichtbarer Ersatzautomationen | K119 |
| Erhalt sämtlicher bekannter Session-Kandidaten | W157 |
| Konsistente regulär erzeugte Journal-Zwischenstände | W158, W160 |
| Vollständiger Markerabgleich vor der Ersatzanlage | W159 |
| Isolierte Prüfung von K112 und K114 | H80 |
| Isolierter `finalState`-Mehrfachtreffertest | H80 |
| Fehlende und abweichende Get-IDs über Neustarts geprüft | H81 |
| Zusätzliche Eigentums- und RPC-Kontrollen | H81 |

Insbesondere `STATUS.md:195` bezeichnet die fehlenden beziehungsweise abweichenden Get-ID-Antworten als über Neustarts abgesichert. Der vorhandene W156-Test enthält keinen Neustart.

**Fix:** Den Bericht unter `docs/reviews/2026-12-23-dreiundzwanzigstreview.md` ablegen und die verbleibenden Einschränkungen getrennt dokumentieren. Implementierte Schutzmaßnahmen und tatsächlich ausgeführte Regressionstests ausdrücklich auseinanderhalten.

---

## 8. Weiterhin offene Host- und Desktop-Prüfungen

### W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: ⏳ Offen**

Die 17 Berechtigungstests bestehen weiterhin. Die tatsächliche Auswertung der Read- und Grep-Regeln durch den laufenden OpenCode-Host ist unverändert ungeprüft.

Das betrifft insbesondere:

- geschützte Dateien;
- geschützte Verzeichnisbestandteile;
- verschachtelte Pfade;
- zulässige Ausnahmen;
- tatsächliche Host-Auswertung der konfigurierten Muster.

Auch der dauerhafte Roundtrip von `state.agentSidebarCreateId` über den laufenden Automationshost bleibt unabhängig ungeprüft. Für K118 ist dieser Nachweis besonders relevant.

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

Die 20 automatisierten GUI-Tests bestehen. Der vollständige manuelle Desktop-Durchlauf steht weiterhin aus.

---

## 9. Checkliste für das Vierundzwanzigstreview

### Priorität 1 – Bootstrap-Blocker

- [ ] **K116:** `recoveredOldAutomationId` vollständig an den jeweiligen Wiederherstellungszustand binden.
- [ ] **K116:** Fremde gleich konfigurierte Automation bei widersprüchlicher Wiederherstellungs-ID über Neustarts schützen.
- [ ] **K117:** Unbestätigte Bereinigung innerhalb der Session-Erstellung auch bei erfolgreich gespeichertem Reparaturfall strukturiert weitergeben.
- [ ] **K117:** Eigentümer-Write-Fehler, fehlgeschlagene Host-Entfernung und erfolgreiche Reparaturpersistierung kombinieren.
- [ ] **K118:** Gemeinsame Klassifikation für unmittelbare Automationsanlage und sämtliche Recovery-Pfade verwenden.
- [ ] **K118:** Fehlenden beziehungsweise falschen Marker bei ansonsten passender neuer Automation nach Prozessabbruch berücksichtigen.
- [ ] **K119:** Bereits beobachtete Ersatzkonflikte über sämtliche Listenabrufe desselben Löschabgleichs erhalten.
- [ ] **K119:** Wechselnde Listen-Sichtbarkeit vor Session-Löschung und Sicherungsentsorgung prüfen.

### Priorität 2 – Funktionale Korrekturen

- [ ] W157 – Alle gespeicherten Kandidaten beim Startup einzeln erneut prüfen.
- [ ] W157 – Mehrdeutige Marker-Listen einschließlich der konkreten Kandidaten-IDs erhalten.
- [ ] W158 – `newChat` über die gemeinsame phasenabhängige Journal-Synchronisation führen.
- [ ] W159 – Eigene Marker-Ressourcen auch bei der Lösch-Recovery vor Signatur-/Statusfilter klassifizieren.
- [ ] W160 – Bei gefundenen Automationen oberste ID, neuen Snapshot und Endzustand gemeinsam aktualisieren.
- [ ] W107 – Read/Grep-Semantik am tatsächlichen OpenCode-Host verifizieren.

### Priorität 3 – Tests und Dokumentation

- [ ] Alle bisherigen 365 Tests erhalten.
- [ ] H80 – K112-Test mit vollständig passendem persistiertem neuen Zustand korrigieren.
- [ ] H80 – K114-Test mit tatsächlich aktiver alter Routine durchführen.
- [ ] H80 – W152-Zwischenstände mit zum Zeitpunkt passenden Host-Ressourcen wiederherstellen.
- [ ] H80 – W153-Memory-Hash aus dem tatsächlichen Inhalt berechnen und positive Kontrolle ergänzen.
- [ ] H81 – W155 mit gezielt fehlgeschlagenem `agents.json`-Write beim Startup absichern.
- [ ] H81 – W156 auch nach Neustarts prüfen.
- [ ] H81 – Session-Kandidatenprüfungen für Teams ergänzen.
- [ ] H81 – Konkrete Eigentums-, Reparatur- und Transaktionsnachweise über zwei Neustarts kontrollieren.
- [ ] H81 – Delegationsbereinigung und Startup-Lösch-Recovery mit fehlerhaften Get-IDs ergänzen.
- [ ] H81 – Destruktive Folge-RPCs und ausbleibende Host-Mutationen prüfen.
- [ ] H82 – README, PLAN und STATUS aktualisieren.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-23-dreiundzwanzigstreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

## 10. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Bootstrap-Stand erfasst | ✅ |
| Keine zusätzlichen Arbeitsbaumänderungen | ✅ |
| Quality-Chain erfolgreich | ✅ |
| 365 Tests in 26 Dateien erfolgreich | ✅ |
| Bisherige 357 Tests zahlenmäßig erhalten | ✅ |
| Acht zusätzliche Review-23-Tests | ✅ |
| Projekt-Whitespace-Check für 100 Dateien erfolgreich | ✅ |
| Allgemeiner Git-Whitespace-Check | ✅ Laut Auftraggeber |
| Beide lokalen Gitleaks-Scans | ✅ Laut Auftraggeber |
| Produktionsabhängigkeiten-Audit | ✅ Laut Auftraggeber |
| Zweiundzwanzigstreview dokumentiert | ✅ |
| Sämtliche kritischen Findings geschlossen | ❌ |
| Vollständiger Desktop-Klicktest | ⏳ |
| Tatsächliche Read/Grep-Hostprüfung | ⏳ |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

**Gesamturteil: 🔴 Nachreview erforderlich.**

Die höchste Priorität haben:

1. **K116:** mögliche Löschung einer fremden Automation.
2. **K117:** dauerhafte Deaktivierung einer bisherigen aktiven Routine trotz offenem Session-Reparaturfall.
3. **K118:** mögliche Doppelanlage bei fehlendem oder falschem Host-Marker.
4. **K119:** Verlust von Journal und Sicherung trotz zwischenzeitlich beobachteter Ersatzautomation.

Für die nächste Korrekturrunde empfehle ich besonders, die verschiedenen Prüfungen zur Automationsidentität, Markerklassifikation und Journal-Synchronisation in gemeinsam verwendeten Funktionen zusammenzuführen. Mehrere verbleibende Fehler entstehen durch unterschiedliche Entscheidungen über denselben Host-Zustand in verschiedenen Ausführungspfaden.

Die Bootstrap-Ausnahme unter `AGENTS.md:50–52` setzt ein bestandenes Review voraus. Diese Voraussetzung ist derzeit nicht erfüllt.

Ich habe keine Dateien geändert, keinen Commit erstellt, keinen Push durchgeführt und Gitleaks nicht selbst ausgeführt. Der abschließende Git-Status bestätigt weiterhin ausschließlich die 100 gestagten Dateien.
