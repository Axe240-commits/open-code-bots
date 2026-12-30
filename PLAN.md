# Projektplan – OpenCode Bots

Stand: 30.12.2026

Dieses Dokument ist das **Endziel und das Goal-System**. Es wird von oben nach unten abgearbeitet.

`STATUS.md` beschreibt den aktuellen Stand, `docs/reviews/` die Review-Berichte.

Legende: `[x]` erledigt · `[~]` in Arbeit · `[ ]` offen

---

## Endziel (Goal)

**OpenCode Bots ist die lokale Agenten- und Team-Leiste, mit der ein Einzelentwickler oder ein kleines Team spezialisierte KI-Bots dauerhaft beschäftigt.**

Ein Bot hat eine Rolle, ein Modell, einen Arbeitsordner, Skills, ein eigenes Gedächtnis, klare Rechte und einen eigenen Chat. Ein Team hat einen Lead, ein gemeinsames Board und delegiert Teilaufgaben. Routinen und Trigger lassen Bots selbstständig arbeiten. Eine Zentrale zeigt jederzeit, was läuft, was Freigaben braucht, was es gekostet hat und was schiefging. Alles bleibt lokal und portabel; keine Secrets im Plugin, keine Cloud-Pflicht.

### Woran wir erkennen, dass das Endziel erreicht ist

- Ein neuer Nutzer kann in unter 15 Minuten einen ersten Bot anlegen, ihm eine Aufgabe geben und das Ergebnis sehen.
- Ein Bot bleibt über Wochen derselbe Agent: Memory, Chat und Konfiguration überleben Neustarts, Updates und beschädigte Dateien.
- Ein Team-Lead kann eine Aufgabe zerlegen, an Mitglieder delegieren und ein belastbares Gesamtergebnis liefern, ohne dass Rechte oder Kontext aus dem Team ausbrechen.
- Routinen und Trigger laufen zuverlässig; Läufe, Kosten und Fehler sind sichtbar und begrenzbar.
- Freigaben sind an einer Stelle sichtbar und lassen sich ohne Sitzungswechsel erteilen.
- Die Kern-Workflows funktionieren auf macOS, Windows und Linux mit einer unterstützten OpenCode-Version.
- Jede Kernansicht hat leere, ladende und fehlerhafte Zustände; die wichtigsten Abläufe sind per Tastatur bedienbar.
- Daten lassen sich sichern, exportieren, importieren und wiederherstellen; Migrationen zerstören keine bestehenden Agenten, Teams oder Sessions.
- Installation, Update und Rollback sind dokumentiert und reproduzierbar.
- `npm run check`, Server-Tests, Secret-Scan und Reviewer-Bot sind grün; der Review-Bericht liegt im Repo.

### Bewusst nicht Teil des Endziels

- Kein Cloud-SaaS, kein Multi-Tenant-Betrieb, kein Bot-Marktplatz.
- Keine zweite Hindsight-Bridge, kein eigenes Retain, keine Tag-Namespaces.
- Keine autonomen Finanz-, Kauf- oder Löschaktionen ohne menschliche Freigabe.
- Keine native iOS-/Android-App; Mobile zuerst als responsive Web-/PWA-Oberfläche.
- Keine unbegrenzte Autonomie: Limits und Freigaben bleiben wirksam.

---

## Produktprinzipien

1. **Lokal zuerst.** Daten und Sessions gehören dem Nutzer. Externe Dienste nur dort, wo der Nutzer sie ausdrücklich anbindet.
2. **Mensch behält Kontrolle.** Rechte sind fail-closed; destruktive oder nach außen wirkende Aktionen brauchen eine Freigabe, sofern das Preset sie nicht ausdrücklich erlaubt.
3. **Daten nie zerstören.** Ladefehler blockieren Schreibvorgänge, statt Bestandsdaten zu überschreiben. Neue Felder sind optional mit Defaults.
4. **Ein klarer Kern-Workflow.** Bot anlegen → Chat/Aufgabe → Ergebnis → Routine/Team → Zentrale. Alles andere ordnet sich dem unter.
5. **Qualität ist Teil des Features.** Kein Goal gilt als fertig ohne Tests, Fehlerzustände, Doku und Review.
6. **Ehrlich kennzeichnen.** Beta-Funktionen werden als Beta benannt, nicht als fertig verkauft.

---

## Definition of Done (für jedes Goal)

Ein Goal ist erst fertig, wenn alle Punkte erfüllt sind:

- [ ] Fachliche Akzeptanzkriterien des Goals sind erfüllt.
- [ ] Happy Path und mindestens ein Fehler-/Missbrauchsfall sind automatisiert getestet.
- [ ] `npm run check` ist grün (Lint, Typecheck, Tests, GUI-Build).
- [ ] GUI-Änderungen: Psychoscript-GUI unter `gui/` gepflegt und mit `npm run typecheck` gegen die Contract-Typen geprüft (kein `.cjs`-Bundle; Manifest `plugin.toml` und ggf. `icons/` aktuell).
- [ ] Keine bestehenden Agenten-, Team- oder Sessiondaten werden zerstört; Migration/Defaults sind getestet.
- [ ] Leere, ladende und fehlerhafte Zustände sind für neue Ansichten umgesetzt.
- [ ] Sicherheitsrelevante Änderungen: Rechte, Pfade, Secrets und Außenwirkungen geprüft.
- [ ] `README.md`, `PLAN.md`, `STATUS.md` und ggf. `docs/` sind aktualisiert.
- [ ] Reviewer-Bot-Review ist durchgeführt; kritische/wichtige Findings sind behoben.
- [ ] Review-Bericht liegt unter `docs/reviews/`.
- [ ] CI ist grün; Merge über PR gegen `main`.

---

## Goal 0 – Sicherer erster Push (Gate 0)

**Ziel:** Der aktuelle Funktionsstand ist reviewt, getestet und sicher veröffentlicht. Erst danach beginnt die nächste Ausbaustufe.

### 0.1 Kritische Review-Findings beheben

- [x] **K1 – Shell-Rechte:** `readonly`/`review` sind fail-closed; nur geprüfte Lese-/Testbefehle werden per Permission-Hook freigegeben.
- [x] **K2 – Team-Isolation:** Delegationen nutzen eigene Sessions, prüfen Mitgliedschaft/Agent pro Aufruf und räumen im `finally` auf; Server-Tests decken Isolation, parallele Teams und Mitgliedsentfernung ab.
- [x] **K3 – Ladefehler:** Beschädigte oder unlesbare `agents.json`/`teams.json` blockieren RPC und Tools, statt Daten zu überschreiben; Regressionstests decken Ladefehler, ungültige IDs und Skill-Dateifehler ab.
- [x] **K4 – Shell-Policy/Secret-Schutz (Zweitreview):** `gh auth`/`gh status` nur ohne Argumente, `gh`-Leseoptionen per Whitelist (keine `--show-token`), Testbefehle nur mit exakt erlaubten Argumenten; Secret-Read-Guards in allen restriktiven Presets; Permission-Hook lockert ein vorhandenes `deny` nicht; `.env`-Regressionstest und Negativtests.
- [x] **K5 – Routine beim Chatwechsel (Zweitreview):** Alte Automation-ID bleibt bis zur bestätigten Löschung erhalten; `createFreshSession` persistiert nicht mehr selbst; bei Fehler wird die alte Zuordnung wiederhergestellt (oder die Routine nur bei bestätigtem Fehlen deaktiviert); Test mit `failNextAutomationDelete`.
- [x] **K6 – Lead-Übergabe beim Löschen (Zweitreview):** Teamchat wird vor jeder destruktiven Änderung an den neuen Lead übergeben; vorübergehender `switchAgent`-Fehler bricht das Löschen ab; nur bestätigt fehlende Sessions werden aus der Zuordnung entfernt; Test mit `failNextSwitchAgent`.
- [x] **K7 – Shell-Allowlist (Drittreview):** Git-Argumente pro Unterbefehl positiv validiert (keine externen Dateivergleiche, keine Secret-Pfade), `gh api` nur GET mit vollständiger Options-Allowlist, npm-Skripte exakt (`test`, `check`, `lint`, `typecheck`), Vitest-Reporter und Oxlint-Formate per Allowlist; Secret-Guards auch für `grep`; Regressionstests für benutzerdefinierte Reporter, unbekannte API-Optionen, fremde Skripte und Secret-Pfade.
- [x] **K8 – Pausierte Routine (Drittreview):** Tri-state Pausenzustand (`paused`/`active`/`missing`/`unknown`); unbekannter Zustand bricht vor dem Löschen ab; schlägt Pause + Bereinigung der Ersatzautomation fehl, bleibt deren ID sichtbar und reparierbar gespeichert; Persistenzfehler werden nicht verschluckt; Tests für `newChat` und normale Routineänderungen.
- [x] **K9 – Symlink-Grenzen (Drittreview):** `realpath`-Prüfung für Memory-, Team-Board-/Nachrichten- und JSON-Lesepfade, alle rekursiven Löschziele und Verzeichnisanlage; Regressionstest mit Symlinks für `memory`, `skills` und `teams` inkl. Lesen, Speichern, Agenten- und Teamlöschung; externe Dateien bleiben unverändert.
- [x] **K10 – Memory-Konflikt (Drittreview):** Vergleich und Schreiben des Memory unter derselben Dateisperre; unverändertes Memory wird nicht neu geschrieben; `commitRoutineFailure` überschreibt kein Memory und verschluckt keine Persistenzfehler; Test mit angehaltenem Save, Tool-Append und anschließendem Abschluss.
- [x] **K11 – Git-Argumentparser (Viertreview):** Git-Optionen werden pro Unterbefehl mit erwarteten Wertigkeiten und Validatoren geparst; optionale Werte nur eindeutig (`=` oder freistehend gefolgt von keinem Positionsargument); `--`-Pfadtrenner, numerische Log-Limits, `--raw` und `--abbrev=12` unterstützt; Positionsargumente nach optionalen/benötigten Optionen werden nie übersprungen; Negativtests für `git show --pretty :.env`, `--max-count 5 :.env` und weitere Secret-Pfade in beiden Presets.
- [~] **K12 – Persistenzfehler nach Automationserstellung (Viertreview, Nachreview im Siebtreview ausstehend):** Schreibbarkeits-Preflight und Journal v2 pro Vorgang (`routine-journals/<txId>.json`) vor externen Routineänderungen; Journal hält Agenten-ID, alten/neuen Record inkl. Session-Snapshot (`sessionID`, `sessionDirectory`, `previousSessions`) und Routine, alte/neue Automation-ID sowie neuen Record; finale Persistenzfehler kompensieren (Automation löschen, Session/Routine zurückrollen) oder bewahren das Journal bei fehlgeschlagener Bereinigung; Neustart übernimmt Automation und Session gemeinsam, auch bei fehlender `agents.json`, ohne Duplikat; offene Journale blockieren konkurrierende Saves/Entfernungen; Tests für `newChat`/normalen Save inkl. mehrstufiger Neustart-Simulation. Erledigt-Markierung erst nach bestätigtem Nachreview.
- [~] **K13 – Server-Adaptervertrag (Fünftreview, Nachreview ausstehend):** Der Server-Harness bildet exakt den installierten Adapter (`@opencode/plugin@2.6.7`: nur `automation.create/list/delete`) ab; pausierte oder nicht bestimmbare bestehende Routinen blockieren Routineänderungen und `newChat` vor jedem destruktiven Aufruf mit verständlicher Meldung; unverwandte Felder bleiben speicherbar, aktive Routinen funktionieren; Regressionstests für Vertrag und Pausenschutz.
- [~] **K14 – Journal pro Vorgang und offene Reparaturfälle (Fünftreview, Nachreview ausstehend):** Ein Journal pro Transaktion; Wiederherstellung auch für noch nicht persistierte neue Agenten und bei fehlender `agents.json`; offene Journale bleiben auffindbar und blockieren konkurrierende Saves; verwaiste Automationen werden beim Laden erkannt und zugeordnet; Regressionstests inkl. finalem Persistenz- und Bereinigungsfehler.
- [~] **K15 – Session-Snapshot im Journal (Fünftreview, Nachreview ausstehend):** Neustart stellt Automation und Session gemeinsam wieder her (`sessionID`, `sessionDirectory`, `previousSessions`); `ensureSession` erzeugt keine Zusatzsession, erneutes Speichern keine Zusatzautomation; zweiter Neustart bleibt konsistent; Regressionstests.
- [~] **K16 – Einheitliche Secret-Dateidefinitionen (Fünftreview, Nachreview ausstehend):** Gemeinsame Regel für Git-Pfadprüfung und allgemeine Lese-Guards (Präfixe, Unterordner, erweiterte Env-Namen, `.env.example` erlaubt, Glob-/Bracket-Muster abgelehnt); Tests für beide restriktiven Presets.

