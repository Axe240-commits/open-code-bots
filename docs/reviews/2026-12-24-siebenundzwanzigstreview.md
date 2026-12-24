# Siebenundzwanzigstreview – OpenCode Bots

**Datum:** 24.12.2026
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main`, noch kein Commit
**Vergleichsbasis:** `docs/reviews/2026-12-23-sechsundzwanzigstreview.md`
**Geprüfter Stand:** 108 gestagte Dateien, 74.706 hinzugefügte Zeilen

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Quality-Chain ist vollständig grün. Alle 391 Tests in 30 Dateien bestehen. Die konkreten Fehlerabläufe der vier neuen Regressionstests sind wesentlich besser abgesichert.

Die Freigabe verhindern weiterhin mögliche Session-Verluste und doppelte Automationsanlagen bei widersprüchlichen Host-Antworten. Außerdem ist die angekündigte automatische Wiederherstellung nach vorübergehenden Baseline-Fehlern im aktuellen Code weiterhin blockiert.

| Schweregrad | Anzahl | Findings |
|---|---:|---|
| 🔴 Kritisch | 4 | K133–K136 |
| 🟠 Warnung | 4 | W168–W170 weiterhin offen, W172 neu |
| 🟡 Hinweis | 4 | H89–H91 weiterhin teilweise offen, H92 neu |
| Teilweise bestätigter Testnachweis | 1 | W171 |
| Offene Host-Prüfung | 1 | W107 |

Die vorhandenen Tests habe ich unabhängig ausgeführt. Die zusätzlichen Fehlerabläufe sind **statisch anhand des aktuellen Codes nachvollzogen**. Ich habe dafür keine neuen Testdateien angelegt.

---

## 2. Prüfgrundlage und Verifikation

### 2.1 Git-Stand

| Prüfung | Ergebnis |
|---|---|
| Git-Repository | ✅ Bestätigt |
| Branch | ✅ `main` |
| Commit-Historie | ✅ Noch keine Commits |
| Gestagte Dateien | ✅ 108 |
| Hinzugefügte Zeilen | ✅ 74.706 |
| Ungestagte Änderungen | ✅ Keine |
| Unversionierte Dateien | ✅ Keine angezeigt |
| Sechsundzwanzigstreview gestagt | ✅ Vorhanden |
| `tests/review27.test.ts` gestagt | ✅ Vorhanden |

Der Git-Stand wurde nach der fachlichen Prüfung erneut kontrolliert.

### 2.2 Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen folgende verkürzte Git-Blob-IDs zur Identifikation:

| Datei | Index-Blob |
|---|---|
| `src/index.ts` | `c9f437078fb4` |
| `tests/review27.test.ts` | `e89598482ec5` |
| `tests/review26.test.ts` | `9f52b4a72c6f` |
| `tests/review25.test.ts` | `307dae7297b9` |
| `tests/review24.test.ts` | `fa758878c33f` |
| `tests/review23.test.ts` | `949a89ec93b6` |
| `tests/harness.ts` | `ab51a6750712` |
| `README.md` | `ccc7664e4ccd` |
| `PLAN.md` | `3f965ccd6939` |
| `STATUS.md` | `2d20eb36911a` |
| Sechsundzwanzigstreview | `42d1677d2b0f` |

Gegenüber dem vorherigen Stand konzentrieren sich die Implementierungsänderungen auf `src/index.ts`. Zusätzlich wurden acht bestehende Testdateien und die Fortschrittsdokumentation geändert.

### 2.3 Unabhängig ausgeführte Quality-Chain

Ausgeführt:

```bash
npm run check
```

Ergebnis:

```text
Test Files  30 passed (30)
     Tests  391 passed (391)
  Duration  5.65s
```

Zusätzlich habe ich einen zweiten vollständigen Vitest-Lauf mit detaillierter Ausgabe durchgeführt:

```bash
npx vitest run --reporter=default
```

```text
Test Files  30 passed (30)
     Tests  391 passed (391)
  Duration  5.67s
```

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Erfolgreich, keine Warnungen ausgegeben |
| TypeScript Server und Tests | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Erster Vitest-Lauf | ✅ 391/391 |
| Zweiter Vitest-Lauf | ✅ 391/391 |
| Testdateien | ✅ 30/30 |
| Review-27-Tests | ✅ 4/4 |
| Suche nach deaktivierten/exklusiven Tests | ✅ Keine entsprechenden Deklarationen gefunden |

### 2.4 Whitespace-Prüfung

Unabhängig ausgeführt:

```bash
npm run check:whitespace
```

Ergebnis:

```text
Staged whitespace check passed for 108 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

**Bestätigt:** Alle 108 gestagten Textdateien bestehen den projektspezifischen Whitespace-Check.

### 2.5 Eingeschränkte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `git diff --staged --check` | Vom Hauptagenten als sauber gemeldet; eigener Aufruf abgewiesen |
| `npm audit --omit=dev --audit-level=high` | Exit 0 gemeldet; eigener Aufruf abgewiesen |
| Lokaler Gitleaks-Scan 1 | Laut Auftraggeber ohne Funde |
| Lokaler Gitleaks-Scan 2 | Laut Auftraggeber ohne Funde |
| Gitleaks-Rohprotokoll | Zugriff auf `/tmp/open-code-bots-review-28.raw.txt` verweigert |
| Historischer Git-Blob-Diff | Durch Berechtigungsprofil abgewiesen |
| GitHub-CI | Vor dem Bootstrap-Push noch ausstehend |
| Panel nach Reload | Laut Auftraggeber sichtbar |
| Vollständiger Desktop-Klicktest | Offen |
| Tatsächliche Read/Grep-Host-Semantik | Offen |

Gitleaks habe ich entsprechend der ausdrücklichen Vorgabe **nicht selbst ausgeführt**.

Die gemeldeten Audit-, Git-Whitespace- und Gitleaks-Ergebnisse konnte ich nicht unabhängig bestätigen.

---

## 3. Erhalt der bisherigen 387 Tests

### 3.1 Testzahlen

| Stand | Tests | Dateien |
|---|---:|---:|
| Fünfundzwanzigstreview | 381 | 28 |
| Sechsundzwanzigstreview | 387 | 29 |
| Siebenundzwanzigstreview | **391** | **30** |
| Veränderung | **+4** | **+1** |

Der zweite Vitest-Lauf bestätigt die Verteilung:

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
| Review 25 | 8 |
| Review 26 | 6 |
| Review 27 | 4 |
| GUI | 20 |
| Sonstige Tests | 40 |
| **Gesamt** | **391** |

### 3.2 Änderungen bestehender Testdateien

Acht ältere Testdateien besitzen gegenüber dem Sechsundzwanzigstreview andere Blob-IDs.

| Datei | Vorher | Jetzt |
|---|---|---|
| `review11.test.ts` | `552a54d8e415` | `b07ba71fa8e7` |
| `review13.test.ts` | `c447fb624058` | `75ce3519761d` |
| `review17.test.ts` | `fa0077d43a68` | `411459ebda65` |
| `review20.test.ts` | `4beedde2f224` | `ad47c1c17c5e` |
| `review22.test.ts` | `627496f29a65` | `459f28c90504` |
| `review23.test.ts` | `f37082a17c75` | `949a89ec93b6` |
| `review24.test.ts` | `c05aa67c3547` | `fa758878c33f` |
| `review25.test.ts` | `c490036e050c` | `307dae7297b9` |

Die angekündigte Umstellung auf ausdrücklich bestätigte HTTP-400-Ablehnungen ist an zehn Stellen nachvollziehbar:

