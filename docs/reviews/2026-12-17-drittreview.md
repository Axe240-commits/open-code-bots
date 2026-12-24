# Drittreview – OpenCode Bots

**Datum:** 17.12.2026
**Reviewer:** Repo-Reviewer · GPT-6.3 Astra
**Prüfstand:** `main`, vollständig gestaged, noch kein Commit
**Umfang:** 43 Dateien, 16.505 hinzugefügte Zeilen
**Vorgesehener Bericht:** `docs/reviews/2026-12-17-drittreview.md`

## Gesamtergebnis: 🔴 Nachreview erforderlich

Die Überarbeitung ist ein deutlicher Fortschritt. Alle 51 Tests bestehen, das GUI-Bundle ist aktuell und mehrere Fehlerpfade aus dem Zweitreview wurden erfolgreich korrigiert.

**Es verbleiben vier kritische Findings, sieben Warnungen und drei Hinweise.** Besonders relevant sind die Shell-Berechtigungen, die Behandlung pausierter Automationen, der Symlink-Schutz und konkurrierende Memory-Schreibzugriffe.

Der Bootstrap-Commit und der erste Push sollten bis zur Behebung der kritischen Findings zurückgestellt werden.

---

## 1. Ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| Git-Status und Branch | ✅ `main`, noch kein Commit |
| Gestagter Arbeitsstand | ✅ 43 Dateien |
| Ungestagter Diff vor und nach Prüfung | ✅ Leer |
| `git diff --staged --check` | ⚠️ Drei Whitespace-Fundstellen |
| `npm run check` | ✅ Bestanden |
| Oxlint | ✅ Bestanden |
| TypeScript inklusive Tests | ✅ Bestanden |
| Vitest | ✅ 51/51 Tests |
| Server-/RPC-/Tool-Tests | ✅ 28 Tests |
| Vite-Build | ✅ Bestanden, bekannte Warnung |
| Bundle gegen Index | ✅ Identisch |
| Gitleaks-CI-Prüfsumme | ✅ Gegen GitHub-Release verifiziert |
| Gitleaks lokal | Vom Auftraggeber als sauber gemeldet |
| Hindsight-Abgrenzung | ✅ Keine zweite Integration gefunden |

### Tatsächliches Testergebnis

```text
Test Files  6 passed (6)
     Tests  51 passed (51)
  Duration  757ms

vite v7.3.8
✓ 11 modules transformed.
./gui-experimental.cjs  136.09 kB │ gzip: 40.27 kB
✓ built in 198ms
```

Die bestehende Vite-Warnung zum Ausgabeverzeichnis ist weiterhin dokumentiert. Der anschließende Bundle-Abgleich und der vollständige ungestagte Diff waren leer.

### Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen die gestagten Git-Blob-IDs als Referenz:

| Datei | Blob-ID |
|---|---|
| `src/index.ts` | `99c28453e9ff` |
| `src/shell-policy.ts` | `4a10bd7fa055` |
| `src/permissions.ts` | `4e48a98a6004` |
| `src/gui.tsx` | `5ebf98c38217` |
| `src/gui/AgentsPanel.tsx` | `d81ea4d0b4eb` |
| `tests/server.test.ts` | `69418021b66c` |
| `tests/harness.ts` | `de99d559c2e4` |
| `gui-experimental.cjs` | `54fccb0cfe84` |

---

## 2. Abgleich mit dem Zweitreview

### Kritische Findings

| ID | Bewertung | Ergebnis |
|---|---|---|
| K4 | 🟠 Teilweise behoben | Authentifizierungsoptionen, Secret-Read-Regeln und npm-Argumente verbessert; weitere automatische Freigaben bleiben problematisch. |
| K5 | 🟠 Teilweise behoben | Alte Automation-ID bleibt beim getesteten Löschfehler erhalten. Weitere Fehlerpfade können weiterhin unkontrollierte Automationen hinterlassen. |
| K6 | ✅ Kernfehler behoben | Ein fehlgeschlagener erster Lead-Wechsel bricht die Löschung ab und erhält den Teamchat. Mehrstufige Übergaben benötigen noch Absicherung. |