### 0.2 Warnungen beheben

- [x] **W1 – Skill-Isolation:** Nur zugewiesene Skill-IDs sind nutzbar; benutzerdefiniertes `deny` bleibt autoritativ.
- [x] **W2 – Routinen:** Nur bei relevanten Änderungen neu anlegen; Löschfehler werden nicht mehr verschluckt.
- [x] **W3 – Neuer Chat:** Routine wird kontrolliert auf die neue Session umgestellt (transaktional, alte Zuordnung bleibt bei Fehler erhalten; pausierter Zustand wird übernommen).
- [x] **W4 – Session-Verlust:** Nur bei bestätigtem Nichtvorhandensein wird eine Ersatzsession erzeugt.
- [x] **W5 – Parallele Schreibzugriffe:** Memory, Board und Nachrichten sind gelockt; parallele Appends getestet.
- [x] **W6 – Pfadprüfung:** IDs werden beim Laden validiert; Dateipfade bleiben im vorgesehenen Verzeichnis.
- [x] **W7 – Agent löschen:** Bestätigung nennt betroffene Teams; beim Lead-Wechsel bleibt der Team-Chat erhalten, ein vorübergehender Fehler bricht das Löschen ab (siehe K6).
- [x] **W8 – Custom-Cron:** Der Bearbeitungsmodus wird separat gespeichert und bleibt erreichbar.
- [x] **W9 – Export:** Avatar, Skills und Konfiguration bleiben im Export/Import erhalten.
- [x] **W10 – Doku:** Persönlichen Infrastruktur-Hostnamen aus `STATUS.md` entfernt und durch eine allgemeine Beschreibung ersetzt.
- [x] **W11 – Delegationslimit:** Zähler pro Team-Chat (stabil über mehrere Modellschritte/Message-IDs), zurückgesetzt bei `runTeam` und `stopTeam`.
- [x] **W12 – Server-Tests:** Harness und Server-Suite (72 Tests, Stand Fünftreview-Nacharbeit) decken die zentralen RPC-/Tool-/Session-Flows ab.
- [x] **W13 – Gitleaks:** CI scannt die vollständige Historie per CLI (gepinnte Version), nicht nur einen Commitbereich.
- [x] **W14 – CI-Rechte:** Workflow deklariert `pull-requests: read`; die Gitleaks-Action wurde durch die gepinnte CLI ersetzt, daher keine Action-Env nötig.
- [x] **W15 – Pausierte Routinen:** Pausenzustand wird beim Neuanlegen nach `newChat`/Speichern übernommen; Fehler beim Pausieren räumt die neue Automation auf.
- [x] **W16 – Automations-Abfrage:** Dreiwertige Suche (`present`/`missing`/`unknown`); nur bestätigt fehlende Automationen werden repariert, unklare API-Fehler erzeugen kein Duplikat.
- [x] **W17 – Skill-IDs:** Wildcard-/fremde `as-`-IDs werden bei Speichern und Import abgelehnt; `custom.ask` erlaubt nur zugewiesene Skills.
- [x] **W18 – Delegationsergebnis:** Team, Mitgliedschaft, Lead und Agent werden vor dem Board-Schreiben erneut geprüft; verspätetes Ergebnis eines entfernten Mitglieds landet nicht auf dem Board.
- [x] **W19 – Delegation stoppen:** `stopTeam` unterbricht laufende Delegationssessions; Test deckt das ab.
- [x] **W20 – GUI-Delegationen:** Aktive Delegationssessions sind im `TeamView` exponiert; GUI erkennt sie für Benachrichtigungen und Status.
- [x] **W21 – Delegationslimit pro Team-Chat:** Limit gilt pro Team-Chat statt pro Message-ID (siehe W11); Reset bei `runTeam` und `stopTeam`; einheitlich in README, STATUS, PLAN und Agentenanweisungen dokumentiert; Test über mehrere Message-IDs.
- [x] **W22 – Veraltete Editoren:** `save`, `setMemory` und `setTeamBoard` lehnen veraltete Basisinhalte ab; GUI verfolgt Memory-/Board-Basis; Schreibzugriffe sind gelockt.
- [x] **W23 – Symlink-sichere Pfade:** Schreibpfade werden per `realpath` gegen den Datenordner geprüft; Skill-Dateien werden atomar geschrieben; Test mit Symlink-Ausbruch.
- [x] **W24 – Session-Fehler:** Alle Aufrufer nutzen strukturierte Not-found-Helfer; generisches „not found“ oder ENOENT löst keine Ersatzsession aus; Test.
- [x] **W25 – Fehler sichtbar machen:** `ensureTeamSession` und `saveTeam` melden fehlgeschlagenen Agentenwechsel/Ordnerwechsel; `saveAgent` verschiebt vor der Routineänderung und bricht bei Fehler ab.
- [x] **W26 – Readonly-Grundregel (Drittreview):** Grundregel `ask` statt `deny`, Permission-Hook entscheidet konsistent allow/deny und hebt ein bestehendes Host-`deny` nie auf; Integrationstest mit tatsächlichem Grundeffekt und Host-`deny`.
- [x] **W27 – Gemischte Automationsabfragen (Drittreview):** Globale Liste und direkte Abfrage sind autoritativ, verzeichnisbezogene Liste nur ergänzend; unvollständige/widersprüchliche Ergebnisse bleiben `unknown`; GUI zeigt `unknown` sichtbar statt „Routine aktiv“; Test.
- [x] **W28 – `newChat`-Rollback (Drittreview):** Session-ID, Verzeichnis, `previousSessions` und Routine werden bei Fehler wiederhergestellt; verwaiste neue Session wird bestmöglich entfernt; Persistenzfehler werden nicht verschluckt; Test prüft unveränderte Session.
- [x] **W29 – Mehrstufige Rollbacks (Drittreview):** Agentenlöschung rollt bereits übergebene Teamchats bei späterem Übergabe- oder Automationsfehler zurück; `saveTeam` rollt Lead-Wechsel bei Move-Fehler zurück; `saveAgent` rollt Session-Move bei Routine-Löschfehler zurück; Tests für alle Kombinationen.
- [x] **W30 – Delegationsabbruch (Drittreview):** Aktive Delegation wird vor der Session-Erstellung registriert und bei `stopTeam` vor dem Interrupt als abgebrochen markiert; Abbruch während Erstellung/Warten und über `AbortSignal`; kein Prompt/Board-Ergebnis nach Abbruch; GUI-Menü „Team stoppen“; Tests.
- [x] **W31 – GUI-Aktualisierung (Drittreview):** Delegationssession registriert/entfernt `pushChanged`; GUI aktualisiert bei unbekannter Freigabe-Session und prüft erneut, mit `agentSidebarTeamId`-Metadaten als Fallback; Test für sofortiges Event.
- [x] **W32 – Not-found-Erkennung (Drittreview):** Nur eindeutige `SessionNotFound`/`AutomationNotFound`-Klassen, Codes oder exakte Meldungen gelten als fehlend; mehrdeutige 404-Antworten entfernen keine Zuordnung; Test.
- [x] **W33 – Vitest-Reporter (Viertreview):** `basic` aus der Allowlist entfernt; nur im installierten Vitest tatsächlich vorhandene Reporter erlaubt; Test gleicht die Allowlist mit `ReportersMap` in `node_modules/vitest` ab.
- [x] **W34 – Memory/Routine-Reihenfolge (Viertreview):** Routineänderung erfolgt vor dem Memory-Schreiben und rollt bei Memory-Konflikt bestmöglich zurück; Test mit fehlgeschlagenem Automationslöschen prüft unverändertes Memory, Session und Routine.
- [x] **W35 – `newChat`-Historie (Viertreview):** Alte Session wird erst nach erfolgreicher Erstellung der Ersatzsession zu `previousSessions` hinzugefügt; Test mit `failNextSessionCreate` prüft Speicher- und Neustartzustand.
- [x] **W36 – Sichtbare Rollback-Fehler (Viertreview):** Fehlgeschlagene Rücknahmen (Lead-Übergabe, Team-Move, Session-Move) melden den Fehler zusammen mit dem tatsächlichen Session-Zustand (`describeSessionState`); Tests für alle drei Kombinationen.
- [x] **W37 – Später Delegationsstopp (Viertreview):** Delegation bleibt bis zur endgültigen Board-Übernahme registriert; Abbruch wird unmittelbar davor erneut geprüft; `stopTeam` sammelt `session.interrupt`-Fehler und wirft sie sichtbar; Tests für Stopp während Kontextabruf, Session-Bereinigung und Interrupt-Fehler.
- [x] **W38 – Interne Symlink-Isolation (Viertreview):** `assertNoSymlinkEscape` verlangt exakte Übereinstimmung des realen Pfads; Board-/Nachrichten-Dateien werden bei Team-Save und -Löschung sowie bei Agentenlöschung mitgeprüft; Test mit Quer-Symlink zwischen zwei Team-Boards (Lesen, Schreiben, Speichern, Löschen) und unveränderten Fremdinhalten.
- [x] **W39 – Memory nicht in `agents.json` (Viertreview):** `persist()` und Laden/Speichern entfernen das Memory-Feld; Tests prüfen Speichern, Ersetzen, Leeren und Altbestand ohne Memory-Inhalte in `agents.json`.
- [x] **W40 – Verankerte Not-found-Erkennung (Viertreview):** Tags/Codes exakt verankert verglichen, Status nur 404/undefiniert, untergeordnete oder unbekannte 404-Meldungen abgelehnt; Tests für Session und Automation mit exakten und längeren Tags/Codes.
- [~] **W41 – Bestehende Routine bei finalem Persistenzfehler (Fünftreview, Nachreview ausstehend):** Aktiver Alt-Zustand wird samt Session wiederhergestellt bzw. die alte Routine nach erfolgreicher Ersatzbereinigung neu angelegt; pausierte Routine wird nie gelöscht; Runtime, Datei, Neustart und erneutes Speichern getestet.
- [~] **W42 – Memory-Rollback bei finalem Persistenzfehler (Fünftreview, Nachreview ausstehend):** Memory wird unter gemeinsamer Sperre mit dem Record zurückgerollt; zwischenzeitliche Tool-Appends bleiben erhalten; neue Memory-Dateien werden bei Neuerstellung entfernt; Neustartkontrolle.
- [~] **W43 – Delegationsabbruch während Board-Übernahme (Fünftreview, Nachreview ausstehend):** Guard wird innerhalb der Board-Sperre unmittelbar vor dem Schreiben geprüft; `stopTeam`/`AbortSignal` verhindern die Übernahme; bestätigt fehlende Sessions werden von echten Interrupt-Fehlern unterschieden; Tests mit verzögertem Board-Lesen.
- [~] **W44 – Team-Speichern ohne Pfad-/Persistenzschäden (Fünftreview, Nachreview ausstehend):** Symlink- und Schreibbarkeitsprüfungen laufen vor externen Session-Änderungen; spätere Fehler rollen Titel, Lead und Ordner sichtbar zurück; Tests erweitert um Titel/Lead/Ordner und `teams.json`-Persistenzfehler.
- [~] **W45 – Sichtbare, wiederholbare Löschbereinigung (Fünftreview, Nachreview ausstehend):** Bestätigt fehlende Sessions werden toleriert, echte Fehler gesammelt und sichtbar gemeldet; Datensätze bleiben bis zur bestätigten Bereinigung erhalten; Persistenzfehler rollen Record/Memory/Teams zurück; Tests für Agenten- und Teamlöschung inkl. Wiederholung.
- [~] **W46 – Veraltete Datensatz-IDs (Fünftreview, Nachreview ausstehend):** `saveAgent`/`saveTeam` lehnen explizit übergebene, inzwischen gelöschte IDs ab, ohne Datensatz, Session oder Automation anzulegen; Regressionstests.
- [~] **W47 – Kollisionsfreie Custom-Skill-IDs (Fünftreview, Nachreview ausstehend):** Kanonische IDs werden in einer Menge geführt und Suffixe bei 40-Zeichen-Limit bis zur freien ID weitergezählt; Tests für `analyse`/`analyse`/`analyse-2`, lange gemeinsame Präfixe, Neuladen und erneutes Speichern.