- `tests/review11.test.ts:462`
- `tests/review13.test.ts:1603`
- `tests/review17.test.ts:1398`
- `tests/review20.test.ts:392, 439, 622`
- `tests/review22.test.ts:248`
- `tests/review23.test.ts:270`
- `tests/review24.test.ts:292`
- `tests/review25.test.ts:520`

Diese Anpassung ist fachlich nachvollziehbar, wenn der jeweilige Test einen eindeutig abgelehnten Create-Aufruf und die anschließende Wiederherstellung prüfen soll.

Der allgemeine technische Fehler stellt mit der neuen Implementierung einen anderen Zustand dar und benötigt eine eigene Regression.

**Bewertung:** Der zahlenmäßige Erhalt aller bisherigen 387 Tests ist bestätigt. Die geänderten Mocks sind grundsätzlich begründbar. Eine vollständige inhaltliche Gleichwertigkeit sämtlicher geänderter Testdateien konnte ich wegen des gesperrten historischen Blob-Diffs nicht unabhängig bestätigen.

---

## 4. Ergebnis der Nachprüfung

| Finding | Bewertung | Ergebnis |
|---|---|---|
| K129 | 🟠 Teilweise bestätigt | Erste und letzte Liste werden berücksichtigt. Bei vermeintlich eigener Löschung kann ein erneut sichtbarer Treffer weiterhin übergangen werden. K133. |
| K130 | 🟢 Konkreter Recovery-Fehler behoben | Ursprüngliche IDs werden vor der Wiederherstellungsanlage geprüft. Reguläre Save- und `newChat`-Baselines besitzen diese Kontrolle weiterhin nicht. K135. |
| K131 | 🟢 Konkreter Fehler behoben | Technische Fehler beim Wiederherstellungsabruf führen unabhängig vom vorherigen Marker zum strukturierten Fehler. Der automatische Wiederanlauf bleibt offen. |
| K132 | 🟠 Teilweise bestätigt | 502, generischer Serverfehler, `EINTERNAL` und ungültige Antwort-ID werden geschützt. Die Fehlercode-Erkennung akzeptiert weitere unbestätigte Fehler als Ablehnung. K134. |
| W168 | 🔴 Weiterhin offen | `incompleteConfig` bleibt nach erfolgreicher Wiederherstellung erhalten; weitere Journalumschreibungen behalten veraltete Endzustände. |
| W169 | 🟠 Teilweise bestätigt | Zweite Liste wird vorab geladen. Technischer Listenfehler und inhaltliche Konflikte können trotzdem erst nach Host-Mutationen erkannt werden. |
| W170 | 🔴 Weiterhin offen | Technische Fehler setzen weiterhin dauerhaft `incompleteConfig`. Die Neustarttests prüfen keine tatsächlich wiederhergestellte Automation. |
| W171 | 🟠 Teilweise bestätigt | HTTP-400-Injektion angepasst; Aufteilung in STATUS beschrieben. Gleichwertige vollständige Nachweise fehlen. |
| H89 | 🔴 Weiterhin offen | W166 und W163 erzeugen weiterhin gewöhnliche Fehler statt bestätigter Session-Abwesenheit. |
| H90 | 🔴 Weiterhin offen | Die ausdrücklich geforderten zusätzlichen Regressionen fehlen überwiegend. |
| H91 | 🟠 Teilweise bestätigt | Reviewstatus und Testzahl in STATUS stimmen. Aussagen zum Wiederanlauf und zur Testabdeckung sind weiterhin zu weitgehend. |
| W107 | ⚪ Offen | Tatsächliche Host-Semantik weiterhin ungeprüft. |

---

## 5. Bestätigte Verbesserungen

### 5.1 K129 – Beobachtung der ersten und letzten Liste

**Datei:** `src/index.ts:4222–4268, 4331–4351`

`absentDeletionHasUnresolvedReplacement()` erhält jetzt den gemeinsamen Beobachtungszustand.

Die frühere Abkürzung bei fehlenden Ersatzinformationen wurde angepasst:

```ts
if (!hasReplacementEvidence && !observation) return false;
```

Damit wird die vollständige Automationsliste auch dann gelesen, wenn keine Ersatzautomation dokumentiert ist und ein Beobachtungszustand vorliegt.

Unter Zeilen 4246–4259 wird zusätzlich eine wieder sichtbare, bereits als gelöscht behandelte ID erkannt, sofern sie nicht als selbst gelöscht eingetragen wurde.

Der neue Test unter `tests/review27.test.ts:155–214` prüft:

- `[A] → [] → [] → [A]`;
- `[] → [] → [] → [A]`;
- Erhalt der Session;
- Erhalt der Automation;
- unverändertes Journal;
- unveränderte Sicherung.

Beide Varianten bestehen.

### 5.2 K130 – Ursprüngliche Automationsidentität vor der Wiederherstellung

**Datei:** `src/index.ts:8254, 8313–8323`

Die neue Kontrolle ist unabhängig von der Prüfung des vorherigen Markers:

```ts
if (priorAttempt?.originalAutomationIDs?.length) {
  const originalSeen = new Set(
    listedForCreation.map((item) => automationIDOf(item))
      .filter((id) => !!id),
  );

  if (priorAttempt.originalAutomationIDs.some(
    (id) => !!id && originalSeen.has(id)
  )) {
    // automationOutcomeUnknown
  }
}
```

Die Übergabe ist an allen vier angekündigten Aufrufstellen vorhanden:

| Pfad | Zeilen |
|---|---|
| Lösch-Recovery bei vorhandenem Agenten | `3678–3681` |
| Startup-Routine-Recovery | `6463–6465` |
| Reguläre Routinenwiederherstellung | `8409–8411` |
| Lösch-Rollback nach Persistierungsfehler | `11328–11332` |

Der Test unter `tests/review27.test.ts:216–270` enthält einen vorhandenen Agenten, einen geplanten Löschschritt und die Listenfolge `[] → [] → [A]`.

Die zusätzliche Anlage wird verhindert.

### 5.3 K131 – Technischer Wiederherstellungsfehler ohne Marker

**Datei:** `src/index.ts:8278–8288`

Der technische Baseline-Fehler wird jetzt unabhängig vom Inhalt von `priorAttempt` behandelt:

```ts
unknown.automationOutcomeUnknown = true;
throw unknown;
```

Der neue Test unter `tests/review27.test.ts:272–314` bestätigt:

- die alte Automation wurde tatsächlich gelöscht;
- mindestens zwei technische Listenfehler wurden ausgelöst;
- die gespeicherte Routinenkonfiguration bleibt aktiviert;
- der ursprüngliche Prompt bleibt erhalten;
- ein Routine-Journal ist vorhanden;
- die Konfiguration bleibt über zwei Neustarts aktiviert.

Der konkrete frühere Fehler der dauerhaften Deaktivierung durch zwei Baseline-Fehler ist damit behoben.

Die tatsächliche Wiederaufnahme der Ausführung ist separat unter W170 zu bewerten.

### 5.4 K132 – Unbekannter Create-Ausgang als Standard

**Datei:** `src/index.ts:7684–7701, 7805–7828`

Die frühere Liste bekannter Transportfehlermeldungen wurde entfernt.

Der Create-Pfad verwendet jetzt grundsätzlich:

```ts
if (!isConfirmedAutomationCreateRejection(createError)) {
  markUnknown(
    `Create-Ausgang ist unbestätigt (${errorMessage(createError)})`
  );
}
```

Auch eine unbrauchbare Antwort-ID führt bei fehlendem verifiziertem Treffer zu `markUnknown()`.

Der neue Test unter `tests/review27.test.ts:316–360` erzeugt jeweils tatsächlich die Automation, bevor die jeweilige Antwort verloren geht oder unbrauchbar wird.

