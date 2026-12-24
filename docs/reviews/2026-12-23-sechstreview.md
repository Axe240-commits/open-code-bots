# Sechstreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** Repo-Reviewer (`bot-repo-reviewer-0sxab`)
**Prüfgegenstand:** Vollständiger gestagter Bootstrap-Stand einschließlich OpenCode-2.6.7- und Psychoscript-Migration
**Ergebnis:** 🔴 **Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit**

## 1. Zusammenfassung

Die Korrekturen des Fünftreviews haben die Implementierung deutlich verbessert. Besonders der tatsächliche Server-Adaptervertrag, die Testisolation, die Behandlung pausierter Routinen und die Wiederherstellung regulärer Chatwechsel sind nachvollziehbar umgesetzt.

Die Migration auf die neue Psychoscript-GUI ist strukturell gelungen. Manifest, Package-Exports, Contract-Typecheck, Icons und CI passen grundsätzlich zusammen.

Es verbleiben jedoch Fehler bei der Wiederherstellung von Automationen, der Session-Zuordnung, der Delegationsberechtigung und der Löschung bestehender Daten. Hinzu kommen konkrete Fehler im neuen GUI-Editor.

| Kategorie | Ergebnis |
|---|---:|
| Kritische Findings | **5 – K17–K21** |
| Warnungen | **9 – W48–W56** |
| Hinweise | **5 – H19–H23** |
| Automatisierte Tests | ✅ 110/110 |
| Testdateien | ✅ 9/9 |
| Lint | ✅ |
| Server- und Test-Typecheck | ✅ |
| Psychoscript-Typecheck | ✅ |
| Gestagter Whitespace-Check | ✅ |
| Bootstrap-Freigabe | ❌ |

Die Findings beruhen auf der Prüfung des tatsächlichen Codes, der Tests und der installierten SDK-Verträge. Die zusätzlich beschriebenen Fehlerabläufe sind aus dem Code hergeleitet; ich habe dafür keine neuen Tests angelegt oder Dateien verändert.

---

# 2. Geprüfter Stand

## 2.1 Git-Zustand

Unabhängig festgestellt:

| Merkmal | Ergebnis |
|---|---|
| Repository | `~/Projekte/open-code-bots` |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 65 |
| Hinzugefügte Zeilen | 21.726 |
| Ungestagte Änderungen | keine |
| Unversionierte Dateien im Status | keine |
| `git diff --staged --check` | Exit 0 |
| `git diff --exit-code` | Exit 0 |

Da noch kein Commit existiert, dienen die folgenden Git-Blob-IDs zur eindeutigen Identifikation des geprüften Stands.

| Datei | Gestagter Blob |
|---|---|
| `src/index.ts` | `4a3d8e66f25c` |
| `src/permissions.ts` | `24abb7cdd529` |
| `src/shell-policy.ts` | `03287bd48e41` |
| `src/rpc.ts` | `2da793a7b380` |
| `gui/init.ts` | `d17baabb4064` |
| `gui/tsconfig.json` | `22c18ee5384a` |
| `plugin.toml` | `035a0d3c1f82` |
| `package.json` | `6f03fcbd19a0` |
| `package-lock.json` | `d43cb0ecf812` |
| `tests/server.test.ts` | `63b07081cec6` |
| `tests/permissions.test.ts` | `8cf1d4ca0f21` |
| `tests/harness.ts` | `2456ba39084c` |
| `tests/gui-plugin.test.ts` | `f56a7079c33d` |
| `tests/isolation.test.ts` | `2dd42005bf6a` |
| `.github/workflows/ci.yml` | `571f663b16c3` |
| `PLAN.md` | `44ab926d070f` |
| `STATUS.md` | `13b65df1dae0` |
| `README.md` | `607fe451d978` |

Die abschließende Git-Prüfung bestätigt weiterhin denselben Arbeitsstand.

## 2.2 Unabhängig ausgeführte Quality-Chain

Ausgeführt:

```bash
npm run check
```

Ergebnis:

```text
> open-code-bots@0.1.0 check
> npm run lint && npm run typecheck && npm test

> open-code-bots@0.1.0 lint
> oxlint src tests gui

> open-code-bots@0.1.0 typecheck
> tsc --noEmit && tsc -p gui/tsconfig.json --noEmit

> open-code-bots@0.1.0 test
> vitest run

 RUN  v5.1.2

 Test Files  9 passed (9)
      Tests  110 passed (110)
   Duration  873ms
```

**Die gemeldeten 110 erfolgreichen Tests sind unabhängig bestätigt.**

In `tests/server.test.ts` sind 72 Testfälle vorhanden. Bei der Suche nach übersprungenen, exklusiven oder als erwartete Fehlschläge markierten Tests habe ich keine entsprechenden Markierungen gefunden.

## 2.3 Prüfgrenzen

- Gitleaks wurde entsprechend dem Auftrag **nicht selbst ausgeführt**. Die sauberen lokalen Verzeichnis- und Index-Scans sind Angaben des Auftraggebers.
- Der gemeldete erfolgreiche Dependency-Audit wurde nicht unabhängig wiederholt.
- Die interaktive Desktop-App wurde von mir nicht bedient. Die Sichtprüfung des Panels nach Reload ist in `STATUS.md:75` dokumentiert.
- Der direkte Vergleich mit den historischen Test-Blobs des Fünftreviews wurde durch die Werkzeugberechtigungen verhindert. Der heutige Testbestand und die früher dokumentierten Fehlerpfade wurden inhaltlich abgeglichen. Einen lückenlosen Nachweis, dass jede frühere Assertion unverändert erhalten blieb, kann ich deshalb nicht geben.
- Ein tatsächlicher GitHub-CI-Lauf liegt vor dem Bootstrap-Push noch nicht vor.

---

# 3. Nachprüfung der Fünftreview-Findings

Grundlage: `docs/reviews/2026-12-18-fuenftreview.md:1287–1310`.

| ID | Gegenstand | Ergebnis Sechstreview |
|---|---|---|
| K13 | Tatsächlicher Server-Adapter, pausierte Routinen | ✅ Ursprünglicher Fehler behoben |
| K14 | Journal pro Vorgang, offene Reparaturfälle | 🟠 Teilweise behoben; K17, W48, W49 |
| K15 | Gemeinsame Wiederherstellung von Automation und Session | 🟠 Regulärer Neustartfall behoben; K18 |
| K16 | Einheitliche Secret-Dateiregeln | 🟠 Teilweise behoben; K21 |
| W41 | Bestehende Routine nach Persistenzfehler | 🟠 Normalfall behoben; K17, K18 |
| W42 | Memory-Rollback | 🟠 Standardfälle behoben; W50 |
| W43 | Abbruch während der Board-Übernahme | ✅ Ursprünglicher Abbruchfall behoben; weitere Risiken K19, W51 |
| W44 | Team-Preflight vor Session-Änderungen | ✅ Behoben |
| W45 | Sichtbare und wiederholbare Löschbereinigung | 🟠 Fehlermeldungen verbessert; K20 |
| W46 | Veraltete Agenten- und Team-IDs | ✅ Behoben |
| W47 | Eindeutige Custom-Skill-IDs | 🟠 Standardfälle behoben; W52 |
| H16 | Testisolation | ✅ Behoben, ergänzender Hinweis H22 |
| H17 | Seed-Sessions, IDs und Aufrufprotokolle | ✅ Wesentlich verbessert, Hinweis H21 |
| H18 | Dokumentation und Template-Regression | ✅ Wesentliche Anforderungen erfüllt; H19, H20 |