### 0.3 Testqualität und CI

- [x] Server-Test-Suite schreiben: kaputte `agents.json`/`teams.json`, unlesbare Dateien, ungültige IDs, fehlerhafte Skill-Writes.
- [x] Delegations-Tests: Mitglied verliert Board-Zugriff, zwei Teams delegieren gleichzeitig an dasselbe Mitglied, Limit pro Team-Chat (Reset bei `runTeam`/`stopTeam`).
- [x] Session-Tests: temporärer API-Fehler erhält Zuordnung; bestätigtes Nichtvorhandensein erzeugt Ersatzsession; `newChat` bewahrt alte Session.
- [x] Parallelitäts-Tests: gleichzeitige Memory- und Board-Appends bleiben vollständig.
- [x] Export-/Import-Roundtrip inkl. Avatar, Skills und Routine.
- [x] Lead-Löschung: Team-Chat bleibt erhalten bzw. wird sauber entfernt.
- [x] Testnamen korrigieren (u. a. Routine-Deaktivierung statt „pauses cleanly“), Datums-Test mit fester Zeitzone.
- [x] `tests` und `vitest.config.ts` in den Typecheck aufnehmen.
- [x] `.gitleaks.toml` einschränken (keine vollständigen Beispieldateien ausnehmen).
- [x] Vite-Ausgabewarnung prüfen oder dokumentieren (mit der Psychoscript-Migration entfällt der alte Vite-GUI-Build).
- [x] CI-Workflow auf gepinnte Gitleaks-CLI mit voller Historie umstellen.
- [~] **H16 – Testisolation selbst prüfen (Fünftreview, Nachreview ausstehend):** Temporäres Basiskonfigurationsverzeichnis, Unempfindlichkeit gegen spätere Env-Änderungen, Cleanup/Wiederherstellung und fehlgeschlagenes Setup in `tests/isolation.test.ts` getestet; Plugin bindet das Datenverzeichnis instanzgebunden.
- [~] **H17 – Neustart-Harness (Fünftreview, Nachreview ausstehend):** Harness übernimmt optionale Sessions, vergibt kollisionsfreie Session-/Automations-IDs, protokolliert Erstellungen/Löschungen unabhängig von der Map und bildet den echten `create/list/delete`-Vertrag ab; vollständiger Neustart mit Save und zweitem Neustart getestet.
- [~] **H18 – Doku und Template-Regression (Fünftreview, Nachreview ausstehend):** `PLAN.md`, `STATUS.md`, `README.md` aktualisiert (SDK-Grenze pausierter Routinen, `routine-journals/<txId>.json`, `memory/<agent-id>.md`, Testisolation, keine vorzeitigen Erledigt-Markierungen); Template-Regression für Team-Lead-Wortlaut.

### 0.4 Doku und Review

