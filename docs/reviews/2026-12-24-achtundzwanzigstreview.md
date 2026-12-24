# Achtundzwanzigstreview – OpenCode Bots

**Datum:** 24.12.2026
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main`, 0 Commits
**Vergleichsbasis:** `docs/reviews/2026-12-24-siebenundzwanzigstreview.md`
**Geprüfter Stand:** 110 gestagte Dateien, 76.307 hinzugefügte Zeilen

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die vier angekündigten Korrekturen K133–K136 sind im Code vorhanden. Die konkreten neuen Regressionstests bestehen. Auch die bisherigen 391 Tests sind zahlenmäßig erhalten.

Bei der Prüfung der angrenzenden Ausführungspfade bleiben jedoch Risiken für den Verlust von Sessions, doppelte beziehungsweise verwaiste Automationen und inkonsistente Memory-Zustände bestehen.

| Schweregrad | Anzahl | Findings |
|---|---:|---|
| 🔴 Kritisch | 4 | K137–K140 |
| 🟠 Warnung | 5 | W168–W172 weiterhin vollständig oder teilweise offen |
| 🟡 Hinweis | 5 | H89–H92 weiterhin offen, H93 neu |
| Offene Host-Prüfung | 1 | W107 |

Die vorhandenen Tests habe ich unabhängig ausgeführt. Die zusätzlich beschriebenen Fehlerabläufe sind **statisch anhand des aktuellen Codes nachvollzogen**, ohne neue Testdateien anzulegen.

---

## 2. Prüfgrundlage und Verifikation

### 2.1 Git-Stand

| Prüfung | Ergebnis |
|---|---|
| Git-Repository | ✅ Bestätigt |
| Branch | ✅ `main` |
| Commit-Historie | ✅ Noch keine Commits |
| Gestagte Dateien | ✅ 110 |
| Hinzugefügte Zeilen | ✅ 76.307 |
| Ungestagte Änderungen | ✅ Keine |
| Unversionierte Dateien | ✅ Keine angezeigt |
| Siebenundzwanzigstreview gestagt | ✅ |
| `tests/review28.test.ts` gestagt | ✅ |

Der Git-Stand wurde nach den Testläufen erneut kontrolliert.

### 2.2 Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen folgende verkürzte Git-Blob-IDs zur Identifikation:

| Datei | Index-Blob |
|---|---|
| `src/index.ts` | `f6a8d0b5f9dc` |
| `tests/review28.test.ts` | `ce1af5b03178` |
| `tests/review27.test.ts` | `e89598482ec5` |
| `tests/review26.test.ts` | `9f52b4a72c6f` |
| `tests/review25.test.ts` | `307dae7297b9` |
| `tests/harness.ts` | `ab51a6750712` |
| `README.md` | `578a7881c7c4` |
| `PLAN.md` | `fbe1c6e97614` |
| `STATUS.md` | `ba42a79de572` |
| Siebenundzwanzigstreview | `ba3ed1f4aaa9` |
| `AGENTS.md` | `fac6e39a7ca0` |

Gegenüber dem vorherigen Review konzentrieren sich die erkennbaren Änderungen auf:

- `src/index.ts`
- `README.md`
- `PLAN.md`
- `STATUS.md`
- `tests/review28.test.ts`
- `docs/reviews/2026-12-24-siebenundzwanzigstreview.md`

Die überprüften bisherigen Test-Blobs stimmen mit dem Vorreview überein.

### 2.3 Unabhängig ausgeführte Quality-Chain

Ausgeführt:

```bash
npm run check
```

Ergebnis:

```text
Test Files  31 passed (31)
     Tests  395 passed (395)
  Duration  5.52s
```

Zusätzlich:

```bash
npx vitest run --reporter=default
```

Ergebnis:

```text
Test Files  31 passed (31)
     Tests  395 passed (395)
  Duration  5.51s
```

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Erfolgreich, keine Warnungen ausgegeben |
| TypeScript Server und Tests | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Erster Vitest-Lauf | ✅ 395/395 |
| Zweiter Vitest-Lauf | ✅ 395/395 |
| Testdateien | ✅ 31/31 |
| Neue Review-28-Tests | ✅ 4/4 |
| Deaktivierte/exklusive Testdeklarationen | ✅ Keine gefunden |

### 2.4 Whitespace-Prüfung

Unabhängig ausgeführt:

```bash
npm run check:whitespace
```

Ergebnis:

```text
Staged whitespace check passed for 110 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

**Bestätigt:** Alle 110 gestagten Textdateien bestehen den projektspezifischen Whitespace-Check.

### 2.5 Eingeschränkte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `git diff --staged --check` | Vom Auftraggeber als sauber gemeldet; eigener Aufruf abgewiesen |
| `npm audit --omit=dev --audit-level=high` | Exit 0 gemeldet; eigener Aufruf abgewiesen |
| Lokale Gitleaks-Scans | Laut Auftraggeber ohne Funde |
| Gitleaks-Rohprotokoll | Zugriff auf `/tmp/open-code-bots-review-29.raw.txt` verweigert |
| Historischer Git-Blob-Diff | Durch Berechtigungsprofil abgewiesen |
| GitHub-CI | Vor Bootstrap-Push ausstehend |
| Panel nach Reload | Laut Auftraggeber sichtbar |
| Vollständiger Desktop-Klicktest | Offen |
| Read/Grep-Host-Semantik | Offen |

Gitleaks habe ich entsprechend der bisherigen ausdrücklichen Vorgabe nicht selbst ausgeführt.

Die gemeldeten Audit-, Git-Whitespace- und Gitleaks-Ergebnisse konnte ich nicht unabhängig bestätigen.

---

## 3. Erhalt der bisherigen 391 Tests

### 3.1 Testzahlen

| Stand | Tests | Dateien |
|---|---:|---:|
| Sechsundzwanzigstreview | 387 | 29 |
| Siebenundzwanzigstreview | 391 | 30 |
| Achtundzwanzigstreview | **395** | **31** |
| Veränderung | **+4** | **+1** |

Der zweite Vitest-Lauf bestätigt folgende Verteilung:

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
| Review 23–25 | 24 |
| Review 26 | 6 |
| Review 27 | 4 |
| Review 28 | 4 |
| GUI | 20 |
| Permissions | 17 |
| Sonstige Tests | 23 |
| **Gesamt** | **395** |

### 3.2 Erhalt der bisherigen Regressionen

Die zuvor dokumentierten Blob-IDs unter anderem folgender Dateien stimmen weiterhin überein:

- `tests/review11.test.ts`
- `tests/review13.test.ts`
- `tests/review17.test.ts`
- `tests/review20.test.ts`
- `tests/review22.test.ts`
- `tests/review23.test.ts`
- `tests/review24.test.ts`
- `tests/review25.test.ts`
- `tests/review26.test.ts`
- `tests/review27.test.ts`
- `tests/harness.ts`
- `tests/server.test.ts`

Ich habe keine neuen deaktivierten Tests oder exklusiven Testdeklarationen gefunden.

**Bewertung:** Der Erhalt der bisherigen 391 Tests ist zahlenmäßig bestätigt. Die im Siebenundzwanzigstreview bereits beanstandeten inhaltlichen Testlücken bestehen überwiegend fort.

---

## 4. Ergebnis der Nachprüfung

