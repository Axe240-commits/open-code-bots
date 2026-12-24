# Elftreview – OpenCode Bots

**Datum:** 23.12.2026
**Repository:** `Axe240-commits/open-code-bots`
**Branch:** `main`, noch kein Commit
**Prüfgrundlage:** `docs/reviews/2026-12-23-zehntreview.md`, insbesondere Zeilen 969–1003
**Reviewer:** Repo-Reviewer `bot-repo-reviewer-0sxab`

## 1. Gesamturteil

**Keine Freigabe für den Bootstrap-Commit. Nachreview erforderlich.**

Die Quality-Chain ist vollständig grün. Mehrere Korrekturen des Zehntreviews greifen im vorgesehenen Normalfall. Bei der unabhängigen Prüfung sind jedoch weiterhin Fehler in der Session-Eigentumsprüfung, der Journalvalidierung, der automatischen Wiederherstellung und der Behandlung unbestätigter Host-Operationen erkennbar.

Besonders relevant sind mögliche Änderungen fremder Sessions, die Löschung fremder Automationen, der Verlust ursprünglicher Reparaturdaten und die automatische Übernahme einer unvollständigen Agentenkonfiguration.

| Kategorie | Ergebnis |
|---|---:|
| 🔴 Kritische Findings | 9 |
| 🟠 Warnungen | 7 |
| 🟡 Hinweise | 3 |
| Automatisierte Tests | **230/230 bestanden** |
| Testdateien | **14/14 bestanden** |
| Gestagte Dateien | 76 |
| Bootstrap-Freigabe | **Nein** |

Die nachfolgenden neuen Fehlerabläufe sind aus der statischen Prüfung der Implementierung abgeleitet. Ich habe dafür keine zusätzlichen Testdateien oder reproduzierenden Programme angelegt.

---

## 2. Geprüfter Stand

### 2.1 Git-Arbeitsstand

Zu Beginn und zum Abschluss unabhängig geprüft:

- Git-Repository vorhanden.
- Branch `main`.
- Noch keine Commits.
- 76 vollständig gestagte Dateien.
- 37.953 hinzugefügte Zeilen.
- Keine zusätzlichen ungestagten Änderungen.
- Keine unversionierten Dateien.

Mangels Commit-ID identifizieren folgende Git-Blob-IDs den geprüften Stand:

| Datei | Blob |
|---|---|
| `src/index.ts` | `547a9cea3f32` |
| `src/shell-policy.ts` | `4cdbcce0180a` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `gui/init.ts` | `0047420bf22f` |
| `tests/harness.ts` | `70a927672596` |
| `tests/review9.test.ts` | `f892a79f1c4b` |
| `tests/review10.test.ts` | `49fce2c56c48` |
| `tests/review11.test.ts` | `fc0732f37d9d` |
| `tests/permissions.test.ts` | `851a45362b3c` |
| `tests/gui-plugin.test.ts` | `b12e5b27ce86` |
| `README.md` | `73b1ae93c126` |
| `PLAN.md` | `56c16d0e6f11` |
| `STATUS.md` | `bd9076461c62` |
| Zehntreview | `4e69a823078b` |

### 2.2 Quality-Chain

`npm run check` wurde unabhängig erfolgreich ausgeführt.

| Prüfung | Ergebnis |
|---|---|
| `oxlint src tests gui` | ✅ |
| `tsc --noEmit` | ✅ |
| `tsc -p gui/tsconfig.json --noEmit` | ✅ |
| Vitest 5.1.2 | ✅ |
| Testdateien | 14/14 |
| Tests | 230/230 |
| Laufzeit des abschließenden Testlaufs | 1,63 s |

`npm run check:whitespace` wurde ebenfalls unabhängig erfolgreich ausgeführt:

```text
Staged whitespace check passed for 76 text file(s)
(0 binary file(s) skipped), including hidden and
extensionless files.
```

### 2.3 Prüfgrenzen

| Prüfung | Status |
|---|---|
| `git diff --staged --check` | Vom Hauptagenten als sauber gemeldet; eigene Ausführung durch das Berechtigungssystem abgewiesen |
| `gitleaks dir . --redact --config .gitleaks.toml` | Laut Hauptagent ohne Funde |
| `gitleaks git --pre-commit --staged --redact --config .gitleaks.toml` | Laut Hauptagent ohne Funde |
| Direkte Einsicht in das externe Prüfprotokoll | Zugriff auf externes Verzeichnis abgewiesen |
| Panel nach Desktop-Reload | Laut Auftraggeber bestätigt |
| Vollständiger Desktop-Klicktest | Offen |
| Tatsächliche Read/Grep-Matcher-Semantik | Unbestätigt |
| GitHub-CI | Vor Bootstrap-Push noch nicht ausführbar |

Gitleaks habe ich auftragsgemäß nicht selbst ausgeführt. Arbeitsdateien und Git-Index blieben unverändert.

---

## 3. Abgleich mit dem Zehntreview

### 3.1 Kritische Findings K45–K52

| ID | Bewertung | Ergebnis |
|---|---|---|
| K45 | 🟠 Teilweise bestätigt | Teamchat-Prüfungen verbessert; reguläre Agentensessions bleiben bei mehreren Mutationen ungeschützt. |
| K46 | 🔴 Offen | Journalbindung weiterhin unvollständig, insbesondere bei Automationslöschungen und Session-Zuordnungen. |
| K47 | 🟠 Teilweise bestätigt | Abhängige Persistierungen gesperrt; destruktive Host-Schritte können vorher stattfinden. |
| K48 | 🟢 Kernkorrektur bestätigt | Ursprüngliche frühere Chats werden akzeptiert und bestätigte Löschungen bereinigt. Regressionstest weiterhin unvollständig. |
| K49 | 🔴 Offen | Beschädigte Journale können bei unbekannter Datengrundlage erneut überschrieben werden; weitere Snapshot-Konflikte bleiben möglich. |
| K50 | 🟠 Teilweise bestätigt | Eigentümer und Signatur werden geprüft; widersprüchliche Automationszustände und Chat-Historie bleiben problematisch. |
| K51 | 🟠 Teilweise bestätigt | Ursprünglicher Name und normalisierter Prompt werden verwendet; ursprünglicher Arbeitsordner und kombinierte Fehlerfälle bleiben unzureichend abgesichert. |
| K52 | 🟠 Teilweise bestätigt | Frühe Markierung für bestehende Agenten vorhanden; Neuanlagen und erfolgreich abgeschlossene Transaktionen bleiben problematisch. |

