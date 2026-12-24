# Zweiundzwanzigstreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** Repo-Reviewer `bot-repo-reviewer-0sxab`
**Referenz:** `docs/reviews/2026-12-23-einundzwanzigstreview.md`
**Ergebnis: 🔴 Nachreview erforderlich – keine Bootstrap-Freigabe**

Die Korrekturen des Einundzwanzigstreviews verbessern die Sicherheit der Wiederherstellung deutlich. Alle 357 Tests sind erfolgreich. Bei der unabhängigen Prüfung weiterer Fehlerkombinationen und Prozessabbrüche bleiben jedoch vier kritische Findings bestehen.

| Schweregrad | Anzahl | Kennungen |
|---|---:|---|
| 🔴 Kritisch | 4 | K112–K115 |
| 🟠 Warnung | 5 | W152–W156 |
| 🟡 Hinweis | 3 | H77–H79 |
| Offene Host-Prüfung | 1 | W107 |

Die neu beschriebenen Fehlerabläufe wurden anhand der Implementierung und ihrer Kontrollflüsse nachvollzogen. Für diese zusätzlichen Konstellationen wurden im Rahmen des ausschließlich lesenden Reviews keine neuen Tests angelegt.

---

## 1. Geprüfter Stand

| Merkmal | Ergebnis |
|---|---|
| Repository | `~/Projekte/open-code-bots` |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 98 |
| Hinzugefügte Zeilen | 65.304 |
| Zusätzliche Arbeitsbaumänderungen | Keine |
| Einundzwanzigstreview gestagt | Ja |
| Neue Testdatei | `tests/review22.test.ts` |
| Neue Tests | 9 |
| Gesamte Tests | 357 in 25 Dateien |

### Identifikation des geprüften Indexstands

Da noch kein Commit existiert, dienen die folgenden Git-Blob-IDs zur Identifikation:

| Datei | Blob-ID |
|---|---|
| `src/index.ts` | `7322a37ce882` |
| `tests/review22.test.ts` | `627496f29a65` |
| `tests/review21.test.ts` | `1a83e2cc4ecf` |
| `tests/review20.test.ts` | `4beedde2f224` |
| `tests/harness.ts` | `632ba901e2b0` |
| `README.md` | `318eafdde208` |
| `PLAN.md` | `e300fe648e01` |
| `STATUS.md` | `2c68b42c221a` |
| Einundzwanzigstreview | `a17c279317f2` |

Der vollständige gestagte Bestand wurde erfasst. Gegenüber dem Einundzwanzigstreview sind die Änderungen anhand der Index-Blobs auf die zentrale Implementierung, zwei ältere Testdateien, die neue Testdatei und die Dokumentation eingegrenzt.

Die fachliche Detailprüfung umfasst insbesondere die betroffenen Routine-, Lösch-, Session-, Eigentums-, Migrations- und Wiederherstellungspfade.

---

## 2. Unabhängige Prüfungen

### 2.1 Quality-Chain

`npm run check` wurde unabhängig erfolgreich ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Erfolgreich, keine Warnungen ausgegeben |
| TypeScript Server und Tests | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Vitest 5.1.2 | ✅ 357/357 |
| Testdateien | ✅ 25/25 |
| Testdauer | 5,45 Sekunden |

Ein zweiter, detaillierter Lauf mit `npx vitest run --reporter=default` war ebenfalls erfolgreich:

- 357 bestandene Tests;
- 25 bestandene Testdateien;
- 5,48 Sekunden Laufzeit.

### 2.2 Erhalt der bisherigen Tests

| Testbereich | Einundzwanzigstreview | Aktuell |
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
| Review 22 | – | 9 |
| GUI | 20 | 20 |
| Sonstige Tests | 40 | 40 |
| **Gesamt** | **348** | **357** |

**Alle bisherigen 348 Tests sind zahlenmäßig erhalten.**

Die Suche nach deaktivierten, exklusiven oder als ausstehend markierten Testdeklarationen ergab keine Treffer.

Die beiden geänderten älteren Testdateien wurden zusätzlich an den relevanten Stellen inhaltlich geprüft. Die übrigen bisherigen Testdateien besitzen dieselben Index-Blobs wie beim Einundzwanzigstreview.

### 2.3 Whitespace, Secret-Scans und Audit

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| `npm run check:whitespace` | ✅ 98 Textdateien, 0 Binärdateien übersprungen | Unabhängig ausgeführt |
| `git diff --staged --check` | ✅ Laut Auftraggeber sauber | Eigene Ausführung abgewiesen |
| `gitleaks dir . --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| `gitleaks git --pre-commit --staged --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| `npm audit --omit=dev --audit-level=high` | ✅ Laut Auftraggeber Exit 0 | Nicht unabhängig bestätigt |

Der allgemeine Git-Whitespace-Check wurde vom Berechtigungsprofil mit `permission.rejected` abgewiesen.

Der lesende Zugriff auf `/tmp/open-code-bots-review-23.raw.txt` wurde wegen der externen Verzeichnisberechtigung verweigert.

Gitleaks habe ich auf ausdrückliche Anweisung nicht ausgeführt.

Die gestagten Dateien für CI, Pre-Commit-Hook, Gitleaks-Konfiguration, Quality-Chain und Projekt-Whitespace-Prüfung sind gegenüber dem vorherigen Review unverändert.

---

## 3. Abgleich mit dem Einundzwanzigstreview

