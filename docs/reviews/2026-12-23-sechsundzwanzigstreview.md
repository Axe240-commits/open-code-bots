# Sechsundzwanzigstreview – OpenCode Bots

**Prüfstand:** 23.12.2026
**Abschluss:** 24.12.2026
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main`, noch kein Commit
**Vergleichsbasis:** `docs/reviews/2026-12-23-fuenfundzwanzigstreview.md`
**Geprüfter Stand:** 106 gestagte Dateien, 72.962 hinzugefügte Zeilen

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Quality-Chain ist grün. Alle 387 Tests in 29 Dateien bestehen. Die konkreten Fehlerfolgen aus den neuen K125-, K126-, K127-, K128- und W164-Tests sind durch die Implementierung wesentlich besser abgesichert.

Vier kritische Fehlerabläufe bleiben jedoch bestehen. Sie betreffen die vollständige Berücksichtigung wechselnder Automationslisten, die Wiederherstellung nach technischen Fehlern und die Bereinigung von Sessions bei unbestätigten Automationsanlagen.

Zusätzlich wurde eine bestehende Regressionstestdatei verändert. Der bisherige K113-Test prüft die ursprünglich dokumentierte Kombination mit fehlgeschlagenem Baseline-Abruf nicht mehr.

| Schweregrad | Anzahl | Findings |
|---|---:|---|
| 🔴 Kritisch | 4 | K129–K132 |
| 🟠 Warnung | 4 | W168–W171 |
| 🟡 Hinweis | 3 | H89–H91 |
| Offene Host-Prüfung | 1 | W107 |

Die vorhandenen Tests habe ich unabhängig ausgeführt. Die nachfolgend beschriebenen zusätzlichen Fehlerabläufe sind **statisch anhand des aktuellen Codes nachvollzogen**. Ich habe dafür keine neuen Testdateien angelegt.

---

## 2. Prüfgrundlage und Verifikation

### 2.1 Git-Stand

| Prüfung | Ergebnis |
|---|---|
| Git-Repository | ✅ Bestätigt |
| Branch | ✅ `main` |
| Commit-Historie | ✅ Noch keine Commits |
| Gestagte Dateien | ✅ 106 |
| Hinzugefügte Zeilen | ✅ 72.962 |
| Ungestagte Änderungen | ✅ Keine |
| Unversionierte Dateien | ✅ Keine angezeigt |
| Fünfundzwanzigstreview gestagt | ✅ Vorhanden |
| `tests/review26.test.ts` gestagt | ✅ Vorhanden |

Den Git-Stand habe ich nach Abschluss der fachlichen Prüfung erneut kontrolliert.

### 2.2 Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen folgende verkürzte Git-Blob-IDs zur Identifikation:

| Datei | Index-Blob |
|---|---|
| `src/index.ts` | `b4ef3ac8ad79` |
| `tests/review26.test.ts` | `9f52b4a72c6f` |
| `tests/review25.test.ts` | `c490036e050c` |
| `tests/review24.test.ts` | `c05aa67c3547` |
| `tests/review23.test.ts` | `f37082a17c75` |
| `tests/harness.ts` | `ab51a6750712` |
| `README.md` | `50a5f0933857` |
| `PLAN.md` | `391b88d74345` |
| `STATUS.md` | `2411b86b630a` |
| Fünfundzwanzigstreview | `93feaafee3ad` |

Gegenüber dem Fünfundzwanzigstreview fällt insbesondere folgende Änderung auf:

| Datei | Vorher | Jetzt |
|---|---|---|
| `src/index.ts` | `c8473d199cfd` | `b4ef3ac8ad79` |
| `tests/review23.test.ts` | `2764ff76f080` | `f37082a17c75` |

Die Änderung an `tests/review23.test.ts` ist für die Bewertung des Testerhalts relevant. Siehe W171.

### 2.3 Unabhängig ausgeführte Quality-Chain

Ausgeführt:

```bash
npm run check
```

Ergebnis:

```text
Test Files  29 passed (29)
     Tests  387 passed (387)
  Duration  6.25s
```

Zusätzlich habe ich einen zweiten vollständigen Vitest-Lauf mit detaillierter Ausgabe durchgeführt:

```bash
npx vitest run --reporter=default
```

```text
Test Files  29 passed (29)
     Tests  387 passed (387)
  Duration  5.36s
```

| Prüfung | Ergebnis |
|---|---|
| Oxlint `src tests gui` | ✅ Erfolgreich, keine Warnungen ausgegeben |
| TypeScript Server und Tests | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Erster Vitest-Lauf | ✅ 387/387 |
| Zweiter Vitest-Lauf | ✅ 387/387 |
| Testdateien | ✅ 29/29 |
| Review-26-Tests | ✅ 6/6 |
| Suche nach deaktivierten oder exklusiven Tests | ✅ Keine entsprechenden Deklarationen gefunden |

### 2.4 Whitespace-Prüfung

Unabhängig ausgeführt:

```bash
npm run check:whitespace
```

Ergebnis:

```text
Staged whitespace check passed for 106 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

**Bestätigt:** Alle 106 gestagten Textdateien bestehen den projektspezifischen Whitespace-Check.

### 2.5 Eingeschränkte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `git diff --staged --check` | Vom Hauptagenten als sauber gemeldet; eigener Aufruf abgewiesen |
| `npm audit --omit=dev --audit-level=high` | Exit 0 gemeldet; eigener Aufruf abgewiesen |
| Lokaler Gitleaks-Scan 1 | Laut Auftraggeber ohne Funde |
| Lokaler Gitleaks-Scan 2 | Laut Auftraggeber ohne Funde |
| Gitleaks-Rohprotokoll | Zugriff auf `/tmp/open-code-bots-review-27.raw.txt` verweigert |
| Historischer Git-Blob-Diff | Durch Berechtigungsprofil abgewiesen |
| GitHub-CI | Vor dem Bootstrap-Push noch ausstehend |
| Panel nach Reload | Laut Auftraggeber sichtbar |
| Vollständiger Desktop-Klicktest | Offen |
| Tatsächliche Read/Grep-Host-Semantik | Offen |

Gitleaks habe ich entsprechend der ausdrücklichen Vorgabe **nicht selbst ausgeführt**.

Die gemeldeten Audit-, Git-Whitespace- und Gitleaks-Ergebnisse konnte ich nicht unabhängig bestätigen.

---

## 3. Erhalt der bisherigen 381 Tests

### 3.1 Testzahlen

| Stand | Tests | Dateien |
|---|---:|---:|
| Vierundzwanzigstreview | 373 | 27 |
| Fünfundzwanzigstreview | 381 | 28 |
| Sechsundzwanzigstreview | **387** | **29** |
| Veränderung | **+6** | **+1** |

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
| GUI | 20 |
| Sonstige Tests | 40 |
| **Gesamt** | **387** |

### 3.2 Inhaltlicher Testerhalt

Die bisherigen 28 Testdateien sind weiterhin vorhanden und enthalten zusammen 381 bestandene Tests.

Eine vollständige Bestätigung unveränderter Testinhalte kann ich jedoch nicht geben:

- `tests/review23.test.ts` hat eine andere Blob-ID.
- Der K113-Test enthält eine veränderte Fehler-Injektion.
- Die bisher dokumentierte Baseline-Fehlerkombination ist dort entfallen.
- Der direkte historische Blob-Diff wurde abgewiesen.