### 3.2 Warnungen W81–W87

| ID | Bewertung | Ergebnis |
|---|---|---|
| W81 | 🟢 Bestätigt | Teamvorschlag wird nach dem Host-Abgleich erneut berechnet. |
| W82 | 🟠 Teilweise bestätigt | Cursor-Paginierung implementiert; unvollständige Suche und Eigentumsprüfung vor Verwendung bleiben offen. |
| W83 | 🔴 Offen | Erfolgreiche Wiederauffindung funktioniert; bei zusätzlichem Listenfehler oder Mehrdeutigkeit kann das Routine-Journal verloren gehen. |
| W84 | 🟠 Teilweise bestätigt | Abort-Handler verbessert und aktive Bereinigungen übersprungen; `stopTeam` und aktive Vormerkungen bleiben inkonsistent. |
| W85 | 🟠 Teilweise bestätigt | Titel und String-Anweisungen werden gelesen; Rechte, JSON-Werte und Startup-Titel bleiben offen. |
| W86 | 🟢 Bestätigt | Referenzgruppen werden durch Policy und registrierten Permission-Hook ausgeschlossen. |
| W87 | 🟠 Offen | Host-Semantik weiterhin ausdrücklich unbestätigt. |

### 3.3 Hinweise H37–H39

| ID | Bewertung | Ergebnis |
|---|---|---|
| H37 | 🟠 Teilweise bestätigt | Mehrere Tests verbessert; erhebliche Lücken bei Neustarts und kombinierten Fehlern bestehen fort. |
| H38 | 🟠 Teilweise bestätigt | Zehntreview abgelegt, aktuelle Testzahl dokumentiert; überholte Statusangaben und zu weitgehende Garantien vorhanden. |
| H39 | 🟠 Teilweise bestätigt | Geforderte isolierte Migrationsfälle ergänzt; weitere entscheidende Recovery-Felder fehlen im Vergleich. |

---

# 4. Kritische Findings

## 🔴 K53 – Reguläre Agentensessions können weiterhin fremde Chats verändern

**Bezug:** K45
**Datei:** `src/index.ts:750–756, 4369–4390, 4802–4809, 5154–5160, 5268–5285, 6142–6152, 6931–6948, 6981–7005`

Die gemeinsame Eigentumsprüfung `isAgentOwnSession()` ist vorhanden. Beim Start und bei bestimmten Lösch- beziehungsweise Interrupt-Operationen wird sie verwendet.

`ensureSession()` akzeptiert eine vorhandene Session dagegen allein anhand ihrer Existenz und ihres Archivierungszustands:

```ts
if (info && !info.time?.archived) return record.sessionID;
```

Dasselbe Problem besteht bei `routineSessionNeedsRepoint()`.

### Konkreter Ablauf

1. Agent A verweist aufgrund eines beschädigten oder veralteten Datensatzes auf die Session von Agent B.
2. Die Session existiert und ist aktiv.
3. `run(A)` übernimmt diese Session-ID.
4. Der Auftrag von A wird an den Chat von B gesendet.
5. Ein anschließendes Speichern von A kann außerdem Arbeitsordner, Modell oder Titel dieses Chats verändern.

Auch eine aktivierte Routine kann auf diese Weise eine fremde Session als Ziel übernehmen.

### Fix

- `isAgentOwnSession()` verbindlich vor jeder Verwendung einer bestehenden Agentensession einsetzen.
- Eigentum bei `ensureSession`, Routine-Repoint, `run`, Verzeichniswechsel, Modellwechsel und Titeländerung prüfen.
- Bei widersprüchlicher Zuordnung vor der ersten Mutation abbrechen.

**Regression:** Zwei Agenten mit derselben gespeicherten Session-ID sowie eine Agentenreferenz auf einen Teamchat. Keine fremden Prompts, Verschiebungen, Modellwechsel oder Titeländerungen zulassen.

---

## 🔴 K54 – Löschjournale können weiterhin unbeteiligte Automationen und Sessions ansprechen

**Bezug:** K46
**Datei:** `src/index.ts:1084–1150, 1275–1316, 1349–1359, 1442–1454, 1530–1557, 2035–2040, 2113–2117`

Die neue Journalbindung kontrolliert mehrere wichtige Beziehungen. Es verbleiben jedoch konkrete Lücken.

### A. Team-Löschjournal mit Automationslöschung

Im Zweig `parsed.kind === "team"` fehlt die Prüfung auf:

```ts
automationDeletes.length > 0
```

Ein Team-Löschjournal darf fachlich keine Agentenautomation löschen.

Ist das Team bereits aus `teams.json` entfernt, ruft die Recovery trotzdem `reconcileDeletionExternalSteps()` mit dem Zustand `absent` auf.

Eine enthaltene, noch vorhandene Automation wird anschließend über ihre ID gelöscht:

```ts
await deleteAutomation(step.automationId);
```

### B. Agentenjournal ohne bekannten ursprünglichen Automationszustand

Die Prüfung der Automations-IDs hängt von `oldKnown` ab.

Fehlt dieser Wert, werden vorhandene `automationDeletes` durch diese Prüfung überhaupt nicht eingeschränkt.

### C. Session- und Übergabeschritte

Bei Agentenlöschungen genügt für verschiedene Schritte eine bekannte Team-ID. Die konkrete Session-ID muss keinem entsprechenden Team-Snapshot entsprechen.

Auch `fromAgentId` und `toAgentId` werden nicht vollständig gegen den ursprünglichen Lead und den tatsächlich berechneten Nachfolger validiert.

Das ist besonders relevant, weil der installierte Host laut `node_modules/@opencode/protocol/dist/groups/session.js:154–155` Metadaten an Kind-Sessions vererben kann.

### Fix

- Teamjournale mit Automationslöschungen vollständig ablehnen.
- Jeden Session-Schritt an die konkrete Session des zugehörigen Snapshots binden.
- Agenten-Snapshot-ID, Legacy- und Ersatz-IDs auf Widerspruch prüfen.
- Übergaben gegen ursprünglichen und berechneten neuen Lead prüfen.
- Bei fehlenden Zuordnungsinformationen Journal unverändert offenlassen.

**Regression:** Bereits gelöschtes Team mit eingetragener fremder Automation sowie ein Agentenjournal mit gültiger Team-ID, aber abweichender Session oder abweichendem Übergabeziel.

---

## 🔴 K55 – Beschädigte Originaljournale werden bei fehlender Datengrundlage überschrieben

**Bezug:** K49
**Datei:** `src/index.ts:1183–1224, 1960–1975, 2021–2034`