| Finding | Bewertung | Ergebnis der Nachprüfung |
|---|---|---|
| K108 | 🟠 Teilweise bestätigt | Zwei unterschiedliche vorhandene IDs werden erkannt. Fehlende Snapshot-IDs und eigene widersprüchliche Zwischenstände bleiben problematisch: K112, W152. |
| K109 | 🟠 Teilweise bestätigt | Neu entstehende Erstellungsfehler erhalten den strukturierten Code. Fehler bei der nachfolgenden Kompensation können ihn weiterhin umgehen: K113. |
| K110 | 🟠 Teilweise bestätigt | Eigene Marker-Ressourcen werden beim Create vor der Signaturprüfung erfasst. Die Startup-Recovery verwendet weiterhin eine andere Klassifikation: K114. |
| K111 | 🟠 Teilweise bestätigt | Vorhandene direkte IDs und eigene Marker werden erkannt. Unbestätigte Ersatzautomationen ohne gespeicherte ID bleiben teilweise ungeschützt: K115. |
| W147 | 🟠 Teilweise bestätigt | Konfliktkennzeichnung und Startup-Reihenfolge verbessert. Fehlgeschlagene Agentenpersistierung kann weiterhin zum voreiligen Markerabschluss führen: W155. |
| W148 | 🟠 Teilweise bestätigt | Technisch unbekannte Kandidaten werden gespeichert. Mehrere Kandidaten können beim Wiederanlauf teilweise verloren gehen: W154. |
| W149 | 🟢 Bestätigt | `next`, `previous`, `null`, leere Werte und Fremdfelder werden in den beanstandeten Konstellationen geprüft. |
| W150 | 🟠 Teilweise bestätigt | Direkte Routine- und Lösch-Recovery verbessert. Der frühere `finalState`-Abschluss umgeht die Eindeutigkeitsprüfung: W153. |
| W151 | 🟢 Kern bestätigt | Startup-Reconciliation verwendet jetzt die gemeinsamen Eigentumsfunktionen einschließlich konkurrierender Referenzen. |
| H74 | 🟢 Bestätigt | Die verschachtelte Ersatz-ID wird jetzt ohne zusätzliche gesetzte direkte ID geprüft. |
| H75 | 🟠 Teilweise bestätigt | Mehrere Assertions wurden verschärft. Prozessabbruch-, Eigentums-, RPC- und Neustartkontrollen bleiben unvollständig. |
| H76 | 🟠 Teilweise bestätigt | Reviewstatus und Testzahlen aktualisiert; einzelne Aussagen zur Testabdeckung gehen weiterhin zu weit. |
| W107 | ⏳ Offen | Tatsächliche Read/Grep-Host-Semantik weiterhin ungeprüft. |

---

## 4. Bestätigte Verbesserungen

### K108 – Widersprüchliche vorhandene Automations-IDs

**Datei:** `src/index.ts:4598–4605`

Die beiden unmittelbaren Vergleiche sind vorhanden:

```ts
if (topOldId && oldSnapshotId && topOldId !== oldSnapshotId)
  provenanceConflict = true;

if (topNewId && newSnapshotId && topNewId !== newSnapshotId)
  provenanceConflict = true;
```

Die Konflikte werden vor der regulären Startup-Recovery zurückgestellt. Auch `listRoutineJournals()` berücksichtigt den Konflikt vor der Entfernung eines abgeschlossenen Journals.

Die neuen Tests unter `tests/review22.test.ts:172–236` bestätigen unterschiedliche vorhandene alte und neue IDs sowie den unveränderten Dateizustand.

### K109 – Strukturierte Session-Reparaturfehler

**Datei:** `src/index.ts:767–781, 6956–6996, 7628–7668, 7684–7702`

Der gemeinsame Fehlercode wird inzwischen auch bei mehreren neu entstehenden Fehlerzuständen erzeugt.

Die relevanten Aufrufer berücksichtigen diesen Code:

- Startup-Recovery: `6102–6113`;
- erster Routine-Save-Rollback: `8458–8467`;
- zweiter Routine-Save-Rollback: `8639–8649`;
- `newChat`: `9666–9681`.

Der bisherige Regex-Fallback bei `newChat` wurde entfernt.

### K110 – Eigener Marker mit abweichender Signatur

**Datei:** `src/index.ts:7341–7370, 7838–7846`

Die Implementierung erhebt zuerst sämtliche neuen Automationen mit dem eigenen Marker:

```ts
const allOwnMarkedNew = listedAfter.filter((item) => {
  const itemID = automationIDOf(item);
  return !!itemID &&
    !baselineIDs.has(itemID) &&
    automationCreateMarkerOf(item) === createMarker;
});
```

Erst nach dieser Erhebung erfolgt der Signaturvergleich.

Damit führen die beanstandeten Fälle mit abweichender Signatur, mehreren eigenen Ressourcen oder unbestätigtem Status im unmittelbaren Create-Pfad zu `automationOutcomeUnknown`.

Der neue K110-Test unter `tests/review22.test.ts:299–355` kombiniert eine tatsächlich angelegte Automation, eine verlorene Antwort und einen abweichenden Namen. Die Ersatzsession bleibt in diesem Szenario erhalten.

### K111 – Abwesender Agent mit bekannter Ersatzautomation

**Datei:** `src/index.ts:4028–4062, 4113–4126`

`absentDeletionHasUnresolvedReplacement()` wird vor dem Abschluss der Löschung aufgerufen.

Die Funktion schützt jetzt insbesondere:

- vorhandene direkte Ersatz-IDs;
- vorhandene verschachtelte Ersatz-IDs;
- vorhandene neue Automationen mit dem eigenen Erstellungsmarker;
- technisch nicht abrufbare Automationslisten.

### W147 – Schutz bei fehlgeschlagenem Konflikt-Write

**Datei:** `src/index.ts:752–765, 800–807, 8850–8864`

Ein erkanntes `conflict: true` bleibt nach einem fehlgeschlagenen Schreibversuch im Arbeitsspeicher erhalten.

Die globale Finalisierung ist während des frühen Startup-Abgleichs durch `sessionCreationsReadyForFinalize` gesperrt.

Das behebt zwei konkrete Fehlerwege des vorherigen Reviews.

### W148 – Speicherung technisch unbekannter Kandidaten

**Datei:** `src/index.ts:691–694, 738–750, 869–903, 6967–6979, 7639–7652`

`unknownCandidateIDs` wird eingelesen und bei technischen Get-Fehlern ergänzt.

Ein bestätigter und ein technisch unbekannter Kandidat führen im unmittelbaren Create-Pfad zum Abbruch.

Der neue Test unter `tests/review22.test.ts:497–534` bestätigt außerdem die spätere Überführung eines einzelnen zuvor technisch unbekannten Kandidaten in `session-repairs.json`.

### W149 – Cursor-Unterfelder

**Datei:** `src/index.ts:1474–1509`

Die vier neuen Testvarianten prüfen erfolgreich:

- `next: null`;
- `previous: 42`;
- unbekannte Cursorfelder;
- `previous: ""`.

Der installierte Vertrag unter `node_modules/@opencode/protocol/dist/groups/session.js:102–110` definiert die entsprechenden optionalen Cursor-Unterfelder. Die konkret beanstandeten Varianten sind korrigiert.

### W151 – Eigentumsprüfung beim Startup

**Datei:** `src/index.ts:858–867, 1769–1790`

Die gemeinsame Prüfung verwendet jetzt:

```ts
return entry.kind === "agent"
  ? isAgentOwnSession(entry.targetId, sessionID, info)
  : isTeamOwnSession(entry.targetId, sessionID, info);
```

Damit werden insbesondere Eigentümerkonflikte, Delegationskennzeichen und konkurrierende Ressourcenreferenzen berücksichtigt.

---

# 5. Kritische Findings

## 🔴 K112 – Eine fehlende alte Snapshot-ID ermöglicht weiterhin die Löschung einer fremden Automation

**Bezug:** K108
**Datei:** `src/index.ts:4482–4493, 4541–4553, 4598–4605, 5755–5776, 5797–5808, 5895–5932`

### Problem

Die neue ID-Konsistenzprüfung ist asymmetrisch.

Folgende Kombination wird erkannt:

```ts
oldRecord.routine.automationId = "aut-A"
oldAutomationId = "aut-B"
```

Auch eine vorhandene alte Snapshot-ID bei fehlender oberster ID wird für eine aktive Routine berücksichtigt.

Die umgekehrte Konstellation bleibt zulässig:

```ts
oldRecord.routine.automationId = null
oldAutomationId = "aut-B"
```

Entscheidend ist diese Bedingung:

```ts
if (topOldId && oldSnapshotId && topOldId !== oldSnapshotId)
  provenanceConflict = true;
```

Bei fehlender Snapshot-ID ist `oldSnapshotId` falsy. Die zusätzliche Prüfung in Zeile 4604 erfasst ausschließlich die andere Richtung.

Auch eine ungeeignete Snapshot-ID kann durch `journalRoutine()` bereits zu `null` normalisiert werden.

### Konkreter Fehlerablauf

1. Der Agent enthält bereits den erfolgreich gespeicherten neuen Zustand, beispielsweise eine entfernte Routine.
2. Der alte Journal-Snapshot beschreibt eine aktive Routine mit ihrer ehemaligen Konfiguration, besitzt aber keine Automations-ID.
3. Das oberste Feld `oldAutomationId` verweist auf eine andere Automation B.
4. B besitzt dieselbe Zielsession, denselben Namen, Prompt und Trigger wie die beschriebene alte Routine.
5. Der Parser erkennt keinen Herkunftskonflikt.
6. `validateJournalAutomation()` bestätigt B anhand der Konfiguration und des Session-Eigentums.
7. `matchesNew` ist wahr.
8. Die Bereinigung übernimmt B in `leftovers`.
9. `deleteAutomation(B)` entfernt die Automation.

Die neue Prüfung schützt damit weiterhin nicht alle Fälle, in denen eine einzelne beschädigte ID-Darstellung die Auswahl einer zu löschenden Automation bestimmt.

### Fix

- Die zulässigen Kombinationen von oberster ID und Snapshot-ID ausdrücklich je Transaktionsphase definieren.
- Eine alleinstehende alte ID bei fehlendem ursprünglichem Identitätsnachweis vor destruktiven Entscheidungen zurückstellen.
- Leere oder typwidrige ID-Felder bereits vor ihrer Normalisierung erkennen.
- Legacy-Fälle mit nachweislich fehlender redundanter ID separat behandeln.
- Das Journal bei unzureichendem Nachweis unverändert offen halten.

### Erforderliche Regressionstests

- `oldAutomationId: B`, alte Snapshot-ID `null`;
- alte Snapshot-ID vollständig fehlend;
- alte Snapshot-ID typwidrig;
- bereits gespeicherter neuer Zustand mit aktiver Ersatzautomation;
- bereits gespeicherter neuer Zustand mit deaktivierter beziehungsweise entfernter Routine;
- positive Kontrolle mit vollständig übereinstimmenden alten IDs.

Die Tests müssen insbesondere ausbleibende Host-Löschaufrufe und den vollständigen Erhalt der fremden Automation bestätigen.

---

## 🔴 K113 – Fehlgeschlagene Kompensation einer erfolgreich erzeugten Restore-Session kann die alte Routine weiterhin deaktivieren

**Bezug:** K109, H75, W137
**Datei:** `src/index.ts:833–855, 6102–6153, 7825–7846, 8458–8495, 8639–8677, 9666–9689`

### Problem

Die strukturierte Fehlerbehandlung schützt inzwischen Fehler, die unmittelbar bei `createFreshSession()` entstehen.

Ein weiterer Pfad liegt nach der erfolgreich abgeschlossenen Session-Erstellung.

`recreateOldRoutineAutomation()` enthält:

```ts
} catch (error) {
  if (
    createdSession &&
    !(error as { automationOutcomeUnknown?: boolean })
      .automationOutcomeUnknown
  ) {
    await compensateCreatedSession(
      createdSession,
      temp.id,
      ...
    );
  }
  throw error;
}
```

Das Rückgabeergebnis von `compensateCreatedSession()` wird verworfen.

Diese Funktion kann jedoch ausdrücklich Folgendes zurückgeben:

```ts
{
  ok: false,
  repairID: null
}
```

In diesem Fall sind sowohl die Host-Bereinigung als auch die dauerhafte Reparaturpersistierung fehlgeschlagen. Der Erstellungsmarker bleibt bestehen.

Der ursprünglich ausgelöste Fehler besitzt weiterhin keinen `SESSION_CREATION_REPAIR_OPEN`-Code.

### Konkreter Fehlerablauf

1. Die alte aktive Routine benötigt wegen einer archivierten Session eine Ersatzsession.
2. Die ursprüngliche Automation wurde bereits entfernt.
3. Die erste neue Session wurde erfolgreich kompensiert.
4. Die Wiederherstellung erzeugt eine weitere Session S und speichert deren Eigentumsnachweis.
5. Die anschließende Baseline-Erfassung für die Wiederherstellungsautomation schlägt fehl.
6. Die Kompensation von S scheitert beim Host.
7. Auch das Schreiben von `session-repairs.json` schlägt fehl.
8. `session-creations.json` enthält weiterhin den offenen Marker für S.
9. `recreateOldRoutineAutomation()` gibt ausschließlich den ursprünglichen Baseline-Fehler weiter.
10. Der Aufrufer persistiert eine deaktivierte Routine und kann das Routine-Journal anschließend schließen.

Damit tritt die ursprünglich beanstandete dauerhafte Deaktivierung über einen weiteren Pfad auf.

### Fix

Das Ergebnis der Kompensation zwingend auswerten.

Wenn die Bereinigung unbestätigt bleibt oder der zugehörige Session-Erstellungsmarker weiterhin offen ist, muss der Aufrufer einen strukturierten Reparaturzustand erhalten.

