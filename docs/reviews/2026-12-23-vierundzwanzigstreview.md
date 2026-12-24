# Vierundzwanzigstreview – OpenCode Bots

**Datum:** 23.12.2026
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main`, noch kein Commit
**Vergleichsbasis:** `docs/reviews/2026-12-23-dreiundzwanzigstreview.md`
**Geprüfter Stand:** 102 gestagte Dateien, 69.214 hinzugefügte Zeilen

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Korrekturen aus dem Dreiundzwanzigstreview sind in wesentlichen Teilen wirksam. Alle 373 Tests bestehen. Die geforderten wechselnden Listenfolgen aus K119 sind durch Implementierung und Regressionstests abgedeckt.

Bei der Prüfung der angrenzenden Wiederherstellungs- und Fehlerpfade habe ich jedoch weitere Probleme festgestellt. Besonders relevant sind eine weiterhin mögliche Löschung einer widersprüchlich zugeordneten Automation, Doppelanlagen bei wechselnden Host-Antworten und Session-Löschungen trotz ungeklärter Automationsschritte.

| Schweregrad | Anzahl | Findings |
|---|---:|---|
| 🔴 Kritisch | 5 | K120–K124 |
| 🟠 Warnung | 3 | W161–W163 |
| 🟡 Hinweis | 3 | H83–H85 |
| Weiterhin offene Host-Prüfung | 1 | W107 |

Die neuen Fehlerabläufe sind **statisch anhand des aktuellen Codes nachvollzogen**. Ich habe dafür keine zusätzlichen Testdateien angelegt. Die bestehenden Tests wurden unabhängig ausgeführt.

---

## 2. Prüfgrundlage und Verifikation

### 2.1 Git-Stand

| Prüfung | Ergebnis |
|---|---|
| Git-Repository | ✅ Bestätigt |
| Branch | ✅ `main` |
| Commit-Historie | ✅ Noch keine Commits |
| Gestagte Dateien | ✅ 102 |
| Hinzugefügte Zeilen | ✅ 69.214 |
| Ungestagte Änderungen | ✅ Keine |
| Dreiundzwanzigstreview gestagt | ✅ Vorhanden |
| `tests/review24.test.ts` gestagt | ✅ Vorhanden |

Der Git-Stand wurde auch nach der fachlichen Prüfung erneut kontrolliert.

### 2.2 Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen folgende verkürzte Git-Blob-IDs zur Identifikation:

| Datei | Index-Blob |
|---|---|
| `src/index.ts` | `4f0e175f29ef` |
| `tests/review24.test.ts` | `c05aa67c3547` |
| `tests/review23.test.ts` | `2764ff76f080` |
| `tests/harness.ts` | `ab51a6750712` |
| `README.md` | `8f018495e65e` |
| `PLAN.md` | `802875394b8b` |
| `STATUS.md` | `ee74b3702a25` |
| Dreiundzwanzigstreview | `360323c36ffb` |

### 2.3 Quality-Chain

Unabhängig ausgeführt:

```bash
npm run check
```

Ergebnis:

```text
Test Files  27 passed (27)
     Tests  373 passed (373)
  Duration  5.28s
```

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Erfolgreich |
| TypeScript Server und Tests | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Vitest | ✅ 373/373 |
| Testdateien | ✅ 27/27 |
| `npm run check:whitespace` | ✅ 102 Textdateien |
| Übersprungene Binärdateien | ✅ 0 |
| Suche nach deaktivierten/exklusiven Tests | ✅ Keine entsprechenden Deklarationen gefunden |

Der ergänzende Whitespace-Check meldete:

```text
Staged whitespace check passed for 102 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

Auch das Prüfskript `scripts/check-staged-whitespace.mjs:6–54` wurde kontrolliert. Es liest die gestagten Inhalte und beendet sich bei Lesefehlern mit Fehlerstatus.

### 2.4 Eingeschränkte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `git diff --staged --check` | Vom Hauptagenten als sauber gemeldet; eigener Aufruf durch Berechtigungsprofil abgewiesen |
| `npm audit --omit=dev --audit-level=high` | Exit 0 gemeldet; eigener Aufruf abgewiesen |
| Lokaler Gitleaks-Scan 1 | Laut Auftraggeber ohne Funde |
| Lokaler Gitleaks-Scan 2 | Laut Auftraggeber ohne Funde |
| Gitleaks-Rohprotokoll | Zugriff auf `/tmp/open-code-bots-review-25.raw.txt` verweigert |
| GitHub-CI | Vor dem Bootstrap-Push noch nicht durchführbar |
| Desktop-Panel nach Reload | Laut Auftraggeber sichtbar |
| Vollständiger Desktop-Klicktest | Offen |
| Tatsächliche Read/Grep-Host-Semantik | Offen |

Gitleaks wurde entsprechend der ausdrücklichen Vorgabe **nicht selbst ausgeführt**.

Die dokumentierten Audit- und Gitleaks-Ergebnisse sind damit Fremdangaben. Eine unabhängige Bestätigung dieser Ergebnisse liegt mir nicht vor.

---

## 3. Erhalt der bisherigen Tests

Die Testentwicklung ist zahlenmäßig konsistent:

| Stand | Tests | Dateien |
|---|---:|---:|
| Zweiundzwanzigstreview | 357 | 25 |
| Dreiundzwanzigstreview | 365 | 26 |
| Vierundzwanzigstreview | **373** | **27** |
| Veränderung zur letzten Prüfung | **+8** | **+1** |

Die acht zusätzlichen Tests befinden sich in `tests/review24.test.ts`.

| Bereich | Tests |
|---|---:|
| Server/RPC/Tools | 72 |
| Review 7 | 24 |
| Review 8–10 | 57 |
| Review 11 | 17 |
| Review 12 | 11 |
| Review 13 | 16 |
| Review 14 | 13 |
| Review 15–16 | 22 |
| Review 17 | 13 |
| Review 18 | 10 |
| Review 19 | 12 |
| Review 20 | 9 |
| Review 21 | 12 |
| Review 22 | 9 |
| Review 23 | 8 |
| Review 24 | 8 |
| GUI | 20 |
| Sonstige Tests | 40 |
| **Gesamt** | **373** |

Die bisherigen Tests sind zahlenmäßig erhalten. Die acht Review-23-Tests sind weiterhin vorhanden und wurden teilweise fachlich verbessert.

Ein vollständiger historischer Vergleich jeder einzelnen früheren Assertion ist aufgrund der fehlenden Commit-Historie und der eingeschränkten Berechtigungen nicht unabhängig belegt. Bei den geprüften Teständerungen habe ich keine gezielte Abschwächung zur Umgehung der Quality-Chain festgestellt.

