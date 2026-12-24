# Zweitreview – OpenCode Bots

**Datum:** 16.12.2026, 23:14 Uhr MEZ
**Reviewer:** Repo-Reviewer · GPT-6.3 Astra
**Prüfstand:** `main`, vollständig gestaged, noch kein Commit
**Umfang:** 42 Dateien, 15.077 hinzugefügte Zeilen

## Gesamtergebnis: 🔴 Nachreview erforderlich

Die Überarbeitung ist ein deutlicher Fortschritt. Insbesondere die neuen Server-Tests, die getrennten Delegationssessions, der Schutz vor beschädigten JSON-Dateien und die CI-Umstellung sind sinnvoll umgesetzt.

**Es verbleiben jedoch drei kritische Findings.** Eines betrifft die neue Shell-Policy, zwei betreffen Fehlerpfade beim Umgang mit Routinen und bestehenden Teamchats.

Der erste Push sollte erst nach deren Behebung erfolgen.

---

# 1. Ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| Git-Status und Branch | ✅ `main`, noch kein Commit |
| Gestagter Arbeitsstand | ✅ 42 Dateien |
| Ungestagter Diff vor und nach Prüfung | ✅ Leer |
| `git diff --staged --check` | ✅ Bestanden |
| `npm run check` | ✅ Bestanden |
| Oxlint | ✅ Bestanden |
| TypeScript inklusive Tests | ✅ Bestanden |
| Vitest | ✅ 42/42 Tests, 6 Testdateien |
| Server-/RPC-/Tool-Tests | ✅ 19 Tests |
| Vite-Build | ✅ Erfolgreich, bekannte Warnung |
| Bundle-Abgleich | ✅ Identisch mit gestagtem Stand |
| CI-Workflow | ✅ Statisch geprüft |
| Gitleaks-Version und Release-Asset | ✅ Existenz über GitHub bestätigt |
| Gitleaks-Konfiguration | ✅ Statisch geprüft |
| Lokaler Secret-Scan | ℹ️ Laut Auftraggeber sauber; nicht selbst ausgeführt |
| Hindsight-Doppelanbindung | ✅ Keine gefunden |

### Tatsächliches Testergebnis

```text
Test Files  6 passed (6)
     Tests  42 passed (42)
  Duration  275ms

vite v7.3.8
✓ 11 modules transformed.
./gui-experimental.cjs  135.62 kB │ gzip: 40.08 kB
✓ built in 193ms
```

Der anschließende Abgleich mit `git diff --exit-code -- gui-experimental.cjs` war erfolgreich.

### Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen folgende gekürzte Git-Blob-IDs als Referenz für das Review:

| Datei | Blob-ID |
|---|---|
| `src/index.ts` | `a5042320a1f8` |
| `src/shell-policy.ts` | `a7a8a2850046` |
| `src/permissions.ts` | `b5bc01ccce0f` |
| `src/gui/AgentsPanel.tsx` | `8726ec1de0fa` |
| `tests/harness.ts` | `49215b305f9f` |
| `tests/server.test.ts` | `1250ce6cf9b4` |
| `.github/workflows/ci.yml` | `ff51755cc81c` |
| `gui-experimental.cjs` | `aee674440f69` |

---

# 2. Abgleich mit dem Erstreview

Legende: ✅ behoben · 🟡 teilweise behoben · 🔴 kritischer Restbefund

| ID | Ursprünglicher Befund | Status | Nachweis / Restproblem |
|---|---|---|---|
| K1 | Zu breite Shell-Rechte | 🔴 | Restriktive Grundregeln vorhanden, aber Allowlist weiterhin zu weit und Secret-Schutz regressiert |
| K2 | Teamrechte bleiben in persönlichen Chats | ✅ | Eigene Delegationssessions, Identitätsprüfung und `finally`-Cleanup; Restprobleme beim Abbruch separat bewertet |
| K3 | Ladefehler vernichten Datenbestände | ✅ | Fehlerzustand blockiert RPC und Tools; beschädigte JSON-Dateien und Lesefehler getestet |
| W1 | Skill-Isolation | 🟡 | Standardfälle und `custom.deny` korrigiert; ungeprüfte Skill-IDs und `custom.ask` verbleiben |
| W2 | Routinen unnötig neu erstellt | 🟡 | Unveränderte Konfiguration bleibt erhalten; echter Pausenzustand bei Neuerstellung nicht gesichert |
| W3 | Routine bleibt im alten Chat | 🔴 | Normalfall korrigiert, Fehler beim Umstellen kann aktive Routine verwaisen lassen |
| W4 | Session-Verlust bei API-Fehler | 🟡 | Timeout getestet; zu großzügige Fehlerklassifizierung verbleibt |
| W5 | Parallele Schreibzugriffe | 🟡 | Parallele Appends geschützt; veraltete Editorstände können Änderungen überschreiben |
| W6 | Unsichere Datenpfade | 🟡 | ID-Prüfung und lexikalische Pfadgrenzen vorhanden; Symlinks nicht abgesichert |
| W7 | Agentenlöschung zerstört Teamchat | 🔴 | Dialog und Normalfall korrigiert; fehlgeschlagener Lead-Wechsel löscht weiterhin den Chat |
| W8 | Custom-Cron nicht erreichbar | ✅ | Separater Bearbeitungsmodus implementiert; UI-Regressionstest fehlt |
| W9 | Avatarverlust beim Export | ✅ | Export ergänzt und Roundtrip getestet |
| W10 | Persönlicher Infrastruktur-Hostname | ✅ | Entfernt |
| W11 | Delegationslimit pro Lauf | 🟡 | Zähler an Nachrichten-ID, nicht nachweislich an vollständige Ausführung gebunden |
| W12 | Fehlende Server-Tests | ✅ | 19 neue Server-/RPC-/Tool-Tests |
| W13 | Unvollständiger CI-Secret-Scan | ✅ | Gepinnte CLI und vollständige Git-Historie |
| W14 | Fehlende PR-Leserechte | ✅ | `pull-requests: read` vorhanden |