| Finding | Bewertung | Ergebnis |
|---|---|---|
| K133 | 🟢 Konkreter Recovery-Fehler behoben | Wieder sichtbare eigene Lösch-IDs lösen einen Widerspruch aus. Der direkte Löschpfad besitzt weiterhin keine entsprechende Abschlussprüfung. |
| K134 | 🟢 Konkrete Fehlercodes behoben | Alle fünf beanstandeten Fehlercodes bleiben unbestätigt. Widersprüchliche und unbrauchbare Fehlerobjekte bleiben problematisch. |
| K135 | 🟢 Baseline-Prüfung implementiert | Save und `newChat` berücksichtigen die ursprüngliche ID vor der Neuanlage. Eine spätere Wiedererscheinung wird weiterhin übergangen. |
| K136 | 🟠 Teilweise bestätigt | Die neue Vorprüfung verhindert den getesteten Sessionverlust. Tatsächliche Automationslöschung und Abschlussprüfung erfolgen weiterhin zu spät beziehungsweise unvollständig. |
| W168 | 🔴 Offen | Wiederherstellungs-Endzustand und `incompleteConfig` bleiben inkonsistent. |
| W169 | 🔴 Offen | Technischer Listenfehler und inhaltliche Konflikte erlauben weiterhin vorherige Host-Mutationen. |
| W170 | 🔴 Offen | Technische Fehler können den automatischen Wiederanlauf dauerhaft sperren. |
| W171 | 🟠 Teilweise bestätigt | Vorhandene Fehlerpfade bestehen; die geforderten zusätzlichen Nachweise fehlen. |
| W172 | 🟠 Teilweise bestätigt | Direkte Zyklen werden erkannt. Tiefe Fehlerketten und unlesbare Eigenschaften bleiben ungeschützt. |
| H89 | 🔴 Offen | Get-Abwesenheit wird weiterhin mit ungeeigneten Fehlermeldungen simuliert. |
| H90 | 🔴 Offen | Die geforderten zusätzlichen Regressionen fehlen überwiegend. |
| H91 | 🟠 Teilweise bestätigt | Reviewstatus aktualisiert, gleichzeitig weiterhin widersprüchliche Fortschritts- und Abdeckungsaussagen. |
| H92 | 🔴 Offen | Ältere Fehlerinjektionen wurden nicht an alle tatsächlich erreichten Zweige angepasst. |
| W107 | ⚪ Offen | Tatsächliche Host-Semantik weiterhin ungeprüft. |

---

## 5. Bestätigte Verbesserungen

### 5.1 K133 – Erneut sichtbare eigene Löschung

**Datei:** `src/index.ts:2838–2855, 3408–3412, 3423–3434, 4251–4261`

Die gemeinsame Beobachtungsfunktion enthält jetzt:

```ts
if (live.has(id)) {
  if (observation.deleted.has(id)) observation.lost.add(id);
}
```

Zusätzlich wird ein bestätigter Löschschritt mit weiterhin vorhandener ID unabhängig vom Inhalt von `observation.deleted` abgewiesen.

Der Test unter `tests/review28.test.ts:114–167` verwendet:

- eine vorhandene aktive Automation;
- einen geplanten Löschschritt;
- eine typisierte 404-Antwort beim Löschaufruf;
- vier Listen mit derselben weiterhin vorhandenen Automation;
- eine vorhandene Zielsession;
- ein bestehendes Journal und eine Sicherung.

Er bestätigt den Erhalt der Session, Automation, Journaldatei und Sicherung.

**Ergebnis:** Der konkrete K133-Recovery-Fehler ist behoben.

### 5.2 K134 – Exakte Fehlercode-Allowlist

**Datei:** `src/index.ts:7699–7725`

Die bisherige Teilstring-Erkennung wurde durch eine exakte Allowlist ersetzt:

```ts
const confirmedCodes = new Set([
  "INVALID_ARGUMENT",
  "BAD_REQUEST",
  "VALIDATION_ERROR",
  "FORBIDDEN",
  "UNAUTHORIZED",
  "NOT_SUPPORTED",
  "UNSUPPORTED_OPERATION",
  "UNPROCESSABLE_ENTITY",
]);
```

Die bisher beanstandeten Codes werden dadurch korrekt ausgeschlossen.

| Fehlercode | Aktuelles Ergebnis |
|---|---|
| `INVALID_RESPONSE` | ✅ Unbestätigt |
| `ERR_INVALID_JSON` | ✅ Unbestätigt |
| `RESPONSE_VALIDATION_FAILED` | ✅ Unbestätigt |
| `UNSUPPORTED_RESPONSE_TYPE` | ✅ Unbestätigt |
| `CONFLICT` | ✅ Unbestätigt |

Der neue Test unter `tests/review28.test.ts:169–201` erzeugt die Automation tatsächlich und simuliert anschließend eine unbrauchbare Antwort mit vorübergehend leerer Liste.

Die neue Zielsession und das Journal bleiben erhalten.

**Ergebnis:** Die fünf konkret beanstandeten Fehlercodes sind korrigiert.

### 5.3 K135 – Ursprüngliche ID bei regulärer Neuanlage

**Datei:** `src/index.ts:7685–7697, 8858–8868, 10316–10326`

Die neue Funktion `captureReplacementBaseline()` prüft die ursprüngliche ID vor dem Create.

Bei erneutem Auftreten wird ein strukturierter Fehler erzeugt:

```ts
unknown.automationOutcomeUnknown = true;
throw unknown;
```

Die Funktion wird sowohl beim regulären Save als auch bei `newChat` aufgerufen.

**Ergebnis:** Die angekündigte Prüfung vor der Baseline-Übernahme ist implementiert.

Der neue Test unter `tests/review28.test.ts:203–224` bestätigt einen Abbruch ohne weitere Anlage. Seine konkrete Listenfolge unterscheidet sich allerdings von der ausdrücklich geforderten ursprünglichen Fehlerfolge; siehe H93.

### 5.4 K136 – Zusätzliche Vorprüfung bei direkter Agentenlöschung

**Datei:** `src/index.ts:10632–10656, 11268–11282`

Eine zunächst aktive Automation wird vor den weiteren Löschschritten erneut geprüft.

Bei widersprüchlicher Abwesenheit erfolgt ein früher Abbruch:

```ts
if (preflightAutomation !== "valid") {
  throw new Error(
    "Die aktive Automation konnte vor der Agentenlöschung nicht konsistent bestätigt werden; der Agent wurde nicht verändert.",
  );
}
```

Eine später fehlende, zuvor bestätigte Automation führt darüber hinaus zu einem fehlgeschlagenen Löschschritt:

```ts
if (automationPreconfirmed) {
  step.state = "failed";
  // ...
}
```

Der neue Test unter `tests/review28.test.ts:226–245` bestätigt den frühen Abbruch ohne Sessionverlust.

**Ergebnis:** Der unmittelbar nach der Pausenprüfung auftretende Widerspruch ist abgesichert.

---

# 6. Kritische Findings

## 🔴 K137 – Der direkte `remove`-RPC übernimmt eine widersprüchliche Delete-404 weiterhin als erfolgreiche Löschung

**Bezug:** K133, K136
**Datei:** `src/index.ts:7565–7576, 10632–10656, 10991–11018, 11252–11297, 11326–11336, 11448–11455`

### Problem

Die neue Widerspruchserkennung von K133 schützt die Lösch-Recovery.

Der direkte Agentenlöschvorgang verwendet weiterhin:

```ts
await deleteAutomation(automationID);
automationDeleted = true;
step.state = "confirmed";
```

Die aufgerufene Hilfsfunktion behandelt eine typisierte Abwesenheitsantwort als regulären Abschluss:

```ts
} catch (error) {
  if (!isAutomationNotFoundError(error)) {
    throw new Error(...);
  }
}
```

Eine anschließende Kontrolle der tatsächlichen Host-Abwesenheit erfolgt im direkten `remove`-Pfad nicht.

### Konkreter Fehlerablauf