---

## 4. Ergebnis der Nachprüfung K116–K119, W157–W160 und H80–H82

| Finding | Bewertung | Ergebnis |
|---|---|---|
| K116 | 🟠 Teilweise bestätigt | Isolierte Wiederherstellungs-ID wird zurückgewiesen. Rollenspezifische Löschvalidierung bleibt unvollständig: K120. |
| K117 | 🟠 Kern bestätigt | Fehlgeschlagene Entfernung mit erfolgreicher Reparaturpersistierung wird weitergereicht. Offener Marker nach erfolgreicher Host-Entfernung bleibt problematisch: K124. |
| K118 | 🟠 Teilweise bestätigt | Gemeinsame Klassifikation vorhanden. Wechselnde Baselines und gleichzeitig vorhandene alte/neue Ressourcen bleiben problematisch: K121, K122. |
| K119 | 🟢 Konkrete Listenfolgen bestätigt | Alle geforderten Konfliktfolgen und die positive Kontrolle sind vorhanden. Angrenzender Fehler bei offenen Automationsschritten: K123. |
| W157 | 🟠 Teilweise bestätigt | Gespeicherte Kandidaten werden einzeln geprüft. Die unmittelbare mehrdeutige Create-Antwort und widersprüchliche Listen-/Get-Antworten bleiben offen: W162, W163. |
| W158 | 🟢 Konkrete Implementierung bestätigt | `newChat` verwendet die gemeinsame Journal-Synchronisation. Der Regressionstest trifft den ursprünglichen Fehlerpfad nicht gezielt. |
| W159 | 🟠 Kern bestätigt | Pausierte eigene Marker mit abweichender Signatur werden erkannt. Später sichtbare Ressourcen vor erneuter Anlage: K121. |
| W160 | 🟠 Teilweise bestätigt | ID, Routine und Automationsname werden aktualisiert. Der tatsächliche vollständige Endzustand kann weiterhin abweichen: W161. |
| H80 | 🟢 Wesentliche Korrekturen bestätigt | K112, K114, W152 und W153 wurden wesentlich verbessert. |
| H81 | 🟠 Teilweise umgesetzt | W156 enthält nun einen Neustart. Mehrere ausdrücklich verlangte Fehler- und RPC-Kontrollen fehlen weiterhin. |
| H82 | 🟠 Teilweise umgesetzt | Zahlen, Reviewstatus und offene Host-Prüfungen stimmen. Einzelne Aussagen gehen über den geprüften Umfang hinaus. |
| W107 | ⚪ Offen | Keine unabhängige Prüfung am tatsächlichen OpenCode-Host. |

---

## 5. Bestätigte Verbesserungen

### 5.1 K116 – Wiederherstellungs-ID

**Dateien:** `src/index.ts:4741–4757`, `tests/review24.test.ts:169–260`

Der Parser verlangt bei gesetzter `recoveredOldAutomationId` jetzt:

- einen aktivierten neuen Routinen-Snapshot;
- eine übereinstimmende neue Snapshot-ID;
- eine übereinstimmende oberste `newAutomationId`.

Der vorherige Fehlerfall einer isolierten fremden Wiederherstellungs-ID bei entfernter beziehungsweise deaktivierter Routine wird dadurch abgefangen.

Die negative Kontrolle erhält die unabhängige Automation und das ursprüngliche Journal. Eine konsistente positive Wiederherstellung ist ebenfalls vorhanden.

### 5.2 K117 – Erfolgreich gespeicherte Session-Reparatur

**Dateien:** `src/index.ts:793–800, 7937–7951, 8719–8728, 8900–8910, 9925–9941`
**Test:** `tests/review24.test.ts:262–336`

Der zentrale Fehler aus K117 ist korrigiert:

```ts
if (sessionCreationStillOpen(createMarker, compensation))
  throw sessionCreationRepairError(msg);
```

Eine fehlgeschlagene Host-Entfernung wird weiterhin als offener Reparaturfall behandelt, wenn die Reparaturdatei erfolgreich gespeichert und der ursprüngliche Erstellungsmarker entfernt wurde.

Der Test kontrolliert:

- Fehler bei der Automationsanlage;
- Fehler beim Eigentümer-Write;
- fehlgeschlagene Entfernung der Wiederherstellungssession;
- gespeicherte Session-Reparatur;
- erhaltene aktive Routinenkonfiguration;
- zwei Neustarts.

Die noch fehlenden Varianten sind unter H84 aufgeführt.

### 5.3 K118 – Gemeinsame Markerklassifikation

**Datei:** `src/index.ts:7471–7516`

Die gemeinsame Funktion unterscheidet inzwischen:

- Ressourcen außerhalb der Baseline;
- eigene Marker-Treffer;
- vollständig passende eigene Treffer;
- passende Ressourcen ohne eigenen Marker;
- widersprüchliche aufgezeichnete IDs;
- nicht aktive Marker-Treffer.

Sie wird von der unmittelbaren Anlage, dem Startup und der Lösch-Recovery verwendet:

- `src/index.ts:7605–7613`
- `src/index.ts:5772–5780`
- `src/index.ts:2820–2828`

Damit sind die vorherigen statischen K118-Fälle bei gleichbleibender Host-Sicht wesentlich verbessert.

### 5.4 K119 – Wechselnde Automationslisten bei abwesendem Agenten

**Dateien:** `src/index.ts:3061–3108, 3289–3296, 3348–3357, 4075–4161, 4212–4233`
**Test:** `tests/review24.test.ts:397–488`

Die Ersatzprüfung berücksichtigt jetzt die relevanten Listenabrufe innerhalb des Abgleichs. Die Session-Schritte für einen abwesenden Agenten wurden hinter die Ersatzprüfung verschoben.

Folgende Varianten sind vorhanden:

| Listenfolge | Test |
|---|---|
| `[] → [B] → [B] → []` | ✅ |
| `[] → [] → [B] → []` | ✅ |
| `[] → [] → [] → [B]` | ✅ |
| Technischer Listenfehler | ✅ |
| Dauerhaft bestätigte Abwesenheit | ✅ |

Die Tests kontrollieren bei Konflikten:

- Erhalt der Automation;
- Erhalt der Zielsession;
- bytegleichen Journalinhalt;
- Erhalt der Sicherung;
- sichtbare Reparatur-ID.

Die positive Kontrolle bestätigt die zulässige Bereinigung.

### 5.5 W157 – Einzelprüfung gespeicherter Kandidaten

**Datei:** `src/index.ts:899–950`

Die Startup-Reconciliation vereinigt jetzt:

- `candidateIDs`;
- `unknownCandidateIDs`;
- `foundSessionID`;
- aktuelle eindeutige Marker-Treffer;
- sämtliche aktuellen mehrdeutigen Marker-Treffer.