**Bewertung:** Der zahlenmäßige Erhalt der bisherigen 381 Tests ist bestätigt. Der vollständige inhaltliche Erhalt der bisherigen Regressionen ist eingeschränkt.

---

## 4. Ergebnis der Nachprüfung

| Finding | Bewertung | Ergebnis |
|---|---|---|
| K125 | 🟠 Teilweise bestätigt | `[A] → []` zwischen Vorprüfung und Ausführung wird erkannt. Weitere Listen umgehen die neue Beobachtungsverwaltung. K129. |
| K126 | 🟠 Teilweise bestätigt | `[B] → []` wird erkannt. Die neue Baseline berücksichtigt das Wiederauftauchen der ursprünglichen A weiterhin unzureichend. K130. |
| K127 | 🟠 Teilweise bestätigt | Technischer Baseline-Fehler bei vorhandenem Marker wird strukturiert behandelt. Ohne vorherigen Marker kann eine aktive Routine weiterhin deaktiviert werden. K131. |
| K128 | 🟠 Teilweise bestätigt | Die getestete verlorene Antwort wird erkannt. Weitere technische und unbrauchbare Create-Antworten erreichen den gewöhnlichen Rollback. K132. |
| W164 | 🟢 Konkreter Fehler behoben | Rückkehr zur weiterhin gültigen ursprünglichen Automation entfernt die widersprüchliche Herkunftszuordnung. |
| W165 | 🟢 Implementierung bestätigt | Die Prüfung des früheren Automationsversuchs erfolgt vor der Session-Anlage. Gezielter eigener Regressionstest fehlt. |
| W166 | 🟢 Implementierung bestätigt | Agenten- und Team-Pfad speichern gelistete, per Get fehlende Kandidaten. Der neue Test erreicht den angekündigten Zweig nicht. |
| W167 | 🟠 Teilweise bestätigt | Mehrere Restore-Pfade entfernen `finalState`. Andere Zwischenstände und der Umgang mit `incompleteConfig` bleiben problematisch. W168. |
| H86 | 🔴 Weiterhin offen | Die ausdrücklich verlangten älteren Testkorrekturen fehlen. Der neue W166-Test wiederholt den W163-Injektionsfehler. |
| H87 | 🔴 Weiterhin offen | Team-, Startup-, Eigentums-, Delegations- und RPC-Nachweise fehlen weiterhin in den geforderten Kombinationen. |
| H88 | 🟠 Teilweise bestätigt | Reviewstatus und Testzahl in STATUS stimmen. Einzelne dokumentierte Testgarantien bleiben zu weitgehend. |
| W107 | ⚪ Offen | Tatsächliche Host-Semantik weiterhin ungeprüft. |

---

## 5. Bestätigte Verbesserungen

### 5.1 K125/K126 – Gemeinsamer Beobachtungszustand

**Datei:** `src/index.ts:2832–2850`

Die neue Struktur ist vorhanden:

```ts
type DeletionObservationState = {
  seen: Set<string>;
  lost: Set<string>;
  deleted: Set<string>;
};
```

Der neue Abgleich erkennt das Verschwinden bereits beobachteter Automationen:

```ts
for (const id of observation.seen) {
  if (!live.has(id) && !observation.deleted.has(id)) {
    observation.lost.add(id);
  }
}
```

Die Übergabe erfolgt für vorhandene und abwesende Agenten:

| Pfad | Zeilen |
|---|---|
| Vorprüfung vorhandener Agent | `2918–2922` |
| Vorprüfung abwesender Agent | `3127–3137` |
| Ausführungsprüfung | `3340–3348` |
| Registrierung eigener Löschung | `3388–3391` |
| Gemeinsamer Zustand bei abwesendem Agenten | `4283–4305` |
| Gemeinsamer Zustand bei vorhandenem Agenten | `4323–4332` |

Die neuen Tests unter `tests/review26.test.ts:155–276` prüfen die konkreten Listenfolgen `[A] → []` und `[B] → []`.

Beide bestehen.

### 5.2 K127 – Technischer Baseline-Fehler bei vorhandenem früherem Versuch

**Datei:** `src/index.ts:8219–8231`

Ein fehlgeschlagener Abruf wird bei vorhandenem Marker oder vorhandener Baseline als unbekannter Automationsausgang weitergereicht:

```ts
unknown.automationOutcomeUnknown = true;
throw unknown;
```

Die vorhandene Startup-Behandlung unter `src/index.ts:6437–6447` hält die aktive Konfiguration und das Journal offen.

Der Test unter `tests/review26.test.ts:278–332` kontrolliert:

- die aktive alte Routine;
- ihren ursprünglichen Prompt;
- den ursprünglichen Marker;
- die ursprüngliche Baseline;
- das Ausbleiben einer unmittelbaren Neuanlage.

Der konkrete K127-Fehler mit vorhandenem Herkunftsnachweis ist damit behoben.

### 5.3 K128 – Erkennung der getesteten verlorenen Create-Antwort

**Dateien:** `src/index.ts:7635–7644, 7748–7753, 8818–8838, 10256–10277`

Die Fehlermeldung:

```text
Automation create response lost after create
```

wird durch `isUnconfirmedAutomationCreateError()` erkannt.

Die Create-Funktion erzeugt daraufhin einen strukturierten unbekannten Automationsausgang.

Die reguläre Save- und `newChat`-Behandlung verfügt über entsprechende Schutzpfade.

Der Test unter `tests/review26.test.ts:334–373` erzeugt tatsächlich eine Automation, verwirft die Antwort und liefert anschließend eine leere Liste. Er prüft die erhaltene neue Session und das vorhandene Routine-Journal.

Dieser konkrete Ablauf ist abgesichert.

### 5.4 W164 – Rückkehr zur ursprünglichen Automation

**Datei:** `src/index.ts:6487–6504`

Bei einer bereits vorhandenen ursprünglichen Automation werden die Informationen des fehlgeschlagenen neuen Versuchs entfernt:

```ts
if (!restoredFresh) {
  delete journal.baselineAutomationIDs;
  delete journal.automationCreateMarker;
}
delete journal.finalState;
```

Dadurch muss die ursprüngliche Automation A den Marker eines anderen Erstellungsversuchs nicht mehr erfüllen.

Der Test unter `tests/review26.test.ts:375–430` bestätigt:

- A bleibt vorhanden;
- keine zusätzliche Automation wird erzeugt;
- die alte Routine bleibt aktiv;
- das Journal wird abgeschlossen;
- der Zustand bleibt nach einem Neustart stabil.

**W164 ist für den ursprünglichen Fehlerablauf bestätigt.**

### 5.5 W165 – Reihenfolge vor der Wiederherstellungssession

**Datei:** `src/index.ts:8219–8266`

Die Reihenfolge lautet jetzt:

1. vollständige Automationsliste abrufen;
2. früheren Versuch klassifizieren;
3. Konflikte ausschließen;
4. Baseline und Marker vorbereiten;
5. `ensureSession(temp, false)` aufrufen;
6. tatsächliche Session journalisieren;
7. Automation anlegen.

Damit entsteht bei einem bereits festgestellten Konflikt des vorherigen Versuchs keine unnötige Wiederherstellungssession.

