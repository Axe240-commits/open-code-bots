# Fünfundzwanzigstreview – OpenCode Bots

**Datum:** 23.12.2026
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main`, noch kein Commit
**Vergleichsbasis:** `docs/reviews/2026-12-23-vierundzwanzigstreview.md`
**Geprüfter Stand:** 104 gestagte Dateien, 71.256 hinzugefügte Zeilen

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Quality-Chain ist vollständig grün. Alle bisherigen 373 Tests sind erhalten, die acht neuen Tests bestehen ebenfalls. Die Implementierungen für K120, K122 und den konkreten K124-Fehlerweg sind wesentlich verbessert.

Die verbleibenden Probleme betreffen insbesondere widersprüchliche Host-Listen, die Behandlung fehlgeschlagener Baseline-Abfragen und die Bereinigung einer Session nach einer verlorenen Automationsantwort.

Darüber hinaus lösen mehrere neue Regressionstests den jeweils angekündigten Fehlerpfad nicht zuverlässig aus. Das betrifft insbesondere K120, K124, W162 und W163.

| Schweregrad | Anzahl | Findings |
|---|---:|---|
| 🔴 Kritisch | 4 | K125–K128 |
| 🟠 Warnung | 4 | W164–W167 |
| 🟡 Hinweis | 3 | H86–H88 |
| Weiterhin offene Host-Prüfung | 1 | W107 |

Die neuen Fehlerabläufe sind **statisch anhand des aktuellen Codes nachvollzogen**. Die vorhandenen Tests wurden unabhängig ausgeführt. Zusätzliche Testdateien oder Änderungen am Repository habe ich nicht vorgenommen.

---

## 2. Prüfgrundlage und Verifikation

### 2.1 Git-Stand

| Prüfung | Ergebnis |
|---|---|
| Git-Repository | ✅ Bestätigt |
| Branch | ✅ `main` |
| Commit-Historie | ✅ Noch keine Commits |
| Gestagte Dateien | ✅ 104 |
| Hinzugefügte Zeilen | ✅ 71.256 |
| Ungestagte Änderungen | ✅ Keine |
| Vierundzwanzigstreview gestagt | ✅ Vorhanden |
| `tests/review25.test.ts` gestagt | ✅ Vorhanden |

Der Git-Stand wurde auch nach der fachlichen Prüfung erneut kontrolliert.

### 2.2 Identifikation des geprüften Stands

Da noch kein Commit vorliegt, dienen folgende verkürzte Git-Blob-IDs zur Identifikation:

| Datei | Index-Blob |
|---|---|
| `src/index.ts` | `c8473d199cfd` |
| `tests/review25.test.ts` | `c490036e050c` |
| `tests/review24.test.ts` | `c05aa67c3547` |
| `tests/review23.test.ts` | `2764ff76f080` |
| `tests/harness.ts` | `ab51a6750712` |
| `README.md` | `83bbdb713eba` |
| `PLAN.md` | `2bbd6084b2ed` |
| `STATUS.md` | `c1654a228b2d` |
| Vierundzwanzigstreview | `2261bddfc26e` |

Gegenüber dem Vierundzwanzigstreview sind die fachlich relevanten Änderungen damit auf `src/index.ts`, die neue Testdatei, die Fortschrittsdokumentation und den abgelegten Review-Bericht konzentriert.

### 2.3 Unabhängig ausgeführte Quality-Chain

```bash
npm run check
```

Ergebnis:

```text
Test Files  28 passed (28)
     Tests  381 passed (381)
  Duration  5.13s
```

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Erfolgreich, keine Warnungen ausgegeben |
| TypeScript Server und Tests | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Vitest | ✅ 381/381 |
| Testdateien | ✅ 28/28 |
| `npm run check:whitespace` | ✅ 104 Textdateien |
| Übersprungene Binärdateien | ✅ 0 |
| Suche nach deaktivierten/exklusiven Tests | ✅ Keine entsprechenden Deklarationen gefunden |

Der ergänzende Whitespace-Check meldete:

```text
Staged whitespace check passed for 104 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

### 2.4 Eingeschränkte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `git diff --staged --check` | Vom Hauptagenten als sauber gemeldet; eigener Aufruf abgewiesen |
| `npm audit --omit=dev --audit-level=high` | Exit 0 gemeldet; eigener Aufruf abgewiesen |
| Lokaler Gitleaks-Scan 1 | Laut Auftraggeber ohne Funde |
| Lokaler Gitleaks-Scan 2 | Laut Auftraggeber ohne Funde |
| Gitleaks-Rohprotokoll | Zugriff auf `/tmp/open-code-bots-review-26.raw.txt` verweigert |
| GitHub-CI | Vor dem Bootstrap-Push noch nicht durchführbar |
| Desktop-Panel nach Reload | Laut Auftraggeber sichtbar |
| Vollständiger Desktop-Klicktest | Offen |
| Tatsächliche Read/Grep-Host-Semantik | Offen |

Gitleaks wurde entsprechend der ausdrücklichen Vorgabe **nicht selbst ausgeführt**.

Die dokumentierten Audit-, Git-Whitespace- und Gitleaks-Ergebnisse konnte ich daher nicht unabhängig bestätigen.

---

## 3. Erhalt der bisherigen 373 Tests

Die Testentwicklung ist konsistent:

| Stand | Tests | Dateien |
|---|---:|---:|
| Dreiundzwanzigstreview | 365 | 26 |
| Vierundzwanzigstreview | 373 | 27 |
| Fünfundzwanzigstreview | **381** | **28** |
| Veränderung | **+8** | **+1** |

Der Vergleich der aktuellen Index-Blob-IDs mit dem zuvor geprüften Stand bestätigt, dass sämtliche 27 bisherigen Testdateien und `tests/harness.ts` unverändert geblieben sind.

Damit ist der Erhalt der bisherigen Tests auch inhaltlich über die identischen Git-Objekte belegt.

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
| GUI | 20 |
| Sonstige Tests | 40 |
| **Gesamt** | **381** |

**Bewertung:** Der Erhalt der bisherigen 373 Tests ist bestätigt. Keine bestehende Testdatei wurde für die aktuelle Korrekturrunde gelöscht oder abgeschwächt.

---

## 4. Ergebnis der Nachprüfung K120–K124, W161–W163 und H83–H85