Bei einem beschädigten Team-Snapshot wird weiterhin intern Folgendes gesetzt:

```ts
snapshotConflict = true;
teamSnapshots = [];
```

Die spätere Konfliktprüfung schützt das Originaljournal grundsätzlich. Allerdings erfolgt zuvor diese Behandlung:

```ts
if (check.state === "unknown") {
  await writeDeletionIntent(intent).catch(() => undefined);
  continue;
}
```

Erst anschließend werden `snapshotConflict` und `bindingConflict` geprüft.

### Konkreter Ablauf

1. Ein Löschjournal enthält gültige und beschädigte Team-Snapshots.
2. Die zugehörige `agents.json` oder `teams.json` fehlt.
3. Der Parser verwirft intern die Snapshot-Liste.
4. Die Recovery erhält den Zielzustand `unknown`.
5. Das normalisierte Journal wird zurückgeschrieben.
6. Die ursprünglichen Snapshot-Inhalte gehen verloren.

Die Kombination zweier Fehler umgeht damit den neuen Schutz.

Zusätzlich schreibt Zeile 2032 Journale mit fehlenden Snapshot-Mitgliedern erneut. Auch diese Journalinhalte bleiben somit nicht zwingend bytegenau erhalten.

### Fix

- Beschädigte oder widersprüchliche Journale vor allen Schreib- und Wiederherstellungsschritten abfangen.
- Bei unbekanntem Datenbestand das Originaljournal grundsätzlich unverändert lassen.
- Diagnosen getrennt vom ursprünglichen Journal führen.

**Regression:** Beschädigter Snapshot zusammen mit fehlender Basisdatei, mehreren ursprünglich gültigen Snapshots und mindestens zwei Neustarts. Den vollständigen ursprünglichen Dateiinhalt vergleichen.

---

## 🔴 K56 – Eine gesperrte Teamlöschung kann den Host-Chat bereits gelöscht haben

**Bezug:** K47
**Datei:** `src/index.ts:2296–2303, 2681–2704, 2775–2797, 7321–7340, 7376–7412, 7436–7452`

Die neue Sperre in `persistTeams()` verhindert das Überschreiben des Teamdatenbestands bei unbekanntem Agentenbestand.

Bei `removeTeam()` wird sie jedoch erst nach destruktiven Operationen erreicht.

### Konkreter Ablauf

1. `agents.json` fehlt und ein Agenten-Löschjournal ist offen.
2. `teams.json` enthält zusätzlich ein unbeteiligtes Team B mit eigenem Teamchat.
3. `removeTeam(B)` prüft das offene Journal nur auf direkte Betroffenheit.
4. Die Teamdateien werden verschoben.
5. Der Host-Chat von B wird gelöscht.
6. `persistTeams()` erkennt die fehlende Agentengrundlage und bricht ab.
7. Die lokalen Dateien können zurückgeholt werden. Der gelöschte Chat bleibt verloren.

Der neue Test `tests/review11.test.ts:238–289` verwendet für Team B ausdrücklich `sessionID: null`. Dadurch bleibt dieser Fehler unsichtbar.

### Fix

Alle benötigten Datenbestandssperren bereits vor Delegationsbereinigung, Dateiverschiebung, Session-Löschung und sonstigen Host-Mutationen prüfen.

Die Prüfung innerhalb von `persistTeams()` zusätzlich beibehalten.

**Regression:** Den vorhandenen Test um einen tatsächlich vorhandenen Teamchat und gespeicherte Teamdateien erweitern. Anschließend unveränderte Host-Ressourcen, Dateiinhalte und Journale prüfen.

---

## 🔴 K57 – Legacy-Ersatzautomationen können frühere Chats aus dem Agentendatensatz entfernen

**Bezug:** K48, K50
**Datei:** `src/index.ts:1258–1269, 1564–1582, 1630–1662, 1708–1718, 1757–1774, 2349–2353`

Die neue Prüfung einer bekannten Ersatzautomation kontrolliert inzwischen Eigentümer, Prompt, Namen, Action-Typ und Trigger einschließlich Zeitzone.

Beim Legacy-Fall mit ausschließlich einer Ersatz-ID wird jedoch ein künstlicher Session-Snapshot erzeugt:

```ts
{
  sessionID: null,
  sessionDirectory: null,
  previousSessions: [],
}
```

Später wird die tatsächliche Zielsession ergänzt. Die leere Historie bleibt bestehen.

`applySessionSnapshot()` ersetzt anschließend die bisherige Chat-Historie vollständig.

### Folgen

Ein Agent mit mehreren noch vorhandenen früheren Chats kann nach erfolgreicher Wiederherstellung seiner Ersatzautomation sämtliche gespeicherten Verweise auf diese Chats verlieren.

Die Host-Sessions können weiterhin existieren, während das Panel sie nicht mehr anbietet.

Zusätzlich akzeptiert der Legacy-Kompatibilitätszweig ohne Agenten- und alten Automations-Snapshot zunächst jeden aktuellen Agentenzustand. Eine gleichzeitig vorhandene, abweichende aktive Automation wird dadurch nicht zuverlässig als Konflikt erkannt.

### Fix

- Bei fehlendem Legacy-Snapshot die bestätigte bestehende Historie übernehmen.
- Ausschließlich nachweislich gelöschte Session-IDs entfernen.
- Eine abweichende weiterhin aktive Automation als Konflikt behandeln.
- Fehlende Historie und ausdrücklich gespeicherte leere Historie unterscheiden.

**Regression:** `tests/review11.test.ts:415–457` um mindestens zwei vorhandene frühere Chats und eine separate widersprüchliche aktive Automation erweitern.

---

## 🔴 K58 – Neue Agenten können nach frühem Routinefehler ohne ihr vorgesehenes Memory aktiviert werden

**Bezug:** K52
**Datei:** `src/index.ts:310–313, 3272–3277, 3605–3666, 4413–4415, 4746–4781, 4880–4900, 5192–5208`

Die frühzeitige Erfassung zusätzlicher Konfigurationsänderungen beginnt mit:

```ts
const nonRoutineConfigChanged =
  !!existing &&
  ...
```

Bei einer Agentenneuanlage wird `incompleteConfig` dadurch grundsätzlich nicht gesetzt.

Gleichzeitig enthält `createdRecord` bewusst kein Memory. Dieses soll separat gespeichert werden.

### Konkreter Ablauf