### Warnungen

| ID | Bewertung | Ergebnis |
|---|---|---|
| W15 | 🟠 Teilweise | Pausenzustand wird bei erfolgreicher Abfrage übernommen. |
| W16 | 🟠 Teilweise | Drei Zustände vorhanden; gemischte API-Fehler noch unsicher. |
| W17 | ✅ Behoben | Skill-IDs werden validiert; `custom.ask` bleibt auf zugewiesene Skills beschränkt. |
| W18 | ✅ Kernfall behoben | Entferntes Mitglied liefert im getesteten Ablauf kein Board-Ergebnis mehr. |
| W19 | 🟠 Teilweise | Registrierte Delegationen werden unterbrochen; Abbruch während der Erstellung bleibt offen. |
| W20 | 🟠 Teilweise | Session-Zuordnung vorhanden, aber nicht rechtzeitig zuverlässig an die GUI übertragen. |
| W21 | ✅ Technisch umgesetzt | Zähler pro Team-Chat über mehrere Message-IDs; Dokumentation teilweise abweichend. |
| W22 | 🟠 Teilweise | Veraltete Editorstände werden erkannt, konkurrierende Änderungen während `save` noch überschrieben. |
| W23 | 🟠 Teilweise | Einzelne Schreibpfade geschützt; Lese- und Löschpfade weiterhin offen. |
| W24 | 🟠 Teilweise | Generische Fehlertexte und ENOENT führen nicht mehr unmittelbar zur Neuerstellung. |
| W25 | 🟠 Teilweise | Einzelne Move-/Switch-Fehler werden gemeldet; kombinierte Änderungen sind nicht konsistent abgesichert. |

### Hinweise

| ID | Bewertung | Ergebnis |
|---|---|---|
| H1 | ✅ | SHA-256-Prüfung vorhanden und verifiziert. |
| H2 | ✅ | Projektweite Gitleaks-Allowlist entfernt. |
| H3 | ✅ | Umgebungsvariable wird wiederhergestellt. |
| H4 | ✅ | Exporttest verwendet tatsächlich aktive Routine. |
| H5 | ✅ | Harness wartet auf asynchronen Permission-Hook. |
| H6 | ✅ | Temporäre Delegationssessions in README und GUI beschrieben. |
| H7 | 🟠 | Abschlussgrad weiterhin zu optimistisch. |
| H8 | ✅ | Session-Verweise und tatsächliche Session-Inhalte sauber unterschieden. |
| H9 | ✅ | Node-Anforderungen präzisiert. |

---

# 3. 🔴 Kritische Findings

## K7 – Shell-Allowlist erlaubt weiterhin nicht ausreichend kontrollierte Operationen

**Dateien:**

- `src/shell-policy.ts:181–207, 234–279, 307–347`
- `src/permissions.ts:59–83`
- `tests/permissions.test.ts:57–129`

### Befund

Die konkret im Zweitreview beanstandeten Authentifizierungsoptionen und zusätzlichen npm-Testargumente sind jetzt abgesichert.

Die Policy enthält jedoch weiterhin breite Freigaben:

- `isSafeGit()` akzeptiert bei mehreren Git-Unterbefehlen sämtliche Argumente außerhalb einer begrenzten Sperrliste.
- Damit werden auch Dateivergleiche außerhalb des Repository-Inhalts automatisch freigegeben.
- `isSafeGhApi()` verwendet weiterhin eine Sperrliste anstelle einer vollständigen Options-Allowlist.
- `npm run` akzeptiert beliebige Skriptnamen mit bestimmten Präfixen.
- Vitest akzeptiert beliebige Werte für `--reporter=`.

Der letzte Punkt ist besonders relevant: Die installierte Vitest-Version lädt unbekannte Reporter als ausführbare Module.

Das ist im installierten Vitest-Code nachvollziehbar:

`node_modules/vitest/dist/chunks/cli-api.9v9AxcPO.js:10879–10900`

```ts
customReporterModule = await runner.import(path);
```

Zusätzlich schützen die neuen Secret-Regeln ausschließlich die Aktion `read`. Die Aktion `grep` bleibt durch `BASE_READ_ALLOW` uneingeschränkt freigegeben.

