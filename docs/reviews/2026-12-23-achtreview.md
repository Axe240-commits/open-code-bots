# Achtreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** `bot-repo-reviewer-0sxab`
**Prüfgegenstand:** Vollständiger gestagter Bootstrap-Stand
**Referenz:** `docs/reviews/2026-12-23-siebtreview.md`, insbesondere Zeilen 1303–1337

## 1. Gesamturteil

**🔴 Nachreview erforderlich – keine Freigabe für den Bootstrap-Commit.**

Die Quality-Chain ist erfolgreich. Mehrere wesentliche Korrekturen des Siebtreviews sind nachvollziehbar umgesetzt und durch Tests abgesichert. Besonders verbessert wurden die Wiederherstellung von Routine-Sessions, der Pausenschutz bei Agentenlöschungen, die GUI-Editoren und die Sichtbarkeit offener Reparaturfälle.

Es verbleiben jedoch konkrete Fehler mit möglichem Verlust von Sessions, Teamdaten und Memory-Inhalten sowie Lücken in der Berechtigungsprüfung.

| Schweregrad | Anzahl | Kennungen |
|---|---:|---|
| 🔴 Kritisch | 8 | K28–K35 |
| 🟠 Warnung | 8 | W66–W73 |
| 🟡 Hinweis | 4 | H29–H32 |

Die Nummerierung setzt das Siebtreview fort. Mehrere Findings konkretisieren noch offene Teile früherer Befunde.

---

## 2. Geprüfter Stand

### 2.1 Git-Arbeitsstand

| Merkmal | Ergebnis |
|---|---|
| Repository | `~/Projekte/open-code-bots` |
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 69 |
| Hinzugefügte Zeilen | 28.846 |
| Ungestagte Änderungen | Keine |
| Zusätzliche unversionierte Dateien | Keine |
| Bootstrap-Ausnahme | Weiterhin grundsätzlich anwendbar |

Den Git-Status habe ich zum Abschluss erneut kontrolliert. Der geprüfte Stand ist unverändert.

### 2.2 Identifikation des geprüften Stands

Da noch kein Commit existiert, dienen die gestagten Git-Blob-IDs als Referenz.

| Datei | Blob-ID, gekürzt |
|---|---|
| `src/index.ts` | `6d2f4f7a100b` |
| `src/permissions.ts` | `6dff3842471c` |
| `src/shell-policy.ts` | `5d5afef623c6` |
| `src/types.ts` | `ac17815b6210` |
| `src/gui/state.ts` | `ab927ab3d2b3` |
| `gui/init.ts` | `646596784277` |
| `tests/review8.test.ts` | `e2218cc6a9b0` |
| `tests/review7.test.ts` | `1a189555c871` |
| `tests/server.test.ts` | `c7502a9cf7c1` |
| `tests/permissions.test.ts` | `07ec193c003e` |
| `tests/gui-plugin.test.ts` | `12f71f01b887` |
| `tests/harness.ts` | `23a2dc27fb75` |
| `README.md` | `53b0674b5435` |
| `PLAN.md` | `ab2088026c09` |
| `STATUS.md` | `3be864aef34f` |
| Siebtreview | `143f7707b35c` |

### 2.3 Unabhängige Verifikation

| Prüfung | Ergebnis |
|---|---|
| `git status --short --branch` | ✅ |
| `git diff --stat` | ✅ Leer |
| `git diff --staged --stat` | ✅ |
| `git diff --staged --raw --abbrev=12` | ✅ |
| `git log -5 --oneline` | Erwartungsgemäß keine Historie |
| `npm run check` | ✅ Erfolgreich |
| `oxlint src tests gui` | ✅ |
| `tsc --noEmit` | ✅ |
| GUI-Typecheck | ✅ |
| Vitest | ✅ 166/166 Tests |
| Allgemeines `git diff --staged --check` | ⚠️ Reviewer-Policy verweigert Ausführung |
| Dateibezogenes `git diff --staged --check` | ✅ 65 Dateien |
| Ergänzende Whitespace-Prüfung | ✅ Vier weitere Dateien ohne Treffer |
| Gitleaks-Verzeichnisscan | Laut Auftraggeber sauber |
| Gitleaks-Indexscan | Laut Auftraggeber sauber |
| Desktop-Panel nach Reload | Laut Auftraggeber sichtbar |
| Vollständiger Desktop-Klicktest | ⏳ Ausstehend |
| GitHub-CI | ⏳ Nach Bootstrap-Push |

`npm run check` lief unabhängig mit Vitest 5.1.2 erfolgreich durch: **166 Tests in elf Testdateien, 2,83 Sekunden Vitest-Laufzeit.**

Die allgemeine Whitespace-Prüfung wurde vom Berechtigungssystem abgelehnt. Für 65 explizit benannte Dateien war die Git-Prüfung erfolgreich. Folgende vier Dateien habe ich ergänzend lesend auf nachgestellte Leerzeichen, problematische Einrückungen und Konfliktmarkierungen geprüft:

- `.gitignore`
- `.gitleaks.toml`
- `.oxlintrc.json`
- `scripts/githooks/pre-commit`

Dabei gab es keine Treffer. Diese ergänzende Suche ersetzt die vollständige Git-Prüfung nur eingeschränkt.

Gitleaks habe ich auf ausdrückliche Anweisung nicht ausgeführt. Die externe Rohprotokolldatei war für das Reviewer-Preset nicht lesbar. Beide Scanergebnisse bleiben deshalb Angaben des Auftraggebers.

Die nachfolgenden zusätzlichen Fehlerabläufe ergeben sich aus der statischen Prüfung der Implementierung. Ich habe dafür keine eigenen Testdateien angelegt und keine zustandsverändernden Experimente durchgeführt.

---

# 3. Abgleich mit dem Siebtreview

## 3.1 Kritische Findings K22–K27

| Finding | Bewertung | Ergebnis |
|---|---|---|
| K22 – Löschjournal | 🟠 Teilweise | Vorab-Einträge und Konflikterhalt funktionieren. Die Commit-Erkennung kann weiterhin Sicherungen vernichten. |
| K23 – Session-Löschungen und Routinen | 🔴 Offen | Pausenschutz und reguläre Ersatzzuordnung verbessert. Absturzfenster, indirekte Teamlöschung und veraltete Journale bleiben problematisch. |
| K24 – Delegationseigentum | 🔴 Offen | Neue Eigentumsprüfung vorhanden. `removeTeam` umgeht sie anschließend. |
| K25 – Tatsächlicher Session-Snapshot | 🟠 Weitgehend bestätigt | Wiederholte Datenpersistenzfehler sind abgedeckt. Kombinierte Journal- und Bereinigungsfehler bleiben offen. |
| K26 – Trigger und Kandidaten | 🟠 Teilweise | Symmetrischer Zeitzonenvergleich bestätigt. Dauerhafte Übernahme ist nicht in allen Fehlerpfaden gewährleistet. |
| K27 – Git-Auswahl | 🔴 Offen | Zusätzliche Optionen und einfache Verzeichnisauswahlen abgesichert. Gemischte Revisionen und Verzeichnisse mit erlaubter Endung bleiben offen. |

### Bestätigte Verbesserungen

**K22:** `src/index.ts:616–684`

- Geplante Verschiebung wird vor `rename()` journalisiert.
- Bereits verschobene Dateien werden anhand von Quelle und Sicherung erkannt.
- Gleichzeitig vorhandene Quelle und Sicherung werden als Konflikt behandelt.
- Bei Wiederherstellungsfehlern bleiben betroffene Einträge erhalten.

**K23:** `src/index.ts:4210–4222, 4261–4275, 4502–4544`

- Pausierte Routinen werden vor der Löschung erkannt.
- Das Löschjournal wird vor den ersten externen Änderungen angelegt.
- Eine erfolgreich wiederhergestellte Automation erhält einen tatsächlichen Session-Snapshot.
- Der Test `tests/review8.test.ts:265–325` prüft die doppelte fehlgeschlagene Agentenpersistierung einschließlich Neustart und anschließendem Speichern.