Er prüft vier Varianten:

| Variante | Ergebnis |
|---|---|
| HTTP 502 | ✅ |
| `Unexpected end of JSON input` | ✅ |
| Fehlercode `EINTERNAL` | ✅ |
| Numerische Antwort-ID | ✅ |

Die neue Zielsession und das Journal bleiben in diesen Fällen erhalten.

---

# 6. Kritische Findings

## 🔴 K133 – Eine weiterhin sichtbare Automation wird nach einer vermeintlich eigenen Löschung von der Abschlussprüfung ausgenommen

**Bezug:** K129, K125
**Datei:** `src/index.ts:188–190, 2838–2849, 3396–3407, 3418–3429, 4246–4262, 4350–4351, 7564–7574`

### Problem

Nach dem Löschaufruf wird die ID ohne weitere Unterscheidung als selbst gelöscht registriert:

```ts
await deleteAutomation(step.automationId);
observation?.deleted.add(step.automationId);
observation?.lost.delete(step.automationId);
step.state = "confirmed";
```

`deleteAutomation()` behandelt eine typisierte Automationsabwesenheit ebenfalls als erfolgreichen Abschluss.

Bei der abschließenden Listenprüfung gilt:

```ts
if (
  step.state === "confirmed" &&
  liveIDs.has(step.automationId) &&
  !observation.deleted.has(step.automationId)
) {
  observation.lost.add(step.automationId);
  return true;
}
```

Eine tatsächlich erneut gelistete ID wird folglich ausdrücklich von der Widerspruchserkennung ausgenommen, sobald sie in `deleted` steht.

### Konkreter Fehlerablauf

Der vorhandene K129-Testaufbau kann dafür verwendet werden.

Der Host liefert:

| Operation | Ergebnis |
|---|---|
| Erste Liste | `[A]` |
| Vorprüfung | `[A]` |
| Ausführungsliste | `[A]` |
| Löschaufruf | `Automation not found`, HTTP 404 |
| Abschlussliste | `[A]` |

1. A wird mehrfach als vorhandene aktive Automation bestätigt.
2. Die eigene Löschanfrage erhält eine typisierte Abwesenheitsantwort.
3. `deleteAutomation()` gibt regulär zurück.
4. A wird in `observation.deleted` aufgenommen.
5. Die abschließende Liste enthält A weiterhin.
6. Wegen der Bedingung `!observation.deleted.has(...)` wird dieser Widerspruch ignoriert.
7. Ohne Ersatznachweise liefert die Funktion unter Zeile 4262 `false`.
8. Die Zielsession wird unter Zeile 3228 entfernt.
9. Das Journal und die Sicherung können unter Zeile 4351 abgeschlossen beziehungsweise entfernt werden.

A kann weiterhin beim Host vorhanden sein.

Der Harness unterstützt diesen Ablauf bereits: `tests/harness.ts:464–476` wirft vorbereitete Löschfehler vor der tatsächlichen Entfernung aus der Automations-Map.

### Fix

Die eigene Löschung muss das erwartete Verschwinden einer ID erklären. Eine nachfolgend wieder sichtbare ID muss trotzdem als Konflikt behandelt werden.

Insbesondere:

- bestätigte eigene Löschanfrage und bestätigte Host-Abwesenheit unterscheiden;
- bei jedem weiterhin sichtbaren bestätigten Löschschritt abbrechen;
- keine Ausnahme für IDs aus `observation.deleted` bei einem erneuten Live-Treffer;
- Journal, Sicherung und Zielsession bis zur konsistenten Bestätigung erhalten.

### Regressionstest

```ts
automationDeleteFailures: [
  {
    error: Object.assign(
      new Error("Automation not found"),
      { status: 404 },
    ),
  },
]
```

Die tatsächliche Harness-Automation bleibt vorhanden.

Zusätzlich prüfen:

- bestätigte Löschantwort bei weiterhin gelisteter ID;
- wieder sichtbare ID mit abweichender Signatur;
- erfolgreich entfernte Automation mit anschließend konsistent leerer Liste als Positivkontrolle.

---

## 🔴 K134 – Die neue Fehlercode-Erkennung kann Antwortfehler als bestätigte Ablehnung einstufen

**Bezug:** K132
**Datei:** `src/index.ts:7684–7701, 7804–7813, 8890–8909, 8931–8934, 9025–9033, 10326–10349, 10378–10379`

### Problem

Die Erkennung strukturierter Fehlercodes verwendet eine ungebundene reguläre Expression:

```ts
/INVALID|BAD_REQUEST|VALIDATION|FORBIDDEN|UNAUTHORIZED|UNSUPPORTED|NOT_SUPPORTED|UNPROCESSABLE|CONFLICT/
```

Dadurch genügt ein passender Teilstring innerhalb eines beliebigen Fehlercodes.

Beispiele:

| Fehlercode | Aktuelle Bewertung | Tatsächliche Aussage des Codes allein |
|---|---|---|
| `INVALID_RESPONSE` | Bestätigte Ablehnung | Antwort unbrauchbar |
| `ERR_INVALID_JSON` | Bestätigte Ablehnung | JSON ungültig |
| `RESPONSE_VALIDATION_FAILED` | Bestätigte Ablehnung | Antwortvalidierung fehlgeschlagen |
| `UNSUPPORTED_RESPONSE_TYPE` | Bestätigte Ablehnung | Antwortformat unbekannt |
| `CONFLICT` | Bestätigte Ablehnung | Konflikt; Ausgang ungeklärt |

Besonders auffällig ist `CONFLICT`: HTTP 409 wird unter Zeile 7689 ausdrücklich ausgenommen, während der entsprechende Fehlercode unter Zeile 7694 als bestätigte Ablehnung gilt.

### Konkreter Fehlerablauf

Der neue K132-Test kann um folgende Variante ergänzt werden:

```ts
h.ctx.experimental.automation.create = async (payload: any) => {
  await originalCreate(payload);

  throw Object.assign(
    new Error("Response validation failed"),
    { code: "INVALID_RESPONSE" },
  );
};
```

Die erste Liste nach dem tatsächlichen Create liefert vorübergehend `[]`.

1. B wurde für S2 tatsächlich erzeugt.
2. Der Fehlercode beschreibt die unbrauchbare Antwort.
3. Der reguläre Ausdruck findet `INVALID`.
4. `isConfirmedAutomationCreateRejection()` liefert `true`.
5. `createRoutineAutomation()` wirft unter Zeile 7810 den ursprünglichen gewöhnlichen Fehler.
6. Der Save-Rollback entfernt S2 unter Zeile 8933.
7. Der entsprechende `newChat`-Rollback entfernt S2 unter Zeile 10378.
8. Erst danach kann die Wiederherstellung B erneut entdecken.

Bei einem neuen Agenten ohne alte Routine kann zusätzlich unter Zeile 9028 das Journal abgeschlossen werden.

### Fix

Eine abschließende Liste exakt definierter, vertraglich bestätigter Ablehnungscodes verwenden.

Beispielsweise nur solche Codes zulassen, deren Bedeutung eindeutig eine Ablehnung **vor der Anlage** garantiert.

Folgende Fälle müssen ungeklärt bleiben:

- Antwortvalidierungsfehler;
- Parsingfehler;
- unbekannte Codes;
- Konflikte ohne eindeutigen Nachweis;
- widersprüchliche Statuscodes und Fehlerursachen.

Die Klassifikation von HTTP 409 und strukturierten Konfliktcodes muss einheitlich sein.

### Regressionstests

- `INVALID_RESPONSE`;
- `ERR_INVALID_JSON`;
- `RESPONSE_VALIDATION_FAILED`;
- `UNSUPPORTED_RESPONSE_TYPE`;
- `CONFLICT` ohne Statuscode;
- eindeutig bestätigte Eingabeablehnung als Positivkontrolle für den gewöhnlichen Rollback.