## 3.1 K13 – Server-Adaptervertrag bestätigt

Geprüft:

- `node_modules/@opencode/plugin/dist/promise/adapter.js:306–310`
- `tests/harness.ts:350–383`
- `src/index.ts:1288–1318, 1707–1716, 1969–1984, 3151–3165`
- `tests/server.test.ts:364–458`

Der tatsächlich installierte Server-Adapter 2.6.7 stellt weiterhin folgende Methoden bereit:

```ts
automation.create
automation.list
automation.delete
```

Der neue Harness bildet genau diese Methodenmenge ab. Die frühere Abhängigkeit von `get`, `pause` und `resume` im Server-Code ist beseitigt.

Die Tests kontrollieren insbesondere:

- unbekannten Pausenzustand;
- Ablehnung eines Chatwechsels bei pausierter Routine;
- Ablehnung einer Zeitplanänderung;
- Erhalt der bisherigen Session, Historie und Automation;
- unverwandte Änderungen bei pausierter Routine;
- regulären Chatwechsel einer aktiven Routine.

Die GUI verwendet für Pause/Fortsetzen die verfügbaren HTTP-Endpunkte. Das passt zum installierten Protokoll.

**K13 kann für den ursprünglichen Fehler geschlossen werden.**

## 3.2 K14/K15 – Wesentliche Fortschritte

Geprüft:

- `src/index.ts:475–603, 639–699, 923–1196`
- `tests/server.test.ts:1274–1410, 1832–2043`

Positiv bestätigt:

- Separate Journale pro Transaktion.
- Validierung von Journalversion, Vorgangs-ID und Dateiname.
- Alte und neue Session-Snapshots einschließlich `previousSessions`.
- Vollständiger zusätzlicher Datensatz für noch nicht gespeicherte neue Agenten.
- Verarbeitung auch bei fehlender `agents.json`.
- Blockierung desselben Agenten bei offenen Journaleinträgen in `save`, `remove` und `newChat`.
- Wiederherstellung mit vorhandenen Sessions und Automationen.
- Erneuter Save nach Recovery.
- Zweiter Neustart ohne erneute Automationserstellung.

Die früher konkret beanstandeten Standardabläufe sind damit erheblich besser abgedeckt.

Für die vollständige Freigabe fehlen weiterhin sichere Entscheidungen bei mehrdeutigen Automationszuordnungen und bei Fehlern während der Wiederherstellung selbst.

## 3.3 W43/W44/W46 – Bestätigte Korrekturen

**W43:** `src/index.ts:807–824, 2688–2721, 3827–3852`

Der abschließende Abbruch-Guard befindet sich jetzt innerhalb der Board-Sperre. Die Tests ab `tests/server.test.ts:2249` decken `stopTeam` und `AbortSignal` während eines verzögerten Board-Lesevorgangs ab.

**W44:** `src/index.ts:3617–3715`

Die Pfad- und Schreibbarkeitsprüfungen erfolgen vor dem Wechsel von Lead, Session-Titel und Arbeitsordner. Die Rücknahme nach fehlgeschlagener Persistierung ist implementiert und getestet.

**W46:** `src/index.ts:1830–1839, 3553–3560`

Eine explizit angegebene unbekannte ID führt bei Agenten und Teams zu einer Fehlermeldung. Der Regressionstest ab `tests/server.test.ts:2639` kontrolliert auch unerwünschte Neuerstellungen und externe Nebenwirkungen.

Diese ursprünglichen Findings können geschlossen werden.

---

# 4. Kritische Findings

## 🔴 K17 – Wiederherstellung kann fremde Automationen übernehmen oder eine wiederhergestellte Automation erneut erzeugen

**Dateien:**

- `src/index.ts:966–975`
- `src/index.ts:996–1007`
- `src/index.ts:1046–1090`
- `src/index.ts:1261–1281`

### Befund A: Mehrdeutige Zuordnung

Wenn eine neue Automation nicht anhand ihrer ID gefunden wird, sucht `findStrayRoutineAutomation()` nach einem passenden Eintrag.

Die Zuordnung berücksichtigt insbesondere:

- Zielsession;
- Namen;
- teilweise den Prompt.

Der Trigger wird nicht verglichen. Ebenso fehlt eine Prüfung, ob genau ein geeigneter Kandidat existiert. Die Suche verwendet `find()`.

Dadurch kann eine bereits vorhandene, separat angelegte Automation derselben Session mit gleichem Namen und Prompt übernommen werden, obwohl sie einen anderen Zeitplan besitzt.

Die installierte Automation-Schnittstelle liefert die Liste laut `node_modules/@opencode/protocol/dist/groups/automation.js:31–35` nach Erstellungsalter sortiert. Die erste Übereinstimmung ist damit keineswegs zwingend die gerade erzeugte Automation.

### Befund B: Erneuter Persistenzfehler während der Recovery

Folgender Ablauf ist möglich:

1. Ein Routinewechsel hinterlässt ein Journal.
2. Alte und neue Automation fehlen beim Neustart.
3. Die Recovery erzeugt die alte Automation erneut.
4. Die erzeugte ID wird in `target.routine` eingetragen.
5. `persistRecovered()` scheitert.
6. Das ursprüngliche Journal bleibt ohne die gerade erzeugte Wiederherstellungs-ID bestehen.
7. Beim nächsten Neustart kann die Wiederherstellung erneut eine Automation anlegen.

Insbesondere bei einer Änderung des Prompts kann die Suche nach der geplanten neuen Routine die bereits wiederhergestellte alte Routine nicht erkennen.

### Risiko

- Mehrfach ausgeführte Agentenaufträge.
- Hintergrundkosten durch doppelte Automationen.
- Übernahme und spätere Löschung einer fremden Automation.
- Unvollständige Reparatur trotz vorhandenen Journals.

### Fix

- Wiederherstellungsphasen und neu erzeugte Wiederherstellungs-IDs dauerhaft journalisieren.
- Bei fehlender eindeutiger Zuordnung den Reparaturfall offenhalten.
- Zielsession, Action-Typ, Prompt und Trigger vollständig vergleichen.
- Mehrere passende Kandidaten ausdrücklich als Konflikt behandeln.
- Die Recovery selbst wiederholbar und absturzfest gestalten.

### Erforderliche Regressionstests

- Zwei Automationen mit gleichem Namen, Prompt und Ziel, aber unterschiedlichen Triggern.
- Mehrere vollständig passende Kandidaten.
- Erfolgreiche Wiederherstellung der alten Automation mit anschließend erneutem Persistenzfehler.
- Zweiter und dritter Neustart mit Kontrolle der Anzahl aktiver Automationen.

**Bewertung:** K14 und W41 bleiben teilweise offen.

---

## 🔴 K18 – Wiederhergestellte Routine kann auf eine andere Session zeigen als der persistierte Agent

**Dateien:**

- `src/index.ts:1683–1705`
- `src/index.ts:1765–1787`
- `src/index.ts:1814–1828`
- `src/index.ts:2123–2137`
- `src/index.ts:2235–2256`
- `src/index.ts:3254–3267`

### Befund

`recreateOldRoutineAutomation()` erstellt einen temporären Agentendatensatz mit dem bisherigen Session-Snapshot.

Anschließend ruft die Funktion `createRoutineAutomation(temp)` auf.

Diese Funktion verwendet intern:

```ts
const sessionID = await ensureSession(record, false);
```

Ist die bisherige Session inzwischen gelöscht oder archiviert, erzeugt `ensureSession()` eine neue Session und aktualisiert den temporären Datensatz.

