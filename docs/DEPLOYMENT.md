# Deployment & Merge-Weg

Stand: 25.12.2026

## Betriebsmodell

Das Plugin ist **lokal-first** und wird nicht als Server und nicht über npm ausgeliefert:

- **Code bei Nutzern:** Paket aus GitHub, von OpenCode in seinem Cache-Ordner abgelegt
- **Code bei der Entwicklung:** `~/Projekte/open-code-bots` (Git-Repo), erreichbar über den Symlink `~/.config/opencode/plugins/agent-sidebar`
- **Daten:** `~/.config/opencode/agent-sidebar/` (bleiben bei Updates/Rollbacks erhalten)
- **OpenCode-Konfiguration:** kein Eintrag nötig (mit Server und Weboberfläche geprüft, nicht in der Desktop-App); OpenCode findet das Plugin im Ordner `plugins`
- **GUI:** Psychoscript-GUI unter `gui/` (Manifest `plugin.toml`, `entry = "gui/init.ts"`) mit eigenen Icons unter `icons/`; OpenCode Desktop lädt die Quellen direkt (Zero-Build, kein `.cjs`-Bundle). `package.json` exportiert `./gui-experimental` → `./plugin.toml` und `.` → `./src/index.ts`.

## Voraussetzungen

- Node.js 22 LTS **ab 22.19.0** (empfohlen; CI: Node 22) oder eine von Vitest ausdrücklich unterstützte aktuelle LTS-Version (lokal getestet mit 26.13.1)
- npm (Lockfile-basiert, `npm ci`)
- gitleaks (für den fail-closed pre-commit-Hook und den lokalen Scan)
- OpenCode Desktop mit Psychoscript-Unterstützung (getestet mit 2.6.7, Contract 1.23) und verknüpftem Plugin-Ordner

## Gates vor jedem Push

| Gate | Prüfung | Wo |
| --- | --- | --- |
| G1 Tests | `npm run check` (Lint, Typecheck inkl. Tests und GUI, Vitest) | lokal |
| G2 Secret-Scan | gitleaks fail-closed pre-commit + CI-CLI über die volle Historie | lokal + CI |
| G3 CI | `.github/workflows/platforms.yml`: Tests auf macOS; `.github/workflows/ci.yml`: Quality-Chain, `npm audit --omit=dev --audit-level=high`, gitleaks | GitHub Actions |
| G4 Review | Reviewer-Bot (`bot-repo-reviewer-0sxab`, DeepSeek V4.1 Flash max) prüft Diff/Arbeitsstand; Bericht in `docs/reviews/` | lokal |
| G5 Merge | PR gegen `main`, CI `quality` grün, Review-Bericht verlinkt, Ruleset `main` beachtet | GitHub |

Die lokale Projektvorlage (vibe-coding-os, z. B. in `~/Projekte/pilot-warteliste`) nutzt dasselbe Muster: AGENTS.md, Quality-Chain, CI als „Gate, das kein Agent umgehen kann“, gitleaks, PR-Template mit Review durch Nicht-Autor/andere Modellfamilie. Antigravity hat lokal keine eigene CI-/Deploy-Konfiguration für dieses Projekt; seine `native_swarm`-Verifier und `permissioned-github`-Regeln sind Ideengeber, ersetzen aber nicht die Repo-Gates.

## Merge-Weg auf GitHub

**Bootstrap-Ausnahme (einmalig):** Der allererste Commit darf nach bestandenem Review und grüner lokaler Quality-Chain direkt auf `main` gepusht werden, weil ohne ersten Commit kein PR und kein Ruleset möglich ist. Die Ausnahme wird im ersten Review-Bericht dokumentiert. Danach gilt ausschließlich der folgende PR-Weg.

1. Branch anlegen (`feat/...`, `fix/...`, `docs/...`), Änderungen committen.
2. `npm run check` + Reviewer-Bot-Review, Findings beheben.
3. Review-Bericht unter `docs/reviews/JJJJ-MM-TT-thema.md` ablegen und mitcommitten.
4. Branch pushen, PR gegen `main` öffnen (Template ausfüllen: Was/Warum, Testoutput, Review-Referenz).
5. CI-Job `quality` muss grün sein.
6. Merge (Squash oder Merge-Commit) nur nach grünem CI und dokumentiertem Review. Danach Branch löschen.

Nach dem Initial-Push wird für `main` ein Ruleset empfohlen/gesetzt:

- Pull Request vor Merge erforderlich
- Status-Check `quality` erforderlich
- Force-Push und Branch-Löschung blockiert

## Installation, Update und Rollback

Nutzer installieren mit `opencode plugin add github:Axe240-commits/open-code-bots`; die Schritte stehen in der README. Es gibt bewusst keinen eigenen Installer und kein eigenes Auto-Update: OpenCode 2.6.7 bringt `plugin add`, `check`, `update` und `remove` mit.

**Gemessen am isolierten Host** (`npm run test:package`): Ohne Stand folgt das Plugin `main`; `check` meldet einen neueren Commit, `update` spielt ihn ein. Mit `#<commit>` oder Tag bleibt es dort, auch bei `update`. Die Agenten bleiben jedes Mal erhalten. Die Oberfläche lädt aus dem Paket (im Browser geprüft, nicht in der Desktop-App). Zeigt zugleich noch die Verknüpfung eines Klons in den Ordner `plugins`, meldete `check` einen Fehler; daher nur einen Weg nutzen.

**Folge:** Jeder Merge nach `main` ist für Nutzer das nächste Update. Vor einem Merge, der Server, Manifest oder Paketaufbau ändert, `npm run test:package` ausführen; der Test nimmt den letzten Commit, nicht uncommittete Änderungen.

**Eigener Klon:** `git pull --ff-only`, `npm ci`, `npm run check`, dann OpenCode vollständig neu starten. Zurück: `git checkout <commit>` und `npm ci`. Vor beidem den Datenordner sichern, während OpenCode beendet ist; ältere Versionen lassen Daten einer neueren unverändert, zeigen sie aber eventuell nicht (`docs/DATA-FORMAT.md`).

**Code-Signing und Notarisierung** betreffen bei Apple ausführbare Mach-O-Programme, Disk-Images und Installer-Pakete ([Apple](https://developer.apple.com/documentation/security/notarizing-macOS-software-before-distribution), [Erläuterung](https://developer.apple.com/forums/thread/710738)). Dieses Plugin besteht aus TypeScript-Quellen, die OpenCode lädt; hier gibt es nichts zu signieren oder zu notarisieren. Die Herkunft sichern HTTPS und der Commit. Ein eigenes App-Paket oder ein `.pkg` würde beides nötig machen.

## Dauerbetrieb und Handy

Eine eigene mobile Oberfläche oder ein eigener Server sind nicht nötig, siehe „Dauerbetrieb und Handy“ in der README. `scripts/always-on.mjs install` richtet auf macOS einen LaunchAgent und auf Linux einen systemd-Timer für den angemeldeten Nutzer ein, `remove` entfernt ihn wieder.