- [x] `STATUS.md`: manuelle und automatisierte Verifikation klar trennen; Hostname entfernen.
- [x] `AGENTS.md`: einmalige Bootstrap-Ausnahme für den ersten Push dokumentieren.
- [x] `README.md`: Rechte-/Skill-Isolation, „lokal“, Node-Voraussetzung und Gitleaks korrigieren.
- [x] `docs/DEPLOYMENT.md`: Voraussetzungen und Initial-Push präzisieren.
- [x] `PLAN.md`: Versionsstand und Migrationspunkt präzisieren.
- [x] Zweitreview durch `bot-repo-reviewer-0sxab` durchgeführt; Bericht unter `docs/reviews/2026-12-16-zweitreview.md` abgelegt.
- [x] Zweitreview-Findings K4–K6, W15–W25 und Hinweise H1–H9 behoben (CI-SHA-256-Prüfung, Gitleaks-Allowlist entfernt, Env-Restore, Export-Test mit Routine, asynchroner Permission-Hook, Doku-Korrekturen, Node-Formulierung, Statusabgleich).
- [x] Drittreview durch `bot-repo-reviewer-0sxab` durchgeführt; Bericht unter `docs/reviews/2026-12-17-drittreview.md` abgelegt.
- [x] Drittreview-Findings K7–K10, W26–W32 und Hinweise H10–H12 behoben (Details oben; Testname präzisiert, Whitespace in Review-Berichten bereinigt, Delegationslimit einheitlich dokumentiert).
- [x] Viertreview durch `bot-repo-reviewer-0sxab` durchgeführt; Bericht unter `docs/reviews/2026-12-17-viertreview.md` abgelegt.
- [x] Viertreview-Findings K11, W33–W40 und Hinweise H13–H15 behoben (Details oben; Template-Hinweis zu Delegationslimit, GUI-Benachrichtigungshelfer `src/gui/notifications.ts` mit Test für unbekannte Delegationssession, Git-Leseformen getestet); K12 wird im Rahmen des Fünftreviews nachgeprüft.
- [x] Fünftreview durch `bot-repo-reviewer-0sxab` durchgeführt; Bericht unter `docs/reviews/2026-12-18-fuenftreview.md` abgelegt. Ergebnis: 84/84 Tests grün, aber K13–K16, W41–W47 und H16–H18 offen; keine Bootstrap-Freigabe.
- [~] Fünftreview-Findings K13–K16, W41–W47 und H16–H18 umgesetzt und mit Regressionstests abgesichert (Details in 0.1–0.3); Erledigt-Markierungen erst nach bestätigtem Nachreview.
- [~] **Migration auf OpenCode 2.6.7 / Psychoscript-GUI (23.12.2026):** OpenCode Desktop lädt das frühere Electron-Bundle `gui-experimental.cjs` nicht mehr. GUI auf `plugin.toml` (Contract 1.23, Capabilities `server-write`, `workspace-write`), `gui/init.ts` (Fenster-Hälfte mit Panel, Command, Menü, Titlebar, Dialog, RPC über `Server.RpcAsync`, Benachrichtigungen, Workspace-Dateidialoge) und 18 animierte SVG-Icons unter `icons/` umgestellt; `@opencode/plugin` auf 2.6.7 aktualisiert, Zero-Build (Vite/SolidJS entfernt), GUI-Typcheck über `gui/tsconfig.json`, Manifest-/Icon-/Smoke-Tests ergänzt. Laufzeitdaten blieben unverändert; Panel-Erscheinen in der laufenden Desktop-App nach Reload bestätigt (23.12.2026); vertiefte Bedienprüfung und Nachreview stehen aus.
- [x] Sechstreview durch `bot-repo-reviewer-0sxab` am 23.12.2026 durchgeführt; Bericht unter `docs/reviews/2026-12-23-sechstreview.md` abgelegt. Ergebnis: 110/110 Tests grün, Migration strukturell bestätigt, aber K17–K21, W48–W56 und H19–H23 offen; keine Freigabe.
- [~] **K17–K21 (Sechstreview):** eindeutige Automationszuordnung + wiederholbare Recovery (K17), tatsächliche Zielsession wiederhergestellter Routinen (K18), Rechteentzug/persistente Delegationsbereinigung (K19), wiederherstellbare Löschungen mit Dateisicherung und Rollback (K20), einheitliche case-insensitive Secret-Matrix und konservative Git-Auswahl (K21) umgesetzt und mit Regressionstests abgesichert; Erledigt-Markierungen erst nach bestätigtem Siebtreview.
- [~] **W48–W56 (Sechstreview):** Legacy-Journal-Migration (W48), Journal-Schutz für `ensureSession`/`run` + sichtbare Reparaturfälle (W49), versions-/operationsbasierter Memory-Rollback (W50), Board-Guard mit Team-/Mitgliedschafts-/Lead-Prüfung (W51), idempotente Skill-IDs (W52), GUI-Erhalt von Intervallen/Zeitzonen (W53), Board-Anfragegenerationen (W54), konsistente Skill-Dateiswap-Transaktion (W55), lokale Serverbindung/Request-IDs für Benachrichtigungen (W56) umgesetzt und getestet.
- [~] **H19–H23 (Sechstreview):** PR-Template, überholte Dokumentation/Memory-Bezeichnungen, Harness-ID-Reservierung, frühe Setup-Cleanup-Pfade und zusätzliche GUI-Aktionstests umgesetzt; manueller Desktop-Test bleibt offen.
- [x] Siebtreview durch `bot-repo-reviewer-0sxab` am 23.12.2026 durchgeführt; Bericht unter `docs/reviews/2026-12-23-siebtreview.md` abgelegt. Ergebnis: 142/142 Tests grün, mehrere Korrekturen bestätigt, aber K22–K27, W57–W65 und H24–H28 offen; keine Freigabe, manueller Desktop-Klicktest ausstehend.
- [~] **K22–K27 (Siebtreview):** crash-sichere Löschjournale mit erhaltener Sicherung bei Konflikt/Fehler (K22), dauerhafte Erfassung gelöschter Sessions/Ersatz-Automationen und Pausenschutz (K23), Eigentumsprüfung persistierter Delegationsbereinigungen (K24), vollständige Recovery-Snapshots und Repoint bei `ensureSession`/`run` (K25), symmetrischer Trigger-/Zeitzonenvergleich (K26), konservative Git-Auswahl mit Dateiendungen und vollständigen Patch-Optionen (K27) umgesetzt und getestet; Erledigt-Markierung erst nach bestätigtem Achtreview.
- [~] **W57–W65 und H24–H28 (Siebtreview):** Legacy-Alt-ID und stabile Migration, externer Memory-Konflikt, serialisierte Delegationsbereinigung mit sichtbaren Fehlern, Secret-Matrix mit Zeichenklassen und Backslash-bereinigter Doku, Team-Sperren/Guards, Skill-/Automationsfehlerkombination, sichtbare Skill-Backups, Editor-Generationen, Board-Ladezustände, erweiterte GUI-Tests und Doku-Anpassungen umgesetzt; Details in `STATUS.md`.
- [x] Achtreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-achtreview.md` abgelegt. Ergebnis: 166/166 Tests grün, W64/W65/H25/H26 bestätigt, K22/K24/K25/K26/K27 und W57–W63/H27/H28 teilweise bestätigt; K23/W60-Kern blieben offen; neu **K28–K35**, W66–W73, H29–H32; keine Freigabe.
- [~] **K28–K35 (Achtreview):** Team-Löschung mit Delegations-Eigentumsprüfung und Team-Chat-Journal (K28), Drei-Zustands-Zielabgleich mit voller Validierung und Sicherungserhalt bei unklarer Datengrundlage (K29), vorab journalierte externe Schritte mit Host-Abgleich und Stopp bei Journalfehlern (K30), Team-Snapshots in der Löschtransaktion (K31), Mutationssperre offener Löschjournale mit sicherer direkter Lösch-Wiederholung (K32), Git-Policy nur für pfadlose Metadaten-Ausgaben (K33), lückenlose Memory-Operationskette ohne Kürzung während laufendem Save (K34), journalisierte tatsächliche Ersatzsession und offene kombinierte Routine-Recoverys (K35) umgesetzt und mit Review-9-Regressionstests abgesichert; Bestätigung durch Neuntreview ausstehend.
- [~] **W66–W73 und H29–H32 (Achtreview):** validierte Legacy-Migration (W66), frühe persistierte Delegationsvormerkung (W67), erneute `.env.*`-Verzeichnisregeln und Host-Matcher-Einschränkung (W68), Commit-Token-Koordination für Team-Schreibvorgänge (W69), keine Persistierung unvollständiger Agenten bei Automations-/Skillfehlern (W70), dauerhafte Skill-Reparatureinträge mit erhaltenen Sicherungen/Staging (W71), zentraler Routine-Repoint ohne Doppelprüfung (W72), getrennte Board-Fehler mit Retry-Bereinigung (W73), erweiterte GUI-Tests inklusive Capability-Ablehnung (H29), aussagekräftige Review-8-Tests (H30), nachgeführte Doku/Garantien (H31), inhaltsfreier `npm run check:whitespace` für alle gestagten Textdateien (H32) umgesetzt; Details in `STATUS.md`.
- [x] Neuntreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-neuntreview.md` abgelegt. Ergebnis: 192/192 Tests grün, K34/W69/W72/W73 bestätigt, aber K36–K44, W74–W80 und H33–H36 offen; keine Freigabe.
- [~] **K36–K44 (Neuntreview):** Eigentumsprüfung für Löschungen/Interrupts inkl. startgemachter Delegationsvormerkung und Metadaten-Wiederauffindung (K36/W75), transaktionsbezogene Löschwiederholung mit Dateiwiederherstellung vor Bereinigung (K37), Sperre für Datenbestände bei unbekanntem Zustand (K38), strikte Handoff-/Titel-/Instruktionsrücknahme mit Journalerhalt (K39), rückgerollte und wiederholte Recovery-Persistierungen (K40/K41), `git show` nur ohne Objektargumente (K42), lückenlose Journalisierung der tatsächlichen Zielsession vor jeder Automationsanlage/-wiederherstellung (K43) und getrennte unvollständige Laufzeit-Reparaturdatensätze ohne spätere Persistierung (K44) umgesetzt und mit Review-10-Regressionstests abgesichert; Bestätigung durch Zehntreview ausstehend.
- [~] **W74–W80 und H33–H36 (Neuntreview):** validiertes Legacy-Migrationsziel (W74), persistierte Delegationsvormerkung mit Metadaten-Wiederauffindung (W75), Host-Matcher-Einschränkung dokumentiert (W76), erhaltenes reserviertes Skill-Staging (W77), Legacy-Löschjournal mit Ersatzautomation (W78), gemeinsame Memory-Sperre (W79), validierte Team-Snapshots (W80), zusätzliche GUI-Fehlerregressionen (H33), aussagekräftigere deterministische Tests (H34), Lesefehlerbehandlung im Whitespace-Skript (H35) und präzisierte Schutzgarantien/Status (H36) umgesetzt; Details in `STATUS.md`.
- [x] Zehntreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-zehntreview.md` abgelegt. Ergebnis: 212/212 Tests grün, aber K45–K52, W81–W87 und H37–H39 offen; keine Freigabe.
- [~] **K45–K52 (Zehntreview):** Eigentümerschaft vor bestehenden Teamchat-Mutationen (K45), Transaktionsbindung für Journalschritte und byte-genauer Erhalt beschädigter Journale/Snapshots mit Relationsprüfung (K46/K49), abhängige Team-Sperren bei fehlenden Agentendaten (K47), Akzeptanz des ursprünglichen Session-Snapshots inklusive gelöschter früherer Chats (K48), strenge Legacy-Ersatzautomationsprüfung (K50), konsistente Umbenennungs-/Routine-Wiederherstellung (K51) und frühe incompleteConfig-Markierung vor externen Änderungen (K52) umgesetzt und getestet; durch Elftreview teilweise bestätigt/überlagert, siehe neuere Einträge.
- [~] **W81–W87 und H37–H39:** Teamvorschlag nach Host-Abgleich neu berechnet (W81), `session.list`-Cursorpaginierung und Vormerk-ID-Recheck (W82), unklare Create-Antworten wiedergefunden (W83), Abort-/Bereinigungspfade getrennt und eigentumsgeprüft (W84), echte Host-Titel/Anweisungen inklusive Abwesenheit gesichert (W85), `git show` ohne Referenzgruppen-Optionen (W86), Host-Matcher-Grenze dokumentiert (W87), Regressionen/Status/Legacy-Tests präzisiert (H37–H39); durch Elftreview teilweise bestätigt/überlagert, siehe neuere Einträge.
- [x] Elftreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-elftreview.md` abgelegt. Ergebnis: 230/230 Tests grün, aber K53–K61, W88–W94 und H40–H42 offen; keine Freigabe.
- [~] **K53–K61 (Elftreview):** Agenten-Session-Eigentum vor Verwendung/Mutation (K53), vollständige Journalbindung an Team/Session/Lead/Automation (K54), Erhalt beschädigter Originale auch bei unbekannter Basis (K55), Datenbestandssperren vor Host-Mutationen (K56), Legacy-Ersatzautomation mit Historie/Konflikterkennung (K57), unvollständige neue Agenten mit Memory/Skills (K58), unklare Automationsanlage ohne Zuordnungsverlust (K59), validierte Automations-ID-Nutzung in Recovery/Löschung (K60) und vollständige Prüfung wiedergefundener Delegationssessions/Cursor (K61) umgesetzt und getestet; durch Zwölftreview teilweise bestätigt bzw. durch K62–K69 überlagert.
- [~] **W88–W94 und H40–H42:** abgeschlossene Löschungen ohne Mitglieds-Fehllauf (W88), `completed`-Journale (W89), echte Host-Rechte/JSON-Anweisungen/Individualtitel (W90), konsistente aktive Delegationsvormerkungen (W91), Host-Matcher-Grenze dokumentiert (W92), ursprünglicher Routine-Arbeitsordner (W93), vollständige Legacy-Metadaten (W94) sowie aussagekräftige Regressionen/Harness-Cleanup/Doku-Abgrenzung (H40–H42) umgesetzt; durch Zwölftreview teilweise bestätigt bzw. durch neuere Findings überlagert.
- [x] Zwölftreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-zwoelftreview.md` abgelegt. Ergebnis: 241/241 Tests grün, aber K62–K69, W95–W101 und H43–H45 offen; keine Freigabe.
- [~] **K62–K69 (Zwölftreview):** Bindung aller ausführbaren Löschschritte inklusive synthetischer `inferred`-Schritte und Team-/Lead-Bedingungen (K62), Automationsprüfung vor jeder Löschung anhand Zielsession/Eigentümer/Prompt/Name/Trigger/Status/Konsistenz (K63), strikte Trennung von Ersteller- und Prompt-Zielsession inklusive `to.subagent`-Ausschluss (K64), Prüfung abhängiger Datenbestände und Team-Endzustände vor Recovery/Host-Mutationen/Sperren (K65), alle Konfliktprüfungen vor Wiederherstellung und Journal-Neuschreiben (K66), Erhalt unbestätigter Automationsanlagen in der Startup-Recovery (K67), verlustsichere Behandlung verlorener Host-Antworten bei Automationslöschung/Lead-Übergabe durch Nachprüfung (K68) und `completed` im Legacy-Migrationsvergleich (K69) umgesetzt und mit Review-13-Regressionstests abgesichert; Dreizehntreview ausstehend.
- [~] **W95–W101 und H43–H45:** bestätigter `automationName` für Umbenennungen aktiver/pausierter Routinen (W95), Eigentumsfilter für frühere Chats (W96), JSON-`null`/leeres Regelwerk bei fehlenden Rechten/durable Individualtitel über Neustarts (W97), Erhalt bestätigter Historie bei unvollständigen Legacy-Snapshots (W98), getrennte Klassifikation von Erwartungskandidat/pausiert/Konflikt/unklarer Eigentümerschaft (W99), sichtbarer kombinierter Journalabschlussfehler plus verifizierte Completion-Recovery (W100), präzisierte Doku zur unbestätigten Read/Grep-Host-Semantik (W101), bereinigte Harness-Instanzen, aussagekräftigere Regressionen über echte Dateien/Journale/Neustarts und getrennte Doku-Führung (H43–H45) umgesetzt und getestet; durch Dreizehntreview teilweise bestätigt bzw. durch K70–K76/W102–W107 überlagert.
- [x] Dreizehntreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-dreizehntreview.md` abgelegt. Ergebnis: 257/257 Tests grün, aber K70–K76, W102–W107 und H46–H49 offen; keine Freigabe.
- [~] **K70–K76 (Dreizehntreview):** Skill-Synchronisation nach Recovery und unabhängige W100-Skill-Prüfung (K70), unveränderte Teamdatei-Darstellung für Endzustandsprüfung (K71), beidseitige Datenbestandsabhängigkeiten inkl. Startup-Routine-Block (K72), konsistente Agenten-/Automations-Snapshotbindung und nicht-synthetischer Missing-Session-Nachweis (K73), vollständige Vorprüfung vor Datei-/Host-Änderungen inkl. atomarer Dateipaarprüfung (K74), `finalState`-Validierung/Migrationsausschluss/Transaktionsbindung (K75) und dauerhafte Lead-Wechsel-Vormerkung mit verifizierter Kompensation (K76) umgesetzt und mit Review-14-Tests abgesichert; durch Vierzehntreview teilweise bestätigt bzw. durch K77–K82/W108–W112 überlagert.
- [~] **W102–W107 und H46–H49:** Namensübernahme für Legacy-Routinen (W102), frisches Memory vor Registrierung/Export (W103), einheitliche Status-/Ziel-/Eigentumsprüfung inkl. `done` und fehlender Zielsessions (W104), aktive Kandidatenpflicht bei Signatursuche/Create-Verlust (W105), Journalisierung fehlender Team-Sessions mit Abschlussvergleich (W106), Doku-Grenze zur unbestätigten Host-Semantik (W107), isolierte Einzelkriterien-/Positivkontrolltests, reservierte IDs, echte Neustartzustände inkl. Instruktionen/Skills und getrennte Doku-Führung (H46–H49) umgesetzt und getestet; durch Vierzehntreview teilweise bestätigt bzw. durch K77–K82/W108–W112 überlagert.
- [x] Vierzehntreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-vierzehntreview.md` abgelegt. Ergebnis: 270/270 Tests grün, aber K77–K82, W108–W112 und H50–H53 offen; keine Freigabe.
- [~] **K77–K82 (Vierzehntreview):** unnormalisierte Team-Rohdarstellung und Session-Verzeichnisvergleich (K77), vollständiger Routinen-/Ersatz-Snapshotvergleich (K78), Klassifikation aller Automationsschritte und Dateipaarprüfung auch beim entfernten Ziel (K79), Schutz negativer `finalState`-Nachweise vor Recovery/Skill-Sync (K80), Bindung/Überschneidung der Lead-Journale inklusive Agentenlöschsperre (K81) und gemeinsame unmittelbare Automationsprüfung vor Löschung (K82) umgesetzt und mit Review-15-Tests abgesichert; durch Fünfzehntreview teilweise bestätigt bzw. durch K83–K88/W113–W117 überlagert.
- [~] **W108–W112 und H50–H53:** zusätzliche Datenbestandssperren (W108), Status ohne `active`-Fallback (W109), Memory-Lesefehler als offener Reparaturfall (W110), Journalisierung verschwindender Team-Sessions (W111), strukturelle Automationslistenvalidierung (W112), isolierte Testvarianten/Positivkontrollen/fortgeschriebene IDs/fehlgeschlagene Lead-Rücknahme/Doku-Trennung (H50–H53) umgesetzt und getestet; durch Fünfzehntreview teilweise bestätigt bzw. durch K83–K88/W113–W117 überlagert.
- [x] Fünfzehntreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-fuenfzehntreview.md` abgelegt. Ergebnis: 281/281 Tests grün, aber K83–K88, W113–W117 und H54–H57 offen; keine Freigabe.
- [~] **K83–K88 (Fünfzehntreview):** rohe Teamdarstellung mit `null`/fehlendem Lead (K83), Ersatzroutinenbindung ohne vollständige Originalsnapshots (K84), bestätigte Automationslöschung mit vorhandener/pausierter Originalautomation (K85), Erhalt des Löschjournals bei aktiver Routine auf gelöschter Session (K86), dauerhafte Session-Eigentumsnachweise und strenge Parserfelder (K87), strukturelle Automationslisteneintragsprüfung (K88) umgesetzt und mit Review-16-Tests abgesichert; durch Sechzehntreview teilweise bestätigt bzw. durch K89–K93/W118–W122 überlagert.
- [~] **W113–W117 und H54–H57:** Mitgliedschafts-Snapshots/Agentenexistenz in Lead-Journalen (W113/W114), zusätzliche Sperren für Migration/Skill-Sync/Delegation (W115), typgeprüfte Statusanzeige ohne Fallback (W116), Zielsession-Prüfung vor Handoff-Rücknahme (W117), isolierte Testvarianten/Positivkontrollen/übergreifende Journal-Überschneidung, vollständigere Host-Snapshots/Fehlerweitergabe und präzisierte Doku (H54–H57) umgesetzt und getestet; durch Sechzehntreview teilweise bestätigt bzw. durch K89–K93/W118–W122 überlagert.
- [x] Sechzehntreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-sechzehntreview.md` abgelegt. Ergebnis: 292/292 Tests in 19 Dateien grün, K85/W113–W116 sowie Teilkorrekturen bestätigt, aber K89–K93, W118–W122, H58–H61 und W107 offen; keine Freigabe.
- [x] Siebzehntreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-siebzehntreview.md` abgelegt. Ergebnis: 305/305 Tests in 20 Dateien grün, K89/K90-Kern/K91-Kern/K92/K93-Kern, W118-Kern/W119-W121/W122-Kern und H58–H60 bestätigt, aber K94–K97, W123–W128, H62–H64 und W107 offen; keine Freigabe.
- [x] Achtzehntreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-achtzehntreview.md` abgelegt. Ergebnis: 315/315 Tests in 21 Dateien grün, K94 vollständig sowie Teile/Kerne von K95–K97/W123–W128/H62–H64 bestätigt, aber K98–K101, W129–W134, H65–H67 und W107 offen; keine Freigabe.
- [~] **K94–K97 und W123–W128 (Siebzehntreview):** K94 vollständig bestätigt; K95–K97/W123–W128 umgesetzt/getestet und durch die neueren Findings K98–K101/W129–W134 ergänzt bzw. überlagert.
- [x] Neunzehntreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-neunzehntreview.md` abgelegt. Ergebnis: 327/327 Tests in 22 Dateien grün, K98/K99-Kern/K100/K101-Kern sowie W129–W134 in Teilen bestätigt, aber K102–K104, W135–W140, H68–H70 und W107 offen; keine Freigabe.
- [x] Zwanzigstreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-zwanzigstreview.md` abgelegt. Ergebnis: 336/336 Tests in 23 Dateien grün, K102–K104/W135–W140/H68–H70 in Teilen bestätigt, aber K105–K107, W141–W146, H71–H73 und W107 offen; keine Freigabe.
- [x] Einundzwanzigstreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-einundzwanzigstreview.md` abgelegt. Ergebnis: 348/348 Tests in 24 Dateien grün, K105–K107/W141–W146/H71–H73 in Teilen bestätigt, aber K108–K111, W147–W151, H74–H76 und W107 offen; keine Freigabe.
- [x] Zweiundzwanzigstreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-zweiundzwanzigstreview.md` abgelegt. Ergebnis: 357/357 Tests in 25 Dateien grün, K108/K109-Kern/K110/K111-Kern/W147–W151 in Teilen bestätigt, aber K112–K115, W152–W156, H77–H79 und W107 offen; keine Freigabe.
- [~] **K108–K111/W147–W151/H74–H76 (Einundzwanzigstreview):** umgesetzt und mit Review-22-Tests abgesichert; durch Zweiundzwanzigstreview teilweise bestätigt bzw. durch K112–K115/W152–W156 überlagert.
- [~] **K112–K115 (Zweiundzwanzigstreview):** fehlende/ungültige alte Snapshot-IDs als Provenienzkonflikt (K112); Ergebnis der Restore-Session-Kompensation mit Reparaturpersistierung (K113); gemeinsame Markerklassifikation vor Signatur/Anlage in Create und Startup-Recovery (K114); Schutz abwesender Agenten bei fehlendem/falschem Host-Marker und wiederholter Listenprüfung (K115) – umgesetzt und mit Review-23-Tests abgesichert; durch Dreiundzwanzigstreview teilweise bestätigt bzw. durch K116–K119/W157–W160 überlagert.
- [~] **W152–W156 und H77–H79:** konsistente Journal-Zwischenstände (W152); Eindeutigkeit vor `finalState` (W153); Erhalt sämtlicher Session-Kandidaten (W154); Markerabschluss nur an tatsächlich persistierte Datensätze (W155); unbrauchbare Get-IDs als unbekannt (W156); isolierte Tests/Neustart-/Host-/Eigentums-/RPC-Kontrollen und Doku (H77–H79) – umgesetzt und getestet; durch Dreiundzwanzigstreview teilweise bestätigt bzw. durch K116–K119/W157–W160 überlagert.
- [x] Dreiundzwanzigstreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-dreiundzwanzigstreview.md` abgelegt. Ergebnis: 365/365 Tests in 26 Dateien grün, K116–K119, W157–W160, H80–H82 und W107 offen; keine Freigabe.
- [~] **K116–K119 (Dreiundzwanzigstreview):** gebundene Wiederherstellungs-ID und gemeinsame Löschvalidierung (K116); strukturierte Session-Reparatur auch bei erfolgreicher Reparaturpersistierung (K117); gemeinsame Markerklassifikation für Create/Startup/Deletion mit unmarkierten Treffern (K118); transaktionsweiter Erhalt beobachteter Ersatzkonflikte vor Session-/Sicherungsentsorgung (K119) – umgesetzt und mit Review-24-Tests abgesichert; durch Vierundzwanzigstreview teilweise bestätigt bzw. durch K120–K124/W161–W163 überlagert.
- [~] **W157–W160 und H80–H82:** vollständige Einzelprüfung aller Session-Kandidaten (W157); gemeinsame Journal-Synchronisation in `newChat` (W158); Markerklassifikation in der Löschentscheidung (W159); vollständiger Snapshot bei Marker-Wiederfund (W160); korrigierte/isolierte Tests und Doku (H80–H82) – umgesetzt und getestet; durch Vierundzwanzigstreview teilweise bestätigt bzw. durch K120–K124/W161–W163 überlagert.
- [x] Vierundzwanzigstreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-vierundzwanzigstreview.md` abgelegt. Ergebnis: 373/373 Tests in 27 Dateien grün, K120–K124, W161–W163, H83–H85 und W107 offen; keine Freigabe.
- [~] **K120–K124 (Vierundzwanzigstreview):** rollenspezifische Automationsvalidierung und gemeinsame Löschvorprüfung (K120); Prüfung der frischen Liste vor neuer Baseline/Anlage (K121); Markerübernahme ohne Verlust bei gleichzeitiger alter Automation (K122); kein Session-Löschen bei ungeklärter Automationsbearbeitung (K123); strukturierter Reparaturpfad bei fortbestehendem Marker nach Host-Kompensation (K124) – umgesetzt und mit Review-25-Tests abgesichert; durch Fünfundzwanzigstreview teilweise bestätigt bzw. durch K125–K128/W164–W167 überlagert.
- [~] **W161–W163 und H83–H85:** vollständiger Recovery-Endzustand inklusive `updated` (W161); Erhalt der Create-Antwort-ID bei mehrdeutiger Marker-Liste (W162); List-/Get-Widerspruch bleibt offen (W163); gezieltere Tests und Doku (H83–H85) – umgesetzt und getestet; durch Fünfundzwanzigstreview teilweise bestätigt bzw. durch K125–K128/W164–W167 überlagert.
- [x] Fünfundzwanzigstreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-fuenfundzwanzigstreview.md` abgelegt. Ergebnis: 381/381 Tests in 28 Dateien grün, K125–K128, W164–W167, H86–H88 und W107 offen; keine Freigabe.
- [~] **K125–K128 (Fünfundzwanzigstreview):** Beobachtungserhalt über Listen und Abbruch vor destruktiven Schritten (K125); Erhalt vorheriger Ersatzkandidaten (K126); unbestätigter Ausgang bei technischem Baseline-Fehler (K127); Schutz der Zielsession bei verlorener Create-Antwort (K128) – umgesetzt und mit Review-26-Tests abgesichert; durch Sechsundzwanzigstreview teilweise bestätigt bzw. durch K129–K132/W168–W171 überlagert.
- [~] **W164–W167 und H86–H88:** bereinigte Provenienz/`finalState` bei Rückkehr zur alten Automation (W164); klassifikationsvorlaufende Sessionanlage (W165); List/Get-Widerspruch bei direkter Erstellung (W166); kein veralteter `finalState` (W167); gezieltere Tests und Doku (H86–H88) – umgesetzt und getestet; durch Sechsundzwanzigstreview teilweise bestätigt bzw. durch K129–K132/W168–W171 überlagert.
- [x] Sechsundzwanzigstreview durch `bot-repo-reviewer-0sxab` am 23.12.2026; Bericht unter `docs/reviews/2026-12-23-sechsundzwanzigstreview.md` abgelegt. Ergebnis: 387/387 Tests in 29 Dateien grün, K129–K132, W168–W171, H89–H91 und W107 offen; keine Freigabe.
- [~] **K129–K132 (Sechsundzwanzigstreview):** durchgehende Beobachtung und Widerspruchserkennung (K129); ursprüngliche IDs vor neuer Baseline (K130); technische Baseline-Fehler stets als unbestätigter Ausgang (K131); Create-Fehler standardmäßig unbestätigt außer bestätigter Ablehnung (K132) – umgesetzt und mit Review-27-Tests abgesichert; Siebenundzwanzigstreview ausstehend.
- [~] **W168–W171 und H89–H91:** konsistente Endzustände bei Restore (W168); Listenprüfung vor Host-Mutationen (W169); vorübergehende technische Fehler sperren Recovery nicht dauerhaft (W170); dokumentierte Aufteilung des K113-Pfads (W171); gezielte Tests/Doku (H89–H91) – umgesetzt und getestet; Siebenundzwanzigstreview ausstehend.
- [x] Siebenundzwanzigstreview durch `bot-repo-reviewer-0sxab` am 24.12.2026; Bericht unter `docs/reviews/2026-12-24-siebenundzwanzigstreview.md` abgelegt. Ergebnis: 391/391 Tests in 30 Dateien grün, K133–K136, W168–W172, H89–H92 und W107 offen; keine Freigabe.
- [~] **K133–K136 (Siebenundzwanzigstreview):** Widerspruch bei wieder sichtbarer gelöschter Automation (K133); exakte Fehlercode-Allowlist/zyklussichere Prüfung (K134); ursprüngliche ID bei regulärer Baseline (K135); direkte Löschung mit Vorabprüfung (K136) – umgesetzt und mit Review-28-Tests abgesichert; Achtundzwanzigstreview ausstehend.
- [x] Achtundzwanzigstreview durch `bot-repo-reviewer-0sxab` am 24.12.2026; Bericht unter `docs/reviews/2026-12-24-achtundzwanzigstreview.md` abgelegt. Ergebnis: 395/395 Tests in 31 Dateien grün, aber K137–K140 und weitere Findings offen; keine Freigabe.
- [~] **K137–K140 (Achtundzwanzigstreview):** direkte Löschung vor Sessionlöschung plus Abwesenheitskontrolle (K137); ursprüngliche ID über gesamte Save/newChat-Transaktion (K138); konsistente Fehlerobjekt-Prüfung (K139); Journal bis bestätigte Memory-Rücknahme (K140) – umgesetzt und mit Review-29-Tests abgesichert; Neunundzwanzigstreview ausstehend.
- [x] Neunundzwanzigstreview durch `bot-repo-reviewer-0sxab` am 24.12.2026; Bericht unter `docs/reviews/2026-12-24-neunundzwanzigstreview.md` abgelegt. Ergebnis: 399/399 Tests grün, K141–K145 offen; keine Freigabe.
- [~] **K141–K145 (Neunundzwanzigstreview):** Startup-Endzustand vor Memory-Rücknahme (K141), gemeinsame Rücknahme für Staging-Fehler (K142), Prior-Attempt im Cleanup-Rollback (K143), dauerhafte Ersatz-ID vor Persistierung (K144), zentrale Löschabwesenheitsprüfung (K145) – umgesetzt und mit Review-30-Tests abgesichert; Dreißigstreview ausstehend.
- [x] Dreißigstreview durch `bot-repo-reviewer-0sxab` am 24.12.2026; Bericht unter `docs/reviews/2026-12-24-dreissigstreview.md` abgelegt. Ergebnis: 401/401 Tests grün, K146–K148 offen; keine Freigabe.
- [~] **K146–K148 (Dreißigstreview):** Löschwiderspruch nicht durch spätere leere Listen freigeben (K146); interne Löschliste in Beobachtung/Ersatzprüfung (K147); bestätigte Ersatz-ID bei Unsichtbarkeit schützen (K148) – umgesetzt und mit Review-31-Tests abgesichert; Einunddreißigstreview ausstehend.
- [x] Einunddreißigstreview durch `bot-repo-reviewer-0sxab` am 24.12.2026; Bericht unter `docs/reviews/2026-12-24-einunddreissigstreview.md` abgelegt. Ergebnis: 403/403 Tests grün, K149–K152 offen; keine Freigabe.
- [~] **K149–K152 (Einunddreißigstreview):** bestätigte Recovery-ID bei Unsichtbarkeit nicht neu anlegen (K149); Löschbestätigungsliste gegen Keep-ID prüfen (K150); abortGuard gegen nachträgliche Ausführung (K151); persönliche Pfade/Protokollzeilen entfernt (K152) – umgesetzt und mit Review-32-Tests abgesichert; Zweiunddreißigstreview ausstehend.
- [x] Zweiunddreißigstreview durch `bot-repo-reviewer-0sxab` am 24.12.2026; Bericht unter `docs/reviews/2026-12-24-zweiunddreissigstreview.md`. Ergebnis: K149/K152 bestätigt, K150 und K153–K155 offen; keine Freigabe.
- [~] **K150, K153–K155, W172 (teilweise), W175–W177:** umgesetzt und mit Review-33-Tests abgesichert (Gegenprobe: jeder abgeschaltete Schutz lässt die zugehörigen Tests fehlschlagen).
- [x] **W107:** Read/Grep-Schutz und Automations-Marker am echten Host geprüft; wirkungsloser Secret-Schutz und nicht erkannter `Automation.NotFoundError` behoben; `npm run test:host` als wiederholbarer Host-Test.
- [x] Dreiunddreißigstreview am 24.12.2026; Bericht unter `docs/reviews/2026-12-24-dreiunddreissigstreview.md`. Ergebnis: K156–K158 offen; keine Freigabe.
- [~] **K156–K158, W178–W180**, gemeinsamer Datenstand mehrerer Ordner und sichtbare Fehlermeldungen: umgesetzt und mit Review-34-Tests abgesichert.
- [x] Vierunddreißigstreview am 24.12.2026; Bericht unter `docs/reviews/2026-12-24-vierunddreissigstreview.md`. Ergebnis: K159–K162 offen; keine Freigabe.
- [~] **K159–K162, W178, W179, W182:** umgesetzt und getestet; W181 ist Folgearbeit.
- [x] Fünfunddreißigstreview am 24.12.2026; Bericht unter `docs/reviews/2026-12-24-fuenfunddreissigstreview.md`. Ergebnis: K163–K165 offen; keine Freigabe.
- [~] **K163–K165, W178, W183:** umgesetzt und getestet.
- [x] Sechsunddreißigstreview am 24.12.2026; Bericht unter `docs/reviews/2026-12-24-sechsunddreissigstreview.md`. Ergebnis: **Bootstrap-Commit freigegeben**; W181, W183 (Rest) und übrige Warnungen W168–W171, W173 und W174 sind Folgearbeit nach dem Bootstrap.

