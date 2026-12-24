# Zwanzigstreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** `bot-repo-reviewer-0sxab`
**Vergleichsbasis:** `docs/reviews/2026-12-23-neunzehntreview.md`, insbesondere Zeilen 671–705
**Prüfgegenstand:** Vollständiger gestagter Bootstrap-Stand

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Quality-Chain ist erfolgreich. Alle 336 Tests bestehen. Die Korrekturen bei der Session-ID-Bindung, den markergebundenen Automationssuchen und der Reihenfolge der Chat-Kompensation sind im Code nachvollziehbar.

Drei kritische Fehler verbleiben insbesondere bei der Wiederherstellung nach fehlgeschlagenen Transaktionen.

| Schweregrad | Anzahl | Kennungen |
|---|---:|---|
| 🔴 Kritisch | 3 | K105–K107 |
| 🟠 Warnung | 6 | W141–W146 |
| 🟡 Hinweis | 3 | H71–H73 |
| Weiterhin offene Host-Prüfung | 1 | W107 |

Die neu beschriebenen Fehlerabläufe beruhen auf statischer Codeprüfung. Ich habe dafür keine zusätzlichen Testdateien angelegt. Die bestehenden Tests wurden unabhängig ausgeführt.

---

## 2. Geprüfter Stand

| Merkmal | Ergebnis |
|---|---|
| Repository | `~/Projekte/open-code-bots` |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 94 |
| Hinzugefügte Zeilen | 61.373 |
| Ungestagte Änderungen | Keine |
| Zusätzliche unversionierte Dateien | Keine |
| Bootstrap-Ausnahme | Weiterhin anwendbar, Freigabe ausstehend |

Der abschließende Git-Status bestätigt denselben Stand.

### Relevante Index-Blobs

Da noch kein Commit existiert, dienen die folgenden Git-Blobs zur Identifikation des geprüften Stands.

| Datei | Git-Blob, gekürzt |
|---|---|
| `src/index.ts` | `031ae65cdb4b` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `src/types.ts` | `9fd773eaa2f9` |
| `gui/init.ts` | `0047420bf22f` |
| `tests/harness.ts` | `632ba901e2b0` |
| `tests/server.test.ts` | `a355a433b3db` |
| `tests/review7.test.ts` | `d110a3a68929` |
| `tests/review8.test.ts` | `bd2e59ed2346` |
| `tests/review13.test.ts` | `c447fb624058` |
| `tests/review14.test.ts` | `18e504ef55c5` |
| `tests/review17.test.ts` | `209c66cc063e` |
| `tests/review18.test.ts` | `c900ca766409` |
| `tests/review19.test.ts` | `36acf0530b0f` |
| `tests/review20.test.ts` | `101954b182b0` |
| `README.md` | `0b2eeead8d21` |
| `PLAN.md` | `0ed016eabfd3` |
| `STATUS.md` | `6db30ab288d3` |
| Neunzehntreview | `94fac820b05f` |

---

## 3. Unabhängige Prüfungen

### 3.1 Quality-Chain

`npm run check` wurde mehrfach unabhängig erfolgreich ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| Oxlint | ✅ Erfolgreich, keine ausgegebenen Warnungen |
| TypeScript Server | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Vitest 5.1.2 | ✅ 336/336 Tests |
| Testdateien | ✅ 23/23 |
| Letzte Vitest-Laufzeit innerhalb der Quality-Chain | 4,56 Sekunden |

Ein zusätzlicher Lauf mit `npx vitest run --reporter=default` war ebenfalls erfolgreich und bestätigt die Testzahlen je Datei.

### 3.2 Erhalt der bisherigen Tests

| Testbestand | Neunzehntreview | Zwanzigstreview |
|---|---:|---:|
| Server | 72 | 72 |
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
| Review 20 | – | 9 |
| GUI-Plugin | 20 | 20 |
| Übrige Tests | 40 | 40 |
| **Gesamt** | **327** | **336** |

**Bewertung:** Alle bisherigen 327 Tests sind zahlenmäßig erhalten. Die neun neuen Tests wurden tatsächlich ausgeführt.

Ich habe keine deaktivierten oder exklusiven Testdeklarationen gefunden.

Der vollständige historische Vergleich jeder früheren Assertion war aufgrund der abgewiesenen Git-Blob-Vergleiche nicht möglich. Die geänderten Testfälle wurden im aktuellen Quellcode fachlich geprüft. Verbleibende Einschränkungen sind unter H71 und H72 beschrieben.

### 3.3 Whitespace, Gitleaks und Audit

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| `npm run check:whitespace` | ✅ Erfolgreich | Unabhängig ausgeführt |
| Erfasste Textdateien | 94 | Unabhängig bestätigt |
| Übersprungene Binärdateien | 0 | Unabhängig bestätigt |
| `git diff --staged --check` | ✅ Laut Auftraggeber | Eigene Ausführung abgewiesen |
| Gitleaks-Verzeichnisscan | ✅ Laut Auftraggeber | Nicht selbst ausgeführt |
| Gitleaks-Staging-Scan | ✅ Laut Auftraggeber | Nicht selbst ausgeführt |
| Produktionsabhängigkeiten-Audit | ✅ Exit 0 laut Auftraggeber | Nicht unabhängig wiederholt |

Der allgemeine Git-Whitespace-Check wurde vom Berechtigungsprofil abgewiesen. Der vorgesehene Projekt-Whitespace-Check war erfolgreich.

Das externe Protokoll `/tmp/open-code-bots-review-21.raw.txt` war wegen fehlender Verzeichnisberechtigung nicht lesbar.

Gitleaks habe ich auf ausdrückliche Anweisung nicht selbst ausgeführt.

---

## 4. Abgleich mit dem Neunzehntreview