Jeweils bei bestehendem Agenten, neuem Agenten und `newChat` prüfen.

---

## 🔴 K135 – Regulärer Save und `newChat` können eine wieder sichtbare ursprüngliche Automation in die neue Baseline übernehmen

**Bezug:** K130
**Datei:** `src/index.ts:7019–7050, 7634–7638, 7679–7682, 7919–7927, 8788–8798, 8834–8857, 10242–10252, 10290–10314`

### Problem

Die neue ursprüngliche ID-Prüfung befindet sich ausschließlich in `recreateOldRoutineAutomation()`.

Die regulären Anlagen eines geänderten Agenten beziehungsweise eines neuen Chats verwenden weiterhin:

```ts
precomputedBaseline = await captureAutomationBaseline();
```

`captureAutomationBaseline()` übernimmt sämtliche vorhandenen IDs:

```ts
return listed.map((item) => automationIDOf(item))
  .filter((id) => !!id);
```

Eine bereits bekannte ursprüngliche ID wird dort nicht geprüft.

### Konkreter Fehlerablauf

1. Agent besitzt eine aktive Automation A für S1.
2. Die erste Pausenprüfung bestätigt A.
3. Die unmittelbar vor der Änderung ausgeführte Automationsprüfung erhält vorübergehend leere Listen.
4. `verifyRoutineAutomationForMutation()` liefert `"missing"`.
5. Ein Löschaufruf für A findet nicht statt.
6. Die unmittelbar folgende Baseline-Liste enthält A wieder.
7. A wird kommentarlos in die neue Baseline aufgenommen.
8. Die neue Automation B wird erzeugt.
9. Der Create-Abgleich schließt A unter Zeilen 7634–7638 als Baseline-Ressource aus.
10. B wird erfolgreich übernommen.
11. Der Save beziehungsweise `newChat` kann das Journal abschließen.

Die weiterhin aktive alte Automation A bleibt ohne reguläre Zuordnung bestehen. Bei einer geänderten Routine oder einem neuen Chat können beide Automationen selbstständig ausgeführt werden.

### Relevante Listenfolge

```text
Pausenprüfung:                  [A]
Globale Prüfung vor Löschung:   []
Ergänzende Verzeichnisprüfung:  []
Neue Baseline:                  [A]
Nach Create:                    [A, B]
```

Diese Folge lässt sich mit dem vorhandenen Harness modellieren.

### Fix

Die ursprüngliche ID-Prüfung aus der Wiederherstellung in eine gemeinsame Baseline-Funktion übernehmen.

Bei jeder neuen Routinenanlage berücksichtigen:

- ursprüngliche Automation;
- bereits bestätigte Löschungen;
- bekannte vorherige Automationsidentitäten;
- widersprüchliche frühere und aktuelle Listen.

Eine unverändert wieder sichtbare A muss vor dem Create einen erneuten sicheren Abgleich auslösen.

### Regressionstests

- `save` mit geänderter Routine und wieder sichtbarer A;
- `newChat` mit wieder sichtbarer A;
- ursprüngliche A nach einer vermeintlich erfolgreichen Löschung;
- A mit inzwischen geänderter Signatur;
- konsistent bestätigte Abwesenheit und genau eine erfolgreiche Neuanlage.

---

## 🔴 K136 – Der direkte `remove`-RPC kann eine zuvor bestätigte Automation trotz ausgebliebener Löschung verwaisen lassen

**Bezug:** K129, K125, K86
**Datei:** `src/index.ts:10602–10614, 10949–10988, 11186–11236, 11276–11287, 11398–11404`

### Problem

Der direkte Agentenlöschvorgang verwendet den neuen `DeletionObservationState` nicht.

Die erste Prüfung kann eine aktive Routine bestätigen. Anschließend werden bereits die Agenten-Sessions entfernt.

Erst danach beginnt unter Zeile 11186 die tatsächliche Behandlung der Automation.

Bei einem späteren `"missing"` wird ausgeführt:

```ts
} else if (verification === "missing") {
  step.state = "confirmed";
  await writeDeletionIntent(intent);
}
```

Die frühere bestätigte Sichtbarkeit der Automation wird dabei nicht berücksichtigt.

### Konkreter Fehlerablauf

1. Ein Agent besitzt eine aktive Automation A und deren Zielsession S.
2. `automationPauseState()` bestätigt unter Zeile 10605 die aktive Automation.
3. S wird unter Zeile 10975 erfolgreich entfernt.
4. Die kurz darauf ausgeführte Verifikation von A erhält global und im Verzeichnis eine leere Liste.
5. `verifyRoutineAutomationForMutation()` liefert `"missing"`.
6. Der Löschschritt wird auf `confirmed` gesetzt.
7. `deleteAutomation(A)` wird nicht aufgerufen.
8. Agent und gegebenenfalls Teams werden gespeichert.
9. Das Journal wird unter Zeilen 11398–11400 abgeschlossen und entfernt.

A kann beim Host weiterhin tatsächlich existieren. Ihre Zielsession und der zugehörige Agent sind bereits entfernt.

### Abgrenzung zum bestehenden K86-Test

`tests/review16.test.ts:524–551` prüft einen tatsächlich fehlgeschlagenen Automationslöschaufruf.

In diesem Fall bleibt der Reparaturfall erhalten.

Der hier beschriebene Ablauf erreicht den Löschaufruf überhaupt nicht. Die widersprüchliche Abwesenheitsbeobachtung gilt bereits als Bestätigung und ermöglicht den erfolgreichen Abschluss.

### Fix

- Bereits die erste bestätigte Automationsidentität in den Löschzustand aufnehmen.
- Sämtliche späteren Listen mit derselben Beobachtung abgleichen.
- Eine zuvor aktive und anschließend ohne eigene Löschung fehlende Automation als ungeklärt behandeln.
- Automationsidentität und Löschbarkeit vor der Entfernung ihrer Zielsession vollständig prüfen.
- Vor Journalabschluss die tatsächliche Abwesenheit erneut bestätigen.

### Regressionstest

Den direkten `remove`-RPC bei einer vorhandenen aktiven Automation aufrufen.

Die Pausenprüfung erhält A, die spätere globale und verzeichnisbezogene Prüfung erhalten leere Listen. Die tatsächliche Automation bleibt im Harness vorhanden.

Erwartung:

- kein erfolgreicher Abschluss der Agentenlöschung;
- kein Verlust des letzten Reparaturnachweises;
- möglichst keine Entfernung der Zielsession;
- spätere konsistente Sichtbarkeit ermöglicht einen kontrollierten erneuten Abgleich.

---

# 7. Warnungen

## 🟠 W168 – Wiederherstellungen mit geänderter übriger Konfiguration bleiben nach erfolgreicher Persistierung blockierbar

**Status:** Weiterhin offen
**Datei:** `src/index.ts:5918–5937, 6007–6017, 6438–6450, 8384–8396, 8435–8445, 8702–8742, 8960–8978, 9003–9016, 9185–9198`

Die bereits im Sechsundzwanzigstreview beschriebene Kombination besteht weiterhin.

Bei Änderungen außerhalb der Routine wird zu Beginn des Save gesetzt:

```ts
...(nonRoutineConfigChanged ? { incompleteConfig: true } : {})
```

Bei der erfolgreichen Wiederherstellung entfernt der Code unter Zeile 8389:

```ts
delete tx.finalState;
```

`incompleteConfig` bleibt erhalten.

### Fehlerablauf