### Risiko

Die Einschränkungen der Presets können über andere erlaubte Zugriffswege unterlaufen werden. Insbesondere entspricht die aktuelle Policy noch nicht vollständig der dokumentierten Garantie geprüfter Lese- und Testbefehle.

### Fix

- Git-Argumente pro Unterbefehl positiv validieren.
- Unkontrollierte Dateivergleiche und externe Dateizugriffe ausschließen.
- `gh api` ebenfalls über eine vollständige Options-Allowlist prüfen.
- npm-Skriptnamen exakt freigeben.
- Vitest-Reporter auf ausdrücklich erlaubte eingebaute Reporter beschränken.
- Secret-Schutz für weitere inhaltslesende Werkzeuge anhand ihrer tatsächlichen OpenCode-Ressourcen prüfen.

**Pflicht-Regressionstests:** Benutzerdefinierte Reporter, unbekannte API-Optionen, nicht ausdrücklich freigegebene Skripte und sensible Dateizugriffe außerhalb des normalen `read`-Werkzeugs.

---

## K8 – Pausierte Routine kann bei API-Fehlern wieder aktiv werden oder ihre Zuordnung verlieren

**Dateien:**

- `src/index.ts:1106–1153`
- `src/index.ts:1287–1330`
- `src/index.ts:1924–1940`
- `tests/server.test.ts:305–344`

### Befund A: Unbekannter Zustand wird als nicht pausiert behandelt

```ts
return lookup.state === "present"
  && String(lookup.info.status ?? "") === "paused";
```

Bei `lookup.state === "unknown"` liefert `automationIsPaused()` ebenfalls `false`.

Damit ist folgender Ablauf möglich:

1. Eine bestehende Automation ist pausiert.
2. Die Statusabfrage schlägt vorübergehend fehl.
3. Der Nutzer erstellt einen neuen Chat oder ändert die Routine.
4. Die bisherige Automation wird erfolgreich gelöscht.
5. Die Ersatzautomation wird ohne Pause erstellt.

Eine bewusst pausierte Routine kann dadurch erneut aktiv werden.

### Befund B: Fehlgeschlagene Bereinigung verliert die neue ID

Falls das Pausieren der neu erstellten Automation fehlschlägt:

```ts
await automation.delete({ automationID: String(id) })
  .catch(() => undefined);
```

Schlägt anschließend auch diese Löschung fehl, wird der Bereinigungsfehler verschluckt.

Die neue Automation kann aktiv bleiben, während der aufrufende Fehlerpfad die lokale Routine deaktiviert und ihre ID entfernt.

Damit entsteht erneut das zentrale Risiko aus K5.

### Risiko

Unbeabsichtigte Hintergrundausführungen, zusätzliche Modellkosten und eine möglicherweise nicht mehr über das Panel kontrollierbare aktive Automation.

### Fix

- Einen unbekannten Pausenzustand ausdrücklich behandeln.
- Bei unklarer Statusabfrage vor dem Löschen abbrechen.
- Die neue Automation-ID bis zur bestätigten Bereinigung behalten.
- Fehlgeschlagene Bereinigungen sichtbar und reparierbar speichern.
- Persistenzfehler in diesen Wiederherstellungspfaden nicht verschlucken.

**Pflicht-Regressionstests:**

- Pausierte Automation plus fehlgeschlagene Statusabfragen.
- Erfolgreiche Erstellung, fehlgeschlagene Pause und fehlgeschlagene Bereinigung.
- Dieselben Fälle für `newChat` und normale Routineänderungen.

Der Harness enthält bereits `failNextAutomationPause()` in `tests/harness.ts:405–407`. Die aktuelle Server-Suite nutzt diese Fehler-Injektion noch nicht.

---

## K9 – Symlink-Schutz umfasst keine zuverlässige Absicherung von Lese- und Löschpfaden

**Dateien:**

- `src/index.ts:72–90`
- `src/index.ts:521–546, 588–606`
- `src/index.ts:1299, 1360`
- `src/index.ts:1800–1809, 2194`
- `tests/server.test.ts:751–767`