| Finding | Bewertung | Ergebnis |
|---|---|---|
| K102 | 🟠 Teilweise geschlossen | Signatursuchen abgesichert; direkte Ersatz-IDs weiterhin problematisch, siehe K105 |
| K103 | 🟢 Kern geschlossen | ID-Bindung für vorhandene Antwortobjekte umgesetzt; fehlerhafte leere Antworten siehe W142 |
| K104 | 🟠 Teilweise geschlossen | Reguläre `newChat`-Reihenfolge korrigiert; Startup und Routine-Save siehe K106 |
| W135 | 🟠 Teilweise geschlossen | Mehrere aktive Treffer erkannt; weitere widersprüchliche Kandidaten siehe W143 |
| W136 | 🟠 Teilweise geschlossen | Verbesserte Listen- und Get-Prüfung; verbleibende Nachweislücken siehe W144/W145 |
| W137 | 🔴 Teilweise geschlossen | Gemeinsame Kompensation implementiert; unbestätigter Automationsausgang siehe K107 |
| W138 | 🟢 Wesentliche Fehler geschlossen | JSON-Objekte, Zyklen, Event-Argumente und Zustand geprüft |
| W139 | 🟠 Teilweise geschlossen | Gültige zusätzliche Herkunftsfelder erkannt; beschädigte Felder siehe W146 |
| W140 | 🔴 Teilweise geschlossen | Feldpaare verbessert; direkte IDs und Abschlussprüfung siehe K105/W141 |
| H68 | 🟠 Teilweise geschlossen | Mehrere Fixtures verbessert; K101 bleibt unzureichend isoliert |
| H69 | 🟠 Teilweise geschlossen | W129, W133 und K95 verbessert; weitere Testlücken siehe H72 |
| H70 | 🟠 Teilweise geschlossen | Reviewstatus korrekt; einzelne fachliche Aussagen weiterhin zu weitgehend |
| W107 | ⏳ Offen | Tatsächliche Read/Grep-Host-Semantik weiterhin ungeprüft |

---

# 5. Kritische Findings

## 🔴 K105 – Direkt gespeicherte Ersatzautomationen umgehen die Herkunftsprüfung der Lösch-Recovery

**Bezug:** K102, W140
**Datei:** `src/index.ts:2179–2180, 2317–2320, 2345–2351, 2642–2648, 2815–2832, 3222–3241, 3382–3408`

Die beiden Signatursuchen der Lösch-Recovery wurden korrekt verbessert. Sie verwenden jetzt Marker und Baseline.

Für direkt gespeicherte Ersatz-IDs existiert weiterhin ein separater Pfad.

In der Vorprüfung wird ein Kandidat anhand der journalisierten ID gesucht:

```ts
const candidate = automationData.find(
  (item) => automationIDOf(item) === journaledReplacementID,
);
```

Anschließend werden Eigentümer, Status, Zielsession und Routinenkonfiguration geprüft. Der Vergleich mit `intent.automationCreateMarker` fehlt.

Dasselbe gilt in der tatsächlichen Wiederherstellung bei `src/index.ts:3222–3241`.

Die vorhandene Markerprüfung in `deletionAutomationMatchesJournal()` schützt Automationslöschschritte. Sie wird bei der beschriebenen direkten Ersatzübernahme nicht aufgerufen.

### Fehlerablauf

1. Die ursprüngliche Automation wurde bereits entfernt.
2. Das Löschjournal enthält einen gültigen Marker und eine Baseline.
3. Eine gespeicherte Ersatz-ID verweist auf eine aktive Automation mit passender Signatur und eigener Zielsession.
4. Diese Automation trägt einen anderen oder keinen Erstellungsmarker.
5. Die Vorprüfung akzeptiert den Kandidaten.
6. Die Wiederherstellung übernimmt die ID in den Agentendatensatz und persistiert sie.

Damit kann eine fremde Automation als eigene Routine registriert werden. Spätere Änderungen können diese Automation auch entfernen.

### Zusätzliche Lücke bei verschachtelten IDs

Der Parser prüft die Baseline gegen:

```ts
parsed.replacementAutomationId
```

Er verwendet anschließend jedoch die normalisierte ID, die auch aus folgendem Feld stammen kann:

```ts
replacement?.automationId
```

Ein Journal mit ausschließlich verschachtelter Ersatz-ID kann dadurch eine bereits in der Baseline enthaltene Automation als neue Ersatzautomation ausweisen.

### Fix

- Die Herkunftsprüfung für direkte Ersatz-IDs zentralisieren.
- Die normalisierte Ersatz-ID und sämtliche vorhandenen ID-Darstellungen gegen die Baseline prüfen.
- Bei vorhandenem Marker den tatsächlichen Host-Marker zwingend vergleichen.
- Dieselbe Prüfung in Vorprüfung, Wiederherstellung und Löschschritten verwenden.
- Bei widersprüchlicher Herkunft das ursprüngliche Journal und den Agentendatensatz unverändert erhalten.

### Erforderliche Regressionstests

- Direkte Ersatz-ID mit abweichendem Marker.
- Direkte Ersatz-ID mit fehlendem Host-Marker.
- Ausschließlich verschachtelte Ersatz-ID innerhalb der Baseline.
- Positivkontrolle mit gültigem Marker und neuer ID.
- Jeweils Überprüfung des Hostbestands, der gespeicherten Dateien und mindestens zweier Neustarts.

Der bisherige W140-Test unter `tests/review20.test.ts:843–901` prüft diese direkte Übernahme bei vorhandenem Agenten nicht.

---

## 🔴 K106 – Offene Session-Erstellungsmarker können die bisherige Routine beim Neustart und Routine-Save dauerhaft deaktivieren

**Bezug:** K104
**Datei:** `src/index.ts:729–735, 5824–5895, 7310, 7528–7548, 8111–8189, 8275–8359, 8528–8540, 9335–9358`

