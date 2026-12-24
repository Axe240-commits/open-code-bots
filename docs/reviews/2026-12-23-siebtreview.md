# Siebtreview – OpenCode Bots

**Datum:** 23.12.2026
**Repository:** `~/Projekte/open-code-bots`
**Branch:** `main` – noch kein Commit
**Reviewer:** Repo-Reviewer, `openai/gpt-6.3-astra`
**Referenz:** `docs/reviews/2026-12-23-sechstreview.md`

## 1. Gesamturteil

# 🔴 Nachreview erforderlich – keine Bootstrap-Freigabe

Der gestagte Stand enthält erhebliche Verbesserungen. Insbesondere der Entzug der Delegationsrechte, die Skill-ID-Normalisierung, die Sperre offener Routine-Journale sowie mehrere GUI-Korrekturen sind nachvollziehbar umgesetzt.

Die automatisierte Quality-Chain ist vollständig grün. Dennoch bestehen konkrete Fehlerpfade, die zu dauerhaftem Datenverlust, inkonsistenten Automationen oder unzureichend eingeschränkten Leserechten führen können.

| Kategorie | Ergebnis |
|---|---:|
| Kritische Findings | **6 – K22 bis K27** |
| Warnungen | **9 – W57 bis W65** |
| Hinweise | **5 – H24 bis H28** |
| Automatisierte Tests | ✅ 142/142 |
| Testdateien | ✅ 10/10 |
| Lint | ✅ |
| TypeScript einschließlich GUI | ✅ |
| Whitespace-Prüfung | ✅ Mit dokumentierter Einschränkung |
| Gitleaks | ✅ Laut Auftraggeber |
| Manueller Desktop-Klicktest | ⏳ Ausstehend |
| Bootstrap-Commit | ❌ Keine Freigabe |

Die wichtigsten verbleibenden Probleme betreffen die Wiederherstellung unterbrochener Löschungen und die Kombination aus Session-Reparatur, Automationswiederherstellung und erneutem Persistenzfehler.

---

# 2. Geprüfter Stand und unabhängige Verifikation

## 2.1 Git-Arbeitsstand

Unabhängig geprüft:

- `git status --short --branch`
- `git diff --stat`
- `git diff --staged --stat`
- `git diff --staged --raw --abbrev=12`
- `git log -5 --oneline`

Ergebnis:

```text
## No commits yet on main

67 files changed, 25569 insertions(+)
```

Alle 67 Dateien sind gestagt. Der Arbeitsbaum enthält keine erkennbaren zusätzlichen ungestagten oder unversionierten Änderungen.

Die fehlende Commit-Historie entspricht der dokumentierten Bootstrap-Situation.

### Maßgebliche geprüfte Git-Blobs

| Datei | Blob-ID, gekürzt |
|---|---|
| `src/index.ts` | `ac2442ecd066` |
| `src/permissions.ts` | `d33fa993e284` |
| `src/shell-policy.ts` | `2ab37a082734` |
| `src/types.ts` | `11dd6bc42dc0` |
| `src/rpc.ts` | `2da793a7b380` |
| `gui/init.ts` | `c0b317b0ad75` |
| `src/gui/notifications.ts` | `cb9d6bc77c1f` |
| `plugin.toml` | `035a0d3c1f82` |
| `tests/review7.test.ts` | `102ff1b062e3` |
| `tests/server.test.ts` | `c7502a9cf7c1` |
| `tests/permissions.test.ts` | `90cec064b8d8` |
| `tests/gui-plugin.test.ts` | `7acf2cf6d8ab` |
| `tests/harness.ts` | `e42c8ac151f7` |
| `tests/isolation.test.ts` | `63930287226e` |
| `tests/notifications.test.ts` | `dd20ca22bb67` |
| `package.json` | `6f03fcbd19a0` |
| `package-lock.json` | `d43cb0ecf812` |
| `AGENTS.md` | `2dee29f6c6b7` |
| `PLAN.md` | `2fa139c10771` |
| `STATUS.md` | `215f8894a5ec` |
| `README.md` | `89c0a00bd877` |
| `docs/reviews/2026-12-23-sechstreview.md` | `163fc1cb840b` |

Damit lässt sich der geprüfte Stand trotz fehlender Commit-ID eindeutig auf die wesentlichen Implementierungs- und Testdateien beziehen.

## 2.2 Quality-Chain

Unabhängig ausgeführt:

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

 Test Files  10 passed (10)
      Tests  142 passed (142)
   Duration  1.92s