1. Ein neuer Agent wird mit Memory und aktiver Routine angelegt.
2. Die Automation entsteht erfolgreich.
3. Die Journalaktualisierung und die anschließende Entfernung der Automation scheitern.
4. Der Code verlässt `saveAgent()` vor `commitMemoryChange()`.
5. Beim Neustart findet die Recovery das Journal und die aktive Automation.
6. Der Agent wird aus `createdRecord` rekonstruiert.
7. Nicht vorhandenes Memory wird als leer behandelt.
8. Der Agent wird persistiert und das Journal kann entfernt werden.

Damit wird eine teilweise gespeicherte Konfiguration als vollständig behandelt.

### Fix

- Auch neue Agenten mit zusätzlicher noch unbestätigter Konfiguration markieren.
- Die vorgesehene separate Memory- und Skill-Persistierung transaktionsbezogen bestätigen.
- Eine automatische Übernahme erst nach bestätigter Vollständigkeit zulassen.
- Bestehende Recovery für vollständig rekonstruierbare Neuanlagen erhalten.

**Regression:** Neuanlage mit nicht leerem Memory, Skills und Routine; früher Journalfehler, fehlgeschlagene Kompensation, Fremd-Save und zwei Neustarts.

---

## 🔴 K59 – Unklare Automationsanlage kann weiterhin die letzte dauerhafte Zuordnung verlieren

**Bezug:** W83, K43
**Datei:** `src/index.ts:4279–4308, 4845–4900, 4978–4986, 6044–6094`

Die neue Wiederauffindung funktioniert, wenn die Host-Anlage eine unklare Antwort liefert und die unmittelbar folgende Automationsliste genau einen Treffer enthält.

Scheitert auch die Listenabfrage, bleibt ein anderer Ablauf bestehen:

```ts
} catch {
  matches = null;
}
```

Anschließend wird der ursprüngliche Fehler weitergegeben.

### Konkreter Ablauf

1. Die Automation wird extern erfolgreich erstellt.
2. Die Host-Antwort geht verloren.
3. Die unmittelbar folgende Listenabfrage schlägt ebenfalls fehl.
4. `createdAutomationID` bleibt leer.
5. Der Aufrufer behandelt den Vorgang wie eine regulär gescheiterte Anlage.
6. Existiert keine frühere Routine, wird `clearTx()` aufgerufen.
7. Das letzte Journal zur möglicherweise aktiven Automation verschwindet.

Bei einer früheren Routine kann zusätzlich deren Wiederherstellung angestoßen werden, obwohl die neue Automation bereits aktiv ist.

Mehrdeutige Signaturtreffer führen ebenfalls in einen gewöhnlichen Fehlerpfad.

### Fix

- Eindeutige Ablehnung und unbestätigten Ausgang als unterschiedliche Ergebnisse modellieren.
- Bei unbestätigtem Ausgang das ursprüngliche Journal einschließlich Zielsession und vollständiger Signatur erhalten.
- Bis zur Klärung weder die Zuordnung entfernen noch eine weitere Automation erzeugen.
- Dieselbe Behandlung bei Chatwechseln und Rücknahmen verwenden.

**Regression:** Erfolgreiche Anlage mit verlorener Antwort und anschließendem Listenfehler sowie zwei gleichwertige Signaturtreffer.

---

## 🔴 K60 – Routine-Recovery und reguläre Löschungen vertrauen weiterhin unbestätigten Automations-IDs

**Bezug:** K46, K50, H39
**Datei:** `src/index.ts:3278–3295, 3331–3359, 3370–3405, 3605–3628, 3834–3864, 4311–4319, 4827–4834, 6259–6268, 6720–6736`

Die verbesserte Signatur- und Eigentumsprüfung der Ersatzautomation innerhalb eines Löschjournals ist nicht durchgängig auf die übrige Automationsverwaltung übertragen.

Die Routine-Recovery lädt bekannte IDs direkt:

```ts
let liveNew = findAutomation(journal.newAutomationId);
let liveOld = findAutomation(restoredOldId) ?? findAutomation(oldAutomationId);
```

In verschiedenen nachfolgenden Zweigen genügt für die Übernahme der neuen Automation die passende Zielsession.

Für die Entfernung alter beziehungsweise vermeintlich übrig gebliebener Automationen genügt teilweise die ID allein.

Auch `automationPauseState()` prüft das Vorhandensein und den Pausenstatus. Die fachliche Zuordnung zur erwarteten Routine wird dabei nicht bestätigt.

### Folgen

Ein widersprüchliches Journal oder ein veralteter Agentendatensatz kann:

- eine Automation mit abweichender Konfiguration übernehmen;
- eine weiterhin benötigte Automation eines anderen Agenten entfernen;
- die falsche Routine bei einer normalen Agentenlöschung löschen.

### Fix

Eine gemeinsame Prüfung für Automationsübernahme und destruktive Automationsoperationen vorsehen:

- erwartete Automations-ID;
- tatsächliche Zielsession;
- Eigentümer und Fremdreferenzen;
- erwartete Action;
- Name, Prompt und vollständiger Trigger;
- zulässige Beziehung zwischen altem und neuem Transaktionszustand.

Bei einem Widerspruch den Reparaturfall offenlassen.

---

## 🔴 K61 – Wiedergefundene Delegationssessions werden vor der Verwendung nicht vollständig geprüft

**Bezug:** W82, W83, W84
**Datei:** `src/index.ts:566–605, 766–781, 4135–4149, 5584–5621, 5646–5649`

Die Suche nach einer Delegationsvormerkung prüft:

- Delegationskennzeichen;
- Vormerk-ID;
- vorhandene Session-ID.

Bei der Wiederauffindung nach einer unklaren Create-Antwort übernimmt `createDelegationSession()` den Treffer unmittelbar.

Vor der weiteren Verwendung erfolgt keine vollständige Prüfung durch `isDelegationOwnSession()`.

Die Session wird als aktiver Mitgliedschat registriert und kann einen Auftrag erhalten.

### Zusätzliche Lücke bei der Paginierung

Bei einem wiederholten Cursor wird die Suche abgebrochen:

```ts
if (seenCursors.has(cursorKey)) break;
```

Auch nach Erreichen der Obergrenze von 1.000 Seiten kann die Funktion anschließend einen einzelnen bisher gefundenen Treffer zurückgeben.

Damit wird eine unvollständige Suche unter Umständen als eindeutiges Ergebnis behandelt.

### Fix

- Einen wiedergefundenen Treffer vor Registrierung und Promptversand nochmals über den Host laden.
- Team-ID, Mitglied, Vormerk-ID und Fremdreferenzen vollständig prüfen.
- Bei Cursor-Schleifen, Seitenlimit oder unvollständiger Antwort die Suche als unbestätigt behandeln.
- Die Vormerkung bis zur eindeutigen Klärung erhalten.