Die Reihenfolge innerhalb der beiden regulären `newChat`-Rollbackpfade ist jetzt korrekt:

```ts
await cleanupNewSession(...);
await restoreBeforeRoutine(notes);
```

Außerdem erkennt `restoreBeforeRoutine()` die eigene offene Markersperre und hält den Reparaturfall offen.

Diese Sonderbehandlung fehlt an anderen Stellen mit demselben Wiederherstellungsproblem.

### Variante A: Prozessabbruch vor der Kompensation

Die Startup-Reihenfolge lautet:

```ts
await loadPendingSessionCreations();
...
await loadRecords();
...
await reconcilePendingSessionCreations();
```

`loadRecords()` führt bereits die Routinenwiederherstellung durch.

Ein möglicher Ablauf:

1. Die bisherige Session fehlt oder wurde archiviert.
2. `newChat` erstellt eine neue Session und speichert deren Erstellungsmarker.
3. Die bisherige Automation wird entfernt.
4. Der Prozess endet vor der neuen Automationsanlage oder vor der Session-Kompensation.
5. Beim Neustart ist der Marker weiterhin geladen.
6. Die Routinen-Recovery versucht eine Ersatzsession anzulegen.
7. `assertNoPendingSessionCreation()` verhindert diese Anlage.
8. Der Fehler wird bei `src/index.ts:5849–5867` weder als Journalfehler noch als unbestätigter Automationsausgang behandelt.

Danach wird folgende Reparaturroutine erzeugt:

```ts
const repairedRoutine = {
  ...cloneRoutine(oldRoutine)!,
  enabled: false,
  automationId: null,
};
```

`persistRecovered()` speichert diesen Zustand und schließt anschließend das Routine-Journal.

Die spätere Marker-Reconciliation kann den bereits abgeschlossenen Routinenverlust nicht mehr automatisch beheben.

### Variante B: Routine-Save

Die beiden Rollbackpfade bei `src/index.ts:8111–8189` und `8275–8359` kompensieren inzwischen ebenfalls zuerst die neue Session.

Scheitern jedoch Host-Bereinigung und Reparaturpersistierung gemeinsam, bleibt der Erstellungsmarker erhalten. Benötigt die Wiederherstellung eine weitere Session, greift dieselbe Sperre.

Beide Pfade behandeln diesen Fehler als gescheiterte Wiederherstellung und persistieren eine deaktivierte Routine.

Die Schutzbehandlung aus `newChat` fehlt dort.

### Fix

- Die Markersperre durch einen strukturierten Fehlertyp oder Fehlercode kennzeichnen.
- Für Startup-Recovery, Routine-Save und `newChat` dieselbe Entscheidung über offene Wiederherstellungsfälle verwenden.
- Bei blockierter Session-Erstellung die bisherige aktive Routinenkonfiguration und das Routine-Journal erhalten.
- Beim Startup zusammengehörige Session- und Routinenjournale vor einer endgültigen Deaktivierungsentscheidung abgleichen.

Die aktuelle Erkennung über `/Session-Erstellungsreparaturfall/` sollte durch einen stabilen Fehlercode ersetzt werden.

### Erforderliche Regressionstests

- Prozessabbruch nach Entfernung der alten Automation und vor der neuen Anlage.
- Prozessabbruch vor der Session-Kompensation.
- Fehlende und archivierte Alt-Session.
- Routine-Save mit gleichzeitigem Automationsfehler, Session-Remove-Fehler und Reparatur-Write-Fehler.
- Fehlgeschlagene Agentenpersistierung nach erfolgreicher neuer Automationsanlage.
- Zwei vollständige Neustarts je Variante.

Der neue K104-Test in `tests/review20.test.ts:377–474` bestätigt die korrigierten regulären Abläufe. Der Prozessabbruch vor dem Rollback und die beiden Routine-Save-Pfade bleiben ungetestet.

---

## 🔴 K107 – Die Wiederherstellung löscht eine neu angelegte Session selbst bei unbestätigtem Automationsausgang

**Bezug:** W137, K67
**Datei:** `src/index.ts:5855–5865, 7071–7129, 7525–7548, 7602–7611`

`recreateOldRoutineAutomation()` verwendet inzwischen die gemeinsame Session-Kompensation.

Der `catch`-Block führt diese allerdings für jeden Fehler aus:

```ts
} catch (error) {
  if (createdSession) {
    await compensateCreatedSession(
      createdSession,
      temp.id,
      ...
    );
  }
  throw error;
}
```

Das umfasst auch Fehler mit:

```ts
automationOutcomeUnknown === true
```

### Fehlerablauf

1. Eine alte aktive Routine muss wiederhergestellt werden.
2. Ihre bisherige Session fehlt oder ist archiviert.
3. Die Wiederherstellung legt eine neue Ersatzsession an.
4. Session, Baseline und Marker werden journalisiert.
5. Der Host legt die Automation tatsächlich an.
6. Die Create-Antwort geht verloren.
7. Die anschließende Automationsliste schlägt ebenfalls fehl.
8. `createRoutineAutomation()` meldet einen unbestätigten Ausgang.
9. `recreateOldRoutineAutomation()` entfernt die neu angelegte Ersatzsession.
10. Erst danach erkennt der Aufrufer den unbestätigten Automationsausgang und hält das Journal offen.

Damit kann eine tatsächlich existierende aktive Automation ihre Zielsession verlieren.

Der eigene Kommentar in `src/index.ts:5856–5857` verlangt ausdrücklich, Zielsession, Signatur und Journal bei unbestätigtem Ausgang zu erhalten.

### Fix

Vor einer Session-Kompensation zwischen bestätigtem Fehlschlag und unbestätigtem Automationsausgang unterscheiden.

Bei unbestätigtem Ausgang:

- Ersatzsession erhalten.
- Eigentumsnachweis erhalten.
- Persistierten Marker und Routinenjournal erhalten.
- Keine weitere Automation anlegen.
- Beide Ressourcen gemeinsam beim nächsten Abgleich prüfen.

Eine Session darf kompensiert werden, sobald die Nichtanlage oder erfolgreiche Entfernung der zugehörigen Automation bestätigt ist.

### Erforderlicher Regressionstest

Die vorhandene K67-Fehler-Injektion aus `tests/review13.test.ts:751–781` mit einer fehlenden beziehungsweise archivierten bisherigen Session kombinieren.

Der Harness unterstützt den benötigten Fehler bereits unter `tests/harness.ts:436–446`.

Zu prüfen sind insbesondere:

- genau eine neue Automation;
- tatsächlich vorhandene Zielsession dieser Automation;
- erhaltene Eigentumsinformationen;
- offener Reparaturfall;
- keine Doppelanlage über zwei Neustarts.

Der neue Test `tests/review20.test.ts:601–638` behandelt einen Baseline-Fehler vor der Automationsanlage. Er erreicht diesen Fehlerablauf nicht.

---

# 6. Warnungen

## 🟠 W141 – Routine-Journalabschluss und wiederhergestellte IDs umgehen Teile der Herkunftsprüfung

**Bezug:** W140
**Datei:** `src/index.ts:4377–4386, 4625–4630, 5366–5374, 5386–5469, 5491–5560`

Drei verbleibende Fälle:

### 1. `recoveredOldAutomationId` innerhalb der Baseline

Der Parser prüft ausschließlich:

```ts
baselineAutomationIDs.includes(input.newAutomationId)
```

Eine separat gesetzte `recoveredOldAutomationId` wird nicht gegen die Baseline geprüft.

Diese ID kann anschließend als wiederhergestellte alte Automation akzeptiert werden, sofern die übrigen Kriterien passen.

### 2. `finalState` mit abweichendem Host-Marker

Die Abschlussprüfung kontrolliert unter anderem:

- Agentendatensatz;
- Memory-Hash;
- Skill-Dateien;
- Automations-ID;
- Status;
- Zielsession;
- Eigentum;
- Routinenkonfiguration.

Der tatsächliche Erstellungsmarker der Host-Automation fehlt in dieser Prüfung.

Bei ansonsten vollständig übereinstimmendem Endzustand kann das Journal bereits in Zeile 5466 geschlossen werden. Die spätere Markerprüfung ab Zeile 5501 wird dann nicht mehr erreicht.

### 3. `completed` mit widersprüchlicher Herkunft

`listRoutineJournals()` entfernt ein als abgeschlossen markiertes Journal unmittelbar nach dem Parsen.

Ein gleichzeitig festgestellter `provenanceConflict` wird dabei übergangen.

**Fix:** Gemeinsame Herkunftsvalidierung vor sämtlichen Abschlussentscheidungen verwenden. Neue und wiederhergestellte IDs gegen die jeweilige Baseline prüfen. Widersprüchliche Journale vor automatischer Entfernung zurückstellen.

---

## 🟠 W142 – Leere erfolgreiche Get-Antworten gelten weiterhin als bestätigte fehlende Session

**Bezug:** K103
**Datei:** `src/index.ts:1563–1577, 907–922, 6622–6629, 7248–7261, 7422–7438, 9194–9206, 11177–11195`

Die neue ID-Bindung schützt vorhandene Antwortobjekte korrekt.

Die zentrale Lesehilfe enthält weiterhin:

```ts
const info = raw?.data ?? raw;
if (!info) return { exists: false, info: null };
```

Damit gelten beispielsweise eine unmittelbar zurückgegebene `null`- oder `undefined`-Antwort als bestätigtes Fehlen der Session.

Der installierte Vertrag unter `node_modules/@opencode/protocol/dist/groups/session.js:202–205` definiert eine erfolgreiche Antwort mit `data: PublicSessionInfo` und einen separaten `SessionNotFoundError`.

Eine leere erfolgreiche Antwort besitzt deshalb keine ausreichende Aussagekraft.

### Auswirkungen

- Session-Reparaturfälle können entfernt werden.
- Ein Teamchat kann als bereits gelöscht journalisiert werden.
- Eine Ersatzsession kann unnötig angelegt werden.
- Automationsprüfungen können auf gespeicherte Eigentumsnachweise für vermeintlich fehlende Sessions zurückfallen.

**Fix:** Ausschließlich bestätigte ressourcenspezifische Not-Found-Fehler als fehlende Session behandeln. Unbrauchbare erfolgreiche Antworten als unbekannten Zustand zurückweisen. Die verbleibenden direkten Get-Aufrufer sollten dieselbe Lesehilfe verwenden.

---

## 🟠 W143 – Mehrdeutige Create-Ergebnisse werden weiterhin in bestimmten Konstellationen akzeptiert

**Bezug:** W135
**Datei:** `src/index.ts:6691–6708, 7054–7099, 7346–7363`

Die neue Prüfung mehrerer vollständig passender aktiver Automationen ist korrekt.

Zwei Konstellationen bleiben offen.

### Automationen mit unterschiedlichen Statuswerten

Die Funktion liefert bereits bei genau einem aktiven Treffer die ID zurück:

```ts
if (ownNewMatches.length === 1)
  return automationIDOf(ownNewMatches[0]);
```

Die Prüfung `ownNewAnyStatus` findet erst anschließend statt.

Existieren zwei neue passende Automationen mit demselben Marker, davon eine aktive und eine pausierte beziehungsweise abgeschlossene, wird die aktive bereits übernommen.

Die andere Ressource bleibt ohne Zuordnung.

Die Recovery-Funktion `findUniqueMatchingAutomation()` ist an dieser Stelle strenger.

