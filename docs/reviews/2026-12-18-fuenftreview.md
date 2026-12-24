# Fünftreview – OpenCode Bots

**Datum:** 18.12.2026
**Reviewer:** Repo-Reviewer (`bot-repo-reviewer-0sxab`)
**Modell:** `openai/gpt-6.3-astra`, Variante `high`
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main`
**Prüfstand:** Vollständiger gestagter Arbeitsstand vor dem Bootstrap-Commit

## 1. Gesamtergebnis

# 🔴 Nachreview erforderlich

Die Korrekturen des Viertreviews haben den Stand deutlich verbessert. Die lokale Quality-Chain ist vollständig grün, die Testumgebung ist für den regulären Vitest-Lauf wirksam isoliert, und mehrere bisher offene Fehlerfälle sind nachvollziehbar behoben.

**Die Freigabe für den Bootstrap-Commit und den anschließenden Push kann ich dennoch nicht erteilen.**

Besonders relevant sind zwei Ergebnisse:

- Das tatsächlich installierte OpenCode-Plugin-SDK stellt serverseitig eine Methode nicht bereit, die der Code zur Wiederherstellung pausierter Routinen benötigt. Der Test-Mock verdeckt diesen Unterschied.
- Das neue Routine-Journal schützt mehrere Fehlerfälle, gewährleistet aber noch keine vollständige Wiederherstellung nach einem Neustart.

| Kategorie | Ergebnis |
|---|---:|
| 🔴 Kritische Findings | **4** |
| 🟠 Warnungen | **7** |
| 🟡 Hinweise | **3** |
| Gestagte Dateien | 48 |
| Hinzugefügte Zeilen | 20.040 |
| Vitest-Testdateien | 7 |
| Bestandene Tests | **84/84** |
| Davon Server-Tests | 54 |
| Lint | ✅ |
| Typecheck | ✅ |
| Build | ✅ |
| GUI-Bundle-Abgleich | ✅ |
| Gestagter Whitespace-Check | ✅ |
| Bootstrap-Freigabe | ❌ |

---

## 2. Prüfauftrag und geprüfter Stand

### 2.1 Auftrag

Erneute unabhängige Prüfung des vollständigen gestagten Repository-Stands, insbesondere:

- K11–K12 aus dem Viertreview;
- W33–W40;
- H13–H15;
- neue globale Testisolation;
- Regressionstests und Fehler-Injektionen;
- Wiederherstellung nach Persistenzfehlern;
- tatsächliche Kompatibilität mit dem installierten OpenCode-SDK;
- Berechtigungen, Datenintegrität, Sessions und Team-Delegationen;
- Dokumentation, CI und Bootstrap-Voraussetzungen.

### 2.2 Git-Stand

Unabhängig geprüft:

```bash
git status --short --branch
git diff --stat
git diff --staged --stat
git diff --staged --check
git log -5 --oneline
git diff --staged --raw --abbrev=12
git ls-files -s
```

Ergebnis:

- Git-Repository vorhanden.
- Branch `main`.
- Noch kein Commit vorhanden.
- 48 vollständig gestagte Dateien.
- 20.040 hinzugefügte Zeilen.
- Keine ungestagten Änderungen.
- Keine zusätzlichen unversionierten Dateien im angezeigten Arbeitsstand.
- Keine Beanstandungen durch `git diff --staged --check`.

Die Fehlermeldung von `git log` ist für ein Repository ohne ersten Commit erwartungsgemäß.

### 2.3 Referenz des geprüften Index

Da noch kein Commit existiert, dienen folgende gekürzte Git-Blob-IDs zur eindeutigen Identifikation des geprüften Stands:

| Datei | Blob-ID |
|---|---|
| `src/index.ts` | `723f6a741fdf` |
| `src/shell-policy.ts` | `1360088940c2` |
| `src/permissions.ts` | `4e18877b8999` |
| `src/templates.ts` | `7ef2e45b7b46` |
| `src/gui.tsx` | `4997ea5b536b` |
| `src/gui/AgentsPanel.tsx` | `51dab76438b8` |
| `src/gui/notifications.ts` | `49f271aad98d` |
| `tests/server.test.ts` | `00b73fe80c62` |
| `tests/permissions.test.ts` | `ee7c5db578d6` |
| `tests/harness.ts` | `082a20e78d6c` |
| `tests/setup.ts` | `c2d8a2e7d320` |
| `tests/notifications.test.ts` | `f5d3b20861b5` |
| `vitest.config.ts` | `d15c61744eeb` |
| `gui-experimental.cjs` | `de64708d427f` |
| `package-lock.json` | `af181f8138b1` |
| `PLAN.md` | `ce0f3f7982e6` |
| `STATUS.md` | `9a06a96a6564` |

Der geprüfte Stand unterscheidet sich damit nachvollziehbar vom Viertreview.

---

## 3. Unabhängige Quality-Chain

Ausgeführt:

```bash
npm run check
```

### 3.1 Ergebnis

| Schritt | Ergebnis |
|---|---|
| `oxlint src tests` | ✅ Erfolgreich |
| `tsc --noEmit` | ✅ Erfolgreich |
| `vitest run` | ✅ 84/84 Tests |
| `vite build` | ✅ Erfolgreich |

Vitest-Ausgabe:

```text
RUN v5.1.2

Test Files  7 passed (7)
     Tests  84 passed (84)
  Start at  18:06:30
  Duration  840ms
```

Build-Ausgabe:

```text
vite v7.3.8 building client environment for production...
✓ 12 modules transformed.

./gui-experimental.cjs  137.07 kB │ gzip: 40.63 kB