**Regression:** Passende Vormerk-ID bei falschem Mitglied, falschem Team, regulärer Fremdreferenz und unterbrochener Cursorfolge.

---

# 5. Warnungen

## 🟠 W88 – Erfolgreich abgeschlossene Agentenlöschungen können dauerhaft als Reparaturfall hängen bleiben

**Datei:** `src/index.ts:1890–1900, 2018–2040, 6356–6362, 6774–6785, 6878–6880`

Die Recovery verlangt vor der Behandlung des Zielzustands, dass sämtliche Mitglieder der ursprünglichen Team-Snapshots noch existieren:

```ts
if (snapshot.memberIDs.some((memberID) => !getRecord(memberID))) {
  return false;
}
```

Ein erfolgreich gelöschter Agent fehlt erwartungsgemäß.

### Ablauf

1. Ein Agent war Mitglied mindestens eines Teams.
2. Die neuen Teamdaten und Agentendaten werden erfolgreich gespeichert.
3. Der Prozess endet vor der Journalbereinigung oder deren Dateilöschung schlägt fehl.
4. Beim Neustart ist der Agent im Datenbestand `absent`.
5. Die Mitgliederprüfung scheitert trotzdem am gelöschten Agenten.
6. Der Zweig zur Bereinigung einer abgeschlossenen Löschung wird nicht erreicht.

Das Journal und vorhandene Sicherungen können damit dauerhaft bestehen bleiben. Betroffene Teams bleiben für weitere Änderungen gesperrt.

**Fix:** Vorzustand und bestätigten Löschzustand getrennt prüfen. Bei `absent` die erwartete Abwesenheit des gelöschten Agenten berücksichtigen und den tatsächlichen Team-Endzustand validieren.

---

## 🟠 W89 – `incompleteConfig` kann erfolgreich gespeicherte Agenten dauerhaft sperren

**Datei:** `src/index.ts:3272–3277, 4634–4637, 4746–4781, 5221–5225, 5264–5268`

Die frühe Markierung verhindert die automatische Übernahme unvollständiger Änderungen bei bestehenden Agenten.

Nach erfolgreichem Speichern wird die Markierung jedoch nicht in einen bestätigten Abschlusszustand überführt. Der Code versucht unmittelbar, das Journal zu entfernen.

Fehler beim Entfernen werden verschluckt.

Beim nächsten Start führt jedes verbliebene Journal mit `incompleteConfig` unmittelbar zu einem offenen Reparaturfall. Die Prüfung des möglicherweise bereits vollständig gespeicherten Datensatzes wird übersprungen.

**Fix:** Einen dauerhaft bestätigten Abschlusszustand vor der Journalentfernung speichern oder bei der Recovery die vollständige Übereinstimmung von Datensatz, Memory, Skills und Automation prüfen.

**Regression:** Erfolgreicher Save mit Routine- und Konfigurationsänderung, anschließend fehlgeschlagenes Entfernen des Journals und zwei Neustarts.

---

## 🟠 W90 – Tatsächliche Host-Rechte und Anweisungswerte werden nicht vollständig wiederhergestellt

**Bezug:** W85
**Datei:** `src/index.ts:693–732, 1451–1465, 1497–1508, 5326–5338, 6317–6327, 6405–6433, 6674–6695`; `README.md:128`

Drei verbleibende Punkte:

1. Bei der Lead-Übergabe werden `TEAM_LEAD_PERMISSIONS` gesetzt. Die vorherigen Host-Berechtigungen werden weder gespeichert noch zurückgesetzt.
2. `readTeamInstructionEntry()` wandelt andere JSON-Werte mittels `JSON.stringify()` in Strings um. Der installierte Host erlaubt laut `node_modules/@opencode/schema/dist/instruction-entry.js:12–15` allgemeine JSON-Werte.
3. Nach der Journal-Recovery überschreibt die Startup-Titelaktualisierung einen gerade wiederhergestellten individuellen Teamtitel erneut mit dem automatisch generierten Titel.

Der neue Test `tests/review11.test.ts:741–768` bestätigt die unmittelbare Rücknahme eines String-Werts und Titels im selben Prozess. Die drei genannten Varianten bleiben ungeprüft.

**Fix:** Tatsächliche Rechte und unveränderte JSON-Werte einschließlich Abwesenheit journalisieren. Individuelle wiederhergestellte Titel beim Startup respektieren.

---

## 🟠 W91 – `stopTeam` und aktive Delegationsvormerkungen bleiben inkonsistent

**Bezug:** W84
**Datei:** `src/index.ts:858–865, 5506–5532, 5569–5606, 6188–6210, 7541–7576`

Der Abort-Handler prüft inzwischen die Vormerk-ID. `stopTeam()` übergibt an dieselbe Eigentumsfunktion dagegen nur Session-ID, Team-ID und Mitglied.

Dadurch gelten unterschiedliche Voraussetzungen für zwei Interrupt-Pfade.

Außerdem werden sämtliche Einträge in `pendingDelegationRuns` als offene Reparaturfälle angezeigt. Das betrifft auch eine regulär laufende, noch nicht abgeschlossene Session-Erstellung.

**Fix:**

- Vormerk-ID auch bei `stopTeam()` aus der aktiven Zuordnung übernehmen.
- Laufende Vormerkungen bis zum Abschluss oder tatsächlichen Fehler aus der Reparaturanzeige ausnehmen.
- Abbruch während und unmittelbar nach der Host-Anlage getrennt testen.

---

## 🟠 W92 – Die tatsächliche Read/Grep-Secret-Semantik bleibt unbestätigt

**Bezug:** W87
**Dateien:** `src/permissions.ts:83–176`, `src/index.ts:5828–5844`, `tests/permissions.test.ts:17–48`, `README.md:79`

Der registrierte Permission-Hook behandelt ausschließlich `shell`.

Die Read/Grep-Prüfungen verwenden weiterhin ein eigenes Matcher-Modell mit folgenden Annahmen:

- Zeichenklassen werden ausgewertet.
- `*` kann Verzeichnisgrenzen überschreiten.
- Die letzte passende Regel entscheidet.

Der tatsächliche OpenCode-Host wurde für diese Semantik nicht unabhängig bestätigt.

Die bestehende Einschränkung in der Dokumentation ist sinnvoll.