Die bisherige aktive Routinenkonfiguration und das Routine-Journal müssen bis zur Klärung bestehen bleiben.

### Erforderliche Regressionstests

Den bestehenden W137-Test unter `tests/review20.test.ts:611–648` erweitern:

- erfolgreiche Erstellung der Restore-Session;
- fehlgeschlagene Baseline-Erfassung;
- fehlgeschlagene Entfernung genau dieser Restore-Session;
- fehlgeschlagenes Schreiben von `session-repairs.json`;
- vorhandener Erstellungsmarker;
- aktive bisherige Routine;
- separat bestätigtes Routine-Journal;
- zwei Neustarts ohne Doppelanlage.

Zusätzlich dieselbe Fehlerkombination bei `newChat` und Startup-Recovery prüfen.

---

## 🔴 K114 – Startup-Recovery kann eine eigene Automation mit abweichender Signatur übersehen und eine zweite Automation erzeugen

**Bezug:** K110, W150
**Datei:** `src/index.ts:5713–5737, 5836–5860, 5989–6014, 6068–6095, 6330–6334, 6642–6659, 7341–7360`

### Problem

Die unmittelbare Create-Funktion berücksichtigt jetzt sämtliche neuen Ressourcen mit dem eigenen Marker vor der Signaturprüfung.

Die Startup-Recovery besitzt weiterhin eine abweichende Auswertung.

Unter `src/index.ts:5719–5732` wird bereits bei der Ermittlung der Marker-Treffer Folgendes verlangt:

```ts
automationMatchesRoutine(
  item,
  newRoutine,
  journal.newRecord.sessionID,
  newAgentName,
)
```

Die nachfolgenden Suchpfade verwenden ebenfalls `findUniqueMatchingAutomation()`.

Eine vorhandene Automation mit dem richtigen Erstellungsmarker und abweichender Signatur wird dort als fehlender Treffer behandelt.

### Konkreter Fehlerablauf

1. Die bisherige Automation wurde entfernt.
2. Die neue Session, Baseline und der Erstellungsmarker M sind dauerhaft journalisiert.
3. Der Host legt die Automation A mit Marker M an.
4. Ihre tatsächliche Signatur weicht beispielsweise im Namen vom erwarteten Zustand ab.
5. Der Prozess endet vor dem Speichern der neuen Automations-ID beziehungsweise vor dem Schreiben von `incompleteConfig`.
6. Beim Neustart enthält die Automationsliste A.
7. Die neue Eindeutigkeitsprüfung zählt A wegen der abweichenden Signatur nicht.
8. Die anschließende Suche findet ebenfalls keine passende neue Automation.
9. Ist die alte Session weiterhin verwendbar, kann die Recovery die alte Routine über `recreateOldRoutineAutomation()` erneut anlegen.
10. Die ursprüngliche Automation A bleibt bestehen. Zusätzlich existiert die neu erzeugte Wiederherstellungsautomation.

Bei einem neu angelegten Agenten ohne alte Automation kann der entsprechende Pfad unter `src/index.ts:6330–6334` stattdessen das Routine-Journal schließen, obwohl eine eigene markierte Automation existiert.

Der neue K110-Test erreicht diese Konstellation nicht, weil der Fehler zunächst regulär verarbeitet und der unbestätigte Zustand anschließend persistiert wird.

### Fix

Die Markerklassifikation zwischen Create und Recovery vereinheitlichen.

Vor jeder Signatursuche, Neuanlage, Bereinigung oder Abschlussentscheidung:

1. Sämtliche gegenüber der Baseline neuen Ressourcen mit dem gespeicherten Marker ermitteln.
2. Bei mehreren Ressourcen den Vorgang zurückstellen.
3. Bei einer Ressource deren Signatur, Status, Ziel und Eigentum vollständig bestätigen.
4. Eine abweichende markierte Ressource als Konflikt behandeln.
5. Erst bei bestätigtem Fehlen eigener Ressourcen eine Wiederherstellungsanlage erwägen.

### Erforderliche Regressionstests

Einen echten Prozessabbruchzustand vorbereiten:

- Routine-Journal mit Marker und Baseline;
- `newAutomationId: null`;
- kein `incompleteConfig`;
- ursprüngliche Automation bereits entfernt;
- tatsächliche Host-Automation mit eigenem Marker;
- falscher Name, Prompt beziehungsweise Trigger.

Über zwei Neustarts müssen folgende Eigenschaften erhalten bleiben:

- keine weitere Automationsanlage;
- ursprüngliche Host-Automation unverändert;
- Zielsession vorhanden;
- Journal unverändert offen;
- relevante Folge-RPCs gesperrt.

---

## 🔴 K115 – Abwesende Agenten können trotz ungeklärter Ersatzautomation weiterhin Journal und Sicherung verlieren

**Bezug:** K111
**Datei:** `src/index.ts:1932–1940, 3055–3091, 3265–3276, 3317, 4028–4062, 4113–4126`

### Problem

`absentDeletionHasUnresolvedReplacement()` schützt bekannte Ersatz-IDs und eigene Marker-Treffer.

Bei vorhandenem Marker endet die Prüfung jedoch unmittelbar nach der Markersuche:

```ts
if (marker) {
  const marked = automationData.filter(
    (item) =>
      automationCreateMarkerOf(item) === marker &&
      !baseline.has(automationIDOf(item)),
  );

  if (marked.length > 0) return true;
  return false;
}
```

Die Prüfung des Ersatz-Snapshots wird anschließend ausschließlich bei fehlendem Marker erreicht.

### Variante A – Verlorene Create-Antwort mit fehlendem Host-Marker

1. Der Agent fehlt in einer gültigen `agents.json`.
2. Das Löschjournal enthält einen geplanten Ersatz mit Zielsession, Marker und Baseline.
3. Die tatsächliche Ersatz-ID konnte wegen einer verlorenen Create-Antwort nicht mehr gespeichert werden.
4. Der Host enthält eine neue Automation mit passender Signatur und genau der journalisierten Zielsession.
5. Ihr Marker fehlt oder weicht ab.
6. Die Markersuche ergibt keinen Treffer.
7. Die Funktion liefert `false`, bevor sie den Ersatz-Snapshot berücksichtigt.
8. Der weitere Löschabgleich kann Journal und Sicherung entfernen.