**Bilanz:** 8 vollständig behoben, 6 teilweise behoben, 3 mit kritischem Restbefund.

---

# 3. 🔴 Kritische Findings

## K4 – Neue Shell-Policy lässt sensible Operationen zu

**Dateien:**

- `src/shell-policy.ts:198–209, 224–248`
- `src/permissions.ts:59–67, 148–157`
- `src/index.ts:1566–1578`
- `tests/permissions.test.ts:57–105`
- `README.md:80–81`

### Befund

Die bisherige generelle Shell-Freigabe wurde korrekt entfernt. Der neue Ansatz mit restriktiven Grundregeln und einem Permission-Hook ist grundsätzlich erheblich besser.

Allerdings prüft `isSafeGh()` bei verschiedenen Unterbefehlen nur deren Namen und nicht die vollständigen Optionen.

Beispielsweise wird bei der GitHub-Authentifizierungsstatusabfrage jede weitere Option akzeptiert. Die lokal geprüfte CLI-Hilfe bestätigt, dass dieser Unterbefehl auch eine Option zur Klartextausgabe des Authentifizierungstokens besitzt. Die Policy schließt diese Option nicht aus.

Zusätzlich wurden beim Umbau die bisherigen Secret-Leseschutzregeln für das Review-Preset entfernt:

- `BASE_READ_ALLOW` erlaubt sämtliche `read`-Ressourcen.
- Die Secret-Schutzregeln werden nur noch beim autonomen Preset angehängt.
- Der vorherige Regressionstest für den `.env`-Lesezugriff des Reviewers fehlt im aktuellen Test.

Auch die npm-Freigabe unterscheidet nicht zuverlässig zwischen der vorgesehenen Prüfung und zusätzlichen Argumenten. So werden bei `npm test` sämtliche weiteren Argumente akzeptiert, obwohl Snapshot-Änderungen laut Doku ausgeschlossen sein sollen.

### Risiko

Der Reviewer kann durch die vom Plugin erzeugten Regeln sensible Informationen erhalten, die mit dem bisherigen Review-Preset geschützt waren. Außerdem entspricht die tatsächliche Allowlist nicht vollständig der dokumentierten Nur-Lesen-Garantie.

### Fix

- Secret-Leseschutz als gemeinsame Regelgruppe für eingeschränkte Presets wiederherstellen.
- GitHub-CLI-Unterbefehle einschließlich erlaubter Optionen positiv validieren.
- Authentifizierungsinformationen aus der automatischen Shell-Freigabe ausnehmen.
- npm- und Testbefehle einschließlich Argumenten explizit beschränken.
- Schutzregeln anderer Berechtigungsebenen beim Permission-Hook berücksichtigen.
- Den entfernten Secret-Regressionstest wiederherstellen und zusätzliche Negativtests ergänzen.

**Bewertung:** K1 ist wesentlich verbessert, aber noch nicht abgeschlossen.

---

## K5 – „Neuer Chat“ kann eine aktive Routine unkontrolliert zurücklassen

**Datei:** `src/index.ts:1033–1040, 1084–1086, 1739–1750`

### Befund

Der neue Chat wird erstellt und bereits persistiert. Anschließend versucht das Plugin, die bisherige Automation zu löschen und durch eine neue Automation zu ersetzen.

Scheitert das Löschen der bisherigen Automation, wird folgender Fehlerpfad ausgeführt:

```ts
record.routine.enabled = false;
record.routine.automationId = null;
await persist().catch(() => undefined);
```

Damit wird die lokale Verknüpfung zur bisherigen Automation entfernt, obwohl deren Löschung gerade fehlgeschlagen ist.