✓ built in 217ms
```

Die bekannte Vite-Warnung zum Ausgabeverzeichnis erschien weiterhin. Sie ist in `vite.config.ts:4–6` dokumentiert.

### 3.2 Bundle-Abgleich

Nach dem Build unabhängig ausgeführt:

```bash
git diff --exit-code -- gui-experimental.cjs
git diff --exit-code
```

Beide Befehle waren erfolgreich.

**Das erzeugte GUI-Bundle stimmt mit dem gestagten Bundle überein.** Der Build hat keine verbleibenden Unterschiede zum Index erzeugt.

### 3.3 Entwicklung der Testsuite

| Review | Testdateien | Tests | Server-Tests |
|---|---:|---:|---:|
| Erstreview | – | 22 | – |
| Zweitreview | – | 42 | – |
| Drittreview | – | 51 | 28 |
| Viertreview | 6 | 61 | 38 |
| Fünftreview | 7 | **84** | **54** |

Gegenüber dem Viertreview sind 23 Tests hinzugekommen, davon 16 Server-Tests.

Die Erweiterung ist substanziell. Insbesondere die kontrollierten Fehler-Injektionen und die gezielten Unterbrechungen asynchroner Abläufe sind sinnvoll.

---

## 4. Nachprüfung der Viertreview-Findings

| ID | Gegenstand | Bewertung |
|---|---|---|
| K11 | Git-Optionsparser überspringt Positionsargumente | ✅ Ursprünglicher Fehler behoben; verbleibender Secret-Schutz siehe K16 |
| K12 | Automation verliert nach Persistenzfehler ihre Zuordnung | 🟠 Teilweise behoben; K14, K15 und W41 offen |
| W33 | Nicht eingebauter Vitest-Reporter | ✅ Behoben |
| W34 | Memory vor scheiterndem Routinewechsel gespeichert | ✅ Ursprünglicher Ablauf behoben; weiterer Fehlerpfad siehe W42 |
| W35 | `previousSessions` vor erfolgreicher Session-Erstellung verändert | ✅ Behoben |
| W36 | Unsichtbare Rollback-Fehler | ✅ Geforderte drei Kombinationen behoben |
| W37 | Später Delegationsabbruch | 🟠 Geforderte Kernfälle behoben; verbleibendes Zeitfenster siehe W43 |
| W38 | Interne Symlink-Isolation | ✅ Statische Querverweise abgewehrt; Reihenfolgeproblem siehe W44 |
| W39 | Memory zusätzlich in `agents.json` | ✅ Behoben |
| W40 | Nicht verankerte Not-found-Tags und Codes | ✅ Behoben |
| H13 | Veraltetes Delegationslimit in Vorlage | ✅ Behoben |
| H14 | Fehlender GUI-Benachrichtigungstest | ✅ Behoben |
| H15 | Vorgesehene Git-Leseformen blockiert | ✅ Behoben |

### 4.1 K11 – Git-Argumentparser

**Fundstellen:** `src/shell-policy.ts:32–153, 358–478`, `tests/permissions.test.ts:246–275`

Der Parser unterscheidet jetzt zwischen:

- Optionen ohne Wert;
- Optionen mit zwingendem Wert;
- Optionen mit optionalem Wert;
- angehängten numerischen Kurzoptionen;
- numerischen Log-Limits;
- Positionsargumenten;
- Pfaden nach `--`.

Der konkrete Fehler des Viertreviews ist geschlossen. Eine alleinstehende Option mit optionalem Wert vor einem weiteren Positionsargument wird nicht automatisch freigegeben.

Auch die benötigten Reviewer-Befehle funktionieren inzwischen:

| Befehl | Ergebnis |
|---|---|
| `git log -5 --oneline` | Freigegeben; Git meldet erwartungsgemäß fehlende Historie |
| `git diff --staged --raw --abbrev=12` | Erfolgreich |
| `git diff --exit-code -- gui-experimental.cjs` | Erfolgreich |

Der verbleibende Unterschied zwischen den Secret-Dateiregeln und der Git-Pfadprüfung ist unter K16 beschrieben.

### 4.2 K12 – Routine-Journal

**Fundstellen:** `src/index.ts:488–558, 801–819, 1304–1360, 1584–1796, 2449–2541`

Positiv:

- Schreibbarkeitsprüfung vor externen Routineänderungen.
- Atomare Journaldatei.
- Erfassung von vorheriger und neuer Routine.
- Speicherung der neuen Automation-ID.
- Kompensationsversuch bei fehlgeschlagener Persistierung.
- Sichtbare Fehlermeldungen bei fehlgeschlagener Bereinigung.
- Wiederaufnahme einer verbliebenen Automation-ID bei einem bestehenden Agenten.

Die neuen Tests in `tests/server.test.ts:1206–1318` bestätigen mehrere dieser Verbesserungen.

Offen bleiben insbesondere:

- erstmalige Erstellung eines Agenten mit Routine;
- vollständige Wiederherstellung der zugehörigen Session;
- Schutz eines noch offenen Journals vor einem nachfolgenden Vorgang;
- Wiederherstellung einer zuvor existierenden Routine nach erfolgreicher Bereinigung des Ersatzes;
- erneutes Speichern nach dem simulierten Neustart.

### 4.3 W33 – Eingebaute Vitest-Reporter

**Fundstellen:** `src/shell-policy.ts:589–603`, `tests/permissions.test.ts:277–291`

Die Reporter-Allowlist wurde gegen die tatsächlich installierte Implementierung geprüft:

`node_modules/vitest/dist/chunks/cli-api.9v9AxcPO.js:10863–10900`

Alle elf zugelassenen Reporter sind in der installierten `ReportersMap` vorhanden.

`basic` wurde entfernt. Der Regressionstest kontrolliert sowohl die vollständige Allowlist als auch die Ablehnung unbekannter Reporter.

**Bewertung: behoben.**

### 4.4 W34–W36 – Memory, Chat-Historie und Rollbacks

Die neuen Tests prüfen die geforderten Fälle:

| Testfall | Fundstelle |
|---|---|
| Routine-Löschfehler lässt Memory unverändert | `tests/server.test.ts:1321–1346` |
| Fehlgeschlagene Session-Erstellung erhält Historie und Routine | `tests/server.test.ts:1348–1378` |
| Rückgabe eines bereits übergebenen Teamchats scheitert | `tests/server.test.ts:1382–1407` |
| Rücknahme des Lead-Wechsels scheitert | `tests/server.test.ts:1409–1436` |
| Rückverschiebung einer Agentensession scheitert | `tests/server.test.ts:1438–1467` |

`describeSessionState()` in `src/index.ts:1433–1441` verbessert die Diagnose erheblich.

Die geforderten Rollback-Fehler werden sichtbar gemacht und durch Tests abgesichert.

### 4.5 W37 – Später Delegationsabbruch

**Fundstellen:** `src/index.ts:2062–2103, 2870–2905`

Die Delegation bleibt bis zur Ergebnisübernahme registriert. Abbruchprüfungen erfolgen jetzt auch nach:

- dem abschließenden Kontextabruf;
- dem Entfernen der temporären Session;
- der Aktualisierung der GUI;
- der erneuten Prüfung von Team und Mitgliedschaft.

Fehler von `stopTeam` beim Unterbrechen der Sessions werden gesammelt und zurückgegeben.

Die neuen Tests in `tests/server.test.ts:1470–1545` bestätigen die beiden konkret geforderten späten Abbruchzeitpunkte und den Interrupt-Fehler.

Ein weiteres Zeitfenster besteht während des eigentlichen Board-Schreibvorgangs, siehe W43.

### 4.6 W38 – Interne Symlink-Isolation

**Fundstellen:** `src/index.ts:72–99`, `tests/server.test.ts:1547–1588`

Die Prüfung vergleicht den real aufgelösten Pfad mit dem erwarteten konkreten Ziel.

Der neue Test erzeugt zwei Teams und einen Querverweis zwischen ihren Board-Dateien. Er kontrolliert Lesen, Schreiben, Speichern, Löschen und Tool-Zugriff sowie den unveränderten Inhalt des fremden Boards.

Der statische Querzugriff wird zuverlässig abgewiesen.

Die weiterhin getrennte Prüfung und Dateiverwendung ist keine vollständige Absicherung gegen gleichzeitige externe Pfadwechsel. Für den geprüften statischen Fehlerfall ist die Korrektur wirksam.

### 4.7 W39 – Memory-Duplikate

**Fundstellen:** `src/index.ts:339–343, 473–478, 775–778, 1505–1506`

Das Memory-Feld wird jetzt beim Laden, beim Erzeugen des persistenten Records und nochmals beim Serialisieren entfernt.

Die Tests in `tests/server.test.ts:1590–1640` kontrollieren:

- erstmaliges Speichern;
- Ersetzen;
- Leeren;
- Laden und erneutes Speichern eines alten Datensatzes mit zusätzlichem Memory-Feld.

**Bewertung: behoben.**

### 4.8 W40 – Not-found-Erkennung

**Fundstellen:** `src/index.ts:133–171`, `tests/server.test.ts:1642–1736`

Tags und Codes werden jetzt über verankerte reguläre Ausdrücke geprüft. Längere Namen mit bloßem Teiltreffer sowie unpassende HTTP-Statuscodes werden abgelehnt.

Die tatsächlich installierten OpenCode-Protokollfehler heißen `SessionNotFoundError` und `AutomationNotFoundError`. Beide werden von der korrigierten Implementierung berücksichtigt.

**Bewertung: behoben.**

### 4.9 H13–H15

- `src/templates.ts:713` verwendet jetzt das korrekte Delegationslimit pro Team-Chat einschließlich Reset-Bedingungen.
- `src/gui.tsx:122–142` verwendet den neuen Benachrichtigungshelfer.
- `src/gui/notifications.ts:27–77` enthält die Zuordnung mit Refresh und Metadaten-Fallback.
- `tests/notifications.test.ts:36–108` kontrolliert die einmalige richtige Benachrichtigung und unbekannte Sessions.
- Die drei benötigten Git-Leseformen sind in `tests/permissions.test.ts:265–275` abgesichert und wurden während des Reviews erfolgreich aufgerufen.

**Bewertung: alle drei Hinweise inhaltlich erledigt.**

---

# 5. 🔴 Kritische Findings

## K13 – Der echte Server-Adapter unterstützt das im Routinewechsel verwendete `automation.pause()` nicht

**Dateien:**

- `package.json:6–8`
- `src/index.ts:1252–1291, 1320–1330, 1603–1634`
- `tests/harness.ts:314–365`
- `tests/server.test.ts:320–414`
- `node_modules/@opencode/plugin/dist/promise/plugin.d.ts:41–42`
- `node_modules/@opencode/plugin/dist/promise/adapter.js:295–299`

### Befund

Das Repository verwendet `@opencode/plugin@2.5.1`.

Die tatsächlich installierte Typdefinition des Server-Plugin-Kontexts enthält:

```ts
readonly automation: Pick<
  OpenCodeClient["experimental"]["automation"],
  "create" | "list" | "delete"