### 0.5 Veröffentlichen

- [x] `npm run check` und Gitleaks-Scan lokal grün.
- [x] Sechsunddreißigstreview bestätigt; Erledigt-Markierungen der offenen Findings aktualisiert.
- [x] Initial-Commit auf `main` (dokumentierte Bootstrap-Ausnahme).
- [x] Push nach `Axe240-commits/open-code-bots`.
- [x] GitHub-CI (`quality`) grün; Fehler beheben.
- [x] Ruleset für `main`: PR-Pflicht, Status-Check `quality`, Force-Push- und Löschschutz.

**Fertig, wenn:** Review ohne kritische Findings, alle Tests grün, Secret-Scan sauber, CI grün, `main` geschützt.

---

## Goal 1 – Fundament und Migration (Phase 0)

**Ziel:** Die technische Basis für alle weiteren Goals ist geklärt und bestandsdatenfest.

- [x] Verfügbare OpenCode-APIs prüfen: Integrationen/MCP-Verwaltung, Session-Event-Streams, `permission.reply`, Session-Kosten/Tokens, Automation-Event-Trigger, Server-/Remote-Zugriff.
- [x] Ergebnisse als kurze API-Notiz in `docs/` festhalten: [docs/OPENCODE-API.md](docs/OPENCODE-API.md), mit vier offenen Punkten, die vor der jeweiligen Nutzung zu testen sind.
- [x] Versionsfeld auswerten und Migrationen versionieren: neuere oder ungültige Versionen sperren die Bots, ältere werden umgestellt; Regeln, auch für neue Dateien wie `runs.json`, in [docs/DATA-FORMAT.md](docs/DATA-FORMAT.md).
- [x] Migration für bestehende Dateien: neue Felder optional mit Defaults, unbekannte Felder erhalten, bestehende `version: 1`-Daten ohne Verlust übernehmen.
- [x] Migrations-Fixtures und Tests für Version 0 → 1 (echter Start) und 1 → 2 (mit einer Beispiel-Migration; Version 2 gibt es erst, wenn ein Goal sie braucht).
- [x] Backup/Restore-Konzept: automatische Sicherung vor Migration, manuelles Wiederherstellen dokumentiert.
- [x] Reparaturpfad für beschädigte Dateien: klare Fehlermeldung, Export der Rohdatei aus der Oberfläche, kein Überschreiben.