`recreateOldRoutineAutomation()` gibt ausschließlich die neue Automation-ID zurück. Die gegebenenfalls ebenfalls neu erzeugte Session-ID geht für den aufrufenden Code verloren.

Die Aufrufer übernehmen anschließend wieder den ursprünglichen Session-Snapshot.

### Fehlerzustand

| Bestandteil | Inhalt |
|---|---|
| Automation | verweist auf neu erzeugte Session B |
| Agent | verweist weiterhin auf alte Session A |
| Journal nach erfolgreichem Persistieren | entfernt |
| Späteres Chatöffnen | kann zusätzliche Session C erzeugen |

Eine unveränderte Routine mit vorhandener Automation-ID wird beim erneuten Speichern nicht automatisch auf dieses abweichende Session-Ziel geprüft.

### Fix

Die Wiederherstellungsfunktion muss mindestens Automation-ID und tatsächlich verwendeten Session-Snapshot zurückgeben.

Alternativ muss die Wiederherstellung bei einer fehlenden ursprünglichen Session kontrolliert abbrechen und einen sichtbaren Reparaturfall behalten.

Vor dem Entfernen des Journals müssen die gespeicherte Session und das tatsächliche Automationsziel übereinstimmen.

### Erforderliche Regressionstests

- Archivierte ursprüngliche Session während der Kompensation.
- Bestätigt gelöschte ursprüngliche Session.
- Wiederherstellung bei fehlender Session während des Plugin-Starts.
- Anschließendes `ensureSession`, erneuter Save und zweiter Neustart.
- Prüfung der tatsächlichen Zielsession jeder verbliebenen Automation.

**Bewertung:** Der reguläre K15-Fall ist korrigiert. Diese Variante verletzt weiterhin dieselbe Konsistenzanforderung.

---

## 🔴 K19 – Fehlgeschlagene Delegationsbereinigung lässt Team-Werkzeugrechte bestehen

**Dateien:**

- `src/index.ts:1531–1546`
- `src/index.ts:2605–2622`
- `src/index.ts:2688–2721`
- `src/index.ts:2742–2762`
- `src/index.ts:2783–2800`

### Befund

Bei einer fehlgeschlagenen Entfernung der temporären Mitgliedssession kehrt `cleanupMemberSession()` vorzeitig zurück:

```ts
if (!isSessionNotFoundError(error)) {
  return;
}
```

Die Entfernung aus folgenden Zuordnungen findet dann nicht statt:

```ts
sessionTeams.delete(memberSessionID);
teamDelegations.delete(memberSessionID);
```

Die Bereinigung wird im `finally` erneut versucht. Scheitert auch dieser Versuch, wird anschließend nur der Eintrag in `activeDelegations` entfernt.

`resolveTeamContext()` verwendet hingegen weiterhin `sessionTeams`, um Mitgliedern den Zugriff auf Team-Werkzeuge zu erlauben.

Damit kann eine verbliebene Session nach dem Ende ihrer Delegation weiterhin als berechtigtes Teammitglied erkannt werden.

### Risiko

- Board-Zugriff über eine bereits abgeschlossene Delegation.
- Nachträgliches Schreiben von Team-Nachrichten.
- Verwaiste temporäre Sessions.
- Veraltete Delegationsanzeigen.
- Fehlende Bereinigung nach erneutem Start.

### Fix

Die fachliche Berechtigungszuordnung und die technische Nachbereinigung müssen getrennt verwaltet werden.

Beim Beenden einer Delegation:

1. Team-Werkzeugrechte zuverlässig entziehen.
2. Fehlgeschlagene Session-Löschungen separat als offene Bereinigung speichern.
3. Weitere Lösch- beziehungsweise Interrupt-Versuche ermöglichen.
4. Fehler sichtbar melden.

### Erforderliche Regressionstests

- Zwei aufeinanderfolgende Fehler bei `session.remove`.
- Anschließende Zugriffsversuche der verbliebenen Session auf Board und Nachrichten.
- Bestätigung, dass `stopTeam` offene Sessions weiterhin erreichen kann.
- Wiederholte erfolgreiche Bereinigung und Neustart.

**Bewertung:** Kritisch wegen fortbestehender Berechtigungen außerhalb der vorgesehenen Delegationsdauer.

---

## 🔴 K20 – Teilweise fehlgeschlagene Löschungen können dauerhaft Memory, Boards und Routinen verlieren

**Dateien:**

- `src/index.ts:2910–2967`
- `src/index.ts:2971–2988`
- `src/index.ts:3050–3087`
- `src/index.ts:3728–3755`
- `tests/server.test.ts:2507–2635`

### Befund A: Agentenlöschung

Ein fehlgeschlagener Session-Löschversuch wird in `cleanupErrors` aufgenommen.

Die Ausführung setzt anschließend weitere irreversible Operationen fort, unter anderem:

```ts
await fs.rm(memoryFile(record.id), { force: true });
```

und die Entfernung des Skill-Verzeichnisses.

Erst nach diesen Operationen wird `cleanupErrors` ausgewertet.

Damit bleibt bei einem Session-Fehler der Agentendatensatz erhalten, während seine Memory-Datei bereits entfernt sein kann.

Die bisherige Automation wurde zu diesem Zeitpunkt ebenfalls schon gelöscht.

Die vorgesehene Memory-Wiederherstellung greift ausschließlich bei einem späteren Persistenzfehler. Der vorherige Fehlerpfad ab Zeile 3050 durchläuft diese Wiederherstellung nicht.

### Befund B: Teamlöschung

Auch nach einem fehlgeschlagenen `ctx.session.remove()` wird der Teamordner rekursiv entfernt.

Scheitert anschließend die Persistierung von `teams.json`, wird die vorherige Teamliste wiederhergestellt. Board und Nachrichtenordner bleiben gelöscht.

### Befund C: Unvollständige Rücknahme der Teamübergabe

`rollbackHandoffs()` wechselt den Agenten der Session zurück. Bereits aktualisierte Team-Anweisungen werden dabei nicht vollständig auf ihren ursprünglichen Stand gebracht.

### Testlücke

Der Test ab `tests/server.test.ts:2507` erstellt ausdrücklich einen Agenten mit:

```ts
memory: "Bleibt"
```

Nach dem fehlgeschlagenen ersten Löschversuch prüft er, ob der Agent weiterhin gelistet wird. Der unveränderte Inhalt seiner Memory-Datei wird an diesem entscheidenden Zeitpunkt nicht geprüft.

Der Teamtest ab Zeile 2588 prüft ebenfalls keinen zuvor gespeicherten Board- und Nachrichteninhalt nach einer fehlgeschlagenen Session-Löschung.

### Fix

- Vor dem ersten irreversiblen Schritt eine persistente Löschabsicht beziehungsweise einen wiederherstellbaren Zwischenzustand anlegen.
- Lokale Dateien bis zum gesicherten Abschluss erhalten oder in einen kontrollierten temporären Bereich verschieben.
- Bereits ausgeführte externe Löschungen dauerhaft erfassen.
- Bei einem Fehlschlag einen eindeutig gekennzeichneten Reparaturzustand verwenden.
- Aktive Automationen und Team-Anweisungen in die Wiederherstellungsstrategie aufnehmen.
- Fehler beim Lesen des zu sichernden Memorys nicht als leeren Inhalt behandeln.

### Erforderliche Regressionstests

Nach jedem einzelnen Bereinigungs- und Persistenzfehler kontrollieren:

- Agenten- und Teamdatensatz;
- Memory-Inhalt;
- Skills und deren Dateien;
- Board und Nachrichten;
- Session-Zuordnungen;
- tatsächliche Automation;
- Team-Anweisungen;
- Zustand nach Neustart;
- erfolgreiche Wiederholung der Löschung.

**Bewertung:** Die Fehlermeldungen aus W45 wurden verbessert. Der verbleibende Verlust persistenter Nutzerdaten ist ein Bootstrap-Blocker.

---

## 🔴 K21 – Secret-Schutz bleibt zwischen direkten Leserechten und Git-Auswahl unterschiedlich

**Dateien:**

- `src/permissions.ts:73–129`
- `src/shell-policy.ts:341–356, 439–479`
- `src/index.ts:2805–2821`
- `tests/permissions.test.ts:17–29, 295–352`
- `README.md:79–80`

### Positiv bestätigt

Die im Fünftreview ausdrücklich genannten Fälle wie `service.env`, vorangestellte Dateinamenbestandteile, verschachtelte Secret-Pfade und gewöhnliche Glob-Muster werden jetzt wesentlich besser behandelt.

### Verbleibender Befund A: Unterschiedliche Implementierungen

`SECRET_FILE_RESOURCES` und `secretFilePathEffect()` enthalten weiterhin separate Definitionen.

Der Helper normalisiert auf Kleinschreibung und prüft einzelne Pfadsegmente.

Die direkten Berechtigungsregeln verwenden dagegen Glob-Ausdrücke für die gesamte Ressource. Die Testimplementierung `matches()` verwendet dabei einen regulären Ausdruck ohne Groß-/Kleinschreibungsoption.

Dadurch sind die nachgewiesenen Entscheidungen nicht für alle Dateinamen identisch.

Ein zusätzliches Beispiel ist eine Beispieldatei innerhalb eines bereits als geschützt eingestuften Verzeichnisses:

```text
secrets/.env.example
```

Der Helper entscheidet anhand des geschützten Verzeichnissegments. Die nachgestellte allgemeine Ausnahme für `*.env.example` liefert im vorhandenen Testmodell hingegen `allow`.

### Verbleibender Befund B: Allgemeine Git-Diffs

Die Shell-Policy erlaubt weiterhin inhaltsliefernde Git-Befehle ohne konkrete Dateiauswahl sowie Auswahlen ganzer Verzeichnisse.

Die Prüfung einzelner expliziter Dateinamen kann in diesen Fällen keine Aussage über sämtliche von Git tatsächlich ausgegebenen Dateiinhalte treffen.

Die Dokumentation verspricht weiterhin pauschal „keine Secret-Pfade“.

### Fix

- Eine gemeinsame, eindeutig definierte Quelle für die Secret-Dateiregeln verwenden.
- Ausnahmen einschließlich ihrer Behandlung in geschützten Verzeichnissen festlegen.
- Groß-/Kleinschreibung entsprechend der tatsächlich verwendeten Host-Semantik absichern.
- Für inhaltsliefernde Git-Auswahlen mit unbekannter Treffermenge eine konservative Entscheidung treffen.
- Die dokumentierten Schutzgrenzen entsprechend präzisieren.

### Erforderliche Regressionstests

- Identische synthetische Namensmatrix für `read`, `grep` und Git.
- Gemischte Groß-/Kleinschreibung.
- Geschützte Verzeichnissegmente.
- Beispieldateien innerhalb geschützter Verzeichnisse.
- Verzeichnisauswahlen und allgemeine inhaltsliefernde Diffs.
- Beide restriktiven Presets einschließlich des tatsächlichen Permission-Hooks.

Für diesen Befund wurden keine realen Secret-Dateien gelesen.

**Bewertung:** K16 ist noch nicht vollständig erfüllt.

---

# 5. Warnungen

## 🟠 W48 – Das bisherige Einzeljournal wird bei der Migration ignoriert

**Dateien:** `src/index.ts:494–500, 649–680, 963–965`; Fünftreview `docs/reviews/2026-12-18-fuenftreview.md:500–508`

Der frühere Stand verwendete:

```text
routine-journal.json
```

Der neue Stand liest ausschließlich:

```text
routine-journals/<txId>.json
```

Eine Erkennung oder Übernahme des bisherigen Journals habe ich im produktiven Code nicht gefunden.

Sollte beim Update noch ein solcher Reparaturfall vorhanden sein, bleibt er unbeachtet. Ob derzeit tatsächlich ein altes Journal existiert, habe ich nicht geprüft.

**Fix:** Beim Start ein vorhandenes Legacy-Journal erkennen und sicher migrieren. Wenn die benötigten Informationen fehlen, einen sichtbaren Reparaturfall erhalten.

**Test:** Start mit altem Journal, vorhandener Automation und altem beziehungsweise fehlendem Agentendatensatz.

---

## 🟠 W49 – Offene Journale schützen nicht alle Session-Änderungen

**Dateien:** `src/index.ts:690–699, 1039–1044, 1765–1787, 3130–3138, 3426–3439`

Der Schutz `assertNoOpenJournal()` greift bei:

- `saveAgent`;
- `remove`;
- `newChat`.

Die RPC-Methoden `ensureSession` und `run` können dennoch bei fehlender oder archivierter Session eine neue Session erzeugen und persistieren.

Dadurch kann sich der auf der Festplatte gespeicherte Zustand während eines offenen Reparaturfalls verändern. Beim nächsten Neustart passt er unter Umständen weder zum alten noch zum neuen Journal-Snapshot.

Dieser Fall wird dann als ungeklärt behalten, ohne dass eine entsprechende Reparaturfunktion über die GUI angeboten wird.

**Fix:** Alle Operationen, die den Session-Snapshot eines betroffenen Agenten verändern können, durch dieselbe Journalprüfung schützen. Offene Reparaturfälle in der Agentenansicht sichtbar machen.

**Test:** Ungeklärtes Journal, fehlende Session, anschließend `ensureSession`, `run` und Neustart.

---

## 🟠 W50 – Memory-Rollback verarbeitet konkurrierende Änderungen anhand eines unsicheren Textpräfixes

**Dateien:** `src/index.ts:1946–1966, 2326–2346, 2380–2385, 2516–2522`; `tests/server.test.ts:2185–2217`

Die Wiederherstellung erkennt ein konkurrierendes Append anhand von:

```ts
current.startsWith(written)
```

Das Memory-Tool verwendet beim Anhängen jedoch `current.trimEnd()`.

Beispielsweise endet ein gespeicherter Memory-Text häufig mit mehreren Zeilenumbrüchen. Das Tool entfernt diese vor dem Anhängen. Der resultierende Text muss deshalb nicht mehr mit dem ursprünglich geschriebenen vollständigen Text beginnen.

Außerdem kann ein vollständiges `replace` zufällig denselben Textanfang besitzen und als Append behandelt werden.

Bei einem geleerten Memory ist das Präfix sogar der leere String; dieser passt auf jeden späteren Inhalt.

**Folge:** Fehlgeschlagene Änderungen können teilweise bestehen bleiben oder konkurrierende Ersetzungen verfälscht werden.

**Fix:** Änderungen unter derselben Sperre mit Versionsnummer beziehungsweise protokollierter Änderungsart koordinieren. Ein Textpräfix reicht als Nachweis eines Appends nicht aus.

**Tests:** Abschließende Leerzeichen, mehrere Zeilenumbrüche, leerer Inhalt, paralleles `replace`, mehrere Appends und Fehler während des Memory-Rollbacks.

---

## 🟠 W51 – Geänderte Teamzugehörigkeit wird innerhalb der Board-Sperre nicht erneut geprüft

