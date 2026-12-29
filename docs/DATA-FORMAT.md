# Datenformat, Migration und Wiederherstellung

Gilt für `agents.json` und `teams.json`, zum Teil auch für `runs.json` (eigener Abschnitt), in `~/.config/opencode/agent-sidebar/`. Umsetzung: `src/data-format.ts`, `migrateDataFiles` in `src/index.ts`, Tests: `tests/data-format.test.ts`.

## Versionen

| Version | Inhalt |
| --- | --- |
| 0 | Altbestand ohne `version`: reine Liste oder Objekt mit `agents` bzw. `teams` |
| 1 | aktuell: `{ "version": 1, "agents": [...] }` bzw. `"teams"` |

Beim Start prüft das Plugin beide Dateien, bevor es Bestandsdaten verändert:

- **Aktuelle Version:** nichts passiert.
- **Ältere Version:** Zuerst werden alle betroffenen Dateien bytegenau nach `backups/` gesichert (`agents-v0-<Zeitpunkt>-<Zufall>.json`), dann umgestellt. Misslingt eine Sicherung, wird nichts verändert, und die Bots bleiben gesperrt.
- **Neuere oder ungültige Version:** Die Bots bleiben mit einer Meldung gesperrt; keine der beiden Dateien wird geändert.
- **Beschädigte oder unlesbare Datei:** Die Bots bleiben gesperrt, und keine der beiden Dateien wird geändert; die Meldung nennt Datei und Grund.
- **Änderung von außen während der Umstellung:** Unmittelbar vor dem Ersetzen wird der Inhalt noch einmal verglichen; bei einer Abweichung bleibt die Datei, wie sie ist. Dasselbe gilt beim normalen Speichern, mit einer Ausnahme: Eine von außen gelöschte Datei wird dabei aus dem Arbeitsspeicher neu angelegt. Zwischen Vergleich und Ersetzen bleibt ein winziges Zeitfenster, das sich ohne gemeinsame Dateisperre mit dem anderen Programm nicht schließen lässt. Die Dateien deshalb nur bei beendetem OpenCode von Hand ändern.

Sicherungen werden nicht automatisch gelöscht.

## Regeln für Änderungen

- Ein neues, optionales Feld an der Datei, an einem Bot oder an einem Team braucht keine neue Version. Ältere Plugin-Stände ab dieser Änderung erhalten ihnen unbekannte Felder dort beim Speichern.
- **Nicht** erhalten bleiben unbekannte Felder innerhalb verschachtelter Werte (etwa `routine` oder `customSkills`) und an einem Bot, der aus einem Löschjournal wiederhergestellt wird. Solche Änderungen brauchen eine neue Version.
- Eine neue Version ist ein weiterer Eintrag in `MIGRATIONS`, dazu Fixture und Test. Veröffentlichte Einträge werden nicht mehr geändert.
- `mcpServers` am Bot nennt die einzigen MCP-Server, die er nutzen darf; `null` oder fehlend überlässt das seinen Rechten, unlesbare Werte gelten als „keiner“. Ein älterer Plugin-Stand erhält das Feld, wendet es aber nicht an.
- Neue Dateien tragen von Anfang an `version` und werden in `MIGRATIONS` aufgenommen.

## Laufhistorie `runs.json`

`{ "version": 1, "since": …, "runs": [...] }`, von alt nach neu, begrenzt auf die neuesten 100 je Bot, 100 je Team und 500 insgesamt. Laufende Einträge bleiben auch darüber hinaus erhalten; Teilaufgaben zählen beim ausführenden Bot, nicht beim Team. `since` ist der Beginn der Aufzeichnung; frühere Läufe werden nicht nachgetragen. Umsetzung: `src/run-history.ts`.

