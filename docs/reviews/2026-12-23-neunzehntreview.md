# Neunzehntreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** `bot-repo-reviewer-0sxab`
**Vergleichsbasis:** `docs/reviews/2026-12-23-achtzehntreview.md`, insbesondere Zeilen 926–969
**Prüfgegenstand:** Vollständiger gestagter Bootstrap-Stand

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Quality-Chain ist erfolgreich. Alle 327 Tests bestehen. Die Korrekturen bei der Automationsanlage, den Eigentümerkonflikten und der Session-Persistierung verbessern den Stand erheblich.

Es verbleiben jedoch drei kritische Befunde. Besonders belastbar ist K102: Ein bereits bestehender erfolgreicher Regressionstest verlangt ausdrücklich eine Automationsübernahme, die der neuen Sicherheitsgarantie widerspricht.

| Schweregrad | Anzahl | Kennungen |
|---|---:|---|
| 🔴 Kritisch | 3 | K102–K104 |
| 🟠 Warnung | 6 | W135–W140 |
| 🟡 Hinweis | 3 | H68–H70 |
| Weiterhin offene Host-Prüfung | 1 | W107 |

Die nachfolgenden neuen Fehlerabläufe sind, soweit nicht ausdrücklich durch vorhandene Tests belegt, Ergebnisse der statischen Codeprüfung. Ich habe dafür keine zusätzlichen Testdateien angelegt.

---

## 2. Geprüfter Stand

| Merkmal | Ergebnis |
|---|---|
| Repository | `~/Projekte/open-code-bots` |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 92 |
| Hinzugefügte Zeilen | 59.466 |
| Ungestagte Änderungen | Keine |
| Unversionierte zusätzliche Dateien | Keine |
| Bootstrap-Ausnahme | Weiterhin anwendbar, Freigabe ausstehend |

Der abschließende Git-Status bestätigt denselben Stand.

### Relevante Index-Blobs

| Datei | Git-Blob, gekürzt |
|---|---|
| `src/index.ts` | `af7b9b9035b2` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `src/types.ts` | `9fd773eaa2f9` |
| `gui/init.ts` | `0047420bf22f` |
| `tests/harness.ts` | `632ba901e2b0` |
| `tests/server.test.ts` | `a355a433b3db` |
| `tests/review7.test.ts` | `5334aa7b9c71` |
| `tests/review8.test.ts` | `1ca77741db1f` |
| `tests/review15.test.ts` | `20e86ea29301` |
| `tests/review17.test.ts` | `c17d4a90e52a` |
| `tests/review18.test.ts` | `c900ca766409` |
| `tests/review19.test.ts` | `159dde92e625` |
| `README.md` | `fb81f417a09e` |
| `PLAN.md` | `944ec13026ec` |
| `STATUS.md` | `c2df78cc3d6a` |
| Achtzehntreview | `4380e2fad9a0` |

Da noch kein Commit existiert, dienen diese Index-Blobs zur Identifikation des geprüften Stands.

---

## 3. Unabhängige Prüfungen

### 3.1 Quality-Chain

`npm run check` wurde unabhängig erfolgreich ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| Oxlint | ✅ Erfolgreich, keine ausgegebenen Warnungen |
| TypeScript Server | ✅ Erfolgreich |
| TypeScript GUI | ✅ Erfolgreich |
| Vitest 5.1.2 | ✅ 327/327 Tests |
| Testdateien | ✅ 22/22 |
| Vitest-Laufzeit | 4,25 Sekunden |

Ein zusätzlicher Vitest-Lauf mit ausführlicherer Dateiausgabe war ebenfalls erfolgreich.

### 3.2 Erhalt der bisherigen Tests

| Testbestand | Achtzehntreview | Neunzehntreview |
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
| Review 19 | – | 12 |
| GUI-Plugin | 20 | 20 |
| Übrige Tests | 40 | 40 |
| **Gesamt** | **315** | **327** |

**Bewertung:** Die bisherigen 315 Tests sind zahlenmäßig erhalten. Die zwölf neuen Tests wurden tatsächlich ausgeführt.

Ich habe keine deaktivierten oder exklusiven Testdeklarationen gefunden. Die `skip`-Treffer im Harness gehören zur Fehler-Injektion.

Der vollständige historische Vergleich jeder früheren Assertion war aufgrund der abgewiesenen Git-Blob-Vergleiche nicht möglich. Die fachliche Prüfung der geänderten Tests ergibt zudem Einschränkungen bei der Fehlerisolierung, siehe H68 und H69.

### 3.3 Whitespace, Gitleaks und Audit

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| `npm run check:whitespace` | ✅ Erfolgreich | Unabhängig ausgeführt |
| Erfasste Textdateien | 92 | Unabhängig bestätigt |
| Übersprungene Binärdateien | 0 | Unabhängig bestätigt |
| `git diff --staged --check` | ✅ Laut Auftraggeber | Eigene Ausführung abgewiesen |
| Gitleaks-Verzeichnisscan | ✅ Laut Auftraggeber | Nicht selbst ausgeführt |
| Gitleaks-Staging-Scan | ✅ Laut Auftraggeber | Nicht selbst ausgeführt |
| Produktionsabhängigkeiten-Audit | ✅ Exit 0 laut Auftraggeber | Nicht unabhängig wiederholt |