**K24:** `src/index.ts:493–567`

Die zentrale Bereinigung kontrolliert inzwischen:

- Delegationsmarker;
- Team-ID;
- tatsächliche Agentenzuordnung;
- aktuelle und frühere reguläre Agenten-Sessions;
- reguläre Team-Sessions.

Der unmittelbare Rechteentzug über `sessionTeams.delete()` bleibt erhalten.

**K25:** `src/index.ts:1898–1924, 2723–2740, 4597–4609, 4641–4662`

Die Wiederherstellung übernimmt die tatsächliche Session der neu erzeugten Automation. Der wiederhergestellte Zustand wird einschließlich Routine-ID im Journal festgehalten. `ensureSession` und `run` verwenden bei erkannter fehlender oder archivierter Routine-Session grundsätzlich die bestehende Chatwechsel-Transaktion.

**K26:** `src/index.ts:2131–2156, 2560–2561`

Der Vergleich der Zeitzonen erfolgt jetzt symmetrisch. Das gilt im Code für Cron- und Intervall-Trigger.

**K27:** `src/shell-policy.ts:349–404, 537–590`

Die bisherige Gleichsetzung beliebiger gepunkteter Argumente mit Dateien wurde eingeschränkt. Weitere Patch-Optionen und angehängte Kurzoptionen werden geprüft.

Diese Verbesserungen sind relevant. Die verbleibenden Fehler sind in Abschnitt 4 beschrieben.

---

## 3.2 Warnungen W57–W65

| Finding | Bewertung | Ergebnis |
|---|---|---|
| W57 – Legacy-Migration | 🟠 Weitgehend bestätigt | Alte ID wird erhalten; vorhandenes Migrationsziel wird noch ungeprüft akzeptiert. |
| W58 – Memory-Rollback | 🔴 Teilweise | Direkte externe Änderung erkannt; externe Änderung mit anschließendem Tool-Append bleibt gefährdet. |
| W59 – Delegationspersistenz | 🟠 Teilweise | Schreibvorgänge serialisiert und Reparaturfälle sichtbar; erstmalig fehlgeschlagene Persistierung bleibt verlierbar. |
| W60 – Host-Semantik | 🟠 Offen | Zeichenklassen und Matcher verbessert; konkrete Host-Auswertung weiter unbestätigt, Matrix unvollständig. |
| W61 – Teamressourcen | 🟠 Teilweise | Direkte und indirekte Löschungen verwenden gemeinsame Sperren. Mitgliedschaftsänderungen bleiben außerhalb dieser Sperren. |
| W62 – Skill-/Automationsfehler | 🟠 Teilweise | Geprüfter kombinierter Fehlerpfad verbessert; andere Persistenzpfade können weiterhin unvollständige Agenten erzeugen. |
| W63 – Skill-Rücknahme | 🟠 Teilweise | Fehlgeschlagene Aktivierung und Rücknahme werden gemeldet, Sicherung bleibt erhalten. Dauerhafte Zuordnung und weiterer Rollback-Pfad fehlen. |
| W64 – Verspätete Saves | ✅ Bestätigt | Editor-Generation, ID und Modus werden geprüft. |
| W65 – Board-Ladezustand | ✅ Bestätigt | Bearbeitung und Speichern werden erst nach erfolgreichem Laden freigegeben. |

### W64 – Bestätigt

**Dateien:** `gui/init.ts:341–397, 633–777`; `tests/gui-plugin.test.ts:779–827`

Die Generation des Editors und die bearbeitete ID werden vor der Übernahme verspäteter Antworten kontrolliert.

Der neue Test prüft sowohl eine verspätete erfolgreiche Antwort als auch einen verspäteten Fehler nach dem Wechsel zu einem anderen Agenten.

Die entsprechenden Prüfungen sind auch für Team- und Board-Saves vorhanden. Eigene verzögerte Team- und Board-Save-Tests fehlen noch.

### W65 – Bestätigt

**Dateien:** `gui/init.ts:540–581, 729–776, 1967–2003`; `tests/gui-plugin.test.ts:730–777`

Die Zustände `idle`, `loading`, `ready` und `error` sind nachvollziehbar implementiert.

Bei einem Ladefehler:

- bleibt das Board-Feld deaktiviert;
- bleibt die Speicherschaltfläche deaktiviert;
- wird eine Wiederholung angeboten;
- verhindert auch die Save-Funktion selbst das Speichern.

Der Test kontrolliert zusätzlich einen Speicherkonflikt und die unveränderte Basis beim erneuten Versuch.

---

## 3.3 Hinweise H24–H28

| Finding | Bewertung | Ergebnis |
|---|---|---|
| H24 – GUI-Negativtests | 🟠 Teilweise | Bestehender Chat, Board-Ladefehler, Konflikt und verzögerter Agenten-Save ergänzt. Weitere Aktionen fehlen. |
| H25 – Testrealismus | ✅ Wesentliche Punkte bestätigt | Reservierte historische IDs, übernommene Board-Dateien, fehlende Session und echte zeitliche Überlappung verbessert. |
| H26 – Verwaiste Reparaturfälle | ✅ Bestätigt für regulär ladbare Daten | Strukturierte Reparaturliste und GUI-Anzeige vorhanden. Globale Ladefehler schränken sie weiterhin ein. |
| H27 – Dokumentation | 🟠 Teilweise | Review-Vorbehalt vorhanden; einzelne Schutzgarantien bleiben zu weitgehend. |
| H28 – Whitespace-Prüfung | 🟠 Teilweise | Vorgehen dokumentiert und für 65 Dateien erfolgreich. Vier Dateien bleiben außerhalb der dateibezogenen Freigabe. |

---

# 4. Kritische Findings

## 🔴 K28 – `removeTeam` löscht Sessions trotz abgelehnter Eigentumsprüfung

**Dateien:**

- `src/index.ts:493–567`
- `src/index.ts:4976–4999`
- `src/index.ts:5096–5128`
- `tests/review7.test.ts:458–487`

### Befund

Die neue Eigentumsprüfung in `finishDelegationCleanup()` funktioniert für sich genommen.

Wird eine Session nicht als temporäre Delegationssession bestätigt, verbleibt sie in `pendingDelegationCleanups` und die Funktion liefert einen Fehler zurück.

`removeTeam` führt anschließend folgende Schritte aus:

1. `retryPendingDelegationCleanups(team.id)` aufrufen.
2. Fehler in `cleanupErrors` aufnehmen.
3. Alle weiterhin vorgemerkten Session-IDs desselben Teams in `allSessions` übernehmen.
4. Für jede dieser IDs unmittelbar `ctx.session.remove()` ausführen.

Damit gelangt gerade eine wegen fehlender Eigentumsbestätigung zurückgewiesene Session anschließend in die ungeprüfte Löschschleife.

Die bereits gesammelten Fehler werden erst nach dieser Schleife ausgewertet.

### Auswirkung

Eine fremde oder reguläre Session kann unwiderruflich gelöscht werden, obwohl die zentrale Eigentumsprüfung sie ausdrücklich geschützt hat. Der RPC kann anschließend sogar einen Fehler melden, während der Chat bereits entfernt ist.

`stopTeam` übernimmt ebenfalls ungeprüfte persistierte Session-IDs in seine Interrupt-Liste. Dadurch kann eine fremde Session zumindest unterbrochen werden.

Der neue K24-Test kontrolliert Start und `stopTeam` auf den Erhalt der Session. `removeTeam` und unerwünschte Interrupts prüft er nicht.

### Fix

- Technische Delegationssessions ausschließlich über die zentrale Eigentumsprüfung bereinigen.
- In der regulären Löschschleife ausschließlich die bestätigte Team-Hauptsession behandeln.
- Bei fehlgeschlagener Eigentumsprüfung vor weiteren destruktiven Schritten abbrechen.
- Persistierte Bereinigungseinträge vor einem Interrupt ebenfalls verifizieren.

### Regressionstests