| Operation | Ergebnis |
|---|---|
| Pausenprüfung | `[A]` |
| Neue K136-Vorprüfung | `[A]` |
| Entfernung der Zielsession S | Erfolgreich |
| Automationsprüfung vor Löschung | `[A]` |
| `automation.delete(A)` | `Automation not found`, HTTP 404 |
| Tatsächlicher Hostbestand | A weiterhin vorhanden |

1. Alle Vorprüfungen bestätigen A.
2. S wird unter Zeile 11017 entfernt.
3. Der Host meldet beim Löschaufruf eine widersprüchliche Abwesenheit.
4. `deleteAutomation()` gibt regulär zurück.
5. Der Löschschritt wird auf `confirmed` gesetzt.
6. Der Agent wird aus dem gespeicherten Bestand entfernt.
7. Unter Zeilen 11448–11450 wird das Journal abgeschlossen und gelöscht.

`clearDeletionIntent()` entfernt unter `src/index.ts:1938–1946` außerdem die Sicherung.

Damit kann eine weiterhin aktive Automation ohne Agenten, Zielsession und Reparaturjournal zurückbleiben.

Der Harness unterstützt diesen Ablauf bereits: `tests/harness.ts:464–476` wirft vorbereitete Löschfehler vor der tatsächlichen Entfernung aus der Automations-Map.

### Weitere verbleibende Variante

Bei der Folge:

```text
[A] → [A] → [] → []
```

bestehen Pausenprüfung und neue Vorprüfung. Die spätere Automationsprüfung schlägt erst nach Entfernung der Session fehl.

Der Code erhält dann aufgrund von `automationPreconfirmed` das Reparaturjournal. Die Session ist zu diesem Zeitpunkt bereits verloren.

### Fix

- Die tatsächliche Automationslöschung vor die irreversible Entfernung ihrer Zielsession verschieben.
- Nach dem Löschaufruf die vollständige Automationsliste erneut prüfen.
- Typisierte Abwesenheit und erfolgreiche Löschantwort gleichermaßen gegen die anschließende Live-Sichtbarkeit prüfen.
- Bei Widerspruch oder technischem Fehler die Session und das Reparaturjournal erhalten.
- Die Wiederherstellung der Automation bei späteren Löschfehlern entsprechend transaktional absichern.

### Regressionstests

Den bestehenden K136-Aufbau erweitern:

```ts
h.failNextAutomationDelete(
  Object.assign(new Error("Automation not found"), {
    status: 404,
  }),
);
```

Zusätzlich prüfen:

- Delete meldet Erfolg, A bleibt gelistet;
- A verschwindet erst nach erfolgreicher Vorprüfung;
- Abschlussliste ist technisch nicht erreichbar;
- konsistent bestätigte Löschung als Positivkontrolle.

---

## 🔴 K138 – Eine nach der Baseline wieder sichtbare ursprüngliche Automation ermöglicht weiterhin Doppelanlagen

**Bezug:** K135
**Datei:** `src/index.ts:7635–7665, 7685–7697, 7795–7828, 8812–8822, 8853–8886, 10268–10278, 10316–10345`

### Problem

`captureReplacementBaseline()` überprüft die ursprüngliche Automations-ID ausschließlich unmittelbar vor der Neuanlage.

Die anschließende Prüfung in `createRoutineAutomation()` erhält diese ursprüngliche ID nicht.

Die dortige Klassifikation berücksichtigt:

- neue eigene Marker;
- passende Signaturen;
- widersprüchliche Create-Antwort-IDs;
- Automationen innerhalb der Baseline.

Eine nachträglich erneut sichtbare ursprüngliche Automation mit anderem Prompt, anderem Trigger oder anderer Zielsession löst dadurch keinen Konflikt aus.

### Konkreter Fehlerablauf

| Host-Abfrage | Ergebnis |
|---|---|
| Pausenprüfung | `[A]` |
| Globale Prüfung unmittelbar vor Löschung | `[]` |
| Ergänzende Verzeichnisprüfung | `[]` |
| Neue Baseline | `[]` |
| Create | B wird angelegt |
| Liste nach Create | `[A, B]` |

1. A wurde zu Beginn als aktiv bestätigt.
2. Die unmittelbare Löschprüfung meldet `"missing"`.
3. Ein Löschaufruf für A findet nicht statt.
4. Die neue Baseline enthält A ebenfalls noch nicht.
5. B wird angelegt.
6. Die unmittelbar anschließende Liste enthält A und B.
7. Der Marker von B ist korrekt.
8. A entspricht aufgrund des früheren Prompts beziehungsweise der früheren Zielsession nicht der neuen Signatur.
9. `classifyMarkerAutomations()` meldet keinen Konflikt.
10. Unter Zeile 7828 wird B übernommen.

Der Save beziehungsweise `newChat` kann das Journal anschließend erfolgreich abschließen.

A und B bleiben tatsächlich gleichzeitig aktiv.

### Zusätzlich: Deaktivierung und Entfernung einer Routine

Unter `src/index.ts:8858–8869` wird die neue Baseline ausschließlich bei einer weiterhin aktivierten Routine erfasst.

Wird die Routine deaktiviert oder entfernt, kann bereits folgende Folge genügen:

```text
[A] → [] → []
```

Die zunächst aktive A wird als fehlend behandelt. Der Code überspringt die Löschung, entfernt die gespeicherte Zuordnung und erreicht unter Zeilen 9064–9068 den deaktivierten Endzustand.

Eine tatsächlich weiterhin vorhandene A kann ihre geplanten Aufgaben fortsetzen, obwohl die Oberfläche die Routine als deaktiviert anzeigt.

### Fix

Die ursprüngliche Automationsidentität über die gesamte Transaktion verfolgen.

Insbesondere:

1. Eine zu Beginn bestätigte aktive Automation darf ohne eigenen Löschaufruf nicht durch eine spätere leere Liste als sicher entfernt gelten.
2. Die ursprünglichen IDs an `createRoutineAutomation()` und die abschließende Listenklassifikation übergeben.
3. Bei erneuter Sichtbarkeit der ursprünglichen A die neue Anlage als ungeklärten Konflikt journalisieren.
4. Auch bei Deaktivierung beziehungsweise Entfernung die tatsächliche Abwesenheit bestätigen.
5. Erst nach konsistenter Prüfung das Journal schließen.

### Regressionstests

- Save mit geänderter Routine: `[A] → [] → [] → [] → [A,B]`.
- `newChat` mit derselben Folge und unterschiedlicher Zielsession.
- Deaktivierung einer weiterhin aktiven Automation.
- Vollständige Entfernung einer weiterhin aktiven Routine.
- Tatsächlich gelöschte A und genau eine aktive B als Positivkontrolle.

---

## 🔴 K139 – Widersprüchliche oder unbrauchbare Fehlerobjekte können weiterhin den destruktiven Create-Rollback freigeben

**Bezug:** K134, W172
**Datei:** `src/index.ts:7699–7725, 7829–7835, 8914–8936, 8957–8959, 9051–9058, 10354–10377, 10406–10407`

### Problem

Die neue exakte Fehlercode-Allowlist ist eine Verbesserung. Die Klassifikation beendet sich jedoch bei dem ersten verwertbaren Status oder Fehlercode.

```ts
const status = Number(candidate.status ?? candidate.statusCode);

const code =
  typeof candidate.code === "string"
    ? candidate.code.toUpperCase()
    : "";

if (Number.isFinite(status)) {
  if (status < 400 || status >= 500 ||
      [408, 409, 425, 429].includes(status)) return false;

  if (code) return confirmedCodes.has(code);
  return true;
}
```

Dadurch werden widersprüchliche Angaben nicht vollständig ausgewertet.