Die unmittelbare Create-Prüfung behandelt eine neue passende Automation ohne eigenen Erstellungsnachweis unter `src/index.ts:7371–7379` ausdrücklich als unbestätigten Ausgang. Die Lösch-Recovery kann denselben Zustand als abgeschlossen behandeln.

### Variante B – Ersatzautomation wird erst bei einem späteren Listenabruf sichtbar

Die Prüfung ruft die Automationsliste separat ab.

Weitere Listenabfragen erfolgen unter anderem in:

- `preflightAbsentDeletionSteps()` bei Zeile 3072;
- `reconcileDeletionExternalSteps()` bei Zeile 3265.

Erscheint eine journalisierte Ersatzautomation erst in einer dieser späteren Antworten, wird sie dort nur berücksichtigt, wenn sie selbst in `automationDeletes` enthalten ist.

Die allgemeine Ersatzprüfung im Ausführungspfad ist weiterhin an `targetState === "present"` gebunden.

Damit kann selbst ein später bereits sichtbarer direkter Ersatzkandidat beim Abschluss eines abwesenden Agenten übergangen werden.

### Fix

- Bei fehlendem Marker-Treffer weitere vorhandene Ersatznachweise berücksichtigen.
- Neue passende Ressourcen mit derselben Ersatzsession und unbestätigter Herkunft als offenen Konflikt behandeln.
- Vor der endgültigen Entsorgung von Sicherung und Journal den zuletzt bestätigten Hostzustand einschließlich sämtlicher Ersatzinformationen auswerten.
- Bei widersprüchlichen Listenantworten die Löschung zurückstellen.

### Erforderliche Regressionstests

Den K111-Test unter `tests/review22.test.ts:357–431` erweitern:

- verlorene Create-Antwort, keine gespeicherte Ersatz-ID;
- gültiger Journalmarker und gültige Baseline;
- passende Host-Automation ohne beziehungsweise mit falschem Marker;
- ausschließlich verschachtelte Ersatz-ID;
- erste Liste leer, folgende Liste enthält die Ersatzautomation;
- technisch ausgefallene Automationsliste.

Journal, Sicherungsverzeichnis und vorhandene Host-Ressourcen müssen über Neustarts erhalten bleiben.

---

# 6. Warnungen

## 🟠 W152 – Der reguläre Routine-Save erzeugt selbst einen vom neuen Parser abgelehnten Zwischenzustand

**Bezug:** K108
**Datei:** `src/index.ts:4603–4605, 7789–7803, 8025–8036, 8177–8209, 8230–8234, 8266–8275, 8307–8308`

Für eine geänderte bestehende Routine übernimmt der vorbereitete Datensatz zunächst die alte Automations-ID:

```ts
routine: normalized.routine
  ? {
      ...normalized.routine,
      automationId: existing.routine?.automationId ?? null,
    }
  : null
```

Das anfängliche Journal setzt die neue ID dagegen korrekt auf `null`.

Nach `ensureSession()` führt der Code Folgendes aus:

```ts
syncJournalWithRecord(tx, record);
await writeRoutineJournal(tx);
```

`syncJournalWithRecord()` kopiert erneut die vollständige Routine aus `record`, einschließlich der alten Automations-ID. Die oberste `newAutomationId` bleibt bei diesem Aufruf unverändert `null`.

Damit entsteht vor der Entfernung der alten Automation folgender Zustand:

```ts
newRecord.routine.automationId = oldAutomationID
newAutomationId = null
```

Genau das klassifiziert der neue Parser unter Zeile 4605 als Herkunftskonflikt.

Bei einem Prozessabbruch vor dem nächsten erfolgreichen Journal-Write blockiert die Recovery deshalb einen regulär selbst erzeugten Transaktionszustand. `assertNoOpenJournal()` sperrt anschließend weitere Änderungen.

Ein verwandter Zwischenzustand entsteht im offenen `newChat`-Rollback unter `src/index.ts:9669–9672`.

**Fix:** Vor jeder Journalpersistierung die Automations-ID des neuen Routinen-Snapshots aus der tatsächlichen Transaktionsphase ableiten. Alte Identität ausschließlich im alten Snapshot aufbewahren. Einen gemeinsamen Konsistenztest für sämtliche selbst erzeugten Journalzustände einführen.

**Regression:** Einen regulären Routine-Save unmittelbar vor und unmittelbar nach dem Entfernen der alten Automation unterbrechen und aus den tatsächlich geschriebenen Journaldateien neu starten.

---

## 🟠 W153 – `finalState` kann ein Journal vor der Eindeutigkeitsprüfung mehrerer Marker-Treffer schließen

**Bezug:** W150
**Datei:** `src/index.ts:5606–5697, 5713–5737`

Die neue Eindeutigkeitsprüfung im Routine-Recovery-Pfad ist vorhanden.

Sie wird jedoch erst nach der `finalState`-Prüfung ausgeführt.

Der frühere Abschlussweg kontrolliert:

- gespeicherten Agentendatensatz;
- Memory-Hash;
- Skill-Dateien;
- aktive direkte Automation;
- Marker;
- Zielsession;
- Eigentumsnachweis;
- weitere ausdrücklich journalisierte IDs.

Eine zweite Automation mit demselben Marker und derselben Signatur wird dort nicht ermittelt, sofern ihre ID nicht ausdrücklich im Journal steht.

Beispiel:

- A ist die direkt gespeicherte aktive Automation.
- B ist eine weitere pausierte oder aktive Automation mit demselben Marker.
- Beide liegen außerhalb der Baseline.
- Der gespeicherte Agent und `finalState` stimmen vollständig überein.

Die Recovery kann das Journal bereits in Zeile 5688 schließen. Die Eindeutigkeitsprüfung ab Zeile 5713 wird danach nicht mehr erreicht.

**Fix:** Die gemeinsame Markerprüfung vor sämtliche vom tatsächlichen Hostzustand abhängigen Abschlusswege verschieben, insbesondere vor `finalState`.

**Regression:** Den vorhandenen W141-`finalState`-Test um `active + paused`, `active + done` und zwei aktive Ressourcen mit demselben Marker ergänzen.

---

## 🟠 W154 – Bei mehreren Session-Kandidaten gehen bereits bekannte IDs teilweise verloren

**Bezug:** W148
**Datei:** `src/index.ts:738–750, 869–903, 923–954, 6963–6979, 7635–7652`

Die neue Kandidatenverwaltung speichert technisch unbekannte IDs.

Bereits bestätigte Kandidaten werden im Mehrdeutigkeitsfall hingegen lediglich im lokalen `verifiedIDs`-Set gesammelt.