### 5.6 W166 – Unmittelbarer List/Get-Widerspruch

**Datei:** `src/index.ts:7280–7289, 8008–8017`

Die gewünschte Bedingung ist in beiden Erstellungswegen vorhanden:

```ts
verdict === "unknown" ||
(verdict === "missing" && candidate === lookupID)
```

`recordUnknownSessionCandidate()` unter `src/index.ts:745–757` ergänzt die Kandidaten-ID und setzt den Konfliktstatus.

Die Implementierung für den konkreten W166-Fall ist vorhanden. Die Qualität des neuen Regressionstests wird unter H89 bewertet.

---

# 6. Kritische Findings

## 🔴 K129 – Die erste und letzte Automationsliste eines Löschabgleichs umgehen den neuen Beobachtungszustand

**Bezug:** K125, K119
**Datei:** `src/index.ts:2838–2850, 3132–3144, 3340–3348, 3397–3414, 4146–4231, 4283–4305`

### Problem

`recordDeletionAutomations()` wird bei der Vorprüfung und bei der Ausführung aufgerufen.

Zwei weitere relevante Listen werden weiterhin außerhalb dieses Zustands verarbeitet:

```ts
if (
  await absentDeletionHasUnresolvedReplacement(
    intent,
    observedReplacement,
  )
) continue;
```

Dieser erste Abruf steht unter Zeile 4294.

Unmittelbar vor der Session-Bereinigung folgt unter Zeile 3409 ein weiterer eigenständiger Abruf derselben Funktion.

`absentDeletionHasUnresolvedReplacement()` erhält ausschließlich den separaten Ersatzkonfliktzustand. Die vollständige Liste wird dort unter Zeile 4221 gelesen, aber nicht an `recordDeletionAutomations()` weitergereicht.

### Konkreter Fehlerablauf

Ausgangspunkt ist ein abwesender Agent mit:

- ursprünglicher Automation A für S1;
- geplantem Löschschritt für A;
- geplantem Löschschritt für S1;
- journalisiertem Ersatzversuch für eine andere Session S2;
- keinem tatsächlich vorhandenen Ersatz.

Der Host liefert:

| Abruf | Ergebnis |
|---|---|
| Erste Ersatzprüfung | `[A]` |
| Vorprüfung | `[]` |
| Ausführung | `[]` |
| Letzte Ersatzprüfung | `[A]` |

1. Die erste Prüfung sieht A.
2. A gehört zur ursprünglichen Routine auf S1. Der Ersatz-Snapshot beschreibt S2.
3. `absentReplacementEvidence()` erkennt daher keinen Ersatztreffer.
4. Die erste Sichtung von A gelangt nicht in `observation.seen`.
5. Vorprüfung und Ausführung sehen jeweils eine leere Liste.
6. Unter Zeile 3398 wird der Löschschritt für A ohne eigenen Löschaufruf auf `confirmed` gesetzt.
7. Die abschließende Prüfung sieht A erneut, prüft aber wiederum nur Ersatznachweise.
8. S1 wird unter Zeile 3216 entfernt.
9. `clearDeletionIntent()` kann anschließend Sicherung und Journal unter Zeilen 1944–1946 löschen.

Die ursprüngliche aktive Automation A kann damit ohne Zielsession und ohne Reparaturjournal zurückbleiben.

### Weitere Variante

Auch folgende Sequenz muss abgesichert werden:

```text
[] → [] → [] → [A]
```

Hier wird die ursprüngliche Automation erstmals unmittelbar vor der destruktiven Session-Bereinigung sichtbar.

Die aktuelle abschließende Prüfung berücksichtigt ihre ursprüngliche Rolle weiterhin nicht.

### Fix

- `DeletionObservationState` an sämtliche globalen Automationslisten desselben Vorgangs übergeben.
- Die erste und letzte Ersatzprüfung in diese Verarbeitung integrieren.
- Bei der abschließenden Prüfung auch sämtliche ursprünglichen Automationslöschschritte berücksichtigen.
- Eine wieder sichtbare, bereits als gelöscht behandelte ID als Widerspruch einstufen.
- Vor der Session-Bereinigung den gesamten relevanten Automationszustand gemeinsam bestätigen.

### Regressionstests

- `[A] → [] → [] → [A]`;
- `[] → [] → [] → [A]`;
- unterschiedliche ursprüngliche und vorgesehene Ersatzsession;
- tatsächlich bestätigte eigene Löschung als Positivkontrolle.

Bei einem Widerspruch müssen Session, Automation, Journal und Sicherung erhalten bleiben.

---

## 🔴 K130 – Eine bei der neuen Baseline wieder sichtbare ursprüngliche Automation kann weiterhin zu einer Doppelanlage führen

**Bezug:** K126, K121
**Datei:** `src/index.ts:2923–2955, 3350–3380, 3557–3595, 3631–3664, 6388–6418, 7571–7615, 8219–8269`

### Problem

Der neue Beobachtungszustand endet vor der Baseline-Prüfung in `recreateOldRoutineAutomation()`.

Diese Funktion erhält weiterhin lediglich:

```ts
priorAttempt?: PriorAutomationAttempt
```

Die ursprüngliche Automationsidentität und der Beobachtungszustand des Löschvorgangs sind darin nicht eigenständig enthalten.

Zusätzlich läuft die Klassifikation nur bei:

```ts
if (
  priorAttempt &&
  (priorAttempt.marker || Array.isArray(priorAttempt.baselineIDs))
)
```

Eine ursprünglich vorhandene Automation kann damit unmittelbar vor der Anlage wieder sichtbar werden, ohne die Neuanlage zu stoppen.

### Fehlerablauf A – Lösch-Recovery ohne bisherigen Ersatzversuch

Ein vorhandener Agent besitzt eine aktive alte Automation A.

Das Löschjournal enthält einen geplanten Löschschritt für A. Ein Ersatzversuch wurde bisher nicht begonnen.

Die Host-Listen liefern:

```text
Vorprüfung:                []
Ausführung:                []
Baseline der Wiederanlage: [A]
```

1. Vorprüfung und Ausführung behandeln A als fehlend.
2. Der Ausführungsabschnitt setzt den Löschschritt auf `confirmed`.
3. Die Wiederherstellung wird erforderlich.
4. Die frische Liste enthält A.
5. Ohne vorherigen Marker oder vorherige Baseline wird die zusätzliche Klassifikation übersprungen.
6. A gelangt in die neue Baseline.
7. Eine weitere Automation C wird für die alte Routine erzeugt.
8. Die spätere Create-Prüfung schließt A als Baseline-Ressource aus.

A und C können gleichzeitig aktiv sein.

### Fehlerablauf B – Startup-Routine-Recovery mit vorhandener Baseline

Auch der neue K127-Aufbau eignet sich für eine Variante:

```ts
baselineAutomationIDs: [oldAuto]
```

Die Host-Antworten lauten:

```text
Erste Recovery-Liste: []
Neue Baseline:        [A]
```

`classifyMarkerAutomations()` entfernt unter Zeilen 7585–7589 zunächst sämtliche IDs der vorherigen Baseline.

Die ursprüngliche A wird dadurch ausgefiltert. Ihre Wiederkehr wird bei der Entscheidung über eine erneute Wiederherstellung nicht berücksichtigt.

### Fix