>;
```

Auch der installierte Promise-Adapter erzeugt zur Laufzeit ausschließlich die drei entsprechenden Methoden:

```js
automation: {
  create: adaptApiMethod(...),
  list: adaptApiMethod(...),
  delete: adaptApiMethod(...),
},
```

Im Servercode wird das Objekt dagegen zu `any` umgewandelt:

```ts
const automation = ctx.experimental.automation as any;
```

Anschließend wird beim Wiederherstellen einer pausierten Routine aufgerufen:

```ts
await automation.pause({ automationID: String(id) });
```

Diese Methode ist im geprüften Server-Adapter nicht vorhanden.

Der vollständige OpenCode-Client besitzt zwar `pause` und `resume`. Das erklärt, warum der GUI-Pfad in `src/gui/AgentsPanel.tsx:511–520` diese Methoden verwenden kann. Der Server-Plugin-Kontext erhält jedoch eine eingeschränkte Auswahl.

### Konkreter Fehlerablauf

1. Eine bestehende Automation ist pausiert.
2. Der Nutzer startet einen neuen Chat oder verändert den Zeitplan.
3. Der Server erkennt die bestehende Automation als pausiert.
4. Die bisherige Automation wird gelöscht.
5. Die Ersatzautomation wird erstellt.
6. Der Aufruf von `automation.pause()` scheitert wegen der fehlenden Methode.
7. Die Ersatzautomation wird nach Möglichkeit wieder gelöscht.

Damit kann ein regulärer Chatwechsel oder eine Routinebearbeitung eine bestehende pausierte Routine verlieren.

Scheitert zusätzlich die Bereinigung, kann der Ersatz aktiv bleiben.

### Warum die Tests grün sind

Der Harness stellt zusätzliche Methoden bereit:

```ts
get: async (...) => { ... },
pause: async (...) => { ... },
resume: async (...) => { ... },
```

Diese entsprechen dem vollständigen Client, aber nicht der eingeschränkten Server-Schnittstelle.

Der Test `preserves a paused automation when recreating after newChat` bestätigt daher ein Verhalten, das mit dem geprüften Server-Adapter so nicht verfügbar ist.

### Risiko

- Verlust einer bestehenden Routine.
- Unbeabsichtigte Aktivierung zuvor pausierter Aufgaben.
- Zusätzliche Modellkosten.
- Falsches Sicherheitsgefühl durch erfolgreiche Mock-Tests.

### Fix

- Die serverseitige Automation-Schnittstelle gemäß dem tatsächlichen SDK typisieren.
- Den `any`-Cast für diese Schnittstelle entfernen.
- Bei pausierten Routinen vor dem Löschen prüfen, ob der erforderliche Zustand mit den verfügbaren APIs sicher wiederhergestellt werden kann.
- Ist das nicht möglich, die Änderung vor der ersten destruktiven Operation mit einer verständlichen Fehlermeldung abbrechen.
- Den Harness standardmäßig auf die real verfügbare Server-Schnittstelle begrenzen.

### Pflicht-Regressionstests

1. Server-Kontext besitzt ausschließlich `create`, `list` und `delete`.
2. Pausierte Routine und `newChat`.
3. Pausierte Routine und Zeitplanänderung.
4. Bestehende pausierte Automation bleibt bei fehlender Unterstützung unverändert.
5. Aktive Routinen funktionieren weiterhin.
6. Falls künftig eine zusätzliche unterstützte Schnittstelle verwendet wird, deren Vertrag separat testen.

**Bewertung:** Blockierend. Hier liegt ein unabhängig bestätigter Unterschied zwischen Mock und installiertem Runtime-Adapter vor.

---

## K14 – Das Routine-Journal kann eine verbliebene Automation dauerhaft verlieren

**Dateien:**

- `src/index.ts:488–558`
- `src/index.ts:744–752, 799–819`
- `src/index.ts:1492–1504, 1589–1598`
- `src/index.ts:1757–1796`
- `src/index.ts:2541`
- `tests/server.test.ts:1206–1318`

### Befund A: Neuer Agent existiert noch nicht in `agents.json`

Die Wiederherstellung sucht ausschließlich nach einem bereits vorhandenen Agenten:

```ts
const target = loaded.find(
  (record) => record.id === journal.agentId
);
```

Ist dieser nicht vorhanden, wird das Journal entfernt:

```ts
} else if (!target) {
  await clearRoutineJournal().catch(() => undefined);
}
```

### Konkreter Ablauf

1. Der Nutzer erstellt einen neuen Agenten mit aktiver Routine.
2. Eine neue Session wird angelegt.
3. Die Automation wird erfolgreich erstellt.
4. Die neue Automation-ID wird im Journal gespeichert.
5. Die abschließende Persistierung von `agents.json` scheitert.
6. Die Bereinigung der neuen Automation scheitert ebenfalls.
7. OpenCode startet neu.
8. Die bisherige `agents.json` enthält den neuen Agenten noch nicht.
9. `loadRecords()` entfernt das Journal.

Die externe Automation kann damit weiterhin aktiv sein, während ihre einzige dauerhafte lokale Zuordnung gelöscht wird.

Falls `agents.json` vollständig fehlt, kehrt `loadRecords()` bereits in Zeile 751 zurück. Das vorhandene Journal wird in diesem Fall überhaupt nicht verarbeitet.

### Befund B: Ein weiterer Vorgang kann ein offenes Journal überschreiben

Es gibt genau eine gemeinsame Datei:

```ts
routine-journal.json
```

Ein nachfolgender Routinewechsel kann diese Datei überschreiben. Ein erfolgreicher gewöhnlicher Save oder Chatwechsel entfernt sie außerdem teilweise unabhängig davon, ob der jeweilige Vorgang der Eigentümer des offenen Journals ist.

Die RPC-Sperre verhindert gleichzeitige Operationen innerhalb einer Plugin-Instanz. Sie schützt keinen abgeschlossenen, aber noch reparaturbedürftigen Vorgang vor einer späteren Operation.

### Risiko

- Dauerhaft verwaiste Automationen.
- Hintergrundausführungen ohne erreichbaren Agenten.
- Doppelte Automationen bei erneuter Agentenerstellung.
- Fehlende Kontrolle über laufende Kosten.

### Fix

- Wiederherstellungsinformationen pro Agent oder Transaktion speichern.
- Eine eindeutige Vorgangs-ID verwenden.
- Journal ausschließlich nach bestätigtem Abschluss des zugehörigen Vorgangs entfernen.
- Fehlende Agenten als offenen Wiederherstellungsfall behandeln.
- Das Journal auch dann prüfen, wenn `agents.json` nicht vorhanden ist.
- Bei nicht auflösbaren Wiederherstellungszuständen eine sichtbare Reparatur anbieten oder weitere kollidierende Änderungen blockieren.

### Pflicht-Regressionstests

1. Neuen Agenten mit Routine erstellen.
2. Finale Persistierung und anschließende Bereinigung scheitern lassen.
3. Neustart mit altem Agentenbestand simulieren.
4. Neustart mit vollständig fehlender `agents.json` simulieren.
5. Zweiten Agenten speichern, während der erste Reparaturfall offen ist.
6. Kontrollieren, dass die ursprüngliche Automation dauerhaft auffindbar bleibt.
7. Erneute Erstellung oder Reparatur darf keine zweite aktive Automation erzeugen.

**Bewertung:** K12 bleibt in diesem Ablauf offen.

---

## K15 – Neustart übernimmt die Automation-ID, aber nicht die zugehörige Session

**Dateien:**

- `src/index.ts:492–498`
- `src/index.ts:785–789, 801–815`
- `src/index.ts:1255–1268`
- `src/index.ts:2444–2453, 2498–2536`
- `tests/server.test.ts:1212–1248, 1283–1317`

### Befund

Das Journal enthält:

```ts
type RoutineJournal = {
  version: 1;
  agentId: string;
  oldRoutine: AgentRecord["routine"];
  newRoutine: AgentRecord["routine"];
  newAutomationId: string | null;
};
```

Es enthält keine Informationen über:

- die neue `sessionID`;
- das neue `sessionDirectory`;
- die aktualisierten `previousSessions`;
- den tatsächlich erreichten Zustand des Chatwechsels.

Beim Wiederherstellen wird lediglich `target.routine` ersetzt. Die Session-Felder bleiben aus der bisherigen `agents.json` erhalten.

Die Automation selbst wurde hingegen ausdrücklich für die neue Session angelegt:

```ts
action: {
  type: "prompt",
  prompt: actionPrompt,
  to: { session: sessionID },
}
```

### Konkreter Zustand nach dem Neustart

| Eigenschaft | Zustand |
|---|---|
| Aktiver Chat im Agentenrecord | Alte Session |
| Automation-ID | Neue Automation |
| Ausführungsziel der Automation | Neue Session |
| Chat-Historie | Alter Stand |

Der Agent kann dadurch beim manuellen Öffnen einen anderen Chat anzeigen als denjenigen, in dem seine Routine arbeitet.

Das kann auch beim normalen Speichern auftreten, wenn für einen bereits vorhandenen Agenten erstmals eine Session zur Routineerstellung erzeugt wird.

### Lücke im Regressionstest

Der Neustarttest prüft:

```ts
expect(reloaded.routine?.automationId).toBe(leakedID);
expect(reloaded.routine?.enabled).toBe(true);
expect(h2.automations.size).toBe(1);
```

Er prüft weder die Zielsession noch die Historie.

Außerdem startet `tests/harness.ts:79` mit einer leeren Session-Map. Die verbliebenen Automationen werden übernommen, die zugehörigen Sessions dagegen nicht.

### Risiko

- Falscher Chat wird geöffnet.
- Routineergebnisse erscheinen in einer nicht mehr korrekt zugeordneten Session.
- Alte oder neue Chats fehlen in der vorgesehenen Historie.
- Spätere Änderungen können eine inkonsistente Zuordnung dauerhaft speichern.

### Fix

- Die vollständige für die Wiederherstellung notwendige Session-Zuordnung journalisieren.
- Beim Neustart die tatsächliche Automation einschließlich Zielsession überprüfen.
- Die Session-Zuordnung und Routine gemeinsam wiederherstellen.
- Den reparierten Zustand erfolgreich persistieren, bevor das Journal entfernt wird.
- Veraltete Journale nicht ungeprüft über einen inzwischen neueren Agentenstand legen.

### Pflicht-Regressionstests

1. Alte und neue Session beim simulierten Neustart erhalten.
2. `reloaded.sessionID` entspricht der Zielsession der Automation.
3. `sessionDirectory` stimmt überein.
4. Die vorherige Session ist genau einmal in `previousSessions` enthalten.
5. `ensureSession` erzeugt nach der Wiederherstellung keine zusätzliche Session.
6. Erneutes Speichern erzeugt keine zusätzliche Automation.
7. Zweiter Neustart ohne Journal liefert weiterhin denselben konsistenten Zustand.

**Bewertung:** Die Wiederherstellung der ID allein erfüllt die Anforderung von K12 noch nicht.

---

## K16 – Git-Pfadprüfung und allgemeiner Secret-Schutz verwenden unterschiedliche Dateidefinitionen

**Dateien:**

- `src/permissions.ts:73–96`
- `src/shell-policy.ts:340–355, 367–435`
- `src/index.ts:2187–2203`
- `tests/permissions.test.ts:145–153, 246–275`
- `README.md:80–81`

### Befund

Die allgemeinen Secret-Regeln schützen unter anderem:

```ts
"*.env"
"*.env.*"
"*credentials*"
"*secrets*"
```

Die Git-Pfadprüfung verwendet dagegen einen separaten regulären Ausdruck:

```ts
const SECRET_PATH_PATTERN = /.../i;
```

Die dortigen Regeln für `.env`, `credentials` und `secrets` erwarten einen bestimmten Beginn des jeweiligen Dateisegments.

Dadurch unterscheiden sich die geschützten Dateimengen.

Beispielsweise wird eine fiktive Datei namens `service.env` von der allgemeinen `*.env`-Regel erfasst. Der Git-Pfadvalidator erkennt denselben Dateinamen dagegen nicht als geschützten `.env`-Dateinamen.

Zusätzlich erlaubt `isSafeGitPathSpec()` weiterhin allgemeine Git-Pfadmuster. Solche Muster werden vor ihrer Auflösung geprüft. Ihre spätere Treffermenge kann damit geschützte Dateien enthalten.

Der Permission-Hook entscheidet anhand des Shell-Kommandos. Die separaten Regeln für `read` und `grep` werden durch diesen Pfad nicht automatisch auf die effektiven Git-Dateizugriffe übertragen.

### Risiko

Die restriktiven Presets geben bestimmte Git-Lesezugriffe automatisch frei, obwohl die entsprechende Datei über den gewöhnlichen Leseweg eine Freigabe benötigen würde.

Damit ist die dokumentierte Aussage „keine Secret-Pfade“ weiterhin zu weitgehend.

### Fix

- Eine gemeinsame Definition geschützter Dateinamen für Berechtigungsregeln und Shell-Policy verwenden.
- Dateisegmente, Git-Objektpfade und gewöhnliche Pfade konsistent behandeln.
- Nicht eindeutig überprüfbare Pfad- und Auswahlmuster in den restriktiven Presets konservativ behandeln.
- Die beabsichtigte Ausnahme für Beispieldateien ausdrücklich festlegen.
- Den Umfang des Schutzes bei allgemeinen Git-Diffs realistisch dokumentieren.

### Pflicht-Regressionstests

- Identische synthetische Dateinamensfälle für alle betroffenen Berechtigungspfade.
- Geschützte Dateinamen mit Präfix.
- Geschützte Dateinamen in Unterverzeichnissen.
- Erweiterte Umgebungsdateinamen.
- Pfadmuster mit potenziell geschützten Treffern.
- Erlaubte Beispieldateien und reguläre Quellcodedateien als Positivfälle.
- Beide restriktiven Presets.

Für diesen Befund wurden keine echten Secret-Dateien gelesen.

**Bewertung:** Der ursprüngliche Optionsparserfehler K11 ist behoben. Der übergeordnete Secret-Schutz von K7 ist noch nicht konsistent.

---

# 6. 🟠 Warnungen

## W41 – Erfolgreiche Kompensation kann eine bereits bestehende Routine verlieren

**Datei:** `src/index.ts:1620–1635, 1762–1796, 2500–2536`

Beim normalen Speichern kann folgender Ablauf entstehen:

1. Bestehende Automation wird gelöscht.
2. Ersatzautomation wird angelegt.
3. Finale Persistierung scheitert.
4. Ersatzautomation wird erfolgreich entfernt.
5. Der bisherige Agentenrecord wird wieder eingesetzt.

Der bisherige Record enthält aber weiterhin die ID der bereits gelöschten alten Automation.

```ts
if (existing) {
  records = records.map(
    (item) => item.id === existing.id ? existing : item
  );
}
```

Beim normalen Persistenzfehler wird die alte Routine nicht erneut angelegt. Beim `newChat`-Fehlerpfad kann die Routine lokal deaktiviert werden, während auf der Festplatte noch der alte aktivierte Zustand steht.

Der bestehende Test für erfolgreiche Bereinigung beim normalen Speichern beginnt mit einem Agenten **ohne vorherige Routine**:

`tests/server.test.ts:1267–1281`

Dieser Test kann den beschriebenen Verlust daher nicht erkennen.

**Fix:** Vorherigen externen Zustand wiederherstellen oder den tatsächlichen Verlust dauerhaft und sichtbar als Reparaturfall erfassen. Insbesondere den vorhandenen Pausenzustand berücksichtigen.

**Regressionstest:** Bereits aktive beziehungsweise pausierte Routine ändern, finale Persistierung scheitern lassen, erfolgreiche Ersatzbereinigung simulieren und anschließend Runtime, Dateistand, Neustart und erneutes Speichern prüfen.

---

## W42 – Abschließender Persistenzfehler kann bereits geschriebenes Memory zurücklassen

**Datei:** `src/index.ts:1552–1570, 1677–1736, 1762–1796`

Die Änderung aus W34 verschiebt das Memory-Schreiben richtigerweise hinter den Routinewechsel.

Die Reihenfolge lautet jetzt jedoch:

```ts
await commitMemoryChange();
```

Danach folgen Session-Aktualisierungen, das Einsetzen des neuen Records und schließlich:

```ts
await persist();
```

Scheitert diese letzte Persistierung, wird der Agentenrecord gegebenenfalls zurückgesetzt. Das zuvor erfolgreich geschriebene Memory bleibt bestehen.

Damit kann ein als fehlgeschlagen gemeldeter Save trotzdem dauerhaft das Gedächtnis ändern.

Bei einem neuen Agenten kann außerdem eine Memory-Datei zurückbleiben, obwohl der Agent aus der lokalen Liste entfernt wurde.

**Fix:** Memory und Record in einen gemeinsamen kontrollierten Speicherungsvorgang einbeziehen. Eine Rücknahme muss unter der Memory-Sperre erfolgen und darf zwischenzeitliche Tool-Änderungen nicht überschreiben.

**Regressionstests:**

- Geändertes Memory plus abschließender `agents.json`-Fehler.
- Neuer Agent mit Memory plus abschließender Persistenzfehler.
- Gleichzeitiger Tool-Append während der Rücknahme.
- Neustart und Kontrolle des tatsächlich verbliebenen Memory-Stands.

---

## W43 – Delegationsabbruch während des Board-Schreibens bleibt möglich

**Datei:** `src/index.ts:666–671, 2088–2102, 2880–2893`

Der letzte Abbruchcheck findet vor dem Aufruf von `appendTeamBoard()` statt:

```ts
if (aborted()) {
  return { content: "Delegation wurde abgebrochen." };
}