Der allgemeine Git-Whitespace-Check wurde vom Berechtigungsprofil abgewiesen. Das entspricht der in `AGENTS.md` beschriebenen Trennung der Prüfberechtigungen.

Das externe Protokoll `/tmp/open-code-bots-review-20.raw.txt` war wegen fehlender Verzeichnisberechtigung nicht lesbar.

Gitleaks habe ich auf ausdrückliche Anweisung nicht selbst ausgeführt.

---

## 4. Bewertung der Befunde aus dem Achtzehntreview

| Befund | Bewertung | Ergebnis der Prüfung |
|---|---|---|
| K98 | ✅ Behoben | Keine Sonderfreigabe einer unbestätigten ID bei leerer Post-Create-Liste. |
| K99 | 🟠 Teilweise | Dauerhafte Vorbereitung der Anlage verbessert; Lösch-Recovery und Herkunftsprüfung bleiben lückenhaft. |
| K100 | ✅ Kern bestätigt | Vorhandene Host-Sessions umgehen den Registerkonflikt in den geprüften Löschpfaden nicht mehr. |
| K101 | 🟠 Teilweise | Gemeinsamer Get-Helper korrigiert; mehrere direkte Aufrufer umgehen ihn. |
| W129 | 🟠 Teilweise | Marker bleiben bei üblichen Persistierungsfehlern erhalten. Unvollständige Listen und mehrdeutige Kandidaten bleiben problematisch. |
| W130 | 🟠 Teilweise | Gemeinsame Kompensation für wesentliche Pfade vorhanden; Wiederherstellung weiterhin unvollständig. |
| W131 | 🟠 Teilweise | Nachweislich erfolglose Anlage kann geschlossen werden; Nachweis einer vollständigen Liste zu schwach. |
| W132 | 🟠 Teilweise | Modellformat, exklusive Zielvarianten und ID-Muster verbessert; JSON-Prüfung unvollständig. |
| W133 | ✅ Kern bestätigt | Bestätigte ursprüngliche Session-Schritte und bereinigte Historie werden berücksichtigt. |
| W134 | ✅ Ursprünglicher Fall bestätigt | Konkurrierende unmarkierte Automation bei fehlgeschlagenem eigenen Create bleibt unangetastet. |
| H65 | 🟠 Teilweise | Zusätzliche Neustarts vorhanden; vollständige Zustands- und RPC-Prüfungen fehlen teilweise. |
| H66 | 🟠 Teilweise | Mehrere isolierte Kontrollen ergänzt; neue und bestehende Tests enthalten weitere Störbedingungen. |
| H67 | 🟠 Teilweise | Review-Status korrekt; einzelne technische Garantien weiterhin zu weitgehend. |
| W107 | ⏳ Offen | Tatsächliche Read/Grep-Host-Semantik weiterhin ungeprüft. |

---

# 5. Kritische Findings

## 🔴 K102 – Lösch-Recovery übernimmt weiterhin Automationen ohne Herkunftsnachweis

**Bezug:** K99, W134
**Dateien:** `src/index.ts:2693–2743, 3098–3153, 3193–3282`
**Bestehender Gegenbeleg:** `tests/review13.test.ts:1344–1415`

Die reguläre Routine-Recovery beschränkt die Signatursuche inzwischen auf den gespeicherten Erstellungsmarker.

Die Lösch-Recovery verwendet dagegen weiterhin:

```ts
const scanData = intent.automationCreateMarker
  ? automationData.filter(
      (item) => automationCreateMarkerOf(item) === intent.automationCreateMarker,
    )
  : automationData;
```

Diese Logik existiert sowohl in der Vorprüfung als auch in der tatsächlichen Wiederherstellung.

Fehlt der Marker, wird die gesamte Automationsliste durchsucht. Eine fehlende Baseline wird zusätzlich über `?? []` wie eine bestätigte leere Baseline behandelt.

### Konkreter Fehlerablauf

1. Ein Löschjournal enthält einen Ersatz-Snapshot, aber keine bestätigte Ersatz-ID.
2. Baseline und Erstellungsmarker fehlen.
3. Eine unabhängig angelegte Automation besitzt denselben Namen, Prompt, Trigger und dieselbe Zielsession.
4. Die Session gehört tatsächlich dem betroffenen Agenten.
5. Die Signatursuche findet genau diese Automation.
6. Die Recovery übernimmt ihre ID und speichert sie als eigene Routine.
7. Eine spätere reguläre Routinenänderung kann diese fremde Automation löschen.

### Durch einen bestehenden Test bestätigt

`tests/review13.test.ts:1351–1381` erzeugt ein Journal mit:

- `replacementAutomationId: null`;
- `replacement: null`;
- vorhandenem Ersatz-Snapshot;
- fehlender Baseline;
- fehlendem Erstellungsmarker.

Anschließend verlangt der erfolgreiche Test in Zeilen 1402–1405 ausdrücklich:

```ts
expect(adopted.routine?.automationId).toBe("aut-w99-cand");
```

Der Fortbestand nach Neustart wird ebenfalls erwartet.

Damit besteht ein direkter Widerspruch zwischen dem aktuellen Testbestand und der dokumentierten Herkunftsgarantie.

**Fix:**