**Fertig, wenn:** Bestandsdaten werden nachweislich korrekt migriert; ein Fehlerfall führt zu einer verständlichen Meldung und blockiert Schreibvorgänge.

---

## Goal 2 – Zentrale, Run-Historie und Kosten (Phase 1)

**Ziel:** Der Nutzer sieht jederzeit, was läuft, was ihn braucht und was es kostet.

- [x] Neuer Tab **„Zentrale“** neben Agenten und Teams.
- [x] **Braucht dich:** offene Freigaben und Formulare über Agenten, Teams und Mitglieder hinweg; Erlauben (einmal/immer) / Ablehnen; Klick springt zur Session. Formulare werden im Chat beantwortet.
- [x] **Läuft gerade:** aktive Agenten- und Team-Läufe mit Startzeit und Auslöser.
- [x] **Letzte Läufe:** Historie mit Agent/Team, Auslöser (manuell/Chat/Routine/Teilaufgabe; Events folgen mit Goal 3), Start/Ende, Ergebnis, Fehler, Kosten, Tokens; Details einsehbar.
- [x] Badge/Benachrichtigung bei neuen Freigaben und Fehlern, sparsam: ein Hinweis je Agent oder Team, derselbe Fehler nicht wiederholt.
- [x] Run-Erfassung über Session-Events (`started` / `succeeded` / `failed` / `interrupted`) in `runs.json`; Begrenzung 100 pro Agent und Team, 500 gesamt (laufende bleiben immer). Abrufbar über den RPC `listRuns`, angezeigt in der Zentrale.
- [x] Kosten/Tokens nach Abschluss aus der Session lesen und speichern; bei Delegationen vor dem Löschen der temporären Session.
- [x] Limits pro Agent und Team: max. Kosten/Lauf, max. Kosten/Tag, max. Läufe/Tag, dazu max. Tokens/Lauf und Tokens/Tag, weil OpenCode bei vielen Modellen den Preis 0 meldet.
- [x] Limits vor dem Start prüfen, während des Laufs per Watchdog überwachen, bei Überschreitung abbrechen; bei Teams Lead- und Mitglieder-Sessions gemeinsam zählen.
- [x] Fehlerzustände: Session nicht erreichbar, Event-Stream abgebrochen, Kosten nicht verfügbar. Die Zentrale nennt jeden dieser Fälle, ohne zusätzliche Benachrichtigung.
- [x] Rechte von Subagenten: Ein Subagent darf höchstens so viel wie der Bot, der ihn gestartet hat; „Immer“-Freigaben gelten für beide, damit keine unnötigen Fragen entstehen (`src/subagent-permissions.ts`, im Host-Smoke-Test geprüft).