await appendTeamBoard(...);
```

`appendTeamBoard()` wartet anschließend auf die Board-Dateisperre, liest den bisherigen Inhalt und schreibt die aktualisierte Datei.

Währenddessen kann `stopTeam` die Delegation weiterhin als abgebrochen markieren.

Innerhalb der Dateisperre erfolgt jedoch keine erneute Prüfung dieses Zustands.

Außerdem bleibt die ID der bereits entfernten Mitgliedssession bis zum endgültigen Abschluss in `activeDelegations` erhalten. Ein später Stopp kann dadurch versuchen, eine bereits bereinigte Session zu unterbrechen.

**Fix:**

- Die endgültige Ergebnisübernahme unter der Board-Sperre gegen einen zwischenzeitlichen Abbruch absichern.
- Den verbindlichen Abschlusszeitpunkt der Delegation definieren.
- Bereits erfolgreich entfernte Session-IDs aus der Interrupt-Menge nehmen.
- Bestätigt fehlende Sessions von echten Interrupt-Fehlern unterscheiden.

**Regressionstest:** Board-Schreibvorgang über eine kontrollierte Sperre verzögern, währenddessen `stopTeam` beziehungsweise `AbortSignal` auslösen und sicherstellen, dass kein Ergebnis übernommen wird.

---

## W44 – `saveTeam` verändert die OpenCode-Session vor der abschließenden Symlink-Prüfung

**Dateien:**

- `src/index.ts:2734–2766, 2786–2790`
- `tests/server.test.ts:1548–1587`

Bei einem bestehenden Team erfolgen zunächst gegebenenfalls:

- Lead-Wechsel;
- Verschieben des Chats;
- Änderung des Session-Titels.

Erst danach folgen:

```ts
await ensureTeamDir(team.id);
await assertNoSymlinkEscape(dataDir(), teamBoardFile(team.id));
await assertNoSymlinkEscape(dataDir(), teamMessagesFile(team.id));
```

Scheitert die Pfadprüfung, bleibt der bisherige Teamrecord erhalten. Die externe OpenCode-Session kann aber bereits verändert worden sein.

### Konkreter vorhandener Testfall

Der neue Symlink-Test versucht, das Team von `Alpha` in `Alpha Neu` umzubenennen.

Der abschließende Test prüft den unveränderten Teamnamen und das fremde Board. Der Session-Titel wird nicht geprüft.

Nach der sichtbaren Ausführungsreihenfolge wurde der Session-Titel bereits aktualisiert, bevor die Symlink-Prüfung den Save abweist. Der Harness übernimmt Titeländerungen in `tests/harness.ts:169–177`.

**Fix:** Sämtliche verfügbaren Pfad- und Persistenzprüfungen vor externe Session-Änderungen verschieben. Spätere Fehler müssen gegebenenfalls Lead, Verzeichnis und Titel gemeinsam zurückführen.

**Regressionstests:**

- Vorhandenen Symlink-Test um den tatsächlichen Session-Titel ergänzen.
- Zusätzlich Lead und Arbeitsordner ändern.
- `teams.json`-Persistenzfehler nach erfolgreichem Session-Wechsel simulieren.

---

## W45 – Agenten- und Teamlöschung kann trotz fehlgeschlagener Bereinigung erfolgreich gemeldet werden

**Dateien:**

- `src/index.ts:2308–2330, 2362–2369`
- `src/index.ts:2795–2809`
- `src/gui/AgentsPanel.tsx:285–299, 479–507`

Beim Entfernen eines Agenten werden Fehler beim Löschen seiner Sessions pauschal ignoriert:

```ts
try {
  await ctx.session.remove({ sessionID });
} catch {
  // session may already be gone
}
```

Ähnliches gilt für Memory, Skills, Teamchats und Teamordner.

Ein nicht vorhandener Chat ist ein legitimer Erfolgsfall. Ein temporärer API-Fehler oder ein Dateisystemfehler ist es dagegen nicht.

Die GUI kann anschließend „Agent gelöscht“ beziehungsweise „Team gelöscht“ melden, obwohl zugehörige Daten weiterhin vorhanden sind und die Zuordnung bereits entfernt wurde.

Zusätzlich erfolgen mehrere destruktive Operationen vor der abschließenden Persistierung der bereinigten Agenten- und Teamlisten.

**Fix:**

- Bestätigtes Nichtvorhandensein gezielt tolerieren.
- Andere Bereinigungsfehler erfassen und sichtbar machen.
- Eine vollständige Löschung erst nach bestätigter Bereinigung melden.
- Für teilweise ausgeführte Löschungen eine wiederholbare Reparaturmöglichkeit vorsehen.

**Regressionstests:** Fehlgeschlagene Session-Löschung, fehlgeschlagene Memory-/Board-Bereinigung sowie Persistenzfehler nach einer teilweise ausgeführten Löschung.

---

## W46 – Veralteter Editor kann einen gelöschten Agenten oder ein gelöschtes Team neu anlegen

**Dateien:**

- `src/index.ts:1443–1445, 1492–1504`
- `src/index.ts:2691–2719, 2768–2784`
- `src/gui/AgentsPanel.tsx:254, 353–379`

In `saveAgent()` wird ein bestehender Agent über die angegebene ID gesucht:

```ts
const existing = rawID ? getRecord(rawID) : undefined;
```

Wurde der Agent zwischenzeitlich gelöscht, ist `existing` leer. Anschließend wird derselbe Pfad wie bei einer gewollten Neuerstellung verwendet.

Eine ausdrücklich übergebene, inzwischen unbekannte ID wird somit nicht als Fehler behandelt.

Dasselbe Grundproblem besteht bei `saveTeam`.

### Risiko

Ein veralteter Editor kann eine bereits gelöschte Konfiguration unter neuer ID wieder anlegen. Bei einem Agenten mit aktivierter Routine kann dabei auch eine neue Automation entstehen.

Der Memory-Basisschutz greift nicht, weil der Vorgang jetzt als Neuerstellung behandelt wird.

**Fix:** Neuerstellung ausschließlich bei fehlender beziehungsweise ausdrücklich leerer ID zulassen. Eine angegebene, aber nicht mehr vorhandene ID muss als veralteter Bearbeitungsstand abgelehnt werden.

**Regressionstest:** Editor öffnen, Agent beziehungsweise Team anderweitig löschen, alten Entwurf speichern und sicherstellen, dass weder neuer Datensatz noch Session oder Automation erzeugt wird.

---

## W47 – Generierte Custom-Skill-IDs können trotz Duplikatbehandlung kollidieren

**Datei:** `src/index.ts:191–210, 258–268, 297–305`

Die Normalisierung hängt bei wiederholten Skill-IDs eine fortlaufende Zahl an:

```ts
if (count > 0) {
  skill.id = `${skill.id}-${count + 1}`;
}
```

Die erzeugte ID wird danach nicht erneut gegen alle bereits verwendeten endgültigen IDs geprüft.

Ein einfacher synthetischer Eingabefall:

```text
analyse
analyse
analyse-2
```

Erwartete Verarbeitung nach aktuellem Code:

```text
analyse
analyse-2
analyse-2
```

Außerdem kürzt `slugify()` auf 40 Zeichen. Beim erneuten Anwenden auf eine bereits 40 Zeichen lange ID kann ein angehängter Unterscheidungssuffix wieder verloren gehen.

Da sowohl der Skill-Dateipfad als auch die globale Skill-ID auf der normalisierten ID beruhen, können sich Skill-Dateien gegenseitig überschreiben oder doppelt registriert werden.

**Fix:** Endgültige kanonische IDs in einer gemeinsamen Menge verwalten. Bei der Suffixbildung die maximale Länge berücksichtigen und bis zu einer tatsächlich freien ID weiterzählen.

**Regressionstests:**

- Doppelte ID zusammen mit bereits vorhandenem numerischem Suffix.
- Zwei lange IDs mit identischen ersten 40 Zeichen.
- Erneutes Laden und Speichern.
- Kontrolle eindeutiger Dateipfade, Skill-IDs und Inhalte.

---

# 7. 🟡 Hinweise

## H16 – Testisolation zusätzlich durch einen eigenen Regressionstest absichern

**Dateien:**

- `tests/setup.ts:1–15`
- `vitest.config.ts:3–8`
- `tests/harness.ts:40–77, 371–377, 478–484`
- `src/index.ts:34–40`

Die neue globale Isolation ist sinnvoll und für den geprüften normalen Testablauf korrekt eingebunden.

Ein eigener Test, der diese Schutzfunktion selbst überprüft, fehlt jedoch.

**Empfehlung:** Einen Test ergänzen, der vor dem Erstellen eines Harness ein kontrolliertes temporäres Basisverzeichnis nachweist, nach dem Cleanup dessen Wiederherstellung prüft und auch einen fehlgeschlagenen Setup-Vorgang berücksichtigt.

Dabei ausschließlich synthetische temporäre Verzeichnisse als Kontrollziele verwenden.

Zusätzlich wäre es robuster, das temporäre Datenverzeichnis beim Plugin-Setup fest an die jeweilige Instanz zu binden. Derzeit liest `configRoot()` die prozessweite Umgebungsvariable bei jedem Zugriff erneut.

---

## H17 – Neustart-Harness bildet bestehende Sessions und ID-Vergabe nicht vollständig nach

**Datei:** `tests/harness.ts:26–32, 79–90, 111–112, 145, 317`

Der Harness unterstützt inzwischen die Übernahme vorhandener Automationen. Die Session-Map wird bei jedem Harness dagegen leer angelegt.

Auch die beiden ID-Zähler beginnen stets bei null.

Dadurch kann bei einer Neustart-Simulation eine neu erstellte Automation dieselbe synthetische ID wie eine bereits übernommene Automation erhalten. Das anschließende Einsetzen in die Map würde den bisherigen Eintrag überschreiben.

Eine reine Prüfung von `automations.size` könnte dann eine unerwartete Neuerstellung übersehen.

**Empfehlung:**

- Optional vorhandene Sessions übernehmen.
- Kollisionsfreie ID-Vergabe sicherstellen.
- Erstellungsaufrufe und Löschaufrufe unabhängig von der aktuellen Map-Größe protokollieren.
- Einen vollständigen Neustart mit anschließendem Save und zweitem Neustart testen.
- Für Server-Mocks möglichst die echte SDK-Schnittstelle als Typgrundlage verwenden.

---

## H18 – Dokumentation enthält vorzeitige Erledigt-Markierungen und kleinere Abweichungen

**Dateien:**

- `PLAN.md:83–88, 124–131, 159–160`
- `STATUS.md:19–24, 49–50, 59, 71`
- `README.md:69, 80–93, 108–121`
- `tests/templates.test.ts:5–39`

Folgende Punkte sollten nach den Korrekturen angepasst werden:

1. K12 ist in `PLAN.md` und `STATUS.md` vollständig als erledigt beschrieben, obwohl die Wiederherstellung noch Lücken besitzt.
2. Die dokumentierte Unterstützung pausierter Routinen muss die tatsächlichen Einschränkungen des Server-SDK berücksichtigen.
3. `routine-journal.json` fehlt in der Darstellung der persistenten Datenstruktur in `README.md`.
4. Die Dokumentation verwendet teilweise `MEMORY.md` als konkreten Dateinamen. Tatsächlich wird `memory/<agent-id>.md` verwendet.
5. H13 ist inhaltlich korrigiert, aber der Wortlaut der Team-Lead-Vorlage besitzt weiterhin keinen gezielten Regressionstest.
6. Die neue globale Testisolation sollte in der Testdokumentation ausdrücklich beschrieben werden.

**Empfehlung:** Erledigt-Markierungen nach bestätigtem Nachreview aktualisieren und die technischen Grenzen des tatsächlich verwendeten SDK dokumentieren.

---

# 8. Gesonderte Prüfung der neuen Testisolation

## 8.1 Initialisierung

`vitest.config.ts` enthält:

```ts
test: {
  environment: "node",
  setupFiles: ["tests/setup.ts"],
  include: ["tests/**/*.test.ts"],
},
```

Damit wird das Setup vor den Testdateien geladen.

In `tests/setup.ts` wird ein eigenes temporäres Verzeichnis erstellt:

```ts
const guard = fs.mkdtempSync(
  path.join(os.tmpdir(), "open-code-bots-vitest-config-")
);