- Eine gemeinsame Herkunftsprüfung für Routine- und Lösch-Recovery verwenden.
- Signatursuchen ohne bestätigten Marker und bekannte Baseline unterlassen.
- Legacy-Journale ohne hinreichenden Nachweis als offenen Reparaturfall erhalten.
- Den bisherigen W99-Positivfall mit tatsächlich nachgewiesener Herkunft erhalten.
- Einen separaten Negativfall mit unverändertem Legacy-Journal, fremder Automation und mehreren Neustarts ergänzen.

---

## 🔴 K103 – Direkte Get-Aufrufer können weiterhin eine andere Session autorisieren

**Bezug:** K101
**Datei:** `src/index.ts:1547–1586, 1594–1628, 2840–2874, 9372–9388, 10442–10458, 10750–10794, 10952–10973`

`readSessionInfoForOwnership()` prüft inzwischen korrekt:

```ts
if (typeof info.id !== "string" || info.id !== sessionID) {
  throw new Error(...);
}
```

Die Eigentumsfunktionen selbst prüfen diese Identität jedoch weiterhin nicht. Mehrere sicherheitsrelevante Pfade lesen den Host direkt.

| Pfad | Zeilen | Mögliches Ergebnis |
|---|---|---|
| Delegationsbereinigung | 1596–1628 | Löschung einer anderen Session |
| Lösch-Recovery | 2843–2874 | Falsche Zuordnung oder Löschung |
| Routine-Chat-Prüfung | 9376–9384 | Verwendung einer unbestätigten Chat-ID |
| `run` mit aktiver Routine | 10442–10458 | Prompt-Zustellung an eine unbestätigte Session |
| `saveTeam` | 10751–10794 | Lead-Wechsel auf falscher Session |
| Teamlöschung | 10959–10973 | Löschung nach inkonsistenter Zweitprüfung |

### Besonders relevanter Fall: Prompt-Zustellung

`routineSessionNeedsRepoint()` liest die Session direkt und prüft Agentenmetadaten, aber keine Antwort-ID.

Liefert `get(S1)` den Datensatz einer passenden eigenen Session S2, kann die Prüfung erfolgreich sein. `run` verwendet anschließend unmittelbar die gespeicherte ID S1 und sendet den Prompt dorthin.

Dieser Ablauf setzt eine inkonsistente Host-Antwort voraus. Ein entsprechendes Verhalten des echten Hosts ist nicht belegt. Die ausdrückliche Schutzanforderung aus K101 umfasst genau diesen Fehlerfall.

**Fix:**

- Sämtliche sicherheitsrelevanten Get-Aufrufer über `readSessionInfoForOwnership()` führen.
- Zusätzlich in allen drei Eigentumsfunktionen die angeforderte ID mit `info.id` vergleichen.
- Bei fehlender oder abweichender ID keinerlei Löschung, Prompt-Zustellung, Lead-Wechsel oder sonstige Mutation erlauben.
- Bei Teamlöschung eine bestätigte fehlende Session wie bei der regulären Agentenlöschung behandeln und keinen weiteren Remove-Aufruf ausführen.

**Regressionen:** Falsche und fehlende Get-ID bei `run`, `saveTeam`, Delegationsbereinigung, Lösch-Recovery und Teamlöschung; beim letzten Fall insbesondere eine korrekte Erstprüfung und eine widersprüchliche Zweitprüfung.

---

## 🔴 K104 – `newChat` kann die Wiederherstellung einer aktiven Routine durch den eigenen Erstellungsmarker verhindern

**Bezug:** W129, W130
**Datei:** `src/index.ts:708–715, 7131–7134, 7236–7269, 7342–7346, 9024–9043, 9097–9150, 9319–9320, 9355–9358`

Der neue Erstellungsmarker bleibt bis zur erfolgreichen Persistierung oder Kompensation erhalten. Das ist grundsätzlich richtig.

Der Fehler entsteht durch die Reihenfolge im `newChat`-Rollback:

```ts
await restoreBeforeRoutine(notes);
await cleanupNewSession(notes, "Neuer Chat konnte nicht aufgeräumt werden");
```

Die Wiederherstellung erfolgt, während der Marker der fehlgeschlagenen neuen Session noch offen ist.

### Konkreter Fehlerablauf

1. Ein Agent besitzt eine aktive Routine.
2. Seine bisherige Session ist archiviert oder fehlt; der zulässige Eigentumsnachweis ist vorhanden.
3. `newChat` erstellt eine neue Session und hinterlegt ihren Marker.
4. Die bisherige Automation wird entfernt.
5. Die Neuanlage der Automation oder die abschließende Persistierung scheitert.
6. Die bisherige Routine soll wiederhergestellt werden.
7. Weil die bisherige Session nicht mehr nutzbar ist, benötigt die Wiederherstellung eine weitere Session.
8. `createFreshSession()` ruft `assertNoPendingSessionCreation(record.id)` auf.
9. Der eigene noch offene Marker verhindert diese Ersatzanlage.
10. Der Fehlerpfad in `9144–9149` kann die bisherige Routine deaktiviert speichern.
11. Erst anschließend wird die fehlgeschlagene neue Session bereinigt.

Beim regulären Routine-Save wurde diese Reihenfolge bereits ausdrücklich korrigiert, siehe `7920–7928` und `8084–8094`.