1. Beschreibung und Routine eines Agenten werden gleichzeitig geändert.
2. Die neue Automationsanlage wird eindeutig abgelehnt.
3. Die alte Routine wird erfolgreich mit einer neuen ID wiederhergestellt.
4. Der alte Agent mit der wiederhergestellten Routine wird erfolgreich gespeichert.
5. Der Prozess endet vor dem abschließenden Journalschreiben.
6. Das gespeicherte Journal besitzt weiterhin `incompleteConfig: true`.
7. Ein prüfbarer vollständiger Wiederherstellungs-Endzustand fehlt.
8. Die Startup-Recovery beendet die Verarbeitung unter Zeile 6012.

Der korrekt wiederhergestellte Agent bleibt dadurch für weitere Änderungen gesperrt.

### Weitere unvollständige Stellen

Die Startup-Umschreibung unter Zeilen 6438–6450 schreibt weiterhin einen neuen Restore-Snapshot, ohne dort den früheren Endzustand zu entfernen.

Auch die deaktivierten Save-Reparaturzustände unter `9003–9011` und `9185–9193` setzen `newRecord` neu, ohne an dieser Stelle einen eventuell fortbestehenden `finalState` zu korrigieren.

**Fix:** Einen tatsächlich bestätigbaren Endzustand der Wiederherstellung speichern. Dabei den ursprünglichen Datensatz, Memory, Skills, Session und die neue Automations-ID gemeinsam berücksichtigen.

`incompleteConfig` darf erst nach erfolgreicher Bestätigung der wiederhergestellten übrigen Konfiguration aufgelöst werden.

**Regression:** Abbruch zwischen erfolgreicher Wiederherstellungspersistierung und Journalabschluss bei gleichzeitiger Änderung von Routine und Beschreibung beziehungsweise Memory.

---

## 🟠 W169 – Die vorgezogene Ausführungsliste wird vor Host-Mutationen nur teilweise ausgewertet

**Status:** Teilweise behoben
**Datei:** `src/index.ts:2693–2699, 2838–2849, 3177–3183, 3271–3285, 3317–3330, 3352–3385, 3432–3449`

Der zweite Listenabruf wurde tatsächlich vor die Session- und Team-Mutationen verschoben:

```ts
preloadedAutomationData = await automationListForDeletion();
recordDeletionAutomations(observation, preloadedAutomationData);

if (observation && observation.lost.size > 0) return false;
```

Das schützt den konkreten Fall `[B] → []`.

Zwei relevante Fehlerfälle bleiben bestehen.

### A. Technischer Listenfehler

`automationListForDeletion()` liefert bei einem Fehler `null`.

`recordDeletionAutomations()` beendet sich bei `null` unmittelbar:

```ts
if (!observation || !data) return;
```

Damit wird `lost` nicht gesetzt.

Die Verarbeitung kann anschließend bereits ausführen:

- `switchAgent()`;
- Wiederherstellung von Session-Rechten;
- Titeländerungen;
- Wiederherstellung von Team-Instruktionen.

Erst danach wird die gespeicherte `null`-Liste als ungeklärter Zustand behandelt.

### B. Gleiche ID mit veränderter Konfiguration

Die Beobachtungsfunktion speichert ausschließlich IDs.

Ist B in beiden Listen vorhanden, trägt aber inzwischen eine andere Zielsession, einen anderen Marker oder eine andere Signatur, entsteht kein `lost`-Eintrag.

Die weitergehende Prüfung erfolgt unter Zeilen 3384 beziehungsweise 3434 und damit nach den Host-Mutationen.

**Fix:** Vor der ersten Host-Mutation die Ausführungsliste vollständig prüfen:

- technische Erreichbarkeit;
- Struktur;
- ursprüngliche und wiederhergestellte IDs;
- Marker;
- Zielsession;
- Status;
- Signatur und Eigentum.

**Regression:** Gültigen K126-Aufbau um einen Lead-Handoff oder ein `sessionUpdates`-Element erweitern. Sowohl einen technischen zweiten Listenfehler als auch eine gleichbleibende ID mit abweichender Signatur injizieren. Sämtliche Host-Mutationen müssen ausbleiben.

---

## 🟠 W170 – Der automatische Wiederanlauf nach einem vorübergehenden Baseline-Fehler ist weiterhin gesperrt

**Status:** Weiterhin offen
**Datei:** `src/index.ts:6012–6017, 6486–6497, 8280–8288, 8422–8432`
**Tests:** `tests/review26.test.ts:313–330`, `tests/review27.test.ts:272–314`

Die angekündigte Behebung konnte ich im aktuellen Code nicht bestätigen.

Der technische Baseline-Fehler führt weiterhin zu:

```ts
unknown.automationOutcomeUnknown = true;
```

Die reguläre Wiederherstellung setzt daraufhin unter Zeile 8423:

```ts
tx.incompleteConfig = true;
```

Die Startup-Recovery setzt unter Zeile 6489 ebenfalls:

```ts
journal.incompleteConfig = true;
```

Beim nächsten Start folgt:

```ts
if (journal.incompleteConfig) {
  unresolvedJournals.push(journal);
  continue;
}
```

Die reguläre Wiederherstellung wird damit erneut übersprungen.

### Warum beide Tests trotzdem grün sind

Der bestehende K127-Test verlangt ausdrücklich:

```ts
expect(journalAfter.incompleteConfig).toBe(true);
```

Nach dem Neustart erlaubt er:

```ts
expect(h.createdAutomations.length)
  .toBeLessThanOrEqual(1);
```

Auch null erzeugte Automationen erfüllen diese Bedingung.

Der neue K131-Test prüft nach beiden Neustarts lediglich:

```ts
expect(after.routine?.enabled).toBe(true);
expect(after.routine?.prompt).toBe("Alt");
```

Die ursprüngliche Automation wurde im selben Test nachweislich gelöscht.

Eine gespeicherte aktivierte Konfiguration kann deshalb in beiden Neustarts bestehen, während tatsächlich keine ausführbare Automation mehr vorhanden ist.

### Fix

Wiederholbare technische Host-Fehler von einer unvollständig gespeicherten Agentenkonfiguration trennen.

Der technische Fehler muss den Vorgang für den aktuellen Durchlauf stoppen. Bei einem später wieder erreichbaren Host muss eine erneute vollständige Prüfung möglich sein.

### Erforderliche Assertions

Nach dem wieder erfolgreichen Host-Abgleich ausdrücklich prüfen:

- genau eine aktive Automation;
- gespeicherte Automations-ID entspricht der tatsächlichen Host-ID;
- korrekte Zielsession;
- korrekter Prompt und Trigger;
- kein verbleibendes Routine-Journal;
- kein offener Routine-Reparaturfall;
- zweiter Neustart erzeugt keine weitere Automation.

Bei weiterhin unklarer Herkunft muss das Journal selbstverständlich erhalten bleiben.

---

## 🟠 W172 – Die rekursive Fehlerursachenprüfung ist gegen zyklische Fehlerobjekte ungeschützt

**Bezug:** K132
**Datei:** `src/index.ts:7684–7701, 7805–7811, 8883–8890, 8931–8934`

Die neue Fehlerklassifikation endet mit:

```ts
return candidate.cause !== undefined
  ? isConfirmedAutomationCreateRejection(candidate.cause)
  : false;
```

Eine Begrenzung der Verschachtelung oder Erkennung bereits besuchter Objekte fehlt.

Ein zyklischer Fehler ist in JavaScript möglich:

```ts
const error = new Error("Unbekannter Hostfehler");
(error as any).cause = error;
```

Die Funktion ruft sich unbeschränkt selbst auf, bis ein `RangeError` entsteht.