Die Kandidaten werden einzeln über `readSessionInfoForOwnership()` abgefragt.

Auch `findCreatedSessionByMarkerDetailed()` liefert unter `src/index.ts:1539–1541` bei Mehrdeutigkeit die konkreten IDs zurück.

### 5.6 W158 – Gemeinsame `newChat`-Synchronisation

**Datei:** `src/index.ts:8040–8057, 9864–9866`

Die bisherige separate Synchronisationslogik wurde ersetzt:

```ts
const updateTx = (newAutomationID?: string | null) => {
  syncJournalWithRecord(tx, record, newAutomationID);
};
```

Eine explizit geleerte oberste neue ID führt damit auch zu einer leeren ID im neuen Routinen-Snapshot.

Der konkrete Implementierungsfehler aus W158 ist behoben.

### 5.7 W159 – Pausierte eigene Marker-Ressourcen

**Dateien:** `src/index.ts:2810–2829, 2875–2877, 3360–3364`
**Test:** `tests/review24.test.ts:598–662`

Die Prüfung eigener Marker erfolgt vor der allgemeinen Behandlung pausierter Ressourcen in der Lösch-Recovery.

Die neue Kontrolle mit einer pausierten Automation und abweichendem Namen und Prompt ist fachlich relevant und erfolgreich.

### 5.8 H80 – Korrekturen der Review-23-Tests

| Test | Verbesserung |
|---|---|
| K112, `tests/review23.test.ts:174–260` | Passender persistierter neuer Zustand, vier negative ID-Varianten und positive Löschkontrolle |
| K114, `tests/review23.test.ts:349–405` | Aktivierte alte Routinenkonfiguration mit echter alter Automations-ID und passendem persistiertem Datensatz |
| W152, `tests/review23.test.ts:475–554` | Journal, Dateien, Sessions und Automationen werden zum tatsächlichen Schreibzeitpunkt erfasst |
| W153, `tests/review23.test.ts:556–633` | Gültiger SHA-256-Hash des leeren Memory-Inhalts sowie positive Kontrolle mit einem Treffer |

Insbesondere W152 und W153 liefern jetzt deutlich aussagekräftigere Nachweise.

---

# 6. Kritische Findings

## 🔴 K120 – Eine alte Automation kann anhand des falschen Session-Snapshots zur Löschung freigegeben werden

**Bezug:** K116
**Datei:** `src/index.ts:5959–6015, 6118–6136, 6160–6178`

### Problem

Die neue Parserprüfung bindet `recoveredOldAutomationId` an den neuen aktiven Zustand. In der späteren Host-Prüfung bleibt jedoch eine rollenspezifische Lücke.

Zunächst werden wiederhergestellte und ursprüngliche IDs geprüft:

```ts
for (const oldID of [restoredOldId, oldAutomationId]) {
  if (!oldID || liveOld) continue;
```

Sobald die wiederhergestellte ID erfolgreich bestätigt wurde, wird die ursprüngliche alte ID übersprungen.

Bei der späteren Löschfreigabe verwendet `automationIDIsValid()` anschließend zwei alternative Prüfungen:

```ts
const oldState = await validateJournalAutomation(
  id, oldRoutine, oldExpectedSessions(id), oldAgentName
);

if (oldState === "valid") return true;

const newState = await validateJournalAutomation(
  id, newRoutine, [journal.newRecord.sessionID], newAgentName
);

return newState === "valid";
```

Eine bereits festgestellte Abweichung vom alten Ziel kann dadurch beim Vergleich mit dem neuen Zustand wieder akzeptiert werden.

### Konkreter Fehlerablauf

1. Ursprüngliche Routine A gehört laut Journal zur Session S1.
2. Die Wiederherstellung hat Automation B für Session S2 erzeugt.
3. `recoveredOldAutomationId`, `newAutomationId` und der neue Snapshot enthalten konsistent B.
4. B ist beim Host aktiv und korrekt auf S2 eingerichtet.
5. Die alte ID A existiert beim Host weiterhin, zeigt inzwischen jedoch ebenfalls auf S2.
6. Beide Automationen besitzen dieselbe Routinenkonfiguration.
7. B wird als gültige wiederhergestellte Automation bestätigt.
8. Die ursprüngliche A wird in der ersten Schleife übersprungen.
9. Bei der späteren Löschprüfung scheitert A am erwarteten alten Ziel S1.
10. Der alternative Vergleich mit dem neuen Ziel S2 gelingt.
11. `deleteAutomation(A)` kann ausgeführt werden.

Damit wird eine gegenüber ihrem ursprünglichen Journal-Snapshot veränderte Automation gelöscht.

Die dokumentierte gemeinsame Vorvalidierung aller Löschidentitäten ist damit nicht vollständig umgesetzt.

### Fix

- Jede Automations-ID ausschließlich entsprechend ihrer nachgewiesenen Rolle prüfen.
- Eine ursprüngliche alte ID muss zum ursprünglichen Snapshot passen.
- Eine Wiederherstellungs-ID muss zum nachgewiesenen Wiederherstellungszustand passen.
- Ein `conflict` darf durch die Prüfung gegen einen anderen Snapshot nicht zu `valid` werden.
- Alle vorgesehenen Löschungen vor der ersten Host-Mutation gemeinsam validieren.

### Regressionstest

- Ursprüngliche ID A und Wiederherstellungs-ID B.
- Alte Session S1 und neue Session S2.
- A wurde beim Host auf S2 umgehängt.
- B ist korrekt wiederhergestellt.
- Jeweils mit altem und bereits gespeichertem neuem Agentenzustand prüfen.

Erwartung: A und B bleiben erhalten, keine Löschanforderung, Journal und Reparaturfall bleiben offen.

---

## 🔴 K121 – Eine erst beim erneuten Baseline-Abruf sichtbare Automation kann eine Doppelanlage auslösen

**Bezug:** K118, K119, W159
**Datei:** `src/index.ts:3574–3593, 5755–5785, 6278–6305, 7518–7528, 8077–8090`

### Problem

Die gemeinsame Markerklassifikation prüft die ursprünglich geladene Automationsliste.

Bei einer anschließenden Ersatzanlage wird über `recreateOldRoutineAutomation()` jedoch erneut eine Baseline geladen:

```ts
const baselineIDs = await captureAutomationBaseline();
const createMarker = newAutomationCreateMarker();

await beforeCreate(sessionSnapshot(temp), {
  baselineIDs,
  createMarker,
});
```

`captureAutomationBaseline()` reduziert die neu geladene Liste unmittelbar auf IDs:

```ts
return listed.map((item) => automationIDOf(item)).filter(...);
```