Vor jeder Wiederherstellungsanlage zusätzlich die ursprüngliche Automationsidentität prüfen:

- ursprüngliche ID aus dem alten Routine-Snapshot;
- ursprüngliche Zielsession;
- aktuelle Journalrolle;
- bisher beobachtete Ersatzidentitäten;
- bestätigte und ungeklärte Löschungen.

Eine wieder sichtbare ursprüngliche Automation muss die Neuanlage stoppen, bis ihre Identität und der bestehende Routinenzustand geklärt sind.

Die Prüfung muss auch ohne vorherigen Marker stattfinden.

### Regressionstests

- Lösch-Recovery `[] → [] → [A]` ohne vorherigen Ersatzversuch;
- Routine-Recovery `[] → [A]` mit A in der bisherigen Baseline;
- A mit veränderter Signatur;
- A mit abweichender Session;
- ursprüngliche A und eigene neue B gleichzeitig sichtbar;
- positive Kontrolle bei konsistent bestätigter Abwesenheit.

**Dieser Punkt war bereits ausdrücklich Bestandteil der Checkliste des Fünfundzwanzigstreviews unter Zeile 1088.**

---

## 🔴 K131 – Zwei technische Baseline-Fehler können die aktive alte Routine weiterhin dauerhaft deaktivieren

**Bezug:** K127
**Datei:** `src/index.ts:8219–8231, 8342–8361, 8716–8725, 8759–8778, 8859–8883, 8918–8945, 10131–10136, 10215–10238`

### Problem

Die neue Behandlung eines technischen Baseline-Fehlers verlangt einen bereits vorbereiteten Marker oder eine bereits vorhandene Baseline:

```ts
if (
  priorAttempt &&
  (priorAttempt.marker || Array.isArray(priorAttempt.baselineIDs))
) {
  // automationOutcomeUnknown
}

throw error;
```

Scheitert bereits der erste Baseline-Abruf nach Entfernung der alten Automation, können beide Felder fehlen.

### Konkreter Fehlerablauf

1. Agent besitzt eine aktive alte Routine mit Automation A.
2. Die Änderung der Routine wird gestartet.
3. A wird unter Zeile 8725 erfolgreich entfernt.
4. Der erste Baseline-Abruf unter Zeile 8764 schlägt technisch fehl.
5. Weder Marker noch Baseline werden gesetzt.
6. Der Rollback versucht die Wiederherstellung der alten Routine.
7. Der erneute Baseline-Abruf unter Zeile 8221 schlägt ebenfalls technisch fehl.
8. Die Bedingung unter Zeile 8223 greift mangels Marker und Baseline nicht.
9. Der gewöhnliche Fehler erreicht den Restore-Catch.
10. `journalFailure` bleibt leer.
11. `restoreErrorCode` ist kein offener Session-Reparaturfall.
12. Unter Zeilen 8919–8923 wird eine deaktivierte Routine erzeugt.
13. `persist()` und `clearTx()` können unter Zeilen 8942–8943 erfolgreich abgeschlossen werden.

Die ursprünglich aktive Routine ist anschließend dauerhaft deaktiviert. Der technische Ausfall der Listenabfrage hat dafür ausgereicht.

Der entsprechende `newChat`-Pfad enthält dieselbe Kombination.

### Fix

Technische Fehler während einer erforderlichen Wiederherstellung müssen unabhängig von vorhandenen Markerinformationen als ungeklärter Wiederherstellungszustand weitergereicht werden.

Dabei sind fachlich unterschiedliche Fälle zu unterscheiden:

- vorherige Automationsanlage unbestätigt;
- Wiederherstellung wegen nicht erreichbarer Liste blockiert;
- bestätigte fachliche Ablehnung einer Wiederherstellung.

Ein ausgefallener Listenabruf darf keine dauerhafte Deaktivierung und keinen Journalabschluss auslösen.

### Regressionstest

Die Liste zunächst für die Vorprüfungen erfolgreich beantworten. Nach der wirklichen Löschung von A:

- ersten Baseline-Abruf scheitern lassen;
- zweiten Baseline-Abruf scheitern lassen;
- Neustart bei wieder erreichbarem Host durchführen.

Prüfen:

- alte Routine bleibt aktiviert;
- ursprüngliche Konfiguration bleibt erhalten;
- Routine-Journal bleibt vorhanden;
- keine unkontrollierte Neuanlage;
- erfolgreiche Wiederherstellung oder eindeutig sichtbarer Reparaturfall beim nächsten Abgleich.

Zusätzlich denselben Ablauf für `newChat` prüfen.

---

## 🔴 K132 – Die Erkennung verlorener Automationsantworten hängt von einer unvollständigen Fehlermeldungsliste ab

**Bezug:** K128
**Datei:** `src/index.ts:7635–7644, 7677–7709, 7747–7759, 8816–8838, 8859–8862, 8953–8960, 10254–10277, 10306–10307`

### Problem

`isUnconfirmedAutomationCreateError()` erkennt technische Unsicherheit hauptsächlich anhand einer regulären Expression:

```ts
/response lost|antwort verloren|timeout|timed out|econn|network|socket|fetch failed|aborted|unavailable/i
```

Der Statuscode allein führt bei einem Serverfehler nicht zu einer Einstufung als unbekannter Ausgang.

Beispielsweise wird folgender Fehler nicht erkannt:

```ts
Object.assign(new Error("Bad Gateway"), {
  status: 502,
})
```

Weitere nicht erfasste Beispiele sind:

```ts
new Error("Internal Server Error")
new Error("Unexpected end of JSON input")
new Error("Connection closed")
```

Auch ein Fehlerobjekt mit ausschließlich strukturiertem Fehlercode kann an der textbasierten Prüfung vorbeilaufen.

### Konkreter Fehlerablauf

Der vorhandene K128-Test lässt sich unmittelbar erweitern:

```ts
h.ctx.experimental.automation.create = async (payload: any) => {
  await originalCreate(payload);

  throw Object.assign(new Error("Bad Gateway"), {
    status: 502,
  });
};
```

Anschließend liefert der Host einmalig eine leere Automationsliste.

1. Der Host hat Automation B für S2 tatsächlich erzeugt.
2. Die Create-Antwort kann nicht bestätigt werden.
3. Die unmittelbar folgende Liste ist leer.
4. Der Fehlertext enthält keinen Treffer der neuen Expression.
5. `isUnconfirmedAutomationCreateError()` liefert `false`.
6. Unter Zeile 7752 wird der gewöhnliche ursprüngliche Fehler geworfen.
7. Der Save-Rollback entfernt S2 unter Zeile 8861.
8. `newChat` entfernt S2 entsprechend unter Zeile 10306.
9. Eine spätere Wiederherstellungsprüfung kann B zwar erkennen, aber die Zielsession ist bereits entfernt.

Bei einem neu angelegten Agenten ohne alte Routine kann zusätzlich unter Zeile 8956 das Journal abgeschlossen werden.

### Zweite Variante – Unbrauchbare Create-Antwort

Die Create-Funktion behandelt auch folgende Situation als gewöhnlichen Fehler:

```ts
if (responseIdProblem) throw new Error(responseIdProblem);
```

Hat der Host die Automation erzeugt, aber eine fehlerhafte ID-Antwort geliefert, während die unmittelbar folgende Liste leer bleibt, ist die tatsächliche Anlage ebenfalls ungeklärt.

