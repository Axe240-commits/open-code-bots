# Review 135 – Plattformen und Testplan

**Stand:** `docs/platforms` · `1f585b5` auf `5db6d76` (Commits `c4e3ee1` Workflow, `1f585b5` Doku) · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden: **1130 Tests bestanden, 1 übersprungen**, 56 Dateien grün.

### Merge-Blocker

🔴 **K217 – `TESTPLAN.md` Schritt 4 verlangt Pausieren/Fortsetzen auch für eine Dateiauslöser-Routine**
`docs/TESTPLAN.md:24`, `gui/init.ts:2887–2895`

Der Schritt lautet: „**Routine** mit Intervall und eine mit Dateiauslöser: Beide laufen, Pausieren und Fortsetzen wirken.“ Bei einer Dateiauslöser-Routine gibt es aber weder **Pausieren** noch **Fortsetzen**: `routineList()` zeigt für `trigger.type === "files"` im aktiven Zustand **Start now** und **Switch off**, im ausgeschalteten Zustand **Switch on**. **Pause** und **Resume** existieren nur bei Automations-Routinen mit Intervall/Cron. Ein Tester, der den Schritt wörtlich befolgt, findet die genannten Aktionen nicht und kann das Ergebnis falsch bewerten. **Fix:** Schritt teilen: Intervall-Routine – läuft, **Pause** und **Resume** wirken; Dateiauslöser-Routine – läuft, **Switch off** und **Switch on** wirken.

### Folgepunkte

🟠 **W293 – `TESTPLAN.md` Schritt 11 ist zu breit und schlägt nach den deutschen Schritten zwangsläufig fehl**
`docs/TESTPLAN.md:31`, `README.md:50`, `README.de.md:73`

„Sprache auf Englisch stellen: keine deutschen Texte in Oberfläche und Meldungen“ ist nach den vorherigen Schritten nicht erfüllbar: In den Schritten 1–10 wurden deutschsprachige Vorlageninhalte als Agenten-, Aufgaben-, Skill- und Routinewerte gespeichert; diese Daten werden bei einem Sprachwechsel nicht übersetzt. Außerdem sind laut README interne Agenten-Anweisungen, Werkzeugbeschreibungen, Standardaufträge und Automationsnamen weiterhin deutsch; `PLAN.md:401` führt das als offenen Punkt. **Fix:** Auf „sichtbare Oberfläche und Meldungen des Plugins bei frisch angelegten englischen Inhalten“ eingrenzen oder die bekannten Ausnahmen ausdrücklich nennen.

**H200 – Weitere Testplan- und Doku-Präzisierungen**

- `docs/TESTPLAN.md:26`: „Mit einem Lauf pro Tag startet der zweite nicht und nennt den Grund“ gilt für den **Blitz**-Knopf; Chat-Nachrichten und Routinen startet OpenCode selbst, solche Läufe werden erst nach Beginn gestoppt (`README.md` Limits-Abschnitt). Den Prüfweg (**Run now**/Blitz) nennen.
- `docs/DEPLOYMENT.md:72`: Der Kommentar „Ein Eintrag in opencode.jsonc ist nicht nötig“ steht noch absolut da, während `docs/DEPLOYMENT.md:11` und `README.md:42` die Desktop-App ausdrücklich ausklammern und die Fehlerhilfe den Eintrag als Rückfallweg nennt. Den Kommentar angleichen.
- `docs/TESTPLAN.md:9`: 155 von 1124 deckt den Windows-Lauf; die aktuelle Suite hat 1130 bestandene Tests (+1 übersprungen). Falls die Windows-Zahl aus einem älteren Stand stammt, Datum/Commit ergänzen; die Aussagen zu Windows selbst sind durch `src/index.ts:1969–1979` (Backslash-Ablehnung) und `src/shell-policy.ts` gedeckt.

**H201 – `untilStored()` verdeckt derzeit keine echten Fehler, ist aber eng**
`tests/run-history.test.ts:54–59`, Aufrufe `:70,95,186,886`

Die Änderung aus PR #32 ist richtig: Sie wartet mit `vi.waitFor` darauf, dass `runs.json` den erwarteten letzten Outcome enthält, statt sofort nach dem In-Memory-`list`-Stand zu lesen. Schlägt das Schreiben fehl oder wird nie geschrieben, läuft `vi.waitFor` in den Timeout und der Test scheitert weiterhin. An den vier aktuellen Einsatzstellen kann ein alter Dateistand nicht versehentlich passen: Entweder gibt es noch keine Datei, oder der vorherige letzte Eintrag hat einen anderen Outcome (`succeeded` → erwartet `running`). **Risiko für später:** `untilStored` prüft nur `runs.at(-1).outcome`; bei einer Datei, die bereits mit diesem Outcome endet, oder wenn ein neuer Lauf nicht geschrieben wird, könnte es zu früh erfolgreich sein. Besser auf Lauf-ID/Länge oder den vollständigen erwarteten Eintrag prüfen.

### Geprüft

- **Workflow:** `.github/workflows/platforms.yml` hat `contents: read`, was für Checkout, `npm ci`, Cache und Tests ausreicht. Der Matrix-Ausdruck ist gültig: `pull_request` ergibt `["macos-latest"]`, `workflow_dispatch` ergibt beide Systeme; macOS läuft bei jedem PR, Windows nur von Hand. Dass ein manueller Windows-Lauf rot endet, ist nach der Entscheidung „nicht unterstützt“ erwartbar.
- **W291/W292/H199** aus Review 134 sind in PR #31 eingearbeitet: Installationsaussage in README/Troubleshooting mit Server/Weboberfläche qualifiziert und Desktop-Rückfallweg ergänzt; Watcher-Benachrichtigung nur bei Hintergrundfenster; App-geschlossen-Antwort mit Dateiauslöser-Hinweis; Docs-Keeper-, Limits-, URL- und Import/Export-Präzisierungen vorhanden.
- **README-Tabellen und TESTPLAN-Messwerte:** Beta-Aussagen zu macOS, Linux, Windows, Handy, Dauerbetrieb, Tastatur und Screenreadern decken sich mit Messung und Code; die Windows-Beschreibung nennt die echte Löschpfad-Ablehnung korrekt.

Keine Dateien geändert.

**Merge-Freigabe für `1f585b5`: Nein, wegen K217.** Nach der Korrektur von Schritt 4 (und möglichst W293/H200) ist die Doku freigebbar.