### Beispiele

| Fehlerobjekt | Aktuelle Bewertung | Problem |
|---|---|---|
| `{ status: 400, statusCode: 502 }` | Bestätigte Ablehnung | Widersprüchliche Statuscodes |
| `{ status: 400, code: 500 }` | Bestätigte Ablehnung | Vorhandener unbrauchbarer Code wird wie ein fehlender Code behandelt |
| `{ status: 400, cause: { code: "INVALID_RESPONSE" } }` | Bestätigte Ablehnung | Antwortfehler wird ignoriert |
| `{ code: "BAD_REQUEST", cause: { status: 502 } }` | Bestätigte Ablehnung | Technische Ursache wird ignoriert |

Für diese Kombinationen liefert die aktuelle Funktion bereits ein Ergebnis, bevor widersprüchliche weitere Angaben berücksichtigt werden.

### Konkreter Fehlerablauf

Der neue K134-Test lässt sich um folgende Fehlerform erweitern:

```ts
h.ctx.experimental.automation.create = async (payload: any) => {
  await originalCreate(payload);

  throw Object.assign(
    new Error("Unusable create response"),
    {
      status: 400,
      cause: { code: "INVALID_RESPONSE" },
    },
  );
};
```

Die erste Automationsliste nach dem Create liefert vorübergehend `[]`.

Die tatsächliche Automation B wurde angelegt. Die Klassifikation liefert dennoch `true`. Der Fehler erhält kein `automationOutcomeUnknown`.

Dadurch können anschließend:

- beim Save die neue Zielsession unter Zeile 8959 entfernt werden;
- beim neuen Agenten unter Zeilen 9054–9058 Journal und Session entfernt werden;
- bei `newChat` unter Zeile 10406 die Zielsession entfernt werden.

### Fix

- Vorhandene Statusfelder auf Typ, gültigen ganzzahligen HTTP-Status und gegenseitige Konsistenz prüfen.
- Einen vorhandenen unbrauchbaren `code` als ungeklärten Ausgang behandeln.
- Fehlerursachen vollständig innerhalb einer begrenzten, sicheren Traversierung auswerten.
- Bei widersprüchlichen Angaben grundsätzlich `automationOutcomeUnknown` verwenden.
- Die exakte Allowlist auf solche Ablehnungen beschränken, deren Bedeutung durch den Host-Vertrag ausreichend bestätigt ist.

### Regressionstests

Alle vier genannten Fehlerobjekte nach tatsächlicher Host-Anlage prüfen.

Jeweils bei:

- bestehendem Agenten;
- neuem Agenten;
- `newChat`;
- anschließend konsistenter Host-Sichtbarkeit.

---

## 🔴 K140 – Das Routine-Journal kann vor der Rücknahme einer bereits geschriebenen Memory-Änderung verschwinden

**Bezug:** W168
**Datei:** `src/index.ts:4523–4524, 4601–4613, 5243–5255, 8642–8703, 9180–9185, 9221–9239, 9261–9287, 9314–9355`

### Problem

Beim kombinierten Save einer Routine und einer Memory-Änderung wird die neue Memory-Datei vor der abschließenden Speicherung des Agenten geschrieben:

```ts
await writeMemoryRaw(record.id, intended);
```

Scheitert anschließend die Persistierung, wird zuerst die Routine zurückgesetzt:

```ts
rollbackNotes.push(
  ...(await rollbackRoutineAfterFailure(...))
);
```

Innerhalb dieser Wiederherstellung erfolgt bei erfolgreicher Rücknahme bereits:

```ts
await persist();
await clearTx();
```

Erst nach der Rückkehr aus `rollbackRoutineAfterFailure()` folgt unter Zeile 9350:

```ts
const memoryNote = await rollbackMemoryWrite();
```

Damit kann das letzte Routine-Journal verschwinden, obwohl die Memory-Rücknahme noch aussteht.

### Konkreter Fehlerablauf

1. Agent besitzt Routine A und Memory `Alt`.
2. Der Nutzer speichert eine neue Routine B und Memory `Neu`.
3. B wird erzeugt.
4. Die Memory-Datei wird erfolgreich auf `Neu` geändert.
5. Der abschließende Write von `agents.json` schlägt fehl.
6. B wird entfernt und die alte Routine mit einer Ersatz-ID erfolgreich wiederhergestellt.
7. Die alte Agentenkonfiguration wird erneut gespeichert.
8. Das Routine-Journal wird unter Zeile 9182 abgeschlossen.
9. Der Prozess endet vor Zeile 9350.

Nach dem Neustart besteht folgender Zustand:

| Ressource | Zustand |
|---|---|
| Agentenkonfiguration | Alter Stand |
| Routine | Wiederhergestellter alter Stand |
| Memory | Neuer, fehlgeschlagener Save-Stand |
| Routine-Journal | Entfernt |
| Memory-Operationskette | Durch Prozessende verloren |

Die Memory-Operationskette liegt unter Zeilen 4523–4524 ausschließlich in Laufzeit-Maps.

`agents.json` enthält ausdrücklich keinen Memory-Inhalt. Die vorhandene Konfigurationsdatei kann deshalb den alten Inhalt nach einem Prozessabbruch nicht rekonstruieren.

Auch ohne Prozessabbruch bleibt das Problem bei einem fehlgeschlagenen `rollbackMemoryWrite()` bestehen. Der Fehler wird zwar gemeldet, der bereits abgeschlossene Routine-Vorgang besitzt jedoch keinen dauerhaften Wiederherstellungsnachweis mehr.

### Bestehende Testabdeckung

`tests/review7.test.ts:856–887` prüft die sichtbare Meldung eines fehlgeschlagenen Memory-Rollbacks.

Der kombinierte Abbruch nach erfolgreicher Routinenwiederherstellung und vor der Memory-Rücknahme wird dadurch nicht abgedeckt.

### Fix

- Den endgültigen Journalabschluss aus der inneren Routinenrücknahme herauslösen.
- Wiederherstellung von Routine, Agentenkonfiguration, Memory und Skills gemeinsam abschließen.
- Vor der ersten Memory-Änderung einen dauerhaften, lokal geschützten Wiederherstellungsnachweis anlegen.
- Bei unterbrochener oder fehlgeschlagener Memory-Rücknahme das Journal beziehungsweise einen eigenen dauerhaften Reparaturfall erhalten.
- Bereits bestätigte parallele Memory-Operationen und externe Änderungen weiterhin schützen.

### Regressionstest

Einen echten kombinierten Save durchführen, den ersten abschließenden Write von `agents.json` fehlschlagen lassen und den tatsächlichen Dateizustand unmittelbar nach der erfolgreichen Routinenrücknahme erfassen.

Diesen Zwischenstand über zwei Neustarts laden.

Erwartung:

- konsistent wiederhergestellte Konfiguration und Memory;

oder, falls eine sichere Rücknahme nicht möglich ist:

- sichtbarer dauerhafter Reparaturfall;
- kein unbemerkter gemischter Endzustand;
- kein Verlust bestätigter paralleler Memory-Änderungen.

---

# 7. Warnungen

## 🟠 W168 – Wiederherstellungen mit geänderter übriger Konfiguration bleiben blockierbar

**Status:** Weiterhin offen
**Datei:** `src/index.ts:5989–6017, 6441–6451, 8408–8420, 8460–8468, 8726–8765, 8986–9005`

Der bereits im Siebenundzwanzigstreview beschriebene Fehlerablauf besteht fort.

Bei Änderung zusätzlicher Konfigurationsfelder wird gesetzt:

```ts
...(nonRoutineConfigChanged ? { incompleteConfig: true } : {})
```