### Konkreter Ablauf

1. Agent besitzt eine aktive Automation und einen bestehenden Chat.
2. Nutzer wählt „Neuer Chat“.
3. Neue Session wird erstellt und gespeichert.
4. Automation-API meldet beim Löschen einen vorübergehenden Fehler.
5. Das Plugin speichert die Routine als deaktiviert und entfernt ihre ID.
6. Die bisherige Automation kann weiterhin aktiv sein.

Die bisherige Automation ist anschließend über die gespeicherte Agentenkonfiguration nicht mehr kontrollierbar.

Bei erneuter Aktivierung kann zusätzlich eine zweite Automation entstehen.

### Risiko

Unbeabsichtigte Hintergrundausführungen, zusätzliche Modellkosten und möglicherweise doppelte Aufträge.

Der vorhandene Test `tests/server.test.ts:231–246` prüft einen Löschfehler beim normalen Speichern, jedoch nicht diesen Fehlerpfad bei `newChat`.

### Fix

- Bisherige Session- und Automation-Zuordnung vor dem Wechsel sichern.
- Die alte Automation-ID erst nach bestätigter Löschung verwerfen.
- Bei fehlgeschlagener Löschung die bestehende Zuordnung wiederherstellen oder als reparaturbedürftig erhalten.
- Neue Session und Routine möglichst erst nach erfolgreicher Umstellung gemeinsam als endgültigen Stand persistieren.
- Persistenzfehler nicht verschlucken.

**Pflicht-Regressionstest:** `newChat` mit `failNextAutomationDelete()` muss nachweisen, dass keine aktive Automation ihre lokale Zuordnung verliert.

---

## K6 – Temporärer Fehler beim Lead-Wechsel löscht den bestehenden Teamchat

**Datei:** `src/index.ts:1642–1659`

### Befund

Der neue Normalfall ist richtig: Beim Entfernen des bisherigen Leads wird der bestehende Teamchat an das nächste Mitglied übergeben.

Scheitert `switchAgent()`, wird allerdings weiterhin unmittelbar die bestehende Session gelöscht:

```ts
} catch {
  await ctx.session.remove({
    sessionID: team.sessionID
  }).catch(() => undefined);

  update.sessionID = null;
  update.sessionDirectory = null;
}
```

Hier wird nicht zwischen dauerhaft fehlender Session und vorübergehendem Fehler unterschieden.

### Risiko

Ein temporärer API-Fehler, eine belegte Session oder ein fehlgeschlagener Agentenwechsel kann den vollständigen gemeinsamen Teamchat vernichten, obwohl das Team weiterhin existiert.

Der Nutzer hat in diesem Fall die Löschung eines Agenten bestätigt. Im Dialog wird gleichzeitig angekündigt, dass der Teamchat möglichst erhalten bleibt.

Das widerspricht dem Datenerhaltungsziel aus `AGENTS.md:26` und `PLAN.md:46`.

### Fix

- Bei fehlgeschlagenem Lead-Wechsel den bestehenden Teamchat nicht löschen.
- Übergabe vor den irreversiblen Löschschritten durchführen.
- Bei temporären Fehlern Löschung abbrechen oder die Übergabe als offen speichern.
- Session-ID für eine spätere Reparatur erhalten.

**Pflicht-Regressionstest:** Fehler bei `switchAgent()` simulieren und prüfen, dass die bestehende Teamchat-Session nicht entfernt wird.

---

# 4. 🟠 Warnungen

## W15 – Pausierte Routinen können wieder aktiviert werden

**Dateien:** `src/index.ts:995–1040, 1174–1189`, `src/gui/AgentsPanel.tsx:486–495`, `tests/server.test.ts:199–229`

Die unveränderte Routine bleibt nun tatsächlich erhalten. Das behebt einen wesentlichen Teil von W2.

Der tatsächliche Pausenzustand wird aber über die Automation-API gesetzt, während die gespeicherte Routine weiterhin `enabled: true` enthalten kann.

Bei einer notwendigen Neuerstellung, beispielsweise nach „Neuer Chat“, wird eine neue Automation erstellt, ohne vorher den bisherigen Pausenzustand zu übernehmen.

Der Test mit der Bezeichnung „pauses cleanly“ setzt lediglich `enabled: false`. Das deaktiviert und löscht die Automation; es testet keine echte Pause.

**Fix:** Automation-Status vor einer Neuerstellung abfragen und einen vorhandenen Pausenzustand übertragen. Im Harness echte `pause`-/`resume`-Methoden ergänzen.

---

## W16 – Fehlende Automation wird beim Speichern nicht zuverlässig repariert

**Dateien:** `src/index.ts:644–667, 995–1007`, `src/gui/AgentsPanel.tsx:1272–1275`