| Finding | Bewertung | Ergebnis |
|---|---|---|
| K120 | 🟢 Implementierung bestätigt | Getrennte Rollenprüfung und gemeinsame Löschvorprüfung vorhanden. Regressionstest isoliert den ursprünglichen Fehler unzureichend. |
| K121 | 🟠 Teilweise bestätigt | Spät sichtbare eigene Marker werden berücksichtigt. Frühere Beobachtungen und fehlgeschlagene Baseline-Abrufe bleiben problematisch: K126, K127. |
| K122 | 🟢 Konkreter Fehler behoben | Gleichzeitige alte und markierte neue Automation werden verarbeitet. Rückkehr zum alten Zustand bleibt in einer Variante fehlerhaft: W164. |
| K123 | 🟠 Kern bestätigt | Lösch- und technische Listenfehler verhindern die Session-Bereinigung. Widersprüchliche erfolgreiche Listen bleiben problematisch: K125. |
| K124 | 🟢 Implementierung des konkreten Falls bestätigt | Fortbestehender Marker wird vor dem gewöhnlichen Fehler geprüft. Der neue Test erreicht einen anderen Fehlerpfad. |
| W161 | 🟢 Konkreter Zeitstempelfehler behoben | `updated` wird im geprüften Rollforward übernommen. Weitere Wiederherstellungszustände besitzen veraltete Endzustände: W167. |
| W162 | 🟢 Konkrete Implementierung bestätigt | Create-Antwort-ID wird bei mehrdeutiger Liste für Agenten und Teams aufgenommen. Die leere Startup-Liste wird im Test zu spät installiert. |
| W163 | 🟠 Startup-Implementierung bestätigt | Aktuell gelistete, per Get fehlende Kandidaten bleiben offen. Unmittelbarer Create-Abgleich weiterhin unvollständig: W166. |
| H83 | 🟠 Teilweise umgesetzt | Der zusätzliche W161-Test verbessert die Endzustandsprüfung. Mehrere ausdrücklich verlangte Testkorrekturen fehlen weiterhin. |
| H84 | 🟠 Unvollständig | Team-, Startup-, Eigentums-, Delegations- und RPC-Kontrollen fehlen weiterhin in den geforderten Kombinationen. |
| H85 | 🟠 Teilweise umgesetzt | Reviewstatus, Testzahlen in STATUS und offene Host-Prüfungen stimmen. Einzelne dokumentierte Testgarantien sind zu weitgehend. |
| W107 | ⚪ Offen | Keine unabhängige Prüfung der tatsächlichen Host-Semantik. |

---

## 5. Bestätigte Verbesserungen

### 5.1 K120 – Rollenspezifische Automationsvalidierung

**Datei:** `src/index.ts:6003–6106`

Die ursprüngliche alternative Validierung gegen einen anderen Snapshot wurde entfernt.

Die Verarbeitung unterscheidet jetzt:

- `newAutomationId` gegen den neuen Snapshot;
- `recoveredOldAutomationId` gegen den Wiederherstellungszustand;
- `oldAutomationId` ausschließlich gegen den ursprünglichen alten Snapshot.

Die ursprüngliche alte Automation wird auch dann geprüft, wenn eine gültige Wiederherstellungsautomation existiert.

`automationIDIsValid()` verlangt bei mehreren Rollen sämtliche zugehörigen Prüfungen:

```ts
for (const result of await Promise.all(checks)) {
  if (!result) return false;
}
```

Die gemeinsame Löschfunktion prüft anschließend alle vorgesehenen Live-IDs vor der ersten Löschung:

```ts
for (const id of liveIDs) {
  if (!(await automationIDIsValid(id))) return "conflict";
}
```

Erst danach beginnt die Löschschleife.

Die Integration ist unter anderem unter folgenden Zeilen vorhanden:

- `src/index.ts:6213`
- `src/index.ts:6240`
- `src/index.ts:6512`
- `src/index.ts:6541`

Der konkrete K120-Fehler ist dadurch auf Implementierungsebene behoben.

### 5.2 K121 – Erneute Prüfung vor dem Baseline-Wechsel

**Datei:** `src/index.ts:8122–8190`

`PriorAutomationAttempt` enthält den bisherigen Marker, die Baseline, die Routine, Session, Agentenbezeichnung und aufgezeichnete ID.

Die vollständige Liste wird vor der neuen Baseline geladen und klassifiziert.

Bei Konflikten oder eigenen beziehungsweise unbestätigt passenden Ressourcen erfolgt ein Abbruch mit `automationOutcomeUnknown`.

Die Übergabe ist an allen vier geprüften Aufrufstellen vorhanden:

| Pfad | Zeilen |
|---|---|
| Lösch-Recovery bei vorhandenem Agenten | `3600–3631` |
| Startup-Routine-Recovery | `6346–6376` |
| Reguläre Routine-Wiederherstellung | `8231–8260` |
| Lösch-Rollback nach Persistierungsfehler | `11154–11176` |

Die expliziten Listenfolgen `[] → [B]` und `[] → [] → [B]` werden durch den neuen Test berücksichtigt.

### 5.3 K122 – Gleichzeitig vorhandene alte und neue Automation

**Dateien:** `src/index.ts:6111–6194, 6227–6260`, `tests/review25.test.ts:372–432`

Die Markersuche wird bei einer weiterhin vorhandenen alten Automation nicht mehr übersprungen.

Der neue Test enthält tatsächlich beide Automationen:

- alte Automation A innerhalb der Baseline;
- neue Automation B mit dem erwarteten Marker;
- alter persistierter Agentenzustand;
- noch leere neue ID.

Er kontrolliert die Übernahme von B, den Journalabschluss und den verbleibenden Host-Bestand nach einem Neustart.

Das ist eine geeignete positive Regression für den ursprünglichen K122-Ablauf.

### 5.4 K123 – Abbruch bei ungeklärter Automationsbearbeitung

**Dateien:** `src/index.ts:3370–3381`, `tests/review25.test.ts:434–499`

Die geforderte Abbruchbedingung ist vorhanden:

```ts
if (unresolved) return false;
```

Sie befindet sich vor der Ersatzprüfung und vor `reconcileSessionSteps()`.

Die neuen Tests prüfen sowohl den tatsächlichen Automationslöschfehler als auch einen technisch fehlgeschlagenen zweiten Listenabruf.

Dabei werden Session, Automation, Journal und Sicherung kontrolliert.

### 5.5 K124 – Strukturierte Markerfehler nach erfolgreicher Host-Kompensation

**Datei:** `src/index.ts:793–813, 7282–7289, 8005–8013, 8072–8082`

Alle drei angekündigten Stellen enthalten jetzt vor dem gewöhnlichen Fehler eine zusätzliche Prüfung:

- `createFreshSession()`;
- `ensureSession()`;
- Team-Session-Erstellung.

Die Prüfung erkennt einen weiterhin vorhandenen Marker auch bei `compensation.ok === true`.

Die fachliche Korrektur des ursprünglichen frühen Fehlerausstiegs ist bestätigt.

### 5.6 W161 – Übernahme des vorgesehenen `updated`-Zeitpunkts

**Datei:** `src/index.ts:5778–5783, 6166–6178, 6252–6259`

`applyFinalUpdated()` übernimmt einen endlichen numerischen Zeitstempel aus dem erwarteten Endzustand.

Der W161-Test unter `tests/review25.test.ts:645–742` enthält:

- verschiedene alte und neue Zeitstempel;
- einen Memory-Hash;
- einen vollständigen vorgesehenen Agentendatensatz;
- eine tatsächlich vorhandene markierte Automation;
- Fehler beim abschließenden Journalschreiben und Entfernen.