- Ein Lauf enthält Bot oder Team mit damaligem Namen, Session, Auslöser, Beginn, Ende, Ergebnis, Art des Fehlers und Verbrauch, aber keine Aufträge, Antworten oder Fehlermeldungen (diese können Teile der Anfrage enthalten).
- Aufgenommen werden nur Läufe, deren Session sich als Chat des Bots oder Teams bestätigen lässt. Gehört sie später jemand anderem, wird ein noch offener Lauf ohne Verbrauch als `unknown` abgeschlossen.
- Ist der Event-Strom unterbrochen, wird je Session höchstens der letzte Lauf nachgetragen, ohne Verbrauch. Ausnahme: Bei Teilaufgaben ist der Verbrauch bekannt, weil jede eine eigene Session hat, die vor dem Löschen abgelesen wird. Frühere Läufe in dieser Lücke fehlen. Für harte Limits reicht die Historie allein deshalb nicht.
- Teilaufgaben von Teammitgliedern sind eigene Läufe (`kind: "member"`). Der Verbrauch eines Teamlaufs enthält sie nicht.
- `usage: null` heißt „nicht bekannt“, etwa wenn der Beginn verpasst wurde. `cost: 0` heißt nicht „kostenlos“: OpenCode meldet bei vielen Modellen keinen Preis.
- `trigger: null` heißt „nicht sicher bekannt“, etwa bei einem Start während einer Unterbrechung. Routinen werden auch dann erkannt.
- `ended: null` bei einem beendeten Lauf heißt, dass das Ende nicht beobachtet wurde, etwa nach einem Absturz.
- Ist die Datei beschädigt, zu neu oder von außen geändert, arbeiten die Bots weiter. Dasselbe gilt für Dateien über 20 MB. Die Datei bleibt, wie sie ist; neue Läufe stehen bis zum nächsten Start nur im Arbeitsspeicher. Zum Neuanfang OpenCode beenden und die Datei verschieben; wird sie im Betrieb gelöscht, legt der nächste Lauf sie mit dem bekannten Stand neu an.

## Routinen `routines.json`

Alle Routinen der Agenten (`src/routines.ts`). Beim Start übernimmt das Plugin die einzelne Routine aus `agents.json` und setzt sie dort auf `null`. Agenten mit offenem Reparaturfall behalten sie bis zum nächsten Start danach. **Rückkehr zu einer älteren Version:** Sie kennt diese Datei nicht. Die Automationen laufen weiter, sind dort aber nicht mehr zu sehen; vorher die Routinen entfernen oder die Datensicherung zurückspielen.

- `routines`: je Routine `id`, genau ein Besitzer (`agentId` oder `teamId`, das andere `null`), `name`, `enabled`, `trigger`, `prompt`, `created`, `pending` und `known`.
- `trigger`: `cron`, `every` oder `files` mit `patterns` (Ordner und Muster, ausgehend vom Arbeitsordner). Routinen mit `files` haben keine Automation, `known` ist leer; das Plugin beobachtet den Ordner selbst (`src/file-watch.ts`) und merkt sich den letzten Start in `lastStart`. Eine ältere Version hält eine Datei mit solchen Routinen für ungültig: Sie ändert dann nichts, zeigt aber auch keine Routinen.
- Der Lauf einer Routine trägt in `runs.json` ihre Kennung als `routineId`, soweit sie bekannt ist. Ältere Einträge haben sie nicht.
- `known`: alle Automationen, die es für die Routine geben könnte, mit `id` (`null`: Anlegen begonnen, Antwort offen), `sessions`, `directory` `verified` (am Host gesehen und erkannt) und `foreign` (gehört nachweislich zu etwas anderem und wird nie über die ID gelöscht). Eine neue Automation entsteht erst, wenn keine davon mehr da ist.
- `pending`: Der Nutzer will eine Automation nach diesem Stand. Ohne das bleibt eine verschwundene verschwunden (`missing`).
- `removed`: gelöschte Routinen (`id`, `known`, `shown` mit Besitzer, Name und Auslöser für die Anzeige), deren Automation noch da sein könnte. Der Abgleich versucht es erneut, bis sie nachweislich weg ist.
- `leaving`: Besitzer, deren Löschung begonnen hat. Nur dieser Nachweis erlaubt es, Routinen ohne Besitzer zu entfernen; eine fehlende `agents.json` genügt nicht.
- `migrated`: Agenten, deren einzelne Routine schon übernommen wurde. So geschieht das genau einmal, und eine danach gelöschte Routine kommt nicht zurück.
- Erst wird die Datei geschrieben, dann werden die Automationen angeglichen. Jede neue Automation trägt die `id` ihrer Routine im Feld `state`; übernommene werden an ID und Ziel-Chat erkannt und laufen unverändert weiter. Passt eins davon nicht, bleibt die Automation unberührt und die Routine zeigt einen Fehler.
- Löscht der Nutzer eine Automation in OpenCode, gilt die Routine als `missing` und kommt erst beim nächsten Speichern wieder. Fehler versucht das Plugin nach einer Minute erneut.
- Ungültige Daten oder eine neuere Version bleiben unangetastet und sperren nur die Routinen.