Die GUI verspricht:

> Routine-Verknüpfung nicht gefunden – beim Speichern wird sie neu angelegt.

`routineConfigChanged()` überprüft aber lediglich, ob eine Automation-ID vorhanden ist. Eine gespeicherte ID kann weiterhin existieren, während die tatsächliche Automation bereits entfernt wurde.

Bei unveränderter Konfiguration findet dann keine Neuerstellung statt.

Gleichzeitig behandelt `queryAutomation()` fehlgeschlagene API-Abfragen wie eine nicht vorhandene Automation.

**Fix:** Die Zustände `vorhanden`, `bestätigt fehlend` und `Abfrage fehlgeschlagen` getrennt behandeln. Nur bei bestätigtem Fehlen automatisch reparieren.

---

## W17 – Skill-Isolation lässt ungeprüfte Berechtigungsmuster zu

**Dateien:** `src/index.ts:240–242, 307–312, 1849–1898`, `src/permissions.ts:211–223`

Die vorherigen Probleme mit leerer Skill-Auswahl und benutzerdefiniertem `deny` sind behoben.

Importierte und gespeicherte Skill-IDs werden jedoch weiterhin als beliebige Zeichenketten übernommen und unmittelbar als Berechtigungsressourcen verwendet.

Damit können insbesondere Wildcard-Muster anstelle konkreter Skill-IDs in die Berechtigungsregeln gelangen.

Außerdem bleibt bei `custom.skill === "ask"` die allgemeine Regel für sämtliche Skills bestehen. Das widerspricht der Aussage in `README.md:68`, dass auch im benutzerdefinierten Preset ausschließlich zugewiesene Skills nutzbar sind.

**Fix:**

- Skill-IDs gegen konkrete zulässige IDs validieren.
- Berechtigungsmuster und fremde agentenspezifische Skill-IDs ablehnen.
- Bei `custom.ask` zunächst alle Skills sperren und ausschließlich zugewiesene IDs auf `ask` setzen.
- Importfälle mit ungültigen Skill-IDs testen.

---

## W18 – Entferntes Teammitglied kann weiterhin ein Ergebnis auf das Board bringen

**Datei:** `src/index.ts:1416–1420, 1454–1482`

Die neue Kontextprüfung verhindert korrekt, dass ein zwischenzeitlich entferntes Mitglied anschließend direkt über das Team-Werkzeug auf das Board zugreift.

Nach Abschluss der Delegation schreibt der Server das Ergebnis jedoch selbst auf das Board. An dieser Stelle wird nur geprüft, ob das Team noch existiert:

```ts
if (teams.some((item) => item.id === team.id)) {
  await appendTeamBoard(...);
}
```

Die aktuelle Mitgliedschaft und der aktuelle Lead werden nicht erneut geprüft.

Der vorhandene Test `tests/server.test.ts:337–365` simuliert genau eine Mitgliedsentfernung, kontrolliert aber ausschließlich den anschließenden direkten Lesezugriff.

**Fix:** Vor Übernahme und Rückgabe des Delegationsergebnisses die weiterhin gültige Zuordnung zu Team, Lead, Mitglied und Ausführung prüfen. Den bestehenden Test um den endgültigen Board-Inhalt ergänzen.

---

## W19 – Team-Stopp erfasst die neuen Delegationssessions nicht

**Datei:** `src/index.ts:1406–1472, 2043–2051`

Eigene Delegationssessions lösen das frühere Isolationsproblem. Sie benötigen allerdings einen eigenen kontrollierten Lebenszyklus.

`stopTeam` unterbricht ausschließlich die Lead-Session. Die bereits gestarteten Mitgliedssessions werden nicht ausdrücklich unterbrochen.

Das Delegationswerkzeug wartet auf `session.wait()` und wertet das vom SDK angebotene Abbruchsignal nicht aus.

**Risiko:** Nach einem Team-Stopp können Mitgliedsaufträge abhängig vom Laufzeitverhalten weiterarbeiten und Kosten oder Änderungen verursachen.

**Fix:** Aktive Delegationssessions pro Teamlauf verwalten, bei Abbruch gezielt unterbrechen und im Cleanup entfernen. Abbruch während eines laufenden Mitgliedsauftrags testen.

---

## W20 – Freigaben aus Delegationssessions werden vom Panel nicht mehr erkannt

**Dateien:** `src/gui.tsx:40–49, 114–135`, `src/index.ts:749–760, 892–912`

Das Benachrichtigungssystem sucht weiterhin nach:

- der dauerhaften Team-Session;
- der persönlichen Session eines Agenten.

Die neuen temporären Delegationssessions entsprechen keiner dieser beiden Zuordnungen.

Ein `permission.asked`-Ereignis aus einer Delegationssession wird deshalb vom gezeigten Notification-Handler nicht verarbeitet.