### Variante A – Bestätigtes S1 und technisch unbekanntes S2

Die unmittelbare Übernahme wird jetzt korrekt verhindert.

Dauerhaft gespeichert wird jedoch nur S2 über `recordUnknownSessionCandidate()`.

S1 wird vor dem Fehlerwurf nicht in den Marker übernommen.

Wenn eine spätere Host-Liste S1 weiterhin auslässt, kann der Wiederanlauf ausschließlich S2 berücksichtigen und den Erstellungsfall anschließend schließen.

### Variante B – Zwei zuvor unbekannte Kandidaten werden bestätigt

Beim Startup setzt die erste gültige Kandidaten-ID `entry.foundSessionID`.

Für eine weitere abweichende gültige Kandidaten-ID folgt:

```ts
if (
  entry.foundSessionID &&
  entry.foundSessionID !== candidateID
) {
  conflict = true;
  continue;
}
```

Die zweite bestätigte ID wird hierbei weder als weiterer Kandidat erhalten noch in `remainingUnknown` aufgenommen.

Die anschließende Persistierung kann sie deshalb aus `unknownCandidateIDs` entfernen.

### Variante C – Zwei unmittelbar bestätigte Kandidaten

Bei `verifiedIDs.size > 1` wird der strukturierte Fehler ausgelöst. Die konkreten Kandidaten-IDs werden vorher nicht dauerhaft erfasst.

Damit hängt der spätere Nachweis erneut vollständig von der Host-Liste ab.

**Fix:** Sämtliche relevanten Kandidaten mit ihrem Prüfzustand dauerhaft erhalten. Einen Konflikt erst auflösen, wenn jede bekannte ID bestätigt fehlend, bestätigt fremd oder eindeutig einem dauerhaften Reparaturfall zugeordnet ist.

**Regression:** Die Mehrdeutigkeitsfälle für Agenten und Teams über zwei Neustarts mit wechselnder Sichtbarkeit der Kandidaten testen.

---

## 🟠 W155 – Die Startup-Reconciliation kann einen Marker nach fehlgeschlagener Agentenpersistierung schließen

**Bezug:** W147
**Datei:** `src/index.ts:800–823, 976–985, 4368–4401, 5542, 5563–5573, 5980–5986, 6209–6215, 6373, 8859–8864`

Die neue Startup-Sperre verhindert den vorzeitigen globalen Abschluss während der frühen Recovery.

Ein anderer Abschlussweg bleibt bestehen.

`persistRecovered()` arbeitet mit bereits veränderten In-Memory-Datensätzen. Bei einem Fehler von `persist()` bleibt das Routine-Journal offen, der veränderte Agentendatensatz wird an dieser Stelle jedoch nicht zurückgesetzt.

Die spätere Session-Reconciliation verwendet:

```ts
if (
  entry.kind === "agent" &&
  getRecord(entry.targetId)?.sessionID === found
) {
  await clearPendingSessionCreation(entry.marker);
  ...
}
```

Damit kann eine ausschließlich im Arbeitsspeicher übernommene Session als erfolgreich gespeicherte Zuordnung gelten.

### Fehlerablauf

1. Eine Startup-Recovery übernimmt eine gültige Ersatzautomation und deren Session.
2. Die Agentenpersistierung schlägt fehl.
3. Das Routine-Journal bleibt offen.
4. Der In-Memory-Agent verweist bereits auf die Ersatzsession.
5. Die Session-Reconciliation bestätigt den Hostzustand.
6. Der Marker wird aufgrund der In-Memory-Referenz entfernt.
7. `agents.json` enthält weiterhin den vorherigen Zustand.

Auch `finalizePendingSessionCreations()` arbeitet weiterhin mit den globalen Laufzeitbeständen `records` und `teams`, obwohl `persistTeams()` teilweise eine abweichende Darstellung `persistedTeams` schreibt.

**Fix:** Den Markerabschluss ausschließlich an den tatsächlich erfolgreich geschriebenen Datensatz beziehungsweise einen verifizierten dauerhaften Reparaturfall binden. Fehlgeschlagene Recovery-Persistierungen müssen bei der abschließenden Zuordnungsprüfung berücksichtigt werden.

**Regression:** Startup-Recovery mit bestätigter Ersatzsession, gezielt fehlgeschlagenem `agents.json`-Write und anschließendem Session-Abgleich. Marker und Routine-Journal müssen bis zur bestätigten Persistierung erhalten bleiben.

---

## 🟠 W156 – Eine Get-Antwort mit fehlender oder abweichender ID gilt weiterhin als bestätigter Fremdkandidat

**Bezug:** W148, K103
**Datei:** `src/index.ts:1683–1700, 6850–6857, 6981–6996, 7574–7581, 7653–7668`

Die zentrale Lesehilfe verwirft erfolgreich zurückgegebene Session-Datensätze mit fehlender oder abweichender ID korrekt.

Die Create-Verifikatoren klassifizieren diesen Fehler anschließend anhand des Meldungstextes:

```ts
if (
  error instanceof Error &&
  /fehlende oder abweichende ID/.test(error.message)
) return "foreign";
```

Eine solche Antwort bestätigt jedoch lediglich, dass der angefragte Datensatz nicht verlässlich gelesen wurde.

Beispiel:

1. Create nennt die tatsächlich erzeugte Session S.
2. Die Liste enthält vorübergehend keinen Marker-Treffer.
3. Get für S liefert einen Datensatz ohne ID oder mit abweichender ID.
4. Der Verifikator liefert `"foreign"`.
5. `sawUnknown` bleibt `false`.
6. `provedNone` wird wahr.
7. Der Marker kann entfernt werden.

Die tatsächliche Session S bleibt ungeklärt. Ihre ID wird auch nicht über `unknownCandidateIDs` erhalten.

**Fix:** Einen strukturierten Zustand für eine unbrauchbare oder nicht zur Anfrage passende Get-Antwort einführen. Eine Session erst dann als bestätigt fremd einstufen, wenn ein zur angefragten ID gehörender Datensatz die fremde Zuordnung tatsächlich belegt.

**Regression:** Agenten- und Team-Create mit direkter ID, leerer Liste und fehlender beziehungsweise abweichender Get-ID über Neustarts prüfen. Die bestehende K101-Positivkontrolle für die tatsächlich richtige Session erhalten.

---

# 7. Hinweise

## 🟡 H77 – Einzelne neue Regressionstests erreichen den beabsichtigten Fehlerpfad nicht isoliert