### Befund

Die neue `realpath`-Prüfung verbessert den Schutz beim Schreiben erheblich. Sie wird jedoch nicht durchgängig verwendet.

Beispiele:

```ts
await fs.readFile(memoryFile(id), "utf8");
```

```ts
await fs.rm(safePath(skillsDir(), record.id), {
  recursive: true,
  force: true,
});
```

```ts
await fs.rm(teamDir(team.id), {
  recursive: true,
  force: true,
});
```

`safePath()` prüft ausschließlich die lexikalische Lage des Pfades.

Zeigt ein übergeordnetes Verzeichnis innerhalb des Plugin-Datenordners über einen Symlink nach außen, kann die Löschung ein Verzeichnis außerhalb des vorgesehenen Datenbereichs treffen.

Besonders kritisch ist, dass diese rekursive Löschung auch beim gewöhnlichen Speichern eines Agenten erfolgt.

Auch `readMemory()`, `readTeamBoard()` und `readTeamMessages()` lesen ohne vorherige Prüfung der tatsächlichen Pfadgrenzen. Gelesene Memory-Inhalte werden anschließend in die Agentenanweisungen übernommen.

### Risiko

- Unbeabsichtigtes Löschen fremder Dateien und Verzeichnisse.
- Einlesen fremder Inhalte in Memory oder Team-Boards.
- Mögliche Weitergabe dieser Inhalte an Modellprovider.

### Fix

- Gemeinsame sichere Dateizugriffsfunktionen für Lesen, Schreiben, Anlegen und Löschen verwenden.
- Tatsächliche Verzeichnisgrenzen vor rekursiven Löschoperationen prüfen.
- Unerwartete Symlinks in verwalteten Verzeichniskomponenten konsequent ablehnen.
- Verzeichnisse erst nach der Grenzprüfung anlegen.

**Pflicht-Regressionstests:** Symlinks auf externe Testverzeichnisse für `skills`, `memory` und `teams`, einschließlich Lesen, Speichern, Agentenlöschung und Teamlöschung. Bereits vorhandene externe Testdateien müssen unverändert erhalten bleiben.

---

## K10 – Memory kann trotz Konfliktprüfung durch paralleles Speichern verloren gehen

**Dateien:**

- `src/index.ts:398–418`
- `src/index.ts:610–620`
- `src/index.ts:1248–1255, 1357–1358`
- `src/index.ts:1467–1475`
- `tests/server.test.ts:713–749`

### Befund

Die neue Konfliktprüfung erkennt Änderungen, die bereits vor Beginn des Speicherns abgeschlossen sind.

Prüfung und eigentlicher Schreibzugriff befinden sich beim normalen Agentenspeichern jedoch weiterhin in unterschiedlichen kritischen Abschnitten.

```ts
const currentMemory = await readMemory(existing.id, true);
```

Danach folgen potenziell mehrere asynchrone Operationen, unter anderem:

- Automationsabfragen;
- Session-Verschiebungen;
- Modellwechsel;
- Persistierung der Agentendaten.

Erst anschließend:

```ts
await writeMemory(record.id, normalized.memory);
```

Das Memory-Tool verwendet eine eigene Dateisperre und kann während dieser Zwischenzeit erfolgreich neue Inhalte ergänzen.

### Konkreter Ablauf

1. Editor und gespeichertes Memory enthalten Stand A.
2. `saveAgent()` prüft Stand A erfolgreich.
3. Ein Agent ergänzt während des Speicherns Stand B.
4. Der Editor schreibt anschließend seinen älteren Stand A.
5. Die Ergänzung B geht verloren.

Der vorhandene Regressionstest führt die Ergänzung vollständig **vor** dem Speichern aus. Dieses zeitliche Überschneiden wird damit nicht getestet.

### Fix

- Unverändertes Memory bei normalen Agentenänderungen nicht erneut schreiben.
- Bei expliziten Memory-Änderungen Vergleich und Schreiben unter derselben Dateisperre durchführen.
- Löschoperationen mit denselben Sperren koordinieren.
- Auch `commitRoutineFailure()` berücksichtigen.