### Fix

Die Behandlung sollte auf einer ausdrücklichen Liste vertraglich bestätigter Ablehnungen beruhen.

Für alle übrigen Fehler nach einem begonnenen Create-Aufruf:

- unbekannten Ausgang annehmen;
- Marker und Zielsession schützen;
- Journal offen halten;
- erneute Anlage verhindern;
- spätere Verifikation ermöglichen.

Strukturierte Statuscodes, Fehlercodes und verschachtelte Fehlerursachen sollten berücksichtigt werden. Ein nicht erkannter Meldungstext darf die Session-Löschung nicht freigeben.

### Regressionstests

| Variante | Erwartung |
|---|---|
| `502 Bad Gateway` nach tatsächlicher Anlage | Session und Journal erhalten |
| `500 Internal Server Error` | Unbestätigter Ausgang |
| Fehler mit ausschließlich `code` | Unbestätigter Ausgang |
| Fehler beim Parsen der Antwort | Unbestätigter Ausgang |
| Ungültige Antwort-ID und leere Liste | Session und Journal erhalten |
| Bestätigte fachliche Ablehnung ohne Anlage | Kontrollierter Rollback |

Diese Varianten sind jeweils für bestehenden Agenten, neuen Agenten und `newChat` erforderlich.

---

# 7. Warnungen

## 🟠 W168 – Wiederherstellungen mit geänderter übriger Konfiguration können nach erfolgreicher Persistierung dauerhaft blockiert bleiben

**Bezug:** W167
**Datei:** `src/index.ts:4877, 5873–5969, 6388–6405, 8315–8328, 8363–8372, 8630–8669, 8888–8906, 8931–8945, 9113–9128`

### Problem

Bei einem Save mit zusätzlichen Änderungen, beispielsweise an Beschreibung, Memory oder Skills, entsteht bereits zu Beginn:

```ts
...(nonRoutineConfigChanged ? { incompleteConfig: true } : {})
```

Bei einer erfolgreichen Wiederherstellung entfernt der neue Code unter Zeile 8320 den vorgesehenen `finalState`:

```ts
delete tx.finalState;
```

Der bisherige Wert von `incompleteConfig` bleibt jedoch erhalten.

### Fehlerablauf

1. Ein bestehender Agent besitzt eine aktive Routine.
2. Gleichzeitig werden Routine und Beschreibung geändert.
3. `incompleteConfig` wird auf `true` gesetzt.
4. Die neue Routinenanlage scheitert.
5. Die alte Routine wird erfolgreich mit einer neuen ID wiederhergestellt.
6. Das Journal enthält den wiederhergestellten Snapshot und weiterhin `incompleteConfig: true`.
7. `agents.json` wird erfolgreich mit dem ursprünglichen Agenten und der wiederhergestellten Routine gespeichert.
8. Der Prozess endet vor dem Journalabschluss.
9. Beim Neustart fehlt der `finalState` für die unabhängige Abschlussprüfung.
10. Die Verarbeitung gelangt unter Zeile 5966 zum `incompleteConfig`-Abbruch.

Der vollständig wiederhergestellte Zustand kann dadurch dauerhaft als offener Reparaturfall verbleiben.

### Weitere unvollständige Stellen

Unter `src/index.ts:6392–6404` wird das Startup-Journal bereits vor der Wiederherstellungsanlage umgeschrieben. Ein vorhandener `finalState` wird an dieser Stelle noch nicht entfernt.

Auch die gewöhnlichen deaktivierten Reparaturzustände unter `8931–8939` und `9113–9121` setzen `newRecord` neu, ohne an dieser Stelle den bisherigen Endzustand ausdrücklich anzupassen.

### Fix

Für die bestätigte Wiederherstellung einen eigenständigen konsistenten Endzustand erzeugen:

- tatsächlicher wiederhergestellter Agent;
- tatsächliche Session und Automation;
- ursprünglich bestätigte übrige Konfiguration;
- zugehöriger Memory-Nachweis;
- bestätigte Skill-Dateien.

`incompleteConfig` erst nach erfolgreicher Überprüfung der wiederhergestellten Konfiguration auflösen.

### Regression

Regulären Save mit gleichzeitiger Routine- und Beschreibungsänderung ausführen. Nach erfolgreicher Wiederherstellung und erfolgreicher Agentenpersistierung einen Abschlussfehler oder Prozessabbruch simulieren.

Der nächste Neustart muss den bestätigten alten Zustand abschließen können.

---

## 🟠 W169 – Bei vorhandenem Agenten erfolgen Session- und Team-Mutationen vor der Prüfung der zweiten Automationsliste

**Bezug:** K125, K126
**Datei:** `src/index.ts:3166–3171, 3229–3330, 3340–3342, 4323–4332`

Die neue Prüfung auf `observation.lost` steht am Anfang von `reconcileDeletionExternalSteps()` und nach dem Abruf der zweiten Automationsliste.

Zwischen beiden Stellen führt der vorhandene Agentenpfad jedoch bereits Host-Operationen aus:

- `switchAgent()` unter Zeile 3259;
- Wiederherstellung der Session-Rechte unter Zeile 3261;
- Titeländerungen unter Zeile 3263;
- Wiederherstellung der Team-Instruktionen unter Zeilen 3267–3272;
- weitere Session-Aktualisierungen unter Zeilen 3306–3318.

Erst danach wird die Ausführungsliste geladen.

### Fehlerablauf

1. Die Vorprüfung bestätigt Ersatzautomation B.
2. Das Journal enthält zusätzlich eine rückgängig zu machende Lead-Übergabe.
3. `reconcileDeletionExternalSteps()` stellt Lead, Rechte und Titel wieder her.
4. Die zweite Automationsliste enthält B nicht mehr.
5. `observation.lost` wird gesetzt.
6. Die Funktion bricht ab.

Das Journal bleibt ungeklärt, obwohl bereits Host-Mutationen erfolgt sind.

Die zugesagte Reihenfolge „Abbruch vor Automation-/Session-Mutationen“ ist für diesen Pfad damit nicht vollständig gegeben.

**Fix:** Die Ausführungsliste einschließlich der für den jeweiligen Vorgang relevanten Konfliktprüfung vor die erste mutierende Host-Operation ziehen.

**Regression:** K126-Test um eine gültige Lead-Übergabe beziehungsweise ein `sessionUpdates`-Element erweitern und bei `[B] → []` unveränderte Agentenzuordnung, Rechte, Titel und Instruktionen prüfen.

---

## 🟠 W170 – Ein vorübergehender Baseline-Fehler kann die automatische Wiederherstellung dauerhaft sperren

**Bezug:** K127
**Datei:** `src/index.ts:5966–5970, 6437–6447, 8221–8228, 8350–8359`
**Test:** `tests/review26.test.ts:313–330`

Der technische Baseline-Fehler wird jetzt als unbekannter Automationsausgang behandelt.

Im Startup-Catch wird anschließend dauerhaft folgendes Feld gesetzt:

```ts
journal.incompleteConfig = true;
```

Der neue K127-Test verlangt diesen Zustand sogar ausdrücklich:

```ts
expect(journalAfter.incompleteConfig).toBe(true);
```

Beim nächsten Start führt das gesetzte Feld jedoch bereits unter Zeile 5966 zum Abbruch der regulären Recovery.