Der bestehende Test `tests/server.test.ts:1321–1354` verwendet eine weiterhin nutzbare alte Session. Er erreicht die neue Konfliktsituation nicht.

**Fix:**

- Nach bestätigter Entfernung der neuen Automation zuerst die zugehörige neue Session kompensieren.
- Danach die vorherige Routine wiederherstellen.
- Bei unbestätigter Session-Bereinigung den Reparaturfall offen halten.
- Eine interne Markersperre darf nicht zum abgeschlossenen, dauerhaft deaktivierten Routinenzustand führen.
- Dasselbe Verhalten beim Start nach einem Prozessabbruch prüfen.

**Regressionen:** Fehlende und archivierte Alt-Session jeweils mit fehlgeschlagener Automationsanlage, fehlgeschlagener Agentenpersistierung und erfolgreicher beziehungsweise fehlgeschlagener Kompensation. Anschließend mindestens zwei vollständige Neustarts.

---

# 6. Warnungen

## 🟠 W135 – Mehrdeutige Erstellungsmarker werden bei vorhandener direkter Antwort-ID übergangen

**Datei:** `src/index.ts:6525–6538, 6898–6905, 7168–7182`

Bei Automationen erfolgt zunächst:

```ts
if (id && ownNewMatches.some((item) => automationIDOf(item) === id)) return id;
```

Diese Bedingung greift auch bei mehreren neuen, vollständig passenden aktiven Automationen mit demselben Marker.

Bei Agenten- und Team-Sessions wird ein mehrdeutiges Suchergebnis ebenfalls nicht zwingend als Konflikt behandelt. Die direkte Antwort-ID kann anschließend erfolgreich verifiziert und übernommen werden.

Eine zweite tatsächlich angelegte Ressource mit demselben Marker bleibt damit möglicherweise unzugeordnet. Bei Automationen drohen doppelte Ausführungen.

Der bestehende Mehrdeutigkeitstest in `tests/review18.test.ts:1055–1083` kombiniert mehrere Treffer mit einer verlorenen Create-Antwort. Die Variante mit vorhandener direkter Antwort fehlt.

**Fix:** Mehrere nachgewiesene Marker-Treffer grundsätzlich als offenen Konflikt behandeln. Direkte IDs erst nach Ausschluss einer solchen Mehrdeutigkeit verwenden. Keine automatische Löschung eines einzelnen Kandidaten.

---

## 🟠 W136 – Eine unvollständige oder widersprüchliche Session-Liste kann den letzten Erstellungsnachweis entfernen

**Bezug:** W129, W131
**Datei:** `src/index.ts:790–799, 1300–1342, 6538–6546, 7181–7189`

Die neue Unterscheidung zwischen `unique`, `none`, `ambiguous` und `unknown` ist sinnvoll.

Die Feststellung `none` beruht allerdings auf einer zu schwachen Validierung:

- Unbrauchbare Listenelemente ohne passenden Marker werden übersprungen.
- Fehlerhafte Cursorwerte können als Listenende gewertet werden.
- Ein bereits dauerhaft gespeichertes `foundSessionID` wird beim Ergebnis `none` nicht nochmals überprüft.

Beispielsweise wird eine Liste mit `data: [null]` wie eine vollständige Suche ohne Treffer behandelt.

Besonders relevant ist der Neustart nach einem fehlgeschlagenen Reparatur-Write. Dort kann eine bereits bestätigte Session-ID in `session-creations.json` stehen. Liefert die anschließende Liste keinen Marker, wird der Eintrag entfernt, obwohl `session.get(foundSessionID)` weiterhin eine vorhandene Session bestätigen könnte.

**Fix:**

- Listenelemente und Cursorstruktur vor der Negativaussage validieren.
- Fehlerhafte oder unvollständige Seiten als `unknown` behandeln.
- Bei vorhandenem `foundSessionID` zusätzlich die konkrete Ressource prüfen.
- Bei widersprüchlicher Liste und Get-Antwort den Marker erhalten.
- Eine fehlgeschlagene Markerlöschung auch in der RPC-Meldung korrekt darstellen.

---

## 🟠 W137 – Wiederherstellung verwendet weiterhin unvollständige Session-Kompensation

**Bezug:** W130
**Datei:** `src/index.ts:5750–5766, 7342–7365, 7440–7455`

Zwei Wiederherstellungspfade enthalten weiterhin:

```ts
await ctx.session.remove({ sessionID: ... } as any)
  .catch(() => undefined);
```

Diese Aufrufe umgehen `compensateCreatedSession()`.

Dadurch fehlen unmittelbar:

- die dauerhafte Erfassung eines fehlgeschlagenen Remove;
- die Bereinigung des neu angelegten Eigentumsnachweises;
- die koordinierte Entfernung des Erstellungsmarkers;
- eine konkrete Fehlermeldung zum Session-Zustand.

Zusätzlich wird bei `recreateOldRoutineAutomation()` die Baseline erst nach der möglichen Neuanlage einer Session ermittelt:

```ts
const sessionID = await ensureSession(temp, false);
const baselineIDs = await captureAutomationBaseline();
```

Die Baseline-Erfassung liegt außerhalb des nachfolgenden kompensierenden `try`-Blocks. Scheitert sie, bleibt die neue Session zunächst bestehen.