**Pflicht-Regressionstest:** Einen `save`-Aufruf nach der ersten Memory-Prüfung gezielt anhalten, währenddessen einen Tool-Append abschließen und danach das Speichern fortsetzen. Die neue Notiz muss erhalten bleiben.

---

# 4. 🟠 Warnungen

## W26 – Readonly-Grundregel und Permission-Hook widersprechen sich

**Dateien:** `src/permissions.ts:153–163`, `src/index.ts:1712–1727`, `tests/harness.ts:374–378`, `tests/server.test.ts:165–173`

Das Readonly-Preset setzt für Shell grundsätzlich `deny`. Der neue Hook respektiert nun jedes bereits gesetzte `deny`.

Damit kann er einen durch das eigene Preset erzeugten `deny` ebenfalls nicht mehr zu `allow` ändern.

Der Harness beginnt dagegen standardmäßig mit:

```ts
effect: "ask"
```

Dadurch prüfen die Tests nicht die tatsächliche Kombination aus eigener Grundregel und Hook.

Die SDK-Typen enthalten ein gemeinsames `effect`-Feld, aber keine erkennbare Herkunft der Entscheidung.

**Risiko:** Je nach tatsächlicher Auswertungsreihenfolge des Hosts werden auch ausdrücklich gewünschte Readonly-Befehle blockiert.

**Fix:** Grundregel und Hook konsistent gestalten, ohne übergeordnete Verbote aufzuheben. Einen Integrationstest mit dem tatsächlich berechneten Grundeffekt sowie einen ausdrücklichen Host-`deny`-Test ergänzen.

---

## W27 – Gemischte Automationsabfragen werden zu früh als „fehlend“ bewertet

**Dateien:** `src/index.ts:708–742`, `tests/server.test.ts:321–344`

```ts
if (listSucceeded || getSucceeded) return { state: "missing" };
```

Bereits eine erfolgreiche Listenabfrage ohne Treffer überstimmt andere fehlgeschlagene Abfragen.

Eine leere, verzeichnisbezogene Liste ist jedoch kein zuverlässiger Nachweis für das globale Nichtvorhandensein einer Automation, wenn die direkte und die globale Abfrage gleichzeitig scheitern.

Der neue Test deckt ausschließlich den vollständigen Ausfall der Abfragen und den eindeutig fehlenden Zustand ab.

Zusätzlich zeigt `src/gui/AgentsPanel.tsx:1287–1291` einen unbekannten Zustand als „Routine aktiv“ an.

**Fix:** Autoritative und lediglich ergänzende Abfragen unterscheiden. Bei widersprüchlichen oder unvollständigen Ergebnissen `unknown` beibehalten und diesen Zustand in der GUI sichtbar darstellen.

---

## W28 – Fehlgeschlagenes `newChat` hinterlässt auseinanderlaufende Session-Zuordnungen

**Dateien:** `src/index.ts:1916–1944`, `tests/server.test.ts:283–303`

Der K5-Regressionstest bestätigt korrekt, dass die alte Automation-ID beim Löschfehler erhalten bleibt.

`createFreshSession()` hat zu diesem Zeitpunkt aber bereits `record.sessionID` und `record.sessionDirectory` verändert. Der Fehlerpfad stellt ausschließlich `record.routine` wieder her.

Dadurch kann folgender Zustand persistiert werden:

- Aktueller Agentenchat: neue Session.
- Aktive Routine: bisherige Session.
- RPC-Ergebnis: Fehler.

Der Test kontrolliert die Automation-Zuordnung, aber nicht die aktuelle Session-Zuordnung des Agenten.

**Fix:** Vor dem Wechsel auch Session-ID, Verzeichnis und `previousSessions` sichern. Bei fehlgeschlagener Umstellung entweder konsistent zurückrollen oder einen ausdrücklich sichtbaren Reparaturzustand speichern.

---

## W29 – Mehrstufige Lead- und Ordnerwechsel können teilweise ausgeführt bleiben

**Dateien:** `src/index.ts:1307–1322, 1771–1787, 2136–2158`

Der einzelne K6-Fehlerfall ist behoben.

