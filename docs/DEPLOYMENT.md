# Deployment & Merge-Weg

Stand: 23.12.2026

## Betriebsmodell

Das Plugin ist **lokal-first** und wird nicht als Server oder npm-Paket ausgeliefert:

- **Code:** `~/Projekte/open-code-bots` (Git-Repo), erreichbar über den Symlink `~/.config/opencode/plugins/agent-sidebar`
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

## Erstinstallation / Update / Rollback

### Update auf einem Rechner

```bash
cd ~/Projekte/open-code-bots
git pull --ff-only
npm ci
npm run check
```

Danach in OpenCode Desktop: **Einstellungen → Extensions → Plugins → Reload** (oder App neu starten). Daten und Sessions bleiben erhalten.

### Erstinstallation (anderer Rechner)

```bash
git clone https://github.com/Axe240-commits/open-code-bots.git ~/Projekte/open-code-bots
cd ~/Projekte/open-code-bots
npm ci
npm run check
mkdir -p ~/.config/opencode/plugins
ln -s ~/Projekte/open-code-bots ~/.config/opencode/plugins/agent-sidebar
# Ohne Eintrag in opencode.jsonc geprüft mit Server und Weboberfläche, nicht in der Desktop-App (siehe TROUBLESHOOTING.de.md).
```

Plugin neu laden; der Tab **Agents** erscheint in der Seitenleiste.

### Rollback

```bash
cd ~/Projekte/open-code-bots
git checkout <letzter-guter-commit-oder-tag>
npm ci
npm run check
```

Plugin in OpenCode Desktop unter **Einstellungen → Extensions → Plugins → Reload** neu laden. Daten bleiben unberührt; bei Schema-Änderungen später (Phase 0) vorher Backup von `~/.config/opencode/agent-sidebar/` machen.

## Dauerbetrieb und Handy

Eine eigene mobile Oberfläche oder ein eigener Server sind nicht nötig, siehe „Dauerbetrieb und Handy“ in der README. `scripts/always-on.mjs install` richtet auf macOS einen LaunchAgent und auf Linux einen systemd-Timer für den angemeldeten Nutzer ein, `remove` entfernt ihn wieder.