- Fremde Session bei `removeTeam`.
- Reguläre Session eines anderen Agenten.
- Frühere Agenten-Session mit irreführenden Delegationsmetadaten.
- Falsches Team und falscher Agent.
- Keine Einträge in `removedSessions` und `interruptedSessions` für zurückgewiesene Sessions.

**Bewertung:** Bootstrap-Blocker. K24 bleibt offen.

---

## 🔴 K29 – Fehlende oder unzureichend validierte Datendateien können die letzte Löschsicherung vernichten

**Dateien:**

- `src/index.ts:603–614`
- `src/index.ts:686–699`
- `src/index.ts:757–801`
- `src/index.ts:1303–1317`
- `src/index.ts:1640–1668`
- `src/index.ts:3426–3433`
- `tests/review8.test.ts:117–141`

### Befund

`deletionTargetExists()` behandelt eine fehlende `agents.json` beziehungsweise `teams.json` als Ergebnis `false`.

`recoverDeletionIntents()` interpretiert dieses Ergebnis als bestätigte Löschung und ruft `clearDeletionIntent()` auf. Diese Funktion entfernt das komplette Sicherungsverzeichnis rekursiv.

Das gilt auch für ein Journal mit `phase: "preparing"`.

Ein möglicher Ablauf:

1. Memory oder Teamdateien befinden sich bereits in `deletion-trash/`.
2. Der Vorgang wird unterbrochen.
3. Die zugehörige Datendatei fehlt beim nächsten Start.
4. Die Wiederherstellung wertet das fehlende Ziel als erfolgreiche Löschung.
5. Sicherung und Journal werden entfernt.

Auch eine syntaktisch lesbare Liste mit ungültigen Einträgen kann vor der vollständigen Datensatzvalidierung zu dieser Entscheidung führen. Die reguläre Validierung erfolgt erst später in `loadRecords()` beziehungsweise `loadTeams()`.

Hinzu kommt, dass die Datendateien im frühen Zielabgleich noch nicht dieselbe Symlink-Prüfung wie beim regulären Laden durchlaufen.

### Testlücke

Der Test ab `tests/review8.test.ts:117` verwendet ausdrücklich eine vorhandene, gültige und leere Agentenliste. Dieser Fall ist von einer fehlenden oder beschädigten Datendatei zu unterscheiden.

### Fix

- Zielabgleich mit drei Ergebnissen: vorhanden, bestätigt entfernt, unbestimmt.
- Vollständige Datensatz- und Pfadvalidierung vor dem Entfernen einer Sicherung.
- Bei fehlender oder unbestimmbarer Datengrundlage Sicherung und Journal erhalten.
- Einen nachvollziehbaren Reparaturfall melden.

### Regressionstests

Fehlende, unlesbare und teilweise ungültige Agenten- und Teamdateien jeweils mit vorhandener Sicherung sowie mit `preparing`-Journal prüfen.

**Bewertung:** Bootstrap-Blocker wegen möglichem endgültigem Datenverlust. K22 bleibt offen.

---

## 🔴 K30 – Externe Löschschritte besitzen weiterhin ungesicherte Absturzfenster

**Dateien:**

- `src/index.ts:415–426`
- `src/index.ts:796–799`
- `src/index.ts:4261–4275`
- `src/index.ts:4324–4339`
- `src/index.ts:4372–4405`
- `src/index.ts:4463–4483`
- `src/index.ts:4502–4536`
- `src/index.ts:4983–4999`

### Befund

Der Löschintent wird inzwischen frühzeitig geschrieben. Die konkreten externen Schritte werden weiterhin erst nach ihrer Ausführung oder überhaupt nicht dauerhaft erfasst.

Beispiele:

- Eine Session wird zuerst entfernt und anschließend in `deletedSessions` eingetragen.
- Eine Lead-Übergabe wird lediglich im lokalen Array `handedOffSessions` erfasst.
- Die Entfernung der alten Automation wird lediglich in `automationDeleted` festgehalten.
- Die wiederhergestellte Automations-ID wird zunächst im Arbeitsspeicher gesetzt. Das entsprechende anschließende Schreiben des Löschjournals kann unbemerkt fehlschlagen.

Bei einem Absturz zwischen diesen Schritten fehlen dem Neustart die notwendigen Informationen.

Eine besonders problematische Kombination ist:

1. Alte Automation erfolgreich entfernt.
2. Agentenpersistierung fehlgeschlagen.
3. Ersatzautomation erfolgreich erstellt.
4. Aktualisierung des Löschjournals fehlgeschlagen.
5. Erneute Agentenpersistierung fehlgeschlagen.

Die aktive Ersatzautomation kann anschließend ohne dauerhaft gespeicherte Zuordnung zurückbleiben.

### Weiterer Fehler

Scheitert die Wiederherstellung einer entfernten Automation selbst, enthält der Intent keine explizite Information über den vorherigen Automationsverlust. Die Wiederherstellung bereinigt lediglich bekannte Session-IDs und vorhandene Ersatzinformationen.

### Fix

- Externe Schritte vor ihrer Ausführung mit Ressourcentyp, Ziel-ID und bisherigem Zustand journalisieren.
- Danach den bestätigten Ausgang festhalten.
- Beim Start offene Schritte anhand des tatsächlichen Host-Zustands abgleichen.
- Bei fehlgeschlagener Journalaktualisierung keine weiteren vermeidbaren destruktiven Schritte ausführen.
- Nicht bestätigte Automationszustände als offene Reparaturfälle erhalten.

### Regressionstests

Abbruch unmittelbar nach Session-Entfernung, Lead-Wechsel, Automationslöschung und Ersatzanlage simulieren. Zusätzlich Journal- und Datendateifehler kombinieren.

**Bewertung:** Bootstrap-Blocker. Der Pausenschutz ist verbessert, die allgemeine Wiederholbarkeit aus K23 bleibt offen.

---

## 🔴 K31 – Indirekte Teamlöschung kann Teamdefinition und Session-Zuordnung dauerhaft verlieren

**Dateien:**

- `src/index.ts:804–859`
- `src/index.ts:4224–4231`
- `src/index.ts:4246–4275`
- `src/index.ts:4394–4405`
- `src/index.ts:4486–4526`

### Befund

Beim Entfernen eines Agenten können mehrere Teams betroffen sein. Wird das letzte Mitglied entfernt, werden auch Teamdateien und Teamchat bereinigt.

Die Persistierungsreihenfolge lautet:

1. Veränderte Teamliste speichern.
2. Veränderte Agentenliste speichern.

Schlägt der zweite Schritt fehl, versucht der Code die alte Teamliste erneut zu speichern.

Schlägt auch diese Rücknahme fehl oder endet der Prozess zwischen beiden Persistierungen, enthält `teams.json` bereits die veränderte beziehungsweise gelöschte Teamdefinition.

Der Agenten-Löschintent enthält keinen dauerhaften Snapshot der betroffenen Teamdefinitionen.

### Auswirkung

Beim Neustart kann der Agent weiterhin existieren und sein Teamverzeichnis wiederhergestellt werden, während das Team selbst aus `teams.json` verschwunden bleibt.

Bei einer teilweise fehlgeschlagenen Bereinigung besteht ein weiteres Problem: Die Session-ID eines indirekt entfernten Teams landet im Agenten-Intent. Der Agentenzweig von `reconcileDeletionIntents()` bereinigt ausschließlich die Session-Referenzen des Agenten.

Ein wiederhergestelltes Team kann dadurch weiter auf seinen bereits entfernten Teamchat verweisen.

### Fix

- Betroffene Teamdefinitionen und Änderungen an Lead, Session und Mitgliedschaften dauerhaft in die Löschtransaktion aufnehmen.
- Agenten- und Teamdateien beim Start gemeinsam abgleichen.
- Bestätigte Session-Löschungen ihrer konkreten Ressource zuordnen.
- Reparaturfall erhalten, solange eine betroffene Datei oder Zuordnung ungeklärt ist.

### Regressionstests