Der Marker verbessert die spätere Wiederauffindbarkeit. Die dokumentierte gemeinsame Kompensation ist dennoch unvollständig.

**Fix:** Sämtliche Wiederherstellungsfehler nach einer bestätigten Session-Anlage über dieselbe Kompensationsfunktion führen. Bei unbestätigtem Automationsausgang die Session bewusst erhalten und beide Ressourcen gemeinsam journalisieren.

---

## 🟠 W138 – JSON-Validierung deckt den installierten Vertrag nur teilweise ab

**Bezug:** W132
**Datei:** `src/index.ts:99–107, 6006–6020, 6049–6053`
**Vertrag:** `node_modules/@opencode/schema/dist/automation.js:38–43, 79–83, 91–113`

Die Modellformatprüfung entspricht inzwischen dem installierten regulären Ausdruck. Auch die gegenseitige Ausschließlichkeit von Session- und Subagent-Zielen ist umgesetzt.

Die rekursive JSON-Prüfung akzeptiert jedoch jedes Objekt, dessen über `Object.values()` sichtbare Werte gültig sind. Dadurch werden beispielsweise `Map` und `Set` ohne eigene aufzählbare Eigenschaften akzeptiert.

Zusätzlich gilt:

- Zyklische Objektstrukturen besitzen keinen Rekursionsschutz.
- `event.args` wird lediglich auf eine Objektform geprüft, die enthaltenen Werte werden nicht rekursiv validiert.
- Das optionale Automationsfeld `state`, das jetzt zur Herkunftsprüfung dient, wird nicht generell auf JSON-Kompatibilität geprüft.

**Fix:** JSON-Prüfung auf zulässige Werte und geeignete Objektformen beschränken, Rekursionsschutz ergänzen und für `code.args`, `event.args` und `state` konsistent einsetzen.

Die unterstützten Legacy-ID-Muster sind ausdrücklich dokumentiert. Das tatsächliche Host-Schema für Session-IDs prüft lediglich den Präfix `ses`, während das Plugin eine engere Teilmenge unterstützt. Diese Einschränkung sollte als bewusste Kompatibilitätsentscheidung ausgewiesen bleiben.

---

## 🟠 W139 – Legacy-Migration berücksichtigt die neuen Herkunftsfelder nicht

**Datei:** `src/index.ts:4230–4246, 4369–4397, 4399–4412`
**Bestehende Tests:** `tests/review13.test.ts:935ff.`, `tests/review14.test.ts:791–845`

Die Routine-Journale enthalten inzwischen zusätzlich:

- `baselineAutomationIDs`;
- `automationCreateMarker`.

Der Vergleich eines bereits vorhandenen Migrationsziels prüft diese Felder noch nicht.

Ein ansonsten übereinstimmendes Zieljournal kann daher eine zusätzliche Baseline oder einen zusätzlichen Marker besitzen. Die Migration akzeptiert das Ziel dennoch und entfernt anschließend das ursprüngliche Legacy-Journal.

Die neuen Felder beeinflussen unmittelbar die spätere Auswahl von Host-Automationen.

**Fix:** Bei der Migration eines Journalformats, das diese Herkunftsinformationen nicht enthalten konnte, ein vorhandenes Ziel mit zusätzlichen Herkunftsfeldern als abweichend behandeln. Beide Dateien erhalten und einen Klärungsfall melden.

**Regression:** Die bisherigen isolierten Migrationsprüfungen um ausschließlich abweichende Baseline, ausschließlich abweichenden Marker sowie beide Felder gemeinsam erweitern.

---

## 🟠 W140 – Herkunftsinformationen in Journalen werden nicht durchgehend auf Konsistenz geprüft

**Bezug:** K99
**Datei:** `src/index.ts:2220–2238, 2694–2711, 3100–3119, 4230–4246, 5276–5304, 5344–5404, 5432–5446, 5583–5597`

Die Parser akzeptieren Baseline und Erstellungsmarker jeweils unabhängig voneinander.

Damit sind unter anderem folgende Zustände zulässig:

- Marker vorhanden, Baseline fehlt;
- Baseline vorhanden, Marker fehlt;
- gespeicherte neue Automations-ID steht bereits in der Baseline;
- eine direkt gespeicherte neue ID verweist auf eine Automation mit abweichendem Marker.

Bei den direkten ID-Prüfungen werden Status, Routine, Zielsession und Eigentum überprüft. Ein Widerspruch zu den zusätzlich vorhandenen Herkunftsfeldern bleibt dabei unberücksichtigt.

Bei den markergebundenen Signatursuchen wird eine unbekannte Baseline weiterhin über `?? []` ersetzt.

**Fix:**

- Für neue Anlageversuche Baseline und Marker als zusammengehörige Informationen validieren.
- Eine explizit leere Baseline von fehlender Baseline unterscheiden.
- Bei vorhandenen Herkunftsfeldern auch direkt gespeicherte neue beziehungsweise wiederhergestellte IDs dagegen prüfen.
- Ursprüngliche Bestandsautomationen und ausdrücklich unterstützte Legacy-ID-Nachweise separat behandeln.
- Bei widersprüchlichen Informationen den Reparaturfall unverändert offen halten.

---

# 7. Hinweise