**Dateien:** `src/index.ts:807–824, 2692–2713`

Die Mitgliedschaft und der aktuelle Lead werden vor dem Aufruf von `appendTeamBoard()` geprüft.

Der innerhalb der Sperre verwendete Guard lautet:

```ts
() => !aborted()
```

Zwischen der vorherigen Mitgliedschaftsprüfung und dem abschließenden Schreibvorgang kann das Mitglied entfernt, der Lead gewechselt oder das Team gelöscht werden.

Während eines verzögerten Board-Lesevorgangs kann daher ein Ergebnis noch übernommen werden, obwohl die fachliche Berechtigung inzwischen entfallen ist. Bei einer gleichzeitigen Teamlöschung besteht zusätzlich das Risiko, dass `ensureTeamDir()` einen bereits entfernten Ordner wieder anlegt.

**Fix:** Im abschließenden Guard zusätzlich Existenz des Teams, Mitgliedschaft, Lead und aktuelle Delegation prüfen. Teamlöschung und Board-Schreibzugriffe koordinieren.

**Tests:** Mitglied entfernen, Lead wechseln und Team löschen, während der Board-Lesevorgang innerhalb der Sperre wartet.

---

## 🟠 W52 – Custom-Skill-IDs können durch erneute Normalisierung wieder kollidieren

**Dateien:** `src/index.ts:152–164, 211–215, 251–270, 387–390, 2464–2475`; `tests/server.test.ts:2669–2741`

Die neue Eindeutigkeitsprüfung funktioniert für die getesteten numerischen Suffixe und langen identischen Präfixe.

Es bleibt ein Randfall bei der Kürzung:

- `slugify()` entfernt zunächst abschließende Bindestriche.
- Danach kürzt die Funktion auf 40 Zeichen.
- Dadurch kann erneut ein Bindestrich am Ende entstehen.
- Die Erzeugung des Dateipfads und der globalen Skill-ID ruft `slugify()` erneut auf.

Ein synthetisches Paar:

```ts
const prefix = "a".repeat(39);

const first = `${prefix}-weiter`;
const second = prefix;
```

Die erste Normalisierung kann zwei verschiedene IDs erzeugen:

```text
39 × a + -
39 × a
```

Bei der späteren Normalisierung für Dateipfad und Registrierung fallen beide auf dieselbe ID zurück.

**Folge:** Zwei Skills können dieselbe Datei und dieselbe globale Skill-ID erhalten.

**Fix:** Die Normalisierung idempotent machen. Nach der Kürzung erneut abschließende Bindestriche entfernen und die Eindeutigkeit anhand des endgültigen Registrierungs- und Dateinamens prüfen.

**Test:** Das genannte Paar einschließlich Save, Dateien, Registrierung, Neustart und erneutem Save.

---

## 🟠 W53 – GUI verändert unbekannte Intervalle und verliert Zeitzonen beim Speichern

**Dateien:**

- `gui/init.ts:251–291, 421–434`
- `src/gui/helpers.ts:23–45`
- `src/index.ts:190–199, 1654–1659`

### Befund

Der Server akzeptiert Intervall-Trigger, die über die festen GUI-Vorlagen hinausgehen, sowie optionale Zeitzonen.

Bei einem bestehenden Intervall wie:

```ts
{ type: "every", every: "2 hours" }
```

liefert `triggerPresetId()` den Wert `custom-cron`.

`fillAgentEditors()` setzt für ein Intervall das Cron-Feld auf:

```text
0 9 * * *
```

`readAgentDraft()` erzeugt anschließend beim Speichern einen Cron-Trigger.

Damit kann eine reine Namens- oder Beschreibungsänderung aus einer zweistündlichen Routine eine tägliche Routine um 09:00 Uhr machen.

Zusätzlich erzeugt die GUI bei benutzerdefinierten Cron-Ausdrücken einen neuen Trigger ohne den vorhandenen `tz`-Wert.

Der Server erkennt die Abweichung als echte Routineänderung und kann die Automation entsprechend ersetzen.

Bei pausierten Routinen kann schon eine unverwandte Bearbeitung dadurch unerwartet blockiert werden.

**Fix:** Den originalen Trigger einschließlich Zeitzone unverändert beibehalten, bis der Nutzer den Zeitplan ausdrücklich bearbeitet. Unbekannte Intervalle als eigenen Editorzustand darstellen.

**Tests:** Bestehendes benutzerdefiniertes Intervall und Cron mit Zeitzone jeweils öffnen, ausschließlich den Namen ändern und den tatsächlichen Save-Payload prüfen.

---

## 🟠 W54 – Verspätete Board-Antworten können im Editor eines anderen Teams landen

**Dateien:** `gui/init.ts:322–333, 483–503, 621–639, 1798–1825`

`editTeam()` öffnet den Editor sofort und lädt Board und Nachrichten asynchron.

Nach der Antwort wird ohne Prüfung des aktuell bearbeiteten Teams geschrieben:

```ts
state.boardBase = board?.board ?? "";
state.boardMessages = board?.messages ?? "";
boardEd.SetText(state.boardBase);
```

### Fehlerablauf

1. Team A öffnen.
2. Board-Anfrage A wartet.
3. Zurück zur Liste wechseln.
4. Team B öffnen.
5. Board B wird geladen.
6. Die alte Antwort für Team A trifft ein.
7. Der Editor von Team B zeigt nun Inhalte von Team A.

Ebenso kann eine verzögerte Antwort bereits eingegebenen Text desselben Teams überschreiben.

Der serverseitige Konfliktschutz reduziert das Risiko beim Speichern, verhindert aber weder die falsche Anzeige noch jeden möglichen Überschreibungsfall.

**Fix:** Jede Editoröffnung mit einer eindeutigen Anfragegeneration versehen. Ergebnisse nur übernehmen, wenn Team-ID und Generation weiterhin passen. Den Board-Editor bis zur bestätigten Initialisierung sperren oder lokale Änderungen ausdrücklich berücksichtigen.

**Tests:** Vertauschte Antwortreihenfolge, Abbrechen während des Ladens, frühe Eingabe, fehlgeschlagene Board-Anfrage.

---

## 🟠 W55 – Skill-Dateifehler können nach bereits erfolgreicher Agentenpersistierung einen fehlgeschlagenen Save melden

**Dateien:** `src/index.ts:2367–2413, 1143–1151`

Der normale Save persistiert zunächst den Agenten und entfernt anschließend das Routine-Journal.

Erst danach folgen:

```ts
await fs.rm(skillTarget, { recursive: true, force: true });
for (const skill of record.customSkills) {
  await writeSkillFile(record.id, skill);
}
```

Scheitert eine dieser Operationen, erhält die GUI einen Save-Fehler, obwohl der Agentendatensatz und möglicherweise seine Automation bereits geändert wurden.

Bei einer Neuerstellung enthält der Editor weiterhin keine gespeicherte Agenten-ID. Ein erneuter Speicherversuch kann deshalb einen weiteren Agenten anlegen.

Während der Recovery werden Fehler beim Erstellen der Skill-Dateien eines neuen Agenten zusätzlich unterdrückt.

**Fix:** Skill-Dateien vor dem endgültigen Abschluss vorbereiten und kontrolliert austauschen. Bereits persistierte, aber unvollständige Änderungen als reparaturbedürftigen Zustand zurückmelden. Die Recovery muss notwendige Dateifehler sichtbar behandeln.

**Tests:** Fehler beim Entfernen des bisherigen Skill-Ordners und beim Schreiben der zweiten Skill-Datei, jeweils für neuen und bestehenden Agenten.