Auch `teamView()` liefert unter `memberSessions` weiterhin die persönlichen Agentensessions.

**Risiko:** Ein Teamlauf wartet auf eine Freigabe, ohne dass das Agents-Panel die erwartete Benachrichtigung oder den entsprechenden Status anzeigt.

**Fix:** Aktive Delegationssession-IDs mit Team- und Mitgliedszuordnung an die GUI übermitteln und für Status, Freigaben und Fehler verwenden.

---

## W21 – Delegationslimit ist nicht nachweislich an eine vollständige Ausführung gebunden

**Dateien:** `src/index.ts:1378–1384, 1406`, `tests/server.test.ts:412–446`, `PLAN.md:93`

Der neue Zähler verwendet:

```ts
const runId = String(context?.messageID ?? "")
  || `session:${sessionID}`;
```

Die installierten SDK-Typen definieren `messageID` als `SessionMessage.ID`. Damit ist anhand des SDK-Vertrags keine Gleichheit mit einer vollständigen Ausführungs-ID belegt.

Wechselt die Nachrichten-ID innerhalb des Agentenlaufs, beginnt der Zähler erneut bei null. Außerdem wird pro Session nur der zuletzt beobachtete Zähler gespeichert.

Der Test verwendet künstliche konstante Nachrichten-IDs und simuliert diese Situation nicht.

**Fix:** Den Zähler an einen nachweislich stabilen Ausführungskontext koppeln, bei tatsächlichem Laufende entfernen und über mehrere Modellschritte hinweg testen.

Bis dahin sollte `PLAN.md:93` nicht behaupten, dass eine echte Ausführungs-ID verwendet wird.

---

## W22 – Locks verhindern parallele Appends, aber nicht veraltete Editorüberschreibungen

**Dateien:** `src/index.ts:551–561, 1223–1224, 2006–2016`, `src/gui/AgentsPanel.tsx:65–80, 161–164, 267, 343`

Beispiel:

1. Der Nutzer öffnet einen Agenten im Editor.
2. Der Agent ergänzt währenddessen sein Memory.
3. Der Nutzer ändert ausschließlich den Namen.
4. Der Editor sendet den vollständigen älteren Entwurf einschließlich des alten Memory-Inhalts.
5. `saveAgent()` überschreibt das inzwischen ergänzte Memory.

Ein entsprechendes Problem existiert beim Team-Board.

Die neuen Dateisperren serialisieren Schreibzugriffe korrekt, erkennen aber keinen veralteten Bearbeitungsstand.

Darüber hinaus arbeiten die Löschoperationen in `src/index.ts:1618–1621, 1988–1990` außerhalb der jeweiligen Dateisperren.

**Fix:** Unverändertes Memory bei normalen Agentenänderungen nicht erneut schreiben. Für explizite Memory- und Board-Änderungen Revisionsnummern oder Inhalts-Hashes prüfen. Löschung und Schreibzugriffe über denselben Sperrmechanismus koordinieren.

---

## W23 – Pfadprüfung schützt noch nicht gegen Symlinks

**Datei:** `src/index.ts:58–70, 125–130, 564–569`

Die neue ID-Prüfung verhindert direkte Pfadbestandteile mit Verzeichnistraversierung. `safePath()` prüft allerdings ausschließlich den lexikalisch aufgelösten Pfad.

Vorhandene symbolische Links innerhalb des Datenverzeichnisses werden nicht berücksichtigt. Besonders relevant ist das direkte Schreiben von Skill-Dateien über `fs.writeFile()`.

**Fix:** Vorhandene Verzeichniskomponenten und Zieldateien auf unerwartete Symlinks prüfen, tatsächliche Verzeichnisgrenzen validieren und Skill-Dateien ebenfalls kontrolliert atomar schreiben.

---

## W24 – Fehlerklassifizierung kann vorübergehende Störungen als gelöschte Session behandeln

**Datei:** `src/index.ts:100–106, 795–825, 1090–1109, 1723–1734`

Die Unterscheidung zwischen Timeout und bestätigter fehlender Session ist verbessert. Allerdings entscheidet `isNotFoundError()` zusätzlich anhand beliebiger Fehlermeldungstexte.

Dabei reichen allgemeine Zeichenketten wie `not found`, `does not exist` oder `404`, unabhängig davon, welche Ressource tatsächlich fehlt.

Auch ein beliebiger `ENOENT` wird als fehlende Session beziehungsweise Automation interpretiert.

**Fix:** Strukturierte SDK-Fehler und ressourcenspezifische Fehlercodes bevorzugen. Unklare Fehler dürfen keine automatische Neuerstellung oder Entfernung einer bestehenden Zuordnung auslösen.

---

## W25 – Fehlgeschlagene Ordner- oder Agentenwechsel werden verschluckt