## 🟡 H68 – Mehrere Regressionstests isolieren die beabsichtigte Fehlerursache nicht

**Dateien:** `tests/review7.test.ts:116–158, 184–203`, `tests/review8.test.ts:663–694`, `tests/review14.test.ts:739–789`, `tests/review19.test.ts:237–288, 407–468`

### K99 – Abbruch vor Baseline

Der neue Test setzt im Journal:

```ts
sessionDirectory: null
```

Die tatsächlich zuvor erzeugte Session erhält dagegen über `createFreshSession()` das Arbeitsverzeichnis des Harness.

`recordMatchesJournalState()` vergleicht das Session-Verzeichnis ausdrücklich (`src/index.ts:6107–6117`).

Dadurch kann bereits ein unabhängiger Snapshot-Konflikt die erwartete Übernahme verhindern. Der Test belegt die Wirksamkeit der Herkunftsprüfung nicht isoliert.

### K101 – Abweichende Get-ID

Der Test in `tests/review19.test.ts:429–435` übernimmt den Datensatz der fremden Session und verändert dessen ID.

Der Datensatz besitzt damit weiterhin fremde Agenten- und Markerinformationen. Die Kandidatenprüfung könnte ihn schon aus diesen Gründen ablehnen.

Der notwendige isolierte Fall ist: `get(S1)` liefert den vollständigen tatsächlich neu erzeugten Datensatz S2 einschließlich passendem Agenten und Marker.

### K17, H30 und H47

- Der Mehrdeutigkeitstest aus Review 7 enthält keinen Erstellungsmarker.
- Beim Triggervergleich aus Review 7 besitzt der zweite Kandidat keinen passenden Marker.
- Die negative Zeitzonenkontrolle aus Review 8 verwendet eine Automation ohne den Marker des Journals.
- H47 aus Review 14 enthält ebenfalls keine Herkunftsinformationen.

Diese Tests können inzwischen erfolgreich sein, bevor die behauptete Mehrdeutigkeits-, Trigger- oder Zeitzonenprüfung erreicht wird.

**Fix:** Alle voneinander unabhängigen Voraussetzungen im jeweiligen Test gültig halten und ausschließlich das geprüfte Merkmal variieren. Die bestehenden fachlichen Kontrollen erhalten und zusätzliche Legacy-Negativfälle ergänzen.

---

## 🟡 H69 – Neustart- und Host-Zustandsprüfungen bleiben teilweise unvollständig

**Dateien:** `tests/review17.test.ts:1362–1373`, `tests/review18.test.ts:1038–1050, 1473–1492`, `tests/review19.test.ts:70–102, 801–851, 896–928`

Positiv bestätigt:

- Der kombinierte K90-Routine-Save-Fehler wird über zwei weitere Neustarts geprüft.
- W124 vergleicht inzwischen die gespeicherte Teamdatei und die Markerdatei.
- W128 startet direkt aus der tatsächlich fehlgeschlagenen Harness-Instanz.
- K94 prüft den gleichzeitigen Arbeitsordnerwechsel.
- K95 verwendet zusätzlich eine bestehende fremde Team-Session mit eigenen Berechtigungen und Instruktionen.

Es verbleiben folgende Lücken:

1. Die kombinierten K90-/W124-Fälle prüfen teilweise ausschließlich die Existenz der Host-Session. Vollständige Session-Datensätze und relevante RPC-Sperren werden nicht durchgehend verglichen.
2. Der neue W133-Test erzeugt erneut zwei Harness-Instanzen. Der Fehler wird in `hp` ausgelöst, der Wiederanlauf erfolgt mit `restartFrom(h, ...)` in Zeile 841. Instruktionen und automatisch abgeleitete reservierte IDs stammen dadurch aus der anderen Instanz.
3. W133 sollte ausdrücklich bestätigen, dass das Löschjournal unmittelbar nach dem simulierten Bereinigungsfehler tatsächlich noch vorhanden ist.
4. Der neue K95-Teamtest prüft Berechtigungen und Instruktionen, jedoch keine ausbleibende fremde Prompt-Zustellung über `runTeam`.
5. Der W129-Test zum fehlgeschlagenen Reparatur-Write endet nach der unmittelbaren Dateiprüfung. Der Wiederanlauf aus genau diesem Fehlerzustand fehlt.

**Fix:** Neustarts direkt aus der fehlgeschlagenen Instanz rekonstruieren, gespeicherte Dateien und vollständige Host-Zustände vergleichen sowie relevante Folge-RPCs und Nachrichteneingänge prüfen.

---

## 🟡 H70 – Dokumentation beschreibt weiterhin weitergehende Garantien

**Dateien:** `README.md:131–133`, `PLAN.md:212–219`, `STATUS.md:163–170`

Der Review-Status ist korrekt als ausstehend gekennzeichnet. Die Testzahlen stimmen. Der manuelle Abschluss ungeklärter Erstellungsmarker ist inzwischen dokumentiert.

Folgende Aussagen sollten bis zur tatsächlichen Absicherung eingegrenzt werden:

| Dokumentierte Aussage | Verbleibende Einschränkung |
|---|---|
| Sämtliche Recovery-Signatursuchen verwenden Marker und Baseline | K102, W140 |
| Alle direkten Session-Get-Pfade prüfen die tatsächliche ID | K103 |
| Gemeinsame Kompensation in sämtlichen Wiederherstellungspfaden | K104, W137 |
| Mehrdeutige Erstellungen bleiben grundsätzlich offen | W135 |
| Vollständige Liste ohne Treffer bestätigt eine erfolglose Anlage | W136 |
| JSON-Validierung entspricht dem installierten Vertrag | W138 |
| Kombinierte Fehlerfälle besitzen vollständige Host- und RPC-Prüfungen | H69 |

**Fix:** Die garantierten Eigenschaften auf die tatsächlich geprüften Varianten begrenzen. Nach erfolgreicher Korrektur und unabhängigem Nachreview können die weitergehenden Aussagen wieder aufgenommen werden.

---

# 8. Positiv bestätigte Korrekturen

## 8.1 K98 – Unbestätigte Automations-ID

**Dateien:** `src/index.ts:6830–6952`, `tests/review15.test.ts:1204–1227`, `tests/review19.test.ts:171–193`

Die bisherige Sonderfreigabe bei leerer Ausgangs- und Post-Create-Liste ist entfernt.

Der neue Test mit `aut_fake_k98` bestätigt:

- keine Übernahme der erfundenen ID;
- keine aktive Routine im gespeicherten Agentendatensatz;
- offenes Routine-Journal.

Der bisherige W112-Test verwendet nun eine konsistente Host-Simulation und zeigt die tatsächlich angelegte Automation nach der vorübergehend leeren Liste wieder an.

**Bewertung: K98 geschlossen.**

## 8.2 K99 – Dauerhafte Vorbereitung vor der Automationsanlage

**Datei:** `src/index.ts:7342–7364, 7392–7407, 7822–7846, 9230–9255, 10250–10258`

Die regulären Create-Pfade ermitteln Baseline und Marker vor der tatsächlichen Automationsanlage.

Der Journalfehler verhindert im geprüften Save-Pfad den Host-Create. Auch die Wiederherstellungsfunktion übergibt die vorbereiteten Herkunftsinformationen an ihren Journal-Callback.

Der Test `tests/review19.test.ts:195–234` bestätigt ausdrücklich `createCalls === 0`.

Die verbleibende Recovery-Problematik ist unter K102 und W140 beschrieben.

## 8.3 K100 – Vorrang widersprüchlicher Eigentumsnachweise

**Datei:** `src/index.ts:928–966, 1547–1586, 2528–2549, 7043–7082`

Die Eigentumsfunktionen berücksichtigen inzwischen:

- widersprüchliche Registereinträge;
- abweichende registrierte Eigentümer;
- konkurrierende Agenten- und Team-Referenzen;
- unpassende Team- und Delegationsmetadaten.

Die Tests in `tests/review19.test.ts:292–405` bestätigen den regulären Löschfall und die Startup-Recovery mit vorhandener Host-Session, widersprüchlichem Register und aktiver Automation.

**Bewertung: Der ursprüngliche K100-Fehler ist in den geprüften Pfaden geschlossen.**

## 8.4 W129–W131 – Marker und Session-Reparaturen

Die wesentlichen Verbesserungen sind vorhanden:

- dauerhafte Vormerkung vor der Host-Anlage;
- Ergänzung um `foundSessionID`;
- Abschluss nach erfolgreicher Agenten- oder Teampersistierung;
- Aufrechterhaltung des Markers bei fehlgeschlagenem Reparatur-Write;
- dauerhafte Reparaturfälle bei den geprüften `newChat`- und Routine-Save-Fehlern;
- erneuter Anlageversuch nach bestätigter erfolgloser Erstellung.

Die offenen Randfälle sind unter K104 und W135–W137 erfasst.

## 8.5 W132 – Modell- und Zielvalidierung

Der installierte Vertrag in `node_modules/@opencode/schema/dist/automation.js:48–55` wird bei der Modellformatprüfung korrekt nachgebildet.

Die vier neuen ungültigen Modellvarianten werden abgewiesen.

Auch die Prüfungen auf exklusive Prompt-Zielvarianten sowie explizite unterstützte Legacy-ID-Muster sind vorhanden.

## 8.6 W133 – Persistierter Ersatzstand mit bestätigten Session-Schritten

**Datei:** `src/index.ts:3353–3385, 3632–3653`

Die Wiederaufnahme berücksichtigt jetzt ausdrücklich bestätigte, nicht inferierte ursprüngliche Session-Schritte aus dem alten Snapshot.

Die bereits bereinigte Historie wird beim Vergleich des gespeicherten Ersatzstands berücksichtigt.

Der neue Test prüft einen Ersatzstand mit gelöschter ursprünglicher und früherer Session sowie zwei weiteren Ladezuständen ohne zusätzliche Automationsanlage.

Die Testrekonstruktion sollte gemäß H69 verbessert werden.

## 8.7 W134 – Konkurrierende unmarkierte Automation

**Dateien:** `src/index.ts:6883–6928`, `tests/review19.test.ts:854–892`

Der konkrete Ausgangsfall ist abgesichert:

- eigener Create meldet einen Fehler;
- zwischenzeitlich erscheint eine passende unmarkierte Automation;
- keine Übernahme;
- keine Löschung;
- keine weitere Anlage;
- Reparaturfall bleibt über Neustarts sichtbar.