---

## 🟠 W56 – GUI-Benachrichtigungen verwenden teilweise die falsche Ereignis-ID und vermischen Serverkontexte

**Dateien:**

- `gui/init.ts:174–175, 218–224, 659–665, 923–1031`
- `src/gui/notifications.ts:12–20, 59–73`
- `tests/notifications.test.ts:36–108`
- `node_modules/@opencode/plugin/gui-experimental/opencode.d.ts:8216–8230, 8830–8833`
- `node_modules/@opencode/schema/dist/permission.js:25–30`

### Ereignis-ID

Der GUI-Vertrag definiert `ServerEvent` mit `type`, `data` und `serverId`. Bei `permission.asked` befindet sich die Request-ID im Payload, also unter `event.data.id`.

Der Benachrichtigungshelfer verwendet dagegen:

```ts
input.event?.id ?? sessionID
```

Die bestehenden Tests übergeben eine zusätzliche ID auf oberster Ebene.

Beim tatsächlichen Contract kann deshalb regelmäßig die Session-ID als Benachrichtigungsschlüssel verwendet werden. Der Host dokumentiert, dass identische Benachrichtigungs-IDs dedupliziert werden.

Mehrere unterschiedliche Freigabeanfragen derselben Session können dadurch zusammenfallen.

### Serverkontext

Die Agenten-RPCs verwenden ausdrücklich den lokalen Server. Die Event-Abonnements akzeptieren dagegen alle Server. Auch bei Session-Lookup und Tab-Öffnung existieren Rückfälle auf den jeweils aktiven Server.

Damit können gleichlautende Session-IDs in mehreren Serverkontexten zu falschen Zuordnungen führen.

**Fix:** Die Request-ID aus den tatsächlichen Eventdaten verwenden. Die lokale Agentenverwaltung durchgehend auf den lokalen Server beschränken oder den Server explizit als Bestandteil jeder Zuordnung speichern.

**Tests:** Zwei Freigabeanfragen derselben Session mit verschiedenen Payload-IDs und Ereignisse eines zweiten Servers mit identischer Session-ID.

---

# 6. Hinweise

## 🟡 H19 – PR-Template verlangt weiterhin das entfernte Electron-Bundle

**Datei:** `.github/PULL_REQUEST_TEMPLATE.md:16, 22`

Das Template verlangt weiterhin:

```text
npm run check lokal grün (Lint, Typecheck, Tests, Build)
```

sowie:

```text
GUI-Änderung: gui-experimental.cjs neu gebaut und eingecheckt
```

Das widerspricht `AGENTS.md:28`, der aktuellen Quality-Chain und der Zero-Build-Migration.

**Empfehlung:** Durch GUI-Contract-Typecheck, Manifestprüfung, Iconprüfung und dokumentierten Desktop-Smoke-Test ersetzen.

---

## 🟡 H20 – Dokumentation enthält noch einzelne überholte Aussagen

**Dateien:**

- `STATUS.md:50, 52, 75, 82`
- `PLAN.md:173–177`
- `README.md:133`
- `src/index.ts:345, 2488`

Unter anderem:

- `STATUS.md:50` beschreibt K12 weiterhin als abgeschlossen, während `PLAN.md:88` die ausstehende Bestätigung korrekt festhält.
- `STATUS.md:82` enthält noch den vorherigen Arbeitsauftrag für das Sechstreview.
- `README.md:133` enthält „OffenCode Desktop“.
- Die produktiven Memory-Anweisungen verwenden weiterhin `MEMORY.md` als Bezeichnung, obwohl die tatsächlichen Dateien unter `memory/<agent-id>.md` liegen.

**Empfehlung:** Nach diesem Review den Status konsolidieren und zwischen logischer Bezeichnung des Gedächtnisses und tatsächlichem Dateipfad eindeutig unterscheiden.

---

## 🟡 H21 – Harness kann nach dem Löschen einer Seed-Ressource deren ID erneut vergeben

**Datei:** `tests/harness.ts:130–145`

Die neuen ID-Generatoren überspringen alle aktuell vorhandenen IDs. Das ist eine klare Verbesserung.

Bei einer bereits gelöschten Seed-Ressource entfällt der Eintrag jedoch aus der Map. Falls der Zähler diese ID anschließend erstmals erreicht, kann dieselbe ID erneut vergeben werden.

Bei Recovery-Tests könnte dadurch eine neu erzeugte Ressource wie die vorherige aussehen.

**Empfehlung:** Bereits verwendete IDs in einem separaten Set dauerhaft für die Lebensdauer des Harness reservieren.

**Test:** Seed-Automation beziehungsweise Seed-Session löschen und anschließend eine neue Ressource erzeugen.

---

## 🟡 H22 – Testisolation ist verbessert, deckt frühe Harness-Fehler noch nicht vollständig ab

**Dateien:** `tests/harness.ts:43–80, 387–395`; `tests/isolation.test.ts:66–79`

Die Instanzbindung in `src/index.ts:373–387` und der globale temporäre Guard sind korrekt umgesetzt.

Der Cleanup-Block für fehlgeschlagenes Setup beginnt jedoch erst unmittelbar vor `plugin.setup()`.

Fehler beim Einrichten des temporären Arbeitsverzeichnisses oder Schreiben der Seed-Dateien liegen davor. Außerdem kontrolliert der Negativtest den Inhalt des synthetischen Ausgangsverzeichnisses, während das eigentliche Harness-Root separat unter dem System-Temp-Verzeichnis erzeugt wird.

**Empfehlung:** Den gesamten Aufbau ab erfolgreichem `mkdtemp()` in die Cleanup-Behandlung einbeziehen und den tatsächlich angelegten Harness-Pfad im Fehlerfall überprüfbar machen.

---

## 🟡 H23 – Der GUI-Smoke-Test deckt die wichtigsten schreibenden Benutzeraktionen noch nicht ab

**Dateien:** `tests/gui-plugin.test.ts:148–176, 231–281`; `tests/stubs/opencode-ui.ts:1–17`

Der Smoke-Test kontrolliert erfolgreich:

- Panelregistrierung;
- Command;
- Menü;
- Titlebar;
- Dialogregistrierung;
- Agentenliste;
- Teamliste;
- Vorlagenauswahl;
- Öffnen des Editors.

Der simulierte Host liefert für sämtliche Methoden außer `list` grundsätzlich ein erfolgreiches leeres Ergebnis.

Damit fehlen insbesondere automatisierte Prüfungen für:

- Agent speichern und bearbeiten;
- Zeitplan unverändert übernehmen;
- Chat öffnen;
- neuen Chat erzeugen;
- Skill-Dialog und Validierung;
- Team-Board laden und speichern;
- Import und Export;
- Bestätigungsdialoge;
- abgelehnte Capabilities;
- negative beziehungsweise verzögerte RPC-Antworten.

**Empfehlung:** Den vorhandenen Host-Mock um steuerbare Antworten, Payload-Protokolle, Editorzugriffe und verzögert auflösbare Promises erweitern. Ein zusätzlicher Build-Schritt ist hierfür nicht erforderlich.

---

# 7. Gesonderte Prüfung der OpenCode-2.6.7-Migration

## 7.1 Manifest und Package-Exports

**Ergebnis: ✅ Strukturell korrekt**

Geprüft:

- `plugin.toml:1–8`
- `package.json:6–18`
- `gui/tsconfig.json:1–3`
- installierte GUI-Contract-Dateien des SDK

Das Manifest enthält:

```toml
id = "agent-sidebar"
name = "OpenCode Bots"
version = "0.1.0"
contract = "1.23"
entry = "gui/init.ts"
capabilities = ["server-write", "workspace-write"]
```

Die Plugin-ID bleibt erhalten.

Die Package-Exports entsprechen dem aktuellen Aufbau:

```json
{
  ".": "./src/index.ts",
  "./rpc": "./src/rpc.ts",
  "./gui-experimental": "./plugin.toml"
}
```

Die installierte SDK-Version ist `2.6.7`.

Die mitgelieferte Manifest-Schemadatei bezeichnet Contract `1.23` und kennt beide angeforderten Capabilities.

## 7.2 Capabilities und Host-Schnittstellen

| Funktion | Bewertung |
|---|---|
| Server-RPC über `Server.RpcAsync` | ✅ Vertrag vorhanden |
| Pause/Fortsetzen über HTTP | ✅ Endpunkte vorhanden |
| `server-write` für Serveroperationen | ✅ nachvollziehbar |
| `workspace-write` für Dateiexport | ✅ nachvollziehbar |
| `Workspace.PickFileAsync` | ✅ Rückgabetyp berücksichtigt |
| `Workspace.PickDirectoryAsync` | ✅ Rückgabetyp berücksichtigt |
| `Workspace.SaveFileAsAsync` | ✅ Signatur berücksichtigt |
| Panel, Commands, Menü, Titlebar | ✅ registriert |
| Skill-Dialog | ✅ registriert |
| Event- und Notification-Zuordnung | 🟠 W56 |

Die Verwendung des RPC-Ergebnisses unter `json.output` passt zum installierten Protokoll in `node_modules/@opencode/protocol/dist/groups/rpc.js:6–15`.

Die HTTP-Endpunkte für Pause/Fortsetzen sind in `node_modules/@opencode/protocol/dist/groups/automation.js:47–56` vorhanden.

Zusätzliche Capabilities wie `process`, `terminal`, `secrets` oder `network` enthält das Manifest nicht.

## 7.3 Zero-Build und Entfernung der alten GUI

**Ergebnis: ✅**

- `gui/init.ts` ist gestagt.
- `gui-experimental.cjs` fehlt im Index und im geprüften Arbeitsbestand.
- Die früheren SolidJS-GUI-Komponenten sind im aktuellen Index nicht enthalten.
- `package.json` enthält keinen GUI-Build-Schritt.
- Die CI verlangt keinen Bundle-Abgleich mehr.
- `gui/tsconfig.json` erweitert die tatsächlich installierte GUI-Contract-Konfiguration.
- Der separate GUI-Typecheck ist erfolgreich.

Ein kleiner Rest der bisherigen Toolchain besteht in `tsconfig.json:10–12` mit `vite/client`. Der aktuelle Typecheck funktioniert. Der Bedarf dieser Typreferenz sollte bei Gelegenheit überprüft werden.

## 7.4 SVG-Avatare

**Ergebnis: ✅ Statische Prüfung erfolgreich**

- 18 gestagte SVG-Dateien.
- Zuordnung über den vorhandenen Avatar-Katalog.
- `viewBox` und `animateTransform` werden durch die Tests geprüft.
- Keine Treffer bei der zusätzlichen Suche nach Scripts, Event-Attributen, externen Referenzen, `DOCTYPE` oder `foreignObject`.
- Verwendung eigener Icons in `gui/init.ts:1094, 1214–1228`.

Der installierte Contract beschreibt eigene SVG-Icons mit optionalen SMIL-Animationen und die Behandlung reduzierter Bewegung.

Das tatsächliche Rendering aller 18 Motive unter verschiedenen Desktop-Themes und reduzierter Bewegung bleibt Bestandteil der manuellen Desktop-Prüfung.

## 7.5 CI

**Datei:** `.github/workflows/ci.yml:14–51`

Positiv bestätigt:

- Jobname `quality`.
- Node.js 22.
- `npm ci`.
- Lint.
- Typecheck einschließlich GUI.
- Vitest.
- Production-Dependency-Audit.
- Vollständige Git-Historie für den Secret-Scan.
- Festgelegte Gitleaks-Version und SHA-256-Prüfung des Downloads.
- Keine überholten GUI-Bundle-Schritte.

Die statische CI-Konfiguration ist mit der Migration vereinbar. Der tatsächliche Lauf auf GitHub bleibt offen.

## 7.6 Datenpfade und Hindsight

Die bestehenden zentralen Identifikatoren und Datenpfade sind weiterhin vorhanden:

- `agent-sidebar`;
- `bot-*`;
- `as-*`;
- `agents.json`;
- `teams.json`;
- `memory/<agent-id>.md`;
- `skills/<agent-id>/`;
- `teams/<team-id>/`.

Im produktiven `src`-Code habe ich keine zusätzliche Hindsight-Bridge, eigene Retain-Implementierung oder neue Hindsight-Tag-Verwaltung gefunden.

Die ausstehende Migration des bisherigen Routine-Einzeljournals ist unter W48 erfasst.

---

# 8. Testbestand und Regressionstests

## 8.1 Entwicklung über die Reviews

| Review | Tests |
|---|---:|
| Erstreview | 22 |
| Zweitreview | 42 |
| Drittreview | 51 |
| Viertreview | 61 |
| Fünftreview | 84 |
| **Sechstreview** | **110** |

Gegenüber dem Fünftreview sind 26 zusätzliche erfolgreiche Tests vorhanden.

Die Anzahl der Server-Tests ist von 54 auf 72 gestiegen.

## 8.2 Nachweis der neuen Regressionstestbereiche

| Bereich | Testdatei und Zeilen | Bewertung |
|---|---|---|
| K13 – Adaptermethoden | `tests/server.test.ts:395–399` | ✅ |
| K13 – Pausenschutz | `tests/server.test.ts:364–458` | ✅ |
| K14 – Neuer Agent, fehlende `agents.json` | `tests/server.test.ts:1832–1961` | ✅ |
| K15 – Session, Historie, erneuter Save, Neustart | `tests/server.test.ts:1963–2043` | ✅ |
| K16 – Secret-Pfade und Glob-Ablehnung | `tests/permissions.test.ts:295–352` | 🟠 |
| W41 – Alt-Routine nach Persistenzfehler | `tests/server.test.ts:2045–2124` | ✅ Standardfall |
| W42 – Memory-Rollback | `tests/server.test.ts:2142–2247` | 🟠 |
| W43 – Abbruch innerhalb der Board-Sperre | `tests/server.test.ts:2249–2409` | ✅ |
| W44 – Team-Preflight und Rollback | `tests/server.test.ts:2411–2505` | ✅ |
| W45 – Bereinigung und Wiederholung | `tests/server.test.ts:2507–2636` | 🟠 |
| W46 – Gelöschte IDs | `tests/server.test.ts:2639–2668` | ✅ |
| W47 – Skill-Kollisionen | `tests/server.test.ts:2669–2741` | 🟠 |
| H16 – Isolation | `tests/isolation.test.ts:7–80` | ✅ |
| H17 – Seed-IDs und Protokolle | `tests/server.test.ts:2125–2138` | ✅ Standardfall |
| H18 – Team-Lead-Wortlaut | `tests/templates.test.ts:30–36` | ✅ |
| Manifest und Icons | `tests/gui-plugin.test.ts:25–51` | ✅ |
| Psychoscript-Smoke-Test | `tests/gui-plugin.test.ts:231–281` | 🟠 |