Die inzwischen sichtbaren Ressourcen werden an dieser Stelle nicht gegen den noch offenen vorherigen Erstellungsversuch klassifiziert.

Anschließend werden dessen Baseline und Marker überschrieben.

### Konkreter Fehlerablauf – Routine-Recovery

1. Eine alte aktive Routine wurde entfernt.
2. Der Host hat die neue Automation B mit Marker M angelegt.
3. Der Prozess endet vor der Speicherung ihrer tatsächlichen ID.
4. Beim Neustart liefert der erste Listenabruf `[]`.
5. Die Recovery erreicht die Wiederherstellung der alten Routine.
6. Beim erneuten Baseline-Abruf liefert der Host `[B]`.
7. B wird lediglich als Bestandteil der neuen Baseline gespeichert.
8. Der bisherige Marker M wird durch M2 ersetzt.
9. Eine weitere Automation C wird erzeugt.
10. Die abschließende Create-Prüfung schließt B als Baseline-Ressource aus.

B und C können gleichzeitig aktiv bleiben.

### Variante – Lösch-Recovery bei vorhandenem Agenten

Derselbe Wechsel ist auch hier möglich:

```text
Vorprüfung:                  []
Ausführungsprüfung:          []
Baseline der Ersatzanlage:   [B]
Nach der Anlage:             [B, C]
```

Eine bereits vorhandene Ersatzautomation darf bei diesem letzten Abruf nicht unbesehen zur Bestandsressource des nächsten Versuchs werden.

### Fix

Vor jeder erneuten Anlage:

1. Die vollständige neue Liste erhalten.
2. Gegen Marker, Baseline, Signatur, Zielsession und gespeicherte IDs des vorherigen Versuchs prüfen.
3. Bei eigener oder unbestätigt passender Ressource die Neuanlage stoppen.
4. Den bisherigen Herkunftsnachweis erhalten, bis der frühere Versuch eindeutig geklärt ist.
5. Erst danach eine neue Baseline und einen neuen Marker journalisieren.

### Regressionstest

Den neuen Harness-Parameter `automationListResponses` verwenden:

- `[] → [B]` bei Routine-Recovery;
- `[] → [] → [B]` bei Lösch-Recovery;
- B mit eigenem Marker;
- B mit fehlendem oder falschem Marker;
- pausierte beziehungsweise abweichend konfigurierte eigene B.

Über zwei Neustarts dürfen keine zusätzlichen Automationen entstehen.

---

## 🔴 K122 – Eine eindeutig markierte neue Automation kann neben einer vorhandenen alten Automation verwaisen

**Bezug:** K118, W160
**Datei:** `src/index.ts:5765–5785, 6017–6027, 6199–6202, 6245–6277, 6373–6384, 6419–6426`

### Problem

Die neue Markerklassifikation erkennt eine einzelne passende, aktive, eigene Automation korrekt.

Der eigentliche Wiederfund wird jedoch durch folgende Bedingung verhindert:

```ts
if (!liveNew && journal.newAutomationId === null && newRoutine?.enabled) {
  if (!(oldAutomationId && liveOld)) {
```

Existiert die alte Automation weiterhin, findet keine Übernahmeprüfung des bereits eindeutig markierten neuen Treffers statt.

### Konkreter Fehlerablauf

1. `agents.json` enthält noch die alte aktive Routine A.
2. Ein offenes Journal enthält einen neuen Erstellungsmarker M.
3. `newAutomationId` ist noch `null`.
4. A ist weiterhin aktiv.
5. Zusätzlich existiert die passende aktive Automation B mit Marker M.
6. Die Baseline enthält A; B liegt außerhalb der Baseline.
7. Die gemeinsame Klassifikation findet B eindeutig und meldet keinen Konflikt.
8. Die spätere Markersuche wird wegen `liveOld` übersprungen.
9. Die Recovery übernimmt A als alte gültige Routine.
10. Das Journal wird auf A umgeschrieben und anschließend abgeschlossen.
11. B bleibt aktiv, ohne dass ihr ursprünglicher Reparaturvorgang erhalten bleibt.

Dieser Zustand kann beispielsweise bei zeitweise widersprüchlicher Sichtbarkeit der ursprünglichen Automation entstehen.

### Auswirkung

- Zwei aktive Automationen können parallel weiterlaufen.
- Der einzige Zuordnungsnachweis von B kann verschwinden.
- Ein späterer Neustart besitzt keinen offenen Vorgang mehr, um B aufzulösen.

### Fix

Den bereits klassifizierten eigenen Marker-Treffer direkt in die Recovery-Entscheidung übernehmen.

Bei gleichzeitig vorhandener alter und neuer Automation:

- beide Identitäten vollständig prüfen;
- den Konflikt ausdrücklich behandeln;
- bei unbekannter Herkunft oder unklarem Transaktionsstand das Journal erhalten;
- keine automatische Bestätigung des alten Zustands allein aufgrund seiner Existenz.

### Regressionstest

Den W160-Aufbau um eine weiterhin aktive alte Automation ergänzen:

- A innerhalb der Baseline;
- B außerhalb der Baseline mit eigenem Marker;
- `newAutomationId: null`;
- persistierter alter Zustand.

Erwartung: Kein stiller Journalabschluss unter Verlust der Zuordnung zu B, keine zusätzliche Anlage.

---

## 🔴 K123 – Session-Löschung trotz fehlgeschlagener oder widersprüchlicher Automationslöschung

**Bezug:** K119, K74
**Datei:** `src/index.ts:3124–3175, 3289–3357, 4132–4149`

### Problem

Bei einem abwesenden Agenten werden die Session-Schritte inzwischen nach den Automationsschritten ausgeführt.

Bei Fehlern während der Automationsbearbeitung wird jedoch lediglich gesetzt:

```ts
unresolved = true;
```

Anschließend folgt:

```ts
if (targetState === "absent") {
  if (
    intent.kind === "agent" &&
    (await absentDeletionHasUnresolvedReplacement(intent, observed))
  ) {
    return false;
  }

  await reconcileSessionSteps();
  return !unresolved;
}
```

Ein bereits gesetztes `unresolved` verhindert die Session-Löschung hier nicht.

Besonders relevant ist der gewöhnliche Fall ohne Ersatznachweis. `absentDeletionHasUnresolvedReplacement()` beendet sich dann bereits unter Zeile 4148 mit `false`.

### Konkreter Fehlerablauf