Wenn ein Agent aber mehrere Teams leitet, kann die erste Übergabe erfolgreich sein und die zweite fehlschlagen. Die lokale Teamdefinition enthält weiterhin den alten Lead, während die erste OpenCode-Session bereits den neuen Lead verwendet.

Ein vergleichbarer Zustand entsteht bei:

- erfolgreichem `switchAgent()` und anschließend fehlgeschlagenem `move()`;
- erfolgreichem `move()` und anschließend fehlgeschlagener Automationslöschung.

**Fix:** Erfolgreiche Zwischenschritte erfassen und bei Folgefehlern zurückrollen oder den tatsächlich erreichten Zustand konsistent speichern.

**Test:** Zwei Teams mit gemeinsamem Lead, wobei ausschließlich die zweite Übergabe fehlschlägt.

---

## W30 – Delegationsabbruch erfasst nicht alle Lebenszyklusphasen

**Dateien:** `src/index.ts:1544–1553, 1584–1627, 2256–2271`, `tests/server.test.ts:541–579`

`stopTeam()` unterbricht bereits registrierte Delegationssessions erfolgreich.

Offen bleiben insbesondere:

- Stopp während `createDelegationSession()`, bevor die Session registriert wurde.
- Stopp zwischen Registrierung und Versand des Mitgliedsauftrags.
- Ergebnisübernahme nach einer Unterbrechung.
- Direkter Abbruch über den OpenCode-Toolkontext.

Das SDK stellt dafür ein `AbortSignal` bereit:

`node_modules/@opencode/plugin/dist/promise/tool.d.ts:9–16`

Der aktuelle Delegationscode verwendet dieses Signal nicht.

Außerdem wird `stopTeam` im Panel selbst derzeit nicht aufgerufen. Die Team-Menüeinträge in `src/gui/AgentsPanel.tsx:856–880` enthalten keine entsprechende Stopp-Aktion.

**Fix:** Abbruchzustand bereits vor der Session-Erstellung registrieren, das SDK-Signal berücksichtigen und nach einem Abbruch keine weiteren Prompts oder Board-Ergebnisse übernehmen.

---

## W31 – Freigaben können vor der GUI-Aktualisierung verloren gehen

**Dateien:** `src/index.ts:837–845, 1550–1553, 1603–1608`, `src/gui.tsx:40–42, 122–137`, `src/gui/AgentsPanel.tsx:128–129`

Die neue `delegationSessions`-Zuordnung ist korrekt vorhanden.

Beim Eintragen einer Delegationssession wird jedoch kein `pushChanged()` ausgelöst.

Die GUI kennt die neue Session damit erst nach einem anderweitigen Refresh. Das reguläre Polling erfolgt im Abstand von 30 Sekunden.

Kommt vorher ein `permission.asked`-Ereignis, findet der Handler weder eine bekannte Team- noch Agentensession und beendet die Verarbeitung.

Der vorhandene Test fragt `rpc.list()` während der Delegation ausdrücklich selbst ab. Dadurch beweist er die Datenverfügbarkeit, aber nicht die rechtzeitige Benachrichtigung.

**Fix:**

- Registrierung und Entfernung einer Delegationssession aktiv an die GUI melden.
- Bei unbekannten Freigabe-Sessions die Zuordnung aktualisieren und erneut prüfen.
- Die bereits gesetzten Session-Metadaten als zusätzliche Zuordnungsmöglichkeit verwenden.

**Test:** Unmittelbare Freigabeanforderung nach Delegationsbeginn ohne vorherigen manuellen Refresh.

---

## W32 – Ressourcenspezifische Not-found-Erkennung bleibt teilweise textbasiert

**Datei:** `src/index.ts:136–145`

Der alte unspezifische ENOENT- und Fehlertext-Fallback wurde entfernt. Das ist eine klare Verbesserung.

Bei HTTP 404 genügt allerdings weiterhin das bloße Vorkommen des Wortes `session` beziehungsweise `automation` in der Fehlermeldung.

Damit können beispielsweise Fehler zu einer fehlenden untergeordneten Ressource einer bestehenden Session falsch eingeordnet werden.

