# AGENTS.md – Regeln für Mitwirkende und Agenten

Gilt für alle Änderungen in diesem Repository. Kurz, verbindlich, ohne Ausnahmen.

## Projekt

- Repo: `~/Projekte/open-code-bots` (Git, Remote `github.com/Axe240-commits/open-code-bots`, öffentlich)
- Plugin-Pfad in OpenCode: `~/.config/opencode/plugins/agent-sidebar` → Symlink auf dieses Repo
- Laufende Daten: `~/.config/opencode/agent-sidebar/` (Agenten, Teams, Memory, Skills) – **niemals** ins Repo kopieren oder committen
- Interne IDs (`agent-sidebar`, `as-*`, `bot-*`) und Datenpfade nicht ohne Migration ändern; bestehende Agenten, Teams und Sessions müssen erhalten bleiben
- Hindsight ist ein separates Plugin (`~/.config/opencode/plugins/hindsight`): keine zweite Bridge, kein eigenes Retain, keine Tag-Namespaces in diesem Repo bauen

## Vor der Arbeit

1. `git status` und aktuellen Branch prüfen. Nie direkt auf `main` entwickeln – Ausnahme ist ausschließlich der einmalige Bootstrap-Push (siehe unten).
2. `PLAN.md` und `STATUS.md` lesen: Was ist der aktuelle Scope, was ist offen?
3. Bei Rechten, Tools, Sessions, Migrationen: bestehende Tests und Implementierung lesen, bevor du änderst.
4. Unklarer Scope? Fragen statt raten.

## Regeln

- Keine Secrets, Tokens, Zugangsdaten oder persönlichen Daten in Code, Tests, Logs, Doku oder Commits. Kein `--no-verify`.
- Neue Abhängigkeit nur mit Begründung; Dev-Abhängigkeiten (Test/Lint) sind ok, Runtime-Abhängigkeiten sparsam halten.
- Neue Features und Bugfixes brauchen Tests (Happy Path + mindestens ein Fehler-/Missbrauchsfall). Bugfix ohne Regressionstest ist unvollständig.
- Tests nicht löschen, skippen oder abschwächen, um grün zu werden.
- Bestehende Nutzerdaten und Sessions nicht zerstören; neue Felder optional mit Defaults und Migration.
- Doku aktuell halten: Änderungen an Features in `README.md`, Fortschritt in `PLAN.md` abhaken, `STATUS.md` fortschreiben.
- GUI-Änderungen: Psychoscript-GUI unter `gui/` (Manifest `plugin.toml`, Zero-Build) pflegen; `npm run typecheck` prüft sie mit `gui/tsconfig.json` gegen die Contract-Typen von `@opencode/plugin`. Kein `.cjs`-Bundle mehr anlegen. Neue Icons unter `icons/` und Manifest-Capabilities nur mit Begründung erweitern.
- Keine `console.log`-Debugs oder temporären Backups committen.

## Quality-Chain (Pflicht vor jedem Commit/Push)

```bash
npm run check
```

Das führt aus: `oxlint src tests gui` → `tsc --noEmit` → `tsc -p gui/tsconfig.json --noEmit` → `vitest run`.
Zusätzlich vor Push: `gitleaks git --redact --config .gitleaks.toml` (der pre-commit-Hook prüft gestagte Änderungen bereits fail-closed). Der allgemeine `git diff --staged --check` und pfadbezogene Varianten sind in den restriktiven Presets nicht automatisch erlaubt (sie können Diff-Zeilen ausgeben). Für alle gestagten Textdateien inklusive versteckter Dateien und des endungslosen `scripts/githooks/pre-commit` ist der inhaltsfreie, erlaubte Projektbefehl `npm run check:whitespace` vorgesehen (Lesefehler beenden ihn mit Exit-Code 1); der Hauptagent führt `git diff --staged --check` vor jedem Review zusätzlich manuell aus und nennt das Ergebnis, der Reviewer kann es mit ausdrücklicher Freigabe ausführen.

## Review- und Push-Gate

1. Änderungen auf einem Feature-/Fix-Branch (`feat/...`, `fix/...`, `docs/...`) committen.
2. **Reviewer-Bot** `bot-repo-reviewer-0sxab` (Modell `opencode-go/deepseek-v4.1-flash`, Variante `max`, Preset `review`, Arbeitsordner dieses Repo) um Review bitten. Er ändert nichts; er prüft Diff/Arbeitsstand, führt `npm run check` aus und meldet Findings nach Schweregrad.
3. Kritische/wichtige Findings beheben und erneut reviewen lassen. Das Review-Ergebnis (Datum, geprüfter Stand/Commit, Findings, Ergebnis) unter `docs/reviews/` ablegen. Der Reviewer-Bot ist der Nicht-Autor-Reviewer mit anderer Modellfamilie.
4. Erst danach pushen. Auf GitHub: PR gegen `main`, CI-Job `quality` muss grün sein, Review-Bericht verlinken. Merge erst nach grünem CI und Review.
5. `main` bleibt geschützt (Ruleset: PR, Status-Check `quality`, Force-Push-Schutz). Kein Force-Push auf gemeinsame Branches.

Wenn der Reviewer-Bot wegen fehlender Rechte eine Aktion nicht ausführen kann: nicht die Guardrails entfernen, sondern gezielt prüfen, ob das Preset (`review`) oder ein engerer Allow-Eintrag ergänzt werden muss – und das hier dokumentieren.

## Bootstrap-Ausnahme (einmalig)

Der allererste Commit darf nach bestandenem Review und grüner lokaler Quality-Chain direkt auf `main` erfolgen. Grund: Ohne ersten Commit gibt es keinen PR und kein Ruleset. Diese Ausnahme gilt genau einmal, wird im ersten Review-Bericht unter `docs/reviews/` dokumentiert und danach durch den Schutz von `main` (PR, Status-Check `quality`, Force-Push-Schutz) ersetzt. Alle späteren Änderungen laufen über Branch und PR.

## Deployment / Update

Siehe `docs/DEPLOYMENT.md`. Kurz: Kein Server-Deploy in diesem Stand. Installation/Update = Repo aktualisieren, `npm ci`, `npm run check`, Plugin in OpenCode neu laden. Die Trennung Code (`~/Projekte/open-code-bots`) und Daten (`~/.config/opencode/agent-sidebar/`) macht Updates und Rollback einfach.