### Auswirkung

Ein einzelner technischer Listenfehler kann aus einer grundsätzlich erneut prüfbaren Wiederherstellung einen dauerhaft blockierenden Reparaturfall machen.

Das betrifft insbesondere den neuen Testaufbau:

- ursprünglich aktive Konfiguration;
- alte Automation fehlt;
- keine neue Automation vorhanden;
- keine nachgewiesene unvollständige Konfigurationsänderung;
- lediglich ein technischer Fehler beim zweiten Listenabruf.

Nach dem Neustart erlaubt der Test:

```ts
expect(h.createdAutomations.length)
  .toBeLessThanOrEqual(1);
```

Damit erfüllt auch ein dauerhaft blockierter Zustand ohne jede Wiederherstellung die Assertion.

**Fix:** Technisch wiederholbare Prüfungsfehler getrennt von einer tatsächlich unvollständigen Agentenkonfiguration journalisieren.

Nach einem späteren erfolgreichen Abgleich muss die reguläre Recovery wieder möglich sein, sofern alle Herkunfts- und Konfigurationsnachweise konsistent sind.

**Regression:** Beim zweiten Start die Hostliste wieder zuverlässig bereitstellen und ausdrücklich die bestätigte Automation, deren Zuordnung sowie den Journalabschluss kontrollieren.

---

## 🟠 W171 – Bestehender K113-Regressionstest wurde inhaltlich verändert

**Bezug:** Erhalt der bisherigen 381 Tests, H86/H87
**Dateien:** `tests/review23.test.ts:262–329`, `tests/review20.test.ts:611–648`, `AGENTS.md:24–26`

### Nachweis

Das Fünfundzwanzigstreview nennt unter Zeile 56 für `tests/review23.test.ts`:

```text
2764ff76f080
```

Der aktuelle Index enthält:

```text
f37082a17c75
```

Das Dreiundzwanzigstreview beschreibt unter Zeilen 178–199 den ursprünglichen K113-Test ausdrücklich als Kombination aus:

1. fehlgeschlagener neuer Automationsanlage;
2. fehlgeschlagenem Baseline-Abruf;
3. fehlgeschlagener Entfernung der Wiederherstellungssession;
4. fehlgeschlagener Reparaturpersistierung.

Der aktuelle Test ersetzt `automation.create` durch eine Funktion, die bei jedem Aufruf scheitert:

```ts
h.ctx.experimental.automation.create = async () => {
  autoFailed = true;
  throw new Error("K113 neue Automation kaputt");
};
```

Eine Fehler-Injektion für `automation.list` enthält dieser Test nicht mehr.

### Bewertung

Die neue Reihenfolge aus W165 macht verständlich, warum die frühere Kombination in derselben Form nicht mehr entstehen sollte: Der Baseline-Abruf erfolgt jetzt bereits vor der Erzeugung der Wiederherstellungssession.

Das ist eine sachliche Begründung für eine Anpassung des Tests.

Es fehlt jedoch ein gleichwertiger Nachweis für die neue Reihenfolge und der dokumentierte Grund für die Änderung des bisherigen Regressionstests.

Der ältere W137-Test prüft weiterhin die fehlgeschlagene Baseline und die Anzahl nicht archivierter Sessions. Sein Kommentar unter Zeile 644 beschreibt noch eine kompensierte Wiederherstellungssession. Nach W165 sollte diese Session bei diesem Fehler bereits gar nicht mehr entstehen.

Eine Absicht, Tests zur Herstellung eines grünen Ergebnisses abzuschwächen, lässt sich aus dem vorliegenden Stand nicht ableiten.

### Fix

Die Regression auf zwei ausdrücklich dokumentierte Fälle aufteilen:

1. Baseline-Fehler vor einer Wiederherstellungssession:
   - keine zweite Session erzeugt;
   - alte Konfiguration aktiv;
   - Reparaturjournal erhalten.

2. Automationsfehler nach tatsächlich erzeugter Wiederherstellungssession:
   - Entfernung scheitert;
   - Reparaturpersistierung scheitert nachweislich;
   - Session-Marker, Eigentümer und Routine-Journal bleiben geschützt;
   - zwei Neustarts ohne Doppelanlage.

Zusätzlich die tatsächlich ausgelösten Fehler-Injektionen durch eigene Assertions bestätigen.

---

# 8. Hinweise zu Tests und Dokumentation

## 🟡 H89 – Der neue W166-Test erreicht den vorgesehenen `missing`-Zweig nicht

**Dateien:** `tests/review26.test.ts:432–473`, `src/index.ts:162–185, 1689–1707, 7927–7940, 8008–8017`

Der Test verwendet:

```ts
throw Object.assign(
  new Error("W166 not found"),
  { status: 404 },
);
```

Die produktive Not-found-Erkennung akzeptiert eine Session-Abwesenheit unter anderem bei:

- `SessionNotFound`;
- `SessionNotFoundError`;
- `SESSION_NOT_FOUND`;
- HTTP 404 mit einer eindeutig passenden Meldung wie `Session not found`.

Die Meldung `W166 not found` erfüllt diese Bedingungen nicht.

Folglich geschieht:

1. `readSessionInfoForOwnership()` wirft einen gewöhnlichen Fehler.
2. `verifyCreatedAgentSession()` fängt ihn unter Zeile 7937 ab.
3. Die Funktion liefert `"unknown"`.
4. Die aktuelle Kandidatenschleife nimmt den bereits früher vorhandenen `"unknown"`-Zweig.

Die neue Bedingung:

```ts
verdict === "missing" && candidate === lookupID
```

muss für diesen grünen Test nicht ausgeführt werden.

Der Fehler entspricht genau dem bereits im Fünfundzwanzigstreview unter H86 D beanstandeten W163-Test.

### Fix

Einen tatsächlich erkannten Fehler einsetzen:

```ts
const notFound = Object.assign(
  new Error("Session not found"),
  {
    status: 404,
    _tag: "SessionNotFoundError",
  },
);
```

Folgende Varianten getrennt prüfen:

- gelistete S2 mit bestätigter Get-Abwesenheit;
- gelistete S2 mit technischem Get-Fehler;
- Create-Antwort S1 und gelistete S2;
- Agenten- und Team-Erstellung;
- anschließender Neustart mit konsistenter Anwesenheit;
- anschließender Neustart mit konsistenter Abwesenheit.

---

## 🟡 H90 – H86 und H87 sind weiterhin nicht vollständig umgesetzt

Die sechs neuen Tests sind als grundlegende Regressionen sinnvoll. Die im vorherigen Review geforderten zusätzlichen Nachweise fehlen zum großen Teil.

### 8.1 Bewertung der sechs neuen Tests

| Test | Datei und Zeilen | Bewertung |
|---|---|---|
| K125 | `review26.test.ts:155–209` | ✅ Konkreter Verlust zwischen Vorprüfung und Ausführung geprüft |
| K126 | `review26.test.ts:211–276` | ✅ Ersatzverlust erkannt; ursprüngliche A bei neuer Baseline fehlt |
| K127 | `review26.test.ts:278–332` | 🟠 Technischer Fehler mit Marker geprüft; Wiederanlauf zu schwach |
| K128 | `review26.test.ts:334–373` | 🟠 Eine passende Fehlermeldung bei bestehendem Agenten geprüft |
| W164 | `review26.test.ts:375–430` | ✅ Gültige bestehende A und Journalabschluss geprüft |
| W166 | `review26.test.ts:432–473` | 🔴 Allgemeiner Get-Fehler statt bestätigter Abwesenheit |

