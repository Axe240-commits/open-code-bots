# Fünfzehntreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** Repo-Reviewer `bot-repo-reviewer-0sxab`
**Prüfgrundlage:** Vollständig gestagter Bootstrap-Stand gegen das [Vierzehntreview](docs/reviews/2026-12-23-vierzehntreview.md)

## 1. Gesamturteil

> **🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die lokale Quality-Chain ist vollständig grün. Die Änderungen beheben mehrere konkrete Fehlerabläufe des Vierzehntreviews. Insbesondere der Schutz negativer Abschlussnachweise, die Dateikonfliktprüfung beim entfernten Löschziel und die Behandlung von Memory-Lesefehlern sind deutlich verbessert.

Es verbleiben jedoch Fehler in der Wiederherstellung von Löschtransaktionen, der Bindung von Ersatzautomationen und der Eigentumsprüfung fehlender Zielsessions. Ein regulärer Löschfehler kann außerdem einen Agenten mit einer weiterhin aktiven, anschließend nicht mehr regulär reparierbaren Routine zurücklassen.

| Schweregrad | Anzahl | Kennungen |
|---|---:|---|
| 🔴 Kritisch | 6 | K83–K88 |
| 🟠 Warnung | 5 | W113–W117 |
| 🟡 Hinweis | 4 | H54–H57 |
| Bereits bekannte offene Host-Prüfung | 1 | W107 |

Die nachfolgend beschriebenen neuen Fehlerabläufe ergeben sich aus der statischen Prüfung der Kontrollflüsse und der vorhandenen Tests. Ich habe dafür keine zusätzlichen Testdateien angelegt.

---

## 2. Geprüfter Stand

### 2.1 Git-Arbeitsstand

Zu Beginn und zum Abschluss der Prüfung kontrolliert:

| Merkmal | Ergebnis |
|---|---|
| Repository | `open-code-bots` |
| Branch | `main` |
| Vorhandene Commits | 0 |
| Gestagte Dateien | 84 |
| Hinzugefügte Zeilen | 48.884 |
| Ungestagte Änderungen | Keine |
| Unversionierte Dateien | Keine |
| Vierzehntreview-Bericht | Vorhanden und gestagt |
| Eigene Dateiänderungen | Keine |
| Commit oder Push | Keiner |

Der Stand entspricht weiterhin der einmaligen Bootstrap-Situation aus `AGENTS.md`.

### 2.2 Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen die Git-Blob-IDs des Index zur Identifikation.

| Datei | Geprüfter Blob |
|---|---|
| `src/index.ts` | `ee1e197bf61b` |
| `tests/review15.test.ts` | `46e76bec6534` |
| `tests/review14.test.ts` | `5f60d4ec2d27` |
| `tests/review13.test.ts` | `b62fd93a53cf` |
| `tests/review8.test.ts` | `048eeccb36c3` |
| `tests/harness.ts` | `40db66016b86` |
| `README.md` | `53d047053bd2` |
| `PLAN.md` | `5bc02676500e` |
| `STATUS.md` | `ccdff6089c7f` |
| Vierzehntreview-Bericht | `3635f671c969` |

Die gegenüber dem Vierzehntreview unveränderten Bereiche umfassen unter anderem `src/permissions.ts`, `src/shell-policy.ts`, `src/types.ts`, die GUI, Manifest, CI-Konfiguration, Paketdateien und die 18 SVG-Icons.

Der fachliche Schwerpunkt der erneuten Prüfung lag auf den geänderten Implementierungen, ihren Aufrufern, den betroffenen älteren Regressionstests und den neuen Review-15-Tests.

---

## 3. Unabhängige technische Verifikation

### 3.1 Quality-Chain

`npm run check` wurde unabhängig ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| `oxlint src tests gui` | ✅ Erfolgreich |
| `tsc --noEmit` | ✅ Erfolgreich |
| `tsc -p gui/tsconfig.json --noEmit` | ✅ Erfolgreich |
| Vitest | ✅ 281/281 |
| Testdateien | ✅ 18/18 |
| Gesamtergebnis | ✅ Erfolgreich |

Vitest-Version: `5.1.2`
Testlauf innerhalb der Quality-Chain: 2,50 Sekunden.

Zusätzlich wurde ein zweiter Testlauf mit `npx vitest run --reporter=default` durchgeführt.

**Ergebnis:** erneut 281/281 Tests in 18/18 Dateien erfolgreich, Dauer 2,47 Sekunden.

### 3.2 Erhalt der bisherigen Tests

| Testbereich | Anzahl |
|---|---:|
| Server/RPC/Tools | 72 |
| Review 7 | 24 |
| Review 8 | 19 |
| Review 9 | 19 |
| Review 10 | 19 |
| Review 11 | 17 |
| Review 12 | 11 |
| Review 13 | 16 |
| Review 14 | 13 |
| **Review 15** | **11** |
| GUI-Plugin | 20 |
| Sonstige Tests | 40 |
| **Gesamt** | **281** |

Die bisherigen 270 Tests sind zahlenmäßig erhalten. Die elf neuen Tests wurden zusätzlich aufgenommen.

Die Suche nach üblichen Markierungen für übersprungene, deaktivierte oder exklusiv ausgeführte Tests ergab keine entsprechenden Testdeklarationen. Die Treffer für `skip` in `tests/harness.ts` betreffen Fehler-Injektionszähler.

**Prüfgrenze:** Der direkte Vergleich historischer Test-Blobs wurde durch das Berechtigungsprofil abgewiesen. Den unveränderten Erhalt jeder früheren Einzel-Assertion kann ich daher nicht vollständig bestätigen. Die aktuellen Tests und die im Vierzehntreview dokumentierten früheren Fehlerfälle habe ich fachlich abgeglichen.