process.env.XDG_CONFIG_HOME = guard;
```

Der produktive Konfigurationspfad ergibt sich in `src/index.ts:34–40` aus:

```ts
return process.env.XDG_CONFIG_HOME ||
  path.join(os.homedir(), ".config");
```

Der temporäre Guard verhindert im regulären Testablauf somit den Rückfall auf das echte Konfigurationsverzeichnis.

## 8.2 Isolation des Harness

Der Harness verwendet anschließend ein weiteres individuelles temporäres Verzeichnis:

```ts
const root = await fs.mkdtemp(
  path.join(os.tmpdir(), "open-code-bots-test-")
);
```

Der Datenordner liegt unter:

```text
<temporäres Testverzeichnis>/config/opencode/agent-sidebar/
```

Vor dem Plugin-Setup wird `XDG_CONFIG_HOME` auf dieses Verzeichnis umgestellt.

Der vorherige Wert ist bereits der temporäre globale Guard.

## 8.3 Cleanup und Fehlerpfade

Geprüft wurden:

| Situation | Verhalten |
|---|---|
| Regulärer Teststart | Temporärer globaler Guard |
| Harness-Erstellung | Individuelles temporäres Konfigurationsverzeichnis |
| Erfolgreiches Cleanup | Rückkehr zum temporären Guard |
| Fehler während des Plugin-Setups | Wiederherstellung des vorherigen Werts |
| Fehler während des Plugin-Cleanups | Wiederherstellung im `finally` |
| Ende der Testdatei | Entfernen des temporären Guards |

Die bestehenden Tests verwenden keine zusätzlich gefundene direkte Referenz auf das echte Konfigurationsverzeichnis als Datenziel.

## 8.4 Bewertung

**✅ Die neue Testisolation ist für den regulären, geprüften Vitest-Ablauf wirksam umgesetzt.**

Die vorherige Gefahr, dass nach einem Harness-Cleanup wieder der produktive Standardpfad verwendet wird, ist damit wesentlich reduziert.

Eine absolute Garantie für beliebige zukünftige Tests oder alternative Ausführungswege lässt sich aus einem umgebungsvariablenbasierten Setup allein nicht ableiten. Deshalb empfehle ich H16 als zusätzliche dauerhafte Absicherung.

Es wurden keine produktiven Agenten-, Team-, Memory- oder Skill-Dateien für diesen Review benötigt.

---

# 9. Bewertung der Regressionstests

## 9.1 Besonders überzeugende Tests

| Bereich | Fundstelle |
|---|---|
| Temporäre und bestätigte Session-Fehler | `tests/server.test.ts:506–535` |
| Unbekannter Automationszustand | `tests/server.test.ts:320–354` |
| Gemischte Automationsabfragen | `tests/server.test.ts:440–462` |
| Parallele Memory-Änderung während Save | `tests/server.test.ts:464–502` |
| Entzug der Teammitgliedschaft | `tests/server.test.ts:575–621` |
| Parallele Teams mit demselben Mitglied | `tests/server.test.ts:622–665` |
| Abbruch während Session-Erstellung | `tests/server.test.ts:753–816` |
| Parallele Memory- und Board-Appends | `tests/server.test.ts:817–854` |
| Mehrstufige Rollback-Fehler | `tests/server.test.ts:1381–1468` |
| Später Delegationsstopp | `tests/server.test.ts:1470–1545` |
| Interne Board-Symlinks | `tests/server.test.ts:1547–1588` |
| Memory-Duplikate | `tests/server.test.ts:1590–1640` |
| Exakte Not-found-Erkennung | `tests/server.test.ts:1642–1736` |
| GUI-Benachrichtigungszuordnung | `tests/notifications.test.ts:36–108` |
| Tatsächlich eingebaute Vitest-Reporter | `tests/permissions.test.ts:277–291` |

## 9.2 Wichtigste noch fehlende Testkombinationen

| Priorität | Fehlender Test |
|---|---|
| 🔴 | Routinewechsel mit realer eingeschränkter Server-SDK-Schnittstelle |
| 🔴 | Neuer Agent mit Routine, Persistenzfehler und Bereinigungsfehler |
| 🔴 | Neustart mit korrekter Zuordnung von Automation und Session |
| 🔴 | Zweiter Save bei noch offenem Routine-Journal |
| 🔴 | Erneuter Save nach Neustart ohne doppelte Automation |
| 🔴 | Konsistente Secret-Dateidefinitionen in Git und allgemeinen Leseregeln |
| 🟠 | Finale Persistenz scheitert bei bereits vorhandener Routine |
| 🟠 | Finale Persistenz scheitert nach Memory-Änderung |
| 🟠 | Stopp während tatsächlicher Board-Übernahme |
| 🟠 | Symlink-Ablehnung nach geplanter Änderung einer bestehenden Team-Session |
| 🟠 | Fehlgeschlagene Session- und Dateibereinigung bei Löschung |
| 🟠 | Speichern eines inzwischen gelöschten Datensatzes |
| 🟠 | Kollidierende normalisierte Skill-IDs |
| 🟡 | Selbstprüfung der Testisolation |

Die wichtigste qualitative Verbesserung für das nächste Review ist die Übereinstimmung der Mocks mit dem tatsächlich installierten SDK.

---

# 10. Repository, CI und Sicherheitsprüfungen

## 10.1 GitHub Actions

**Datei:** `.github/workflows/ci.yml`

Statisch geprüft:

| Kontrolle | Bewertung |
|---|---|
| Trigger für Pull Requests | ✅ |
| Trigger für Push auf `main` | ✅ |
| Jobname `quality` | ✅ |
| Minimale deklarierte Leserechte | ✅ |
| Checkout mit vollständiger Historie | ✅ |
| Node.js 22 | ✅ |
| Installation über `npm ci` | ✅ |
| Lint | ✅ |
| Typecheck | ✅ |
| Tests | ✅ |
| Build | ✅ |
| GUI-Bundle-Abgleich | ✅ |
| Production-Dependency-Audit | ✅ |
| Gepinnte Gitleaks-Version | ✅ |
| SHA-256-Prüfung vor Entpacken | ✅ |
| Gitleaks-Historienscan | ✅ |

Der Workflow ist für den vorgesehenen Bootstrap-Ablauf grundsätzlich geeignet.

Ein tatsächlicher GitHub-CI-Lauf steht weiterhin aus.

## 10.2 Gitleaks

Statisch geprüft:

- `.gitleaks.toml` verwendet die Standardregeln.
- Keine projektweite Allowlist.
- `scripts/githooks/pre-commit` ist ausführbar gestaged (`100755`).
- Fehlendes Gitleaks führt zum Abbruch.
- CI verwendet weiterhin Version `8.30.1`.
- Der im Drittreview überprüfte SHA-256-Wert ist weiterhin eingetragen.

**Angabe des Auftraggebers:** Die lokalen Scans für Verzeichnis und gestagten Index waren sauber.

Ich habe Gitleaks entsprechend dem Auftrag nicht selbst ausgeführt. Die lokalen Scanergebnisse sind damit keine unabhängig wiederholte dynamische Prüfung dieses Reviews.

## 10.3 Dependency-Audit

Die vorgesehene Audit-Prüfung ist im CI-Workflow vorhanden.

`STATUS.md` dokumentiert den erfolgreichen lokalen Audit mit verbleibenden moderaten transitiven Meldungen.

Ein eigener neuer Dependency-Audit wurde im Rahmen dieses Reviews nicht ausgeführt.

## 10.4 Hindsight-Abgrenzung

Die erneute Quellcodesuche ergab keine eigene zusätzliche Implementierung für:

- Hindsight-Bridge;
- automatisches Retain;
- automatisches Recall;
- eigene Bank-Verwaltung oder Tag-Namespaces.

Die Abgrenzung aus `AGENTS.md` wird im geprüften Plugin-Code eingehalten.

## 10.5 Trennung von Code und Laufzeitdaten

Im gestagten Dateibestand befinden sich keine erkennbaren produktiven Agenten- oder Teamdatenbestände.

Es wurden keine produktiven Konfigurationsverzeichnisse in den geprüften Index aufgenommen.

---

# 11. Empfohlene Reihenfolge der Korrekturen

## Priorität 1 – Tatsächlichen SDK-Vertrag herstellen

**K13**

- Server-Mock an den installierten Adapter angleichen.
- Nicht verfügbare Methoden aus dem regulären Serverpfad entfernen.
- Pausierte Routinen vor destruktiven Änderungen schützen.

Diese Korrektur sollte zuerst erfolgen, da sie die Grundlage für die übrigen Routine-Regressionsprüfungen bildet.

## Priorität 2 – Routine-Wiederherstellung abschließen

**K14, K15, W41, W42, H17**

- Journal pro Vorgang beziehungsweise Agent.
- Vollständige Session-Zuordnung.
- Wiederherstellung neuer Agenten.
- Schutz offener Reparaturfälle vor Überschreiben.
- Konsistente Behandlung von Memory und bestehender Automation.
- Mehrstufige Neustarttests mit anschließendem erneuten Speichern.

## Priorität 3 – Berechtigungsregeln vereinheitlichen

**K16**

- Gemeinsame Definition geschützter Dateien.
- Konsistente Pfadvalidierung.
- Regressionstests für beide restriktiven Presets.

## Priorität 4 – Team- und Datenintegrität

**W43–W47**

- Abbruch bis zur verbindlichen Board-Übernahme.
- Team-Pfadprüfung vor Session-Änderungen.
- Sichtbare und reparierbare Löschfehler.
- Ablehnung veralteter Datensatz-IDs.
- Kollisionsfreie Custom-Skill-IDs.

## Priorität 5 – Testschutz und Dokumentation

**H16, H18**

- Direkter Regressionstest für die Konfigurationsisolation.
- Dokumentation und Erledigt-Markierungen aktualisieren.
- Routine-Journal in die Datenstruktur aufnehmen.

---

# 12. Voraussetzungen für das nächste Review

Vor dem Sechstreview sollten mindestens folgende Punkte erfüllt sein:

- [ ] K13 – Server-Adapter und Test-Mock stimmen überein.
- [ ] K14 – Kein offener Automations-Reparaturfall kann verloren gehen.
- [ ] K15 – Neustart stellt Automation und Session gemeinsam wieder her.
- [ ] K16 – Secret-Dateidefinitionen sind konsistent.
- [ ] W41 – Bestehende Routine bleibt bei finalem Persistenzfehler kontrollierbar.
- [ ] W42 – Fehlgeschlagener Save hinterlässt keine unbeabsichtigte Memory-Änderung.
- [ ] W43 – Abbruch während der Board-Übernahme ist abgesichert.
- [ ] W44 – Pfadfehler verändern keine bestehende Team-Session.
- [ ] W45 – Fehlgeschlagene Bereinigungen werden korrekt behandelt.
- [ ] W46 – Veraltete Bearbeitungen legen keine gelöschten Datensätze neu an.
- [ ] W47 – Custom-Skill-IDs bleiben eindeutig.
- [ ] H16–H18 geprüft und entsprechend umgesetzt.
- [ ] Bestehende Tests bleiben vollständig erhalten.
- [ ] Neue Regressionstests für die genannten Fehlerpfade.
- [ ] `npm run check` erfolgreich.
- [ ] GUI-Bundle stimmt mit dem Index überein.
- [ ] `git diff --staged --check` erfolgreich.
- [ ] Lokaler Gitleaks-Scan erfolgreich.
- [ ] `PLAN.md`, `STATUS.md` und `README.md` aktualisiert.
- [ ] Erneutes unabhängiges Review des vollständigen gestagten Stands.

---

# 13. Prüfgrenzen

Dieser Bericht unterscheidet zwischen selbst ausgeführten Prüfungen, statisch nachvollzogenen Fehlerpfaden und Angaben des Auftraggebers.

### Unabhängig ausgeführt

- Git- und Indexprüfung.
- Vollständige lokale Quality-Chain.
- 84 Vitest-Tests.
- Build und nachfolgender Bundle-Abgleich.
- Whitespace-Prüfung.
- Abgleich der Vitest-Reporter mit der installierten Implementierung.
- Prüfung der installierten OpenCode-Typdefinitionen und des tatsächlichen Promise-Adapters.

### Statisch nachvollzogen

- Die neu gemeldeten, noch nicht durch bestehende Tests abgedeckten Fehlerabläufe.
- Persistenz-, Wiederherstellungs- und Rollback-Reihenfolgen.
- Berechtigungs- und Pfadvalidierung.
- CI- und Hook-Konfiguration.

### Nicht unabhängig dynamisch geprüft

- Lokale Gitleaks-Scans.
- Erneuter Dependency-Audit.
- Tatsächlicher GitHub-CI-Lauf.
- GitHub-Ruleset nach dem Bootstrap.
- Interaktive OpenCode-Desktop-Abläufe.
- Echte Automations- und Session-Operationen mit produktiven Nutzerdaten.
- Ein vollständiger Betriebssystem- oder Prozessabsturz während einer Dateitransaktion.

Die neu gemeldeten Fehlerpfade wurden im Rahmen des ausschließlich lesenden Reviews nicht durch Änderungen am Repository oder zusätzliche selbst geschriebene Tests ausgeführt.

---

# 14. Abschluss und Freigabeentscheidung

Die Entwicklung gegenüber dem Viertreview ist deutlich positiv.

Besonders hervorzuheben sind:

- die Erweiterung von 61 auf 84 bestandene Tests;
- die neue globale Testisolation;
- die verbesserte Git-Optionsverarbeitung;
- die tatsächliche Prüfung der verfügbaren Vitest-Reporter;
- die sichtbaren Rollback-Fehler;
- die Korrektur der Memory-Duplikate;
- die strengere Not-found-Erkennung;
- der separate GUI-Benachrichtigungshelfer;
- der erfolgreiche reproduzierbare GUI-Build.

Die verbleibenden kritischen Findings betreffen allerdings produktionsrelevante Eigenschaften: die tatsächliche SDK-Kompatibilität, die dauerhafte Kontrolle über laufende Automationen, die Zuordnung von Routinen zu ihren Chats und den konsistenten Schutz sensibler Dateien.

| Entscheidung | Ergebnis |
|---|---|
| Lokale Quality-Chain bestanden | ✅ Ja |
| GUI-Bundle aktuell | ✅ Ja |
| Testisolation im regulären Ablauf bestätigt | ✅ Ja |
| Viertreview vollständig abgeschlossen | ❌ Nein |
| Kritische Findings vollständig geschlossen | ❌ Nein |
| Bootstrap-Commit freigegeben | ❌ Nein |
| Initial-Push freigegeben | ❌ Nein |
| Weiteres Review erforderlich | ✅ Ja |

## **Gesamtergebnis: 🔴 NACHREVIEW ERFORDERLICH**

**4 kritische Findings (K13–K16), 7 Warnungen (W41–W47) und 3 Hinweise (H16–H18).**

Die einmalige Bootstrap-Ausnahme gemäß `AGENTS.md` ist weiterhin verfügbar. Ihre Voraussetzung eines bestandenen Reviews ist in diesem Prüfstand noch nicht erfüllt.

---

*Review abgeschlossen am 18.12.2026 durch den unabhängigen Repo-Reviewer. Keine manuellen Dateiänderungen, kein Commit und kein Push durchgeführt.*