- Letztes Teammitglied entfernen, erfolgreiche Teampersistierung, fehlgeschlagene Agentenpersistierung, zusätzlich fehlgeschlagene Teamrücknahme.
- Absturz zwischen beiden Persistierungen.
- Mehrere betroffene Teams mit unterschiedlichen Leads und Sessions.
- Neustart mit vollständigem Board-, Nachrichten- und Sessionbestand.

**Bewertung:** Bootstrap-Blocker wegen möglichem Verlust vollständiger Teamdefinitionen.

---

## 🔴 K32 – Offene Löschjournale können später erfolgreich gespeicherte Änderungen überschreiben

**Dateien:**

- `src/index.ts:804–836`
- `src/index.ts:1292–1301`
- `src/index.ts:2751`
- `src/index.ts:3865–3867`
- `src/index.ts:4198–4206`
- `src/index.ts:4530–4543`
- `src/index.ts:4597–4617, 4641–4653`

### Befund

Die vorhandene Funktion `assertNoOpenJournal()` berücksichtigt Routine-Journale.

Offene Löschjournale werden separat in `listDeletionRepairs()` angezeigt. Eine entsprechende Mutationssperre fehlt.

Nach einer fehlgeschlagenen Löschung mit erfolgreich erzeugter Ersatzautomation bleibt der Löschintent bewusst erhalten. Der Benutzer kann vor dem nächsten Neustart weitere Änderungen speichern oder einen neuen Chat erzeugen.

Beim nächsten Start übernimmt die Wiederherstellung anschließend die im alten Löschintent gespeicherte Ersatzautomation und den zugehörigen Session-Snapshot, sofern der Agent noch eine aktivierte Routine besitzt.

Eine Prüfung auf zwischenzeitlich neuere Daten fehlt.

### Möglicher Ablauf

1. Löschversuch scheitert.
2. Ersatzautomation B wird erzeugt und im Löschintent festgehalten.
3. Vor dem Neustart wird erfolgreich ein neuer Chat mit Automation C erstellt.
4. Automation B wird im regulären Chatwechsel entfernt.
5. Neustart übernimmt aus dem alten Intent erneut B und dessen Session.

Damit kann ein neuerer, bereits erfolgreich gespeicherter Stand überschrieben werden. Die tatsächlich aktive Automation C kann ihre Zuordnung verlieren.

### Fix

- Lösch- und Routine-Reparaturfälle gemeinsam bei relevanten Mutationen berücksichtigen.
- Alternativ beziehungsweise zusätzlich vor einer Übernahme den erwarteten Ausgangszustand mit dem aktuellen Datensatz vergleichen.
- Ersatzautomation und Zielsession vor der Übernahme im Host bestätigen.
- Bei abweichendem neuerem Zustand keine automatische Rückschreibung durchführen.

**Bewertung:** Bootstrap-Blocker wegen möglicher Rücknahme eines späteren erfolgreichen Benutzer-Saves.

---

## 🔴 K33 – Git-Auswahlprüfung erlaubt weiterhin unbeschränkte Inhaltsausgaben

**Dateien:**

- `src/shell-policy.ts:349–395`
- `src/shell-policy.ts:507–591`
- `src/shell-policy.ts:641–658`
- `src/index.ts:3847–3863`
- `tests/permissions.test.ts:407–441`
- `tests/review7.test.ts:1116–1142`

### Befund A: Gemischte `git show`-Auswahl

`isSafeGitShowSelection()` akzeptiert die gesamte Auswahl, sobald mindestens ein Positionsargument eine zulässige explizite `rev:path`-Auswahl enthält.

Weitere Positionsargumente ohne Doppelpunkt werden dabei nicht als eigenständige Inhaltsauswahl zurückgewiesen.

Eine Kombination aus einer allgemeinen Revision und einem zulässigen Dateiobjekt kann dadurch insgesamt als sicher eingestuft werden.

Git behandelt mehrere angegebene Objekte als eigenständige Ausgaben. Die explizite Dateiauswahl beschränkt die daneben angegebene allgemeine Revision nicht.

### Befund B: Dateiendungen beweisen keinen Dateityp

Die neue Endungs-Whitelist lehnt beispielsweise `.github` und `src` ab.

Ein Verzeichnis, dessen Name auf einer erlaubten Endung wie `.ts`, `.json` oder `.md` endet, wird syntaktisch weiterhin als Datei akzeptiert.

Git-Pfadauswahlen können darunterliegende Dateien einschließen. Das betrifft auch historische Git-Bäume.

### Befund C: Unvollständige Klassifizierung von Inhaltsoptionen

`--check` ist als erlaubte Diff-Option registriert, gehört aber nicht zu den inhaltsliefernden Optionen der abschließenden Auswahlprüfung.

Damit kann die Anwesenheit eines zusätzlich zugelassenen Metadatenflags für eine positive Entscheidung genügen, obwohl `--check` problematische Diff-Zeilen ausgeben kann.

Die Policy muss die Wirkung der gesamten Optionskombination berücksichtigen.

### Fix

- Jede eigenständige Git-Objektauswahl vollständig bewerten.
- Gemischte allgemeine Revisionen und explizite Dateiobjekte konservativ behandeln.
- Dateityp beziehungsweise Pfadbereich zuverlässig bestimmen oder bei unklarer Auswahl `ask` beziehungsweise `deny` zurückgeben.
- Inhaltsliefernde Optionen einschließlich `--check` unabhängig von zusätzlichen Metadatenflags behandeln.
- Negative Tests sowohl für den Helper als auch für den registrierten Permission-Hook ergänzen.

**Bewertung:** Bootstrap-Blocker. Die in `README.md:79–80` dokumentierte Schutzgarantie ist weiterhin zu weitgehend.

---

## 🔴 K34 – Memory-Rollback kann externe Änderungen und bestätigte Tool-Appends überschreiben

**Dateien:**

- `src/index.ts:887–915`
- `src/index.ts:1506–1517`
- `src/index.ts:2869–2913`
- `src/index.ts:3308–3332`
- `src/index.ts:3530–3535`
- `tests/review8.test.ts:715–745`

### Befund A: Unterbrochene Operationskette

Die neue Prüfung kontrolliert, ob der aktuelle Dateiinhalt mit dem Ergebnis der letzten protokollierten Operation übereinstimmt.

Die Vollständigkeit der Operationskette zwischen dem ursprünglichen Save und dieser letzten Operation wird nicht kontrolliert.

Ein möglicher Ablauf:

1. Ursprüngliches Memory: `Alt`.
2. Editor speichert `Neu`.
3. Ein externer Prozess ersetzt das Memory mit `Extern`.
4. Das Memory-Tool liest `Extern` und ergänzt eine Notiz.
5. Die Agentenpersistierung des ursprünglichen Saves schlägt fehl.

Der aktuelle Dateiinhalt stimmt jetzt mit `lastOperation.after` überein.

Der Rollback beginnt jedoch mit `memorySaveOperation.before`, also `Alt`, und spielt lediglich die protokollierte Notiz erneut ein.

Der externe Inhalt `Extern` wird dadurch verworfen.

### Befund B: Begrenztes Operationsprotokoll

Das Operationsprotokoll wird auf 100 Einträge gekürzt.

Ist der ursprüngliche Save bei einer umfangreichen Folge weiterer Operationen nicht mehr enthalten, fällt die Wiederherstellung auf den alten Ausgangsinhalt zurück.

Damit können auch inzwischen erfolgreich bestätigte interne Änderungen verloren gehen.

### Fix

- Für jede nachfolgende Operation prüfen, ob `before` exakt dem vorherigen `after` entspricht.
- Bei einem Bruch der Kette einen Memory-Konflikt melden und die Datei unverändert lassen.
- Den zu einem laufenden Save gehörenden Protokollanfang bis zu dessen Abschluss erhalten.
- Bei fehlender Rekonstruktionsgrundlage keinen alten Inhalt ungeprüft zurückschreiben.

### Regressionstests

- Externe Änderung mit anschließendem Tool-Append.
- Externe Änderung mit anschließendem Tool-Replace und Append.
- Mehr als 100 Operationen während eines fehlgeschlagenen Saves.