**Datei:** `src/index.ts:805–812, 1193–1199, 1944–1953`

Beim Speichern eines Teams wird nach einem fehlgeschlagenen `session.move()` trotzdem der neue Arbeitsordner als `sessionDirectory` übernommen.

Auch ein fehlgeschlagener Wechsel des Team-Leads wird teilweise ignoriert.

**Risiko:** Gespeicherte Teamkonfiguration und tatsächlich aktive Session können unterschiedliche Arbeitsordner oder Agenten verwenden. Dadurch kann ein nachfolgender Auftrag im falschen Projekt ausgeführt werden.

**Fix:** Session-Zuordnungen erst nach bestätigtem API-Erfolg übernehmen. Einen fehlgeschlagenen Wechsel sichtbar machen und Ausführungen bis zur Klärung blockieren.

---

# 5. CI- und Gitleaks-Prüfung

## ✅ W13 und W14 sind behoben

**Datei:** `.github/workflows/ci.yml:10–24, 48–54`

| Anforderung | Ergebnis |
|---|---|
| Jobname `quality` | ✅ |
| Trigger für Pull Requests | ✅ |
| Push auf `main` | ✅ |
| Node 22 | ✅ |
| `npm ci` | ✅ |
| Lint, Typecheck, Tests, Build | ✅ |
| Bundle-Abgleich | ✅ |
| Produktionsaudit mit High-Schwelle | ✅ |
| `contents: read` | ✅ |
| `pull-requests: read` | ✅ |
| `fetch-depth: 0` | ✅ |
| Gitleaks-CLI auf `8.30.1` festgelegt | ✅ |
| Linux-x64-Release-Asset verfügbar | ✅ |
| Redigierte Ausgabe | ✅ |
| Projektkonfiguration angegeben | ✅ |

Die Existenz des Linux-Release-Archivs wurde über die GitHub-API bestätigt.