Die erfolgreiche Routinenwiederherstellung entfernt anschließend unter Zeile 8413:

```ts
delete tx.finalState;
```

`incompleteConfig` bleibt erhalten.

Bei einem Abbruch nach erfolgreichem `persist()` unter Zeile 9000 und vor `clearTx()` unter Zeile 9001 fehlt der Startup-Recovery ein überprüfbarer vollständiger Wiederherstellungs-Endzustand.

Unter Zeile 6013 folgt:

```ts
if (journal.incompleteConfig) {
  unresolvedJournals.push(journal);
  continue;
}
```

Der bereits korrekt wiederhergestellte Agent kann somit dauerhaft für weitere Änderungen gesperrt bleiben.

Die Startup-Umschreibung unter Zeilen 6441–6451 setzt ebenfalls einen neuen Snapshot, ohne einen vorherigen Endzustand an dieser Stelle zu bereinigen.

**Fix:** Einen vollständig überprüfbaren Wiederherstellungs-Endzustand einschließlich Memory, Skills, Session, Agentenkonfiguration und Automations-ID erzeugen. Das Flag erst nach bestätigter Konsistenz auflösen.

**Regression:** Abbruch zwischen erfolgreicher Wiederherstellungspersistierung und Journalabschluss bei gleichzeitiger Änderung von Routine und Beschreibung, Memory beziehungsweise Skills.

---

## 🟠 W169 – Die vorgezogene Ausführungsliste wird weiterhin nur teilweise vor Host-Mutationen ausgewertet

**Status:** Weiterhin offen
**Datei:** `src/index.ts:2693–2699, 2838–2855, 3182–3188, 3274–3290, 3322–3335, 3357–3395, 3437–3455`

Die vorgezogene Liste wird geladen:

```ts
preloadedAutomationData = await automationListForDeletion();
recordDeletionAutomations(observation, preloadedAutomationData);

if (observation && observation.lost.size > 0) return false;
```

Die Beobachtungsfunktion beendet sich bei einer fehlgeschlagenen Liste jedoch unmittelbar:

```ts
if (!observation || !data) return;
```

### A. Technischer Listenfehler

Eine `null`-Liste setzt keinen Widerspruch.

Dadurch können weiterhin ausgeführt werden:

- `switchAgent()`;
- Wiederherstellung von Berechtigungen;
- Titeländerungen;
- Wiederherstellung von Team-Instruktionen.

Erst anschließend wird der technische Fehler weitergehend behandelt.

### B. Gleiche ID mit geänderter Signatur

Die Beobachtungsfunktion speichert ausschließlich IDs.

Eine weiterhin vorhandene B mit abweichender Zielsession, anderem Prompt oder anderem Marker erzeugt keinen `lost`-Eintrag.

Die weitergehende Prüfung erfolgt unter Zeilen 3389 beziehungsweise 3439 nach den bereits möglichen Host-Mutationen.

**Fix:** Die vorgeladene Liste vor der ersten Mutation vollständig prüfen. Technische Fehler, Eigentumskonflikte, Markerabweichungen, Statusänderungen und Signaturkonflikte müssen den Durchlauf unmittelbar stoppen.

**Regression:** Gültigen Recovery-Aufbau um einen Lead-Handoff und eine gewöhnliche Team-Session-Änderung ergänzen. Sowohl einen technischen zweiten Listenfehler als auch eine gleichbleibende ID mit abweichender Signatur injizieren. Sämtliche Host-Mutationen müssen ausbleiben.

---

## 🟠 W170 – Der automatische Wiederanlauf nach einem technischen Baseline-Fehler bleibt gesperrt

**Status:** Weiterhin offen
**Datei:** `src/index.ts:6013–6017, 6487–6497, 8302–8311, 8446–8455`

Die technische Baseline-Störung setzt weiterhin:

```ts
unknown.automationOutcomeUnknown = true;
```

Die reguläre Wiederherstellung setzt daraufhin:

```ts
tx.incompleteConfig = true;
```

Die Startup-Recovery setzt unter Zeile 6490 ebenfalls:

```ts
journal.incompleteConfig = true;
```

Beim nächsten Start wird die weitere Recovery unter Zeile 6013 übersprungen.

### Warum die Tests weiterhin grün sind

Der unveränderte K127-Test unter `tests/review26.test.ts:320–330` erwartet ausdrücklich:

```ts
expect(journalAfter.incompleteConfig).toBe(true);
```

Der Neustart erlaubt anschließend:

```ts
expect(h.createdAutomations.length)
  .toBeLessThanOrEqual(1);
```

Null erzeugte Automationen erfüllen diese Bedingung.

Der K131-Test unter `tests/review27.test.ts:295–312` bestätigt die tatsächliche Entfernung der bisherigen Automation. Nach den beiden Neustarts prüft er ausschließlich Aktivierungskennzeichen und Prompt.

```ts
expect(after.routine?.enabled).toBe(true);
expect(after.routine?.prompt).toBe("Alt");
```

Damit kann der Agent eine aktivierte Konfiguration besitzen, obwohl tatsächlich keine Automation mehr vorhanden ist.

### Fix

Technisch wiederholbare Fehler und unvollständige Agentenkonfiguration getrennt modellieren.

Nach einem später erfolgreichen Host-Abgleich muss eine erneute Wiederherstellung möglich sein, sofern Eigentum, Marker, ursprüngliche IDs und Konfiguration eindeutig geprüft werden können.

### Erforderliche Assertions

Nach dem ersten erfolgreichen Neustart:

- genau eine aktive Automation;
- korrekte Zielsession;
- korrekter Prompt und Trigger;
- gespeicherte Automations-ID entspricht der tatsächlichen Host-ID;
- kein verbleibendes Routine-Journal;
- kein offener Routine-Reparaturfall.

Nach dem zweiten Neustart:

- unveränderte Automations-ID;
- keine weitere Anlage;
- weiterhin konsistenter Zustand.

---

## 🟠 W171 – Die vollständige Trennung der K113- und W137-Fehlerpfade fehlt

**Status:** Teilweise bestätigt
**Dateien:** `tests/review23.test.ts:262–329`, `tests/review20.test.ts:611–648`, `src/index.ts:8302–8357`

Der bestehende K113-Test simuliert eine tatsächliche Wiederherstellungssession, deren Bereinigung fehlschlägt.

Der Fehler beim Schreiben von `session-repairs.json` wird weiterhin ohne eigenen Auslösungsnachweis injiziert:

```ts
if (String(to).endsWith("/session-repairs.json")) {
  throw new Error("K113 Reparaturdatei kaputt");
}
```

Nach den Neustarts fehlen weiterhin die konkreten Nachweise für:

- Eigentümer-ID;
- Transaktions-ID;
- tatsächliche Automation;
- ausgebliebene zusätzliche Anlage.

Der W137-Test enthält unter Zeile 644 weiterhin den Kommentar, eine zwischenzeitlich erzeugte Wiederherstellungssession sei kompensiert worden.

Die aktuelle Reihenfolge ruft `captureAutomationListing()` unter Zeile 8304 vor `ensureSession()` unter Zeile 8354 auf. Bei einem fehlgeschlagenen Baseline-Abruf sollte überhaupt keine Wiederherstellungssession erzeugt werden.

**Fix:** Explizite Aufrufzähler für Session-Erstellung, Session-Entfernung und fehlgeschlagene Reparaturdatei verwenden. Die tatsächlichen IDs über beide Neustarts vergleichen und den veralteten Kommentar korrigieren.

---

## 🟠 W172 – Zyklische Fehlerursachen werden erkannt, weitere Klassifikationsfehler bleiben ungeschützt