```

**Die gemeldeten 142 erfolgreichen Tests sind unabhängig bestätigt.**

Auch der Psychoscript-GUI-Typecheck ist erfolgreich.

## 2.3 Whitespace-Prüfung

Der zunächst angeforderte allgemeine Befehl

```bash
git diff --staged --check
```

wurde durch das aktive Review-Preset abgewiesen.

Die erneute Prüfung mit einzeln angegebenen Dateipfaden war erfolgreich:

```text
Exit-Code 0, keine Ausgabe
```

Hierbei waren 66 der 67 gestagten Dateien explizit enthalten. Der endungslose Hook `scripts/githooks/pre-commit` wurde separat vollständig gelesen und auf nachgestellte Leerzeichen, problematische Einrückungen und Konfliktmarkierungen geprüft. Keine Treffer.

Damit habe ich keine Whitespace-Probleme gefunden. Der uneingeschränkte Gesamtbefehl konnte durch den Reviewer selbst weiterhin nicht ausgeführt werden. Siehe H28.

## 2.4 Weitere Prüfgrenzen

- Gitleaks wurde entsprechend dem ausdrücklichen Auftrag nicht selbst ausgeführt.
- Die erfolgreichen lokalen Verzeichnis- und Index-Scans sind Angaben des Auftraggebers.
- Die angegebene externe Gitleaks-Rohausgabe war wegen der Verzeichnisberechtigungen nicht lesbar.
- Der Dependency-Audit wurde nicht unabhängig wiederholt.
- Die interaktive Desktop-App wurde von mir nicht bedient.
- Der vollständige manuelle Desktop-Klicktest ist weiterhin offen.
- Ein lückenloser historischer Assertion-für-Assertion-Vergleich aller früheren Testdateien war mit den erlaubten Git-Zugriffen nicht möglich.
- Die nachfolgend beschriebenen zusätzlichen Fehlerkombinationen wurden durch Code- und Kontrollflussprüfung identifiziert. Ich habe dafür keine neuen Testdateien angelegt.
- Es wurden keine Dateien bearbeitet, kein Commit erstellt und kein Push durchgeführt.

---

# 3. Nachprüfung der Findings aus dem Sechstreview

Grundlage: `docs/reviews/2026-12-23-sechstreview.md:1172–1205`.

## 3.1 Kritische Findings K17–K21

| ID | Gegenstand | Bewertung |
|---|---|---|
| K17 | Eindeutige Automationszuordnung und wiederholbare Recovery | 🟠 Teilweise behoben |
| K18 | Tatsächliche Zielsession wiederhergestellter Routinen | 🟠 Teilweise behoben |
| K19 | Rechteentzug nach fehlgeschlagener Delegationsbereinigung | ✅ Ursprünglicher Berechtigungsfehler behoben |
| K20 | Wiederherstellbare Löschungen ohne Datenverlust | 🔴 Weiterhin offen |
| K21 | Einheitlicher Secret-Schutz und sichere Git-Auswahl | 🔴 Weiterhin offen |

### K17 – Wesentliche Fortschritte

Geprüft:

- `src/index.ts:697–711`
- `src/index.ts:1353–1555`
- `src/index.ts:1786–1834`
- `tests/review7.test.ts:115–303`

Positiv:

- Journalversion 3 enthält `recoveredOldAutomationId`.
- Mehrere vollständig passende Kandidaten führen zu einem offenen Reparaturfall.
- Zielsession, Action-Typ, Prompt, Name und Trigger werden verglichen.
- Die Wiederherstellung erkennt eine bereits journalisierte Alt-Automation.
- Der Neustarttest kontrolliert mehrere aufeinanderfolgende Plugin-Starts.

Die noch bestehenden Defizite betreffen insbesondere die dauerhaft gespeicherte Ersatzsession und die vollständige Trigger-Gleichheit. Siehe K25 und K26.

### K18 – Reguläre Kompensation bestätigt

Geprüft:

- `src/index.ts:2377–2394`
- `src/index.ts:2726–2746`
- `src/index.ts:2847–2872`
- `src/index.ts:3987–4000`
- `tests/review7.test.ts:305–359`

`recreateOldRoutineAutomation()` liefert jetzt die tatsächliche Session-Zuordnung zusammen mit der Automations-ID zurück.

Der neue Test kontrolliert erfolgreich:

- archivierte ursprüngliche Session;
- neue Session-ID;
- tatsächliches Automationsziel;
- `ensureSession`;
- erneutes Speichern;
- anschließenden Neustart.

Der kombinierte Fehlerfall während der Start-Recovery bleibt offen.

### K19 – Ursprünglicher Berechtigungsfehler behoben

Geprüft:

- `src/index.ts:460–482`
- `src/index.ts:2089–2110`
- `src/index.ts:3247–3265`
- `tests/review7.test.ts:361–439`

Der entscheidende Rechteentzug erfolgt jetzt vor der potenziell fehlschlagenden Session-Löschung:

```ts
sessionTeams.delete(entry.sessionID);
```

Die Tests erzwingen zwei aufeinanderfolgende Löschfehler und kontrollieren anschließend die Ablehnung von Board- und Nachrichtenwerkzeugen.

Auch die Wiederholung über `stopTeam` und die erneute Bereinigung beim Plugin-Start sind im Standardfall abgedeckt.

**K19 hinsichtlich der fortbestehenden Werkzeugberechtigung kann geschlossen werden.** Für die technische Nachbereinigung bestehen zusätzliche Findings K24 und W59.

### K20 – Reguläre Fehlerpfade verbessert

Geprüft:

- `src/index.ts:494–591`
- `src/index.ts:3507–3813`
- `src/index.ts:4448–4520`
- `tests/review7.test.ts:441–585`

Positiv bestätigt:

- Memory wird vor den destruktiven Schritten gelesen.
- Lokale Dateien werden in einen Zwischenbereich verschoben.
- Bei den getesteten Session- und Persistenzfehlern werden Dateien zurückgeholt.
- Team-Anweisungen und Lead-Übergaben werden im getesteten Fehlerfall zurückgesetzt.
- Eine zuvor aktive Routine wird nach dem getesteten Persistenzfehler neu angelegt.

Die tatsächliche Löschtransaktion ist noch nicht absturzfest. Außerdem bleiben irreversible externe Schritte unvollständig erfasst. Siehe K22–K24.

### K21 – Verbesserte Auswahlregeln bestätigt

Geprüft:

- `src/permissions.ts:69–154`
- `src/shell-policy.ts:341–610`
- `src/index.ts:3465–3481`
- `tests/permissions.test.ts:321–412`
- `tests/review7.test.ts:1032–1059`

Die zuvor beanstandeten gewöhnlichen Fälle werden jetzt deutlich besser behandelt:

- geschützte Verzeichnisse;
- `.env.example` in `secrets/`;
- allgemeine Diffs;
- gewöhnliche Verzeichnisauswahlen;
- Globs;
- allgemeine `git show`- und Patch-Ausgaben;
- beide restriktiven Presets einschließlich des Shell-Hooks.

Die Auswahlregeln erlauben weiterhin bestimmte allgemeine Inhaltsausgaben. Die tatsächliche Host-Semantik der direkten Leserechte ist ebenfalls nicht ausreichend belegt. Siehe K27 und W60.

---

## 3.2 Warnungen W48–W56

| ID | Gegenstand | Ergebnis |
|---|---|---|
| W48 | Legacy-Journal migrieren | 🟠 Migration vorhanden, alte Automations-ID geht teilweise verloren |
| W49 | Offene Journale bei Session-Änderungen | ✅ Ursprüngliche RPC-Lücke geschlossen |
| W50 | Memory-Rollback bei konkurrierenden Änderungen | 🟠 Interne Operationen verbessert, fremde Änderungen gefährdet |
| W51 | Teamzugehörigkeit beim Board-Schreiben | 🟠 Delegation verbessert, weitere Schreibpfade offen |
| W52 | Idempotente Skill-ID-Normalisierung | ✅ Bestätigt |
| W53 | Intervalle und Zeitzonen im GUI-Editor | ✅ Bestätigt |
| W54 | Verspätete Board-Antworten | ✅ Ladeantworten abgesichert |
| W55 | Skill-Dateifehler und Save-Konsistenz | 🟠 Standardfehler behoben, kombinierte Fehler offen |
| W56 | Benachrichtigungs-ID und Serverkontext | ✅ Bestätigt |

### W49 – Bestätigt

`assertNoOpenJournal()` schützt jetzt zusätzlich:

- `ensureSession` – `src/index.ts:3857`
- `run` – `src/index.ts:4159`

Die bisherigen Prüfungen für Save, Remove und `newChat` bleiben vorhanden.

`repairTxId` wird über die Agentenliste transportiert und in `gui/init.ts:1316` dargestellt.

Der Regressionstest `tests/review7.test.ts:656–695` bestätigt die Blockierung beider RPC-Methoden.

### W52 – Bestätigt

`src/index.ts:166, 254–275` entfernt abschließende Bindestriche auch nach dem Kürzen und berücksichtigt den Platzbedarf numerischer Suffixe.

`tests/review7.test.ts:894–943` kontrolliert die kritischen langen gemeinsamen Präfixe einschließlich Dateien, Neustart und erneutem Speichern.

### W53 – Bestätigt

`gui/init.ts:269–299, 454–473` erhält unbekannte Intervalle und vorhandene Zeitzonen.

Der GUI-Test `tests/gui-plugin.test.ts:611–661` kontrolliert sowohl ein benutzerdefiniertes Intervall mit Zeitzone als auch einen Cron-Zeitplan mit UTC.

### W54 – Bestätigt für Board-Ladeantworten

`gui/init.ts:343–361, 525–554` führt eine Generationsnummer für Board-Anfragen und prüft zusätzlich Team-ID und Editoransicht.

Der Test `tests/gui-plugin.test.ts:563–609` liefert die Antworten bewusst in umgekehrter Reihenfolge. Die verspätete Antwort von Team A überschreibt das Board von Team B nicht.

Für Speichervorgänge und Fehlerantworten bestehen weitere Risiken, siehe W64 und W65.

### W56 – Bestätigt

Geprüft:

- `src/gui/notifications.ts:27–79`
- `gui/init.ts:179, 224, 715, 828, 970–1078`
- `tests/notifications.test.ts:108–126`
- `tests/gui-plugin.test.ts:663–696`

Die Freigabeanfrage verwendet `event.data.id`. Zwei Anfragen derselben Session erzeugen unterschiedliche Benachrichtigungsschlüssel.

Die geprüften GUI-Aufrufe und Ereignisabonnements sind an den lokalen Server gebunden.

---

## 3.3 Hinweise H19–H23

| ID | Gegenstand | Ergebnis |
|---|---|---|
| H19 | Veraltetes PR-Template | ✅ Behoben |
| H20 | Dokumentation und Memory-Bezeichnung | ✅ Ursprüngliche Stellen korrigiert |
| H21 | Reservierung gelöschter Seed-IDs | ✅ Innerhalb einer Harness-Instanz behoben |
| H22 | Frühe Setup-Fehler im Harness | ✅ Angeforderte Fehlerpfade abgedeckt |
| H23 | GUI-Aktionstests | 🟠 Deutlich erweitert, noch unvollständig |

Die PR-Checkliste verweist jetzt korrekt auf Psychoscript, Manifest, GUI-Typecheck, Icons und Desktop-Smoke-Test (`.github/PULL_REQUEST_TEMPLATE.md:22`).

Die produktiven Memory-Anweisungen verwenden `memory/<agent-id>.md` (`src/index.ts:348, 3129`).

Die Harness-Reservierung und die frühen Setup-Fehler sind durch `tests/review7.test.ts:1008–1030` sowie `tests/isolation.test.ts:80–112` abgesichert.

---

# 4. Kritische Findings

## 🔴 K22 – Die Löschwiederherstellung kann die einzige verbliebene Sicherung dauerhaft entfernen

**Dateien:**

- `src/index.ts:494–591`
- `src/index.ts:3055–3067`
- `src/index.ts:3640–3659`
- `src/index.ts:4470–4477`

### Befund A: Absturz zwischen Verschieben und Journalisierung

Die Reihenfolge in `stageDeletionPath()` lautet:

```ts
await fs.rename(sourceAbs, targetAbs);
```

Anschließend:

```ts
intent.moved.push({ from: relative, to: relative });
await writeDeletionIntent(intent);
```

Damit entsteht folgender Fehlerfall:

1. Das Löschjournal wurde mit einer leeren `moved`-Liste geschrieben.
2. Die bestehende Memory-Datei wird erfolgreich in den Zwischenbereich verschoben.
3. Der Prozess endet vor dem aktualisierten Journaleintrag.
4. Beim Neustart kennt das Journal die verschobene Datei nicht.
5. Die Wiederherstellung verarbeitet keine entsprechende Datei.
6. `clearDeletionIntent()` entfernt den gesamten Zwischenbereich rekursiv.

Die einzige verbliebene Kopie des Memorys geht verloren.

Dasselbe gilt für Skill-Verzeichnisse und Teamordner.

### Befund B: Fehlgeschlagene Wiederherstellung löscht trotzdem die Sicherung

`restoreStagedDeletion()` sammelt Fehler in `notes`.

Am Ende erfolgt jedoch unabhängig vom Erfolg:

```ts
intent.moved = [];
return notes;
```

Die Start-Recovery ignoriert das Ergebnis:

```ts
await restoreStagedDeletion(intent);
await clearDeletionIntent(intent);
```

Ein vorübergehender Fehler beim Zurückverschieben reicht damit aus, um die Sicherung anschließend zu entfernen.

### Befund C: Vorhandene Zieldatei gilt ungeprüft als erfolgreiche Wiederherstellung

In `src/index.ts:542` steht:

```ts
if (sourceExists) continue;
```

Eine zwischenzeitlich neu angelegte Datei oder ein neu angelegtes Teamverzeichnis wird damit als ausreichend betrachtet.

Der vorhandene Originalinhalt im Zwischenbereich wird anschließend entfernt. Bei einem Teamordner kann bereits ein neu erzeugtes leeres Verzeichnis dazu führen, dass das ursprüngliche Board und sämtliche Nachrichten verloren gehen.

### Befund D: Fehlender Transaktionsabschluss

Das Löschjournal kennt lediglich `moved`, jedoch keinen dauerhaft festgehaltenen Abschlusszustand.

Ein Absturz nach erfolgreichem Schreiben von `agents.json` beziehungsweise `teams.json`, aber vor dem Entfernen des Journals, löst beim nächsten Start ebenfalls die Wiederherstellung aus.

Damit können bereits erfolgreich gelöschte Dateien wieder erscheinen.

### Zusätzliches Sicherheitsproblem

`restoreStagedDeletion()` prüft die realen Quell- und Zielpfade vor `mkdir()` und `rename()` nicht erneut auf Symlinks. `clearDeletionIntent()` unterdrückt eine fehlgeschlagene Symlink-Prüfung und setzt die Löschoperation fort.

Das widerspricht der übrigen Pfadabsicherung des Plugins.

### Fix

- Geplante Verschiebungen vor dem tatsächlichen Verschieben dauerhaft erfassen.
- Eindeutige Transaktionsphasen für Vorbereitung, Verschiebung, bestätigte Persistierung und Wiederherstellung verwenden.
- Bei der Recovery den tatsächlichen Bestand von Quelle und Sicherung auswerten.
- Nur erfolgreich wiederhergestellte Einträge aus dem Journal entfernen.
- Bei Konflikten oder Fehlern Sicherung und Journal erhalten und einen sichtbaren Reparaturfall erzeugen.
- Alle verwalteten Pfade erneut auf Symlinks prüfen.
- Fehlerhafte Journale und unerwartete Pfade kontrolliert blockieren.
- Den Sicherungsordner erst nach eindeutig bestätigtem Abschluss entfernen.

### Erforderliche Regressionstests

- Neustart unmittelbar nach dem Verschieben jeder einzelnen Datei.
- Neustart vor dem aktualisierten Journaleintrag.
- Fehlgeschlagener Restore beim ersten und erfolgreichen Restore beim zweiten Neustart.
- Zwischenzeitlich neu angelegte Quelldatei.
- Zwischenzeitlich neu angelegtes Teamverzeichnis.
- Absturz nach erfolgreicher Datensatzpersistierung.
- Ungültige Journale und Symlinks im Wiederherstellungspfad.

**Bewertung:** Bootstrap-Blocker wegen möglichem unwiederbringlichem Verlust bestehender Nutzerdaten.

---

## 🔴 K23 – Fehlgeschlagene Löschungen verlieren bestehende Chats und können pausierte Routinen aktivieren

**Dateien:**

- `src/index.ts:413–420`
- `src/index.ts:3601–3635`
- `src/index.ts:3663–3684`
- `src/index.ts:3741–3808`
- `src/index.ts:4483–4515`
- `tests/review7.test.ts:470–560`

### Befund A: Bereits entfernte Sessions werden nicht festgehalten

Bei einer Agentenlöschung werden die aktuelle Session und sämtliche früheren Sessions nacheinander entfernt.

Schlägt eine spätere Entfernung fehl, bleiben die zuvor erfolgreich entfernten Chats gelöscht.

Der Agentendatensatz wird anschließend weiterhin geführt. Seine Session-IDs können auf bereits unwiderruflich entfernte Chats verweisen.

Dasselbe Problem besteht bei einer Teamlöschung:

1. Team-Chat erfolgreich entfernt.
2. `persistTeams()` schlägt fehl.
3. Die vorherige Teamliste wird wieder eingesetzt.
4. Board und Nachrichten werden zurückgeholt.
5. Der ursprüngliche Team-Chat fehlt weiterhin.

Das aktuelle `DeletionIntent` enthält keine Informationen über bereits abgeschlossene externe Session-Löschungen.

### Befund B: Externe Änderungen beginnen vor der Löschjournalisierung

Die Übergabe bestehender Team-Chats erfolgt ab `src/index.ts:3601`.

Das Löschjournal wird erst ab Zeile 3629 geschrieben.

Ein Absturz dazwischen kann eine extern bereits geänderte Lead-Zuordnung ohne entsprechenden Reparatureintrag hinterlassen.

### Befund C: Pausierte Routine kann nach fehlgeschlagener Löschung aktiv werden

Die Agentenlöschung prüft vor `deleteAutomation()` den tatsächlichen Pausenzustand nicht.

Bei einem anschließenden Persistenzfehler wird die Routine über `recreateOldRoutineAutomation()` neu angelegt.

Der Server-Adapter unterstützt weiterhin ausschließlich `create`, `list` und `delete`. Eine zuvor pausierte Automation kann daher über diesen Pfad als aktive Automation zurückkehren.

Der Schutz aus K13 greift bei Save und `newChat`, jedoch nicht in diesem Löschpfad.

### Befund D: Wiederholter Persistenzfehler verliert die neue Automationszuordnung

Nach erfolgreicher Wiederherstellung steht in `src/index.ts:3782`:

```ts
await persist().catch(() => undefined);
```

Scheitert auch dieser Schreibversuch, kann die neue Automation aktiv bleiben, während `agents.json` weiterhin die inzwischen gelöschte alte ID enthält.

Das Löschjournal wird bei erfolgreicher lokaler Dateiwiederherstellung anschließend dennoch entfernt. Es enthält keine dauerhaft gespeicherte Ersatz-Automations-ID.

### Testlücke

Der Test `tests/review7.test.ts:512–560` simuliert beim Neustart lediglich die zuvor gelesenen JSON-Dateien. Der tatsächliche Board- und Nachrichtenbestand, die verbliebenen Sessions sowie ein unterbrochenes Löschjournal werden nicht in die neue Harness-Instanz übernommen.

Ein Neustart nach einer partiellen externen Löschung ist damit nicht vollständig geprüft.

### Fix

- Löschabsicht vor der ersten externen Änderung dauerhaft speichern.
- Externe Schritte einschließlich Session-Zuordnungen und Automation-ID einzeln erfassen.
- Bestätigte Session-Löschungen im Reparaturzustand berücksichtigen.
- Den Datensatz bei irreversiblen Teiländerungen eindeutig als unvollständig gelöscht kennzeichnen.
- Pausierte oder nicht sicher bestimmbare Routinen vor einem nicht rücknehmbaren Austausch schützen.
- Ersatz-Automationen einschließlich tatsächlicher Zielsession dauerhaft journalisieren.
- Mehrfache Persistenzfehler sichtbar erhalten.

**Bewertung:** Bootstrap-Blocker wegen Chatverlust, inkonsistenter Session-Zuordnung und möglicher unbeabsichtigter Ausführung einer pausierten Routine.

---

## 🔴 K24 – Persistierte Delegationsbereinigungen können fremde Sessions löschen

**Dateien:**

- `src/index.ts:427–482`
- `src/index.ts:2112–2132`
- `src/index.ts:3059–3060`
- `src/index.ts:4483–4495`
- `tests/review7.test.ts:415–438`

### Befund

`loadPendingDelegationCleanups()` übernimmt Session-ID, Team-ID und Mitglieds-ID aus `delegation-cleanups.json`.

Die Prüfung beschränkt sich im Wesentlichen auf nicht leere Werte.

Anschließend ruft der Startpfad automatisch die vorgemerkte Bereinigung auf:

```ts
await ctx.session.remove({ sessionID: entry.sessionID } as any);
```

Vor der Löschung wird nicht geprüft, ob die Session tatsächlich eine temporäre Delegationssession dieses Teams und dieses Mitglieds ist.

Die dafür vorgesehenen Metadaten existieren bereits bei der Session-Erstellung:

```ts
metadata: {
  agentSidebarTeamId: team.id,
  agentSidebarDelegation: true
}
```

Ein beschädigter oder falsch zugeordneter Bereinigungseintrag kann deshalb zum automatischen Entfernen einer regulären Agenten- oder Team-Session führen.

Auch der zusätzliche Löschdurchlauf in `removeTeam()` verwendet die übernommenen IDs ohne Eigentumsprüfung.

### Testproblem

Der neue Neustarttest legt eine zu bereinigende Session ohne Delegationsmetadaten an und erwartet deren erfolgreiche Löschung.

Damit schreibt der Test die fehlende Zuordnungsprüfung als erwartetes Verhalten fest.

### Fix

Vor jeder nachträglichen Session-Löschung:

1. Session abrufen.
2. Bestätigtes Fehlen als bereits erledigte Bereinigung behandeln.
3. Delegationskennzeichnung prüfen.
4. Team-ID und Mitglieds-ID abgleichen.
5. Referenzen aus regulären Agenten- und Team-Sessions ausschließen.
6. Unklare oder widersprüchliche Einträge als Reparaturfall aufbewahren.

Die regulären Tests sollten echte Delegationsmetadaten verwenden und zusätzlich beschädigte sowie fremde Zuordnungen prüfen.

**Bewertung:** Bootstrap-Blocker wegen automatischer potenziell irreversibler Löschung einer unbeteiligten Session.

---

## 🔴 K25 – Die Start-Recovery verliert bei erneutem Persistenzfehler die tatsächlich erzeugte Ersatzsession

**Dateien:**

- `src/index.ts:697–711`
- `src/index.ts:1335–1345`
- `src/index.ts:1488–1555`
- `src/index.ts:2327–2349`
- `src/index.ts:2377–2394`
- `tests/review7.test.ts:218–359`

### Befund

Im regulären Save- und Chat-Kompensationspfad wird der neue Session-Snapshot inzwischen korrekt in `tx.newRecord` übernommen.

Während der Wiederherstellung beim Plugin-Start erfolgt eine andere Aktualisierung:

```ts
applySessionSnapshot(target, restored.snapshot);
target.routine = {
  ...cloneRoutine(oldRoutine)!,
  enabled: true,
  automationId: oldID,
};
journal.recoveredOldAutomationId = oldID;
await writeRoutineJournal(journal).catch(() => undefined);
```

Die Automations-ID wird dauerhaft vorgemerkt. Der tatsächlich verwendete Ersatz-Snapshot bleibt ausschließlich im Laufzeitobjekt.

### Konkreter Ablauf

1. Ein offenes Journal enthält die ursprüngliche Session A.
2. A wurde inzwischen archiviert oder gelöscht.
3. Die Wiederherstellung erzeugt Session B.
4. Die wiederhergestellte Automation verweist korrekt auf B.
5. Das Journal enthält die neue Automations-ID, aber weiterhin Session A als alten Snapshot.
6. `persistRecovered()` scheitert.
7. Beim nächsten Start wird zunächst der alte Snapshot A angewendet.
8. Die vorhandene wiederhergestellte Automation wird über ihre ID gefunden.
9. Die Prüfung stellt das abweichende Ziel B fest.
10. Der Vorgang bleibt als ungelöster Reparaturfall stehen.

Falls zusätzlich das Schreiben der wiederhergestellten ID fehlgeschlagen ist, kann die auf die alte Session beschränkte Suche die bereits aktive Automation auf B übersehen. Eine weitere Automation kann entstehen.

### Weiterer betroffener Pfad

`ensureSession()` erzeugt bei einer archivierten oder fehlenden Session auch außerhalb einer offenen Recovery eine neue Session.

Die RPC-Methoden `ensureSession` und `run` persistieren diesen Wechsel, ohne dabei eine vorhandene aktive Routine automatisch auf die neue Session umzustellen.

Eine spätere Speicherung kann diese Abweichung erkennen; bis dahin können Agent und Routine unterschiedliche Ziele besitzen.

### Fix

- Die Wiederherstellungsphase einschließlich vollständigem tatsächlichem Session-Snapshot journalisieren.
- Die neue Automation-ID und die neue Session-Zuordnung gemeinsam absichern.
- Beim nächsten Start den bereits wiederhergestellten Snapshot übernehmen.
- Fehlgeschlagene Journalaktualisierungen ausdrücklich behandeln.
- Normale automatische Session-Erneuerungen bei aktiven Routinen mit derselben Transaktionslogik koordinieren.

### Erforderliche Regression

Die bisher getrennten Tests kombinieren:

- archivierte beziehungsweise fehlende Session;
- Wiederherstellung beim Plugin-Start;
- fehlgeschlagene `agents.json`-Persistierung;
- erneuter Neustart;
- zweiter Persistenzfehler;
- anschließendes `ensureSession`, Save und weiterer Neustart.

Nach jedem Schritt Anzahl und tatsächliche Zielsession aller aktiven Automationen kontrollieren.

**Bewertung:** K17 und K18 bleiben in dieser Kombination offen.

---

## 🔴 K26 – Automationszuordnung kann weiterhin eine fremde Routine mit abweichender Zeitzone übernehmen

**Dateien:**

- `src/index.ts:1376–1404`
- `src/index.ts:1492–1533`
- `src/index.ts:1786–1834`
- `src/index.ts:2212–2217`
- `tests/review7.test.ts:115–217`

### Befund

Der neue Vergleich prüft die Zeitzone nur dann, wenn die erwartete Routine ausdrücklich eine Zeitzone enthält:

```ts
if (
  routine.trigger.tz !== undefined &&
  String(trigger.tz ?? "") !== routine.trigger.tz
) return false;
```

Damit kann eine Routine ohne explizite Zeitzone auf eine vorhandene Automation mit ausdrücklich gesetzter abweichender Zeitzone passen.

Beispielsweise besitzen folgende Trigger unterschiedliche fachliche Bedeutungen:

```ts
{ type: "cron", cron: "0 9 * * *" }
```

```ts
{ type: "cron", cron: "0 9 * * *", tz: "UTC" }
```

Wenn Name, Prompt und Zielsession übereinstimmen und nur die zweite Automation vorhanden ist, gilt sie derzeit als eindeutiger Treffer.

Der bereits vorhandene Vergleich `triggersEqual()` prüft die Zeitzone dagegen symmetrisch.

### Zusätzliches Problem bei Wiederherstellungs-IDs

In `src/index.ts:1508–1519` wird die ID eines über die Signatur gefundenen Alt-Kandidaten zunächst direkt in `journal.recoveredOldAutomationId` eingetragen.

Unmittelbar danach wird geprüft, ob diese ID von `oldID` abweicht. Bei diesem Pfad sind beide Werte bereits gleich, sodass die vorgesehene Journalaktualisierung ausbleibt.

### Fix

- Einen gemeinsamen normalisierten Trigger-Vergleich für Save und Recovery verwenden.
- Fehlende und ausdrücklich gesetzte Zeitzonen nur dann gleichsetzen, wenn die Host-Semantik diese Gleichheit eindeutig garantiert.
- Einen neu zugeordneten Kandidaten vor der weiteren Verarbeitung dauerhaft speichern.
- Bei fehlender eindeutiger Eigentumszuordnung den Reparaturfall erhalten.

### Regressionstests

- Identische Cron-Ausdrücke mit unterschiedlicher expliziter Zeitzone.
- Fehlende gegenüber explizit gesetzter Zeitzone.
- Entsprechende Intervall-Trigger.
- Erneuter Persistenzfehler nach Übernahme eines über die Signatur gefundenen Alt-Kandidaten.

**Bewertung:** Bootstrap-Blocker, weil eine fremde Automation übernommen und später durch den betroffenen Agenten verändert oder entfernt werden kann.

---

## 🔴 K27 – Git-Auswahlprüfung erlaubt weiterhin allgemeine Inhaltsausgaben und ganze Verzeichnisse

**Dateien:**

- `src/shell-policy.ts:50–96`
- `src/shell-policy.ts:99–156`
- `src/shell-policy.ts:349–362`
- `src/shell-policy.ts:473–543`
- `src/shell-policy.ts:555–610`
- `src/index.ts:3465–3481`
- `README.md:79–80`

### Befund A: Ein Punkt im letzten Segment beweist keinen Dateityp

Die Auswahlprüfung verwendet:

```ts
if (
  !lastSegment ||
  lastSegment === "." ||
  lastSegment === ".." ||
  !lastSegment.includes(".")
) return false;
```

Ein Verzeichnis mit einem Punkt im Namen erfüllt diese Bedingung ebenfalls.

Das Repository selbst enthält mit `.github` ein unmittelbar nachvollziehbares Beispiel für ein solches Verzeichnis.

Git kann über eine Verzeichnisauswahl sämtliche darunterliegenden geänderten Dateien berücksichtigen. Die Prüfung kennt die tatsächliche Treffermenge nicht.

Die dokumentierte Garantie, Verzeichnisauswahlen auszuschließen, ist damit nicht erfüllt.

### Befund B: `git show` verwechselt gepunktete Revisionen mit Dateipfaden

`isSafeGitShowSelection()` behandelt gewöhnliche Positionsargumente mit einem Punkt als explizite Datei, sofern sie nicht unter einige wenige ausgeschlossene Revisionsformen fallen.

Eine gewöhnliche Versionsmarke wie `v1.2.3` erfüllt ebenfalls diese Dateiheuristik.

Eine solche Revision kann einen vollständigen Commit-Patch liefern.

Zudem genügt gegenwärtig ein einziger als Dateipfad erkannter Positionsparameter für eine positive Gesamtentscheidung.

### Befund C: Patch-auslösende Optionen sind unvollständig erfasst

Die erlaubten Git-Optionen enthalten unter anderem die Optionen zur Angabe des Patch-Kontexts.

Die Prüfung in `isSafeGitLogSelection()` betrachtet ausschließlich `--patch`, `-p` und Word-Diff-Optionen als inhaltsliefernd.

Weitere Git-Optionen, die eine Patch-Ausgabe einschalten können, werden dabei nicht berücksichtigt.

Das betrifft auch die Zusammensetzung mit zusätzlichen Metadatenoptionen.

### Risiko

Die beiden restriktiven Presets können weiterhin eine Git-Ausgabe automatisch erlauben, deren tatsächliche Dateimenge über die ursprünglich geprüften Pfade hinausgeht.

Der Permission-Hook übernimmt die Entscheidung des Parsers unmittelbar.

### Fix

- Revisions- und Dateiauswahl syntaktisch eindeutig trennen.
- Bei `git show` ausschließlich klar definierte, getrennt geprüfte Ausgabeformen positiv erlauben.
- Positionsargumente nicht anhand enthaltener Punkte als Dateien klassifizieren.
- Patch-auslösende Optionen vollständig berücksichtigen.
- Bei unbekannter Treffermenge konservativ entscheiden.
- Für automatisch erlaubte konkrete Dateien den tatsächlichen Dateityp beziehungsweise die betreffende Git-Objektart sicher bestimmen oder die Freigabe entsprechend begrenzen.
- Beide restriktiven Presets über den registrierten Hook testen.

Für die Überprüfung wurden keine realen Secret-Dateien gelesen.

**Bewertung:** K21 bleibt ein Bootstrap-Blocker.

---

# 5. Warnungen

## 🟠 W57 – Legacy-Migration verwirft die bekannte alte Automations-ID

**Dateien:** `src/index.ts:838–886, 1371–1374, 1457–1475, 1586–1615`; `tests/review7.test.ts:587–653`

Die Migration übernimmt `oldRoutine` einschließlich einer gegebenenfalls vorhandenen `automationId`.

Das separate Feld wird jedoch grundsätzlich so initialisiert:

```ts
oldAutomationId: null,
```

Die spätere Recovery verwendet für die Zuordnung und Bereinigung primär `journal.oldAutomationId`.

Bei einem alten Journal mit vorhandener Alt-Automation kann diese daher unberücksichtigt bleiben, insbesondere wenn die neue Routine deaktiviert wurde oder bereits eine neue Automation existiert.

Zusätzlich erzeugt die Migration bei jedem Durchlauf eine neue Transaktions-ID. Scheitert das Entfernen der Legacy-Datei nach erfolgreichem Schreiben des neuen Journals, kann ein weiterer Start ein zweites Migrationsjournal erzeugen.

**Fix:** Vorhandene alte Automations-ID übernehmen, Migration über eine stabile Zuordnung wiederholbar machen und unvollständige Legacy-Zustände als sichtbare Reparaturfälle erhalten.

**Test:** Legacy-Journal mit aktivem Altbestand, deaktivierter neuer Routine, vorhandener neuer Automation sowie unterbrochener Migration.

---

## 🟠 W58 – Memory-Rollback kann Änderungen außerhalb des eigenen Operationsprotokolls überschreiben

**Dateien:** `src/index.ts:593–621, 1168–1179, 2513–2557`; `tests/review7.test.ts:698–821`

Die neuen Tests bestätigen die korrekte Behandlung interner Appends und Ersetzungen.

Der Rollback liest zwar den aktuellen Dateiinhalt:

```ts
const current = await readMemory(memoryID, true);
```

Bei erfolgreicher Rekonstruktion aus `memoryOperations` wird dieser Inhalt jedoch nicht mit dem zuletzt protokollierten Dateistand verglichen.

Eine zwischenzeitliche Änderung durch einen anderen Plugin-Kontext, einen Editor oder einen weiteren Prozess kann deshalb überschrieben werden.

Zusätzlich bleibt das Operationsprotokoll nach erfolgreichen Saves bestehen. Es hält bis zu 100 vollständige Vorher-/Nachher-Inhalte je Agent im Speicher. Gelöschte Agenten werden aus dieser Map nicht entfernt.

**Fix:** Vor dem Rollback prüfen, ob der aktuell gelesene Inhalt zur letzten bekannten Operation gehört. Bei unbekannter Änderung einen Konflikt melden. Das Protokoll auf tatsächlich laufende Transaktionen begrenzen und anschließend freigeben.

**Test:** Externe Änderung unmittelbar vor dem Rollback, späterer Neustart und Erhalt des fremden Inhalts.

---

## 🟠 W59 – Persistierung ausstehender Delegationsbereinigungen ist verlierbar

**Dateien:** `src/index.ts:450–492, 1966–1978, 3059–3060, 3247–3265, 3369–3376`

Mehrere parallele Delegationen können gleichzeitig Momentaufnahmen derselben Map schreiben.

Die einzelnen Schreibvorgänge verwenden atomare Dateiwechsel, besitzen jedoch keine gemeinsame Serialisierung.

Eine ältere Momentaufnahme kann dadurch eine bereits vollständigere Datei ersetzen.

Außerdem werden Persistenzfehler unterdrückt:

```ts
await persistPendingDelegationCleanups().catch(() => undefined);
```

Die Rückmeldung an den Lead kann trotzdem behaupten, dass die Session für eine erneute Bereinigung vorgemerkt wurde.

Fehlgeschlagene Startbereinigungen erscheinen darüber hinaus nicht automatisch in `teamDelegations`, aus der die sichtbaren Delegationssessions aufgebaut werden.

**Fix:** Die gemeinsame Datei unter einer einzigen Sperre aktualisieren, Persistenzfehler sichtbar melden und offene technische Bereinigungen separat in der Oberfläche ausweisen.

**Test:** Zwei gleichzeitige fehlgeschlagene Bereinigungen, vertauschte Schreibreihenfolge, Schreibfehler und Neustart.

---

## 🟠 W60 – Direkte Secret-Regeln und Git-Helper sind weiterhin nicht vollständig gleichwertig

**Dateien:** `src/permissions.ts:75–154`; `tests/permissions.test.ts:17–29, 361–387`; `README.md:79–80`

Der Helper erlaubt ein Segment mit dem Suffix `.env.example` vor der Prüfung anderer Schutzmarker.

Die direkten Regeln wenden nach der Ausnahme die geschützten Marker erneut an.

Damit kann beispielsweise ein synthetischer Dateiname mit geschütztem Marker im Dateinamen und gleichzeitigem `.env.example`-Suffix unterschiedlich bewertet werden.

Auch die Groß-/Kleinschreibung ist im Test nur simuliert:

```ts
return new RegExp(`^${escaped}$`, "i").test(value);
```

Der Kommentar behauptet eine entsprechende Host-Auswertung. Der geprüfte installierte allgemeine Glob-Helper in `node_modules/@opencode/util/dist/glob.js:19–26` setzt selbst kein `nocase`.

Ob der konkrete Permission-Matcher im eingesetzten Desktop-Host eine separate Groß-/Kleinschreibungsnormalisierung verwendet, konnte ich nicht unabhängig bestätigen.

**Fix:** Die tatsächliche Host-Auswertung mit synthetischen Ressourcen verifizieren, die Ausnahme eindeutig definieren und dieselbe Entscheidungsmatrix einschließlich ungewöhnlicher kombinierter Dateinamen verwenden.

Die README sollte die case-insensitive Garantie erst nach diesem Nachweis uneingeschränkt aussprechen.

---

## 🟠 W61 – Board- und Nachrichtenoperationen sind nicht vollständig mit Teamlöschung und Rechteentzug koordiniert

**Dateien:** `src/index.ts:1086–1129, 3349–3362, 3410–3422, 3443–3460, 3640–3652, 4453–4472`; `tests/review7.test.ts:822–891`

Der abschließende Delegations-Guard prüft jetzt Mitgliedschaft, Lead, Team und aktive Delegation. Das behebt den ursprünglichen Fehler beim verzögerten Board-Lesen.

Weitere Schreibpfade bleiben offen:

- `appendTeamMessage()` besitzt keinen abschließenden Berechtigungs-Guard.
- Nachrichten verwenden eine andere Sperre als die Teamlöschung.
- Die indirekte Teamlöschung über das Entfernen des letzten Agenten verwendet keine entsprechende Board-Sperre.
- Die direkten Board-Werkzeuge melden Erfolg, auch wenn ein Guard den Schreibvorgang verhindert hat.
- Zwischen dem letzten Guard und dem tatsächlichen Dateiwechsel liegen weitere asynchrone Dateisystemoperationen.

Eine bereits begonnene Nachrichtenoperation kann daher einen zwischenzeitlich verschobenen oder entfernten Teamordner erneut anlegen.

Das verschärft den in K22 beschriebenen Konflikt bei der Wiederherstellung.

**Fix:** Alle Schreib- und Löschpfade für dieselbe Teamressource koordinieren, die Berechtigung vor der tatsächlichen Übernahme erneut prüfen und abgewiesene Schreiboperationen korrekt zurückmelden.

**Test:** Nachrichten- und Board-Schreiben während Mitgliedsentfernung, Lead-Wechsel, direkter Teamlöschung und indirekter Löschung des letzten Teammitglieds.

---

## 🟠 W62 – Skill-Fehler mit gleichzeitig fehlgeschlagener Automationsbereinigung können einen unvollständigen Agenten persistieren

**Dateien:** `src/index.ts:2804–2835, 2972–3025`; `tests/review7.test.ts:945–1005`

Der normale Save bereitet Skill-Dateien jetzt vor der endgültigen Persistierung vor. Die beiden neuen Standardfehlertests sind erfolgreich.

Bei einem kombinierten Fehler bleibt jedoch folgender Pfad:

1. Ein neuer Agent mit aktiver Routine wird angelegt.
2. Die Automation wurde bereits erzeugt.
3. Die Vorbereitung oder der Austausch der Skill-Dateien schlägt fehl.
4. Die neue Automation kann bei der Kompensation ebenfalls nicht entfernt werden.
5. `rollbackRoutineAfterFailure()` persistiert den neuen Agentendatensatz einschließlich der neuen Skill-Konfiguration.
6. Das Routine-Journal kann anschließend entfernt werden.
7. Der aufrufende Fehlerpfad setzt das Memory trotzdem zurück und meldet einen fehlgeschlagenen Save.

Der Datensatz kann damit auf fehlende oder alte Skill-Dateien verweisen. Die GUI kennt bei einer Neuerstellung weiterhin keine erfolgreich gespeicherte Agenten-ID.

Ein erneuter Save kann eine zusätzliche Agenten- und Automationsanlage auslösen.

**Fix:** Bei bereits dauerhaft übernommenen Teiländerungen einen expliziten Reparaturzustand mit Agenten-ID zurückgeben. Die Skill- und Memory-Konsistenz muss Teil des Abschlusses sein. Das Journal bis zur bestätigten vollständigen Reparatur erhalten.

**Test:** Zweite Skill-Datei fehlerhaft, Automationsbereinigung fehlerhaft, erfolgreicher sowie fehlgeschlagener anschließender Persistenzversuch und Neustart.

---

## 🟠 W63 – Fehler beim Wiederherstellen eines Skill-Verzeichnisses werden teilweise unterdrückt

**Dateien:** `src/index.ts:1209–1260, 2996–3006`; `tests/review7.test.ts:973–1005`

Beim Austausch der Skill-Verzeichnisse wird zunächst das bisherige Verzeichnis in einen Backup-Ordner verschoben.

Scheitert anschließend das Aktivieren des vorbereiteten Verzeichnisses, wird die Rücknahme so durchgeführt:

```ts
if (backupDir) {
  await fs.rename(backupDir, target).catch(() => undefined);
}
```

Scheitert auch diese Rücknahme, fehlt das aktive Skill-Verzeichnis. Die Rücknahmefehlermeldung geht verloren.

Der vorhandene Swap-Test lässt bereits die erste Verschiebung scheitern. Die zweite Verschiebung und eine ebenfalls fehlschlagende Rücknahme werden dadurch nicht geprüft.

Auch beim regulären Rollback unterdrückt die Implementierung eine fehlgeschlagene Pfadprüfung in `src/index.ts:1244`.

**Fix:** Rücknahmefehler zusammen mit dem ursprünglichen Fehler sichtbar melden, das Backup eindeutig als reparaturbedürftig erhalten und einen sicheren Wiederherstellungspfad vorsehen.

**Test:** Erfolgreiches Backup, fehlgeschlagener Verzeichnistausch und fehlgeschlagene Backup-Rücknahme.

---

## 🟠 W64 – Eine verspätete Save-Antwort kann einen inzwischen geöffneten anderen Editor schließen

**Dateien:** `gui/init.ts:348–361, 601–670, 1206–1210, 1685, 1769–1770, 1819, 1897–1898`

Während des Speicherns werden die unteren Speichern- und Abbrechen-Schaltflächen deaktiviert.

Die Zurück-Schaltfläche im Header bleibt jedoch aktiv.

Der abschließende Save-Pfad löscht unabhängig vom inzwischen geöffneten Editor den aktuellen Entwurf:

```ts
state.draft = null;
state.editingId = null;
state.view = { mode: "list" };
```

Entsprechend verfährt der Team-Save.

Daraus ergibt sich:

1. Agent A speichern.
2. Während der RPC-Anfrage zurückgehen.
3. Agent B öffnen und bearbeiten.
4. Die verspätete Antwort für A trifft ein.
5. Der Entwurf für B wird verworfen.

Auch eine verspätete Fehlerantwort kann im inzwischen falschen Editor erscheinen.

**Fix:** Für Agenten- und Team-Saves eine Editor-Generation beziehungsweise eindeutige Vorgangs-ID verwenden. Nur den ursprünglichen Entwurf aktualisieren oder schließen. Alternativ die Navigation während des Speicherns vollständig sperren.

**Test:** Verzögerter erfolgreicher und fehlgeschlagener Save mit anschließendem Editorwechsel.

---

## 🟠 W65 – Nach fehlgeschlagenem Board-Laden wird ein leerer Editor zum Speichern freigegeben

**Dateien:** `gui/init.ts:525–554, 673–694, 1876–1882`; `src/index.ts:4533–4554`

Vor dem Laden setzt die GUI Board-Inhalt und Basis auf einen leeren String.

Im Fehlerfall wird anschließend lediglich `boardLoadPending` zurückgesetzt und der Fehler angezeigt.

Damit werden Editor und Speichern freigegeben, obwohl kein bestätigter Board-Ausgangsstand vorliegt.

Der serverseitige Vergleich der Basis verhindert bei einem vorhandenen abweichenden Board normalerweise ein Überschreiben. Die GUI befindet sich dennoch in einem fachlich ungültigen Bearbeitungszustand.

Zusätzlich prüft die erfolgreiche Save-Antwort zwar die Generation vor dem Aktualisieren von `boardBase`; Fehleranzeige und Erfolgsbenachrichtigung sind weiterhin nicht an die aktuelle Editor-Generation gebunden.

**Fix:** Einen expliziten Ladezustand mit `loading`, `ready` und `error` führen. Schreiben ausschließlich nach erfolgreichem Laden erlauben. Einen erneuten Ladeversuch anbieten und sämtliche verspäteten Save-Antworten editorbezogen behandeln.

**Test:** Abgelehntes Laden, erneuter Ladeversuch, abgelehntes Speichern, Board-Konflikt und verspätete Antwort nach Teamwechsel.

---

# 6. Hinweise

## 🟡 H24 – Der GUI-Testbestand erfüllt die geforderte Negativabdeckung noch nicht vollständig

**Datei:** `tests/gui-plugin.test.ts:486–696`

Die fünf neuen GUI-Tests sind eine deutliche Verbesserung.

| GUI-Aktion | Erfolgsfall | Fehlerfall |
|---|---|---|
| Bestehenden Agenten speichern | ✅ | ✅ |
| Neuen Chat erzeugen | ✅ | ✅ |
| Bestehenden Chat über `ensureSession` öffnen | Fehlender eigener Aktionstest | Fehlend |
| Board laden | ✅ | Fehlend |
| Board speichern | ✅ | Fehlend |
| Verspätete Board-Ladeantwort | ✅ | Verspäteter Fehler fehlt |
| Unbekannte Intervalle und Zeitzonen | ✅ | Teilweise |
| Lokale Events und Request-IDs | ✅ | Teilweise |

Der Test ab Zeile 532 hinterlegt zwar eine Antwort für `ensureSession`, betätigt anschließend ausschließlich die Schaltfläche „Neuer Chat“.

Eine abgelehnte Board-Anfrage ist im aktuellen GUI-Testbestand nicht enthalten.

Weitere offene Punkte aus H23:

- Skill-Dialog und Validierung;
- Import und Export;
- Bestätigungsdialoge;
- abgelehnte Capabilities;
- Änderungen an Teams;
- verzögerte Save-Antworten.

**Empfehlung:** Den vorhandenen Host-Mock weiterverwenden und die fehlenden Aktionen einschließlich Payload, Fehleranzeige, Editorinhalt und ausbleibender unerwünschter Seiteneffekte prüfen.

---

## 🟡 H25 – Einzelne Regressionstests prüfen den beschriebenen Fehlerablauf nur teilweise

**Dateien:** `tests/review7.test.ts:218–302, 470–560, 656–695, 872–890`; `tests/harness.ts:142–165`

Vier konkrete Punkte:

1. Der Test ab Zeile 872 trägt einen Namen, der eine Teamlöschung während eines wartenden Board-Schreibvorgangs beschreibt. Tatsächlich wird zuerst die gesamte Delegation abgewartet und anschließend das Team gelöscht.
2. Der Neustarttest zur Teamlöschung übernimmt keine Board- und Nachrichteninhalte in die neue Harness-Instanz.
3. Der W49-Test übernimmt die vorhandenen Sessions, obwohl für die Ausgangsanforderung insbesondere eine fehlende Session relevant ist.
4. Die Reservierung bereits verwendeter IDs gilt innerhalb einer Harness-Instanz. Beim Neustart mit leerer Automationsliste beginnt der Zähler wieder bei null. Der K17-Test kann dadurch für die wiederhergestellte Automation dieselbe ID wie für die frühere, bereits gelöschte Automation erzeugen.

**Empfehlung:** Neustart-Fixtures um dauerhaft reservierte historische IDs erweitern, vollständige Dateizustände übernehmen und die zeitliche Überlappung über kontrollierte Promises tatsächlich erzwingen.

---

## 🟡 H26 – Offene Reparaturfälle ohne vorhandenen Agenten sind in der GUI unsichtbar

**Dateien:** `src/index.ts:1700–1717, 1873–1906, 1912–1955, 3484–3490`; `gui/init.ts:1295–1317`; `tests/review7.test.ts:627–652`

Ein Legacy-Journal ohne zugehörigen Agentendatensatz und mit vorhandener Automation bleibt korrekt auf der Festplatte erhalten.

Der Test erwartet anschließend eine leere Agentenliste.

Die GUI kann `repairTxId` ausschließlich an einer vorhandenen Agentenkarte anzeigen. Damit ist ein solcher verwaister Reparaturfall für den Benutzer nicht sichtbar.

Das gilt ebenso für Fehler beim Wiederherstellen eines noch nie persistierten Agenten, wenn dieser wegen fehlgeschlagener Skill-Dateierstellung nicht in die Liste aufgenommen werden kann.

**Empfehlung:** Offene Reparaturfälle unabhängig von vorhandenen Agentendatensätzen als eigene strukturierte RPC-Ausgabe bereitstellen und im Panel anzeigen.

---

## 🟡 H27 – Dokumentation beschreibt einige Schutzgarantien zu weitgehend

**Dateien:** `README.md:79–80, 122–124`; `STATUS.md:54, 60–69, 84`; `PLAN.md:176–186`

Die ursprünglichen Dokumentationsfehler aus H20 sind korrigiert.

Die neuen Aussagen zur vollständigen Wiederholbarkeit von Löschungen, zur sicheren Migration sowie zum Ausschluss von Git-Verzeichnisauswahlen sind angesichts der aktuellen Findings zu weitgehend.

Positiv ist, dass `PLAN.md` die nachzuprüfenden Änderungen weiterhin mit `[~]` führt und die Erledigt-Markierungen von einem bestätigten Review abhängig macht.

`STATUS.md:54` bezeichnet die gesamte Gruppe dagegen bereits als behoben und mit Regressionstests abgesichert.

**Empfehlung:** Nach diesem Review die bestätigten Punkte einzeln abschließen. K17, K18, K20, K21 und die verbleibenden Warnungen ausdrücklich offenhalten. Den ausstehenden Desktop-Test weiterhin separat dokumentieren.

---

## 🟡 H28 – Die Review-Policy verhindert den vorgesehenen allgemeinen Whitespace-Check

**Dateien:** `src/shell-policy.ts:50–76, 473–519`; `AGENTS.md`; `docs/reviews/2026-12-23-sechstreview.md:1201–1203`

`--check` ist als grundsätzlich bekanntes Git-Diff-Flag aufgeführt.

Die abschließende Auswahlentscheidung verlangt ohne explizite Dateipfade jedoch ein zugelassenes Metadatenflag. `--check` gehört dieser Menge nicht an.

Das erklärt die Abweisung des allgemeinen Whitespace-Checks.

Git kann bei einer solchen Prüfung problematische Zeilen ausgeben. Eine uneingeschränkte Freigabe sollte deshalb sorgfältig bewertet werden.

**Empfehlung:** Einen definierten sicheren Prüfweg für den Reviewer dokumentieren oder einen eng begrenzten, geprüften Prüfmechanismus vorsehen. Keine allgemeine Lockerung der Inhalts- und Secret-Schutzregeln.

---

# 7. Prüfung des Testbestands

## 7.1 Bestand gegenüber dem Sechstreview

| Kennzahl | Sechstreview | Siebtreview |
|---|---:|---:|
| Testdateien | 9 | 10 |
| Tests | 110 | 142 |
| Server-Tests | 72 | 72 |
| Zusätzliche Tests insgesamt | – | 32 |
| Fehlgeschlagene Tests | 0 | 0 |

Die 32 zusätzlichen Tests lassen sich nachvollziehbar zuordnen:

| Datei | Zusätzliche Tests |
|---|---:|
| `tests/review7.test.ts` | 23 |
| `tests/gui-plugin.test.ts` | 5 |
| `tests/permissions.test.ts` | 2 |
| `tests/isolation.test.ts` | 1 |
| `tests/notifications.test.ts` | 1 |
| **Summe** | **32** |

Die bisherigen 72 Server-Testfälle sind weiterhin vorhanden. Die früher dokumentierten wesentlichen Server-Regressionen lassen sich im aktuellen Bestand wiederfinden.

Die Suche nach üblichen `skip`, `only`, `todo`, `fails`, `xit`- und `xdescribe`-Markierungen ergab keine Treffer.

Der Bestand der bisherigen 110 Tests ist damit zahlenmäßig und anhand der wesentlichen bekannten Testfälle plausibel erhalten.

Eine vollständige Garantie, dass jede frühere Assertion unverändert geblieben ist, kann ich aufgrund des eingeschränkten historischen Blob-Zugriffs nicht geben.

## 7.2 Bewertung der 23 neuen Server-Regressionstests

| Bereich | Tests | Bewertung |
|---|---:|---|
| K17 – Automationszuordnung | 3 | 🟠 Gute Standardabdeckung, kombinierte Neustartfehler fehlen |
| K18 – Ersatzsession | 1 | 🟠 Reguläre Kompensation bestätigt |
| K19 – Delegationsbereinigung | 2 | ✅ Ursprünglicher Rechteentzug bestätigt |
| K20 – Löschung und Rollback | 4 | 🔴 Absturz-Recovery und dauerhafte externe Teiländerungen fehlen |
| W48 – Legacy-Migration | 2 | 🟠 Altbestand mit bekannter Automation fehlt |
| W49 – Offene Journale | 1 | ✅ RPC-Sperre bestätigt |
| W50 – Memory-Rollback | 3 | 🟠 Interne Änderungen bestätigt |
| W51 – Board-Berechtigung | 2 | 🟠 Einer der Tests simuliert die behauptete Parallelität nicht |
| W52 – Skill-ID | 1 | ✅ |
| W55 – Skill-Dateifehler | 2 | 🟠 Mehrfachfehler fehlen |
| H21 – Seed-ID | 1 | ✅ Innerhalb derselben Instanz |
| K21 – Permission-Hook | 1 | 🟠 Zusätzliche Git-Auswahlformen fehlen |
| **Gesamt** | **23** | |

## 7.3 Wichtigste fehlende Regressionen

Vor dem nächsten Review sollten insbesondere folgende Fehlerkombinationen ergänzt werden:

- [ ] Absturz nach Datei-Verschiebung und vor Journalaktualisierung.
- [ ] Fehlgeschlagene Wiederherstellung mit erhaltenem Backup.
- [ ] Erfolgreicher und fehlgeschlagener zweiter Recovery-Versuch.
- [ ] Absturz nach erfolgreicher Datensatzpersistierung einer Löschung.
- [ ] Mehrere bestehende Sessions mit partiell erfolgreicher Löschung.
- [ ] Pausierte Routine während fehlgeschlagener Agentenlöschung.
- [ ] Wiederhergestellte Automation mit erneut fehlgeschlagener Persistierung.
- [ ] Fremde Session-ID in persistierter Delegationsbereinigung.
- [ ] Ersatzsession bei Start-Recovery und zusätzlichem Persistenzfehler.
- [ ] Abweichende und fehlende Trigger-Zeitzonen.
- [ ] Git-Verzeichnisse mit Punkten und revisionsartige Positionsargumente.
- [ ] Legacy-Journal mit vorhandener alter Automation.
- [ ] Nicht intern protokollierte Memory-Änderung.
- [ ] Parallele Persistierung mehrerer Delegationsbereinigungen.
- [ ] Tatsächlich wartende Board- und Nachrichtenoperationen während Löschung.
- [ ] Skill-Swap einschließlich fehlgeschlagener Rücknahme.
- [ ] Skill-Fehler zusammen mit fehlgeschlagener Automationsbereinigung.
- [ ] Fehlgeschlagene Board-Lade- und Speichervorgänge in der GUI.
- [ ] Editorwechsel während eines ausstehenden Save-RPCs.

---

# 8. Gesonderte Prüfung der Psychoscript-GUI

Die im Sechstreview bestätigte grundsätzliche Migration bleibt strukturell nachvollziehbar.

Folgende Bestandteile sind weiterhin vorhanden beziehungsweise erfolgreich geprüft:

- `plugin.toml`;
- Psychoscript-Einstieg über `gui/init.ts`;
- Contract-Typecheck mit `gui/tsconfig.json`;
- 18 SVG-Icons;
- GUI-Registrierung;
- Manifest- und Icon-Tests;
- Host-Mock;
- Agenten- und Teamliste;
- Vorlagenauswahl und Editor;
- lokale Serverbindung;
- Benachrichtigungs-IDs;
- erweiterte Aktionstests.

Die maßgeblichen Manifest-, Dependency- und GUI-Typecheck-Dateien besitzen gegenüber dem Sechstreview unveränderte Git-Blobs.

**Ich sehe weiterhin keinen Grund, zum früheren Electron-Bundle zurückzukehren.**

## Ausstehender manueller Desktop-Test

Das erfolgreiche Erscheinen des Panels nach Reload ist in `STATUS.md:77` dokumentiert.

Der folgende Bedienungsnachweis fehlt weiterhin:

| Desktop-Aktion | Status |
|---|---|
| Panel nach Reload sichtbar | ✅ Laut dokumentierter Sichtprüfung |
| Agent neu erstellen und speichern | ⏳ |
| Bestehenden Agenten bearbeiten | ⏳ |
| Memory bearbeiten und erneut öffnen | ⏳ |
| Custom-Skill anlegen und bearbeiten | ⏳ |
| Bestehenden Chat öffnen | ⏳ |
| Neuen Chat anlegen | ⏳ |
| Team anlegen und bearbeiten | ⏳ |
| Team-Board laden und speichern | ⏳ |
| Delegation und Stopp | ⏳ |
| Routine anlegen und bearbeiten | ⏳ |
| Pause und Fortsetzen | ⏳ |
| Import und Export | ⏳ |
| Datei- und Capability-Fehler | ⏳ |

Diese Prüfung ist ausdrücklich Bestandteil der Voraussetzungen aus dem Sechstreview.

---

# 9. AGENTS.md, Dokumentation und Bootstrap-Gate

## Bestätigt

- Arbeitsstand befindet sich auf `main` vor dem ersten Commit.
- Die einmalige Bootstrap-Ausnahme ist weiterhin dokumentiert.
- Die Trennung von Plugin-Code und Laufzeitdaten bleibt bestehen.
- Im gestagten Dateibestand sind keine produktiven Agenten-, Team- oder Memory-Datenverzeichnisse enthalten.
- Die Psychoscript-Regeln in `AGENTS.md` entsprechen der aktuellen Projektstruktur.
- Die Quality-Chain umfasst Lint, Server-/Test-Typecheck, GUI-Typecheck und Vitest.
- Der pre-commit-Hook ist ausführbar gestagt und blockiert bei fehlendem Gitleaks.
- Der Sechstreview-Bericht ist unter `docs/reviews/` enthalten.
- Das PR-Template verwendet die aktuellen GUI-Prüfkriterien.
- `PLAN.md` enthält die ausstehende unabhängige Überprüfung und die anschließenden Bootstrap-Schritte.

## Weiterhin offen

- Dokumentation dieses Siebtreviews durch den Hauptagenten.
- Behebung der kritischen und wichtigen Findings.
- Vollständiger manueller Desktop-Test.
- Erneute lokale Quality-Chain und Secret-Scans nach den Änderungen.
- Erneutes unabhängiges Review.
- Bootstrap-Commit und Initial-Push.
- Tatsächlicher GitHub-CI-Lauf.
- Einrichtung des Rulesets für `main`.

---

# 10. Voraussetzungen für das Achtreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K22:** Löschjournal und Wiederherstellung absturzfest machen; Sicherungen bei Restore-Fehlern und Konflikten erhalten.
- [ ] **K23:** Irreversible Session-Löschungen dauerhaft erfassen; pausierte Routinen und mehrfache Persistenzfehler absichern.
- [ ] **K24:** Eigentum und Delegationsmetadaten vor nachträglichen Session-Löschungen verifizieren.
- [ ] **K25:** Wiederhergestellte Automations-ID und tatsächlichen Session-Snapshot zusammen dauerhaft übernehmen.
- [ ] **K26:** Vollständige Trigger-Gleichheit einschließlich Zeitzone und dauerhafte Übernahme gefundener Kandidaten sicherstellen.
- [ ] **K27:** Unklare Git-Datei- und Revisionsauswahlen sowie weitere inhaltsliefernde Optionen konservativ behandeln.

## Priorität 2 – Funktionale Korrekturen

- [ ] W57 – Alte Automations-ID bei Legacy-Migration erhalten.
- [ ] W58 – Unbekannte Memory-Änderungen vor Rollback schützen.
- [ ] W59 – Persistierte Delegationsbereinigung serialisieren und Fehler sichtbar machen.
- [ ] W60 – Tatsächliche Host-Semantik und vollständige Secret-Matrix überprüfen.
- [ ] W61 – Board-, Nachrichten- und Löschoperationen koordinieren.
- [ ] W62 – Kombinierte Skill- und Automationsfehler konsistent behandeln.
- [ ] W63 – Fehlgeschlagene Skill-Rücknahme dauerhaft reparierbar halten.
- [ ] W64 – Verspätete Save-Antworten an den ursprünglichen Editor binden.
- [ ] W65 – Board-Bearbeitung nur nach bestätigtem Laden freigeben.

## Priorität 3 – Qualität und Dokumentation

- [ ] H24–H28 berücksichtigen.
- [ ] Bestehende 142 Tests erhalten.
- [ ] Regressionstests für die zusätzlichen Fehlerkombinationen ergänzen.
- [ ] Erfolgreiche und fehlgeschlagene GUI-Aktionen einschließlich Board und bestehendem Chat prüfen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` erneut erfolgreich.
- [ ] `git diff --staged --check` erneut erfolgreich.
- [ ] Lokale Gitleaks-Prüfungen durch den zuständigen Hauptagenten.
- [ ] README, PLAN und STATUS aktualisieren.
- [ ] Vollständigen aktuellen Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Entscheidung