**Fix:** Die Secret-Matrix gegen den tatsächlich eingesetzten Host prüfen. Absolute Pfade, Groß-/Kleinschreibung, verschachtelte Verzeichnisse, Beispieldateien und die konkrete Ressourcenbildung von `grep` einbeziehen.

Eine tatsächliche Umgehung habe ich in diesem Review nicht praktisch nachgewiesen.

---

## 🟠 W93 – Der ursprüngliche Routine-Arbeitsordner ist bei der Wiederherstellung nicht immer gesichert

**Bezug:** K51
**Datei:** `src/index.ts:4345–4366, 4419–4447, 4458–4474, 4908–4914, 5066–5072`

Der ursprüngliche Agentenname wird jetzt korrekt in das Wiederherstellungstemplate übernommen.

Für den Arbeitsordner gilt jedoch:

```ts
directory: oldSession.sessionDirectory ?? template.directory,
```

Die beiden relevanten Save-Fehlerpfade übergeben als `template` den bereits bearbeiteten Agentendatensatz.

Fehlt ein ursprüngliches `sessionDirectory`, kann somit der neu gewählte Arbeitsordner für die Wiederherstellung der alten Routine verwendet werden.

Beim Erzeugen einer Ersatzsession verwendet `createFreshSession()` unmittelbar `record.directory`.

**Fix:** Bei der Rücknahme den ursprünglichen Agentendatensatz einschließlich ursprünglichem Arbeitsordner und Modell als Vorlage verwenden. Die vollständige tatsächlich erzeugte Konfiguration vorab festhalten.

**Regression:** Umbenennung und Ordnerwechsel bei fehlender beziehungsweise archivierter alter Session, zusätzlichem Journalfehler, fehlgeschlagener Kompensation und zwei Neustarts.

---

## 🟠 W94 – Die Legacy-Migration berücksichtigt nicht alle entscheidenden Recovery-Metadaten

**Bezug:** H39
**Datei:** `src/index.ts:2419–2452, 2537–2553, 2556–2567, 3285–3288, 3340–3359`

Der Vergleich vorhandener Migrationsziele wurde erheblich verbessert. Er umfasst inzwischen Agenten-ID, alte und neue Automations-ID, Routinen, Namen und Session-Snapshots.

Zwei verhaltensbestimmende Felder fehlen weiterhin:

- `recoveredOldAutomationId`
- `incompleteConfig`

Ein abweichendes Migrationsziel kann deshalb als identisch akzeptiert und das ursprüngliche Legacy-Journal entfernt werden.

Eine zusätzliche `recoveredOldAutomationId` fließt anschließend unter anderem in die Bereinigung vermeintlich übrig gebliebener Automationen ein.

**Fix:** Alle entscheidenden Recovery-Felder gegen den erwarteten Migrationszustand prüfen. Bei einem frisch migrierten Journal muss insbesondere `recoveredOldAutomationId` leer und `incompleteConfig` inaktiv sein.

---

# 6. Hinweise

## 🟡 H40 – Mehrere Regressionstests bilden den behaupteten Fehlerablauf weiterhin unvollständig ab

**Bezug:** H37

| Datei | Zeilen | Verbleibende Lücke |
|---|---:|---|
| `tests/review11.test.ts` | 189–234 | Der Testname verspricht bytegenauen Erhalt eines beschädigten Journals. Geprüft wird hier ein veralteter Lead und die Anzahl der Journale. |
| `tests/review11.test.ts` | 238–289 | Das unbeteiligte Team besitzt keinen Chat. Destruktive Host-Schritte vor der Datensperre bleiben unsichtbar. |
| `tests/review11.test.ts` | 291–363 | Das tatsächlich erzeugte Löschjournal wird nicht für den entscheidenden Neustart verwendet. |
| `tests/review11.test.ts` | 367–413 | Die angeblich fremde Session hat `agent: agent.id`. Der falsche Prompt verursacht den Konflikt. |
| `tests/review11.test.ts` | 415–457 | Legacy-Ersatz-ID ohne frühere Chats oder gleichzeitig vorhandene widersprüchliche Automation. |
| `tests/review11.test.ts` | 459–494 | Erfolgreiche Rücknahme nach fehlgeschlagener neuer Anlage. Kombinierter Journal- und Kompensationsfehler fehlt. |
| `tests/review11.test.ts` | 496–567 | Nur der vierte Journal-Schreibvorgang scheitert. Keine wiederholt fehlgeschlagene Markierung, kein weiterer Fremd-Save und kein zweiter Neustart. |
| `tests/review11.test.ts` | 617–694 | Cursor-Paginierung und Duplikate geprüft; Cursor-Schleife und unvollständige Suche fehlen. |
| `tests/review11.test.ts` | 696–739 | Verlorene Create-Antwort mit unmittelbar erfolgreicher Wiederauffindung. Listenfehler und Mehrdeutigkeit fehlen. |
| `tests/review11.test.ts` | 741–768 | Tatsächlicher Titel und String-Anweisung geprüft; fehlender Eintrag, Rechte, JSON-Werte und Neustart fehlen. |
| `tests/review10.test.ts` | 308–358 | Board-Inhalt inzwischen übernommen, aber nur ein einzelner fehlgeschlagener Persistierungsversuch. |
| `tests/review10.test.ts` | 743–778 | Tatsächliche Ergebnisse werden geprüft; ein expliziter Nachweis, dass die Löschung während der Sperre noch nicht abgeschlossen ist, fehlt. |
| `tests/review10.test.ts` | 917–971 | Erster Recovery-Versuch enthält weiterhin eine als gelöscht markierte, im Host aber vorhandene Session. |
| `tests/review9.test.ts` | 363–423 | Testname nennt beide Persistierungsreihenfolgen; tatsächlich wird ein einzelner vorbereiteter Zustand verwendet. |

Besonders auffällig ist der K48-Test mit dieser Fixture:

```ts
[`deletion-intents/${path.basename(await Promise.resolve("x"))}`]: "{}",
```

Der zugehörige Harness wird anschließend verworfen:

```ts
void h2;
```

Der entscheidende Neustart verwendet danach ein neu konstruiertes Journal mit anderer Transaktions-ID.

**Empfehlung:** Tatsächlich erzeugte Journaldateien, ursprüngliche Dateiinhalte und reale Host-Snapshots aus dem jeweiligen vorherigen Harness übernehmen. Die Fehlerpfade durch gezielte Assertions auf die tatsächlich ausgeführten Schritte absichern.

---

## 🟡 H41 – Neue Tests verlieren Harness-Instanzen und temporäre Verzeichnisse