### 8.2 Weiterhin offene H86-Nachweise

| Geforderter Nachweis | Stand |
|---|---|
| K120 mit identischer Routine und ausschließlich abweichender Session | ❌ |
| K124 gezielter Eigentümer-Write der zweiten Wiederherstellungssession | ❌ |
| W162 tatsächlich leere Session-Liste vor `plugin.setup()` | ❌ |
| W163 mit tatsächlich erkanntem `SessionNotFoundError` | ❌ |
| W161 mit erfasstem regulärem Save-Zwischenstand | ❌ |

Die betreffenden Dateien besitzen weiterhin dieselben Blob-IDs wie im Fünfundzwanzigstreview.

Die konkreten bisherigen Schwächen sind weiterhin sichtbar:

- `tests/review25.test.ts:173–213`: K120 verwendet verschiedene Prompts und Cron-Ausdrücke.
- `tests/review25.test.ts:524–545`: K124 lässt sämtliche betreffenden Writes bereits nach dem ersten Anlagenfehler scheitern.
- `tests/review25.test.ts:596–605`: W162 ersetzt die Session-Liste erst nach `restartFrom()`.
- `tests/review25.test.ts:625`: W163 verwendet weiterhin `"K163 not found"`.
- `tests/review25.test.ts:653–692`: W161 verwendet einen manuell konstruierten Journalzustand.

### 8.3 Weiterhin offene H87-Nachweise

| Geforderter Nachweis | Stand |
|---|---|
| K118 intern konsistente aufgezeichnete ID bei abweichender tatsächlicher Host-ID | ❌ |
| W158 ursprünglicher `SESSION_CREATION_REPAIR_OPEN`-Pfad | ❌ |
| W155 gezielt fehlgeschlagener Startup-Write von `agents.json` | ❌ |
| Teamvarianten der Session-Kandidatenprüfungen | ❌ |
| K117 bei `newChat` und Startup-Recovery | ❌ |
| Konkrete Eigentums-, Reparatur- und Transaktions-IDs nach zwei Neustarts | ❌ |
| Direkte Delegationsbereinigung mit fehlerhafter Get-ID | ❌ |
| Tatsächliche Startup-Lösch-Recovery mit fehlerhafter Get-ID | ❌ |
| Destruktive Folge-RPCs bei den neuen Reparaturfällen | ❌ |

Der unveränderte Harness startet das Plugin unter `tests/harness.ts:486`.

Die neue `restartFrom()`-Funktion unter `tests/review26.test.ts:68–102` reicht weiterhin nur ausgewählte Optionen an den neuen Harness weiter. Vorbereitete Listen- und Get-Fehler werden über diesen Helfer nicht generell übernommen.

### 8.4 Zusätzlich fehlende Nachweise der aktuellen Runde

- W165 mit archivierter ursprünglicher Session und spät sichtbarer früherer Automation;
- W167 mit erfolgreicher Wiederherstellung und Abbruch nach Agentenpersistierung;
- K128 bei neu angelegtem Agenten;
- K128 bei `newChat`;
- K128 mit tatsächlich später sichtbarer B nach einem Neustart;
- K127 mit ungültiger Listenstruktur;
- Wiederauftauchen der ursprünglichen A beim Baseline-Abruf;
- K125/K126 mit zusätzlichen Team-Handoff-Schritten.

**Fix:** Den Harness zentral um vor dem Setup steuerbare Session-Listen, nachvollziehbare Abrufzähler und eine zuverlässige Weitergabe der Fehleroptionen beim Neustart erweitern. Anschließend die fehlenden Fehlerkombinationen ergänzen.

---

## 🟡 H91 – Die Dokumentation überschätzt weiterhin einzelne Implementierungs- und Testgarantien

**Dateien:** `README.md:131–135`, `PLAN.md:223–228`, `STATUS.md:30, 83–86, 202–211`

### Bestätigt

- Fünfundzwanzigstreview ist vorhanden und gestagt.
- Das vorherige Ergebnis mit 381 Tests ist dokumentiert.
- Das Sechsundzwanzigstreview wird als ausstehend geführt.
- `STATUS.md` nennt korrekt 387 Tests in 29 Dateien.
- Sechs Review-26-Tests sind dokumentiert.
- `PLAN.md` verwendet weiterhin `[~]`.
- Die manuelle Desktop-Prüfung ist offen ausgewiesen.
- Die Read/Grep-Hostprüfung ist offen ausgewiesen.
- Es wurde keine vorzeitige Bootstrap-Freigabe dokumentiert.

### Abweichungen

| Dokumentierte Aussage | Einschränkung |
|---|---|
| Beobachtung über alle Listen eines Vorgangs | K129, K130 |
| Abbruch vor allen Session-Mutationen | W169 |
| Technische Baseline-Fehler deaktivieren die alte Routine nicht | K131 |
| Verlorene Create-Antwort führt nicht zur Session-Löschung | K132 |
| W164–W167 vollständig mit Review-26-Tests abgesichert | Eigene W165-/W167-Regressionen fehlen |
| W166 mit gelistetem, per Get fehlendem Kandidaten getestet | H89 |
| H86–H88 umgesetzt und getestet | H89, H90 |
| Bisherige Tests vollständig erhalten | K113-Testinhalt verändert, siehe W171 |

`STATUS.md:205` bezeichnet außerdem weiterhin den W163-Test als Prüfung einer typisierten Get-Abwesenheit. Die dort verwendete Meldung erfüllt den produktiven Vertrag nicht.

Die aktuelle Zahl 387/29 ist in `STATUS.md` bestätigt. In `README.md` und `PLAN.md` konnte ich diese konkrete neue Testzahl nicht finden. `PLAN.md:225` nennt korrekt den historischen Stand 381/28.

### Fix

Die Dokumentation sollte getrennt ausweisen:

1. welche Implementierungsänderungen vorgenommen wurden;
2. welche Fehlerabläufe durch Tests tatsächlich erreicht werden;
3. welche Nachweise weiterhin fehlen;
4. welche bestehenden Regressionstests angepasst wurden und warum.

---

# 9. Sicherheit, CI und Host-Integration

## 9.1 Quality-Chain und GitHub-CI

Die folgenden Dateien besitzen gegenüber dem vorherigen Review weiterhin identische dokumentierte Blob-IDs:

| Datei | Blob |
|---|---|
| `.github/workflows/ci.yml` | `571f663b16c3` |
| `package.json` | `e422edfc52d5` |
| `package-lock.json` | `d43cb0ecf812` |
| `.gitleaks.toml` | `84b374bfdaed` |
| `scripts/githooks/pre-commit` | `5417a5f16928` |
| `scripts/check-staged-whitespace.mjs` | `0bd583a2feac` |
| `AGENTS.md` | `fac6e39a7ca0` |

Die CI-Konfiguration unter `.github/workflows/ci.yml:14–51` enthält weiterhin:

- Node.js 22;
- `npm ci`;
- Lint;
- TypeScript;
- Vitest;
- Produktionsabhängigkeits-Audit;
- Gitleaks mit vollständiger Git-Historie;
- SHA-256-Prüfung des heruntergeladenen Gitleaks-Archivs.