Der konkrete Zeitstempelunterschied wird dadurch erfolgreich geprüft.

### 5.7 W162 und W163 – Kandidatenerhalt

**Datei:** `src/index.ts:911–950, 7211–7226, 7922–7937`

Die Create-Antwort-ID wird vor dem mehrdeutigen Zweig mit den zurückgegebenen Marker-IDs vereinigt.

Für den Startup-Abgleich existiert außerdem eine eigenständige Menge `listedIDs`. Eine aktuell gelistete Session, deren Get-Abfrage eine bestätigte Abwesenheit liefert, wird als ungeklärter Kandidat erhalten.

Diese beiden Implementierungsänderungen sind vorhanden.

---

# 6. Kritische Findings

## 🔴 K125 – Eine zuvor bestätigte aktive Automation kann bei einer anschließend leeren Liste übergangen und ihre Session gelöscht werden

**Bezug:** K123, K119
**Datei:** `src/index.ts:3102–3117, 3311–3367, 3370–3381, 4170–4188, 4250–4270`

### Problem

Die neue K123-Bedingung schützt vor Schritten, die bereits `unresolved = true` gesetzt haben.

Eine widersprüchliche erfolgreiche Liste erzeugt jedoch weiterhin keinen solchen Zustand.

Die Vorprüfung bestätigt eine tatsächlich vorhandene Automation:

```ts
const live = automationData!.find(
  (item) => automationIDOf(item) === step.automationId
);
```

Diese Beobachtung wird nicht für die nachfolgende Ausführung gespeichert.

Ist die Automation in der zweiten Liste nicht mehr enthalten, erfolgt:

```ts
} else {
  step.state = "confirmed";
  changed = true;
}
```

Ein tatsächlicher Löschaufruf hat in dieser Variante nicht stattgefunden.

### Konkreter Fehlerablauf

Ausgangspunkt ist der bereits vorhandene K123-Testaufbau:

- Agent ist in `agents.json` abwesend.
- Die Automation A ist aktiv.
- Die Session S ist vorhanden.
- Beide Löschschritte stehen auf `planned`.
- Es existiert keine Ersatzautomation.

Der Host liefert folgende Listen:

| Abruf | Ergebnis |
|---|---|
| Vorprüfung | `[A]` |
| Ausführung | `[]` |

1. Die Vorprüfung bestätigt A und deren Zielsession.
2. Die zweite Liste enthält A vorübergehend nicht.
3. Der Automationsschritt wird auf `confirmed` gesetzt.
4. `unresolved` bleibt `false`.
5. `absentDeletionHasUnresolvedReplacement()` beendet sich mangels Ersatznachweisen unter Zeile 4186 unmittelbar.
6. Die Session S wird unter Zeile 3187 entfernt.
7. `clearDeletionIntent()` kann anschließend Sicherung und Journal entfernen.
8. Die beim Host weiterhin tatsächlich aktive Automation A bleibt ohne Zielsession und ohne Reparaturjournal zurück.

Dieser Ablauf lässt sich unmittelbar mit der bereits vorhandenen Harness-Unterstützung für wechselnde Listen modellieren.

### Fix

- Die Vorprüfung muss ihre bestätigten Automationsidentitäten an den Ausführungsabschnitt weitergeben.
- Eine zuvor vorhandene Automation, die ohne bestätigten eigenen Löschaufruf plötzlich fehlt, muss als widersprüchlicher Zustand behandelt werden.
- Die abschließende Prüfung muss die ursprünglichen Automationsschritte einbeziehen.
- Session- und Sicherungsbereinigung erst nach konsistenter vollständiger Automationsprüfung zulassen.

### Regressionstest

Den vorhandenen K123-Test ergänzen:

```ts
automationListResponses: [
  [cloneHost(live)],
  [],
]
```

Die tatsächliche Harness-Automation bleibt währenddessen vorhanden.

Zusätzlich prüfen:

- `[A] → [] → [A]`;
- veränderte Signatur;
- veränderte Zielsession;
- dauerhaft bestätigte Abwesenheit als positive Kontrolle.

Erwartung bei widersprüchlicher Sicht: keine entfernte Session, erhaltene Automation, unverändertes Journal und erhaltene Sicherung.

---

## 🔴 K126 – Die Lösch-Recovery kann eine bereits beobachtete gültige Ersatzautomation wieder vergessen und eine weitere anlegen

**Bezug:** K121, K122, W159
**Datei:** `src/index.ts:2967–3046, 3384–3402, 3440–3523, 3598–3638, 4288–4290, 8154–8189`

### Problem

Die neue Baseline-Prüfung berücksichtigt Ressourcen, die beim letzten Abruf sichtbar werden.

Eine bereits während der Vorprüfung eindeutig gefundene Ersatzautomation wird jedoch nur in einer lokalen Variablen gehalten:

```ts
let live: Record<string, unknown> | undefined;
```

`preflightPresentDeletionSteps()` gibt im Erfolgsfall lediglich einen booleschen Wert zurück.

Der nachfolgende externe Abgleich beginnt mit einer neuen Liste und einer neuen lokalen `live`-Variablen.

### Konkreter Fehlerablauf

Der vorhandene K121-Löschtest lässt sich mit umgekehrter Sichtbarkeit verwenden:

```text
Vorprüfung:                  [B]
Ausführungsprüfung:          []
Baseline der Ersatzanlage:   []
```

Dabei ist B eine gültige aktive Ersatzautomation mit dem erwarteten Marker.

1. Die Vorprüfung findet B unter Zeile 3035.
2. Die Zielsession und das Eigentum werden bestätigt.
3. Die Vorprüfung liefert `true`.
4. Die konkrete ID B wird nicht an die Ausführungsphase übergeben.
5. Die nächste Liste ist leer.
6. Die noch erforderliche Wiederherstellung erreicht `recreateOldRoutineAutomation()`.
7. Auch die frische Baseline-Liste ist leer.
8. Die K121-Klassifikation findet keine Ressource.
9. Ein neuer Marker wird gespeichert.
10. Die zusätzliche Automation C wird angelegt.

B kann inzwischen weiterhin beim Host existieren.

Selbst wenn die nachfolgende Create-Prüfung B und C gemeinsam erkennt und den Vorgang offen lässt, wurde die zweite Automation bereits erzeugt.

### Weitere Variante

Auch eine ursprüngliche Automation A, die erst bei der neuen Baseline wieder sichtbar wird, kann unberücksichtigt bleiben, wenn sie:

- zur bisherigen Baseline gehört;
- keinen neuen Erstellungsmarker trägt;
- zur wiederherzustellenden alten Routine passt.

Die neue Funktion prüft den vorherigen Erstellungsversuch. Die eigenständige Wiederkehr der ursprünglichen Automation wird dabei nicht zuverlässig als Grund zum Abbruch gewertet.

### Fix

Für die gesamte Recovery dieselben beobachteten Automationsidentitäten weiterreichen:

- ursprünglich bestätigte Automation;
- bereits bestätigte Ersatzautomation;
- aktuelle Marker-Treffer;
- beobachtete Zielsession;
- bekannte Widersprüche.

Vor einer Neuanlage müssen alle bisherigen relevanten Beobachtungen mit der aktuellen Liste konsistent sein.

Wurde B bereits bestätigt und verschwindet ohne eigene Mutation aus einer späteren Liste, den Vorgang offen halten.

### Regressionstests

- `[B] → [] → []`;
- `[B] → [] → [B]`;
- zunächst sichtbare direkte Ersatz-ID;
- zunächst ausschließlich per Marker gefundene Ersatz-ID;
- erneutes Auftauchen der ursprünglichen A unmittelbar vor der Anlage.

Erwartung: keine zusätzliche Automation und kein Überschreiben des bisherigen Herkunftsnachweises.

---

## 🔴 K127 – Ein technischer Fehler beim erneuten Baseline-Abruf kann die aktive alte Routine dauerhaft deaktivieren

**Bezug:** K121, K124
**Datei:** `src/index.ts:6342–6435, 7568–7577, 8151–8208, 8261–8280, 8827–8868, 10033–10057`

### Problem

Der neue Schutz vor einem Baseline-Wechsel beginnt erst nach erfolgreichem Abruf der Liste:

```ts
const listedForCreation = await captureAutomationListing();

if (priorAttempt && ...) {
  // Klassifikation
}
```

`captureAutomationListing()` wirft bei einem technischen Fehler oder einer unbrauchbaren Liste einen gewöhnlichen Fehler:

```ts
throw new Error(
  `Automationsliste konnte vor der Anlage nicht geprüft werden ...`
);
```

Dieser Fehler besitzt weder `automationOutcomeUnknown` noch einen strukturierten offenen Session-Reparaturstatus.

### Konkreter Fehlerablauf

1. Ein Agent besitzt eine aktive alte Routinenkonfiguration.
2. Die alte Automation fehlt.
3. Ein früherer neuer Automationsversuch ist mit Marker und Baseline journalisiert.
4. Beim Startup liefert die erste Liste `[]`.
5. Die Recovery erreicht die alte Routinenwiederherstellung.
6. Der zweite Listenabruf schlägt technisch fehl.
7. Die vorherige Automationsanlage kann damit nicht abschließend geprüft werden.
8. Der gewöhnliche Fehler erreicht den Catch-Block unter Zeile 6377.
9. Keine der speziellen Fehlerbehandlungen greift.
10. `restored` bleibt `null`.
11. Unter Zeile 6413 wird eine deaktivierte Routine erzeugt.
12. `persistRecovered()` speichert diese und kann das Journal abschließen.

Die bisherige aktive Konfiguration und der Nachweis des offenen Automationsversuchs können dadurch verloren gehen.

Dasselbe Grundproblem besteht bei den regulären Save- und `newChat`-Rollback-Pfaden.

### Fix

Bei einer nicht durchführbaren Prüfung eines vorherigen offenen Automationsversuchs einen eigenen strukturierten Fehler weiterreichen.

Beispielsweise:

```ts
automationOutcomeUnknown = true;
```

Dabei muss zwischen folgenden Zuständen unterschieden werden:

- Unsicherheit über eine bereits angelegte Automation;
- Unsicherheit bei der Vorprüfung vor einer neuen Anlage;
- tatsächlich bestätigtes Scheitern einer Anlage.

Der technische Fehler muss die erneute Anlage, das dauerhafte Deaktivieren und den Journalabschluss verhindern.

Die Bereinigung einer ausschließlich für den neuen Versuch erzeugten Session bleibt separat erforderlich.

### Regressionstest

Den K121-Routine-Test um folgende Variante ergänzen:

```ts
automationListResponses: [
  [],
  { error: new Error("Baseline nicht erreichbar") },
]
```

Zusätzlich eine unbrauchbare Listenstruktur simulieren.

Über zwei Neustarts kontrollieren:

- aktivierte ursprüngliche Routinenkonfiguration;
- ursprünglicher Marker und ursprüngliche Baseline;
- vorhandenes Routine-Journal;
- keine Doppelanlage;
- keine dauerhaft deaktivierte Routine.

Der ältere W137-Test unter `tests/review20.test.ts:611–648` prüft die Session-Kompensation bei einem Baseline-Fehler. Er trifft keine Aussage über den Erhalt der aktiven Routinenkonfiguration.

---

## 🔴 K128 – Nach verlorener Automationsantwort kann die Zielsession vor der neuen K121-Prüfung gelöscht werden

**Bezug:** K121, K67
**Datei:** `src/index.ts:7653–7693, 8152–8177, 8450–8464, 8735–8756, 8778–8793, 10173–10226`

### Problem

Bei einem Fehler des Create-Aufrufs und einer unmittelbar folgenden erfolgreichen, aber leeren Automationsliste geschieht weiterhin:

```ts
if (createError) throw createError;
```

Damit wird eine verlorene Antwort wie ein bestätigtes Scheitern der Automationsanlage behandelt.

Im Save-Rollback wird daraufhin bereits vor dem neuen Baseline-Abgleich die neu erzeugte Session entfernt:

```ts
await removeCreatedSession(notes);
```

Im `newChat`-Rollback steht entsprechend:

```ts
await cleanupNewSession(notes, ...);
await restoreBeforeRoutine(notes);
```

Die neue K121-Prüfung erfolgt erst innerhalb der nachfolgenden Wiederherstellung.

### Konkreter Fehlerablauf

1. Eine bestehende Routine wird auf eine neue Session S2 umgestellt.
2. Der Host erzeugt Automation B für S2.
3. Die Create-Antwort geht verloren.
4. Die erste Liste nach dem Create ist vorübergehend leer.
5. `createRoutineAutomation()` wirft den ursprünglichen gewöhnlichen Fehler.
6. Der Rollback entfernt S2.
7. Erst danach wird die frische Baseline für die Wiederherstellung geladen.
8. Jetzt ist B sichtbar.
9. Die neue K121-Klassifikation verhindert richtigerweise eine weitere Automationsanlage.
10. Die Zielsession der bereits vorhandenen B ist zu diesem Zeitpunkt aber entfernt.

Der Zustand bleibt als Reparaturfall sichtbar, die bereits ausgeführte Session-Löschung lässt sich dadurch nicht rückgängig machen.

Bei einem erstmals angelegten Agenten ohne alte Routine kann zusätzlich der normale `clearTx()`-Pfad erreicht werden.

### Fix

Eine verlorene oder technisch unbestätigte Create-Antwort muss auch bei einer unmittelbar leeren Liste zunächst als ungeklärter Anlagenversuch behandelt werden.

Vor der Bereinigung der Zielsession:

- den bisherigen Erstellungsversuch anhand des gespeicherten Markers erneut prüfen;
- bekannte Automationsnachweise erhalten;
- bei unbekanntem Ausgang die Zielsession und das Journal schützen;
- den gewöhnlichen Rollback nur für eindeutig bestätigte Fehler zulassen.