Der dadurch erzeugte Fehler besitzt kein `automationOutcomeUnknown`. Er kann deshalb nach einem bereits erfolgten Create den gewöhnlichen Rollback erreichen.

Zusätzlich kann eine beliebig verschachtelte Ursache mit einem passenden Teilstring als bestätigte Ablehnung übernommen werden, obwohl der äußere Fehler einen anderen Vorgang beschreibt.

**Fix:**

- besuchte Objekte mit `Set` oder `WeakSet` erfassen;
- maximale Verschachtelung begrenzen;
- unlesbare oder zyklische Fehlerobjekte als unbekannten Ausgang behandeln;
- Klassifikationsfehler selbst dürfen keinen gewöhnlichen destruktiven Rollback freigeben.

**Regression:** Selbstreferenzielles Fehlerobjekt, gegenseitig referenzierende Ursachen und sehr tiefe Fehlerkette nach tatsächlich erzeugter Automation mit unmittelbar leerer Liste.

---

# 8. Hinweise zu Tests und Dokumentation

## 8.1 W171 – Bestehender K113-Test und dokumentierte Aufteilung

**Bewertung:** Teilweise bestätigt
**Dateien:** `tests/review23.test.ts:262–329`, `tests/review20.test.ts:611–648`, `STATUS.md:214`

Die Umstellung der K113-Fehlerinjektion auf eine bestätigte HTTP-400-Ablehnung ist vorhanden.

Der Test kontrolliert weiterhin:

- tatsächliche Wiederherstellungssession;
- fehlgeschlagene Entfernung dieser Session;
- vorhandenes Routine-Journal;
- vorhandenen Session-Erstellungsmarker;
- aktivierte Konfiguration über zwei Neustarts.

Die Aufteilung des früheren Fehlerpfads ist in `STATUS.md:214` beschrieben.

Folgende Nachweise fehlen weiterhin:

1. Eine Assertion, dass der Fehler beim Schreiben von `session-repairs.json` tatsächlich ausgelöst wurde.
2. Eine ausdrückliche Kontrolle der Eigentümer-ID nach beiden Neustarts.
3. Eine Kontrolle der konkreten Routine-Transaktions-ID nach beiden Neustarts.
4. Eine ausdrückliche Kontrolle, dass keine zusätzliche Automation erzeugt wurde.
5. Ein gezielter Nachweis, dass bei fehlgeschlagener Baseline überhaupt keine Wiederherstellungssession erzeugt wird.

Der W137-Test enthält unter `tests/review20.test.ts:644` weiterhin den Kommentar, eine zwischenzeitlich erzeugte Wiederherstellungssession sei kompensiert worden.

Die aktuelle Reihenfolge unter `src/index.ts:8278–8333` sollte die Entstehung dieser Session bereits verhindern.

Eine entsprechende neue Erläuterung im K113-Test selbst konnte ich nicht feststellen.

**Fix:** Die beiden Fälle durch gezielte Zähler und Assertions voneinander abgrenzen und die Kommentare an die tatsächliche Reihenfolge anpassen.

---

## 🟡 H89 – W166 und W163 erreichen weiterhin nicht die vorgesehene typisierte Get-Abwesenheit

**Dateien:** `tests/review26.test.ts:458–469`, `tests/review25.test.ts:625–634`, `src/index.ts:162–185, 1689–1707, 7985–7999, 8066–8074`

Die beiden beanstandeten Fehlermeldungen sind unverändert vorhanden:

```ts
new Error("W166 not found")
```

und:

```ts
new Error("K163 not found")
```

Beide erhalten jeweils HTTP 404.

Die produktive Erkennung verlangt bei rein meldungsbasierter Zuordnung:

```ts
/^session\s+not\s+found(\s*[:.(]|\s*$)/i
```

Die beiden verwendeten Meldungen erfüllen dieses Muster nicht.

Damit werden weiterhin allgemeine Get-Fehler ausgelöst. Die neuen `"missing"`-Bedingungen müssen für einen erfolgreichen Testlauf nicht ausgeführt werden.

### Fix

Den vom bestehenden Harness selbst verwendeten Fehlervertrag übernehmen:

```ts
const notFound = Object.assign(
  new Error("Session not found"),
  { status: 404 },
);
```

Alternativ einen tatsächlich ausgewerteten ressourcenspezifischen Fehlercode oder Tag verwenden.

Zusätzlich die entsprechende Teamvariante und die spätere konsistente Auflösung prüfen.

---

## 🟡 H90 – Die ausdrücklich verlangten zusätzlichen Regressionen fehlen weiterhin überwiegend

### Bewertung der vier neuen Tests

| Test | Datei und Zeilen | Bewertung |
|---|---|---|
| K129 | `review27.test.ts:155–214` | ✅ Erste/letzte Sichtbarkeit geprüft; keine Variante mit unterschiedlichem Ersatz-Snapshot |
| K130 | `review27.test.ts:216–270` | ✅ Lösch-Recovery ohne vorherigen Marker geprüft |
| K131 | `review27.test.ts:272–314` | 🟠 Zwei echte Baseline-Fehler; tatsächliche Wiederherstellung nach Neustart fehlt |
| K132 | `review27.test.ts:316–360` | 🟠 Vier sinnvolle Create-Fehler; ausschließlich bestehender Agent im Save-Pfad |

### Abgleich mit der Checkliste des Sechsundzwanzigstreviews

| Geforderter Nachweis | Stand |
|---|---|
| Bisherige 387 Tests zahlenmäßig erhalten | ✅ |
| K129 erste und letzte Sichtbarkeit | ✅ |
| K129 mit unterschiedlicher ursprünglicher und vorgesehener Ersatzsession | ❌ |
| K130 Lösch-Recovery `[] → [] → [A]` | ✅ |
| K130 zusätzliche Routine-Recovery `[] → [A]` | ❌ |
| K131 zwei Baseline-Fehler nach tatsächlicher Löschung | ✅ |
| K131 entsprechender `newChat`-Test | ❌ |
| K132 HTTP 502, generischer Fehler, unbekannter Fehlercode und ungültige ID | ✅ |
| K132 neuer Agent | ❌ |
| K132 `newChat` | ❌ |
| W168 Abbruch nach erfolgreicher Restore-Persistierung | ❌ |
| W169 Handoff-/Session-Update-Kontrollen | ❌ |
| W170 tatsächlich erfolgreiche automatische Wiederherstellung | ❌ |
| W171 vollständige Aufteilung mit gezielten Assertions | 🟠 |
| H89 typisierte Get-Abwesenheit bei Agent und Team | ❌ |
| K120 identische Routine bei ausschließlich abweichender Session | ❌ |
| K124 gezielter Eigentümer-Write der zweiten Wiederherstellungssession | ❌ |
| W162 leere Liste vor `plugin.setup()` | ❌ |
| W161 tatsächlich geschriebener Save-Zwischenstand | ❌ |
| K118 intern konsistente aufgezeichnete ID bei abweichender Host-ID | ❌ |
| W158 ursprünglicher offener Session-Reparaturpfad | ❌ |
| W155 gezielt fehlgeschlagener Startup-Write von `agents.json` | ❌ |
| K117 bei `newChat` und Startup-Recovery | ❌ |
| Vollständige Eigentums-, Reparatur- und Transaktions-IDs nach zwei Neustarts | ❌ |
| Direkte Delegationsbereinigung mit fehlerhafter Get-ID | ❌ |
| Tatsächliche Startup-Lösch-Recovery mit fehlerhafter Get-ID | ❌ |
| Destruktive Folge-RPCs bei den neuen Reparaturfällen | ❌ |
| Gezielte W165- und W167-Regressionen | ❌ |