**Keine Freigabe für den Bootstrap-Commit. Ein Achtreview ist erforderlich.**

Die 142 erfolgreichen Tests und die strukturell bestätigte Psychoscript-Migration sind belastbare Fortschritte. Mehrere frühere Findings können geschlossen werden.

Die verbleibenden Risiken betreffen jedoch zentrale Anforderungen des Projekts: Erhalt bestehender Nutzerdateien und Chats, zuverlässige Automationszuordnung, sichere Session-Bereinigung und restriktive Werkzeugberechtigungen.

Besonders kritisch ist, dass die neue Löschwiederherstellung bei einem fehlgeschlagenen Restore die einzige noch vorhandene Sicherung entfernen kann. Diese Situation muss vor dem Bootstrap ausgeschlossen werden.

**Empfohlener Review-Status für `PLAN.md` und `STATUS.md`:**

> Siebtreview vom 23.12.2026 abgeschlossen. 142/142 Tests und Quality-Chain erfolgreich. Wesentliche Korrekturen bestätigt, jedoch sechs kritische Findings K22–K27, neun Warnungen W57–W65 und fünf Hinweise H24–H28. Manueller Desktop-Klicktest weiterhin offen. Keine Bootstrap-Freigabe; Nachreview erforderlich.

Keine Dateien verändert. Kein Commit. Kein Push.