### Unterschiedliche direkte und über die Liste gefundene Session-IDs

Bei Agenten- und Team-Sessions wird die direkte Antwort-ID zuerst geprüft. Sobald ihre Get-Prüfung erfolgreich ist, beendet `break` die Kandidatenschleife.

Liefert eine inkonsistente Host-Liste eine andere eindeutige ID mit demselben Marker, kann die zweite Session unberücksichtigt bleiben, obwohl beide Kandidaten über Get bestätigt werden könnten.

**Fix:** Sämtliche nachgewiesenen passenden Marker-Kandidaten vor der Auswahl berücksichtigen. Unterschiedliche direkt und per Liste bestätigte IDs als Konflikt behandeln. Bei Automationen die Mehrdeutigkeit vor der Statusauswahl prüfen.

---

## 🟠 W144 – Die negative Markersuche akzeptiert weiterhin bestimmte ungültige Host-Antworten

**Bezug:** W136
**Datei:** `src/index.ts:1370–1390, 1405–1427, 6696–6720, 7352–7375`

Die neuen Prüfungen auf `null`-Listenelemente, ungültige Markerwerte und numerische `cursor.next`-Werte sind wirksam.

Weitere ungültige Antworten können weiterhin als vollständige Suche ohne Treffer behandelt werden.

Beispiele:

```ts
{ data: [{ id: "   " }] }
```

```ts
{ data: [{ id: "unsupported-id" }] }
```

```ts
{ data: [], cursor: null }
```

Die unterstützte ID-Form wird nur geprüft, wenn der gesuchte Marker bereits gefunden wurde. Ungültige IDs anderer Listeneinträge verhindern die Negativaussage daher nicht.

Der installierte Listenvertrag definiert außerdem `cursor` als Objekt mit optionalem `next` und `previous` (`node_modules/@opencode/protocol/dist/groups/session.js:102–110`).

Ein explizites `cursor: null` wird im aktuellen Parser wie ein Listenende behandelt.

### Weitere Lücke bei Get-Fehlern

Die Create-Verifikatoren behandeln auch technisch fehlgeschlagene Get-Prüfungen als `"foreign"`.

Liefert die Liste gleichzeitig `none`, kann der Erstellungsmarker gelöscht werden, obwohl eine direkte Antwort-ID vorliegt und deren tatsächlicher Zustand unbekannt ist.

**Fix:** Alle Listenelemente vor einer negativen Entscheidung validieren. Fehlerhafte Cursorstrukturen als `unknown` behandeln. Für Get-Prüfungen zwischen bestätigt fremd, bestätigt fehlend und technisch unbekannt unterscheiden.

---

## 🟠 W145 – Offene Session-Marker können trotz widersprüchlicher Nachweise verschwinden; Fehler beim Löschen werden falsch gemeldet

**Bezug:** W136
**Datei:** `src/index.ts:717–726, 754–783, 811–885, 4158–4191, 6710–6717, 7365–7372`

`reconcilePendingSessionCreations()` berücksichtigt inzwischen die gespeicherte `foundSessionID` und erhält den Marker bei mehreren widersprüchlichen Get-/Listen-Konstellationen.

`finalizePendingSessionCreations()` besitzt jedoch einen weiteren Abschlussweg.

Dort genügt die Übereinstimmung der gespeicherten Session-ID mit dem aktuellen Agenten- oder Teamdatensatz, um den Marker zu entfernen.

Die Funktion wird sowohl nach `persist()` als auch nach `persistTeams()` aufgerufen und überprüft dabei sämtliche offenen Marker.

Dadurch kann ein unabhängiger Speichervorgang einen zuvor wegen widersprüchlicher Hostdaten zurückgestellten Marker entfernen.

### Fehlerhafte RPC-Meldung

Beide Create-Pfade verwenden außerdem:

```ts
await clearPendingSessionCreation(createMarker)
  .catch(() => undefined);
```

Anschließend wird bei `provedNone` dennoch gemeldet:

> Der Erstellungsfall wurde geschlossen.

Scheitert das Schreiben von `session-creations.json`, stellt `clearPendingSessionCreation()` den Marker intern wieder her. Die RPC-Meldung behauptet weiterhin dessen erfolgreichen Abschluss.

**Fix:**

- Nur Marker des tatsächlich erfolgreich persistierten Datensatzes abschließen.
- Bereits festgestellte Host-Widersprüche bei unabhängigen Speichervorgängen erhalten.
- Das Ergebnis der Markerentfernung auswerten.
- Bei Schreibfehlern den weiterhin offenen Reparaturfall ausdrücklich melden.

---

## 🟠 W146 – Beschädigte Herkunftsfelder können den Legacy-Migrationsvergleich umgehen

**Bezug:** W139
**Datei:** `src/index.ts:4357–4386, 4428–4430, 4500–4539`

Der Migrationsvergleich berücksichtigt jetzt korrekt:

```ts
existingJournal.baselineAutomationIDs === undefined &&
existingJournal.automationCreateMarker === undefined
```

Beschädigte Herkunftsfelder werden beim Parsen jedoch teilweise verworfen und ausschließlich durch `provenanceConflict: true` repräsentiert.

Beispiele:

```json
{ "baselineAutomationIDs": null }
```

```json
{ "automationCreateMarker": 42 }
```

```json
{ "baselineAutomationIDs": [false] }
```

In diesen Fällen können beide normalisierten Herkunftsfelder `undefined` sein.

Der Migrationsvergleich prüft `existingJournal.provenanceConflict` nicht. Ein ansonsten passendes Migrationsziel kann deshalb trotz beschädigter Herkunftsinformationen akzeptiert und das ursprüngliche Legacy-Journal in Zeile 4539 entfernt werden.