**Status:** Teilweise bestätigt
**Datei:** `src/index.ts:139–143, 7699–7725, 7829–7835`

Die neue Implementierung enthält:

```ts
if (seen.has(error)) return false;
seen.add(error);
```

Damit werden direkte und gegenseitige Zyklen erkannt, sofern die Traversierung diese Referenzen erreicht.

Es fehlt weiterhin eine maximale Verschachtelungstiefe.

### Verbleibende Fehlerfälle

1. Eine ausreichend tiefe azyklische `cause`-Kette kann einen `RangeError` auslösen.
2. Eine werfende Eigenschaft `status`, `code` oder `cause` kann die Klassifikation abbrechen.
3. `Number(candidate.status)` kann bei ungeeigneten Werten selbst eine Ausnahme werfen.
4. Auch die anschließende Darstellung eines unbrauchbaren Fehlerobjekts durch `errorMessage()` kann eine Ausnahme auslösen.

Diese neu entstandenen Ausnahmen besitzen kein `automationOutcomeUnknown`.

Nach einer bereits tatsächlich erzeugten Automation kann dadurch der gewöhnliche destruktive Rollback erreicht werden.

**Fix:**

- iterative Traversierung mit begrenzter Tiefe;
- Erkennung besuchter Objekte;
- geschützter Zugriff auf Fehlerattribute;
- fehlertolerante Fehlerdarstellung;
- jede Ausnahme während der Klassifikation als ungeklärten Create-Ausgang behandeln.

**Regression:** Direkter Zyklus, gegenseitiger Zyklus, sehr tiefe Fehlerkette, werfender Getter und unbrauchbare Statuswerte nach tatsächlich erfolgter Automationsanlage.

---

# 8. Hinweise zu Tests und Dokumentation

## 🟡 H89 – W166 und W163 erreichen weiterhin nicht die vorgesehene typisierte Session-Abwesenheit

**Dateien:** `tests/review26.test.ts:458–469`, `tests/review25.test.ts:625–634`, `src/index.ts:162–185`

Die beiden bereits beanstandeten Fehlermeldungen sind unverändert:

```ts
new Error("W166 not found")
```

und:

```ts
new Error("K163 not found")
```

Beide erhalten HTTP 404.

Die produktive Erkennung verlangt bei rein meldungsbasierter Zuordnung:

```ts
/^session\s+not\s+found(\s*[:.(]|\s*$)/i
```

Die beiden verwendeten Meldungen erfüllen dieses Muster nicht.

Damit prüfen die Tests weiterhin einen allgemeinen Get-Fehler. Die ausdrücklich vorgesehene `"missing"`-Behandlung muss für einen erfolgreichen Testlauf nicht ausgeführt werden.

**Fix:** Den bereits im Harness verwendeten Fehlervertrag übernehmen:

```ts
const notFound = Object.assign(
  new Error("Session not found"),
  { status: 404 },
);
```

Alternativ einen ausgewerteten ressourcenspezifischen Fehlercode oder Tag verwenden.

Zusätzlich die Teamvariante und die spätere konsistente Auflösung prüfen.

---

## 🟡 H90 – Die angeforderten zusätzlichen Regressionen fehlen weiterhin überwiegend

### Bewertung der vier neuen Tests

| Test | Datei und Zeilen | Bewertung |
|---|---|---|
| K133 | `review28.test.ts:114–167` | ✅ Konkrete Delete-404 mit weiterhin gelisteter Automation |
| K134 | `review28.test.ts:169–201` | ✅ Fünf relevante Fehlercodes nach tatsächlicher Anlage |
| K135 | `review28.test.ts:203–224` | 🟠 Save-Abbruch vorhanden; ursprüngliche Listenfolge nicht exakt getroffen |
| K136 | `review28.test.ts:226–245` | ✅ Früher Abbruch vor Sessionverlust; spätere Fehlerphase fehlt |

### Abgleich mit der vorherigen Checkliste

| Geforderter Nachweis | Stand |
|---|---|
| 391 bisherige Tests erhalten | ✅ |
| K133 Delete-404 und anschließend weiterhin sichtbare Automation | ✅ |
| K133 erfolgreicher Delete mit widersprüchlicher Live-Liste | ❌ |
| K134 fünf beanstandete Fehlercodes | ✅ |
| K134 neuer Agent und `newChat` | ❌ |
| K135 regulärer Save | 🟠 |
| K135 `newChat` | ❌ |
| K136 früher Abbruch ohne Sessionverlust | ✅ |
| K136 späteres Verschwinden nach erfolgreicher Vorprüfung | ❌ |
| W168 Abbruch nach erfolgreicher Restore-Persistierung | ❌ |
| W169 technische Listenfehler vor sämtlichen Team-Mutationen | ❌ |
| W170 tatsächliche Wiederaufnahme der Automation | ❌ |
| W171 vollständige Aufruf- und Eigentumsnachweise | ❌ |
| W172 zyklische und unbrauchbare Fehlerobjekte | ❌ |
| H89 typisierte Get-Abwesenheit bei Agent und Team | ❌ |
| K129 unterschiedliche ursprüngliche und vorgesehene Ersatzsession | ❌ |
| K130 zusätzliche Startup-Routine-Recovery | ❌ |
| K131 bei `newChat` | ❌ |
| K132 bei neuem Agenten und `newChat` | ❌ |
| K120 identische Routine bei abweichender Session | ❌ |
| K124 gezielter Eigentümer-Write der zweiten Session | ❌ |
| W162 leere Liste vor `plugin.setup()` | ❌ |
| W161 tatsächlich geschriebener Save-Zwischenstand | ❌ |
| K118 intern konsistente gespeicherte ID bei abweichender Host-ID | ❌ |
| W158 ursprünglicher offener Session-Reparaturpfad | ❌ |
| W155 gezielt fehlgeschlagener Startup-Write von `agents.json` | ❌ |
| K117 bei `newChat` und Startup-Recovery | ❌ |
| Vollständige Eigentums-, Reparatur- und Transaktions-IDs nach zwei Neustarts | ❌ |
| Delegationsbereinigung mit fehlerhafter Get-ID | ❌ |
| Startup-Lösch-Recovery mit fehlerhafter Get-ID | ❌ |
| Destruktive Folge-RPCs der neuen Reparaturfälle | ❌ |
| Gezielte W165- und W167-Regressionen | ❌ |

Die Bewertung bezieht sich auf die ausdrücklich verlangten Kombinationen. Einzelne benachbarte Funktionen werden durch ältere Tests bereits geprüft.

---

## 🟡 H91 – Dokumentation und tatsächlicher Prüfungsstand stimmen weiterhin nicht vollständig überein

**Dateien:** `README.md:131–135`, `PLAN.md:229–233`, `STATUS.md:30, 83–86, 212–224`

### Bestätigt

- Siebenundzwanzigstreview vorhanden und gestagt.
- Vorheriger Teststand 391/30 dokumentiert.
- Achtundzwanzigstreview als ausstehend geführt.
- `STATUS.md` nennt korrekt 395 Tests in 31 Dateien.
- Vier neue Review-28-Tests vorhanden.
- Keine vorzeitige Bootstrap-Freigabe dokumentiert.
- Vollständiger Desktop-Test und W107 weiterhin offen ausgewiesen.

### Widersprüche

**1. README überschätzt die umgesetzten Warnungen.**

`README.md:135` erklärt unter anderem, dass folgende Korrekturen implementiert und mit Review-28-Tests abgesichert seien:

- bereinigte Endzustände;
- Vorabprüfung vor Host-Mutationen;
- technische Fehler ohne dauerhafte Sperre;
- dokumentierte geänderte Testpfade.