Die Bewertung bezieht sich jeweils auf die ausdrücklich verlangten Kombinationen. Bestehende ältere Tests decken einzelne benachbarte Funktionen bereits ab.

---

## 🟡 H91 – Die Dokumentation überschätzt weiterhin den bestätigten Prüfungsumfang

**Dateien:** `README.md:131–135`, `PLAN.md:228–231`, `STATUS.md:30, 83–86, 211–216`

### Bestätigt

- Sechsundzwanzigstreview vorhanden und gestagt.
- Vorheriges Ergebnis mit 387 Tests dokumentiert.
- Siebenundzwanzigstreview als ausstehend geführt.
- `STATUS.md` nennt korrekt 391 Tests in 30 Dateien.
- Vier neue Review-27-Tests vorhanden.
- `PLAN.md` verwendet weiterhin `[~]`.
- Die manuelle Desktop-Prüfung bleibt offen ausgewiesen.
- W107 bleibt offen ausgewiesen.
- Keine vorzeitige Bootstrap-Freigabe dokumentiert.

### Weiter einzuschränkende Aussagen

| Dokumentierte Aussage | Verbleibende Einschränkung |
|---|---|
| Wieder sichtbare bestätigte Lösch-IDs gelten als Widerspruch | K133 |
| Prüfung ursprünglicher IDs vor jeder neuen Baseline | K135 |
| Nur bestätigte Ablehnungen führen zum normalen Rollback | K134, W172 |
| Vollständige Automationsprüfung vor Host-Mutationen | W169 |
| Konsistente Endzustände bei Restore | W168 |
| Vorübergehende technische Fehler sperren Recovery nicht dauerhaft | W170 |
| H89–H91 umgesetzt und getestet | H89, H90 |

Besonders `README.md:135` und `PLAN.md:230` enthalten eine Aussage zum erfolgreichen späteren Wiederanlauf, die dem aktuellen `incompleteConfig`-Abbruch widerspricht.

Die aktuelle Testzahl 391/30 konnte ich in `STATUS.md` bestätigen. In `README.md` und `PLAN.md` konnte ich diese konkrete neue Zahl nicht finden. `PLAN.md:228` enthält korrekt den historischen Stand 387/29.

**Fix:** Den Erhalt der aktivierten Konfiguration, die tatsächliche Existenz einer ausführbaren Automation und den erfolgreichen Journalabschluss als drei getrennte Nachweise dokumentieren.

---

## 🟡 H92 – Neue Listenabrufe und die geänderte Fehlerklassifikation verschieben ältere Testpfade

**Dateien:** `tests/review25.test.ts:434–499`, `tests/review24.test.ts:554–595`, `tests/review27.test.ts:68–102`

### A. K123 – Der zweite Listenfehler trifft inzwischen die Vorprüfung

Der ältere Regressionstest verwendet:

```ts
automationListResponses: [
  [cloneHost(live)],
  { error: new Error("K123 list failed") },
]
```

Durch K129 wird jetzt bereits vor der eigentlichen Vorprüfung eine zusätzliche vollständige Liste abgerufen, auch wenn keine Ersatzautomation dokumentiert ist.

Die zweite Antwort trifft deshalb den Abruf unter `src/index.ts:3127` innerhalb von `preflightAbsentDeletionSteps()`.

Der ursprünglich zu prüfende Fehler der Ausführungsliste unter Zeile 3355 wird damit nicht mehr nachgewiesen.

**Fix:** Drei erfolgreiche beziehungsweise vorbereitete Abrufpositionen gezielt unterscheiden und die tatsächlich erreichte Phase durch einen Zähler bestätigen.

### B. W158 – Der gewöhnliche Fehler erreicht jetzt den unbekannten Create-Ausgang

Unter `tests/review24.test.ts:573–575` wird weiterhin geworfen:

```ts
throw new Error("W158 Anlage kaputt");
```

Mit der neuen K132-Klassifikation führt dieser Fehler zum unbekannten Automationsausgang.

Der Test kann dadurch die frühere gewöhnliche Rollback-Behandlung und den beabsichtigten offenen Session-Reparaturpfad umgehen.

**Fix:** Für die Rollback-Variante eine bestätigte Ablehnung verwenden und den konkreten offenen Session-Reparaturfall zusätzlich erzwingen. Den unbekannten Create-Ausgang als eigenen Fall erhalten.

### C. Neustart-Helfer

`tests/review27.test.ts:68–102` reicht weiterhin nur ausgewählte Optionen an den neuen Harness weiter.

Gezielte Fehlerfolgen für Session-Listen, Get-Aufrufe und Automationslisten lassen sich dadurch beim Neustart nicht allgemein über diesen Helfer vorbereiten.

**Fix:** Die Neustartoptionen zentral und reproduzierbar weiterreichen. Die Host-Abfragen einschließlich ihrer Phase protokollieren, damit neue Vorprüfungen ältere Regressionstests nicht unbemerkt auf andere Zweige verschieben.

---

# 9. Sicherheit, CI und Host-Integration

## 9.1 Quality-Chain und GitHub-CI

Die folgenden Dateien besitzen gegenüber dem vorherigen Review weiterhin identische Blob-IDs:

| Datei | Blob |
|---|---|
| `.github/workflows/ci.yml` | `571f663b16c3` |
| `package.json` | `e422edfc52d5` |
| `package-lock.json` | `d43cb0ecf812` |
| `.gitleaks.toml` | `84b374bfdaed` |
| `scripts/githooks/pre-commit` | `5417a5f16928` |
| `scripts/check-staged-whitespace.mjs` | `0bd583a2feac` |
| `AGENTS.md` | `fac6e39a7ca0` |

Die lokale Quality-Chain ist unabhängig bestätigt.

Die bereits geprüfte CI-Konfiguration ist unverändert. Ein tatsächlicher GitHub-Lauf kann erst nach dem Bootstrap-Push bestätigt werden.

## 9.2 Berechtigungen und unveränderte Komponenten

Gegenüber dem Sechsundzwanzigstreview unverändert sind unter anderem:

- `src/permissions.ts`;
- `src/shell-policy.ts`;
- `src/rpc.ts`;
- `src/types.ts`;
- `gui/init.ts`;
- `plugin.toml`;
- `tests/harness.ts`;
- `tests/server.test.ts`.

Für diese Komponenten ist keine neue Änderung im aktuellen Nachreview-Stand erkennbar.

Die vorhandenen 17 Permission-Tests, 20 GUI-Tests und 72 Server-/RPC-/Tool-Tests bestehen.

## 9.3 W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: weiterhin offen.**

Eine unabhängige Bestätigung der tatsächlichen Secret-Matcher-Auswertung durch den laufenden OpenCode-Host liegt weiterhin nicht vor.

Insbesondere offen bleiben:

- Read-Zugriffe auf geschützte Dateien;
- Grep-Zugriffe mit verschachtelten Pfaden;
- relevante Env-Dateivarianten;
- tatsächliche Auswertung in beiden restriktiven Presets.

Die Dokumentation weist diese Prüfgrenze weiterhin aus.

## 9.4 Desktop-Test und Host-Vertrag

Das sichtbare Panel nach dem Reload ist laut Auftraggeber bestätigt.

Weiterhin ausstehend sind:

- Agenteneditor;
- bestehende und neue Chats;
- frühere Chats;
- Team-Board;
- Delegation und Abbruch;
- Routinen;
- Import und Export;
- Dateioperationen und Fehlerdialoge.

Der tatsächliche Automationsmarker-Roundtrip und der reale Fehlervertrag der Create- und Delete-Schnittstellen sind ebenfalls weiterhin nicht unabhängig bestätigt.

---

# 10. Checkliste für das Achtundzwanzigstreview