**Fix:** Zusätzlich `existingJournal.provenanceConflict !== true` verlangen. Für den Migrationsvergleich idealerweise bereits die Anwesenheit zusätzlicher Herkunftsfelder in den Rohdaten feststellen.

**Regression:** Die drei bestehenden W139-Varianten unter `tests/review20.test.ts:704–756` um ungültige Einzelwerte und gemeinsam beschädigte Felder erweitern. Beide ursprünglichen Dateien müssen bytegenau erhalten bleiben.

---

# 7. Hinweise

## 🟡 H71 – Einzelne Regressionstests isolieren die beabsichtigte Fehlerursache weiterhin nicht

**Dateien:** `tests/review19.test.ts:426–451`, `tests/review17.test.ts:1402–1428`, `tests/review20.test.ts:251–375`

### K101

Der Test mit einer abweichenden Antwort-ID konstruiert weiterhin das Antwortobjekt aus der fremden Session:

```ts
const info = (real as any)?.data ?? real;
return { data: { ...info, id: createdSid } };
```

Agent und Marker bleiben dadurch fremd.

Eine Implementierung ohne ID-Bindung könnte diesen Kandidaten bereits aufgrund dieser anderen Abweichungen ablehnen.

**Fix:** Bei `get(foreignSid)` den vollständigen tatsächlich neu erzeugten Datensatz einschließlich richtigem Agenten und Marker zurückgeben. Die angefragte ID muss die einzige relevante Abweichung sein.

### K90

Der angepasste Test injiziert den Fehler beim dritten Eigentümer-Write:

```ts
if (ownerWriteCount === 3) throw ...
```

Die anschließende Assertion verlangt jedoch lediglich:

```ts
expect(ownerWriteCount).toBeGreaterThanOrEqual(2);
```

Die Fehler-Injektion selbst wird dadurch nicht ausdrücklich bestätigt.

**Fix:** Das tatsächliche Auslösen des dritten Writes über ein eigenes Flag oder eine entsprechende Zählprüfung bestätigen.

### K103

Der neue Test prüft fehlende und abweichende IDs bei `run` gut.

Bei den übrigen Fällen fehlen teilweise:

- fehlende ID bei `saveTeam`;
- fehlende ID bei Teamlöschung;
- direkte Delegationsbereinigung;
- echte Startup-Lösch-Recovery mit fehlerhafter Get-Antwort.

Der als Recovery bezeichnete Abschnitt ab Zeile 303 ruft eine reguläre `remove`-RPC auf.

**Fix:** Die fehlenden Aufrufer direkt erreichen und jeweils den unveränderten Host- und Journalzustand prüfen.

---

## 🟡 H72 – Neustart-, Hostzustands- und Fehlerkontrollen bleiben teilweise unvollständig

**Dateien:** `tests/review17.test.ts:1362–1373`, `tests/review18.test.ts:1038–1050`, `tests/review20.test.ts:377–474, 478–638`

Positiv bestätigt:

- W129 startet aus dem fehlgeschlagenen Reparatur-Write neu.
- W133 verwendet nun `restartFrom(hp!, ...)`.
- Die Journalexistenz nach der simulierten fehlgeschlagenen Bereinigung wird geprüft.
- K95 überprüft die tatsächliche Prompt-Zustellung über `runTeam`.
- Der neue Restart-Helfer übernimmt reservierte IDs und Instruktionen.

Es verbleiben folgende Lücken:

1. Die kombinierten K90-/W124-Fälle prüfen weiterhin teilweise nur die Existenz der Host-Session.
2. Der K104-Test verwendet im kombinierten Fehlerfall `not.toBe(false)` und akzeptiert damit auch eine fehlende Routine.
3. Die Reparaturprüfung verwendet dort `routine || session`. Ein alleiniger Session-Reparaturfall könnte den Verlust des Routine-Journals verdecken.
4. Die K104-Variante mit fehlgeschlagener Agentenpersistierung fehlt.
5. W135 besitzt keine entsprechende neue Team-Session-Kontrolle.
6. W137 prüft weder eine fehlgeschlagene Restore-Session-Bereinigung noch den unbestätigten Automationsausgang.

**Fix:** Vollständige Host-Datensätze, Automationsziele, Eigentumsdateien, Journalinhalte und relevante Folge-RPCs vergleichen. Bei K104 die aktive Routine und das Routine-Journal jeweils ausdrücklich verlangen.

---

## 🟡 H73 – Dokumentation beschreibt weiterhin weitergehende Garantien

**Dateien:** `README.md:131–135`, `PLAN.md:214–221`, `STATUS.md:171–178`

Die Dokumentation kennzeichnet das Zwanzigstreview korrekt als ausstehend. Die Testzahlen stimmen. Auch die offene Desktop- und Host-Prüfung sind dokumentiert.

Folgende Aussagen sollten bis zur tatsächlichen Absicherung eingegrenzt werden:

| Dokumentierte Aussage | Verbleibende Einschränkung |
|---|---|
| Abweichende Marker direkt journalisierter neuer IDs bleiben offene Konflikte | K105, W141 |
| Unbestätigte Session-Bereinigung deaktiviert die alte Routine nicht dauerhaft | K106 |
| Unbestätigte Automationsausgänge erhalten die benötigte Ersatzsession | K107 |
| Mehrdeutige Marker werden grundsätzlich blockiert | W143 |
| Ausschließlich vollständige validierte Listen lösen Marker auf | W144 |
| Widersprüchliche Get-Antworten halten Marker dauerhaft offen | W145 |
| Zusätzliche Herkunftsfelder bewahren beide Migrationsdateien | W146 |
| Regressionstests isolieren sämtliche geprüften Fehlerursachen | H71, H72 |

**Fix:** Aussagen auf die bestätigten Varianten begrenzen und den Ausgang dieses Reviews einschließlich der verbleibenden Befunde dokumentieren.

---