Die vier Review-28-Tests enthalten keine entsprechenden vollständigen W168-, W169-, W170- oder W171-Nachweise.

**2. PLAN enthält widersprüchliche Reviewstände.**

`PLAN.md:229–230` führt das Siebenundzwanzigstreview weiterhin als ausstehend.

Die unmittelbar folgende Zeile 231 dokumentiert bereits dessen Durchführung.

**3. STATUS nennt einen veralteten nächsten Schritt.**

Unter `STATUS.md:224` wird weiterhin die Anforderung des Siebenundzwanzigstreviews als nächster Schritt genannt.

**4. Angepasste ältere Testpfade sind nicht nachvollziehbar.**

`STATUS.md:219` beschreibt bestehende Fehlerinjektionen und Testpfade als dokumentiert beziehungsweise angepasst.

Die einschlägigen älteren Testdateien besitzen weiterhin dieselben überprüften Blob-IDs wie im vorherigen Review.

**5. Aktuelle Testzahl**

Die neue konkrete Zahl 395 konnte ich in `STATUS.md:30, 83` bestätigen. In `README.md` und `PLAN.md` konnte ich sie nicht finden.

**Fix:** Die historischen Einträge mit dem tatsächlichen Nachreview-Ergebnis versehen und aktuelle Implementierung, getestete Fehlerfälle und noch offene Nachweise getrennt dokumentieren.

---

## 🟡 H92 – Ältere Listentests und Rollback-Injektionen treffen weiterhin andere Zweige als vorgesehen

### A. K123 – Fehler trifft die Vorprüfung

**Dateien:** `tests/review25.test.ts:434–499`, `src/index.ts:3132, 3360, 4332–4344`

Der ältere Test verwendet weiterhin:

```ts
automationListResponses: [
  [cloneHost(live)],
  { error: new Error("K123 list failed") },
]
```

Die erste Liste wird inzwischen bereits durch die vorgelagerte Ersatzprüfung abgerufen.

Der zweite Abruf liegt in `preflightAbsentDeletionSteps()` unter Zeile 3132.

Die eigentlich zu prüfende Ausführungsliste unter Zeile 3360 wird dadurch nicht mehr erreicht.

**Fix:** Die einzelnen Abrufphasen mit gezielten Zählern unterscheiden und den Fehler ausdrücklich im dritten Abruf auslösen.

### B. W158 – Gewöhnlicher Create-Fehler erreicht jetzt den unbekannten Ausgang

**Datei:** `tests/review24.test.ts:573–594`

Weiterhin wird verwendet:

```ts
throw new Error("W158 Anlage kaputt");
```

Dieser Fehler führt unter der neuen Klassifikation zum unbestätigten Create-Ausgang.

Der frühere gewöhnliche Rollback und der ursprünglich vorgesehene offene Session-Reparaturpfad werden damit nicht vollständig abgesichert.

**Fix:** Eine bestätigte Ablehnung für die Rollback-Variante injizieren und den konkreten offenen Session-Reparaturfall nachweisen. Den unbekannten Create-Ausgang separat erhalten.

### C. Neustart-Helfer

**Datei:** `tests/review27.test.ts:68–102`

Der Helfer reicht weiterhin nur ausgewählte Parameter an den neuen Harness weiter. Gezielte Fehlerfolgen für Session-Listen, Get-Aufrufe und Automationslisten lassen sich dadurch nicht allgemein vor dem nächsten Setup vorbereiten.

**Fix:** Die Neustartoptionen zentral weiterreichen und die tatsächlich erreichten Host-Aufrufe überprüfbar erfassen.

---

## 🟡 H93 – Der neue K135-Test prüft eine abweichende Listenfolge und kann die ursprüngliche Automation tatsächlich löschen

**Dateien:** `tests/review28.test.ts:203–224`, `src/index.ts:7020–7051, 8815–8821`

Der neue Test verwendet:

```ts
if (calls === 1) return { data: [cloneHost(originalAuto)] };
if (calls === 2) return { data: [] };
return { data: [cloneHost(originalAuto)] };
```

Die produktive `queryAutomation()` führt bei einem leeren globalen Ergebnis eine zusätzliche Verzeichnisabfrage aus.

Dadurch ergibt sich:

| Aufruf | Tatsächliche Bedeutung | Antwort |
|---|---|---|
| 1 | Pausenprüfung | `[A]` |
| 2 | Globale Prüfung vor Löschung | `[]` |
| 3 | Ergänzende Verzeichnisprüfung | `[A]` |
| 4 | Neue Baseline | `[A]` |

Die dritte Antwort bestätigt A erneut. Die Verifikation kann deshalb `"valid"` liefern und unter Zeile 8821 den tatsächlichen Löschaufruf durchführen.

Der Test liefert anschließend weiterhin einen vorher kopierten Snapshot von A, unabhängig vom tatsächlichen Inhalt der Harness-Map.

Die bisherigen Assertions kontrollieren:

```ts
expect(h.createdAutomations.length).toBe(createdBefore);
```

und das Vorhandensein eines Routine-Journals.

Es fehlen insbesondere:

```ts
expect(h.automations.has(oldAuto)).toBe(true);
expect(h.deletedAutomations).not.toContain(oldAuto);
```

### Fix

Die ursprünglich geforderte Folge ausdrücklich herstellen:

```ts
if (calls === 1) return { data: [originalAuto] };
if (calls === 2 || calls === 3) return { data: [] };
return { data: [originalAuto] };
```

Zusätzlich prüfen:

- kein tatsächlicher Löschaufruf;
- ursprüngliche A in der Host-Map vorhanden;
- erwartete Anzahl der Listenabrufe;
- korrekte gespeicherte ursprüngliche ID;
- keine weitere Automationsanlage.

Die bisherige Variante mit tatsächlich erfolgter Löschung und anschließend veralteter Live-Liste sollte als eigenständige Regression erhalten bleiben.

---

# 9. Sicherheit, CI und Host-Integration

## 9.1 Unveränderte Projektkomponenten

Gegenüber dem vorherigen Review besitzen unter anderem folgende Dateien identische Blob-IDs:

| Datei | Blob |
|---|---|
| `.github/workflows/ci.yml` | `571f663b16c3` |
| `package.json` | `e422edfc52d5` |
| `package-lock.json` | `d43cb0ecf812` |
| `.gitleaks.toml` | `84b374bfdaed` |
| `scripts/githooks/pre-commit` | `5417a5f16928` |
| `scripts/check-staged-whitespace.mjs` | `0bd583a2feac` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `src/shell-policy.ts` | `4cdbcce0180a` |
| `gui/init.ts` | `0047420bf22f` |
| `AGENTS.md` | `fac6e39a7ca0` |

Die lokale Quality-Chain ist erfolgreich.

Die zuvor geprüfte CI-Konfiguration ist unverändert. Ein tatsächlicher GitHub-CI-Lauf steht weiterhin aus.

## 9.2 Audit und Gitleaks

Der Auftraggeber meldet:

- Audit Exit 0;
- lokale Gitleaks-Scans ohne Funde;
- allgemeinen Git-Whitespace-Check sauber.

Die entsprechenden unabhängigen Aufrufe beziehungsweise der Rohprotokollzugriff wurden durch das Berechtigungsprofil abgewiesen.

Aus diesem Grund erhalten diese Prüfungen im Freigabeurteil den Status „gemeldet“.

## 9.3 W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: weiterhin offen.**

Die vorhandenen 17 Permission-Tests bestehen.

Eine unabhängige Bestätigung der tatsächlichen Secret-Matcher-Auswertung durch den laufenden OpenCode-Host liegt weiterhin nicht vor.