Wo der Host-Vertrag eine fachlich bestätigte Ablehnung von einem Transportfehler unterscheidet, sollte diese Unterscheidung ausdrücklich genutzt werden.

### Regressionstest

Die vorhandene Harness-Unterstützung für `automationCreateLostResponse` mit wechselnden Listen kombinieren.

Mindestens prüfen:

- regulärer Save mit neu erzeugter Session;
- `newChat`;
- neu angelegter Agent mit aktiver Routine;
- unmittelbar leere Liste und später sichtbare B;
- verlorene Antwort mit dauerhaft nicht erreichbarer Liste.

Erwartung: Die Zielsession einer tatsächlich erzeugten oder weiterhin möglichen Automation bleibt erhalten.

---

# 7. Warnungen

## 🟠 W164 – Die Rückkehr zur weiterhin vorhandenen alten Automation kann ein widersprüchliches Journal erzeugen

**Bezug:** K120, K122
**Datei:** `src/index.ts:4742–4749, 6056–6085, 6262–6264, 6444–6455, 6478–6488`

### Problem

Wenn keine neue Automation gefunden wird, aber die ursprüngliche alte Automation A weiterhin gültig ist, wird sie als `oldCandidate` verwendet.

Anschließend geschieht:

```ts
journal.recoveredOldAutomationId = oldID;
journal.newAutomationId = oldID;
```

Die bisherige Baseline und der Marker des fehlgeschlagenen neuen Versuchs bleiben dabei erhalten.

### Fehlerablauf

1. A ist die alte gültige Automation.
2. Die Baseline des neuen Versuchs enthält A.
3. Die neue Automation fehlt.
4. Die Recovery übernimmt A als alte Automation.
5. Das Journal wird mit A als neuer und wiederhergestellter ID geschrieben.
6. `automationIDIsValid(A)` prüft A jetzt zusätzlich als neue ID mit dem Marker des fehlgeschlagenen Versuchs.
7. A besitzt diesen Marker nicht.
8. Der Vorgang bleibt offen.
9. Beim nächsten Neustart erkennt der Parser außerdem A als neue ID innerhalb der Baseline und setzt `provenanceConflict`.

Eine fachlich bestätigte alte Automation kann so einen dauerhaft blockierenden Reparaturfall erzeugen.

### Fix

Die unverändert vorhandene ursprüngliche Automation getrennt von einer neu erzeugten Wiederherstellungsautomation behandeln.

Bei der bestätigten Rückkehr zum alten Zustand muss der Journalzustand zur Herkunft von A passen. Die Markerinformationen eines anderen Versuchs dürfen A nicht als neue Anlage ausweisen.

### Regression

K122-Aufbau mit weiterhin vorhandener A und vollständig fehlender B. Nach dem Wiederanlauf muss A korrekt zugeordnet bleiben und der Vorgang nach eindeutiger Klärung abschließbar sein.

---

## 🟠 W165 – K121 kann eine unnötig erzeugte Wiederherstellungssession zurücklassen

**Datei:** `src/index.ts:8151–8177, 8191–8207`

Die zusätzliche Prüfung des früheren Automationsversuchs findet erst nach folgendem Aufruf statt:

```ts
const sessionID = await ensureSession(temp, false);
```

Bei einer archivierten beziehungsweise fehlenden alten Session kann dadurch bereits eine weitere Wiederherstellungssession S3 entstanden sein.

Wird anschließend eine frühere Automation B für S2 sichtbar, wirft die K121-Prüfung `automationOutcomeUnknown`.

Die Bereinigung ist für diesen Fehlertyp vollständig ausgeschlossen:

```ts
if (createdSession && !error.automationOutcomeUnknown) {
  // Kompensation
}
```

Im konkreten Fall wurde für S3 noch keine Automationsanlage aufgerufen. B gehört zum früheren Versuch auf S2.

S3 kann somit unnötig bestehen bleiben und später einen separaten Session-Reparaturfall auslösen.

**Fix:** Soweit möglich, den vorherigen Versuch vor der Session-Anlage prüfen. Andernfalls unterscheiden, ob bereits ein Create-Aufruf für die neu erzeugte Session stattgefunden hat. Eine nachweislich unbenutzte Wiederherstellungssession über den gemeinsamen Kompensationspfad bereinigen.

**Regression:** Archivierte ursprüngliche Session, frühere Zielsession S2, neu erzeugte S3 und erst im Baseline-Abruf sichtbare Automation B für S2.

---

## 🟠 W166 – Der List/Get-Widerspruch wird bei der unmittelbaren Session-Erstellung weiterhin unvollständig behandelt

**Bezug:** W163
**Datei:** `src/index.ts:7097–7117, 7228–7255, 7861–7880, 7939–7966`

Der Startup-Abgleich schützt einen aktuellen Listen-Treffer bei bestätigter Get-Abwesenheit.

Die unmittelbare Erstellungslogik verwendet dagegen die Zustände:

```ts
"ok" | "foreign" | "missing" | "unknown"
```

Ein `missing` wird in den Kandidatenschleifen weder als unbekannt gespeichert noch als Widerspruch zur aktuellen Marker-Liste berücksichtigt.

### Beispiel

- Create nennt S1.
- Die Marker-Liste nennt S2.
- S1 wird per Get mit korrektem Marker bestätigt.
- Get für die gerade gelistete S2 meldet typisierte Abwesenheit.
- S2 wird verworfen.
- S1 kann als einziger bestätigter Kandidat übernommen werden.

Die Konfliktinformation über S2 wird dadurch nicht dauerhaft erhalten.

Bei einer einzelnen gerade gelisteten S2 mit bestätigter Get-Abwesenheit bleibt zwar der Marker zunächst offen, die konkrete Kandidaten-ID kann jedoch für den nächsten Abgleich fehlen.

**Fix:** Dieselbe List/Get-Konsistenzprüfung bei unmittelbarer Agenten- und Team-Erstellung anwenden. Aktuell gelistete, per Get fehlende Kandidaten ausdrücklich als ungeklärt speichern.

**Regression:** Create S1, Liste S2, Get S1 bestätigt, Get S2 typisiert fehlend. Danach leere Liste und wieder erreichbare S2 simulieren.

---

## 🟠 W167 – Wiederherstellungen der alten Routine können weiterhin einen veralteten `finalState` behalten

**Bezug:** W161
**Datei:** `src/index.ts:5831–5845, 5919–5927, 6346–6366, 6444–6455, 6490–6496, 8235–8251, 8283–8291`

Die neue Übernahme von `updated` löst den konkreten Rollforward-Fall.

Bei der Wiederherstellung einer alten Routine wird `journal.newRecord` beziehungsweise `tx.newRecord` mehrfach durch einen Wiederherstellungs-Snapshot ersetzt. Ein bereits vorhandener `finalState` des ursprünglich vorgesehenen neuen Zustands bleibt dabei bestehen.