**Fertig, wenn:** Ein Lauf erscheint vollständig in der Historie, ein Limit stoppt ihn nachweislich, und eine offene Freigabe ist ohne Sitzungswechsel erteilbar.

---

## Goal 3 – Event-Trigger und Routine-Ausbau (Phase 2)

**Ziel:** Bots und Teams arbeiten selbstständig, ohne dass der Nutzer jeden Lauf anstößt.

- [x] Routine wird eine Liste von Routinen pro Agent/Team; bestehende Einzelroutine migrieren.
- [x] Trigger-Arten: Zeitplan (Cron/Intervall) und Dateiänderung (konfigurierte Pfade/Globs, debounced).
- [ ] Trigger-Art MCP-Event: wartet auf OpenCode. Der Host lehnt sie für Plugins und über HTTP ab (gemessen mit 2.6.7, siehe `docs/OPENCODE-API.md`); nur ein Modell darf sie im Chat anlegen.
- [x] Teams erhalten eigene Routinen (z. B. wöchentlicher Team-Bericht).
- [x] Routine-Ansicht: letzter Lauf, Ergebnis, nächster Termin, pausieren, sofort starten.
- [x] Alle Runs landen in der Historie aus Goal 2.
- [x] Fehlerzustände: ungültiger Cron, Trigger nicht erreichbar, Doppelauslösung verhindern.

**Fertig, wenn:** Eine Routine läuft zuverlässig, ist pausierbar, und ein Trigger-Fehler ist sichtbar statt still zu scheitern.

---

## Goal 4 – Memory-Ausbau (Phase 3, nur offene Punkte)

> **Zurückgestellt (24.12.2026, Entscheidung des Nutzers):** Dieses Goal wartet auf eine eigene Memory-Engine, die Hindsight ersetzen soll. Die Punkte unten stammen aus der Zeit davor und werden dann neu geplant. Nach Goal 3 geht es mit Goal 5 weiter.

**Ziel:** Bots erinnern sich strukturiert und nachvollziehbar; Hindsight bleibt unangetastet.

- [ ] Strukturierte Memory-Einträge: Text, Tags, pinned, erstellt/geändert, Quelle.
- [ ] Memory-Browser im Editor: durchsuchen, filtern, hinzufügen, bearbeiten, löschen, pinnen.
- [ ] Migration der bestehenden `MEMORY.md` als Eintrag beim ersten Laden.
- [ ] `agent_sidebar_memory` erweitern: `search`, `list`, `add`, `update`, `delete` zusätzlich zu `read`, `append`, `replace`.
- [ ] Kontext-Injektion: gepinnte + neueste Einträge immer dabei, ältere per Suche abrufbar.
- [ ] Schalter pro Bot: Hindsight-Recall/Retain aktiv (Default an); minimale Ergänzung im Hindsight-Plugin.
- [ ] Optional: Hindsight-Hinweis in `buildInstructions`.
- **Nicht bauen:** zweite Bridge, eigenes Retain, Tag-Namespaces, doppeltes Recall.