**Bewertung:** Bootstrap-Blocker wegen möglichem Verlust fremder und bereits bestätigter Memory-Änderungen.

---

## 🔴 K35 – Fehlgeschlagene Journalisierung einer wiederhergestellten Routine kann doppelte aktive Automationen hinterlassen

**Dateien:**

- `src/index.ts:1727–1749`
- `src/index.ts:1839–1924`
- `src/index.ts:2723–2739`
- `src/index.ts:3092–3099`
- `src/index.ts:3228–3243`
- `src/index.ts:3985–3997`
- `tests/review8.test.ts:384–506`

### Befund

Die reguläre Wiederherstellung wurde deutlich verbessert. Bei einem erfolgreichen Journalschritt bleibt der tatsächliche Ersatzsession-Snapshot über wiederholte fehlgeschlagene Agentenpersistierungen erhalten.

Ein kombinierter Fehlerpfad bleibt offen:

1. Die ursprüngliche Session A fehlt oder ist archiviert.
2. Die Wiederherstellung erzeugt eine neue Session B mit Automation B.
3. Die Aktualisierung des Routine-Journals schlägt fehl.
4. Das anschließende Entfernen der frisch erstellten Automation schlägt ebenfalls fehl.

In `src/index.ts:1907–1913` wird der Fehler der kompensierenden Automationslöschung unterdrückt.

Das dauerhaft vorhandene Journal kennt weiterhin die frühere Session A.

Die aktive Automation B zielt jedoch auf die neu erzeugte Session B. Eine spätere Kandidatensuche anhand des alten Session-Snapshots kann diese Automation deshalb nicht zuverlässig wiederfinden.

Beim nächsten Wiederherstellungsversuch kann eine weitere Automation erstellt werden.

### Zusätzlicher Befund

Bei der Übernahme eines über die Signatur gefundenen neuen Kandidaten wird der Fehler des Journalschreibens in `src/index.ts:1748` und erneut in Zeile 1835 unterdrückt.

Die weitere Verarbeitung wird fortgesetzt, obwohl die dauerhafte Übernahme nicht bestätigt ist.

### Fix

- Die tatsächliche neue Zielsession vor der externen Automationsanlage dauerhaft festhalten.
- Unbestätigte Journalaktualisierungen als eigenständigen Fehlerzustand behandeln.
- Fehlgeschlagene Kompensationen sichtbar und dauerhaft erhalten.
- Eine weitere Automationsanlage verhindern, solange über den Verbleib der vorherigen Ersatzautomation keine eindeutige Aussage möglich ist.

### Regressionstests

- Neue Ersatzsession mit fehlgeschlagener Journalaktualisierung.
- Zusätzlich fehlgeschlagene Automationsbereinigung.
- Zwei weitere Neustarts mit den tatsächlich verbliebenen Sessions und Automationen.
- Übernahme eines Alt-Kandidaten nach Signatur mit erneutem Persistenzfehler.

**Bewertung:** Bootstrap-Blocker wegen möglicher mehrfacher Ausführung derselben Routine.

---

# 5. Warnungen

## 🟠 W66 – Legacy-Migration entfernt das alte Journal bei ungeprüft vorhandenem Ziel

**Datei:** `src/index.ts:1166–1204`

Die alte Automations-ID wird jetzt korrekt übernommen. Auch die stabile Transaktions-ID verbessert die Wiederholbarkeit.

Ist die Zieldatei jedoch bereits vorhanden, wird das alte Einzeljournal unmittelbar gelöscht.

Es wird vorher nicht kontrolliert, ob das vorhandene Ziel:

- lesbar und gültig ist;
- zum selben Agenten gehört;
- dieselbe Transaktion beschreibt;
- die bekannten Automations-IDs tatsächlich enthält.

Ein beschädigtes oder abweichendes Migrationsziel kann damit zur Entfernung der letzten vollständigen Ausgangsinformation führen.

**Fix:** Vor Entfernung der Legacy-Datei das Ziel vollständig laden, validieren und fachlich mit den erwarteten Migrationsdaten vergleichen. Bei Abweichung beide Dateien erhalten.

---

## 🟠 W67 – Die erste fehlgeschlagene Persistierung einer Delegationsbereinigung bleibt verlierbar

**Dateien:** `src/index.ts:473–491, 503–512, 541–565, 3620–3638, 3742–3749`; `tests/review8.test.ts:747–808`

Die Serialisierung über `withFileLock("delegation-cleanups-file", …)` ist korrekt und behebt den bisherigen Wettlauf zwischen veralteten Dateisnapshots.

Der neue Test startet allerdings bereits mit einem dauerhaft vorhandenen Bereinigungseintrag.

Scheitert bei einer neu erzeugten Delegationssession sowohl deren Entfernung als auch die erstmalige Persistierung der Bereinigungsvormerkung, existiert die Zuordnung möglicherweise ausschließlich im Arbeitsspeicher.

Ein anschließender Neustart kann sie verlieren.

Zusätzlich wird der detaillierte Fehler beim Start über `retryPendingDelegationCleanups().catch(() => undefined)` nicht vollständig bis zur Reparaturanzeige weitergereicht.

**Fix:** Die technische Session-Zuordnung frühzeitig dauerhaft erfassen, die Vormerkung erst nach bestätigter Bereinigung entfernen und den konkreten Persistenzfehler in der Reparaturanzeige verfügbar machen.

**Test:** Neu entstandene Delegation ohne vorhandene Cleanup-Datei, mehrfach fehlschlagende Session-Entfernung und fehlgeschlagene erste Dateipersistierung.

---

## 🟠 W68 – Direkte Secret-Regeln und Git-Helper bleiben teilweise unterschiedlich

**Dateien:** `src/permissions.ts:83–105, 112–172`; `tests/permissions.test.ts:17–47, 379–405`; `src/index.ts:3847–3863`

Die expliziten Zeichenklassen verbessern die Groß-/Kleinschreibungsabdeckung im verwendeten Testmodell.

Eine verbleibende Abweichung betrifft geschützte Verzeichnisnamen mit `.env.` im Segment.

Der Helper klassifiziert solche Segmente grundsätzlich als geschützt. Die nach einer `.env.example`-Ausnahme erneut angewendeten direkten Verzeichnisregeln erfassen `.env.`-Varianten hingegen nicht vollständig.

Beispielsweise wird ein entsprechend benanntes Konfigurationsverzeichnis mit darin liegender `.env.example` im aktuellen Testmodell anders behandelt als im Helper.

Außerdem verwendet `tests/permissions.test.ts` einen selbst implementierten Matcher. Dieser lässt `*` über Verzeichnisgrenzen hinweg passen und unterstützt ausdrücklich Zeichenklassen.

Die installierten Plugin-Typen bestätigen die Form der Permission-Ereignisse. Den tatsächlichen Matcher und die konkrete Ressourcenbildung für `read` und `grep` konnte ich damit nicht verifizieren.

Der eigene registrierte Permission-Hook behandelt ausschließlich `shell`.

**Fix:**

- Verzeichnisschutz für alle geschützten `.env.`-Varianten erneut anwenden.
- Eine gemeinsame Entscheidungsmatrix für verschachtelte Pfade und kombinierte Marker erstellen.
- Synthetische Ressourcen über die tatsächliche OpenCode-Permission-Auswertung kontrollieren.
- Die uneingeschränkte Host-Garantie in der README bis zur Verifikation einschränken.

---

## 🟠 W69 – Mitgliedschafts- und Lead-Wechsel sind nicht vollständig mit Team-Schreiboperationen koordiniert

**Dateien:** `src/index.ts:1405–1466, 3783–3793, 3833–3840, 4771–4939`

Die gemeinsamen Board- und Nachrichtensperren werden bei `removeTeam` und bei der Agentenlöschung verwendet. Die neuen Guards kontrollieren außerdem die inzwischen gültige Teamzugehörigkeit.