Die lokale Quality-Chain ist unabhängig bestätigt. Ein tatsächlicher GitHub-CI-Lauf steht weiterhin aus.

## 9.2 Berechtigungen und unveränderte Komponenten

Gegenüber dem vorherigen Review unverändert sind unter anderem:

- `src/permissions.ts`;
- `src/shell-policy.ts`;
- `src/rpc.ts`;
- `src/types.ts`;
- `gui/init.ts`;
- `plugin.toml`;
- `tests/harness.ts`;
- `tests/server.test.ts`.

Für diese Komponenten ist keine neue Änderung im aktuellen Nachreview-Stand erkennbar.

## 9.3 W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: weiterhin offen.**

Die 17 automatisierten Permission-Tests bestehen.

Eine unabhängige Bestätigung der tatsächlichen Secret-Matcher-Auswertung durch den laufenden OpenCode-Host liegt weiterhin nicht vor.

Insbesondere offen bleiben:

- Read-Zugriffe auf geschützte Dateien;
- Grep-Zugriffe mit verschachtelten Pfaden;
- relevante Env-Dateivarianten;
- die tatsächliche Auswertung in beiden restriktiven Presets.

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

Der tatsächliche Automationsmarker-Roundtrip und die vom laufenden Host gelieferten Fehlerobjekte wurden durch die lokalen Mock-Tests ebenfalls nicht unabhängig bestätigt.

Gerade für K132 ist der reale Fehlervertrag der Create-Schnittstelle relevant.

---

# 10. Checkliste für das Siebenundzwanzigstreview

## Priorität 1 – Kritische Korrekturen

- [ ] **K129:** Erste und letzte Automationsliste in den gemeinsamen Beobachtungszustand integrieren.
- [ ] **K129:** Ursprüngliche Automations-IDs unmittelbar vor der Session- und Sicherungsbereinigung erneut berücksichtigen.
- [ ] **K129:** `[A] → [] → [] → [A]` sowie `[] → [] → [] → [A]` mit unterschiedlicher ursprünglicher und vorgesehener Ersatzsession testen.
- [ ] **K130:** Ursprüngliche Automationsidentität auch vor einer neuen Baseline ohne vorherigen Marker prüfen.
- [ ] **K130:** Wiederauftauchen der ursprünglichen A bei Lösch- und Routine-Recovery absichern.
- [ ] **K131:** Technisch fehlgeschlagene Wiederherstellungsprüfung unabhängig von bereits vorhandenen Markern strukturiert behandeln.
- [ ] **K131:** Zwei nach der ursprünglichen Löschung fehlgeschlagene Baseline-Abrufe bei Save und `newChat` testen.
- [ ] **K132:** Unbestätigte Create-Ausgänge unabhängig von einzelnen Fehlermeldungstexten schützen.
- [ ] **K132:** HTTP-5xx-, strukturierte Fehler-, Antwort-Parsing- und ungültige ID-Fälle bei sofort leerer Liste prüfen.
- [ ] **K132:** Zielsession und Journal bei bestehendem Agenten, neuem Agenten und `newChat` erhalten.

## Priorität 2 – Funktionale Korrekturen

- [ ] W168 – Konsistente Wiederherstellungs-Endzustände einschließlich `incompleteConfig`, Memory und Skills nachweisen.
- [ ] W168 – Abbruch zwischen erfolgreicher Wiederherstellungspersistierung und Journalabschluss testen.
- [ ] W169 – Zweite Automationsprüfung vor sämtliche Session- und Team-Mutationen ziehen.
- [ ] W170 – Technisch wiederholbare Host-Abgleichsfehler von unvollständiger Agentenkonfiguration unterscheiden.
- [ ] W170 – Erfolgreichen automatischen Wiederanlauf nach einem vorübergehenden Baseline-Fehler prüfen.
- [ ] W171 – Änderung des bestehenden K113-Tests dokumentieren und gleichwertige Abdeckung der neuen Reihenfolge sicherstellen.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] Alle aktuellen 387 Tests erhalten.
- [ ] Bestehende Teständerungen gegenüber dem jeweiligen Vorreview nachvollziehbar dokumentieren.
- [ ] H89 – W166 und W163 mit tatsächlich erkanntem `SessionNotFoundError` absichern.
- [ ] H89 – Entsprechende Teamvariante ergänzen.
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
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check, Audit und beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] Diesen Bericht unter `docs/reviews/` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Freigabeentscheidung

| Gate | Ergebnis |
|---|---|
| Vollständig gestagter Bootstrap-Stand | ✅ |
| Quality-Chain | ✅ |
| 387 Tests in 29 Dateien | ✅ |
| Zweiter vollständiger Testlauf | ✅ |
| Bisherige 381 Tests zahlenmäßig erhalten | ✅ |
| Bisherige Regressionen vollständig inhaltlich erhalten | 🟠 Eingeschränkt |
| Projekt-Whitespace-Prüfung | ✅ |
| Allgemeiner Git-Whitespace-Check | 🟡 Gemeldet |
| Audit | 🟡 Gemeldet |
| Beide lokalen Gitleaks-Scans | 🟡 Gemeldet |
| W164 Rückkehr zur ursprünglichen Automation | ✅ |
| W165 Reihenfolge vor Session-Anlage | ✅ |
| W166 Implementierung für Agenten und Teams | ✅ |
| Vollständiger Schutz gegen Doppelanlagen | ❌ |
| Vollständiger Schutz destruktiver Recovery-Schritte | ❌ |
| Schutz aktiver Routinen bei technischen Baseline-Fehlern | ❌ |
| Vollständige angeforderte Regressionstests | ❌ |
| Read/Grep-Host-Prüfung | ⚪ Offen |
| Vollständiger Desktop-Klicktest | ⚪ Offen |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

Die vier wesentlichen Freigabeblocker sind:

1. **K129:** Eine ursprüngliche aktive Automation kann trotz Sichtbarkeit in der ersten oder letzten Host-Liste ihre Zielsession und das Reparaturjournal verlieren.
2. **K130:** Eine unmittelbar vor der Wiederherstellung wieder sichtbare ursprüngliche Automation kann weiterhin zu einer Doppelanlage führen.
3. **K131:** Zwei technische Baseline-Fehler können eine bisher aktive Routine dauerhaft deaktivieren.
4. **K132:** Nicht erkannte technische Create-Fehler können die Session einer tatsächlich erzeugten Automation entfernen.

**Gesamturteil: Nachreview erforderlich.**

Für die nächste Korrekturrunde empfehle ich, sämtliche Automationsabfragen eines Vorgangs über eine gemeinsame, verpflichtende Prüffunktion zu führen und die Behandlung unbestätigter Create-Ausgänge auf einen ausdrücklich definierten Fehlervertrag zu stützen. Damit lassen sich mehrere der wiederkehrenden Fehlerursachen gemeinsam beseitigen.

Die Bootstrap-Ausnahme für `main` sollte bis zur Behebung und unabhängigen Nachprüfung der kritischen und wichtigen Findings ungenutzt bleiben.

Ich habe keine Repository-Dateien verändert, keinen Commit erstellt, nichts gepusht und Gitleaks nicht ausgeführt.