### Fehlerablauf

1. Ein regulärer Save richtet einen neuen Endzustand ein.
2. Die neue Anlage scheitert.
3. Die alte Routine wird mit einer neuen Wiederherstellungs-ID erfolgreich angelegt.
4. Das Journal enthält den wiederhergestellten neuen Snapshot, aber weiterhin den geplanten früheren `finalState`.
5. `agents.json` wird erfolgreich mit der Wiederherstellung gespeichert.
6. Der Prozess endet vor dem Journalabschluss.
7. Beim nächsten Start stimmt der tatsächliche Agent mit `newRecord` überein.
8. Die unabhängige `finalState`-Prüfung scheitert.
9. Unter Zeile 5919 wird der Vorgang als ungelöst zurückgestellt.

Die überprüfte Automationszuordnung kann dadurch dauerhaft blockiert bleiben.

**Fix:** Für einen tatsächlich bestätigten Wiederherstellungszustand einen konsistenten, rollengerechten Endzustand erzeugen. Memory- und Skill-Nachweise dürfen dabei nicht ungeprüft vom fehlgeschlagenen neuen Save übernommen werden.

**Regression:** Erfolgreiche Wiederherstellung mit neuer ID und anschließendem Abbruch zwischen Agentenpersistierung und Journalabschluss.

---

# 8. Hinweise zu Tests und Dokumentation

## 🟡 H86 – Mehrere Review-25-Tests erreichen den angekündigten Fehlerpfad nicht zuverlässig

### A. K120 verwendet unterschiedliche Routinenkonfigurationen

**Datei:** `tests/review25.test.ts:181–213`

Der ursprüngliche Fehler aus K120 erforderte eine alte Automation, die beim alternativen Vergleich gegen die neue Konfiguration und Session akzeptiert werden konnte.

Der neue Test verwendet:

| Feld | Alte Automation | Neue Automation |
|---|---|---|
| Cron | `0 9 * * *` | `0 15 * * *` |
| Prompt | `Alt` | `Neu` |
| Ziel der verschobenen A | S2 | S2 |

Die verschobene alte Automation A passt somit bereits wegen Prompt und Cron nicht zur neuen Konfiguration.

Zudem hätte der frühere Code die wiederhergestellte Automation B beim alten Routinenvergleich wegen der unterschiedlichen Signatur zurückstellen können.

Die bisherige fehlerhafte alternative Validierung kann damit aus unabhängigen Gründen grün bleiben.

**Fix:** Eine zusätzliche Variante mit identischer Routinenkonfiguration und ausschließlich abweichender Session verwenden. Die neue Rollenprüfung muss der entscheidende Ablehnungsgrund sein.

### B. K124 scheitert bereits bei der Bereinigung der ersten neuen Session

**Dateien:** `tests/review25.test.ts:501–560`, `src/index.ts:815–839, 882–885, 1035–1043, 7883–7885, 8778–8793`

Der Test aktiviert nach dem ersten Automationsfehler pauschal Fehler für jeden Write nach:

```ts
session-owners.json
session-creations.json
```

Vor der Erzeugung der eigentlichen Wiederherstellungssession wird jedoch zunächst die erste neue Session bereinigt.

Dabei kann folgender Ablauf entstehen:

1. Die erste neue Session wird erfolgreich entfernt.
2. `releaseSessionOwner()` versucht den Eigentümerbestand zu schreiben.
3. Die Fehler-Injektion setzt `ownerWriteFailed = true`.
4. Die Markerbereinigung dieser ersten Session schlägt ebenfalls fehl.
5. Der Marker bleibt bestehen.
6. Die Wiederherstellung erreicht `assertNoPendingSessionCreation()`.
7. Bereits diese Schutzfunktion wirft `SESSION_CREATION_REPAIR_OPEN`.
8. Die zweite, für den eigentlichen K124-Fall erforderliche Session wird nicht erzeugt.

Der Test kontrolliert zwar `createdSessions`, verwendet diese Liste anschließend jedoch für keine Assertion.

Die neue Prüfung unter `src/index.ts:8008` muss deshalb für einen erfolgreichen Testlauf nicht erreicht werden.

**Fix:**

- Bereinigung der ersten neuen Session vollständig zulassen.
- Zweite Session-ID ausdrücklich erfassen.
- Eigentümer-Write ausschließlich für diese zweite Session scheitern lassen.
- Host-Entfernung dieser zweiten Session bestätigen.
- Ausschließlich das anschließende Entfernen ihres Markers scheitern lassen.
- Konkrete Marker-ID, Routine-Transaktions-ID und beide entfernten Session-IDs prüfen.

### C. W162 installiert die leere Startup-Liste zu spät

**Dateien:** `tests/review25.test.ts:596–605`, `tests/harness.ts:256–266, 483–486`, `src/index.ts:9228–9232`

Der Test verwendet:

```ts
let hr = await restartFrom(h, ...);

hr.ctx.session.list = async () => ({ data: [] });
```

Beim Abschluss von `restartFrom()` ist das Plugin-Setup bereits durchgeführt. Die Startup-Reconciliation hat die normale Liste mit der weiterhin vorhandenen S1 erhalten.

Das anschließende `rpc("list")` wiederholt diese Startup-Reconciliation nicht.

Damit ist die unmittelbare Speicherung aller drei IDs geprüft. Der angekündigte Nachweis einer beim Startup leeren Liste fehlt.

Das entspricht dem bereits unter H83 beanstandeten Problem in `tests/review24.test.ts:529–549`.

**Fix:** Vor `plugin.setup()` steuerbare Session-Listen im Harness ergänzen und die tatsächlichen Get-Aufrufe protokollieren.

### D. W163 verwendet keine vom Produkt erkannte typisierte Session-Abwesenheit

**Dateien:** `tests/review25.test.ts:625–634`, `src/index.ts:162–185, 929–942, 1704–1706`

Der Test erzeugt:

```ts
Object.assign(new Error("K163 not found"), {
  status: 404,
});
```

Die produktive Not-found-Erkennung akzeptiert:

- ressourcenspezifische Tags;
- ressourcenspezifische Codes;
- bei HTTP 404 eine eindeutig mit `Session not found` beginnende Meldung.

`"K163 not found"` erfüllt keine dieser Anforderungen.

Dadurch wirft `readSessionInfoForOwnership()` einen normalen Fehler. Die Verarbeitung gelangt in den bereits vorher existierenden Catch-Zweig unter Zeilen 931–934.

Der neue W163-Zweig unter Zeilen 936–942 muss nicht ausgeführt werden.

**Fix:** Tatsächlich erkannten Fehler verwenden:

```ts
const notFound = Object.assign(
  new Error("Session not found"),
  {
    status: 404,
    _tag: "SessionNotFoundError",
  },
);
```

Zusätzlich eine positive Kontrolle mit leerer Liste und derselben bestätigten Get-Abwesenheit ergänzen.

### E. W161 verwendet einen manuell konstruierten Journalzustand