Die bisherige funktionale Testabdeckung ist im aktuellen Bestand erkennbar. Die Anpassungen an den echten Server-Adapter und die Entfernung des alten Bundles sind sachlich begründet.

Die verbleibenden Testlücken betreffen überwiegend Kombinationen mehrerer Fehler sowie asynchrone GUI-Zustandswechsel.

---

# 9. Dokumentationsprüfung

## `AGENTS.md`

Die Regeln zur GUI-Migration, Quality-Chain, Bootstrap-Ausnahme und unabhängigen Review-Pflicht entsprechen dem aktuellen Vorgehen.

## `PLAN.md`

Die Verwendung von `[~]` für die noch nachzuprüfenden Findings ist angemessen.

Insbesondere sollten K12, K14–K16, W41, W42, W45 und W47 anhand dieses Reviews weiterhin offen beziehungsweise in Bearbeitung bleiben.

## `STATUS.md`

Die Angaben zu 110 Tests, SDK-Version, GUI-Contract, 18 Icons und Testisolation stimmen mit dem geprüften Stand überein.

Die noch bestehenden Risiken aus diesem Review sollten ergänzt werden.

## `README.md`

Positiv:

- SDK-Grenzen für pausierte Routinen dokumentiert.
- Tatsächlicher Memory-Pfad dokumentiert.
- Journalverzeichnis dargestellt.
- Unterschied zwischen Plugin-Daten und extern verwalteten OpenCode-Sessions erklärt.
- Testisolation beschrieben.
- Neue Quality-Chain beschrieben.
- Zero-Build-Migration beschrieben.

Überarbeitet werden sollten insbesondere die Aussagen zur vollständigen Wiederherstellung, zum Secret-Schutz und zur Zuverlässigkeit der Löschbereinigung.

## `docs/DEPLOYMENT.md`

Die neue GUI-Struktur und die geänderten Qualitätsprüfungen sind berücksichtigt.

Das PR-Template muss gemäß H19 nachgezogen werden.

---

# 10. Vollständige Checkliste aus dem Fünftreview

| Voraussetzung | Ergebnis |
|---|---|
| K13 – Server-Adapter und Mock stimmen überein | ✅ |
| K14 – Kein offener Reparaturfall kann verloren gehen | ❌ |
| K15 – Automation und Session sind gemeinsam konsistent | ❌ |
| K16 – Secret-Dateidefinitionen sind konsistent | ❌ |
| W41 – Bestehende Routine bleibt kontrollierbar | 🟠 |
| W42 – Kein unbeabsichtigter Memory-Rest | 🟠 |
| W43 – Abbruch während Board-Übernahme abgesichert | ✅ Ursprünglicher Fall |
| W44 – Pfadfehler verändern keine bestehende Team-Session | ✅ |
| W45 – Bereinigungsfehler zuverlässig behandelt | ❌ |
| W46 – Veraltete Bearbeitungen erzeugen keine neuen Datensätze | ✅ |
| W47 – Custom-Skill-IDs bleiben eindeutig | 🟠 |
| H16–H18 geprüft und umgesetzt | ✅ Mit ergänzenden Hinweisen |
| Bestehende Tests vollständig erhalten | 🟠 Inhaltlich nachvollzogen, historischer Blobvergleich gesperrt |
| Neue Regressionstests | ✅ Vorhanden, zusätzliche Fälle erforderlich |
| `npm run check` erfolgreich | ✅ |
| GUI-Bundle-Abgleich | ✅ Durch Zero-Build- und Contract-Prüfung ersetzt |
| `git diff --staged --check` erfolgreich | ✅ |
| Lokaler Gitleaks-Scan erfolgreich | Laut Auftraggeber ✅ |
| `PLAN.md`, `STATUS.md`, `README.md` aktualisiert | ✅ Mit verbleibenden Abweichungen |
| Unabhängiges Review des vollständig gestagten Stands | ✅ |

---

# 11. Voraussetzungen für das Siebtreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K17:** Mehrdeutige Automationszuordnungen verhindern und Recovery selbst wiederholbar machen.
- [ ] **K18:** Tatsächliche Zielsession jeder wiederhergestellten Automation dauerhaft übernehmen.
- [ ] **K19:** Delegationsberechtigungen auch bei fehlgeschlagener Session-Bereinigung zuverlässig entziehen.
- [ ] **K20:** Bestehende Memory-, Board- und Routinedaten bei partiellen Löschfehlern schützen.
- [ ] **K21:** Secret-Dateiregeln und Git-Auswahlgrenzen konsistent absichern und dokumentieren.

## Priorität 2 – Wichtige funktionale Korrekturen

- [ ] W48 – Legacy-Journal erkennen und migrieren.
- [ ] W49 – Offene Journale bei allen relevanten Session-Änderungen beachten.
- [ ] W50 – Memory-Rollback mit konkurrierenden Appends und Ersetzungen absichern.
- [ ] W51 – Teamzugehörigkeit beim tatsächlichen Board-Schreibvorgang erneut prüfen.
- [ ] W52 – Idempotente Skill-ID-Normalisierung.
- [ ] W53 – Bestehende Intervalle und Zeitzonen im GUI-Editor erhalten.
- [ ] W54 – Verspätete Board-Antworten zuverlässig verwerfen.
- [ ] W55 – Skill-Dateifehler und bereits persistierte Saves konsistent behandeln.
- [ ] W56 – Benachrichtigungs-IDs und Serverkontexte an den Contract anpassen.

## Priorität 3 – Qualität und Dokumentation

- [ ] H19–H23 berücksichtigen.
- [ ] Bestehende 110 Tests erhalten.
- [ ] Regressionstests für die beschriebenen zusätzlichen Fehlerpfade.
- [ ] GUI-Tests für erfolgreiche und fehlgeschlagene Save-, Chat- und Board-Aktionen.
- [ ] Manueller Desktop-Test für Editor, Chat, Team-Board, Routine und Dateioperationen.
- [ ] `npm run check` erneut erfolgreich.
- [ ] `git diff --staged --check` erneut erfolgreich.
- [ ] Lokale Gitleaks-Prüfung durch den zuständigen Hauptagenten.
- [ ] Dokumentation und Review-Status aktualisieren.
- [ ] Erneutes unabhängiges Review des vollständigen gestagten Stands.

---

# 12. Gesamturteil

## 🔴 Keine Freigabe für den Bootstrap-Commit

Die technische Migration auf OpenCode 2.6.7 und die Psychoscript-GUI kann grundsätzlich beibehalten werden. Die Rückkehr zum früheren Electron-Bundle ist nicht erforderlich.

Die lokale Quality-Chain ist vollständig grün. Die zusätzlichen Regressionstests bestätigen zahlreiche Verbesserungen gegenüber dem Fünftreview.

Für die Freigabe sind jedoch weiterhin entscheidend:

1. **Keine unkontrollierten oder doppelten Automationen nach einem Fehler oder Neustart.**
2. **Konsistente Zuordnung von Agent, Session und Routine.**
3. **Zuverlässiger Entzug temporärer Teamrechte.**
4. **Schutz bestehender Nutzerdaten bei teilweise fehlgeschlagenen Löschungen.**
5. **Nachvollziehbar konsistente Berechtigungsgrenzen.**

Diese Anforderungen sind im geprüften Stand noch nicht vollständig erfüllt.

**Endergebnis: 5 kritische Findings (K17–K21), 9 Warnungen (W48–W56) und 5 Hinweise (H19–H23). Siebtreview erforderlich.**

Ich habe keine Dateien manuell verändert, keinen Commit erstellt und keinen Push durchgeführt.