`saveTeam` verändert Mitgliedschaften und Lead-Zuordnung jedoch außerhalb dieser Ressourcensperren.

Zwischen der letzten Guard-Prüfung und dem eigentlichen Dateiwechsel liegen weiterhin asynchrone Arbeitsschritte in `writeFileAtomic()`.

Eine bereits begonnene Schreiboperation kann dadurch nach einem erfolgreich abgeschlossenen Rechteentzug übernommen werden.

Die neuen Parallelitätstests behandeln direkte Teamlöschungen. Ein angehaltener Dateiwechsel bei gleichzeitiger Mitgliedsentfernung oder einem Lead-Wechsel fehlt.

**Fix:** Änderungen an Mitgliedschaften und Lead-Zuordnung in dieselbe Ressourcensynchronisierung aufnehmen. Direkte Board- und Nachrichtenoperationen einschließlich ihres tatsächlichen Dateiwechsels gegen diese Änderungen koordinieren.

---

## 🟠 W70 – Weitere Automationsfehlerpfade können einen unvollständigen Agenten persistieren

**Dateien:** `src/index.ts:3056–3074, 3182–3207, 3308–3396`; `tests/review8.test.ts:847–899`

Der neue W62-Test bestätigt den verbesserten Pfad bei gleichzeitig fehlgeschlagenem Skill-Staging und fehlgeschlagener Automationsbereinigung.

Zwei andere Pfade bleiben problematisch.

### A. Journalfehler direkt nach Automationsanlage

Kann die neue Automation nach einem Journalschreibfehler nicht entfernt werden, wird der Agent in `src/index.ts:3064–3068` bereits persistiert.

Die Memory-Übernahme und das Skill-Staging werden erst später ausgeführt. Der Fehlerpfad verlässt die Funktion vorher.

Damit kann ein Agent mit aktiver Routine und noch nicht vollständig angelegten lokalen Ressourcen sichtbar werden.

### B. Persistenzfehler nach erfolgreichem Skill-Swap

Bei einem Fehler von `persist()` werden zunächst die bisherigen Skill-Dateien zurückgeholt.

Scheitert anschließend die Automationsbereinigung, kann `rollbackRoutineAfterFailure()` den neuen Agentendatensatz erneut persistieren.

Für diesen Pfad ist `persistIncomplete` weiterhin aktiv, weil der ursprüngliche Auslöser ein Persistenzfehler war.

Anschließend wird auch das Memory zurückgesetzt.

Die gespeicherte Agentenkonfiguration kann somit neue Skills beschreiben, während die Dateien und das Memory weiterhin dem alten Stand entsprechen.

**Fix:** Die Entscheidung zur endgültigen Agentenpersistierung vom bestätigten Zustand aller beteiligten Ressourcen abhängig machen. Einen unvollständigen Zustand als offenen Reparaturfall führen.

---

## 🟠 W71 – Skill-Backups sind nicht in allen Rücknahmefällen dauerhaft zugeordnet

**Dateien:** `src/index.ts:1547–1611, 1668–1674, 3367–3396`; `tests/review8.test.ts:901–937`

Die doppelt fehlgeschlagene Aktivierung und Rücknahme wird jetzt verständlich gemeldet. Der Test bestätigt den Erhalt des alten Backup-Inhalts.

Im separaten Rücknahmepfad `restoreSkillDirectory()` bestehen weitere Probleme:

- Ein erwartetes, aber fehlendes Backup wird ohne expliziten Fehler übersprungen.
- Das zuvor wegverschobene neue Verzeichnis wird im `finally`-Block entfernt.
- Eine dauerhaft strukturierte Zuordnung zwischen Backup, Agent und fehlgeschlagenem Speichervorgang fehlt.

Das reguläre Laden erzeugt Skill-Dateien anhand der gespeicherten Definitionen erneut. Ein vorhandenes abweichendes Backup bleibt dabei ohne dokumentierte Zuordnung.

**Fix:** Fehlende erwartete Backups als Rücknahmefehler behandeln. Bei unvollständiger Wiederherstellung alle noch benötigten Dateistände erhalten und über einen dauerhaften Reparatureintrag zuordnen.

---

## 🟠 W72 – Doppelte Session-Prüfung kann eine aktive Routine erneut von ihrem Chat trennen

**Dateien:** `src/index.ts:2673–2694, 4130–4141, 4597–4609, 4641–4653`; `tests/review8.test.ts:507–537`

`routineSessionNeedsRepoint()` überprüft zunächst die Session einer aktiven Routine.

Ist sie zu diesem Zeitpunkt vorhanden, ruft der RPC anschließend `ensureSession()` auf. Dort erfolgt eine zweite unabhängige Host-Abfrage.

Wird die Session zwischen beiden Abfragen archiviert oder entfernt, kann `ensureSession()` eine neue Session erzeugen und persistieren, ohne die bestehende Automation über die Routine-Transaktion umzuhängen.

Der vorhandene Test archiviert die Session bereits vor dem RPC-Aufruf. Er erreicht diesen Zwischenzustand daher nicht.

**Fix:** Die Session-Reparatur aktiver Routinen zentralisieren. Sobald eine Session tatsächlich ersetzt werden muss, muss der Austausch einschließlich der Automation in derselben Transaktion stattfinden.

---

## 🟠 W73 – Fehlerhafte Board-Meldungen bleiben nach erfolgreichem Retry sichtbar

**Dateien:** `gui/init.ts:173–177, 540–569, 729–775, 1281–1285, 1920`; `tests/gui-plugin.test.ts:730–777`

Ein fehlgeschlagener Board-Ladevorgang setzt `state.error`.

Weder der erneute Ladeversuch noch der anschließend erfolgreiche Ladevorgang entfernen diesen Fehler zuverlässig.

Dasselbe gilt für einen Board-Speicherkonflikt mit anschließendem erfolgreichem Speichern.

Dadurch kann die GUI gleichzeitig eine Erfolgsmeldung und einen veralteten Fehler anzeigen.

Der Regressionstest prüft die wieder aktivierte Bearbeitung und den erfolgreichen Toast. Das Verschwinden der vorherigen Fehlermeldungen wird nicht geprüft.

**Fix:** Board-Fehler dem jeweiligen Vorgang zuordnen und bei erfolgreicher Wiederholung gezielt entfernen. Fehler anderer gleichzeitig laufender Aktionen erhalten.

---

# 6. Hinweise

## 🟡 H29 – GUI-Testabdeckung weiterhin unvollständig

**Datei:** `tests/gui-plugin.test.ts:437–843`

Die zwölf GUI-Tests decken inzwischen die wichtigsten bereits beanstandeten Aktionen erheblich besser ab.

| GUI-Aktion | Erfolgsfall | Fehlerfall |
|---|---|---|
| Agent bearbeiten und speichern | ✅ | ✅ |
| Bestehenden Chat öffnen | ✅ | ✅ |
| Neuen Chat erzeugen | ✅ | ✅ |
| Board laden | ✅ | ✅ |
| Board speichern | ✅ | ✅ |
| Board erneut laden | ✅ | Teilweise |
| Verspäteter Agenten-Save | ✅ | ✅ |
| Verspätete Board-Ladeantwort | ✅ | Noch ergänzen |
| Verspäteter Team-Save | Noch ergänzen | Noch ergänzen |
| Verspäteter Board-Save | Noch ergänzen | Noch ergänzen |
| Verwaister Reparaturfall | ✅ | Teilweise |
| Skill-Dialog und Validierung | Offen | Offen |
| Import und Export | Offen | Offen |
| Bestätigungsdialoge | Offen | Offen |
| Abgelehnte Host-Capabilities | Offen | Offen |

**Empfehlung:** Die aus H24 verbliebenen Aktionen mit dem vorhandenen Host-Mock ergänzen. Insbesondere tatsächliche Payloads, Editorinhalt nach Fehlern und ausbleibende unerwünschte RPC-Aufrufe prüfen.

---

## 🟡 H30 – Einzelne neue Regressionstests prüfen weniger als ihr Name beschreibt