**Fix:** Eindeutige SDK-Fehlerklassen, Ressourcencodes oder eine zusätzliche bestätigende Existenzprüfung verwenden. Unklare 404-Antworten dürfen keine bestehende Zuordnung entfernen.

---

# 5. 🟡 Hinweise

## H10 – Delegationslimit weiterhin widersprüchlich beschrieben

**Dateien:** `README.md:101`, `STATUS.md:22`, `src/index.ts:876, 1512–1517`, `PLAN.md:96, 106`

Der neue Zähler gilt pro Team-Chat und wird durch `runTeam` oder `stopTeam` zurückgesetzt.

README, Status und Agentenanweisungen beschreiben dagegen weiterhin acht Delegationen „pro Lauf“.

Bei direkt im Teamchat gestarteten Aufträgen kann das Budget aufeinanderfolgender Aufträge gemeinsam verbraucht werden.

**Fix:** Die tatsächlich gewählte Semantik einschließlich Reset-Bedingungen einheitlich dokumentieren.

---

## H11 – Review- und Testfortschritt wird überschätzt

**Dateien:** `PLAN.md:80–110`, `STATUS.md:43–46`, `tests/server.test.ts:210–240`

Die Dokumentation bezeichnet sämtliche Zweitreview-Findings als behoben und durch Regressionstests abgesichert.

Mehrere Fehlerkombinationen sind weiterhin offen. Außerdem testet der ältere Test mit dem Namen „pauses cleanly“ weiterhin eine Deaktivierung über `enabled: false`.

**Fix:** Teilweise behobene Findings entsprechend kennzeichnen, Testnamen präzisieren und die noch fehlenden Fehlerkombinationen aufnehmen.

---

## H12 – Gestagter Zweitreview enthält Whitespace-Fehler

**Datei:** `docs/reviews/2026-12-16-zweitreview.md:3–5`

`git diff --staged --check` liefert Exit-Code 2:

```text
docs/reviews/2026-12-16-zweitreview.md:3: trailing whitespace.
docs/reviews/2026-12-16-zweitreview.md:4: trailing whitespace.
docs/reviews/2026-12-16-zweitreview.md:5: trailing whitespace.
```

Es handelt sich um abschließende Leerzeichen für Markdown-Zeilenumbrüche.

**Fix:** Leerzeichen entfernen und bei Bedarf alternative Markdown-Formatierung verwenden.

---

# 6. CI- und Gitleaks-Prüfung

## ✅ H1 und H2 behoben

Die CI-Konfiguration enthält jetzt:

- `fetch-depth: 0`
- gepinnte Gitleaks-Version `8.30.1`
- Download des Linux-x64-Archivs
- SHA-256-Verifikation vor dem Entpacken
- Abbruch bei fehlerhafter Prüfsumme
- Secret-Scan über die Git-Historie

Die in `.github/workflows/ci.yml:51` hinterlegte Prüfsumme wurde über die authentifizierte GitHub-CLI mit dem offiziellen Release-Asset abgeglichen.

**Ergebnis: exakte Übereinstimmung.**

```text
551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
```

`.gitleaks.toml` verwendet ausschließlich die Standardregeln. Die vorherige projektweite Allowlist wurde entfernt.

Der Pre-Commit-Hook ist im Index ausführbar und blockiert weiterhin bei fehlendem Gitleaks.

Die lokalen Secret-Scans für Verzeichnis und Index wurden laut Auftraggeber erfolgreich durchgeführt. Aufgrund der geltenden Policy habe ich Gitleaks nicht selbst ausgeführt.

---

# 7. Testqualität

Die Server-Suite ist gegenüber dem Zweitreview von 19 auf 28 Tests gewachsen. Insgesamt sind jetzt 51 Tests vorhanden.

### Besonders positiv