## Priorität 1 – Kritische Korrekturen

- [ ] **K133:** Jede nach vermeintlich bestätigter Löschung weiterhin sichtbare Automations-ID als Widerspruch behandeln.
- [ ] **K133:** Typisierte Delete-Abwesenheit bei weiterhin vorhandener Automation testen.
- [ ] **K133:** Erfolgreiche Löschung mit konsistent bestätigter Abwesenheit als Positivkontrolle erhalten.
- [ ] **K134:** Teilstring-Erkennung durch exakt definierte bestätigte Ablehnungscodes ersetzen.
- [ ] **K134:** Antwortvalidierungs-, Parsing-, Konflikt- und unbekannte Fehlercodes nach tatsächlicher Automationsanlage prüfen.
- [ ] **K135:** Ursprüngliche Automationsidentitäten auch bei regulärem Save und `newChat` vor der neuen Baseline prüfen.
- [ ] **K135:** `[A] → [] → [] → [A]` vor regulärer Neuanlage ohne Doppelanlage absichern.
- [ ] **K136:** Direkten `remove`-RPC in die konsistente Automationsbeobachtung einbeziehen.
- [ ] **K136:** Bei widersprüchlicher Abwesenheit keinen erfolgreichen Agentenlöschabschluss und keinen Verlust des letzten Reparaturjournals zulassen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W168 – Konsistente Wiederherstellungs-Endzustände einschließlich `incompleteConfig`, Memory und Skills nachweisen.
- [ ] W168 – Abbruch zwischen erfolgreicher Wiederherstellungspersistierung und Journalabschluss testen.
- [ ] W169 – Technische Listenfehler und inhaltliche Automationskonflikte vor sämtlichen Team-/Session-Mutationen erkennen.
- [ ] W170 – Wiederholbare technische Host-Fehler von unvollständiger Agentenkonfiguration unterscheiden.
- [ ] W170 – Tatsächliche aktive Automation, ID-Zuordnung und Journalabschluss nach erfolgreichem Neustart prüfen.
- [ ] W171 – K113- und W137-Fehlerpfade mit expliziten Aufrufzählern und Eigentumsnachweisen absichern.
- [ ] W172 – Zyklische und unbrauchbare Fehlerursachen sicher als ungeklärten Ausgang behandeln.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] Alle aktuellen 391 Tests erhalten.
- [ ] Bestehende Teständerungen gegenüber dem jeweiligen Vorreview nachvollziehbar dokumentieren.
- [ ] H89 – W166 und W163 mit tatsächlich erkanntem `SessionNotFoundError` prüfen.
- [ ] H89 – Entsprechende Teamvariante ergänzen.
- [ ] H90 – K129 mit unterschiedlichen ursprünglichen und vorgesehenen Ersatzsessions ergänzen.
- [ ] H90 – K130 zusätzlich bei der Startup-Routine-Recovery prüfen.
- [ ] H90 – K131 bei `newChat` prüfen.
- [ ] H90 – K132 bei neuem Agenten und `newChat` prüfen.
- [ ] H90 – K120 mit identischer Routinenkonfiguration und ausschließlich abweichender Session prüfen.
- [ ] H90 – K124 gezielt auf die zweite Wiederherstellungssession begrenzen.
- [ ] H90 – Leere Session-Liste vor `plugin.setup()` installieren.
- [ ] H90 – W161 mit tatsächlich geschriebenem Save-Zwischenstand ergänzen.
- [ ] H90 – K118 mit intern konsistenter aufgezeichneter, jedoch abweichender Host-ID prüfen.
- [ ] H90 – W158 mit dem ursprünglichen offenen Session-Reparaturpfad absichern.
- [ ] H90 – W155 mit gezielt fehlgeschlagenem Startup-Write von `agents.json` prüfen.
- [ ] H90 – K117 zusätzlich bei `newChat` und Startup-Recovery absichern.
- [ ] H90 – Konkrete Eigentums-, Reparatur- und Transaktions-IDs nach zwei Neustarts kontrollieren.
- [ ] H90 – Delegationsbereinigung und Startup-Lösch-Recovery mit fehlerhaften Get-IDs ergänzen.
- [ ] H90 – Destruktive Folge-RPCs und ausbleibende Host-Mutationen prüfen.
- [ ] H90 – Gezielte W165- und W167-Regressionen ergänzen.
- [ ] H91 – README, PLAN und STATUS entsprechend dem tatsächlichen Prüfungsumfang aktualisieren.
- [ ] H92 – Ältere Listenfehler und Rollback-Injektionen auf die tatsächlich erreichten Zweige überprüfen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check, Audit und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-24-siebenundzwanzigstreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Freigabeentscheidung

| Gate | Ergebnis |
|---|---|
| Vollständig gestagter Bootstrap-Stand | ✅ |
| Quality-Chain | ✅ |
| 391 Tests in 30 Dateien | ✅ |
| Zweiter vollständiger Testlauf | ✅ |
| Bisherige 387 Tests zahlenmäßig erhalten | ✅ |
| Bisherige Regressionen vollständig inhaltlich erhalten | 🟠 Eingeschränkt |
| Projekt-Whitespace-Prüfung | ✅ |
| Allgemeiner Git-Whitespace-Check | 🟡 Gemeldet |
| Audit | 🟡 Gemeldet |
| Beide lokalen Gitleaks-Scans | 🟡 Gemeldet |
| K129 erste/letzte Listenbeobachtung | ✅ |
| K130 ursprüngliche ID bei Wiederherstellung | ✅ |
| K131 Schutz vor Deaktivierung bei Baseline-Fehler | ✅ |
| K132 getestete unbekannte Create-Ausgänge | ✅ |
| Vollständiger Schutz gegen Doppelanlagen | ❌ |
| Vollständiger Schutz destruktiver Löschschritte | ❌ |
| Automatischer Wiederanlauf nach technischem Fehler | ❌ |
| Vollständige angeforderte Regressionstests | ❌ |
| Read/Grep-Host-Prüfung | ⚪ Offen |
| Vollständiger Desktop-Klicktest | ⚪ Offen |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

Die vier wesentlichen Freigabeblocker sind:

1. **K133:** Eine weiterhin sichtbare Automation kann nach einer vermeintlich eigenen Löschung ihre Zielsession und das Reparaturjournal verlieren.
2. **K134:** Fehlercodes wie `INVALID_RESPONSE` können nach einer tatsächlichen Automationsanlage einen destruktiven Rollback auslösen.
3. **K135:** Eine wieder sichtbare ursprüngliche Automation kann bei Save und `newChat` zu einer Doppelanlage führen.
4. **K136:** Der direkte Agentenlöschvorgang kann trotz ausgebliebener Automationslöschung erfolgreich abgeschlossen werden.

**Gesamturteil: Nachreview erforderlich.**

Für die nächste Korrekturrunde empfehle ich insbesondere, die bisher getrennten Prüfungen von regulärer Anlage, Wiederherstellung, direkter Löschung und Lösch-Recovery auf gemeinsame Funktionen für Automationsidentität, bestätigte Abwesenheit und Mutationsfreigabe zurückzuführen.

W170 sollte ebenfalls ausdrücklich priorisiert werden: Eine in `agents.json` aktivierte Routine ohne tatsächlich vorhandene Host-Automation führt keine geplanten Aufgaben aus. Die derzeit grünen Neustarttests erkennen diesen Zustand nicht.

Die Bootstrap-Ausnahme für `main` sollte bis zur Behebung und unabhängigen Nachprüfung der kritischen und wichtigen Findings ungenutzt bleiben.

Ich habe keine Repository-Dateien verändert, keinen Commit erstellt, nichts gepusht und Gitleaks nicht ausgeführt.