1. Ein Agent ist in `agents.json` bereits abwesend.
2. Das Lösch-Journal enthält eine geplante Automationslöschung A.
3. Die zugehörige Session S besitzt einen geplanten Löschschritt.
4. Die Vorprüfung bestätigt A und S.
5. Der tatsächliche Host-Aufruf zum Löschen von A schlägt fehl.
6. `unresolved` wird auf `true` gesetzt.
7. Es gibt keinen Ersatzmarker und keine Ersatzautomation.
8. Die Ersatzprüfung meldet keinen Konflikt.
9. `ctx.session.remove({ sessionID: S })` wird trotzdem ausgeführt.
10. Die aktive Automation A kann zurückbleiben, während ihre Zielsession bereits entfernt wurde.

Weitere erreichbare Varianten:

- technisch fehlgeschlagener zweiter Listenabruf;
- zwischen Vorprüfung und Ausführung geänderte Signatur;
- erneut sichtbare, angeblich bereits gelöschte ursprüngliche Automation.

### Fix

Vor dem ersten destruktiven Session-Schritt muss die vollständige Automationsbearbeitung erfolgreich sein:

```ts
if (targetState === "absent") {
  if (unresolved) return false;

  if (
    intent.kind === "agent" &&
    (await absentDeletionHasUnresolvedReplacement(intent, observed))
  ) {
    return false;
  }

  await reconcileSessionSteps();
  return !unresolved;
}
```

Zusätzlich die gesamten relevanten Automationsidentitäten vor den destruktiven Schritten erneut auf Konsistenz prüfen.

### Regressionstest

Ausgehend von `tests/review14.test.ts:616–670`:

- gültige aktive Automation;
- gültige Agentensession;
- geplante Löschschritte;
- `automationDeleteFailures` für die tatsächliche Ausführung;
- separat technischer Fehler beim zweiten Listenabruf.

Erwartung: Keine entfernte Session, erhaltene Automation, erhaltenes Journal und erhaltene Sicherung.

---

## 🔴 K124 – Ein fortbestehender Erstellungsmarker kann nach erfolgreicher Host-Entfernung weiterhin zur Deaktivierung der alten Routine führen

**Bezug:** K117, K109
**Datei:** `src/index.ts:814–827, 859–874, 7937–7951, 8077–8107, 8719–8755, 8900–8937, 9925–9947`

### Problem

Der neue gemeinsame Helfer berücksichtigt ausdrücklich den fortbestehenden Marker:

```ts
pendingSessionCreations.has(createMarker)
```

In `createFreshSession()` wird die Prüfung jedoch erst nach einem vorzeitigen normalen Fehler bei erfolgreicher Kompensation erreicht:

```ts
if (compensation.ok) {
  throw new Error(...);
}

if (sessionCreationStillOpen(createMarker, compensation))
  throw sessionCreationRepairError(msg);
```

Eine erfolgreiche Entfernung der Host-Session bedeutet noch nicht, dass die zugehörige dauerhafte Vormerkung entfernt werden konnte.

`clearPendingSessionCreationsForSession()` stellt den Marker bei fehlgeschlagener Persistierung wieder in die Map zurück. `compensateCreatedSession()` liefert trotzdem `{ ok: true }`.

### Konkreter Fehlerablauf

1. Eine aktive alte Routine muss wiederhergestellt werden.
2. Die ursprüngliche Session ist archiviert oder fehlt.
3. Die Wiederherstellung erzeugt eine neue Session.
4. Die Schreiben des Eigentumsnachweises schlägt fehl.
5. Die neue Session kann beim Host erfolgreich entfernt werden.
6. Das anschließende Entfernen aus `session-creations.json` schlägt fehl.
7. Die Vormerkung bleibt dauerhaft und im Speicher erhalten.
8. `compensateCreatedSession()` meldet erfolgreiche Host-Kompensation.
9. `createFreshSession()` wirft einen gewöhnlichen Fehler.
10. Der äußere Restore-Code erhält keine erfolgreich erzeugte Session-ID.
11. Der Routine-Rollback kann die alte Routine deaktiviert speichern und das Routine-Journal abschließen.

Ein späterer Neustart kann den Session-Marker aufgrund der tatsächlich fehlenden Session entfernen. Die bereits deaktiviert gespeicherte Routinenkonfiguration bleibt bestehen.

### Fix

Die Prüfung auf einen offenen Reparaturfall muss vor der allgemeinen Behandlung erfolgreicher Host-Kompensation erfolgen.

Beispielsweise:

```ts
if (sessionCreationStillOpen(createMarker, compensation)) {
  throw sessionCreationRepairError(message);
}

throw new Error(message);
```

Alternativ das Kompensationsergebnis um den tatsächlichen dauerhaften Markerabschluss erweitern.

Die entsprechende Behandlung in `ensureSession()` und bei Team-Sessions ebenfalls vereinheitlichen.

### Regressionstest

Den K117-Test um die umgekehrte Fehlerkombination ergänzen:

- Eigentümer-Write schlägt fehl;
- Host-Entfernung gelingt;
- Markerentfernung schlägt fehl;
- alte Routine bleibt aktiviert;
- Routine-Journal bleibt erhalten.

Für regulären Save, `newChat` und Startup-Recovery wiederholen.

---

# 7. Warnungen

## 🟠 W161 – W160 kann mit einem realen `finalState` weiterhin dauerhaft offen bleiben

**Datei:** `src/index.ts:4559–4566, 5787–5802, 5875–5878, 6062–6089, 6190–6196, 8284–8293, 8476–8481`
**Test:** `tests/review24.test.ts:664–749`

### Problem

Die Markerübernahme aktualisiert nun die Automations-ID, Routine, Session und den Namen im vorhandenen `finalState`.

Andere Eigenschaften stammen weiterhin aus dem ursprünglich vorgesehenen Endzustand.

Bei einem regulären Save erhält der neue Agentendatensatz insbesondere:

```ts
updated: now
```

Die Startup-Recovery übernimmt anschließend in den alten geladenen Agenten lediglich:

- Routine;
- Session-Snapshot;
- Namen.

Der vorherige `updated`-Zeitpunkt bleibt erhalten.

### Fehlerablauf

1. Persistierter alter Agent besitzt `updated: T1`.
2. Der reguläre Save schreibt einen erwarteten Endzustand mit `updated: T2`.
3. Vor der ID-Persistierung kommt es zum Prozessabbruch.
4. Startup findet die neue Automation per Marker.
5. Die Recovery aktualisiert die vorgesehenen Automationsfelder in `finalState`.
6. Der alte Agent wird mit der neuen Automation, jedoch weiterhin `updated: T1`, gespeichert.
7. Der Journalabschluss schlägt fehl.
8. Beim nächsten Start schlägt der vollständige Vergleich fehl:

```ts
canonicalJson(withoutMemory(target)) === canonicalJson(fsRecord)
```