**Dateien:** `tests/review8.test.ts:172–201, 507–537, 539–629, 810–845, 847–899`

Konkrete Beispiele:

1. Der Test ab Zeile 172 beschreibt die Wiederherstellung weiterer unberührter Dateien. Die Fixture enthält lediglich einen konfliktbehafteten Memory-Eintrag.
2. Der Test ab Zeile 507 beschreibt fehlende Sessions; tatsächlich werden beide Sessions archiviert.
3. Der Zeitzonentest ab Zeile 585 kündigt zusätzlich die umgekehrte Abweichung an. Die gezeigte Fixture enthält ausschließlich übereinstimmende explizite Zeitzonen.
4. Der Parallelitätstest ab Zeile 810 prüft für den Tool-Rückgabewert lediglich `toBeTruthy()`. Eine fälschlich gemeldete erfolgreiche Übernahme wird dadurch nicht ausgeschlossen.
5. Der W62-Test beginnt mit `memory: "M"`. Nach dem Neustart wird der Memory-Zustand nicht kontrolliert. Die Journalerstellung verwendet `withoutMemory()`, und der Fehlerpfad führt einen Memory-Rollback aus.

**Empfehlung:** Testnamen und tatsächliche Fehlerabläufe angleichen. Bei der Wiederherstellung zusätzlich den festgelegten Memory-Zustand, die vollständigen Dateibestände und den konkreten Rückgabestatus prüfen.

---

## 🟡 H31 – Dokumentationsstatus und Schutzgarantien nachführen

**Dateien:** `README.md:79–80, 125–127`; `PLAN.md:178–193`; `STATUS.md:30, 50, 54–55, 61–64`

Positiv:

- Der Siebtreview-Bericht ist im Index enthalten.
- `PLAN.md` führt die aktuellen Korrekturen weiterhin unter `[~]`.
- Die Bootstrap-Freigabe ist noch nicht vorweggenommen.
- Der ausstehende Desktop-Test ist dokumentiert.

Zu korrigieren:

- `STATUS.md:30` nennt 23 Review-7-Tests. Der aktuelle Bestand umfasst **24**.
- Die Beschreibung vollständiger crash-sicherer Löschungen ist angesichts K29–K32 zu weitgehend.
- Die dokumentierte Git-Verzeichnissperre ist angesichts K33 nicht vollständig gewährleistet.
- Die vollständige Gleichwertigkeit der Secret-Regeln bleibt unbestätigt.
- Die Aussage, offene Journale blockierten sämtliche relevanten Änderungen, trifft auf offene Löschjournale nicht zu.
- Die Beschreibung der dauerhaft journalisierten Automationswiederherstellung benötigt eine Einschränkung für kombinierte Schreib- und Bereinigungsfehler.

**Empfehlung:** Bestätigte und offene Teilbefunde einzeln ausweisen. Den tatsächlichen Stand nach diesem Achtreview dokumentieren.

---

## 🟡 H32 – Dokumentierter Whitespace-Prüfweg deckt noch nicht sämtliche Repository-Dateien ab

**Dateien:** `AGENTS.md:31–38`; `src/shell-policy.ts:349–395`

Die dateibezogene Prüfung ist jetzt dokumentiert und für den überwiegenden Teil des Repositories anwendbar.

Die neue Endungsprüfung schließt jedoch die drei versteckten Konfigurationsdateien und den endungslosen Git-Hook aus.

Damit kann der Reviewer den beschriebenen Prüfweg weiterhin nicht vollständig für alle gestagten Dateien verwenden.

**Empfehlung:** Einen eng begrenzten, geprüften Prüfweg für diese konkreten Repository-Dateien dokumentieren oder den vollständigen Check durch den Hauptagenten mit nachvollziehbarem Ergebnis belegen. Die allgemeinen Secret- und Inhaltsregeln sollten erhalten bleiben.

---

# 7. Prüfung des Testbestands

## 7.1 Erhalt der bisherigen 142 Tests

| Kennzahl | Siebtreview | Achtreview | Differenz |
|---|---:|---:|---:|
| Testdateien | 10 | 11 | +1 |
| Tests insgesamt | 142 | 166 | +24 |
| Server-Tests | 72 | 72 | 0 |
| Review-7-Tests | 23 | 24 | +1 |
| Review-8-Tests | 0 | 19 | +19 |
| GUI-Plugin-Tests | 8 | 12 | +4 |
| Fehlgeschlagen | 0 | 0 | 0 |

Die 24 zusätzlichen Tests lassen sich vollständig zuordnen.

Die bisherigen sieben unveränderten Testdateien einschließlich der 72 Server-Tests besitzen gegenüber dem dokumentierten Siebtreview weiterhin dieselben Blob-IDs.

Die vorhandenen Review-7-, GUI- und Permission-Testfälle sind inhaltlich weiterhin auffindbar. Die Suche nach üblichen `skip`, `only`, `todo`, `fails`, `xit`- und `xdescribe`-Markierungen ergab keine Treffer.

**Bewertung:** Der Erhalt der 142 bisherigen Tests ist zahlenmäßig und anhand der überprüften Testfälle plausibel bestätigt.

Eine vollständige Garantie für den unveränderten Erhalt jeder früheren Assertion in den bearbeiteten Testdateien kann ich aufgrund des eingeschränkten historischen Blob-Zugriffs nicht geben.

## 7.2 Bewertung der 19 Review-8-Regressionstests

| Bereich | Tests | Bewertung |
|---|---:|---|
| K22 – Löschjournal | 4 | 🟠 Gute Standardfälle, fehlende und unvollständige Datendateien fehlen |
| K23 – Löschung und externe Ressourcen | 4 | 🟠 Pausenschutz und wiederholte Persistenzfehler bestätigt; kombinierte Absturzfälle fehlen |
| K25 – Routine-Recovery und Repoint | 2 | 🟠 Wesentliche Verbesserung; kombinierte Journalfehler und doppelter Session-Lookup fehlen |
| K26 – Zeitzonen | 2 | 🟠 Symmetrischer Codevergleich bestätigt, Testmatrix unvollständig |
| W57 – Legacy-Migration | 1 | 🟠 Regulärer Alt-ID-Fall bestätigt |
| H26 – Verwaistes Journal | 1 | ✅ |
| W58 – Externe Memory-Änderung | 1 | 🟠 Einfache Änderung bestätigt, unterbrochene Operationskette fehlt |
| W59 – Cleanup-Persistenz | 1 | 🟠 Bereits vorhandene Vormerkung geprüft |
| W61 – Nachrichtenparallelität | 1 | 🟠 Echte Überlappung vorhanden, Rechtewechsel fehlen |
| W62 – Skill-/Automationsfehler | 1 | 🟠 Geprüfter Fehlerpfad verbessert |
| W63 – Doppelte Skill-Rücknahme | 1 | 🟠 Backup-Erhalt bestätigt |
| **Summe** | **19** | |

## 7.3 Bewertung des Test-Harness

**Dateien:** `tests/harness.ts:40–41, 142–165, 221–268, 471–476`; `tests/review7.test.ts:218–315, 561–617, 714–751, 928–973`

Die wesentlichen Beanstandungen aus H25 wurden bearbeitet:

- Historische Session- und Automations-IDs können explizit reserviert werden.
- Die Wiederherstellungstests können tatsächlich neue IDs erzwingen.
- Team-Board und Nachrichten werden bei der Neustart-Fixture übernommen.
- Der Test für offene Routine-Journale arbeitet mit fehlender Session.
- Der Board-Parallelitätstest verwendet kontrollierte Promises für die zeitliche Überlappung.

Das verbessert die Aussagekraft gegenüber dem Siebtreview deutlich.

Für die nächste Runde sollten die Neustart-Fixtures zusätzlich den vollständigen Zustand unmittelbar nach verschiedenen unterbrochenen externen Schritten übernehmen.

---

# 8. GUI, SDK und Reparaturanzeige

## 8.1 Psychoscript-Migration

Die strukturelle Bewertung des Siebtreviews bleibt bestehen.