Offen bleiben insbesondere:

- Read-Zugriffe auf geschützte Dateien;
- Grep-Zugriffe mit verschachtelten Pfaden;
- relevante Env-Dateivarianten;
- tatsächliche Auswertung in beiden restriktiven Presets.

Die Dokumentation weist diese Prüfgrenze weiterhin aus.

## 9.4 Desktop-Test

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

# 10. Checkliste für das Neunundzwanzigstreview

## Priorität 1 – Kritische Korrekturen

- [ ] **K137:** Tatsächliche Automationslöschung vor der irreversiblen Entfernung ihrer Zielsession absichern.
- [ ] **K137:** Direkten `remove` mit Delete-404 bei weiterhin vorhandener Automation prüfen.
- [ ] **K137:** Erfolgreiche Löschantwort bei weiterhin gelisteter ID und technischen Fehler der Abschlussliste prüfen.
- [ ] **K137:** Spätere widersprüchliche Abwesenheit nach erfolgreicher Vorprüfung ohne Sessionverlust absichern.
- [ ] **K138:** Ursprüngliche Automationsidentitäten über die gesamte Transaktion bis zum Journalabschluss verfolgen.
- [ ] **K138:** Wiederauftauchen der ursprünglichen A erst nach dem Create von B bei Save und `newChat` prüfen.
- [ ] **K138:** Deaktivierung und Entfernung einer Routine bei widersprüchlichen Listen absichern.
- [ ] **K139:** Widersprüchliche Statusfelder, Fehlercodes und Fehlerursachen als unbestätigten Ausgang behandeln.
- [ ] **K139:** Bestehenden Agenten, neuen Agenten und `newChat` mit tatsächlicher Host-Anlage prüfen.
- [ ] **K140:** Routine-Journal erst nach abgeschlossener Memory- und Konfigurationsrücknahme entfernen.
- [ ] **K140:** Prozessabbruch zwischen Routinenwiederherstellung und Memory-Rücknahme mit echtem Zwischenstand testen.
- [ ] **K140:** Dauerhaften Reparaturfall bei fehlgeschlagener Memory-Rücknahme einschließlich Neustart prüfen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W168 – Konsistente Wiederherstellungs-Endzustände einschließlich `incompleteConfig`, Memory und Skills herstellen.
- [ ] W168 – Prozessabbruch nach erfolgreicher Restore-Persistierung prüfen.
- [ ] W169 – Technische Listenfehler und inhaltliche Konflikte vor sämtlichen Session-/Team-Mutationen erkennen.
- [ ] W170 – Wiederholbare technische Host-Fehler von unvollständiger Agentenkonfiguration unterscheiden.
- [ ] W170 – Tatsächliche aktive Automation, ID-Zuordnung und Journalabschluss nach erfolgreichem Wiederanlauf prüfen.
- [ ] W171 – K113- und W137-Fehlerpfade mit expliziten Auslösungszählern und Eigentumsnachweisen absichern.
- [ ] W172 – Zyklische, tiefe und unbrauchbare Fehlerobjekte einschließlich werfender Eigenschaften sicher behandeln.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] Alle aktuellen 395 Tests erhalten.
- [ ] H89 – W166 und W163 mit tatsächlich erkanntem Session-Not-found-Fehler prüfen.
- [ ] H89 – Entsprechende Teamvariante ergänzen.
- [ ] H90 – Die weiterhin offenen Einzelpunkte aus Abschnitt 8 dieses Berichts abarbeiten.
- [ ] H90 – Tatsächliche Eigentums-, Reparatur- und Transaktions-IDs nach zwei Neustarts vergleichen.
- [ ] H90 – Destruktive Folge-RPCs und ausbleibende Host-Mutationen prüfen.
- [ ] H91 – README, PLAN und STATUS auf den tatsächlichen Implementierungs- und Testumfang korrigieren.
- [ ] H91 – Veraltete ausstehende Reviewstände und nächste Schritte aktualisieren.
- [ ] H92 – K123 auf die tatsächliche Ausführungsliste ausrichten.
- [ ] H92 – W158 mit bestätigter Ablehnung und offenem Session-Reparaturfall absichern.
- [ ] H92 – Neustart-Helfer für gezielte Host-Fehlerfolgen erweitern.
- [ ] H93 – K135 mit global und verzeichnisbezogen leerer Prüfung vor der wieder sichtbaren Baseline ergänzen.
- [ ] H93 – Tatsächliche Host-Map und ausgebliebene Löschaufrufe kontrollieren.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check, Audit und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-24-achtundzwanzigstreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Freigabeentscheidung

| Gate | Ergebnis |
|---|---|
| Vollständig gestagter Bootstrap-Stand | ✅ |
| Quality-Chain | ✅ |
| 395 Tests in 31 Dateien | ✅ |
| Zweiter vollständiger Testlauf | ✅ |
| Bisherige 391 Tests erhalten | ✅ |
| Vier neue Review-28-Tests | ✅ |
| Projekt-Whitespace-Prüfung aller 110 Dateien | ✅ |
| Allgemeiner Git-Whitespace-Check | 🟡 Gemeldet |
| Audit | 🟡 Gemeldet |
| Lokale Gitleaks-Scans | 🟡 Gemeldet |
| K133 konkrete Recovery-Korrektur | ✅ |
| K134 fünf beanstandete Fehlercodes | ✅ |
| K135 Baseline-Prüfung bei Save und `newChat` | ✅ |
| K136 früher Abbruch bei widersprüchlicher Vorprüfung | ✅ |
| Vollständiger Schutz vor Sessionverlust | ❌ |
| Vollständiger Schutz vor Doppelanlagen | ❌ |
| Konsistente Memory- und Routinenrücknahme | ❌ |
| Automatischer Wiederanlauf nach technischem Fehler | ❌ |
| Vollständige angeforderte Regressionen | ❌ |
| Tatsächliche Read/Grep-Host-Prüfung | ⚪ Offen |
| Vollständiger Desktop-Klicktest | ⚪ Offen |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

Die vier wesentlichen Freigabeblocker sind:

1. **K137:** Der direkte Löschvorgang kann trotz weiterhin vorhandener Automation Session, Agent und Reparaturjournal entfernen.
2. **K138:** Eine erst nach der Baseline wieder sichtbare ursprüngliche Automation kann zu Doppelanlagen oder wirkungsloser Deaktivierung führen.
3. **K139:** Widersprüchliche und unbrauchbare Fehlerobjekte können nach tatsächlicher Automationsanlage einen destruktiven Rollback freigeben.
4. **K140:** Das Routine-Journal kann vor der erforderlichen Memory-Rücknahme verschwinden.

**Gesamturteil: Nachreview erforderlich.**

Für die nächste Korrekturrunde empfehle ich eine gemeinsame Prüfung der Automationsidentität und des Löschabschlusses über alle regulären und wiederherstellenden Transaktionspfade. Zusätzlich sollte der endgültige Journalabschluss erst erfolgen, wenn sämtliche betroffenen Ressourcen einen überprüfbaren konsistenten Zustand erreicht haben.

W170 bleibt ausdrücklich prioritär: Eine als aktiviert gespeicherte Routine ohne tatsächliche Host-Automation führt keine geplanten Aufgaben aus. Die derzeit erfolgreichen Neustarttests erkennen diesen Zustand weiterhin nicht.

Die Bootstrap-Ausnahme für `main` sollte bis zur Behebung und unabhängigen Nachprüfung der kritischen und wichtigen Findings ungenutzt bleiben.

Ich habe keine Repository-Dateien verändert, keinen Commit erstellt, nichts gepusht und Gitleaks nicht ausgeführt.