## Limits `limits.json`

`{ "version": 1, "limits": {…}, "day": "2026-01-31", "used": {…}, "sessions": {…}, "runs": {…} }`; Schlüssel sind `agent:<id>` und `team:<id>`. Die Datei entsteht erst mit dem ersten Limit. Umsetzung: `src/limits.ts`.

- `limits` enthält je Bot oder Team `runTokens`, `runCost`, `dayTokens`, `dayCost` und `dayRuns`; fehlende Werte heißen „kein Limit“.
- `used` ist der Verbrauch von `day` (Ortszeit). `sessions` und `runs` halten den Zählerstand der Chats und laufenden Läufe, damit ein Neustart nichts verliert oder doppelt zählt.
- Eigener Zähler statt `runs.json`: Die Historie ist gekürzt und enthält Subagenten nicht.
- Tokens sind `input + output + reasoning + cache.write`.
- Läufe, die während einer Unterbrechung des Event-Stroms beginnen und enden, werden nicht gezählt.
- Ist die Datei nicht lesbar, startet das Plugin keine Läufe mehr und ändert sie nicht. Läufe, die OpenCode selbst startet, sind dann nicht begrenzt. Zum Neuanfang OpenCode beenden und die Datei verschieben.

## Gesamtsicherung `*.backup.json`

`{ "format": "opencode-agent-sidebar-backup", "version": 1, "exportedAt": …, "agents": [...], "teams": [...] }`. Umsetzung: `src/backup.ts`.

- `agents` hat die Felder des Einzelexports, dazu `id` und `limits`; `teams` dazu `board`, `routines` und `limits`. Session- und Automations-IDs stehen nicht darin.
- `id` dient nur dem Abgleich: Gleiche ID heißt „schon da“ und wird übersprungen. Neue Einträge bekommen eine neue ID, Mitglieder und Leitung der Teams werden umgerechnet.
- Jeder Eintrag wird über denselben Weg wie in der Oberfläche angelegt und geprüft. Scheitert einer, laufen die übrigen weiter, und das Ergebnis nennt ihn.
- Lesefehler, unvollständige Agentendaten und offene Routine-, Teamleitungs- oder Löschjournale blockieren den Export. Eine Warnung zur Arbeitschat-Bereinigung in `session-repairs.json` allein blockiert ihn nicht. Arbeitschats und Reparaturfälle sind nicht Teil des Exports.

## Beschädigte Datei reparieren

Lässt sich der Bestand nicht laden, zeigt die Oberfläche den Grund und bietet `agents.json` und `teams.json` zum Speichern an. Die Kopie ist bytegleich mit der Datei; sie enthält Aufgaben, Ordnerpfade und Session-IDs, also vor dem Weitergeben prüfen. Andere Dateien des Datenordners werden nicht angeboten, ebenso wenig Verknüpfungen (Symlinks, Hardlinks) und Dateien über 20 MB; solche Fälle von Hand kopieren.

1. Kopie über „agents.json speichern …“ bzw. „teams.json speichern …“ sichern.
2. OpenCode beenden und den Hintergrunddienst anhalten: `opencode service stop`.
3. Die Datei im Datenordner reparieren oder eine Sicherung zurückspielen (nächster Abschnitt). Bei Bots nennt die Meldung die Nummer oder ID des fehlerhaften Eintrags, bei Teams nur die Art des Fehlers.
4. OpenCode starten.

## Sicherung wiederherstellen

1. OpenCode beenden und den Hintergrunddienst anhalten: `opencode service stop`.
2. Den ganzen Ordner `agent-sidebar` an einen anderen Ort kopieren.
3. Die gewünschte Datei aus `backups/` über `agents.json` bzw. `teams.json` kopieren.
4. OpenCode starten. Eine ältere Version wird dabei erneut gesichert und umgestellt.

Eine Sicherung enthält den Stand vor der Umstellung. Später angelegte Bots oder Chat-Zuordnungen fehlen darin.