- Fehler-Injektion beim Löschen einer Automation während `newChat`.
- Tatsächlicher Pausenzustand beim Chatwechsel.
- Reparatur fehlender Automationen.
- Ablehnung ungültiger Skill-IDs.
- Prüfung des endgültigen Board-Inhalts nach Mitgliedsentfernung.
- Delegationslimit über unterschiedliche Message-IDs.
- Unterbrechung bereits laufender Delegationssessions.
- Konflikterkennung für veraltete Editorstände.
- Aktive Routine beim Export-/Import-Roundtrip.
- Wiederherstellung von `XDG_CONFIG_HOME`.
- Asynchrone Auswertung des Permission-Hooks.

### Noch notwendige Regressionstests

| Priorität | Testfall |
|---|---|
| 🔴 | Nicht freigegebene Reporter und Shell-Argumente |
| 🔴 | Unbekannter Pausenzustand vor Routineersetzung |
| 🔴 | Fehlgeschlagene Pause plus fehlgeschlagene Bereinigung |
| 🔴 | Externe Symlink-Ziele beim Lesen und rekursiven Löschen |
| 🔴 | Memory-Append während eines laufenden Editor-Speicherns |
| 🟠 | Tatsächliche Kombination aus Grundregel und Permission-Hook |
| 🟠 | Gemischte erfolgreiche und fehlgeschlagene Automationsabfragen |
| 🟠 | Session-Zuordnung nach fehlgeschlagenem Chatwechsel |
| 🟠 | Fehlgeschlagene zweite Lead-Übergabe |
| 🟠 | Abbruch während Delegationssession-Erstellung |
| 🟠 | Freigabe vor erstem GUI-Refresh |
| 🟠 | Mehrdeutige ressourcenbezogene 404-Antwort |

---

# 8. Hindsight-Abgrenzung

## ✅ Weiterhin sauber

Die Prüfung der Implementierung, des Bundles und der Konfiguration ergab keine Hinweise auf:

- eine zweite Hindsight-Bridge;
- eigene Retain- oder Recall-Aufrufe;
- zusätzliche Hindsight-Tag-Namespaces;
- eine direkte Hindsight-API-Integration.

Die lokale Memory-Funktion bleibt eigenständig. Die externe Hindsight-Integration ist in der Dokumentation als separates Plugin beschrieben.

---

# 9. Prüfgrenzen

- Die zusätzlichen Findings beruhen auf der Prüfung des Codes, der Fehlerpfade, der vorhandenen Tests und der installierten SDK-Definitionen.
- Die neu identifizierten Fehlerkombinationen wurden nicht durch zusätzliche selbst geschriebene Tests ausgeführt.
- Keine interaktiven Desktop-Läufe mit echten Agenten oder Automationen.
- Kein eigener Gitleaks-Lauf aufgrund der vorgegebenen Policy.
- Kein tatsächlicher GitHub-CI-Lauf vor dem ersten Push.
- Kein Commit, kein Push und keine manuellen Dateiänderungen durch den Reviewer.

---

# 10. Abschließende Entscheidung

| Gate | Ergebnis |
|---|---|
| Lokale Quality-Chain | ✅ Bestanden |
| GUI-Bundle aktuell | ✅ Bestanden |
| CI-Prüfsumme | ✅ Bestanden |
| Hindsight-Abgrenzung | ✅ Bestanden |
| Kritische Fehlerpfade | ❌ Offen |
| Review-Freigabe | ❌ Ausstehend |
| Bootstrap-Commit und Push | 🔴 Zurückstellen |

### Empfohlene Reihenfolge

1. **K7–K10 beheben und mit Regressionstests absichern.**
2. W26–W32 bearbeiten, insbesondere Abbruch- und Wiederherstellungspfade.
3. Dokumentation und Whitespace korrigieren.
4. Quality-Chain und lokale Secret-Scans erneut durchführen.
5. Gezieltes Viertreview des korrigierten Stands.
6. Nach erfolgreicher Freigabe Bootstrap-Commit und ersten Push durchführen.

**Gesamturteil:** Die Überarbeitung ist substanziell und verbessert die Stabilität deutlich. Für die erste öffentliche Veröffentlichung bestehen jedoch weiterhin konkrete Risiken bei Berechtigungen, Hintergrundausführungen und der Integrität bestehender Nutzerdaten. Eine Freigabe kann ich für den geprüften Stand noch nicht erteilen.