Zusätzlich habe ich den [Quellcode von Gitleaks 8.30.1](https://github.com/gitleaks/gitleaks/blob/v8.30.1/sources/git.go) statisch geprüft. Ohne eigene `log-opts` verwendet die CLI standardmäßig unter anderem `--full-history` und `--all`.

Die frühere Beschränkung auf den Event-Commitbereich der GitHub-Action ist damit beseitigt.

### 🟡 H1 – Prüfsumme der heruntergeladenen CLI fehlt

**Datei:** `.github/workflows/ci.yml:50–54`

Die Version ist festgelegt, das heruntergeladene Archiv wird jedoch unmittelbar entpackt und ausgeführt.

**Fix:** Den erwarteten SHA-256-Wert des geprüften Linux-x64-Archivs fest hinterlegen und vor dem Entpacken verifizieren. Für den temporären Download bevorzugt `$RUNNER_TEMP` verwenden.

### 🟡 H2 – Gitleaks-Allowlist weiter präzisieren

**Datei:** `.gitleaks.toml:7–12`

Die vollständige Ausnahme für `.env.example` wurde korrekt entfernt.

Die verbleibende Ausnahme `PLATZHALTER` ist allerdings ein nicht verankerter regulärer Ausdruck.

**Fix:** Soweit möglich nur vollständige bekannte Platzhalterwerte ausnehmen und die Muster entsprechend verankern.

**CI-Gesamtbewertung:** Statisch plausibel und gegenüber dem Erstreview verbessert. Kein aktuell festgestellter struktureller CI-Blocker.

---

# 6. Testqualität

## Positive Bewertung

Die neue Testsuite ist eine erhebliche Verbesserung gegenüber dem Erststand.

Besonders positiv:

- Temporäre Testverzeichnisse in `tests/harness.ts:39–45`.
- Tatsächliche Registrierung der Plugin-RPCs und Werkzeuge.
- Simulierte Session- und Automation-Fehler.
- Prüfung beschädigter JSON-Dateien auf unveränderten Inhalt.
- Tests paralleler Delegationen mit Synchronisationsbarriere.
- Parallele Memory- und Board-Appends.
- Export-/Import-Roundtrip.
- Prüfung der tatsächlichen erzeugten Agentenberechtigungen.

Die Tests erhöhen die Aussagekraft des Projekts erheblich.

## Abgleich der bisherigen Testhinweise

| Hinweis aus Erstreview | Ergebnis |
|---|---|
| Servertests ergänzen | ✅ |
| Tatsächlich erzeugte Rechte prüfen | ✅ |
| Unbekannte Schreibbefehle testen | ✅ |
| Widersprüchliche Testnamen korrigieren | ✅ |
| Datumsprüfung mit fester Zeitzone | ✅ |
| Tests in TypeScript-Prüfung aufnehmen | ✅ |
| Vollständige Gitleaks-Dateiausnahme entfernen | ✅ |
| Vite-Ausgabewarnung dokumentieren | ✅ |
| Tatsächliche Host-Berechtigungsauswertung prüfen | 🟡 Weiterhin Mock beziehungsweise eigene Simulation |
| Regression für Secret-Lesezugriff erhalten | 🔴 Frühere Prüfung fehlt |

### 🟡 H3 – Test-Harness stellt Umgebungsvariable nicht korrekt wieder her

**Datei:** `tests/harness.ts:70–71, 301, 358`

Falls `XDG_CONFIG_HOME` vor dem Test nicht gesetzt war, erfolgt die Wiederherstellung durch Zuweisung von `undefined`.

Bei Node.js-Umgebungsvariablen kann dies zur Zeichenkette `"undefined"` führen.

**Fix:** Bei ursprünglich fehlender Variable `delete process.env.XDG_CONFIG_HOME` verwenden, andernfalls den vorherigen Wert zurücksetzen.

### 🟡 H4 – Importtest prüft keine tatsächlich aktive Routine

**Datei:** `tests/server.test.ts:488–514`

Der Test behauptet, dass importierte Routinen deaktiviert werden. Der exportierte Agent erhält aber bereits eine deaktivierte Routine:

```ts
routine: makeRoutine(false)
```

**Fix:** Einen Agenten mit aktivierter Routine exportieren und nach dem Import prüfen, dass keine zusätzliche Automation erstellt wurde.

### 🟡 H5 – Permission-Hook im Harness berücksichtigt asynchrone Auswertung nicht

**Datei:** `tests/harness.ts:332–336`

Der Callback ist als synchron oder asynchron typisiert. Die Hilfsfunktion ruft ihn jedoch ohne `await` auf.

Der aktuelle Hook ist synchron, daher funktioniert die Suite momentan. Eine spätere asynchrone Berechtigungsprüfung würde durch das Harness falsch abgebildet.

**Fix:** Permission-Hilfsfunktion asynchron machen und den Hook vollständig abwarten.

### Noch notwendige Regressionstests

| Priorität | Testfall |
|---|---|
| P0 | Secret-Lesezugriff und sensible Optionen im Review-Preset |
| P0 | Fehlgeschlagene Automation-Löschung während `newChat` |
| P0 | Fehlgeschlagener Lead-Wechsel erhält Teamchat |
| P1 | Echte pausierte Automation bleibt nach Chatwechsel pausiert |
| P1 | Entferntes Mitglied liefert kein nachträgliches Board-Ergebnis |
| P1 | Team-Stopp beendet laufende Delegationen |
| P1 | Freigabe einer Delegationssession wird angezeigt |
| P1 | Veralteter Editor überschreibt keine neueren Memory-Einträge |
| P1 | Import mit ungültigen Skill-Berechtigungsmustern |
| P1 | Delegationslimit über mehrere Nachrichten eines Laufs |
| P1 | Fehlgeschlagener Arbeitsordnerwechsel wird sichtbar |
| P2 | Custom-Cron-Auswahl im tatsächlichen Editor |

---

# 7. Dokumentation und Projektregeln

## Bereits korrigiert

| Dokument | Bewertung |
|---|---|
| `AGENTS.md:15, 50–52` | ✅ Einmalige Bootstrap-Ausnahme klar dokumentiert |
| `PLAN.md:133–145` | ✅ Vorhandene Version 1 und offene Migration korrekt unterschieden |
| `STATUS.md:48–61` | ✅ Automatisierte und manuelle Prüfungen getrennt |
| `STATUS.md:83` | ✅ Persönlicher Hostname entfernt |
| `README.md:16` | ✅ Node- und Gitleaks-Voraussetzungen ergänzt |
| `README.md:121` | ✅ Externe Modellverarbeitung erläutert |
| `docs/DEPLOYMENT.md:14–19, 35` | ✅ Voraussetzungen und Bootstrap ergänzt |
| `vite.config.ts:4–6` | ✅ Bekannte Build-Warnung dokumentiert |
| `tsconfig.json:15` | ✅ Tests und Vitest-Konfiguration erfasst |

## Verbleibende Dokumentationsbefunde

### 🟡 H6 – README und GUI beschreiben veraltete Teamarchitektur

**Dateien:** `README.md:103`, `src/gui/AgentsPanel.tsx:1475`

Beide beschreiben weiterhin, dass Mitglieder in ihren eigenen Chats antworten.

Seit K2 verwenden Delegationen eigene temporäre Sessions.

**Fix:** Beschreibung auf isolierte Delegationssessions und deren Lebensdauer aktualisieren.

### 🟡 H7 – Projektplan und Status überschätzen den Abschlussgrad

**Dateien:** `PLAN.md:77–96`, `STATUS.md:43–46, 75`

Der Plan markiert sämtliche bisherigen Findings als abgeschlossen. Der Status bezeichnet dagegen W10, W13 und W14 weiterhin als offen, obwohl diese bereits korrigiert wurden.

Andere Findings wie K1, W3, W7 und W11 sind dagegen noch nicht vollständig erledigt.

**Fix:** Tatsächlichen Reviewstand eintragen und teilweise behobene Punkte mit `[~]` kennzeichnen.

### 🟡 H8 – Datenspeicherung der Sessions ungenau beschrieben

**Datei:** `README.md:108–119`

Die Dokumentation formuliert, dass Plugin, Datenhaltung und Sessions im Plugin-Ordner liegen.

Der Servercode speichert in den eigenen JSON-Dateien Session-Referenzen. Die Sessions selbst werden über `ctx.session` von OpenCode verwaltet.

**Fix:** Eigenen Datenspeicher und OpenCode-Sessionverwaltung klar unterscheiden. Das ist insbesondere für spätere Backups und Migrationen relevant.

### 🟡 H9 – Node-Unterstützung genauer formulieren

**Dateien:** `README.md:16`, `docs/DEPLOYMENT.md:16`, `package-lock.json:5208–5209`

Die Angabe `>=22.19.0` ist für die dokumentierten geraden Node-Versionen grundsätzlich passend. Vitest unterstützt laut Lockfile allerdings nicht jede höhere Major-Version.

**Fix:** Node 22 ab 22.19 beziehungsweise unterstützte LTS-Versionen empfehlen.

---

# 8. Hindsight-Abgrenzung

## ✅ Weiterhin sauber

Erneut geprüft wurden Servercode, GUI, kompiliertes Bundle und Projektabhängigkeiten.

| Prüfung | Ergebnis |
|---|---|
| Eigene Hindsight-Bridge | Keine |
| Zusätzliche Recall-Aufrufe | Keine |
| Zusätzliches Retain | Keines |
| Eigene Bankverwaltung | Keine |
| Tag-Namespaces | Keine |
| Neue Hindsight-Abhängigkeit | Keine |
| Lokales Markdown-Memory | Weiterhin eigenständig |

Auch die neuen Delegations- und Memory-Funktionen enthalten keine direkte Hindsight-Anbindung.

`PLAN.md:185–196` grenzt den später vorgesehenen Memory-Ausbau und den optionalen Hindsight-Schalter weiterhin korrekt ab.

---

# 9. Prüfgrenzen

Folgende Bereiche wurden im Zweitreview nicht praktisch verifiziert:

- Tatsächlicher GitHub-Actions-Lauf auf Ubuntu.
- Frische Installation über `npm ci`.
- Erneuter lokaler Gitleaks-Scan gemäß ausdrücklicher Auftragsbeschränkung.
- Erneutes Dependency-Audit.
- Interaktive Desktop-Bedienung.
- Echte Berechtigungsentscheidungen sämtlicher OpenCode-Host-Ebenen.
- Reale Cron-Ausführung und Abbruch laufender Delegationssessions.
- Externe Hindsight-Instanz und deren tatsächliches Recall-/Retain-Verhalten.
- Gleichzeitiger Zugriff mehrerer unabhängiger Plugin-Prozesse auf denselben Datenbestand.

Die berichteten Fehlerpfade wurden anhand des aktuellen Codes und der vorhandenen Tests bewertet. Destruktive Fehlerfälle wurden nicht gegen produktive Daten ausgeführt.

---

# 10. Abschließende Entscheidung

| Kategorie | Ergebnis |
|---|---:|
| Kritische Findings | **3** |
| Warnungen | **11** |
| Hinweise | **9** |
| Automatisierte Tests | **42/42 bestanden** |
| GUI-Bundle | ✅ Aktuell |
| CI-Konfiguration | ✅ Statisch bestanden |
| Hindsight-Abgrenzung | ✅ Sauber |
| Secret-Scan | Laut Auftraggeber sauber |
| **Freigabe für Initial-Push** | **🔴 Noch nicht erteilt** |

## Empfohlene Reihenfolge

1. **K4:** Shell-Policy und Secret-Schutz schließen.
2. **K5:** Automation-Zuordnung bei fehlgeschlagenem Chatwechsel erhalten.
3. **K6:** Bestehenden Teamchat bei fehlgeschlagenem Lead-Wechsel schützen.
4. Kritische Regressionstests und wichtige Nebenläufigkeitsfälle ergänzen.
5. Verbleibende Warnungen bearbeiten und Doku synchronisieren.
6. Qualitätskette und lokalen Secret-Scan erneut durchführen.
7. Gezieltes Drittreview vor dem Bootstrap-Commit durchführen.

Der Bericht kann unter `docs/reviews/2026-12-16-zweitreview.md` dokumentiert werden.

**Der Arbeitsstand ist nach der Prüfung unverändert. Keine manuellen Dateiänderungen, kein Commit, kein Push.**