**Datei:** `tests/review22.test.ts:172–236, 357–431, 435–495, 600–673`

### K108

Der neue Test verwendet als persistierten Agenten weiterhin den alten Zustand.

Er bildet den ursprünglich besonders kritischen Fall eines bereits gespeicherten neuen Zustands mit unmittelbar bevorstehender Entfernung der vermeintlichen Alt-Automation nicht vollständig ab.

Die Varianten mit fehlender, leerer oder typwidriger Snapshot-ID fehlen ebenfalls.

### K111

Die Variante `"missing marker direct id"` erzeugt:

```ts
baselineAutomationIDs: [],
automationCreateMarker: undefined,
```

Diese Kombination wird bereits durch die bestehende Parserprüfung unter `src/index.ts:2464–2466` als `snapshotConflict` erkannt.

Der Test bestätigt damit nicht isoliert, dass die neue `absentDeletionHasUnresolvedReplacement()`-Prüfung bei fehlendem Host-Marker schützt.

Außerdem besitzt keine Variante ausschließlich eine verschachtelte gesetzte Ersatz-ID.

### W147

Der Test injiziert einen fehlgeschlagenen Konflikt-Write und prüft eine anschließende unabhängige Agentenspeicherung.

Ein zusätzlicher Startup-Vorgang, der vor der Marker-Reconciliation tatsächlich `persist()` oder `persistTeams()` ausführt, wird in diesem Test nicht eingerichtet.

### W150

Der neue Test enthält ausschließlich eine Lösch-Recovery mit einer aktiven und einer pausierten Automation.

Die Routine-Recovery und der `finalState`-Abschluss werden nicht durch diesen Test ausgeführt.

**Fix:** Je Variante die übrigen Nachweise vollständig gültig halten, den beabsichtigten Kontrollfluss durch konkrete Aufruf- oder Fehler-Injektionsprüfungen bestätigen und positive Gegenproben ergänzen.

---

## 🟡 H78 – Die Neustart-, Eigentums- und RPC-Checkliste H75 bleibt teilweise offen

**Dateien:** `tests/review20.test.ts:470–479, 611–648`, `tests/review21.test.ts:379–415, 482–548`, `tests/review22.test.ts:238–355, 435–727`

### Bestätigte Verbesserungen

- Der verschachtelte K105-Negativfall verwendet jetzt `replacementAutomationId: null`.
- K104 prüft den persistierten Zustand nach Neustarts ausdrücklich mit `enabled === true`.
- K106 verlangt ebenfalls ausdrücklich eine aktive Routine.
- K109 erzeugt tatsächlich einen neu entstehenden offenen Erstellungsmarker.
- K110 prüft die Existenz der Ersatzsession und die zugehörige Automation über zwei Neustarts.
- W147 bestätigt das Auslösen des fehlgeschlagenen Konflikt-Writes.
- W151 kontrolliert den Konflikt nach unabhängiger Speicherung und Neustart.

### Verbleibende Lücken

1. **K106-Prozessabbruch:** Der vorbereitete Startup-Zustand enthält weiterhin keine tatsächlich neu erzeugte Session mit entsprechendem `foundSessionID`.
2. **K106-Journal:** Unter `tests/review21.test.ts:408–414` ist die Prüfung des Routine-Journals weiterhin von dessen Vorhandensein abhängig.
3. **K107:** Unter `tests/review21.test.ts:544` genügt weiterhin ein Routine- **oder** Session-Reparaturfall.
4. **K107-Eigentum:** `session-owners.json` wird vor dem Neustart geprüft. Die erneute konkrete Eigentumsprüfung nach beiden Neustarts fehlt.
5. **K109:** Nach den Neustarts wird lediglich mindestens ein Reparaturfall verlangt. Der konkrete Routine-Reparaturfall und seine Transaktions-ID werden nicht separat bestätigt.
6. **K109-Aufrufer:** Archivierte Alt-Session und erster Routine-Save-Fehler sind getestet. Fehlende Alt-Session, Startup-Recovery, `newChat` und späterer Agentenpersistierungsfehler fehlen für die neu entstehende Markersperre.
7. **K110:** Nach den Neustarts fehlen die erneute Kontrolle der Eigentümerdatei, des konkreten Erstellungsmarkers und des offenen Routine-Journals.
8. **W148:** Die gemischte Kandidatenkonstellation endet vor dem ersten Neustart.
9. **W147/W148/W151:** Entsprechende Teamvarianten fehlen in den neuen Tests.
10. **K103:** Die ausdrücklich geforderten Kontrollen der direkten Delegationsbereinigung und echten Startup-Lösch-Recovery mit fehlender beziehungsweise abweichender Get-ID fehlen weiterhin.
11. **RPC-Sperren:** Die neue Review-22-Testdatei prüft offene Reparaturfälle überwiegend über `list` und `get`. Die Ablehnung destruktiver Folge-RPCs wird nicht ausreichend nachgewiesen.

**Fix:** Die vorhandenen Restart-Helfer verwenden und für jeden kritischen Fehlerfall die exakten Host-Datensätze, Eigentümereinträge, Transaktions-IDs, Journaldateien und ausbleibenden Host-Mutationen kontrollieren. Die Folge-RPCs für Speichern, Löschen, Session-Erstellung und Routinenänderung gezielt ausführen und ihre Ablehnung bestätigen.

---

## 🟡 H79 – Dokumentation beschreibt weiterhin einen größeren Abdeckungsumfang als durch die Tests nachgewiesen

**Dateien:** `README.md:131–135`, `PLAN.md:214–229`, `STATUS.md:30, 83–85, 184–197`

Der allgemeine Dokumentationsstand ist korrekt fortgeschrieben:

- Einundzwanzigstreview vorhanden und als durchgeführt dokumentiert;
- Zweiundzwanzigstreview als ausstehend geführt;
- 357 Tests in 25 Dateien in `STATUS.md`;
- neun zusätzliche Review-22-Tests;
- offene Desktop- und Host-Prüfung;
- keine vorzeitige Bootstrap-Freigabe.

Die Fortschrittsmarkierungen `[~]` in `PLAN.md` sind angemessen.

Folgende Aussagen benötigen weitere Einschränkungen:

| Dokumentierte Aussage | Verbleibende Einschränkung |
|---|---|
| Vollständige Konsistenz alter und neuer Automations-IDs | K112, W152 |
| Während der gesamten Wiederherstellung neu entstehende Reparaturfälle erhalten die aktive Routine | K113 |
| Eigene Marker-Ressourcen werden vor der Signaturprüfung berücksichtigt | K114 beim Startup |
| Unbestätigte Ersatzautomationen schützen Journal und Sicherung | K115 |
| Markerabschluss erst nach bestätigter Zuordnung | W155 |
| Unbekannte und unterschiedliche Kandidaten bleiben dauerhaft erhalten | W154, W156 |
| Eindeutigkeitsprüfung vor sämtlichen direkten Übernahmen | W153 |
| K107-Eigentumsnachweis über Neustarts geprüft | H78 |

**Fix:** Den neuen Bericht unter `docs/reviews/2026-12-23-zweiundzwanzigstreview.md` ablegen. Die noch offenen Korrekturen getrennt ausweisen und die Aussagen zur Testabdeckung auf die tatsächlich geprüften Varianten begrenzen.

---

## 8. Weiterhin offene Host- und Desktop-Prüfungen

### W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: ⏳ Offen**

Die lokalen Tests und Schutzregeln sind weiterhin vorhanden. Die tatsächliche Auswertung der Read- und Grep-Regeln durch den laufenden OpenCode-Host wurde nicht unabhängig bestätigt.

Das betrifft insbesondere geschützte Dateien, geschützte Verzeichnisbestandteile und die vorgesehenen Ausnahmen.

Der tatsächliche dauerhafte Roundtrip von `state.agentSidebarCreateId` über den laufenden Automationshost bleibt ebenfalls unabhängig ungeprüft.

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

Die 20 automatisierten GUI-Tests sind erfolgreich. Der vollständige manuelle Desktop-Durchlauf steht weiterhin aus.

---

## 9. Checkliste für das Dreiundzwanzigstreview

### Priorität 1 – Bootstrap-Blocker

- [ ] **K112:** Fehlende, leere und ungeeignete alte Snapshot-IDs vor destruktiven Entscheidungen berücksichtigen.
- [ ] **K112:** Bereits gespeicherten neuen Zustand mit fremder, gleich konfigurierter Alt-Automation prüfen.
- [ ] **K113:** Ergebnis der Restore-Session-Kompensation auswerten und offene Reparaturzustände strukturiert weitergeben.
- [ ] **K113:** Baseline-Fehler mit fehlgeschlagener Session-Entfernung und fehlgeschlagener Reparaturpersistierung kombinieren.
- [ ] **K114:** Gemeinsame Markerklassifikation für Create und Startup-Recovery verwenden.
- [ ] **K114:** Prozessabbruch nach tatsächlicher Host-Anlage vor ID- beziehungsweise Fehlerpersistierung prüfen.
- [ ] **K115:** Abwesenden Agenten mit verloren gegangener Ersatz-ID und fehlendem beziehungsweise falschem Host-Marker prüfen.
- [ ] **K115:** Erst bei späteren Listenabrufen sichtbare Ersatzautomation berücksichtigen.

### Priorität 2 – Funktionale Korrekturen

- [ ] W152 – Sämtliche regulär erzeugten Journal-Zwischenstände mit der Parserprüfung vereinbaren.
- [ ] W153 – Eindeutigkeit der Marker-Treffer vor dem `finalState`-Abschluss prüfen.
- [ ] W154 – Sämtliche bekannten Session-Kandidaten über Neustarts erhalten.
- [ ] W155 – Markerabschluss an tatsächlich bestätigte Persistierung binden.
- [ ] W156 – Unbrauchbare Get-ID-Antworten als ungeklärten Zustand behandeln.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

### Priorität 3 – Tests und Dokumentation

- [ ] Alle bisherigen 357 Tests erhalten.
- [ ] H77 – K108-, K111-, W147- und W150-Fehlerursachen isolieren.
- [ ] H78 – Echte Prozessabbruchzustände aus tatsächlich geschriebenen Dateien herstellen.
- [ ] H78 – Routine-Journal und Session-Reparatur separat bestätigen.
- [ ] H78 – Eigentumsnachweise und konkrete Marker über zwei Neustarts kontrollieren.
- [ ] H78 – Agenten- und Teamvarianten der Session-Kandidatenprüfung ergänzen.
- [ ] H78 – Delegationsbereinigung und Startup-Lösch-Recovery mit fehlerhaften Get-IDs ergänzen.
- [ ] H78 – Relevante Folge-RPCs und ausbleibende Host-Mutationen prüfen.
- [ ] H79 – README, PLAN und STATUS aktualisieren.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-23-zweiundzwanzigstreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

## 10. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Bootstrap-Stand erfasst | ✅ |
| Keine zusätzlichen Arbeitsbaumänderungen | ✅ |
| Quality-Chain erfolgreich | ✅ |
| 357 Tests in 25 Dateien erfolgreich | ✅ |
| Bisherige 348 Tests zahlenmäßig erhalten | ✅ |
| Neun zusätzliche Review-22-Tests | ✅ |
| Projekt-Whitespace-Check für 98 Dateien erfolgreich | ✅ |
| Allgemeiner Git-Whitespace-Check | ✅ Laut Auftraggeber |
| Beide lokalen Gitleaks-Scans | ✅ Laut Auftraggeber |
| Produktionsabhängigkeiten-Audit | ✅ Laut Auftraggeber |
| Einundzwanzigstreview dokumentiert | ✅ |
| Sämtliche kritischen Findings geschlossen | ❌ |
| Vollständiger Desktop-Klicktest | ⏳ |
| Tatsächliche Read/Grep-Hostprüfung | ⏳ |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

**Gesamturteil: 🔴 Nachreview erforderlich.**

Die höchste Priorität haben K112 wegen der möglichen Löschung einer fremden Automation, K113 wegen der dauerhaften Deaktivierung einer bisherigen Routine, K114 wegen möglicher Doppelanlagen und K115 wegen des Verlusts von Journal und Sicherung bei ungeklärter Ersatzautomation.

Für die nächste Korrekturrunde empfehle ich besonders, die Herkunfts- und Markerprüfung in gemeinsam verwendeten Funktionen zusammenzuführen. Die wiederkehrenden Unterschiede zwischen unmittelbarer Erstellung, Startup-Recovery und Journalabschluss sind inzwischen eine wesentliche Fehlerquelle.

Ich habe keine Dateien geändert, keinen Commit erstellt, keinen Push durchgeführt und Gitleaks nicht selbst ausgeführt. Der abschließende Git-Status bestätigt weiterhin ausschließlich die 98 gestagten Dateien.