9. Der verkürzte Snapshotvergleich erkennt dagegen bereits den neuen Routinenzustand.
10. Der Vorgang wird unter Zeile 5875 als ungelöst zurückgestellt.

### Warum der neue Test erfolgreich bleibt

Das Journal in `tests/review24.test.ts:682–695` enthält überhaupt kein `finalState`.

Damit wird der entscheidende vollständige Endzustandsvergleich übersprungen.

### Fix

Den tatsächlich zur Persistierung vorgesehenen vollständigen Recovery-Datensatz vor dem Journal-Write erzeugen und mit dem erwarteten Endzustand konsistent halten.

Dabei die unabhängigen Memory-, Skill- und Konfigurationsprüfungen erhalten. Einen widersprüchlichen Endzustand nicht pauschal durch den aktuellen Datensatz ersetzen.

### Regressionstest

Einen echten Vor-ID-Zwischenstand eines regulären Save erfassen, einschließlich:

- vollständigem `finalState`;
- gültigem Memory-Hash;
- abweichenden alten und neuen `updated`-Zeitpunkten;
- tatsächlicher Host-Automation mit Marker.

Danach die bereits vorhandene Fehler-Injektion beim Journalabschluss verwenden.

---

## 🟠 W162 – Bei mehreren Marker-Treffern kann die zusätzliche Create-Antwort-ID verloren gehen

**Datei:** `src/index.ts:7162–7177, 7862–7877`

### Problem

Bei einer mehrdeutigen Marker-Liste wird sofort der Konfliktpfad betreten:

```ts
if (lookup.state === "ambiguous") {
  for (const candidateID of lookup.candidates) {
    await recordPendingSessionCandidate(createMarker, candidateID);
  }

  throw sessionCreationRepairError(...);
}
```

Die Vereinigung mit `responseID` erfolgt erst danach.

### Fehlerablauf

- Create nennt S1.
- Die Marker-Liste enthält S2 und S3.
- S1 ist in dieser Liste vorübergehend nicht sichtbar.
- Es werden ausschließlich S2 und S3 gespeichert.
- Die Verarbeitung wird vor der Einzelprüfung von S1 abgebrochen.

Wenn S2 und S3 später bestätigt fehlen, kann die Vormerkung geschlossen werden, während S1 weiterhin existiert und vorübergehend nicht gelistet wird.

### Fix

Vor jeder Verzweigung die Vereinigung der zulässigen Create-Antwort-ID und sämtlicher Marker-Treffer bilden.

Alle Kandidaten dauerhaft erfassen und einzeln klassifizieren. Dasselbe für Agenten und Teams durchführen.

### Regressionstest

Drei voneinander verschiedene IDs:

```text
Create: S1
Liste:  S2, S3
```

Beim Neustart leere Liste, S1 aber per Get weiterhin vorhanden.

Erwartung: S1 bleibt einem konkreten Reparaturvorgang zugeordnet.

---

## 🟠 W163 – Ein aktueller Marker-Treffer kann durch eine widersprüchliche Get-Abwesenheit unmittelbar verworfen werden

**Datei:** `src/index.ts:894–956`

### Problem

Die Startup-Reconciliation übernimmt einen eindeutigen aktuellen Listen-Treffer in `known`.

Bei einer als bestätigt fehlend klassifizierten Einzelabfrage geschieht anschließend:

```ts
if (!checked.exists) continue;
```

Eine Prüfung, ob die aktuelle vollständige Marker-Liste genau diese Session gleichzeitig als vorhanden gemeldet hat, fehlt.

Bei einem eindeutigen Listen-Treffer, ansonsten leeren Kandidatenbestand und anschließendem Not-found-Ergebnis kann dadurch Folgendes erreicht werden:

```ts
if (confirmedIDs.length === 0) {
  const cleared = await clearPendingSessionCreation(entry.marker);
}
```

### Risiko

Die aktuelle Liste und die Einzelabfrage widersprechen sich. Bei verzögerter oder wechselnder Host-Sichtbarkeit kann die Zuordnung vorzeitig verschwinden.

Bei tatsächlicher zwischenzeitlicher Löschung wäre ein späterer eindeutiger Abgleich weiterhin möglich.

### Fix

Aktuell gelistete Treffer separat von historischen Kandidaten führen.

Bei `List vorhanden → Get fehlt` den Vorgang zunächst als widersprüchlich behandeln und einen weiteren konsistenten Abgleich verlangen.

### Regressionstest

- eindeutiger gelisteter Marker;
- Get meldet typisierte Abwesenheit;
- beim folgenden Neustart ist die Session wieder eindeutig vorhanden.

Die Vormerkung muss die widersprüchliche erste Prüfung überstehen.

---

# 8. Hinweise zu Tests und Dokumentation

## 🟡 H83 – Mehrere Review-24-Tests treffen die angekündigten Fehlerpfade nicht gezielt

### A. K118 – Widersprüchliche aufgezeichnete ID

**Datei:** `tests/review24.test.ts:359–372`

Im Modus `wrongRecordedID` erhält ausschließlich die oberste `newAutomationId` eine abweichende ID.

`newRecord.routine` wird über `makeRoutine()` ohne entsprechende Automations-ID erzeugt.

Der Parser erkennt dies bereits unter `src/index.ts:4736`:

```ts
if (topNewId && !newSnapshotId) provenanceConflict = true;
```

Die gemeinsame Markerklassifikation muss für diesen Testfall gar nicht erreicht werden.

**Fix:** Oberste ID und Snapshot-ID konsistent auf A setzen. Beim Host eine einzige passende Automation B mit dem erwarteten Marker bereitstellen. Ausschließlich der Widerspruch zwischen Host-Treffer und journalisierter ID darf die Verarbeitung stoppen.

### B. W157 – Leere Startup-Liste wird zu spät installiert

**Dateien:** `tests/review24.test.ts:529–549`, `tests/harness.ts:256–266, 483–486`, `src/index.ts:9110–9125`

Im Test wird zuerst der Harness neu gestartet:

```ts
let hr = await restartFrom(h, ...);
```

Danach wird die Liste ersetzt:

```ts
hr.ctx.session.list = async () => ({ data: [] });
```

Zu diesem Zeitpunkt ist `plugin.setup(ctx)` einschließlich `reconcilePendingSessionCreations()` bereits abgeschlossen.

Der Test prüft daher beim Startup die normale Harness-Liste mit beiden Sessions. Die behauptete leere Startup-Liste wird im entscheidenden Zeitraum nicht geliefert.

**Fix:** Steuerbare `sessionListResponses` oder einen Setup-Hook im Harness vorsehen und vor `plugin.setup()` installieren. Zusätzlich die tatsächlich aufgerufenen Get-IDs protokollieren.