### 3.3 Whitespace und Gitleaks

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| `npm run check:whitespace` | ✅ Erfolgreich | Unabhängig ausgeführt |
| `git diff --staged --check` | ✅ Laut Auftraggeber sauber | Eigene Ausführung abgewiesen |
| `gitleaks dir . --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |
| `gitleaks git --pre-commit --staged --redact --config .gitleaks.toml` | ✅ Laut Auftraggeber ohne Funde | Nicht selbst ausgeführt |

Der erlaubte Projekt-Whitespace-Check meldete:

```text
Staged whitespace check passed for 84 text file(s)
(0 binary file(s) skipped), including hidden and extensionless files.
```

Der allgemeine Git-Whitespace-Check wurde wegen fehlender interaktiver Freigabemöglichkeit abgewiesen.

Der Zugriff auf das angegebene externe Prüfprotokoll `/tmp/open-code-bots-review-16.raw.txt` war ebenfalls nicht erlaubt.

**Gitleaks wurde entsprechend dem ausdrücklichen Auftrag und der Review-Policy von mir nicht ausgeführt.**

---

## 4. Abgleich mit dem Vierzehntreview

### 4.1 Kritische Befunde K77–K82

| Befund | Ergebnis | Bewertung |
|---|---|---|
| K77 – Tatsächlicher Team-Endzustand | 🟠 Teilweise behoben | Alte Lead-ID, Duplikate und abweichendes Session-Verzeichnis werden erkannt. Fehlender oder `null`-Lead wird noch normalisiert. |
| K78 – Routinen- und Ersatz-Snapshots | 🟠 Teilweise behoben | Vollständiger Vergleich bei beiden vorhandenen ursprünglichen Snapshots. Bei fehlendem Original-Snapshot verbleibt eine Bindungslücke. |
| K79 – Vollständige Vorprüfung | 🟠 Teilweise behoben | Geplante und fehlgeschlagene Schritte sowie Dateikonflikte verbessert. Bestätigte, weiterhin vorhandene Automationen werden nicht durchgängig korrekt klassifiziert. |
| K80 – Negativer Abschlussnachweis | ✅ Kernfall bestätigt | Fehlgeschlagener Abschlussnachweis bei bereits passendem neuen Datensatz bleibt offen; reguläre Skill-Synchronisation wird verhindert. |
| K81 – Lead-Journal und indirekte Löschung | 🟠 Teilweise behoben | Session-ID, dritter Lead, fehlendes Team, direkte Agentenlöschung und Journalüberschneidungen sind berücksichtigt. Weitere Zustandsvarianten offen. |
| K82 – Eigentum fehlender Automationsziele | 🔴 Weiterhin offen | Fehlende gespeicherte Session-ID wird korrekt blockiert. Eine gespeicherte ID allein kann jedoch weiterhin als ausreichender Nachweis dienen. |

### 4.2 Warnungen W108–W112

| Befund | Ergebnis | Bewertung |
|---|---|---|
| W108 – Datenbestandssperren | 🟠 Weitgehend behoben | Zusätzliche Sperren vor Titeln, Memory, Boards, Teams und Delegation vorhanden. Weitere automatische Schreibpfade bleiben offen. |
| W109 – Fehlender Automationsstatus | 🟠 Weitgehend behoben | Mutierende Pfade verwenden überwiegend sichere Voreinstellungen. Anzeige und Typprüfung verbleiben. |
| W110 – Memory-Lesefehler | ✅ Bestätigt | Lesefehler nach Wiederherstellung verhindern den Abschluss und erhalten das Journal. |
| W111 – Verschwundene Team-Session | ✅ Kernfall bestätigt | Update- und Instruktionszweige journalisieren die verschwundene Session und entfernen die Referenz. |
| W112 – Ungültige Automationslisten | 🟠 Teilweise behoben | Ungültige äußere Antwortformen werden abgefangen. Ungültige einzelne Listeneinträge bleiben möglich. |
| W107 – Read/Grep-Host-Semantik | ⚪ Offen | Weiterhin keine unabhängige Bestätigung des tatsächlichen Hosts. |

### 4.3 Hinweise H50–H53

| Befund | Ergebnis |
|---|---|
| H50 – Isolierte K73-Fixtures | 🟠 Wesentlich verbessert; einzelne Varianten bleiben mehrfach fehlerhaft. |
| H51 – Verlorene Create-Antwort | ✅ Bestätigt; erfolgreiche Nachsuche und separate Fehlerfälle vorhanden. |
| H52 – Host-Snapshots und Neustarts | 🟠 Verbessert; vollständige Übernahme und wiederholte Neustarts noch nicht durchgängig umgesetzt. |
| H53 – Dokumentation und Verifikationsstatus | 🟠 Status korrekt als ausstehend markiert; einzelne Schutzgarantien bleiben zu weitgehend. |

---

# 5. Kritische Findings

## 🔴 K83 – Fehlender oder `null`-Lead wird vor dem Transaktionsabgleich ersetzt

**Bezug:** K77, K81
**Datei:** `src/index.ts:1323–1326, 689–693, 3030–3064, 3985–3991, 7093–7100`

Die neue Variante `loadTeams(true)` erhält doppelte Mitgliedschaften und eine vorhandene falsche Lead-ID. Das behebt wesentliche Teile von K77.

Sie verwendet jedoch weiterhin:

```ts
const leadID = preserveAllMemberships
  ? typeof input.leadID === "string"
    ? input.leadID
    : (memberIDs[0] ?? null)
```

`validateTeamPayload()` lässt sowohl `leadID: null` als auch eine fehlende Eigenschaft zu.

### Konkreter Fehlerablauf

1. Ein Löschjournal enthält einen Team-Snapshot mit Lead A und Mitglied B.
2. A wurde aus `agents.json` entfernt.
3. In `teams.json` steht nur noch B als Mitglied.
4. Der dort gespeicherte Lead ist `null`.
5. `loadTeams(true)` setzt B automatisch als Lead ein.
6. `teamMatchesCommittedAgentDeletion()` findet den erwarteten Lead B.
7. Die Recovery kann die Automation löschen und anschließend Sicherung sowie Journal entfernen.

Der tatsächliche gespeicherte Teamzustand enthält weiterhin keine bestätigte Lead-Zuordnung.

Dasselbe Problem betrifft den Lead-Abgleich in `reconcileTeamLeadJournals()`: Bei einem fehlenden gespeicherten Lead kann das erste Mitglied zum scheinbar bestätigten Transaktionszustand werden.

**Auswirkung:** Ein widersprüchlicher oder unvollständiger Datenbestand kann eine Host-Mutation und die endgültige Entfernung von Reparaturnachweisen ermöglichen.

**Fix:** Für den Transaktionsabgleich eine Darstellung verwenden, die `null`, fehlende Eigenschaften und tatsächlich vorhandene Werte unterscheidet. Ersatz-Leads erst nach erfolgreichem Abgleich bestimmen. Bei offenem Lösch- oder Lead-Journal keine fehlende Lead-Zuordnung durch einen Default bestätigen.

**Regression:**

- K77 mit `leadID: null`.
- K77 ohne `leadID`.
- Lead-Journal A → B mit fehlender gespeicherter Lead-Zuordnung.
- Jeweils Journal, Sicherung und Hostzustand über weitere Neustarts erhalten.

---

## 🔴 K84 – Ersatzroutine kann bei fehlendem ursprünglichem Snapshot eine abweichende Aufgabe aktivieren

**Bezug:** K78
**Datei:** `src/index.ts:1502–1535, 1694–1737, 2034–2037, 2435–2439, 2632–2684, 2720–2779`

Die neuen Vergleiche berücksichtigen Prompt, Trigger einschließlich Zeitzone, Name, bestätigten Automationsnamen und ursprüngliche Automations-ID.

Der Vergleich der Ersatzroutine befindet sich allerdings innerhalb folgender Bedingung:

```ts
if (agentSnapshot && oldAutomationSnapshot) {
  // ...
  if (
    replacement?.routine &&
    !sameConfigIgnoringId(replacement.routine, agentRoutine)
  ) {
    bindingConflict = true;
  }
}
```

Fehlt einer der beiden ursprünglichen Snapshots, wird dieser Vergleich übersprungen.

Die Wiederherstellung bevorzugt weiterhin:

```ts
const desiredRoutine =
  intent.replacement?.routine ??
  intent.oldAutomationSnapshot?.routine ??
  record.routine;