# 8. Positiv bestätigte Korrekturen

## 8.1 K102 – Markergebundene Signatursuchen

**Dateien:** `src/index.ts:2834–2864, 3244–3278`, `tests/review13.test.ts:1344–1374`, `tests/review20.test.ts:170–249`

Beide Lösch-Recovery-Signatursuchen verlangen jetzt einen Marker und eine vorhandene Baseline.

Die Kandidaten werden anhand des Markers gefiltert, vorhandene Baseline-IDs ausgeschlossen.

Der W99-Positivfall enthält einen gültigen Herkunftsnachweis. Der neue Legacy-Negativfall erhält die fremde Automation und das offene Löschjournal über den Neustart.

**Bewertung:** Der ursprüngliche Fehler bei der reinen Signatursuche ist geschlossen. Die direkte Ersatzübernahme bleibt unter K105 offen.

## 8.2 K103 – ID-Bindung vorhandener Session-Antworten

**Datei:** `src/index.ts:1563–1577, 1645–1688, 1690–1717, 2967–2985, 9580–9595, 10659ff., 10965–10982, 11173–11200`

Die drei Eigentumsfunktionen verlangen jetzt ausdrücklich die Übereinstimmung der Antwort-ID.

Die sicherheitsrelevanten geprüften Aufrufer verwenden die zentrale Lesehilfe oder eine entsprechende direkte ID-Prüfung.

Bestätigt sind insbesondere:

- Delegationsbereinigung;
- Eigentumsprüfung vor Delegationsnutzung;
- Löschschritte;
- Routine-Chat-Prüfung;
- Prompt-Zustellung über `run`;
- Teamänderung;
- Teamlöschung.

Eine bestätigt fehlende Team-Session wird ohne zusätzlichen `session.remove()`-Aufruf journalisiert.

**Bewertung:** Der Kern von K103 ist geschlossen. Leere erfolgreiche Get-Antworten und fehlende Testvarianten bleiben zu behandeln.

## 8.3 K104 – Reihenfolge der regulären Chat-Kompensation

**Datei:** `src/index.ts:9527–9528, 9563–9565`

Die neue Chat-Session wird in beiden regulären Rollbackpfaden vor der Wiederherstellung der alten Routine kompensiert.

Der neue Test bestätigt erfolgreiche Wiederherstellung bei archivierter und fehlender Alt-Session einschließlich zweier Neustarts.

**Bewertung:** Die unmittelbare Reihenfolge ist korrigiert. Die übergreifende Behandlung der Markersperre bleibt unter K106 offen.

## 8.4 W135 – Mehrere aktive Automationstreffer

**Datei:** `src/index.ts:7069–7079`

Mehrere neue, vollständig passende aktive Automationen mit eigenem Marker werden nun auch bei vorhandener direkter Antwort-ID als unbestätigter Ausgang behandelt.

Agenten- und Team-Sessions erkennen ein explizit mehrdeutiges Suchergebnis ebenfalls vor einer direkten Übernahme.

**Bewertung:** Der ursprüngliche Mehrfachtrefferfall ist korrigiert.

## 8.5 W137 – Gemeinsame Kompensation bei bestätigten Fehlern

**Datei:** `src/index.ts:5917–5933, 7525–7548, 7625–7634`

Die bisher isolierten Session-Remove-Aufrufe wurden durch die gemeinsame Kompensationsfunktion ersetzt.

Die Baseline-Erfassung liegt jetzt innerhalb des kompensierenden Bereichs.

Der W137-Test bestätigt die Entfernung der neu angelegten Restore-Session nach fehlgeschlagener Baseline-Ermittlung.

**Bewertung:** Bestätigte Fehler vor der Automationsanlage sind besser abgesichert. K107 bleibt kritisch.

## 8.6 W138 – JSON-Validierung

**Datei:** `src/index.ts:99–129, 6164, 6177–6187, 6215–6219`
**Vertrag:** `node_modules/@opencode/schema/dist/automation.js:38–43, 79–83, 91–113`

Die aktuelle Validierung umfasst:

- endliche Zahlen;
- Strings, Boolean und `null`;
- rekursive Arrays;
- einfache Objekte;
- Rekursionsschutz über `WeakSet`;
- Zurückweisung von `Map`, `Set`, `Date` und weiteren ungeeigneten Objektformen;
- rekursive Prüfung von `event.args`;
- allgemeine Prüfung von `state`.

Die neuen Tests enthalten gültige und ungültige Kontrollfälle.

**Bewertung: Die wesentlichen Beanstandungen aus W138 sind geschlossen.**

## 8.7 H68/H69 – Verbesserte ältere Regressionstests

| Fall | Bestätigung |
|---|---|
| K17 Mehrdeutigkeit | Beide Kandidaten erhalten gültige Marker |
| K17 Triggervergleich | Beide Kandidaten besitzen denselben Marker |
| Zeitzonenvergleich | Negative Kandidaten besitzen den erwarteten Marker |
| H47 | Baseline und Marker ergänzt |
| K99 | Session-Verzeichnis zwischen Journal und Bestand angeglichen |
| W129 | Neustart nach fehlgeschlagenem Reparatur-Write |
| W133 | Neustart aus der tatsächlich fehlgeschlagenen Instanz |
| K95 | Fremde Prompt-Zustellung ausdrücklich ausgeschlossen |

Die verbleibenden Lücken sind unter H71 und H72 beschrieben.

---

# 9. Dokumentation und offene externe Prüfungen

## 9.1 Projektregeln und Reviewstatus

Der geprüfte Stand entspricht hinsichtlich des bisherigen Bootstrap-Ablaufs den Vorgaben aus `AGENTS.md`.