### C. W158 – Der ursprüngliche offene Reparaturpfad wird nicht erzwungen

**Datei:** `tests/review24.test.ts:554–596`

Der Test lässt jede Automationsanlage fehlschlagen.

Der ursprüngliche W158-Fehler entstand dagegen gezielt bei:

```ts
restoreErrorCode === "SESSION_CREATION_REPAIR_OPEN"
```

mit anschließender Wiederherstellung der alten Routine und `updateTx(null)`.

Der neue Test erzwingt weder diesen Fehlercode noch die zugehörige fehlgeschlagene Session-Kompensation.

Die ungenutzte Variable `oldAuto` wird sogar mit `void oldAuto` verworfen.

**Fix:** Die konkrete Kombination aus fehlerhafter neuer Anlage und offener Wiederherstellungssession herstellen. Anschließend den tatsächlich geschriebenen offenen Zwischenstand erneut laden und dessen Reparatur-ID prüfen.

### D. W160 – Fehlender Endzustand

**Datei:** `tests/review24.test.ts:682–695`

Der Test besitzt keinen `finalState`. Siehe W161.

---

## 🟡 H84 – H81 ist weiterhin nicht vollständig abgesichert

**Dateien:** `tests/review23.test.ts`, `tests/review24.test.ts`, `tests/harness.ts`

Die Nachprüfung ergibt:

| Geforderter Nachweis | Stand |
|---|---|
| K112 vollständige positive/negative Kontrolle | ✅ |
| K114 aktive alte Routinenkonfiguration | ✅ |
| W152 zeitlich passende Host-Zustände | ✅ |
| W153 gültiger Hash und positive Kontrolle | ✅ |
| K119 wechselnde Listenfolgen | ✅ |
| W156 Prüfung nach Neustart | ✅ Ein Neustart |
| W155 gezielt fehlgeschlagener `agents.json`-Write beim Startup | ❌ |
| W157 tatsächlich leere Liste beim Startup | ❌ |
| W154/W155/W156 entsprechende Team-Varianten | ❌ |
| K116 zusätzlich noch gespeicherter alter Agentenzustand | ❌ |
| K117 vollständige Fehlerkombination in `newChat` | ❌ |
| K117 vollständige Fehlerkombination beim Startup | ❌ |
| K117 konkrete Routine-Transaktions-ID nach beiden Neustarts | ❌ |
| K117 explizite Kontrolle ausbleibender Doppelanlagen | ❌ |
| K118 isolierter Konflikt zwischen aufgezeichneter und tatsächlicher ID | ❌ |
| K103 direkte Delegationsbereinigung mit fehlerhafter Get-ID | ❌ |
| K103 echte Startup-Lösch-Recovery mit fehlerhafter Get-ID | ❌ |
| Destruktive Folge-RPCs bei den neuen offenen Fällen | ❌ |
| Vollständige Eigentumsnachweise nach beiden Neustarts | ❌ |

Dabei handelt es sich um die ausdrücklich geforderten Kombinationen. Bestehende ältere Tests decken einzelne benachbarte Funktionen bereits ab.

### Ergänzende Feststellungen

**K113:** `tests/review23.test.ts:309–319, 332–345`

Der Fehler beim Schreiben von `session-repairs.json` wird injiziert. Eine explizite Assertion, dass die Fehler-Injektion tatsächlich aufgerufen wurde, fehlt weiterhin.

**K117:** `tests/review24.test.ts:316–334`

Die aktive Konfiguration und die separate Session-Reparatur werden überprüft. Nach beiden Neustarts fehlen jedoch die konkrete Routine-Transaktions-ID und eine ausdrückliche Kontrolle der neu erzeugten Automationen.

**K116, K118, K119 und W159:**

Die verbreitete Schleifenform:

```ts
for (let round = 0; round < 2; round++) {
  // ...
  if (round === 0) h = await restartFrom(h);
}
```

prüft einen initialen Start und einen weiteren Neustart. Für die strengere Anforderung zweier aufeinanderfolgender Neustarts sollten Ausgangszustand und beide Wiederanläufe getrennt kontrolliert werden.

### Fix

Die offenen Fälle gezielt mit den vorhandenen Harness-Hilfen ergänzen. Neu erforderlich sind insbesondere vor dem Plugin-Setup steuerbare Session-Listen sowie Get-Antworten und nachvollziehbare Aufrufprotokolle.

---

## 🟡 H85 – Dokumentation beschreibt weiterhin einen größeren Absicherungsumfang als tatsächlich nachgewiesen

**Dateien:** `README.md:131–135`, `PLAN.md:219–227`, `STATUS.md:30, 83–86, 196–205`

### Bestätigt

- Dreiundzwanzigstreview ist vorhanden und dokumentiert.
- Vierundzwanzigstreview wird als ausstehend geführt.
- 373 Tests in 27 Dateien stimmen.
- Acht Review-24-Tests stimmen.
- `PLAN.md` verwendet weiterhin `[~]`.
- Die manuelle Desktop-Prüfung ist offen ausgewiesen.
- Die unabhängige Read/Grep-Host-Prüfung ist offen ausgewiesen.
- Es wurde keine vorzeitige Bootstrap-Freigabe dokumentiert.

### Weiter einzuschränkende Aussagen

| Dokumentierte Aussage | Verbleibende Einschränkung |
|---|---|
| Gemeinsame Vorvalidierung aller zu löschenden IDs | K120 |
| Vollständige strukturierte Weitergabe offener Session-Reparaturen | K124 |
| Gemeinsame Markerklassifikation vor jeder erneuten Anlage | K121 |
| Schutz vor Doppelanlagen bei vorhandenen Marker-Treffern | K121, K122 |
| Vollständige Prüfung vor destruktiven Session-Aktionen | K123 |
| Erhalt sämtlicher Session-Kandidaten | W162, W163 |
| Vollständiger Endzustand nach Marker-Wiederfund | W161 |
| Einzelprüfung gespeicherter Kandidaten bei leerer Startup-Liste | H83 |
| Vollständige Umsetzung H80–H82 | H83, H84 |

Die Formulierung, dass die Bestätigung durch das unabhängige Review noch aussteht, ist sinnvoll und sollte erhalten bleiben.

### Fix

Die noch verbleibenden Probleme getrennt als offene Findings dokumentieren und den tatsächlichen Umfang der Regressionstests präzisieren.

---

# 9. Sicherheit, CI und Host-Integration

## 9.1 Quality-Chain und GitHub-CI

**Dateien:** `package.json:11–27`, `.github/workflows/ci.yml:10–51`

Die konfigurierte Quality-Chain entspricht weiterhin dem vorgesehenen Ablauf.

Die CI enthält:

- Checkout mit vollständiger Historie;
- Node.js 22;
- `npm ci`;
- Lint;
- beide Typechecks;
- Vitest;
- Produktionsabhängigkeits-Audit;
- Gitleaks mit festgelegter Version und SHA-256-Prüfung des heruntergeladenen Archivs.

Der tatsächliche GitHub-Lauf kann erst nach dem Bootstrap-Push bestätigt werden.

## 9.2 W107 – Tatsächliche Read/Grep-Semantik

**Status: weiterhin offen.**

Die automatisierten Rechteprüfungen bestehen innerhalb der Quality-Chain.

Die tatsächliche Auswertung der Secret-Matcher durch den installierten OpenCode-Host konnte ich im vorliegenden Auftrag nicht unabhängig bestätigen.

Insbesondere bleibt die praktische Prüfung der restriktiven Presets für verschachtelte Secret-Dateien und die unterschiedlichen Read-/Grep-Zugriffe erforderlich.

Eine Freigabe dieser Host-Garantie lässt sich aus den Mock-Tests allein nicht ableiten.

## 9.3 Desktop-Test

Das sichtbare Panel nach einem Reload ist ein positiver Befund laut Auftraggeber.

Weiterhin ausstehend sind die vollständigen interaktiven Prüfungen:

- Agenteneditor;
- Chat-Erstellung und bestehende Chats;
- frühere Chats;
- Team-Board;
- Delegation und Abbruch;
- Routinen;
- Import und Export;
- Dateioperationen und Fehlerdialoge.

Auch der tatsächliche Roundtrip des Automationsmarkers im laufenden Host ist durch dieses Review nicht unabhängig bestätigt.

---

# 10. Checkliste für das Fünfundzwanzigstreview

## Priorität 1 – Kritische Korrekturen

- [ ] **K120:** Alte, neue und wiederhergestellte Automations-IDs rollenspezifisch validieren.
- [ ] **K120:** Löschung bei abweichender ursprünglicher Zielsession verhindern.
- [ ] **K121:** Vor einem Baseline-Wechsel alle inzwischen sichtbaren Ressourcen des vorherigen Versuchs klassifizieren.
- [ ] **K121:** Wechselnde Listen bei Routine- und Lösch-Recovery mit vorhandenem Agenten testen.
- [ ] **K122:** Gleichzeitig vorhandene alte und eindeutig markierte neue Automation vollständig berücksichtigen.
- [ ] **K122:** Verlust der Zuordnung einer weiterhin aktiven Automation beim Journalabschluss verhindern.
- [ ] **K123:** Bei jedem ungeklärten Automationsschritt vor der Session-Löschung abbrechen.
- [ ] **K123:** Fehlgeschlagene Automationslöschung und technische Listenfehler nach erfolgreicher Vorprüfung testen.
- [ ] **K124:** Offenen Marker auch nach erfolgreicher Host-Kompensation strukturiert weitergeben.
- [ ] **K124:** Fehler beim dauerhaften Entfernen des Erstellungsmarkers mit aktiver Alt-Routine testen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W161 – Vollständigen Recovery-Endzustand einschließlich `updated` konsistent persistieren.
- [ ] W161 – Tatsächlichen Save-Zwischenstand mit `finalState` und fehlgeschlagenem Journalabschluss wiederherstellen.
- [ ] W162 – Create-Antwort-ID auch bei mehrdeutigen Marker-Listen erhalten.
- [ ] W163 – Widersprüchliche aktuelle Listen- und Get-Antworten zurückstellen.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] Alle bisherigen 373 Tests erhalten.
- [ ] H83 – K118 mit konsistent journalisierter, aber vom Host abweichender ID isolieren.
- [ ] H83 – Leere Session-Liste vor `plugin.setup()` injizieren.
- [ ] H83 – W158 mit dem ursprünglichen offenen Session-Reparaturpfad testen.
- [ ] H83 – W160 mit vollständigem `finalState` ergänzen.
- [ ] H84 – W155 mit gezielt fehlgeschlagenem Startup-Write von `agents.json` prüfen.
- [ ] H84 – Agenten- und Teamvarianten der Session-Kandidatenprüfungen ergänzen.
- [ ] H84 – K117 zusätzlich bei `newChat` und Startup-Recovery prüfen.
- [ ] H84 – Konkrete Eigentums-, Reparatur- und Transaktions-IDs nach zwei Neustarts prüfen.
- [ ] H84 – Delegationsbereinigung und Startup-Lösch-Recovery mit fehlerhaften Get-IDs ergänzen.
- [ ] H84 – Destruktive Folge-RPCs und ausbleibende Host-Mutationen kontrollieren.
- [ ] H85 – README, PLAN und STATUS aktualisieren.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check, Audit und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-23-vierundzwanzigstreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Freigabeentscheidung

| Gate | Ergebnis |
|---|---|
| Vollständig gestagter Bootstrap-Stand | ✅ |
| Quality-Chain | ✅ |
| 373 Tests | ✅ |
| Bisherige Testanzahl erhalten | ✅ |
| Projekt-Whitespace-Prüfung | ✅ |
| Allgemeiner Git-Whitespace-Check | 🟡 Gemeldet |
| Audit | 🟡 Gemeldet |
| Beide lokalen Gitleaks-Scans | 🟡 Gemeldet |
| Kritische Findings vollständig behoben | ❌ |
| Recovery gegen Doppelanlagen abgesichert | ❌ |
| Destruktive Recovery vollständig abgesichert | ❌ |
| Vollständige angeforderte Regressionstests | ❌ |
| Read/Grep-Host-Prüfung | ⚪ Offen |
| Vollständiger Desktop-Klicktest | ⚪ Offen |
| Bootstrap-Commit freigegeben | **❌ Nein** |

Die wesentlichen Freigabeblocker sind:

1. **K120:** mögliche Löschung einer Automation trotz abweichendem ursprünglichem Ziel.
2. **K121:** Doppelanlage durch ungeprüften Wechsel der Baseline.
3. **K122:** Verlust des Zuordnungsnachweises einer weiterhin aktiven neuen Automation.
4. **K123:** Session-Löschung trotz ungeklärter Automationslöschung.
5. **K124:** mögliche dauerhafte Deaktivierung einer alten Routine trotz weiter bestehendem Erstellungsmarker.

**Gesamturteil: Nachreview erforderlich.**

Die Bootstrap-Ausnahme für `main` sollte weiterhin ungenutzt bleiben, bis die kritischen und wichtigen Findings behoben und unabhängig nachgeprüft wurden.

Ich habe keine Repository-Dateien verändert, keinen Commit erstellt, nichts gepusht und Gitleaks nicht ausgeführt.