**Dateien:** `tests/review11.test.ts:7–11, 323–357, 659–694`; `tests/harness.ts:58–64, 545–551`

Der globale `afterEach` bereinigt jeweils nur die aktuell in `harness` gespeicherte Instanz.

Im K48-Test wird `h2` erzeugt und anschließend verworfen. Im W82-Test wird ein zweiter Harness erstellt, bevor der erste bereinigt wurde.

Damit können temporäre Verzeichnisse zurückbleiben. Außerdem kann die Wiederherstellung von `XDG_CONFIG_HOME` auf den vorherigen, weiterhin existierenden Test-Harness zeigen.

Die zusätzliche Testisolation aus `tests/setup.ts` begrenzt das Risiko für die reale OpenCode-Konfiguration.

**Fix:** Jeden Harness vor dem nächsten vollständig bereinigen oder alle Instanzen in einer gemeinsamen Liste erfassen und in umgekehrter Reihenfolge schließen. Überflüssige Testinstanzen entfernen.

---

## 🟡 H42 – Review-Status und dokumentierte Schutzgarantien bleiben widersprüchlich

**Bezug:** H38
**Dateien:** `README.md:126–128`, `PLAN.md:185–192`, `STATUS.md:57, 69–77, 93, 109`

Folgende Angaben benötigen eine Aktualisierung:

- `README.md:126` nennt weiterhin eine ausstehende Bestätigung durch das Neuntreview.
- `PLAN.md:185` enthält denselben überholten Status.
- `PLAN.md:188` und `STATUS.md:57` nennen weiterhin eine ausstehende Bestätigung durch das Zehntreview.
- `STATUS.md:77` enthält gleichzeitig ausstehende Bestätigungen durch Elftreview und Neuntreview.
- `README.md:128` behauptet die Sicherung tatsächlicher Teamchat-Berechtigungen. Diese werden im untersuchten Rücknahmepfad nicht gesichert.
- `STATUS.md:70` beschreibt den bytegenauen Originalerhalt umfassender als die Implementierung.
- `STATUS.md:73–76` überschätzt einzelne Recovery- und Regressionstestgarantien.
- `STATUS.md:109` fordert den vollständigen Desktop-Test vor dem Elftreview. Dieser steht weiterhin aus.

**Fix:** Historische Review-Ergebnisse von gegenwärtigen Freigabebedingungen trennen und jede Schutzgarantie auf den tatsächlich bestätigten Umfang begrenzen.

Das Zehntreview ist korrekt unter `docs/reviews/2026-12-23-zehntreview.md` abgelegt.

---

# 7. Bestätigte Verbesserungen

## 7.1 K45 – Eigentumsprüfung bestehender Teamchats

**Datei:** `src/index.ts:4012–4029, 5311–5338, 6308–6327, 6628–6647, 7253–7268`

Für die überprüften Teamchat-Pfade sind die zusätzlichen Eigentumsprüfungen vorhanden.

Der Regressionstest `tests/review11.test.ts:94–129` prüft einen regulären Lead-Chat, der fälschlich als Teamchat gespeichert wurde, einschließlich:

- verweigerter Agentenlöschung;
- verweigerter Teamänderung;
- verweigertem Öffnen des Teamchats;
- unverändertem Lead;
- unveränderten Anweisungen.

Die verbleibende Lücke regulärer Agentensessions ist unter K53 beschrieben.

## 7.2 K48 – Bereinigung früherer gelöschter Chats

**Datei:** `src/index.ts:1830–1838, 2087–2111`

Der ursprüngliche Session-Snapshot mit bereits gelöschten früheren Chats wird wieder akzeptiert.

Die Recovery entfernt bestätigte Chat-Verweise und setzt bei fehlgeschlagener Persistierung den vorherigen Zustand zurück.

Die Kernkorrektur des Zehntreviews ist nachvollziehbar. Die Testqualität muss gemäß H40 verbessert werden.

## 7.3 W81 – Neuberechnung des Teamzustands

**Datei:** `src/index.ts:2058–2082, 2129–2159`

Die Wiederherstellung berechnet den Teamvorschlag nach dem externen Abgleich erneut.

Die Aktualisierung von `deletedSessions` wird dadurch im nachfolgenden Teamzustand berücksichtigt.

`tests/review11.test.ts:571–615` deckt den zugehörigen Fall ab.

## 7.4 W86 – Git-Show-Referenzgruppen

**Dateien:** `src/shell-policy.ts:156–176, 599–605, 656–673`; `tests/permissions.test.ts:301–315`; `tests/review11.test.ts:867–888`

Die eigene `GIT_SHOW_FLAGS`-Menge enthält keine Referenzgruppen mehr.

Die folgenden Varianten werden in beiden restriktiven Presets geprüft:

- `git show --all --stat`
- `git show --branches --stat`
- `git show --tags --stat`
- `git show --remotes --stat`

Erwartetes Ergebnis:

| Preset | Ergebnis |
|---|---|
| `review` | `ask` |
| `readonly` | `deny` |

Der zulässige Metadatenaufruf `git show --stat` bleibt erhalten.

Sowohl die direkte Policy-Prüfung als auch der registrierte Permission-Hook sind durch erfolgreiche Tests abgedeckt.

**W86 ist bestätigt.**

## 7.5 H39 – Erweiterte Legacy-Migrationstests

**Datei:** `tests/review11.test.ts:771–865`

Zusätzlich abgesichert sind:

- beschädigtes Ziel-JSON;
- identische Agenten-ID mit abweichender Automations-ID;
- widersprüchlicher Session-Snapshot;
- passendes vorhandenes Ziel einer unterbrochenen Migration.

Die geforderten grundlegenden Varianten sind damit vorhanden. W94 beschreibt die verbleibende Vergleichslücke.

---

# 8. Testbestand und GUI

## 8.1 Erhalt der bisherigen Tests

Die Testzahl ist gegenüber dem Zehntreview konsistent gestiegen:

| Bereich | Tests |
|---|---:|
| Server | 72 |
| Review 7 | 24 |
| Review 8 | 19 |
| Review 9 | 19 |
| Review 10 | 19 |
| GUI-Plugin | 20 |
| Sonstige bisherige Tests | 39 |
| **Bisheriger Bestand** | **212** |
| Neue Review-11-Tests | 17 |
| Zusätzlicher Permission-Test | 1 |
| **Gesamt** | **230** |

Bei der Suche nach übersprungenen, fokussierten oder als erwarteter Fehler markierten Tests ergaben sich keine relevanten Treffer.