Der installierte Automationsvertrag unterstützt das verwendete optionale JSON-Feld `state` in Create-Eingabe und Automationsbeschreibung.

Ein tatsächlicher Create-/List-Rundlauf mit dem realen Desktop-Host wurde von mir nicht verifiziert.

---

# 9. Desktop, Host und Dokumentationsstatus

| Prüfpunkt | Ergebnis |
|---|---|
| Psychoscript-GUI und Manifest im Index | ✅ |
| Server- und GUI-Typecheck | ✅ |
| 20 GUI-Tests | ✅ |
| Panel erscheint nach Reload | ✅ Laut Auftraggeber |
| Vollständiger Editor-Klicktest | ⏳ Offen |
| Chat und frühere Chats | ⏳ Offen |
| Team-Board und Delegation | ⏳ Offen |
| Routinen einschließlich realer Marker-Rückgabe | ⏳ Offen |
| Import, Export und Dateioperationen | ⏳ Offen |
| W107: tatsächliche Read/Grep-Host-Semantik | ⏳ Offen |
| Achtzehntreview abgelegt | ✅ |
| Neunzehntreview-Bericht | Mit dieser Antwort geliefert |
| GitHub-CI `quality` | Erst nach Veröffentlichung prüfbar |

Die Bootstrap-Ausnahme in `AGENTS.md` bleibt für den ersten Commit grundsätzlich vorgesehen. Die fachlichen Freigabebedingungen sind noch nicht erfüllt.

---

# 10. Checkliste für das Zwanzigstreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K102:** Herkunftsprüfung für Lösch-Recovery vereinheitlichen.
- [ ] **K102:** W99-Positivfall mit gültigem Herkunftsnachweis erhalten und Legacy-Negativfall ergänzen.
- [ ] **K103:** Sämtliche sicherheitsrelevanten Get-Aufrufer an die tatsächliche Antwort-ID binden.
- [ ] **K103:** Falsche und fehlende Get-IDs bei Prompt-Zustellung, Teamänderung, Delegation und Löschung testen.
- [ ] **K104:** Reihenfolge der Session-Kompensation und Routinenwiederherstellung in `newChat` korrigieren.
- [ ] **K104:** Fehlende und archivierte Alt-Sessions mit kombinierten Fehlern und mehreren Neustarts prüfen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W135 – Mehrere Marker-Treffer trotz erfolgreicher direkter Create-Antwort absichern.
- [ ] W136 – Unvollständige Listen und Widersprüche zu `foundSessionID` berücksichtigen.
- [ ] W137 – Sämtliche Restore-Kompensationen vereinheitlichen.
- [ ] W138 – JSON-Vertrag für Code-, Event-Argumente und Automationszustand vervollständigen.
- [ ] W139 – Neue Herkunftsfelder in Legacy-Migrationsvergleich aufnehmen.
- [ ] W140 – Baseline, Marker und direkt journalisierte IDs konsistent prüfen.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] H68–H70 berücksichtigen.
- [ ] Alle bisherigen 327 Tests erhalten.
- [ ] Frühere Mehrdeutigkeits-, Trigger- und Zeitzonentests unter gültigen Herkunftsvoraussetzungen ausführen.
- [ ] Fehlgeschlagenen Reparatur-Write über vollständigen Neustart prüfen.
- [ ] W133 direkt aus der fehlgeschlagenen Harness-Instanz rekonstruieren.
- [ ] Fremde Prompt-Zustellung ausdrücklich ausschließen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` und `npm run check:whitespace` wiederholen.
- [ ] Allgemeinen Git-Whitespace-Check und beide Gitleaks-Scans durch den zuständigen Hauptagenten bestätigen.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Diesen Bericht unter `docs/reviews/2026-12-23-neunzehntreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Bootstrap-Stand erfasst | ✅ |
| Keine zusätzlichen Arbeitsbaumänderungen | ✅ |
| Quality-Chain erfolgreich | ✅ |
| 327 Tests erfolgreich | ✅ |
| Bisherige 315 Tests zahlenmäßig erhalten | ✅ |
| Zwölf zusätzliche Review-19-Tests | ✅ |
| Projekt-Whitespace-Check erfolgreich | ✅ |
| Allgemeiner Git-Whitespace-Check | ✅ Laut Auftraggeber |
| Beide lokalen Gitleaks-Scans | ✅ Laut Auftraggeber |
| Produktionsabhängigkeiten-Audit | ✅ Laut Auftraggeber |
| Achtzehntreview dokumentiert | ✅ |
| Sämtliche kritischen Findings geschlossen | ❌ |
| Vollständiger Desktop-Klicktest | ⏳ |
| Tatsächliche Read/Grep-Hostprüfung | ⏳ |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

**Endergebnis: 🔴 Nachreview erforderlich.**

Die höchste Priorität haben K102 und K103 wegen möglicher Übernahme, Veränderung oder Löschung fremder Ressourcen. K104 betrifft den möglichen dauerhaften Verlust einer aktiven Routine beim fehlgeschlagenen Chatwechsel.

Ich habe keine Dateien geändert, keinen Commit erstellt, keinen Push durchgeführt und Gitleaks nicht selbst ausgeführt. Der abschließende Git-Status bestätigt weiterhin ausschließlich die 92 gestagten Dateien.