**Fertig, wenn:** Ein Bot nach einem Neustart nachweislich auf einen gepinnten Eintrag zugreift, und Hindsight unverändert separat läuft.

---

## Goal 5 – Integrationen (Phase 4)

**Ziel:** Externe Dienste sind sichtbar, kontrolliert und pro Bot freigebbar.

- [x] Bereich **„Integrationen“**: verfügbare OpenCode-Integrationen und MCP-Server mit Status.
- [x] Verbinden über vorhandene OpenCode-Flows (OAuth, API-Key, CLI), Trennen, Status neu prüfen.
- [x] Pro Agent wählbar, welche Integrationen/MCP-Server er nutzen darf.
- [x] Keine Secrets im Plugin speichern.
- [x] Fehler/Freigaben von Integrationen in der Zentrale anzeigen.

**Fertig, wenn:** Eine Integration ist verbunden, pro Bot freigegeben, und ein nicht freigegebener Bot kann sie nachweislich nicht nutzen.

---

## Goal 6 – Always-on und Mobile (Phase 5)

**Ziel:** Das System läuft dauerhaft und ist sicher von unterwegs erreichbar.

Der Praxistest am Handy mit Tailscale und der abschließende Sicherheitscheck für den Fernzugriff sind separat zurückgestellt.

- [x] Headless-/Server-Betrieb: Setup-Anleitung (README) und Skript `scripts/always-on.mjs` für dauerhaften Betrieb. Auf macOS mit launchd geprüft, unter Linux nur die Units mit `systemd-analyze` in der CI.
- [x] Gesamt-Export/Import für Agenten, Teams, Memory und Einstellungen.
- [ ] Bedienung vom Handy: Agentenliste, Chat öffnen, Nachricht senden, Freigaben erteilen, Läufe/Status sehen, Routinen pausieren. **Keine eigene PWA:** Die Weboberfläche von OpenCode lädt dieses Plugin auch in Handygröße. Dort gemessen: Agentenliste, Chat, Nachricht senden, Freigabe in der Zentrale, Läufe, Routinen pausieren und fortsetzen. Offen: ein echtes Handy.
- [ ] Zugriffsschutz per Token, standardmäßig nur lokal gebunden; Fernzugriff über Tailscale/Cloudflare Tunnel/Reverse Proxy mit TLS. Anmeldung, lokale Bindung und Kopplung bringt OpenCode mit; der Weg über Tailscale ist beschrieben, aber noch nicht ausprobiert.
- [ ] Optional: Telegram-/Discord-Bridge für Chat und Freigaben.
- [ ] Sicherheitscheck: Auth, Rate-Limits, keine offenen Endpunkte, keine Secrets in Logs. Lokal geprüft (`docs/OPENCODE-API.md`): keine offene Methode laut `/openapi.json`; weder Passwort noch Kopplungscode in den Ordnern des Hosts, auch nicht im Log. Offen: OpenCode bremst falsche Passwörter nicht; Prüfung über den echten Fernzugriff.

**Fertig, wenn:** Ein Lauf vom Handy aus gestartet und eine Freigabe erteilt werden kann, ohne die lokale Sicherheitsgrenze zu verletzen.

---

## Goal 7 – Produktpolitur und Distribution

**Ziel:** Aus dem funktionsfähigen System wird ein benutzbares, installierbares Produkt.

- [x] Designsystem und konsistente Komponenten für alle Ansichten (`gui/parts.ts`, `docs/DESIGN.md`; ein Test lehnt eigene Karten, Hinweise und Textfarben ab).
- [x] Onboarding: geführter Einstieg im Plugin vom ersten Klick bis zum Chat. Im Browser sind es zwei Klicks bis zum Chat des ersten Agenten; mit einem neuen Nutzer samt Installation ist die Zeit nicht gemessen.
- [x] Auf der Startseite Bots und Teams direkt aus der Chatauswahl anlegen. Der Einstieg für den ersten Agenten und das Seitenpanel bei geöffnetem Chat bleiben erhalten.
- [x] Erstellen und bestehende Chats mit Gruppenüberschriften trennen. In separaten macOS-Fenstern Platz für die Fensterknöpfe lassen.
- [x] Beim Feldwechsel im Editor den bisherigen Eingabefokus lösen und die Emoji-Vorschau auf die Kachel begrenzen.
- [x] Emoji-Auswahl für Bots und Teams über die Vorschau öffnen, nach Namen suchen und zusammengesetzte Emojis vollständig speichern.
- [x] Leere, ladende, fehlerhafte und Offline-Zustände für alle Kernansichten. Am Code durchgesehen: Agenten, Teams, Zentrale, Integrationen, Routinen und Team-Board. Ergänzt wurde der Hinweis auf veraltete Listen, wenn OpenCode nicht antwortet, und die Meldung bei unlesbarer `routines.json`. Editoren und Team-Board zeigen eine fehlende Verbindung erst beim Laden oder Speichern.
- [ ] Tastaturbedienung und Barrierefreiheit der Kernabläufe. In der Weboberfläche gemessen (`docs/OPENCODE-API.md`): Agentenliste, Agenten- und Team-Editor sind mit Tab vollständig erreichbar, Felder und Knöpfe haben Namen, nach „Zurück“ und „Abbrechen“ kehrt der Fokus bei bestehenden Einträgen zurück. Ebenso bei neuen Einträgen, nach „Speichern“ und „Löschen“. Kontraste der Texte gemessen und auf mindestens 4,5:1 gebracht (Standardthema). Zentrale und Integrationen ebenso geprüft. Offen: Probe mit einem echten Screenreader und in der Desktop-App.
- [x] Team-Editor im isolierten Webclient von OpenCode 2.7.0: alle fünf Textfelder per Klick bearbeiten, Team speichern und erneut öffnen (`docs/OPENCODE-API.md`).
- [x] Abschluss dieser Phase: Team-Chat vor der Löschung vollständig zur Ruhe bringen (H222), offene Bereinigungen anzeigen (W304), Freigaben mit OpenCode 2.7.0 prüfen und Installation sowie Funktionsübersicht auf Deutsch und Englisch aktualisieren.
- [x] Performance-Budgets: Startzeit, Polling, große Listen, Speicherverbrauch (`docs/PERFORMANCE.md`). Start und Abfragen prüft der Host-Test, der Rest ist einmal gemessen, nicht in der Desktop-App.
- [x] E2E-/Praxis-Testplan für macOS, Windows und Linux (`docs/TESTPLAN.md`). Der vollständige Durchgang in der Desktop-App steht noch aus. Windows ist vorerst nicht unterstützt: 155 Tests scheitern, die Rechte sind dort nicht gesichert.
- [x] Installer/Paketierung, Auto-Update, Rollback; Code-Signing/Notarisierung prüfen. Installiert, aktualisiert und zurückgerollt wird mit `opencode plugin` (`npm run test:package`); kein eigener Installer, bewusst kein Auto-Update, nichts zu signieren (`docs/DEPLOYMENT.md`). Nummerierte Releases gibt es noch nicht.
- [x] Nutzerhandbuch, Troubleshooting, FAQ, Changelog, Beispiel-Setups: `docs/GUIDE.md` und `docs/TROUBLESHOOTING.md` (auch deutsch), `CHANGELOG.md`; alle Funktionen beschreibt die README.
- [x] Lizenz und Haftung (MIT, `LICENSE`), Datenschutz (README) und Drittanbieter-Lizenzen (`docs/THIRD-PARTY.md`) klären. Bei einem Installer müssen die Lizenztexte der Pakete mit hinein.
- [x] Beta-Kennzeichnung für nicht vollständig polierte Bereiche (README, beide Sprachen).

**Fertig, wenn:** Ein neuer Nutzer das Produkt ohne Hilfe installiert, den Kern-Workflow durchläuft und bei einem Fehler eine verständliche Lösung findet.

---

## Arbeitsweise (Goal-System)

1. **Immer ein Goal gleichzeitig.** Keine parallelen Baustellen in derselben Phase.
2. **Branch pro Goal:** `feat/...`, `fix/...`, `docs/...`; nie direkt auf `main`.
3. **Erst Goal-Checkliste abarbeiten, dann Definition of Done prüfen.**
4. **Status nach jedem Goal:** `STATUS.md` fortschreiben, erledigte Punkte hier abhaken.
5. **Vor jedem Merge:** `npm run check`, Gitleaks, Reviewer-Bot, Review-Bericht, grüne CI.
6. **Nach jedem Goal:** kurze Rückschau – was fehlt noch für das Endziel? Plan anpassen, nicht schönreden.

---

## Mehrsprachigkeit

- [x] Oberfläche, Vorlagen und Avatarnamen folgen der OpenCode-Sprache (Deutsch, sonst Englisch).
- [x] Meldungen des Server-Teils folgen der Sprache der Oberfläche (`src/server-i18n.ts`, `src/messages.de.ts`).
- [x] Interne Agenten- und Teamanweisungen, Werkzeugbeschreibungen und neue Standardaufträge übersetzen (Automationsnamen bleiben fest, weil sie der Zuordnung dienen).

---

## Ideen für später

Bewusst zurückgestellt; kein Goal und nicht begonnen.

- **Ungestört arbeiten:** Agenten arbeiten ohne ständige Rückfragen in einer abgeschotteten Umgebung, etwa einem OpenCode-Server in einem Container auf einem Linux-Rechner. Dazu ein Rechte-Preset „Sandbox“ und eine Auswahl, wo ein Agent arbeitet. Danach Computer Use mit einem virtuellen Bildschirm. Die Limits aus Goal 2 sind die Voraussetzung dafür.

---

## Offene Entscheidungen

- [ ] Soll `main` zusätzlich eine menschliche Approval verlangen oder genügen Reviewer-Bot + grüne CI?
- [ ] Wann werden Versionen/Tags und ein Release-Workflow eingeführt?
- [ ] Wird das Plugin langfristig als npm-Paket veröffentlicht oder per Git-Clone/Update installiert?
- [ ] Welche Plattformen sind offiziell unterstützt (macOS zuerst, Windows/Linux wann)?
- [ ] Welche OpenCode-Mindestversion wird unterstützt?