Mehrere bisherige Testdateien besitzen weiterhin dieselben Git-Blobs wie im Zehntreview. Review 9, Review 10, Permission-Tests und Harness wurden geändert.

**Bewertung:** Der bisherige Testumfang ist zahlenmäßig erhalten. Eine vollständige Identitätsprüfung jeder früheren Assertion ist aufgrund der fehlenden Commit-Historie und des eingeschränkten historischen Blob-Zugriffs nicht möglich.

Die geänderte Erwartung in `tests/review9.test.ts:741–749` ist fachlich sinnvoll: Bei unbestätigter Memory-Änderung bleibt das Journal offen.

## 8.2 GUI-Tests

`gui/init.ts` und `tests/gui-plugin.test.ts` sind gegenüber dem Zehntreview anhand ihrer Blob-IDs unverändert.

Die 20 automatisierten GUI-Tests sind Bestandteil des erfolgreichen Gesamtprüflaufs.

Abgedeckt sind unter anderem:

- Manifest und Einstiegspunkt;
- Avatar-SVGs;
- Panel, Menü, Command und Editor;
- Agentenspeicherung und Fehleranzeige;
- Chat-Erstellung und Öffnen bestehender Chats;
- Team-Board und Konflikte;
- verspätete Lade- und Speicherantworten;
- Routinen mit Intervall und Zeitzone;
- Skill-Dialog und Validierung;
- Dateiimport und -export;
- Löschbestätigungen;
- verweigerte Host-Capabilities.

Der GUI-Typecheck gegen die installierten Contract-Typen ist erfolgreich.

### Manuelle Desktop-Prüfung

| Funktion | Ergebnis |
|---|---|
| Panel nach Reload sichtbar | ✅ Laut Auftraggeber |
| Agent erstellen und bearbeiten | ⬜ Offen |
| Chat öffnen, wechseln und starten | ⬜ Offen |
| Team-Board und Delegation | ⬜ Offen |
| Routine anlegen und ändern | ⬜ Offen |
| Dateiimport und -export | ⬜ Offen |

Die automatisierten GUI-Tests bleiben eine gute Grundlage. Die tatsächliche Bedienung im Desktop-Host ist weiterhin eine offene Freigabebedingung.

---

# 9. Checkliste für das Zwölftreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K53:** Eigentumsprüfung vor sämtlichen Änderungen und Promptversand bestehender Agentensessions.
- [ ] **K54:** Vollständige Transaktionsbindung aller Session-, Übergabe- und Automationslöschschritte.
- [ ] **K55:** Originaljournale auch bei gleichzeitig fehlender Datengrundlage unverändert erhalten.
- [ ] **K56:** Datenbestandssperren vor sämtlichen destruktiven Host-Operationen prüfen.
- [ ] **K57:** Bestehende Chat-Historie bei Legacy-Ersatzautomationen erhalten und widersprüchliche aktive Automationen erkennen.
- [ ] **K58:** Neue Agenten mit unbestätigtem Memory und weiteren Konfigurationsbestandteilen vor automatischer Teilübernahme schützen.
- [ ] **K59:** Unbestätigte Automationsanlagen auch bei zusätzlichem Listenfehler oder Mehrdeutigkeit dauerhaft nachvollziehbar halten.
- [ ] **K60:** Automationszuordnung vor sämtlichen Übernahmen und Löschungen verbindlich bestätigen.
- [ ] **K61:** Wiedergefundene Delegationssessions vor Verwendung vollständig prüfen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W88 – Erfolgreich abgeschlossene Agentenlöschungen nach Absturz vollständig bereinigen.
- [ ] W89 – Abgeschlossene Routine-Transaktionen trotz fehlgeschlagener Journalentfernung erkennen.
- [ ] W90 – Tatsächliche Host-Rechte, Anweisungswerte und individuelle Titel erhalten.
- [ ] W91 – Vormerk-ID-Prüfung und Anzeige aktiver Delegationen vereinheitlichen.
- [ ] W92 – Read/Grep-Secret-Matrix gegen die tatsächliche Host-Semantik prüfen.
- [ ] W93 – Ursprüngliche vollständige Konfiguration für Routine-Rücknahmen verwenden.
- [ ] W94 – Sämtliche entscheidenden Recovery-Metadaten beim Legacy-Abgleich berücksichtigen.

## Priorität 3 – Tests und Dokumentation

- [ ] H40–H42 berücksichtigen.
- [ ] Bestehende 230 Tests erhalten.
- [ ] Tatsächliche entstandene Journale für Neustarttests wiederverwenden.
- [ ] Kombinierte Fehler mit mindestens zwei Neustarts prüfen.
- [ ] Agenten- und Teamdateien, Memory, Skills, Sessions und Automationen nach jedem Fehler vergleichen.
- [ ] Temporäre Harness-Instanzen vollständig bereinigen.
- [ ] Vollständigen manuellen Desktop-Klicktest durchführen und dokumentieren.
- [ ] `npm run check` erneut erfolgreich ausführen.
- [ ] `npm run check:whitespace` erneut erfolgreich ausführen.
- [ ] Allgemeines `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Elftreview unter `docs/reviews/2026-12-23-elftreview.md` ablegen.
- [ ] Vollständigen aktualisierten Stand erneut unabhängig prüfen lassen.

---

# 10. Abschließende Entscheidung

| Freigabebedingung | Status |
|---|---|
| Vollständig gestagter Arbeitsstand | ✅ |
| Lint | ✅ |
| Server- und GUI-Typecheck | ✅ |
| 230 automatisierte Tests | ✅ |
| Projekt-Whitespace-Prüfung | ✅ |
| Allgemeine Git-Whitespace-Prüfung | ✅ Laut Hauptagent |
| Lokale Gitleaks-Scans | ✅ Laut Hauptagent |
| Session- und Automationseigentum | ❌ |
| Vollständige Journalintegrität | ❌ |
| Sichere Wiederherstellung nach kombinierten Fehlern | ❌ |
| Tatsächliche Host-Matcher-Semantik | ⬜ |
| Vollständiger Desktop-Klicktest | ⬜ |
| Dokumentierte Schutzgarantien | 🟠 |

**Ergebnis: Nachreview erforderlich.**

Die Bootstrap-Ausnahme aus `AGENTS.md` setzt ein bestandenes unabhängiges Review voraus. Diese Voraussetzung ist für den geprüften Stand noch nicht erfüllt.

**Kein Bootstrap-Commit, kein Push und keine Freigabe.**

Es wurden keine Repository-Dateien geändert, keine Commits erstellt und keine Pushes durchgeführt.