```

### Konkreter Fehlerablauf

- Der gespeicherte Agent und `agentSnapshot` enthalten Routine A.
- `oldAutomationSnapshot` fehlt.
- `replacement.routine` enthält Routine B mit einem abweichenden Prompt.
- Die alte Automation fehlt.
- Es gibt keine konkurrierende aktive Automation.
- Die Ersatz-Session gehört dem Agenten.

Der Parser erkennt keinen Bindungskonflikt. Der Datensatz passt zur zugelassenen Routinenmenge. Anschließend kann die Recovery Routine B erstellen und dauerhaft im Agentendatensatz übernehmen.

Zusätzlich lässt `agentRecordMatchesDeletion()` beim Vergleich der gespeicherten Routine weiterhin `automationName` außer Betracht.

**Auswirkung:** Eine beschädigte Transaktionsbeschreibung kann eine abweichende automatisierte Aufgabe aktivieren und persistieren.

**Fix:**

1. Eine bestätigte ursprüngliche Routinenkonfiguration bestimmen.
2. Jede vorhandene Ersatzroutine unabhängig von der Anzahl ursprünglicher Snapshots dagegen prüfen.
3. Den tatsächlich gespeicherten Agentendatensatz als weitere unabhängige Vergleichsgrundlage einbeziehen.
4. `automationName` in diesem Vergleich berücksichtigen.
5. Unvollständige Legacy-Journale nur bei eindeutig bestätigter Übernahme zulassen.

**Regression:** Einen vorhandenen Agenten mit ursprünglicher Routine A, fehlendem `oldAutomationSnapshot` und abweichender Ersatzroutine B starten. Keine Automationsanlage, keine Änderung von `agents.json`, keine Journalbereinigung zulassen.

---

## 🔴 K85 – Bestätigte Löschschritte können eine weiterhin vorhandene pausierte Automation übergehen

**Bezug:** K79, W104, W109
**Datei:** `src/index.ts:2017–2028, 2111–2154, 2369–2392, 2531–2594, 2632–2684`

Bei einem als `confirmed` markierten Automationsschritt wird der tatsächlich gefundene Host-Eintrag zunächst übersprungen:

```ts
if (step.state === "confirmed") {
  confirmedStepRequiresRestore = true;
  continue;
}
```

Bei der Ersatzsuche wird die alte Automations-ID ausgeschlossen. In der anschließenden allgemeinen Konfliktprüfung gilt:

```ts
if (status === "paused") continue;
```

Damit wird auch eine pausierte Automation mit genau der ursprünglichen, angeblich bereits gelöschten ID übergangen.

### Konkreter Fehlerablauf

1. Der Agent ist weiterhin vorhanden.
2. Das Löschjournal enthält die ursprüngliche Automation A mit `state: "confirmed"`.
3. Der Host liefert A weiterhin mit Status `paused`.
4. Die Session gehört dem Agenten.
5. Es existiert keine passende Ersatzautomation.
6. Die Vorprüfung nimmt Wiederherstellungsbedarf an und überspringt A.
7. Die Ausführung kann eine neue aktive Automation B anlegen.
8. Der Agent erhält B als neue Automations-ID.

Die pausierte ursprüngliche Automation A verbleibt beim Host.

Der bestehende W99-Test für eine **unabhängige** pausierte Automation ist sinnvoll. Er deckt die pausierte ursprüngliche Automation nicht ab.

**Auswirkung:** Eine bewusst pausierte Routine kann durch eine neue aktive Routine umgangen werden. Beim späteren Aktivieren von A entstehen zusätzlich doppelte Ausführungen.

**Fix:** Die ursprüngliche Automations-ID vor dem allgemeinen Konfliktscan gesondert bewerten. Eine weiterhin vorhandene, angeblich bestätigte Löschung ist ein widersprüchlicher Zustand. Pausierte ursprüngliche Ressourcen müssen die automatische Ersatzanlage sperren.

Vorprüfung und Ausführung sollten dieselbe Klassifikation verwenden.

**Regression:**

- `confirmed` + ursprüngliche Automation `paused`.
- `confirmed` + ursprüngliche Automation mit abweichender Konfiguration.
- `confirmed` + tatsächlich fehlende ursprüngliche Automation als positive Kontrolle.
- Bestehenden W99-Fall mit unabhängig pausierter Automation erhalten.

---

## 🔴 K86 – Fehlgeschlagene Löschung kann einen Agenten mit aktiver, anschließend blockierter Routine zurücklassen

**Bezug:** K79, K82
**Datei:** `src/index.ts:2007–2013, 2398–2411, 3176–3199, 5944–5973, 7699–7713, 8196–8206, 8543–8581, 8780–8864`

Dieser Fehler ist auch über eine regulär begonnene Agentenlöschung erreichbar.

Die Agenten-Sessions werden vor der Automation gelöscht. Ein Fehler oder Prozessabbruch zwischen diesen Schritten ist deshalb ein relevanter Wiederherstellungsfall.

### Konkreter Fehlerablauf

1. Agent A besitzt eine aktive Routine R mit Zielsession S.
2. `remove()` prüft die Routine erfolgreich.
3. S wird gelöscht und der Session-Schritt bestätigt.
4. Die Automationslöschung scheitert, während R beim Host erhalten bleibt.
5. Der Agent bleibt in `agents.json` vorhanden.
6. Nach dem Neustart bestätigt die Recovery anhand des Session-Löschschritts die Zuordnung von R.
7. Weil R weiterhin existiert, wird der fehlgeschlagene Automationsschritt aus dem Journal entfernt.
8. Der Agent verliert seine gespeicherte `sessionID`.
9. Das Löschjournal wird geschlossen.

Zurück bleibt:

```text
Agent vorhanden
sessionID = null
routine.enabled = true
routine.automationId = R
Host-Automation R vorhanden
Zielsession S fehlt
Löschjournal entfernt
```

Die neue `automationPauseState()`-Prüfung verlangt für eine vorhandene Automation eine gespeicherte Session-ID. Folglich werden unter anderem `newChat`, das reguläre Umhängen der Routine und eine erneute Agentenlöschung blockiert.

Eine vergleichbare Situation entsteht bei einem Abbruch nach der Session-Löschung und vor der Vormerkung des Automationsschritts. In diesem Fall erkennt die Vorprüfung überhaupt keine Automationsarbeit.

**Auswirkung:** Eine reguläre fehlgeschlagene Löschung kann einen dauerhaft blockierten Agenten mit verwaister aktiver Routine erzeugen. Der letzte dauerhafte Eigentumsnachweis ist anschließend verloren.

**Fix:**

- Vor dem Entfernen bestätigter Session-Referenzen alle weiterhin aktiven Routinen des betroffenen Agenten gegen diese Sessions prüfen.
- Bei einer noch vorhandenen Automation auf eine gelöschte Session den Reparaturnachweis erhalten.
- Die Routine über eine journalisierte Wiederherstellung an eine bestätigte neue Session binden oder den Konflikt ausdrücklich offenlassen.
- Das Löschjournal erst nach einem konsistenten Agenten-, Session- und Automationszustand schließen.

**Regression:**

- Tatsächliche Agentenlöschung mit erfolgreicher Session-Löschung und anschließend fehlgeschlagener Automationslöschung.
- Absturz zwischen Session-Löschung und Automationsvormerkung.
- Zwei weitere Neustarts mit den tatsächlich entstandenen Dateien und Host-Ressourcen.
- Anschließend `newChat`, `ensureSession`, `run` und `remove` prüfen.

---

## 🔴 K87 – Gespeicherte Session-ID und unvollständige Löschschritte ersetzen weiterhin einen Eigentumsnachweis

**Bezug:** K82, K73
**Datei:** `src/index.ts:1416–1425, 1951–1962, 5944–5973, 5976–6010, 6552–6562, 7881–7899, 8793–8810`

Die gemeinsame Prüfung unmittelbar vor der Automationslöschung ist vorhanden. Auch die ursprüngliche Variante mit `record.sessionID === null` ohne Löschjournal wird blockiert.

Die gemeinsame Funktion enthält jedoch:

```ts
if (record.sessionID === targetSession ||
    allowedDeletedTargets.has(targetSession)) return "valid";