- `plugin.toml` und `gui/tsconfig.json` sind gegenüber dem dokumentierten vorherigen Stand unverändert.
- Die installierte Version von `@opencode/plugin` ist weiterhin 2.6.7.
- Der GUI-Typecheck ist erfolgreich.
- Die 18 Avatar-Assets sind weiterhin vorhanden.
- Die GUI-Aktionstests laufen erfolgreich.

Eine Rückkehr zum früheren Electron-Bundle ist weiterhin nicht erforderlich.

## 8.2 Reparaturfälle ohne Agentendatensatz

**Dateien:** `src/index.ts:4144–4181`; `src/gui/state.ts:54–61`; `gui/init.ts:1538–1547, 1575–1579`; `tests/gui-plugin.test.ts:829–842`

H26 ist für regulär ladbare Daten bestätigt.

Die Serverantwort enthält strukturierte Reparatureinträge für:

- Routine-Journale;
- Löschjournale;
- ausstehende Delegationsbereinigungen.

Die GUI kann diese Einträge unabhängig von Agentenkarten darstellen.

Eine Einschränkung besteht bei schwerwiegenden Ladefehlern: Der globale `assertLoaded()`-Guard in `src/index.ts:5136–5141` blockiert dann auch `list`. Der Konflikttest `tests/review8.test.ts:172–201` erwartet ausdrücklich eine abgelehnte Listenanfrage.

In solchen Fällen steht die strukturierte Reparaturübersicht nicht zur Verfügung. Ein separat lesbarer Diagnosezugang wäre sinnvoll.

## 8.3 Manueller Desktop-Test

Das erfolgreiche Erscheinen des Panels nach Reload ist laut Auftraggeber bestätigt.

Weiterhin ausstehend sind insbesondere:

- Agent erstellen, ändern und erneut öffnen;
- bestehenden Chat öffnen und neuen Chat erzeugen;
- Routine anlegen, pausieren, fortsetzen und ändern;
- Team anlegen, Lead ändern und Mitglieder bearbeiten;
- Board und Nachrichten unter realen Host-Bedingungen;
- Skill-Dateien, Import und Export;
- Bestätigungsdialoge und verweigerte Berechtigungen;
- Anzeige und Behandlung offener Reparaturfälle.

Der erfolgreiche GUI-Typecheck und die Mock-Tests liefern hierfür eine gute Grundlage. Der vollständige Desktop-Nachweis steht weiterhin aus.

---

# 9. Gitleaks, Dokumentation und Bootstrap-Gate

## 9.1 Lokale Gitleaks-Prüfungen

Nach Angabe des Auftraggebers wurden beide Prüfungen erfolgreich durchgeführt:

```bash
gitleaks dir . --redact --config .gitleaks.toml
```

```bash
gitleaks git --pre-commit --staged --redact --config .gitleaks.toml
```

Ich habe diese Befehle entsprechend der Review-Policy nicht selbst ausgeführt.

Der Hook `scripts/githooks/pre-commit` ist im Git-Index weiterhin mit dem ausführbaren Dateimodus `100755` enthalten.

Nach weiteren Änderungen sollten beide zuständigen lokalen Prüfungen erneut durchgeführt und dem tatsächlich geprüften Stand zugeordnet werden.

## 9.2 Review-Dokumentation

Die bisherige Review-Historie einschließlich des Siebtreviews ist vollständig im gestagten Stand auffindbar.

Die Konvention in `docs/reviews/README.md:3–9` sieht die Ablage durch den Hauptagenten vor.

Vorgesehener Dateiname für diesen Bericht:

`docs/reviews/2026-12-23-achtreview.md`

Ich habe keine Datei angelegt.

## 9.3 Bootstrap-Ausnahme

Die einmalige Bootstrap-Ausnahme aus `AGENTS.md` bleibt grundsätzlich verfügbar.

Ihre Voraussetzungen sind derzeit nicht vollständig erfüllt:

| Voraussetzung | Status |
|---|---|
| Erfolgreiche lokale Quality-Chain | ✅ |
| Lokale Secret-Prüfungen | Laut Auftraggeber erfolgreich |
| Unabhängiges Review durchgeführt | ✅ |
| Kritische Findings behoben | ❌ |
| Wichtige Findings ausreichend abgesichert | ❌ |
| Vollständiger Desktop-Klicktest | ⏳ |
| Positives Review-Ergebnis | ❌ |
| Initial-Commit zulässig | ❌ |
| Bootstrap-Push zulässig | ❌ |

---

# 10. Voraussetzungen für das Neuntreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K28:** Eigentumsprüfung für sämtliche nachträglichen Session-Löschungen und Interrupts durchsetzen.
- [ ] **K29:** Fehlende, unvollständige oder ungeprüfte Datendateien dürfen keine Löschsicherung entfernen.
- [ ] **K30:** Externe Löschschritte einschließlich Lead-Übergaben und Automationsänderungen dauerhaft und absturzfest erfassen.
- [ ] **K31:** Indirekte Teamlöschung einschließlich Teamdefinition, Session und mehrfachem Persistenzfehler wiederherstellbar machen.
- [ ] **K32:** Veraltete Löschjournale vor dem Überschreiben neuerer Datensätze absichern.
- [ ] **K33:** Gemischte Git-Objektauswahlen, Verzeichnisse mit Dateiendung und kombinierte Inhaltsoptionen absichern.
- [ ] **K34:** Vollständige Memory-Operationskette prüfen und bei fehlender Rekonstruktionsgrundlage den aktuellen Inhalt erhalten.
- [ ] **K35:** Doppelte Automationen bei kombinierter fehlgeschlagener Journalisierung und Kompensation verhindern.

## Priorität 2 – Funktionale Korrekturen

- [ ] W66 – Bestehendes Legacy-Migrationsziel verifizieren.
- [ ] W67 – Erstmalig fehlgeschlagene Delegationspersistierung absichern.
- [ ] W68 – Tatsächliche Host-Semantik und vollständige Secret-Matrix überprüfen.
- [ ] W69 – Mitgliedschafts- und Lead-Wechsel mit Team-Schreiboperationen koordinieren.
- [ ] W70 – Weitere unvollständige Agentenpersistierungen bei Automationsfehlern verhindern.
- [ ] W71 – Skill-Rücknahmen und Backup-Zuordnung dauerhaft reparierbar halten.
- [ ] W72 – Session-Reparatur aktiver Routinen zentralisieren.
- [ ] W73 – Veraltete Board-Fehlermeldungen nach erfolgreicher Wiederholung entfernen.

## Priorität 3 – Qualität und Dokumentation

- [ ] H29–H32 berücksichtigen.
- [ ] Bestehende 166 Tests erhalten.
- [ ] Regressionstests für die kombinierten Fehlerabläufe ergänzen.
- [ ] Verzögerte Team- und Board-Saves einschließlich Fehlerantworten prüfen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` erneut erfolgreich durchführen.
- [ ] Vollständiges `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Lokale Gitleaks-Prüfungen durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS einschließlich korrekter Testzahlen aktualisieren.
- [ ] Vollständigen aktuellen Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Entscheidung

**🔴 Keine Freigabe für den Bootstrap-Commit. Nachreview erforderlich.**

Die 166 erfolgreichen Tests bestätigen einen erheblich verbesserten Stand. Besonders die Editor-Generationen, der Board-Ladezustand, die reguläre Routine-Wiederherstellung und die erweiterten Neustarttests sind überzeugende Fortschritte.

Ausschlaggebend für die verweigerte Freigabe sind die weiterhin möglichen Löschungen fremder Chats, die ungesicherte Entfernung von Sicherungen, der Verlust von Teamdefinitionen, die Überschreibung neuerer Datenstände und die verbliebenen Berechtigungslücken.

Ein weiterer Korrektur- und Review-Durchlauf ist vor dem ersten Commit erforderlich.

**Reviewer-Aktionen:** Keine Repository-Dateien geändert, kein Commit, kein Push, keine eigene Gitleaks-Ausführung.