**Datei:** `tests/review25.test.ts:653–692`

Der Test enthält einen aussagekräftigen vollständigen Endzustand und überprüft den neuen Zeitstempel.

Die Journalstruktur wird jedoch manuell zusammengesetzt. Die unter W161 ausdrücklich verlangte Erfassung eines tatsächlich während eines regulären Save geschriebenen Vor-ID-Zwischenstands ist damit noch nicht erfolgt.

Der Test ist fachlich wertvoll. Die zusätzliche Integrationskontrolle bleibt sinnvoll.

---

## 🟡 H87 – H83 und H84 sind weiterhin nicht vollständig umgesetzt

Die identischen Blob-IDs der bisherigen Testdateien zeigen zugleich, dass die ausdrücklich geforderten Korrekturen in den vorhandenen Review-24-Tests nicht vorgenommen wurden.

Die neue Testdatei ergänzt einzelne Fälle, ersetzt aber nicht alle fehlenden Nachweise.

| Geforderter Nachweis | Stand |
|---|---|
| Bisherige 373 Tests erhalten | ✅ |
| K120 alter und neuer persistierter Zustand | ✅ |
| K120 ursprüngliche identische Signatur bei abweichender Session | ❌ |
| K121 wechselnde Listen bei Routine- und Lösch-Recovery | ✅ |
| K122 gleichzeitig vorhandene alte und neue Automation | ✅ |
| K123 Delete- und technischer Listenfehler | ✅ |
| K124 gezielter Fehler beim Eigentümer-Write der Wiederherstellungssession | ❌ |
| W161 vollständiger Endzustand einschließlich Zeitstempel | ✅ |
| W161 tatsächlich geschriebener Save-Zwischenstand | ❌ |
| W162 Speicherung von drei Kandidaten-IDs | ✅ |
| W162 tatsächlich leere Startup-Liste | ❌ |
| W163 tatsächlich typisierte Get-Abwesenheit | ❌ |
| H83 – K118 mit konsistenter aufgezeichneter, aber abweichender Host-ID | ❌ |
| H83 – W157 leere Session-Liste vor `plugin.setup()` | ❌ |
| H83 – W158 ursprünglicher offener Reparaturpfad | ❌ |
| H84 – W155 gezielt fehlgeschlagener Startup-Write von `agents.json` | ❌ |
| H84 – Entsprechende Teamvarianten der Session-Kandidatenprüfungen | ❌ |
| H84 – K117 zusätzlich bei `newChat` und Startup-Recovery | ❌ |
| H84 – Vollständige Eigentums- und Reparaturnachweise nach zwei Neustarts | ❌ |
| H84 – Direkte Delegationsbereinigung mit fehlerhafter Get-ID | ❌ |
| H84 – Tatsächliche Startup-Lösch-Recovery mit fehlerhafter Get-ID | ❌ |
| H84 – Destruktive Folge-RPCs bei den neuen offenen Reparaturfällen | ❌ |

Die acht neuen Tests enthalten überwiegend `save`, `newChat` und `list`. Die geforderte Prüfung abgelehnter destruktiver Folgeoperationen nach einem offenen Reparaturfall fehlt.

Auch der neue `restartFrom()`-Helfer unter `tests/review25.test.ts:69–103` reicht nur ausgewählte Optionen weiter. Vorbereitete Listen- und Get-Fehler werden über diesen Helfer derzeit nicht automatisch an den neuen Harness übertragen.

**Fix:** Die gezielte Steuerung der Host-Antworten vor dem Setup zentral im bestehenden Harness ergänzen. Anschließend die fehlenden Fehlerkombinationen mit konkreten Transaktions-, Eigentums- und Host-Nachweisen absichern.

---

## 🟡 H88 – Die Dokumentation beschreibt teilweise einen größeren Prüfungsumfang als vorhanden

**Dateien:** `README.md:131–135`, `PLAN.md:222–230`, `STATUS.md:30, 83–86, 201–210`

### Bestätigt

- Vierundzwanzigstreview ist vorhanden und gestagt.
- Das vorherige Ergebnis mit 373 Tests ist dokumentiert.
- Das Fünfundzwanzigstreview wird als ausstehend geführt.
- `STATUS.md` nennt korrekt 381 Tests in 28 Dateien.
- Acht neue Review-25-Tests sind vorhanden.
- `PLAN.md` verwendet weiterhin `[~]`.
- Die manuelle Desktop-Prüfung bleibt offen ausgewiesen.
- W107 bleibt offen ausgewiesen.
- Es wurde keine vorzeitige Bootstrap-Freigabe dokumentiert.

### Weiter einzuschränkende Aussagen

| Dokumentierte Aussage | Verbleibende Einschränkung |
|---|---|
| Vollständige Prüfung vor jeder neuen Baseline | K126, K127 |
| Keine Session-Löschung bei ungeklärter Automationsbearbeitung | K125, K128 |
| Durchgängiger Schutz vor Doppelanlage | K126 |
| Gezielte K124-Regression | H86 B |
| Vollständig konsistenter Wiederherstellungs-Endzustand | W167 |
| Mehrdeutige Kandidaten bei leerer Startup-Liste geprüft | H86 C |
| Typisierte Get-Abwesenheit geprüft | H86 D |
| H83–H85 umgesetzt und getestet | H86, H87 |

Insbesondere `STATUS.md:205` bezeichnet W163 ausdrücklich als Test mit typisierter Get-Abwesenheit. Der verwendete Fehler erfüllt den produktiven Not-found-Vertrag nicht.

**Fix:** Die nachgewiesenen Implementierungsänderungen, die tatsächlich ausgeführten Fehlerpfade und die ausstehenden Kontrollen einzeln dokumentieren.

---

# 9. Sicherheit, CI und Host-Integration

## 9.1 Quality-Chain und GitHub-CI

Die im vorherigen Review kontrollierten Dateien sind im aktuellen Index unverändert:

| Datei | Blob |
|---|---|
| `.github/workflows/ci.yml` | `571f663b16c3` |
| `package.json` | `e422edfc52d5` |
| `package-lock.json` | `d43cb0ecf812` |
| `.gitleaks.toml` | `84b374bfdaed` |
| `scripts/githooks/pre-commit` | `5417a5f16928` |
| `scripts/check-staged-whitespace.mjs` | `0bd583a2feac` |
| `AGENTS.md` | `fac6e39a7ca0` |

Die vorgesehene lokale Quality-Chain wurde erfolgreich ausgeführt.

Die CI-Konfiguration enthält weiterhin die vorgesehenen Prüfungen für Lint, TypeScript, Tests, Produktionsabhängigkeiten und Gitleaks.

Ein tatsächlicher GitHub-Lauf kann erst nach dem Bootstrap-Push bestätigt werden.

## 9.2 Berechtigungen und unveränderte Komponenten

Gegenüber dem Vierundzwanzigstreview unverändert sind unter anderem:

- `src/permissions.ts`;
- `src/shell-policy.ts`;
- `src/rpc.ts`;
- `src/types.ts`;
- `gui/init.ts`;
- `plugin.toml`;
- die bisherigen GUI- und Permission-Tests.

Für diese Komponenten ist keine neue Änderung im aktuellen Nachreview-Stand erkennbar.

## 9.3 W107 – Tatsächliche Read/Grep-Semantik

**Status: weiterhin offen.**

Die automatisierten Rechteprüfungen bestehen.

Die Wirksamkeit der Secret-Matcher im tatsächlichen OpenCode-Host ist durch dieses Review weiterhin nicht unabhängig bestätigt.

Das betrifft insbesondere:

- Read-Zugriffe auf geschützte Dateien;
- Grep-Zugriffe mit verschachtelten Pfaden;
- relevante Env-Dateivarianten;
- die tatsächliche Auswertung der Regeln in beiden restriktiven Presets.

Die endgültige Bestätigung dieser Host-Eigenschaften bleibt erforderlich.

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

Der tatsächliche Automationsmarker-Roundtrip und das Verhalten bei wechselnder Ressourcensicht im laufenden Host wurden ebenfalls nicht unabhängig verifiziert.

---

# 10. Checkliste für das Sechsundzwanzigstreview

## Priorität 1 – Kritische Korrekturen

- [ ] **K125:** Bereits beobachtete ursprüngliche Automationen über sämtliche Listen eines abwesenden Löschabgleichs berücksichtigen.
- [ ] **K125:** `[A] → []` ohne eigenen bestätigten Löschaufruf vor Session- und Sicherungsbereinigung zurückstellen.
- [ ] **K126:** Bestätigte Ersatzidentitäten von der Vorprüfung an die Ausführungsphase und Baseline-Prüfung weiterreichen.
- [ ] **K126:** `[B] → [] → []` und Wiederauftauchen der ursprünglichen A vor der Neuanlage testen.
- [ ] **K127:** Technische Fehler bei der Überprüfung eines vorherigen Automationsversuchs strukturiert als ungeklärten Zustand behandeln.
- [ ] **K127:** Bei fehlgeschlagener Baseline-Prüfung aktive Routinenkonfiguration, Journal und Herkunftsnachweise erhalten.
- [ ] **K128:** Verlorene Create-Antwort mit unmittelbar leerer Liste vor Session-Kompensation absichern.
- [ ] **K128:** Bestehenden Agenten, neuen Agenten und `newChat` mit später sichtbarer Automation und erhaltener Zielsession testen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W164 – Rückkehr zu einer unveränderten ursprünglichen Automation ohne widersprüchliche Wiederherstellungs-ID und Markerrolle.
- [ ] W165 – Unbenutzte Wiederherstellungssession bei einem Konflikt des vorherigen Automationsversuchs bereinigen.
- [ ] W166 – List/Get-Widersprüche auch bei unmittelbarer Agenten- und Team-Erstellung vollständig erhalten.
- [ ] W167 – `finalState` bei der Wiederherstellung einer alten Routine konsistent aktualisieren und gegen Abbruch absichern.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] Alle bisherigen 381 Tests erhalten.
- [ ] H86 – K120 mit identischer Routinenkonfiguration und ausschließlich abweichender Zielsession ergänzen.
- [ ] H86 – K124 gezielt auf die zweite, tatsächlich erzeugte Wiederherstellungssession begrenzen.
- [ ] H86 – Leere Session-Liste vor `plugin.setup()` installieren.
- [ ] H86 – W163 mit tatsächlich erkanntem `SessionNotFoundError` prüfen.
- [ ] H86 – W161 mit einem aus dem regulären Save erfassten Journalzustand ergänzen.
- [ ] H87 – K118 mit intern konsistenter aufgezeichneter, jedoch abweichender Host-ID isolieren.
- [ ] H87 – W158 mit dem ursprünglichen offenen Session-Reparaturpfad absichern.
- [ ] H87 – W155 mit gezielt fehlgeschlagenem Startup-Write von `agents.json` prüfen.
- [ ] H87 – Entsprechende Teamvarianten ergänzen.
- [ ] H87 – K117 zusätzlich bei `newChat` und Startup-Recovery absichern.
- [ ] H87 – Konkrete Eigentums-, Reparatur- und Transaktions-IDs nach zwei Neustarts prüfen.
- [ ] H87 – Delegationsbereinigung und Startup-Lösch-Recovery mit fehlerhaften Get-IDs ergänzen.
- [ ] H87 – Destruktive Folge-RPCs und ausbleibende Host-Mutationen kontrollieren.
- [ ] H88 – README, PLAN und STATUS aktualisieren.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check, Audit und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-23-fuenfundzwanzigstreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Freigabeentscheidung

| Gate | Ergebnis |
|---|---|
| Vollständig gestagter Bootstrap-Stand | ✅ |
| Quality-Chain | ✅ |
| 381 Tests | ✅ |
| Bisherige 373 Tests unverändert erhalten | ✅ |
| Projekt-Whitespace-Prüfung | ✅ |
| Allgemeiner Git-Whitespace-Check | 🟡 Gemeldet |
| Audit | 🟡 Gemeldet |
| Beide lokalen Gitleaks-Scans | 🟡 Gemeldet |
| K120 rollenspezifische Validierung | ✅ |
| K122 gleichzeitige alte und neue Automation | ✅ |
| Vollständiger Schutz gegen Doppelanlagen | ❌ |
| Vollständiger Schutz destruktiver Recovery-Schritte | ❌ |
| Vollständige angeforderte Regressionstests | ❌ |
| Read/Grep-Host-Prüfung | ⚪ Offen |
| Vollständiger Desktop-Klicktest | ⚪ Offen |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

Die wesentlichen Freigabeblocker sind:

1. **K125:** Session- und Sicherungsverlust trotz zuvor bestätigter, weiterhin möglicher aktiver Automation.
2. **K126:** Doppelanlage nach Verlust einer bereits bestätigten Ersatzbeobachtung.
3. **K127:** Dauerhafte Deaktivierung einer alten Routine nach technisch fehlgeschlagener Baseline-Prüfung.
4. **K128:** Entfernung der Zielsession einer tatsächlich erzeugten Automation nach verlorener Create-Antwort.

**Gesamturteil: Nachreview erforderlich.**

Für die nächste Korrekturrunde empfehle ich insbesondere, die Beobachtungen sämtlicher Automationslisten eines Wiederherstellungsvorgangs gemeinsam zu verwalten. Mehrere der aktuellen Fehler entstehen dadurch, dass einzelne Phasen ihre jeweils eigene Host-Sicht auswerten und frühere Erkenntnisse verlieren.

Die Bootstrap-Ausnahme für `main` sollte bis zur Behebung und unabhängigen Nachprüfung der kritischen und wichtigen Findings ungenutzt bleiben.

Ich habe keine Repository-Dateien verändert, keinen Commit erstellt, nichts gepusht und Gitleaks nicht ausgeführt.