```

Bei fehlender Host-Session genügt dadurch weiterhin die gespeicherte ID.

`saveAgent()` und `newChatInternal()` übergeben keine bestätigten gelöschten Ziele. Beide können eine Automation trotzdem löschen, sofern die gespeicherte ID und das Automationsziel übereinstimmen.

### Zusätzliche Schwäche im Journalparser

Der Parser normalisiert einen unbekannten oder fehlenden Eigentümertyp zu `"agent"` und einen unbekannten oder fehlenden Zustand zu `"planned"`.

Die spätere Prüfung akzeptiert sowohl `confirmed` als auch `planned`.

Ein unvollständiger Eintrag wie:

```json
{
  "sessionID": "session-gone"
}
```

kann daher zusammen mit `deletedSessions` als ausdrücklicher Agenten-Löschschritt behandelt werden.

Er besitzt ursprünglich weder eine ausdrückliche Eigentümerzuordnung noch einen bestätigten Löschzustand.

### Bestehender Testkonflikt

`tests/review8.test.ts:534–581` verlangt ausdrücklich, dass `ensureSession` und `run` eine Routine nach einer extern verschwundenen Session automatisch umhängen.

Diese Funktionalität muss mit der strengeren Eigentumsgarantie aus K82 fachlich vereinbart werden. Der aktuelle Code erfüllt die dokumentierte Anforderung eines expliziten Löschschritts in diesen Pfaden nicht.

**Auswirkung:** Eine Automation kann ohne unabhängig bestätigte vorhandene Zielsession beziehungsweise ohne ausreichend belegte Session-Löschung entfernt werden.

**Fix:**

1. Vorhandene Host-Session: vollständige Eigentumsprüfung.
2. Fehlende Host-Session: ausdrücklich validierten, dauerhaft gespeicherten Nachweis verlangen.
3. Fehlende oder ungültige Eigentümer- und Zustandsfelder als unbestätigt behandeln.
4. Für die bestehende automatische Reparatur extern verschwundener Sessions einen klar definierten und getesteten Eigentumsnachweis vorsehen.
5. Dieselben Kriterien in allen regulären und wiederherstellenden Löschpfaden verwenden.

**Regression:** Gespeicherte passende Session-ID bei fehlender Host-Session ausdrücklich mit und ohne Nachweis prüfen. Zusätzlich fehlende `ownerKind`- und `state`-Felder sowie ungültige Werte isoliert testen.

---

## 🔴 K88 – Strukturell ungültige Einträge können als bestätigte leere Automationsauskunft gelten

**Bezug:** W112
**Datei:** `src/index.ts:5218–5240, 5372–5404, 5811–5819, 5854–5873, 5982–5984, 7890–7944`

Die neue `automationList()`-Funktion behandelt ungültige äußere Antwortformen korrekt.

Bei den einzelnen Einträgen prüft sie lediglich:

```ts
item &&
typeof item === "object" &&
!Array.isArray(item)
```

Daher werden beispielsweise folgende Antworten akzeptiert:

```json
[{}]
```

```json
{"data":[{"id":null}]}
```

```json
{"data":[{"id":123}]}
```

`queryAutomation()` setzt nach einer solchen erfolgreichen äußeren Validierung `globalOk = true`.

Kann keine passende ID gefunden werden, ergibt sich anschließend `"missing"`.

### Konkreter Fehlerablauf

1. Eine aktive Routine A ist gespeichert und beim Host vorhanden.
2. Der Host liefert bei der Listenabfrage einen beschädigten Eintrag ohne brauchbare ID.
3. Die globale Abfrage gilt als erfolgreich.
4. Auch die ergänzende Verzeichnisabfrage liefert keinen identifizierbaren Eintrag.
5. A gilt als bestätigt fehlend.
6. `newChat()` kann die Löschung von A überspringen und eine neue Automation B erstellen.

A kann weiterhin existieren.

Auch die Nachsuche nach verlorener Create-Antwort kann einen passenden Kandidaten ohne gültige ID übernehmen und über `automationIDOf()` einen leeren String liefern.

**Auswirkung:** Doppelte Automationen, falsche Abschlussentscheidungen und Verlust benötigter Reparaturinformationen.

**Fix:**

- Jeden Eintrag mindestens auf eine ausdrücklich unterstützte, nicht leere String-ID prüfen.
- Doppelte IDs und widersprüchliche Identitätsfelder zurückweisen.
- Für mutierende Entscheidungen sämtliche benötigten Status-, Ziel- und Konfigurationsfelder typgerecht validieren.
- Eine unvollständige Liste als unbekannt behandeln.
- Eine erfolgreiche Kandidatensuche ohne gültige ID ausschließen.

**Regression:** Ungültige Listeneinträge zusätzlich zu den bisherigen ungültigen Antwortcontainern prüfen. Insbesondere `[{}]`, fehlende ID, `null`-ID, numerische ID, doppelte IDs und gemischte gültige/ungültige Listen aufnehmen.

---

# 6. Warnungen

## 🟠 W113 – Legitime Mitgliedschaftsänderungen können Lead-Journale dauerhaft blockieren

**Bezug:** K81
**Datei:** `src/index.ts:689–693, 9253–9259, 9278–9289, 9420–9445, 9510–9522`

Die Recovery verlangt gleichzeitig die Mitgliedschaft beider Lead-IDs:

```ts
if (!team.memberIDs.includes(entry.fromLeadId) ||
    !team.memberIDs.includes(entry.toLeadId)) continue;