- Das Repository besitzt weiterhin keinen Commit.
- Die einmalige Bootstrap-Ausnahme wurde noch nicht verbraucht.
- Das Neunzehntreview ist gestagt.
- `PLAN.md` markiert die neuen Korrekturen weiterhin als teilweise umgesetzt.
- `STATUS.md` dokumentiert die 336 erfolgreichen Tests.
- Die Freigabe durch das Zwanzigstreview wird noch nicht als erfolgt dargestellt.

Die Review-Berichte werden gemäß `docs/reviews/README.md:7–9` durch den Hauptagenten abgelegt.

## 9.2 Manueller Desktop-Test

| Bereich | Status |
|---|---|
| Panel nach Plugin-Reload sichtbar | ✅ Laut Auftraggeber bestätigt |
| Agenteneditor | ⏳ Offen |
| Chat und frühere Chats | ⏳ Offen |
| Team-Board und Delegation | ⏳ Offen |
| Routinen | ⏳ Offen |
| Import, Export und Dateioperationen | ⏳ Offen |

Die 20 erfolgreichen GUI-Tests verbessern die automatisierte Absicherung. Der tatsächliche vollständige Desktop-Klicktest steht weiterhin aus.

## 9.3 W107 – Tatsächliche Read/Grep-Host-Semantik

Die Host-Semantik für die Secret-Matcher bleibt unabhängig unbestätigt.

Die vorhandenen Permission-Tests bestehen. Der installierte Host-Vertrag und die lokalen Testsimulationen belegen die tatsächliche Durchsetzung sämtlicher Read-/Grep-Ressourcenmuster im laufenden Desktop-System weiterhin nicht.

**Bewertung: W107 bleibt offen.**

## 9.4 GitHub-CI

Ein tatsächlicher GitHub-CI-Lauf des Bootstrap-Stands ist vor dem ersten Push noch nicht verfügbar.

Die lokale Quality-Chain ist erfolgreich. Das ersetzt den späteren Nachweis des GitHub-Jobs `quality` nicht.

---

# 10. Checkliste für das Einundzwanzigstreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K105:** Direkte und verschachtelte Ersatzautomations-IDs gegen Marker und Baseline prüfen.
- [ ] **K105:** Positive und negative direkte Ersatzübernahmen bei vorhandenem Agenten über Neustarts testen.
- [ ] **K106:** Gemeinsame Behandlung blockierter Session-Erstellung in Startup-Recovery, Routine-Save und `newChat`.
- [ ] **K106:** Prozessabbruch zwischen alter Automationslöschung und Session-Kompensation simulieren.
- [ ] **K106:** Fehlende und archivierte Alt-Sessions mit fehlgeschlagener Agentenpersistierung und kombinierten Bereinigungsfehlern prüfen.
- [ ] **K107:** Ersatzsession bei unbestätigtem Automationsausgang erhalten.
- [ ] **K107:** Verlorene Create-Antwort und ausgefallene Automationsliste mit tatsächlich neu angelegter Ersatzsession kombinieren.

## Priorität 2 – Funktionale Korrekturen

- [ ] W141 – `finalState`, `completed` und wiederhergestellte IDs in die Herkunftsprüfung einbeziehen.
- [ ] W142 – Leere erfolgreiche Get-Antworten als unbekannten Zustand behandeln.
- [ ] W143 – Unterschiedliche direkte und gelistete Kandidaten sowie gemischte Automationsstatus berücksichtigen.
- [ ] W144 – Sämtliche Listenelemente und fehlerhafte Cursorstrukturen vor negativen Entscheidungen prüfen.
- [ ] W145 – Markerabschluss an den tatsächlich gespeicherten Vorgang binden und Schreibfehler korrekt melden.
- [ ] W146 – Beschädigte Herkunftsfelder beim Legacy-Migrationsvergleich berücksichtigen.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] H71–H73 berücksichtigen.
- [ ] Alle bisherigen 336 Tests erhalten.
- [ ] K101 mit vollständig passendem fremd zurückgegebenem Session-Datensatz isolieren.
- [ ] Tatsächliches Auslösen der K90-Fehler-Injektion bestätigen.
- [ ] K103 für Delegationsbereinigung und Startup-Lösch-Recovery ergänzen.
- [ ] Vollständige Host-Datensätze und erforderliche RPC-Sperren prüfen.
- [ ] Routine-Journal und aktive Routinenkonfiguration separat bestätigen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-23-zwanzigstreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Bootstrap-Stand erfasst | ✅ |
| Keine zusätzlichen Arbeitsbaumänderungen | ✅ |
| Quality-Chain erfolgreich | ✅ |
| 336 Tests erfolgreich | ✅ |
| Bisherige 327 Tests zahlenmäßig erhalten | ✅ |
| Neun zusätzliche Review-20-Tests | ✅ |
| Projekt-Whitespace-Check erfolgreich | ✅ |
| Allgemeiner Git-Whitespace-Check | ✅ Laut Auftraggeber |
| Beide lokalen Gitleaks-Scans | ✅ Laut Auftraggeber |
| Produktionsabhängigkeiten-Audit | ✅ Laut Auftraggeber |
| Neunzehntreview dokumentiert | ✅ |
| Sämtliche kritischen Findings geschlossen | ❌ |
| Vollständiger Desktop-Klicktest | ⏳ |
| Tatsächliche Read/Grep-Hostprüfung | ⏳ |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

**Endergebnis: 🔴 Nachreview erforderlich.**

Die höchste Priorität haben K105 wegen der möglichen Übernahme fremder Automationen, K106 wegen der dauerhaften Deaktivierung einer bisherigen Routine und K107 wegen der Entfernung einer möglicherweise noch benötigten Automations-Zielsession.

Ich habe keine Dateien geändert, keinen Commit erstellt, keinen Push durchgeführt und Gitleaks nicht selbst ausgeführt. Der abschließende Git-Status bestätigt weiterhin ausschließlich die 94 gestagten Dateien.