```

Eine reguläre Teamänderung kann jedoch gleichzeitig den bisherigen Lead entfernen und einen anderen Lead einsetzen.

### Beispiel

- Vorher: Mitglieder A und B, Lead A.
- Nachher: Mitglieder B und C, Lead B.
- Host-Wechsel und `persistTeams()` erfolgreich.
- Entfernung des Lead-Journals scheitert.

Beim nächsten Start stimmen gespeicherter Lead und tatsächlicher Host-Lead beide mit B überein. A ist regulär kein Mitglied mehr. Das Journal bleibt dennoch offen und sperrt weitere Teamänderungen.

Der umgekehrte Fall ist ebenfalls relevant: Ein neu hinzugefügtes Mitglied wird Lead, während die Speicherung des neuen Teams scheitert.

**Fix:** Alte und neue Mitgliedschaften beziehungsweise die vollständigen relevanten Team-Snapshots journalisieren. Die erforderliche Mitgliedschaft abhängig vom tatsächlich bestätigten alten oder neuen Zustand prüfen.

---

## 🟠 W114 – Lead-Recovery bestätigt keine vorhandenen Agentendatensätze

**Bezug:** K81, W108
**Datei:** `src/index.ts:683–706, 723–736, 3822–3858, 3978–3991, 4427–4456`

Beim frühen Teamladen bleiben unbekannte Mitgliedschaften absichtlich erhalten.

Die Lead-Recovery prüft danach die IDs in `team.memberIDs`, aber keine Existenz der betreffenden Agenten über `getRecord()`.

`assertNoUnknownDeletionBase()` untersucht Abhängigkeiten offener Löschjournale. Existiert ausschließlich ein Lead-Journal, genügt diese Prüfung nicht, um eine fehlende `agents.json` auszuschließen.

**Risiko:** Eine Session kann auf eine inzwischen fehlende Agenten-ID umgestellt oder ein Journal trotz unbestätigter Agentengrundlage geschlossen werden.

**Fix:** Vor einer automatischen Lead-Kompensation die erforderlichen Agentendatensätze und den jeweiligen gültigen Teamzustand ausdrücklich bestätigen. Bei fehlendem Datenbestand das Journal erhalten.

---

## 🟠 W115 – Einzelne automatische Schreib- und Delegationspfade umgehen Reparatursperren

**Bezug:** W108, K81
**Datei:** `src/index.ts:3368–3374, 4229–4253, 5892–5941, 7100–7104, 7282–7287, 7398–7407, 7508–7514`

Die neuen Sperren in Memory-, Board-, Titel- und Team-RPC-Pfaden sind vorhanden.

Verbleibende Unterschiede:

### A. Legacy-Namensübernahme

`hydrateLegacyAutomationNames()` kann `persist()` aufrufen. `persist()` prüft nur die Agentengrundlage.

Bei lesbarer `agents.json`, fehlender abhängiger `teams.json` und offenem Agenten-Löschjournal kann diese automatische Migration dennoch Agentendaten schreiben.

### B. Skill-Synchronisation

`syncStoredSkillFiles()` sperrt unmittelbar betroffene Agenten und Routinenjournale. Die Funktion prüft keine globale unbekannte abhängige Datenbasis vor den übrigen Skill-Schreibvorgängen.

### C. Delegationswerkzeug

Das Delegationswerkzeug kontrolliert beide unbekannten Datenbestände. Die zusätzliche teamspezifische Sperre `assertNoOpenDeletionForTeam(team.id)` fehlt jedoch vor der Delegationsvormerkung und Session-Erstellung.

Die Board- und Nachrichtenwerkzeuge verwenden diese zusätzliche Sperre bereits.

**Fix:** Die erforderlichen Abhängigkeiten pro Mutation zentral festlegen. Automatische Migrationen und Skill-Schreibvorgänge bei unbekannter relevanter Grundlage zurückstellen. Vor einer Delegation auch offene Lead- und Löschreparaturen des konkreten Teams prüfen.

---

## 🟠 W116 – Automationsstatus wird weiterhin teilweise zu großzügig interpretiert

**Bezug:** W109
**Datei:** `src/index.ts:1942, 4558, 4631, 5363, 5423–5428, 5868–5872, 5970–5973, 5990`

Die mutierenden Pfade verwenden überwiegend keinen Standardwert `"active"` mehr.

In `agentView()` verbleibt jedoch:

```ts
String(info.status ?? "active")
```

Damit zeigt die Oberfläche eine Automation ohne bestätigten Status als aktiv an. Dieselbe Automation kann bei einer anschließenden Änderung wegen unbekannten Pausenzustands blockiert werden.

Zusätzlich verwenden mehrere sicherheitsrelevante Vergleiche weiterhin `String(status)`.

Beispielsweise wird ein fehlerhafter Wert `["active"]` dabei zum String `"active"`.

Der installierte Host-Vertrag definiert ausdrücklich die String-Literale `active`, `paused` und `done` in `node_modules/@opencode/schema/dist/automation.js:87`.

**Fix:** Statuswerte ohne implizite String-Konvertierung validieren. Bei fehlenden, ungültigen und unbekannten Werten `"unknown"` anzeigen und mutierende Entscheidungen sperren.

---

## 🟠 W117 – Zielsession für eine neu anzulegende Ersatzautomation wird teilweise erst nach dem Handoff geprüft

**Bezug:** K79
**Datei:** `src/index.ts:2042–2052, 2081–2133, 2261–2314, 2632–2649, 6060–6088, 6118–6146`

Die Vorprüfung bestätigt die Eigentümerschaft vorhandener Ersatzautomationen und gefundener Kandidaten.

Wenn keine passende Automation existiert, wird die vorgesehene Zielsession jedoch nicht in jedem Fall bereits während der Vorprüfung auf tatsächliches Eigentum geprüft.

Eine im Snapshot referenzierte vorhandene Session kann inzwischen fremd sein.

Dann kann die Recovery zunächst einen Team-Handoff zurücknehmen und erst beim späteren `ensureSession()` für die Ersatzautomation feststellen, dass die Session nicht mehr dem Agenten gehört.

Das Journal bleibt zwar offen, der Host wurde aber bereits verändert.

**Fix:** Vor der ersten Host-Mutation auch den tatsächlichen Sessionzustand für die geplante Ersatzanlage kontrollieren. Fehlende, archivierte, fremde und nicht abfragbare Sessions ausdrücklich unterscheiden.

**Regression:** Fehlende ursprüngliche Automation, bestätigter Handoff, keine Ersatzautomation und eine inzwischen fremde vorgesehene Zielsession kombinieren. Lead, Titel, Berechtigungen und Instruktionen müssen unverändert bleiben.

---

# 7. Hinweise zu Tests und Dokumentation

## 🟡 H54 – Einzelne Regressionstests können aus einem anderen Grund erfolgreich sein

**Bezug:** H50, K73, K79
**Dateien:** `tests/review14.test.ts:476–515, 573–605`, `tests/review15.test.ts:427–475, 517–546`

### K73

Die gemeinsame Basis-Fixture ist jetzt konsistent. Die abweichende Agenten-ID und die abweichende ursprüngliche Session werden wesentlich besser isoliert.

Im Fall „missing target without explicit step“ wird jedoch `automationDeletes` auf `aut-gone` geändert. Die ursprünglichen Routinen-Snapshots verwenden weiterhin `aut-A`.

Damit existiert zusätzlich ein Automations-ID-Konflikt.

Der neue K82-Test enthält einen besseren isolierten Vergleich für explizite und synthetische Schritte.

### K79

Der Test des fehlgeschlagenen Automationsschritts verwendet:

```ts
automationDeletes: [
  { automationId: "aut-live", state: "failed" }
]
```

Die geerbten ursprünglichen Snapshots enthalten weiterhin `aut-gone`.

Die frühe Prüfung zulässiger Automations-IDs in `src/index.ts:1822–1833` kann den Fall bereits blockieren. Der Test belegt deshalb nicht zuverlässig die beabsichtigte spätere Prüfung der abweichenden Live-Konfiguration.

**Fix:** Pro Variante genau die untersuchte Eigenschaft verändern. Für den fehlgeschlagenen Schritt dieselbe ID in beiden Snapshots, Löschschritt und Host verwenden. Ausschließlich den Live-Prompt abweichen lassen.

---

## 🟡 H55 – Mehrere kritische Tests erreichen den entscheidenden Ausführungspfad nicht

**Datei:** `tests/review15.test.ts:307–425, 730–831, 833–931, 994–1035`

- **K78:** Die Varianten verwenden eine leere Agentenliste. Dadurch prüfen sie vor allem die Sperre bei bereits entferntem Ziel. Die im Vierzehntreview beschriebene fehlerhafte Ersatzanlage bei vorhandenem Agenten wird nicht direkt ausgeführt.
- **K81:** Der Testname nennt die Überschneidung von Löschjournalen. Die enthaltenen Varianten prüfen vor allem ersetzte Session, dritten Lead, fehlendes Team und eine direkte Agentenlöschung bei offenem Lead-Journal. Ein gleichzeitig vorhandenes Lead- und Löschjournal beim Neustart fehlt.
- **K82:** Der reguläre Negativfall verwendet `sessionID: null`. Eine vorhandene gespeicherte ID bei fehlender Host-Session sowie der direkte `saveAgent()`-Pfad fehlen.
- **W108:** Im zweiten Titeltest wird eine Host-Session `session-mem-w108` bereitgestellt. Der zuvor gespeicherte Agent wird im Test nicht ausdrücklich mit dieser Session-ID verbunden. Die Titel-Schleife kann ihn daher bereits vor der untersuchten Sperre überspringen.

**Fix:** Diese Varianten ergänzen und jeweils eine positive Kontrolle mit ansonsten identischer Ausgangslage verwenden.

---

## 🟡 H56 – Neustarttests erhalten den Hostzustand weiterhin nicht vollständig und einheitlich

**Bezug:** H52
**Dateien:** `tests/harness.ts:115–129, 151–154, 178–200`, `tests/review13.test.ts:99–115, 1405–1414`, `tests/review15.test.ts:34–91, 408–411, 713–717, 918–929`

Bestätigte Verbesserungen:

- `cloneHost()` erhält explizite `undefined`-Werte.
- Fehlende Berechtigungen werden im Harness nicht mehr als leeres Array ersetzt.
- `restartFrom()` führt reservierte IDs über mehrere Neustarts fort.
- Die fehlgeschlagene Lead-Kompensation und der anschließende erfolgreiche Neustart sind enthalten.
- Der Testname in `tests/review8.test.ts:172` ist korrigiert.

Verbleibende Einschränkungen:

1. Der Harness ergänzt weiterhin Defaults für mehrere optionale Session-Felder, unter anderem Titel und Metadaten.
2. Manuell rekonstruierte Neustarts übernehmen reservierte IDs nicht zwingend.
3. Mehrere kombinierte Fehlerfälle werden lediglich über einen weiteren Neustart geprüft.
4. Die K82-Fixture übergibt zweimal dieselbe Automation. Der Harness speichert Automationen in einer Map nach ID; dadurch entsteht nur ein tatsächlicher Eintrag.
5. `dataFiles()` behandelt jeden Fehler beim Verzeichnislesen wie ein nicht vorhandenes Verzeichnis. Ein unerwarteter Lesefehler kann dadurch einen unvollständigen Neustartzustand erzeugen.

**Fix:** Einen gemeinsamen Neustarthelfer für alle Review-Tests verwenden, sämtliche erforderlichen Ressourcen und bereits vergebenen IDs übernehmen und unerwartete Lesefehler weiterreichen. Kritische kombinierte Fehlerfälle über mindestens zwei weitere Neustarts prüfen.

Doppelte Host-IDs direkt über die simulierte Listenantwort testen.

---

## 🟡 H57 – Dokumentierte Schutzgarantien überschreiten weiterhin die bestätigten Kontrollflüsse

**Bezug:** H53
**Dateien:** `README.md:79, 128–130`, `PLAN.md:203–211`, `STATUS.md:130–143`

Positiv:

- Der Vierzehntreview-Bericht ist vorhanden und gestagt.
- Die Testzahlen stimmen.
- Das Fünfzehntreview ist als ausstehend gekennzeichnet.
- Die Erledigt-Markierungen wurden noch nicht vorzeitig gesetzt.
- Die fehlende Desktop-Prüfung und die Read/Grep-Hostgrenze sind ausdrücklich dokumentiert.

Folgende Aussagen sind durch den geprüften Stand noch nicht vollständig abgesichert:

- unveränderte Rohdarstellung des gespeicherten Teamzustands;
- vollständige Bindung aller Ersatzroutinen;
- Klassifikation sämtlicher bestätigter Automationsschritte anhand des tatsächlichen Hosts;
- fehlende Zielsessions ausschließlich mit explizitem Löschschritt;
- vollständige Sperre aller Schreibvorgänge bei unbekannter abhängiger Grundlage;
- Automationsstatus vollständig ohne `active`-Fallback;
- strukturell vollständig geprüfte Automationslisten;
- vollständig isolierte Regressionstests.

**Fix:** Den Status der bestätigten Teilkorrekturen beibehalten, die verbleibenden Einschränkungen ergänzen und die entsprechenden Garantien nach Behebung erneut prüfen lassen.

---

# 8. Besonders positiv bestätigte Korrekturen

## 8.1 K80 – Schutz negativer Abschlussnachweise

**Dateien:** `src/index.ts:4230–4252, 4515–4605, 5259–5287`, `tests/review15.test.ts:626–728`

Der zentrale Fehler des Vierzehntreviews ist behoben.

Die Abschlussprüfung berücksichtigt nun:

- Agentenidentität;
- Session-ID und Session-Verzeichnis;
- vorherige Sessions;
- Agentenname;
- Routine einschließlich `automationName`;
- tatsächlichen Datensatz;
- Memory-Hash;
- vorhandene Skill-Dateien und deren Inhalt;
- tatsächliche Automation einschließlich aktivem Status;
- Session-Eigentum;
- verbleibende bekannte Automationen.

Scheitert die Verifikation bei einem bereits dem neuen Journalzustand entsprechenden Datensatz, wird das Journal als ungelöst geführt.

Die reguläre Skill-Synchronisation überspringt betroffene offene Routinenjournale.

Der neue Regressionstest stellt ausdrücklich sicher, dass `incompleteConfig` nicht die eigentliche Fehlerursache verdeckt.

Geprüft werden:

- fehlende Skill-Datei;
- abweichender Skill-Inhalt;
- falscher Memory-Hash;
- pausierte Automation;
- konsistenter positiver Abschluss.

**Bewertung:** Der ursprünglich gemeldete K80-Kernfall ist bestätigt.

## 8.2 W110 – Memory-Lesefehler nach Wiederherstellung

**Dateien:** `src/index.ts:3159–3165, 4174–4190, 7105–7111`, `tests/review15.test.ts:1061–1124`

Der frische Memory-Lesevorgang wird vor der Journalbereinigung durchgeführt.

Ein tatsächlicher Lesefehler führt zu einem sichtbaren Ladefehler. Das Journal bleibt erhalten. Der folgende erfolgreiche Neustart kann den wiederhergestellten Inhalt übernehmen.

**Bewertung:** Bestätigt.

## 8.3 W111 – Zwischenzeitlich verschwundene Team-Session

**Dateien:** `src/index.ts:8710–8759`, `tests/review15.test.ts:1126–1171`

Sowohl der Titel-/Berechtigungszweig als auch der Instruktionszweig behandeln eine zwischenzeitlich verschwundene Team-Session.

Die ID wird in `missingTeamSessions` aufgenommen. Erst nach der Journalaktualisierung wird die gespeicherte Session-Referenz entfernt.

Der Test erzeugt zusätzlich einen Fehler beim Entfernen des Löschjournals und prüft zwei Neustarts.

**Bewertung:** Der gemeldete Fehlerablauf ist behoben. Ein gesonderter Test für `instructions.entry.put()` wäre weiterhin sinnvoll.

## 8.4 H51 – Verlorene Create-Antwort mit erfolgreicher Nachsuche

**Datei:** `tests/review14.test.ts:1066–1126`

Die neue Prüfung trennt:

- verlorene Create-Antwort mit einzelnem pausierten Kandidaten;
- verlorene Create-Antwort mit einzelnem abgeschlossenen Kandidaten;
- verlorene Create-Antwort mit einzelnem aktiven Kandidaten;
- zusätzlichen Fehler der Automationsliste.

Der aktive Kontrollfall bestätigt außerdem die erfolgreiche Übernahme der bestehenden Automation ohne Doppelanlage.

**Bewertung:** Bestätigt.

---

# 9. Desktop-, Host- und Veröffentlichungsstatus

## 9.1 Desktop

Nach Angabe des Auftraggebers erscheint das Agents-Panel nach einem Reload.

Der vollständige manuelle Desktop-Klicktest steht weiterhin aus.

| Bereich | Status |
|---|---|
| Panel erscheint nach Reload | ✅ Laut Auftraggeber |
| Agenteneditor | ⏳ Offen |
| Agentenchat | ⏳ Offen |
| Frühere Chats | ⏳ Offen |
| Team-Board und Delegation | ⏳ Offen |
| Routinen | ⏳ Offen |
| Import und Export | ⏳ Offen |
| Dateioperationen | ⏳ Offen |

Die automatisierten GUI-Tests und die GUI-Typprüfung wurden erfolgreich ausgeführt.

## 9.2 W107 – Tatsächliche Read/Grep-Host-Semantik

**Status: weiterhin offen.**

Der installierte Server-Vertrag, das vorhandene Berechtigungsmodell und die Plugin-Tests erlauben keine unabhängige Bestätigung der tatsächlichen Read/Grep-Ressourcen- und Pattern-Auswertung des laufenden Hosts.

Der Permission-Hook behandelt in `src/index.ts:7659–7660` ausschließlich `shell`.

Die Einschränkung wird in `README.md:79` korrekt erläutert.

Eine bestätigte Schutzwirkung auf dem tatsächlichen Host kann ich für diese Read/Grep-Pfade weiterhin nicht bescheinigen.

## 9.3 Repository-Regeln und Veröffentlichung

Die Bootstrap-Ausnahme aus `AGENTS.md` ist weiterhin grundsätzlich einschlägig.

Die Voraussetzung eines erfolgreich abgeschlossenen unabhängigen Reviews ist noch nicht erfüllt.

- Kein Bootstrap-Commit freigegeben.
- Kein Push freigegeben.
- GitHub-CI `quality` mangels erstem Push noch ausstehend.
- Branch-Ruleset nach dem Bootstrap weiterhin ausstehend.

---

# 10. Checkliste für das Sechzehntreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K83:** Fehlenden und `null`-Lead bis zum Abschluss der Transaktionsprüfung unverändert erhalten.
- [ ] **K84:** Ersatzroutine bei sämtlichen zulässigen Snapshot-Kombinationen an die bestätigte Originalkonfiguration binden.
- [ ] **K85:** Weiterhin vorhandene ursprüngliche Automation bei bestätigtem Löschschritt gesondert klassifizieren; pausierte Originale vor aktiver Ersatzanlage schützen.
- [ ] **K86:** Nach Session-Löschung verbliebene aktive Routine vor Entfernung des Eigentumsnachweises und Journals konsistent reparieren.
- [ ] **K87:** Fehlende Zielsession nur mit ausreichendem ausdrücklich validiertem Nachweis akzeptieren; bestehende automatische Session-Reparatur erhalten.
- [ ] **K88:** Ungültige und mehrdeutige Automationslisteneinträge vor jeder Abwesenheits- oder Übernahmeentscheidung zurückweisen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W113 – Alte und neue Mitgliedschaftszustände bei Lead-Wechseln unterscheiden.
- [ ] W114 – Agentenexistenz und tatsächliche Agentengrundlage beim Lead-Abgleich bestätigen.
- [ ] W115 – Automatische Migrationen, Skill-Synchronisation und Delegationssperren vereinheitlichen.
- [ ] W116 – Status typgerecht prüfen und unbestätigte Zustände korrekt anzeigen.
- [ ] W117 – Eigentum der vorgesehenen Ersatz-Session vor Handoff-Mutationen prüfen.
- [ ] W107 – Tatsächliche Read/Grep-Host-Semantik unabhängig verifizieren.

## Priorität 3 – Tests und Dokumentation

- [ ] H54–H57 berücksichtigen.
- [ ] Alle bisherigen 281 Tests erhalten.
- [ ] Fehlgeschlagenen Automationsschritt mit konsistenten ursprünglichen IDs isoliert testen.
- [ ] Ersatzroutinen bei tatsächlich vorhandenem Agenten prüfen.
- [ ] Gleichzeitig vorhandene Lead- und Löschjournale testen.
- [ ] Fehlende Host-Session bei vorhandener gespeicherter ID prüfen.
- [ ] Tatsächlich entstandene reguläre Löschfehler und deren Neustartzustände übernehmen.
- [ ] Kritische kombinierte Fehler über mindestens zwei weitere Neustarts prüfen.
- [ ] Ursprüngliche und neue Ressourcen-IDs über Neustarts getrennt halten.
- [ ] Memory, Skill-Dateien, Titel, Instruktionen, Berechtigungen und Automationen vergleichen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` erneut erfolgreich ausführen.
- [ ] `npm run check:whitespace` erneut erfolgreich ausführen.
- [ ] `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Diesen Bericht als `docs/reviews/2026-12-23-fuenfzehntreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Bootstrap-Stand geprüft | ✅ |
| Keine zusätzlichen Arbeitsbaumänderungen | ✅ |
| Quality-Chain erfolgreich | ✅ |
| 281 Tests erfolgreich | ✅ |
| Elf zusätzliche Regressionstests vorhanden | ✅ |
| Projekt-Whitespace-Check erfolgreich | ✅ |
| Allgemeiner Git-Whitespace-Check | ✅ Laut Auftraggeber |
| Beide lokalen Gitleaks-Scans | ✅ Laut Auftraggeber |
| Vierzehntreview dokumentiert | ✅ |
| Sämtliche kritischen Findings geschlossen | ❌ |
| Vollständiger Desktop-Klicktest | ⏳ |
| Tatsächliche Read/Grep-Hostprüfung | ⏳ |
| **Bootstrap-Commit freigegeben** | **❌ Nein** |

**Endergebnis: 🔴 Nachreview erforderlich.**

Die größte Priorität hat K86, weil der Fehler über eine reguläre fehlgeschlagene Agentenlöschung erreichbar ist. Ebenfalls vor dem Bootstrap zu schließen sind die unzureichende Bindung von Ersatzroutinen, die Behandlung pausierter Originalautomationen und die verbleibenden Eigentumslücken.

Ich habe keine Dateien geändert, keinen Commit erstellt, keinen Push durchgeführt und Gitleaks nicht selbst ausgeführt.
