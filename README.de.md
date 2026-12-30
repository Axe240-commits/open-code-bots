# OpenCode Bots

[English](README.md) · **Deutsch**

Mit der **Agents**-Seitenleiste für OpenCode Desktop arbeitest du mit einem eigenen Team von Agenten. Jeder Bot hat sein Modell, seinen Arbeitsordner, eigene Skills, Memory und Rechte. Stelle dem Team eine Frage, lies die einzelnen Antworten und öffne den Arbeitschat eines Mitglieds, um seine Werkzeugaufrufe zu prüfen.

```bash
opencode plugin add github:Axe240-commits/open-code-bots
```

Installiert den aktuellen Stand von `main`. [Einrichtung abschließen](#installation--entwicklung) · [Ersten Bot anlegen](docs/GUIDE.de.md) · [Aktualisieren oder zurückgehen](#aktualisieren-und-zurückgehen) · [Änderungen](CHANGELOG.md)

**macOS** · Linux in der Beta · Windows nicht unterstützt · **Automatisch Deutsch oder Englisch** je nach Sprache von OpenCode.

- **Zusammenarbeiten:** Mitglieder im [Team-Chat](#teams-gruppen) mit `@Name` ansprechen, ein Board teilen und mit oder ohne Leitung arbeiten.
- **Aufgaben automatisieren:** [Routinen](#routinen) nach Zeitplan oder bei Dateiänderungen starten und [MCP-Server](#integrationen) pro Agent auswählen.
- **Kontrolle behalten:** [Freigaben](#zentrale) aus mehreren Ordnern beantworten, Fehler und Kosten prüfen und [Limits](#limits) für Tokens, Ausgaben und Läufe setzen.
- **Einrichtung sichern:** frühere Chats öffnen und [Agenten und Teams exportieren](#daten--datenschutz), einschließlich Skills, Memory und Routinen.

Dieses Repository enthält das Plugin (`agent-sidebar`) sowie Projektplan, Status, Tests und CI.

- **Plan & Roadmap:** [PLAN.md](PLAN.md)
- **Aktueller Stand:** [STATUS.md](STATUS.md)
- **Regeln für Mitwirkende/Agenten:** [AGENTS.md](AGENTS.md)
- **Deployment & Merge-Weg:** [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- **OpenCode-APIs für die nächsten Ausbaustufen:** [docs/OPENCODE-API.md](docs/OPENCODE-API.md)
- **Review-Berichte:** [docs/reviews/](docs/reviews/)
- **GitHub:** <https://github.com/Axe240-commits/open-code-bots>

## Was fertig ist und was Beta

Eine nummerierte Version gibt es noch nicht. **Beta** heißt: gebaut und automatisch oder im Browser getestet, aber noch nicht im echten Einsatz bewährt.

| Bereich | Stand |
| --- | --- |
| Agenten mit Chat, Memory und Skills auf macOS | in Benutzung |
| Teams, Zentrale, Limits, mehrere Routinen, Dateiauslöser, Integrationen, Gesamtsicherung | **Beta:** noch kein vollständiger Durchgang in der Desktop-App |
| Bedienung vom Handy und Fernzugriff | **Beta:** nur in einem Browser dieser Größe auf demselben Rechner |
| Dauerbetrieb | **Beta:** macOS ohne echten Neustart des Rechners, unter Linux nur die Konfiguration geprüft |
| Linux | **Beta:** Die automatischen Tests bestehen, von Hand wurde nichts ausprobiert |
| Tastatur und Screenreader | **Beta:** kein Test mit einem echten Screenreader |
| Windows | **Nicht unterstützt:** Viele Tests scheitern dort, und die Regeln für Rechte sind für macOS und Linux geschrieben |

Einzelheiten stehen im [Testplan](docs/TESTPLAN.md).

## Installation & Entwicklung

**Voraussetzungen:** macOS oder Linux, OpenCode Desktop mit Psychoscript-Unterstützung (Server und Weboberfläche mit **OpenCode 2.7.0** geprüft, GUI-Vertrag `1.23`), [Git](https://git-scm.com) und der Befehl `opencode` im Terminal.

```bash
opencode plugin add github:Axe240-commits/open-code-bots
```

Danach OpenCode vollständig neu starten: App beenden, `opencode service stop`, App wieder öffnen. OpenCode fragt um Erlaubnis und listet, welche Fähigkeiten das Plugin anfordert. Fehlt das Plugin, hilft die [Fehlerhilfe](docs/TROUBLESHOOTING.de.md#das-plugin-erscheint-nicht). Dieser Weg ist mit Server und Weboberfläche geprüft, noch nicht in der Desktop-App.

### Aktualisieren und zurückgehen

```bash
opencode plugin check      # gibt es etwas Neueres?
opencode plugin update     # einspielen
```

Kurz nach dem Start von OpenCode melden beide eventuell einige Sekunden lang, es gebe kein Plugin oder kein Update. Wiederhole `check`, bis `agent-sidebar` dort steht.

Automatische Updates gibt es nicht: Eine neue Version bekommt dieselben Rechte auf deinem Rechner, deshalb entscheidest du über den Zeitpunkt. OpenCode fragt eventuell erneut um Erlaubnis. Danach vollständig neu starten.

Zum Zurückgehen nennst du den gewünschten Stand und startest vollständig neu:

```bash
opencode plugin remove github:Axe240-commits/open-code-bots
opencode plugin add "github:Axe240-commits/open-code-bots#<commit>"
```

Den jetzigen Commit zeigt `opencode plugin check`; notiere ihn vor einem Update. Ein genannter Stand bleibt, auch `update` ändert ihn nicht. So folgst du wieder dem neuesten:

```bash
opencode plugin remove "github:Axe240-commits/open-code-bots#<commit>"
opencode plugin add github:Axe240-commits/open-code-bots
```

Deine Agenten liegen in `~/.config/opencode/agent-sidebar` und bleiben bei alldem erhalten. Hat eine neuere Version die Daten umgestellt, versteht eine ältere sie eventuell nicht; sie ändert dann nichts und meldet das. Wer auch dann zurück will, kopiert diesen Ordner vor dem Update, während OpenCode beendet ist. Beim Zurückgehen dann OpenCode beenden, den jetzigen Ordner beiseitelegen und die Kopie an seine Stelle setzen, bevor die ältere Version startet. Was seit der Kopie dazukam, fehlt dann.

### Aus einem Klon (Entwicklung)

Zusätzlich nötig: Node.js 22 LTS **ab 22.19.0** (empfohlen; getestet mit 22.23.5) oder eine von Vitest ausdrücklich unterstützte aktuelle LTS-Version (lokal getestet mit 26.13.1), npm und für den lokalen Secret-Scan [gitleaks](https://github.com/gitleaks/gitleaks) (getestet mit 8.30.1). Ohne gitleaks blockiert der pre-commit-Hook bewusst jeden Commit.

```bash
git clone https://github.com/Axe240-commits/open-code-bots.git ~/Projekte/open-code-bots
cd ~/Projekte/open-code-bots
npm ci
npm run check
mkdir -p ~/.config/opencode/plugins
ln -s ~/Projekte/open-code-bots ~/.config/opencode/plugins/agent-sidebar
```

OpenCode findet die Verknüpfung von selbst; ein Eintrag unter `plugins` in `opencode.jsonc` war im Test mit Server und Weboberfläche nicht nötig. Nutze entweder den Klon oder das Paket, nicht beides. Zum Wechseln auf das Paket die Verknüpfung löschen (`rm ~/.config/opencode/plugins/agent-sidebar`), ebenso einen Eintrag dafür unter `plugins` in `opencode.jsonc`, dann `opencode plugin add`; die Agenten bleiben.

**Erste Schritte:** Die [Anleitung](docs/GUIDE.de.md) führt zum ersten Agenten und zeigt vier weitere Beispiele.

Nützliche Befehle:

```bash
npm run check      # lint + typecheck (Server + GUI) + test (Pflicht vor jedem Commit/Push)
npm run lint       # oxlint (src, tests, gui)
npm run typecheck  # tsc --noEmit + tsc -p gui/tsconfig.json --noEmit
npm test           # vitest run
```

Nach Änderungen an der GUI (Zero-Build unter `gui/`, Manifest `plugin.toml`): in OpenCode **Einstellungen → Extensions → Plugins → Reload**; bei geändertem Datei-Hash fragt OpenCode erneut um Erlaubnis und listet die angeforderten Capabilities. Die GUI-Quellen werden von OpenCode Desktop direkt geladen, ein separates Bundle gibt es nicht mehr.

Host-Test gegen einen isolierten echten OpenCode-Server (keine Modellaufrufe, keine eigenen Daten): `npm run test:host`

Installieren, Aktualisieren und Zurückgehen als Paket, ebenso isoliert: `npm run test:package`

Secret-Scan lokal aktivieren (einmalig pro Clone):

```bash
git config core.hooksPath scripts/githooks
```

## Sprache

Die Oberfläche und die Vorlagen folgen automatisch der Sprache von OpenCode: Deutsch bei deutscher Oberfläche, sonst Englisch. Die Seitenleiste sendet die Sprache bei jedem Aufruf mit. Der Server verwendet sie für Meldungen, erzeugte Agenten- und Teamanweisungen, Werkzeugbeschreibungen und neue Standardaufträge. Die Agenten werden gebeten, in deiner Sprache zu antworten.

Ein gestarteter Auftrag behält die Sprache seines Aufrufs. Andere Hintergrundaufgaben verwenden die zuletzt empfangene Sprache, vor dem ersten Aufruf die Systemsprache. Gespeicherte Aufgaben, Skills, Memory, Nachrichten und Automationsnamen bleiben beim Sprachwechsel erhalten. Die Namen dienen der Zuordnung bestehender Automationen.

## Öffnen

- **Titlebar / Sidebar-Fußzeile:** Button **Agents** (Gehirn-Icon)
- **Befehlspalette:** „Agents-Panel öffnen“ (Standard-Shortcut: `Cmd/Ctrl+Alt+A`)
- **Side-Panel `+`-Menü:** Eintrag **Agents** (als primäre Aktion)
- Der Shortcut lässt sich in OpenCode unter Einstellungen → Tastenkürzel ändern.

Bei geöffnetem Chat blendet das Gehirn-Symbol das Seitenpanel ein oder aus. Auf der Startseite findest du unter **Neu erstellen** die Aktionen **Neuen Bot erstellen** und **Neues Team erstellen**. Darunter wählst du unter **Agenten** oder **Teams** einen vorhandenen Chat aus. Für einen neuen Bot wählst du eine Vorlage, für ein neues Team die Mitglieder. Brichst du vor dem Speichern ab, entsteht kein Chat.

Nach dem Speichern öffnet sich der neue Chat mit dem Seitenpanel. Schließt du den Editor über das Fenstersymbol, kannst du den Entwurf in derselben Sitzung über das Gehirn-Symbol oder **Erstellung fortsetzen** im Panel wieder öffnen. **Abbrechen** verwirft den Entwurf.

Hast du noch keine Agenten, bietet OpenCode Bots dir an, den ersten anzulegen. Ein Team braucht mindestens einen Agenten.

## Funktionen

### Agenten

- Agenten anlegen, bearbeiten, duplizieren, löschen, exportieren und importieren (JSON)
- Eine Sicherung für alles: siehe [Daten & Datenschutz](#daten--datenschutz)
- **Vorlagen** beim Erstellen, nach Gruppen sortiert (14 Stück):
  - **Allgemein:** Leerer Agent
  - **Entwicklung:** Repo-Reviewer (prüft Code/Änderungen, ändert nichts), Test-Schreiber (ergänzt fehlende Tests und führt sie aus), Bug-Jäger (reproduziert Fehler, findet Ursache und behebt sie), Code-Aufräumer (refaktoriert in kleinen, sicheren Schritten), Sicherheitsprüfer (prüft auf Secrets/Injection/unsichere Konfiguration)
  - **Recherche & Analyse:** Recherche-Bote (Web-Recherche mit Quellen, Nur-Lesen), Beobachter (überwacht Webseite/Preis/Thema über Memory, Routine vorbereitet), Daten-Analyst (analysiert CSV/JSON/Tabellen im Arbeitsordner)
  - **Projekt & Planung:** Projekt-Bericht (Statusbericht, Routine für Montag vorbereitet), Release-Planer (Versionsvorschlag, Release Notes, Veröffentlichungs-Checkliste), Team-Lead (koordiniert Teams, delegiert Teilaufgaben und führt Ergebnisse zusammen)
  - **Doku & Kommunikation:** Doku-Pfleger (hält README & Doku aktuell), Code-Erklärer (erklärt Aufbau, Dateien und Abläufe verständlich)
- **Emojis für Bots und Teams:** Klicke auf das große Vorschaubild oder **Emoji auswählen**. Stöbere in acht Kategorien mit 160 Emojis, suche auf Deutsch oder Englisch oder füge ein eigenes Emoji ins Feld ein. Die Auswahl ersetzt beim Bot den animierten Avatar im Entwurf. Mit **Speichern** übernimmst du die Änderung.
- **Animierte SVG-Avatare:** 18 eigene Motive unter `icons/avatar-*.svg` mit verschiedenen Bewegungen. Bei `prefers-reduced-motion` zeigt der Host das erste Bild. Du kannst im Bot-Editor jederzeit wieder einen Avatar auswählen.
- **Agenten-Ansicht:** Karten mit Avatar, Name, Status-Badge, Kurzbeschreibung sowie Status/Routine/Skill-Anzahl. **Details** öffnet den vollständigen Editor, **Neuer Chat** startet eine frische Session, der Blitz startet „Jetzt ausführen“, **Mehr** öffnet das Aktionsmenü; Klick auf Avatar/Name öffnet den Chat.
- **Modell pro Agent:** erben oder fest wählen (inkl. Denk-Variante)
- **Arbeitsordner** pro Agent (mit Ordner-Auswahl auf dem Desktop)
- **Skillset:** vorhandene OpenCode-Skills auswählen und eigene Skills direkt im Editor anlegen (Name, ID, Beschreibung, Inhalt). Pro Agent sind ausschließlich die zugewiesenen Skill-IDs nutzbar; nicht zugewiesene Skills werden auch bei benutzerdefinierten Rechten nicht freigeschaltet.
- **Memory:** eigene Memory-Datei pro Agent unter `memory/<agent-id>.md`, wird automatisch in seine Anweisungen geladen. Der Agent kann sie über das Tool `agent_sidebar_memory` lesen und ergänzen (`read`, `append`, `replace`). Strukturierte Einträge, Browser und Hindsight-Schalter sind für Phase 3 geplant.
- **Chat:** Klick auf einen Agenten öffnet den bestehenden dauerhaften Chat-Tab. **Neuer Chat** legt eine frische Session an und bewahrt den alten Verlauf; über **Frühere Chats** im `⋯`-Menü lassen sich alte Sessions wieder öffnen.
- **Jetzt ausführen:** Blitz-Button sendet den hinterlegten Auftrag („Auftrag für Jetzt ausführen“) an den Agenten und öffnet den Chat.
- **Status:** Bereit / Arbeitet … / Braucht dich (offene Freigabe oder Formular) / Fertig / Fehler; Benachrichtigungen über OpenCodes Notification-System, wenn ein Lauf fertig ist, scheitert oder eine Freigabe wartet. Bewusst sparsam: ein Hinweis je Agent oder Team statt je Freigabe, weitere frühestens nach zwei Minuten; derselbe Fehler meldet sich erst nach einem erfolgreichen Lauf wieder; gescheiterte Teilaufgaben stehen nur in der Zentrale. OpenCode zeigt Hinweise nur, wenn sein Fenster nicht im Vordergrund ist; was beim Start schon wartete, löst keinen Hinweis aus. Titelleiste und Tab zeigen die Zahl offener Freigaben oder neuer Fehler.

### Rechte

Presets:

| Preset | Verhalten |
| --- | --- |
| 📖 Nur Lesen | Lesen/Suchen/Web erlaubt. Shell hat die Grundregel `ask` (fail-closed ohne Hook); der Permission-Hook erlaubt nur geprüfte Lese-Befehle (`git status`, metadata-only `git log/diff` ohne Pfadauswahl sowie `git show` ausschließlich ohne Objektargumente und ohne inhaltsliefernde Flags, `ls`, `pwd`, `wc`, `date`) und verbietet alles andere. Schreiben ist gesperrt. **Secret-Schutz:** Lesen von `.env`, Schlüsseldateien, Credentials und geschützten Ordnern fragt nach (Groß-/Kleinschreibung egal, `.env.example` bleibt lesbar), ebenso eine gezielte Suche darin; bei Suchen über ganze Ordner werden Treffer aus geschützten Dateien ausgeblendet. Am echten Host geprüft (OpenCode 2.6.7). Gilt für alle Voreinstellungen außer „Benutzerdefiniert“; Shell-Befehle in „Vorsichtig“, „Ausgewogen“ und „Autonom“ sowie Dateinamen in Glob-Ergebnissen sind davon nicht erfasst. Git-Auswahlen mit explizitem Objekt-/Pfadargument und inhaltsliefernde Diff-/Patch-/`--check`-Optionen sind nie automatisch erlaubt, weil sich aus dem Text allein nicht sicher ableiten lässt, ob eine Datei oder ein Verzeichnis gemeint ist. |
| 🔎 Review (Git & GitHub) | Wie „Nur Lesen“, zusätzlich ohne Nachfrage: geprüfte lesende `gh`-Befehle (`pr view`, `issue list`, `run view`, … – ohne `auth`, ohne Token-Optionen; `gh api` nur GET mit vollständiger Options-Allowlist) und Projekt-Tests/-Prüfungen (exakt `npm test`, `npm run test/check/lint/typecheck/check:whitespace`, `npx tsc --noEmit`, `npx vitest run` mit erlaubten Reportern, `npx oxlint` mit erlaubten Formaten; ohne `--fix` oder Snapshot-Updates). Git-Argumente werden pro Unterbefehl positiv geprüft (keine externen Dateivergleiche, keine Secret-Pfade, keine Glob-/Verzeichnisauswahlen, keine expliziten Pfad-/Objektauswahlen und keine inhaltsliefernden Diff-/Patch-/`--check`-Optionen; automatisch erlaubt sind nur reine Metadaten-Diffs ohne Pfadauswahl, `git show` ohne Objektargumente und ohne Referenzgruppen-Optionen (`--all`, `--branches`, `--tags`, `--remotes`; implizites HEAD) sowie Metadaten-Logs). Alle anderen Shell-Befehle – auch harmlos wirkende Schreiboperationen wie `mv`, `cp`, `touch`, `git restore` – fragen nach. Standard für Repo-Reviewer und den Projekt-Reviewer-Bot. |
| 🛡️ Vorsichtig | Lesen erlaubt, Schreiben/Shell/Web fragen nach |
| ⚖️ Ausgewogen (Standard) | Lesen + Web frei, Schreiben/Shell/Subagents fragen nach |
| 🚀 Autonom | Arbeitet im Arbeitsordner ohne Rückfragen. Weiterhin nachgefragt wird bei bekannten riskanten Befehlen (z. B. `rm`, `sudo`, `dd`, `git push`, `git reset --hard`, `npm publish`, Pipe zu Shell), Dateizugriff außerhalb des Ordners und dem Lesen/Durchsuchen geschützter Dateien. Kein vollständiger Schutz: Andere Shell-Befehle (z. B. `cat .env`) laufen ohne Nachfrage. |
| 🧰 Benutzerdefiniert | Rechte pro Bereich (Lesen, Bearbeiten, Shell, Web, Subagents, Skills) selbst setzen |

**Subagenten** dürfen nie mehr als der Agent, der sie gestartet hat: Wo er nachfragen muss, fragt auch der Subagent nach, und was ihm verboten ist, bleibt verboten. Eine mit „Immer“ erteilte Freigabe gilt für beide; nur bei geschützten Dateien wie `.env` wird jedes Mal gefragt. Strengere eigene Regeln des Subagenten gelten weiterhin.

### Routinen

- Bis zu 20 Routinen pro Agent, jede mit eigenem Zeitplan (Cron-Ausdruck oder Intervall) und Auftrag
- **Routinen** im `⋯`-Menü zeigt für jede Routine Status, letzten Lauf, nächsten Lauf und Fehler; dort lässt sie sich sofort starten, pausieren, ändern oder entfernen. Änderungen werden sofort gespeichert
- Nutzt OpenCodes eingebaute Automations; läuft, solange OpenCode läuft
- Ein fehlerhafter Zeitplan wird abgelehnt, die Routine läuft dann unverändert weiter. Ist der letzte Lauf gescheitert oder abgebrochen worden, steht das an der Routine
- Statt nach Zeitplan kann eine Routine auch starten, wenn sich Dateien im Arbeitsordner ändern, etwa in `docs` oder nach dem Muster `**/*.md`; `.git` und `node_modules` zählen nie. Sie startet nach etwa 5 Sekunden Ruhe, spätestens nach einer Minute, dann höchstens einmal pro Minute und 12-mal pro Stunde. Der Auftrag nennt die geänderten Dateien. Änderungen während eines eigenen Laufs zählen nicht, ebenso wenig Änderungen, solange OpenCode geschlossen ist. Der ganze Benutzerordner lässt sich nicht beobachten
- Auslöser für MCP-Ereignisse lässt OpenCode für Plugins nicht zu
- Vorbereitete Routinen aus Vorlagen, Kopien und Importen sind zunächst ausgeschaltet
- Änderst du eine pausierte Routine oder startest du für ihren Agenten einen neuen Chat, wird sie ausgeschaltet, damit sie nicht unbemerkt wieder anläuft
- Auch Teams können Routinen haben: Der Lead bekommt den Auftrag nach Zeitplan, verteilt Teilaufgaben und berichtet im Team-Chat; jeder solche Lauf darf bis zu 8 Teilaufgaben vergeben
- Wurde die Automation einer Routine in OpenCode gelöscht, zeigt die Routine das an und wird erst auf Wunsch neu eingerichtet
- **Grenze der Server-SDK (`@opencode/plugin@2.6.7`):** Der Server-Teil kann Automationen nur anlegen, auflisten und löschen. Pausieren, Fortsetzen und Sofortstart laufen deshalb über die Oberfläche

### Teams (Gruppen)

- Tab **Teams** im Panel: Teams anlegen/bearbeiten/löschen, Mitglieder auswählen, Modus (**Alle Nachrichten** oder **Nur bei @Erwähnung**), optionalen Lead (oder alle gleichberechtigt), Teamziel und Arbeitsordner festlegen
- **Gemeinsamer Team-Chat:** Alle Mitglieder laufen jeweils in ihrem eigenen dauerhaften Arbeits-Chat (mit eigenem Modell, eigenen Skills und eigenen Rechten) und posten sichtbar unter ihrem eigenen Namen in den gemeinsamen Team-Chat (`teams/<team-id>/CHAT.json`):
  - `agent_sidebar_team_chat_read` – ungelesene Nachrichten (Posteingang je Mitglied) oder Verlauf lesen
  - `agent_sidebar_team_chat_post` – sichtbar im Team-Chat posten; `@Name` weckt gezielt angesprochene Mitglieder
  - `agent_sidebar_team_members` – Teilnehmerliste mit Rollen
  - `agent_sidebar_team_board` – gemeinsames Team-Board lesen/ergänzen/ersetzen
- **Modi & Lead:** `@Name` weckt gezielt die genannten Mitglieder. Ohne Erwähnung hören bei **Alle Nachrichten** alle zu. Ein Lead hat sechs Sekunden Vorsprung, um Aufgaben zu verteilen. Bei **Nur bei @Erwähnung** geht eine Nachricht ohne Adressaten an den Lead. Ohne Lead musst du in diesem Modus jemanden erwähnen. Nach 12 automatischen Beiträgen je Nutzernachricht pausiert die automatische Weitergabe.
- **Aufräumen:** Beim Entfernen eines Mitglieds oder Teams werden die zugehörigen Arbeitschats aufgeräumt. Bei unklarer Zuordnung oder Löschung erscheint die Session-ID als offener Reparaturfall. Prüfe den Chat in OpenCode, bevor du einen verwaisten Chat von Hand löschst. Beim nächsten Start verschwindet der Hinweis, sobald der Chat nachweislich fehlt.
- Klick auf ein Team (oder **Team-Chat**) öffnet den gemeinsamen Gruppenchat im Panel – oder auf Wunsch im **eigenen Fenster** (`windows`-Capability). Ein Klick auf ein Mitglied im Team-Chat öffnet seinen eigenen Arbeits-Chat für Details und Tool-Aufrufe.
- Das Team-Board bleibt im Team-Editor einsehbar und bearbeitbar.

### Integrationen

Das MCP-Symbol über der Liste öffnet **Integrationen**. Dort stehen die MCP-Server des aktuellen Ordners und die verbundenen Dienste, jeweils mit Status und bei Problemen mit der Fehlermeldung. Das Plugin liest nur Namen und Zustände, Zugangsdaten bleiben in OpenCode. Von nicht verbundenen Diensten steht dort nur die Anzahl, weil OpenCode auch alle Modellanbieter dazu zählt. **Dienst verbinden** nutzt die Wege, die OpenCode dafür anbietet: Anmeldung im Browser, API-Schlüssel, vorhandene Zugangsdaten oder einen Befehl, der vor dem Ausführen angezeigt wird. MCP-Server, die es brauchen, haben **Anmelden**. **Trennen** löscht die gespeicherten Zugangsdaten in OpenCode, und zwar für alle Agenten und Chats. MCP-Server lassen sich bis zum nächsten Start von OpenCode an- und ausschalten und nach einem Fehler erneut versuchen. Die Zentrale zeigt MCP-Server und Dienste des aktuellen Ordners, die nicht funktionieren, eine Anmeldung brauchen oder sich nicht prüfen ließen, ohne Benachrichtigung. Freigaben für ihre Werkzeuge stehen dort wie alle anderen unter „Braucht dich“. Ein API-Schlüssel wird verdeckt eingegeben und geht von der Oberfläche direkt an OpenCode. Dienste, die weitere Angaben verlangen, etwa manche Cloud-Anbieter, musst du in OpenCode selbst verbinden. Umgebungsvariablen lassen sich hier nicht ändern.

Im Editor eines Agenten legst du unter **MCP-Server** fest, welche Server er nutzen darf. Ohne Auswahl entscheiden seine Rechte: „Autonom“ und „Benutzerdefiniert“ dürfen jeden Server nutzen, alle anderen keinen. Mit Auswahl sind nur die angekreuzten Server erlaubt, und zwar ohne Nachfrage. Die übrigen sieht der Agent nicht, sobald das Plugin sie einmal bemerkt hat, und später hinzugefügte bleiben gesperrt. Das gilt auch für Subagenten, die er startet. Lassen sich zwei Server am Namen ihrer Werkzeuge nicht unterscheiden, etwa `a b` und `a_b`, braucht der Agent beide.

### Zentrale

OpenCode 2.7.0 kann dieselbe Freigabe in mehreren offenen Ordnern anzeigen. Die Zentrale beantwortet sie einmal im Ordner der Sitzung, wenn die Kopien identisch sind und der Ordner eindeutig ist. Bei Widersprüchen entscheidest du im Chat.

**Braucht dich** listet offene Freigaben und Fragen von Agenten, Teams, Teammitgliedern und deren Subagenten. Du siehst den Ordner und alles, was zur Anfrage gehört (was der Agent dem Werkzeug übergeben hat, wofür OpenCode anfragt, jede Dateiänderung), und kannst einmal erlauben, immer erlauben oder ablehnen, ohne den Chat zu öffnen. Lässt sich etwas nicht vollständig anzeigen, kannst du dort nur ablehnen und erlaubst es im Chat. Fragen beantwortest du im Chat. „Immer“ speichert OpenCode für das ganze Projekt. Es gilt dort also auch für andere Agenten, und die Regel ist oft breiter als der einzelne Befehl (z. B. `touch *`). Ablehnen beendet meist den Lauf.

Der Tab **Zentrale** zeigt außerdem, was gerade läuft, und die letzten Läufe von Agenten, Teams und Teilaufgaben: Auslöser, Beginn, Dauer, Ergebnis und Verbrauch. Ein Klick auf einen Lauf klappt die Details auf, dort öffnet ein Knopf den Chat; die temporären Chats beendeter Teilaufgaben sind gelöscht. Aufgehoben werden die neuesten 100 Läufe je Agent, 100 je Team und 500 insgesamt, dazu alle noch laufenden. Läufe aus der Zeit vor der Laufhistorie werden nicht nachgetragen. Viele Modelle melden keinen Preis. Dann steht dort „Kein Preis gemeldet“, was nicht „kostenlos“ heißt. War die Verbindung zum Event-Strom unterbrochen, können Läufe fehlen. Ist die Verbindung zu den Ereignissen länger als zehn Sekunden unterbrochen, sagt die Zentrale das und kennzeichnet laufende Läufe als „Nicht aktuell“. Gibt OpenCode zum Chat eines laufenden Laufs keine Auskunft, steht dort „Chat nicht erreichbar“.

### Limits

Im Editor eines Agenten oder Teams kannst du unter **Limits** festlegen, wie viele Tokens und wie viel Geld ein Lauf und ein Tag höchstens verbrauchen dürfen und wie viele Läufe es am Tag gibt. Ohne Eingabe gilt kein Limit.

- Ist ein Limit erreicht, wird der Lauf gestoppt, samt Teilaufgaben und Subagenten. Du bekommst einen Hinweis, und in der Zentrale steht der Grund.
- OpenCode meldet den Verbrauch nach jedem Schritt des Modells samt seinen Werkzeugen, und vor dem Stoppen prüft das Plugin, ob es den richtigen Lauf trifft. Ein Lauf kann deshalb etwas über dem Limit liegen, meist um einen Schritt; antwortet OpenCode langsam, auch um mehr.
- Arbeitet nur noch ein Subagent im Hintergrund weiter, wird er ebenfalls gestoppt. Die Zentrale zeigt das bisher nicht an.
- Ist das Tageslimit erreicht, startet „Jetzt ausführen“ keinen Lauf mehr. Routinen und Nachrichten im Chat startet OpenCode selbst; solche Läufe werden gleich nach dem Beginn gestoppt.
- Beim Team zählen Lead und Mitglieder zusammen. Das Limit eines Agenten gilt nur für seine eigenen Chats und Routinen, nicht für seine Arbeit im Team.
- Erneut aus dem Cache gelesene Tokens zählen nicht. Viele Modelle melden keinen Preis; dort wirken nur die Limits für Tokens und Läufe.
- Gezählt wird ab dem ersten Limit; der Tag beginnt um Mitternacht. Solange OpenCode oder das Plugin nicht läuft, wird nichts überwacht. Reißt die Verbindung zu den Ereignissen von OpenCode kurz ab, fehlen Läufe, die ganz in dieser Lücke liegen.

## Dauerbetrieb und Handy

**Dauerbetrieb.** Routinen laufen, solange der Hintergrunddienst von OpenCode läuft, auch ohne offene App. Nach einem Neustart des Rechners oder einem Absturz muss er wieder gestartet werden, und Routinen, die auf geänderte Dateien reagieren, warten, bis etwas das Plugin weckt. Beides erledigt dieses Skript, bei jeder Anmeldung und dann alle fünf Minuten. Es liegt im Repo; [klone es](#aus-einem-klon-entwicklung) also und behalte den Ordner. Ist das Paket installiert, braucht es weder `npm ci` noch die Verknüpfung:

```bash
node scripts/always-on.mjs install   # macOS (launchd) und Linux (systemd); "remove" macht es rückgängig
```

Es startet OpenCode auch dann wieder, wenn du es von Hand beendet hast. Ein schlafender Rechner führt nichts aus. Auf einem Linux-Server sorgt `loginctl enable-linger` dafür, dass es ohne Anmeldung läuft.

**Handy.** Die Weboberfläche von OpenCode zeigt auch dieses Plugin, eine eigene App braucht es nicht. Mit [Tailscale](https://tailscale.com) auf Rechner und Handy erreichen sie nur deine eigenen Geräte:

```bash
tailscale serve --bg 49374                                      # Port aus "opencode service status"
opencode pair --url https://<rechner>.<dein-tailnet>.ts.net     # Link und QR-Code, einmal und 5 Minuten gültig
```

Öffne den Link auf dem Handy, schalte das Plugin ein, wenn OpenCode danach fragt, öffne einen Chat und wähle **More... → Agents**. Nachrichten schickst du mit dem Knopf **Send** ab. Zeigt `opencode service status` einen anderen Port, nimm oben diesen. Freigaben findest du in der Zentrale.

- Ein gekoppeltes Handy darf alles, was OpenCode auf deinem Rechner darf. Geht es verloren, ändere das Passwort mit `opencode service set password` und starte den Dienst wieder; das meldet alle Geräte ab.
- Wiederholte falsche Passwörter hat OpenCode in unserem Test weder gebremst noch gesperrt. Behalte das lange erzeugte Passwort und stelle den Port nicht offen ins Internet.
- Bisher getestet: Nachricht senden, Befehl freigeben, den Lauf sehen und eine Routine pausieren und fortsetzen, in einem Browser in Handygröße auf demselben Rechner. Der Weg über Tailscale, ein echtes Handy, systemd und ein echter Neustart des Rechners sind noch nicht getestet.

## Daten & Datenschutz

**Sicherung oder Umzug auf einen anderen Rechner.** Der Knopf zum Importieren und Exportieren über der Liste speichert alle Agenten und Teams in einer Datei, mit Aufgaben, Memory, eigenen Skills, Routinen, Team-Boards und Limits. Nicht enthalten sind Chats, Laufhistorie, der heutige Verbrauch, Nachrichten zwischen Teammitgliedern und Zugangsdaten von Diensten. Die Datei ist nicht verschlüsselt, und Memory und Aufgaben können Privates enthalten.

Der Import fügt nur hinzu: Was schon da ist, bleibt, wie es ist, und du siehst vorher, was dazukommt. Auf einem anderen Rechner legt ein zweiter Import derselben Datei alles doppelt an. Routinen starten ausgeschaltet. Fehlt ein Arbeitsordner, nennt der Import den Ordner, der stattdessen gilt; im Editor kannst du ihn ändern. Unvollständige Agentendaten oder ungeklärte Änderungen an Routinen, Teamleitungen oder Löschungen können den Export blockieren. Eine offene Arbeitschat-Bereinigung allein blockiert ihn nicht.

Plugin-Datenhaltung bleibt lokal im Plugin-Datenordner:

```text
~/.config/opencode/agent-sidebar/
├── agents.json          Agent-Definitionen inkl. Session-Referenzen (sessionID, previousSessions)
├── teams.json           Team-Definitionen inkl. Team-Chat-Referenz (sessionID)
├── runs.json            Laufhistorie der Bots und Teams (Zeiten, Ergebnis, Verbrauch; keine Inhalte)
├── limits.json          Limits und heutiger Verbrauch (nur, wenn du Limits setzt)
├── memory/<agent-id>.md Memory-Dateien
├── skills/<agent-id>/   Eigene Skills (SKILL.md)
├── teams/<team-id>/     BOARD.md, MESSAGES.md und CHAT.json (gemeinsamer Team-Chat)
├── routine-journals/<txId>.json  transaktionale Routine-Journale (werden nach erfolgreichem Abschluss bzw. Wiederherstellung entfernt)
├── deletion-intents/<txId>.json  Löschjournale (Dateischritte, Session-/Übergabe-/Automationsschritte, Snapshots, Reparaturfälle)
├── deletion-trash/<txId>/        gesicherte Dateien bis zur bestätigten Löschung
├── skill-repairs.json            offene Skill-Sicherungen bei fehlgeschlagener Rücknahme
├── delegation-cleanups.json      vorgemerkte temporäre Delegationssessions zur späteren Bereinigung
├── restored-host-titles.json     Markierungen für aus Löschjournalen wiederhergestellte Individualtitel
├── team-lead-journals.json       dauerhafte Vormerkungen unklarer Team-Lead-Wechsel
├── backups/                      Sicherungen vor einer Umstellung des Datenformats (siehe docs/DATA-FORMAT.md)
├── session-owners.json           dauerhafte Eigentumsnachweise für vom Plugin erzeugte Agenten-Sessions
├── session-creations.json        dauerhafte Erstellungsmarker vor der Host-Session-Anlage
└── session-repairs.json          offene Zuordnungsprobleme und fehlgeschlagene Arbeitschat-Löschungen
```

**Wiederherstellung nach einem Abbruch.** Bei einem offenen Reparaturfall zuerst den Datenordner sichern. Prüfe dann, welche Sitzung oder Automation betroffen ist. Hinweise dazu findest du in der [Fehlerhilfe](docs/TROUBLESHOOTING.de.md) und im [Datenformat](docs/DATA-FORMAT.md).

<details>
<summary>Technische Einzelheiten zu Journalen, Löschungen und Wiederherstellung</summary>

Die Routine-Journale (`routine-journals/<txId>.json`) halten pro Vorgang die Agenten-ID, den alten und neuen Agenten-Record inklusive Session-Snapshot (`sessionID`, `sessionDirectory`, `previousSessions`), Name und Routine (inklusive bestätigtem `automationName`), die alte/neue Automation-ID, den neu erzeugten Record, bei der Wiederherstellung eine neu erzeugte Alt-Automations-ID sowie optional `completed` und einen verifizierbaren Endzustand (`finalState` mit Record-Snapshot und Memory-Hash) fest. Sie dienen der Wiederherstellung nach einem Absturz oder Persistenzfehler zwischen Automation- und Dateiänderungen; mehrdeutige Automationszuordnungen oder unbestätigte Anlageausgänge werden nicht übernommen oder in einen deaktivierten Zustand überführt, sondern bleiben mit Zielsession/Signatur als offener Reparaturfall sichtbar. Scheitern Abschlussmarkierung und Entfernung gemeinsam, wird der Fehler sichtbar gemeldet; beim nächsten Laden kann ein abgeschlossener Vorgang anhand von tatsächlichem Record, Memory, Skill-Dateien (vor jeder regulären Skill-Synchronisation geprüft) und Host-Automation verifiziert und bereinigt werden. Skill-Dateien werden beim Start erst nach erfolgreicher Lösch-/Routine-Recovery synchronisiert, damit eine offene Löschung keine Sicherungskonflikte erzeugt. Ein altes Einzeljournal `routine-journal.json` wird beim Start validiert migriert; bei beschädigtem/abweichendem vorhandenem Ziel – einschließlich `completed`, `recoveredOldAutomationId`, `incompleteConfig` oder `finalState` – bleiben beide Dateien erhalten. Offene Routine-Journale blockieren Session- oder Datensatzänderungen des betroffenen Agenten; kombinierte Journal- und Bereinigungsfehler bleiben als offener Routine-Reparaturfall mit tatsächlicher Session-/Automations-ID erhalten und werden im Rahmen der getesteten Pfade ohne Doppelanlage abgeglichen.

Agenten- und Teamlöschungen erfassen ihre Absicht, Datensatz-Snapshots und geplante externe Schritte (Session-Entfernung mit Eigentümerzuordnung, Lead-Übergabe, Automationslöschung/-ersatz) in `deletion-intents/` und verschieben lokale Dateien (Memory, Skills, Team-Board/-Nachrichten) in `deletion-trash/`; erst nach bestätigter Persistierung werden Sicherung und Journal entfernt. Vor jedem externen Schritt wird der geplante Zustand journalisiert und bei fehlgeschlagener Journalaktualisierung auf weitere destruktive Schritte verzichtet. Der Startabgleich prüft den tatsächlichen Host- und Dateizustand anhand einer unveränderten, validierten Dateidarstellung (Team-Bereinigung/Ersatz-Lead erst nach Transaktionsabgleich): fehlende, unlesbare oder teilweise ungültige `agents.json`/`teams.json` sowie nicht bestätigte abhängige Datenbestände in beide Richtungen (Team-Snapshots bei Agentenlöschung, Agentenbasis bei Team-Session-Schritten) gelten als unbestimmt und führen nicht zum Entfernen von Sicherung oder Journal; solange ein Bestand unklar ist, sind Neuanlage, Schreiben, `newChat`, Delegationsbereinigung, Startup-Routine-Recovery und Sicherungsentsorgung gesperrt. Konflikte, fehlgeschlagene Wiederherstellungen oder offene Teiländerungen bleiben mit Sicherung und Journal als Reparaturfall erhalten; die Vorprüfung umfasst Dateipaare, Session-/Handoff-Eigentum, Automationskonflikte und Team-Snapshots vor Dateiwiederherstellung und vor destruktiven Host-Schritten; beschädigte Originaljournale und widersprüchliche Snapshots bleiben bytegenau erhalten. Offene Löschjournale blockieren relevante Mutationen des betroffenen Agenten bzw. Teams; eine direkte Lösch-Wiederholung stellt zuerst offene Dateieinträge wieder her, bricht bei Konflikt ab und bereinigt das Journal erst nach bestätigter Wiederherstellung und Persistierung.

Journal-Schritte einschließlich synthetischer Legacy-Schritte werden an Team-Snapshots, Session-IDs, ursprünglichen Lead/Nachfolger und bekannte Automations-IDs gebunden; Agenten-ID sowie alte/neue Automations-Snapshots werden auf Konsistenz geprüft. Automationslöschungen prüfen vor der Host-Löschung Zielsession, Eigentümer, Prompt, Name, Trigger, Status (`active`) und Snapshot-Konsistenz; fehlende Zielsessions gelten nur mit eindeutigem dauerhaftem Eigentumsnachweis in `session-owners.json` (ohne widersprüchliche Einträge oder konkurrierende Agenten-/Team-Referenzen) als bestätigt; ein explizit bestätigter, nicht-inferierter journalisierter Löschschritt ergänzt nur einen unbekannten Nachweis, überschreibt aber niemals einen Konflikt. Reguläre Löschungen nutzen dieselben Kriterien.

Automationsanlagen erfassen vor dem Create die vorhandenen IDs als Baseline und einen Erstellungsmarker (`state.agentSidebarCreateId`) und speichern beides vor der Host-Mutation durabel im Routine- bzw. Löschjournal; eine fehlgeschlagene Journalaktualisierung verhindert die Anlage. Nur nachweislich neu hinzugekommene, vollständig passende aktive Automationen mit genau diesem Marker werden übernommen; vorhandene oder konkurrierende unmarkierte Automationen bleiben unberührt und werden als offene Mehrdeutigkeit behandelt, ebenso mehrere neue Treffer mit demselben Marker auch bei vorhandener direkter Create-ID. Create-Antworten mit ungültigen, nicht unterstützten oder widersprüchlichen IDs werden weder übernommen noch kompensierend gelöscht; eine leere Post-Liste bestätigt keine Anlage. Routine- und Lösch-Recovery-Signatursuchen verlangen Marker und bestätigte Baseline und schließen Baseline-IDs aus; Legacy-Journale ohne Herkunftsnachweis übernehmen keine fremde Automation. Bei direkt journalisierten neuen IDs wird ein abweichender Marker als Konflikt behandelt; unvollständige oder widersprüchliche Herkunftsfelder bleiben als offener Reparaturfall erhalten, Legacy-Migrationsziele mit zusätzlichen Herkunftsfeldern werden als abweichend bewahrt. Widersprüchliche Eigentümerzuordnungen werden als Reparaturfall angezeigt und nicht als Nachweis verwendet; Fehler beim Schreiben des Nachweises kompensieren die neu erstellte Session und stellen den Agentendatensatz wieder her, bei fehlgeschlagener Host-Bereinigung bleibt ein dauerhafter `session-repairs.json`-Fall mit der tatsächlichen Session-ID erhalten. Legacy-Lead-Journale ohne Mitgliedschaftslisten schließen nur bei eindeutig übereinstimmendem gespeichertem Lead und Host-Session-Agent; mehrdeutige Altfälle bleiben offen und können nach Herstellen der Übereinstimmung (Team-Lead und Host-Session-Agent) oder nach Sicherung und manuellem Entfernen des zugehörigen Journal-Eintrags bereinigt werden.

Offene Lead-Journale und fehlende/ungültige Datenbestände stellen automatische Titelabgleiche zurück.

Offene Lead-Journale werden von der automatischen Team-Normalisierung ausgenommen; beim Speichern eines unabhängigen Teams werden die zugehörigen Team-Rohdaten strukturell (geparst, ohne Anspruch auf bytegenaue Dateiformatierung) erhalten. Ein regulärer eigener Lead-Wechsel schreibt den neuen Stand ausdrücklich, aktualisiert den Rohdaten-Cache erst nach erfolgreicher Persistierung und entfernt das eigene Journal erst danach. Widersprüchliche Einträge in `session-owners.json` werden mit ihren ursprünglichen Zuordnungen erhalten, als Reparaturfall angezeigt und nie als Nachweis verwendet; ein unabhängiger Schreibvorgang entfernt sie nicht.

Neue Agenten- und Team-Sessions erhalten vor der Host-Anlage einen dauerhaft in `session-creations.json` vorgemerkten Erstellungsmarker; Create-IDs und Marker-Kandidaten werden nur über `session.get()` samt an die angefragte ID gebundener Antwort-ID, Marker, erwartetem Agenten/Team und ohne konkurrierende Referenzen bestätigt, fremde IDs werden weder übernommen noch gelöscht. Mehrdeutige Marker-Treffer blockieren auch bei vorhandener direkter Antwort-ID. Der Marker bleibt bis zu einem dauerhaft bestätigten Abschluss erhalten (erfolgreiche Datensatzpersistierung, bestätigte Host-Entfernung oder persistierter Reparaturfall); nur eine validierte vollständige Host-Liste ohne Markertreffer (und ohne widersprechendes `foundSessionID`/Get-Ergebnis) schließt den Fall als nachweislich erfolglos, unklare, fehlerhafte oder mehrdeutige Listen sowie widersprüchliche Get-Antworten halten ihn offen. Fehlgeschlagene Eigentums- oder Datensatzpersistierungen kompensieren die neue Session über einen gemeinsamen Pfad für `ensureSession`, `newChat`, Routine-Save und Wiederherstellung (inklusive der vor der Routinenwiederherstellung kompensierten neuen Chat-Session); eine unbestätigte Session-Bereinigung hält den Reparaturfall offen und deaktiviert die alte Routine nicht dauerhaft. Scheitert die Host-Bereinigung, bleibt ein `session-repairs.json`-Fall mit tatsächlicher Session-ID. Für unklare Marker ohne automatische Auflösung kann nach Prüfung der Host-Sessions und Sicherung von `session-creations.json` der Marker-Eintrag manuell entfernt und neu gestartet werden; ein vollständiger Host-Listenlauf ohne Treffer erledigt dies automatisch. Erledigte Session-Reparaturen werden beim Start entfernt, sobald die referenzierte Host-Session nicht mehr existiert; zur manuellen Klärung kann die verwaiste Session in OpenCode entfernt und der Start abgewartet werden.

Abgeschlossene Agentenlöschungen prüfen den tatsächlichen gespeicherten Team-Endzustand und journalisieren bereits fehlende Team-Sessions separat. Verlorene Antworten bei Automationslöschung und Lead-Wechsel werden durch Nachlesen des Hostzustands geprüft; unklare Team-Lead-Wechsel erhalten eine dauerhafte Vormerkung (`team-lead-journals.json`) mit bestätigter Eigentümerschaft vor jeder Kompensation. Legacy-Ersatzautomationen erhalten fehlende Historien aus dem bestätigten Agentendatensatz; unvollständige Legacy-Snapshots werden von bestätigt leerer Historie unterschieden; unvollständige oder explizit leere Ersatz-Snapshots (auch `{}`, fehlendes `previousSessions` oder nur ein Verzeichnis) werden nicht als Ziel-Snapshot gewertet, sondern fallen in Vorprüfung und Ausführung gemeinsam auf den bestätigten alten Snapshot zurück; ein bereits persistierter Ersatzstand ohne `agentSnapshot` wird nach einem Absturz vor der Journalbereinigung wiederaufgenommen, auch mit bestätigten ursprünglichen Session-Schritten und bereinigter früherer Historie. Legacy-Migrationen vergleichen Agent, Routinen, Automation-IDs, Session-Snapshots, Namen sowie `recoveredOldAutomationId`, `incompleteConfig`, `completed` und `finalState === undefined`. Die Automationslistenvalidierung folgt dem installierten Host-Vertrag (u. a. `code.args` und Automations-`state` als tatsächlich JSON-kompatible Werte ohne Map/Set/Date/Zyklen, `event.args` als JSON-Objekt, Prompt-Ziel als exakt eine Session- oder Subagent-Variante mit ausdrücklich abwesendem anderen Feld, Modellformat `provider/model[#variante]` nur beim Subagent sowie unterstützte `aut_*`/`ses_*`-IDs; bestehende `aut-*`/`automation-*`/`session-*`-IDs werden als ausdrückliche Legacy-Kompatibilität akzeptiert).

Teamchat-Titel, -Berechtigungen und -Anweisungen werden vor der ersten Mutation aus dem tatsächlichen Host gelesen; JSON-`null`-Anweisungswerte und die Abwesenheit eines Eintrags werden unterschieden (Wiederherstellung per `entry.put`/`entry.remove`), fehlende Session-Berechtigungen werden beim Rückrollen als leeres Regelwerk gesetzt (der Host-Vertrag erlaubt kein Entfernen der optionalen Eigenschaft), und wiederhergestellte Individualtitel werden dauerhaft in `restored-host-titles.json` markiert, damit spätere Start-Titelabgleiche sie nicht überschreiben. Wiederhergestelltes Memory wird vor Laufzeitregistrierung und Export frisch vom Dateibestand gelesen. Legacy-Datensätze ohne `automationName` übernehmen den tatsächlich bestätigten Hostnamen ihrer bestehenden aktiven/pausierten Automation vor späteren Umbenennungen.

Offene Delegations-Bereinigungen werden in `delegation-cleanups.json` festgehalten; vor Session-Erstellung wird eine stabile Vormerk-ID persistiert und die spätere Session über technische Metadaten wiedergefunden, einschließlich verlorener Create-Antwort mit anschließend falscher Wiedergabe (bleibt als Vormerkung offen). Bereinigungskandidaten werden getrennt von aktiven Delegationen geführt, nur nach Eigentumsprüfung gelöscht oder unterbrochen und beim Start bzw. bei `stopTeam` erneut versucht.

</details>

**Mehrere offene Projekte:** OpenCode startet das Plugin je geöffnetem Ordner; alle Ordner teilen sich einen gemeinsamen Datenstand (`src/shared-instance.ts`). Je Datenordner verwaltet genau ein OpenCode-Prozess die Bots (`instance-<Nummer>.lock`, `src/data-owner.ts`); in einem zweiten Prozess sind sie gesperrt, bis der erste beendet ist. Nach einem Absturz ist nichts zu tun. Von außen geänderte Dateien `agents.json` oder `teams.json` werden nicht überschrieben, sondern als Konflikt gemeldet.

**Phasen im Routine-Journal:** `abortGuard` bedeutet „noch nichts geändert“, zusammen mit `deleteStarted` „Löschung der bisherigen Automation angefordert“. In beiden Phasen wird nach einem Abbruch ausschließlich der alte Stand wiederhergestellt. Während einer Memory-Rücknahme enthält das Journal vorübergehend vollständige Kopien des Memory-Inhalts (`memoryBefore`, `memoryAfter`).

Die [Review-Berichte](docs/reviews/) und der [Projektstatus](STATUS.md) dokumentieren Prüfungen und offene Punkte.

Eine Kopie des Plugin-Datenordners enthält auch **gemeinsame Gruppenbeiträge** (`teams/<team-id>/CHAT.json`). Die einzelnen Agenten-, Lead- und Arbeitschats speichert OpenCode separat. In `agents.json`, `teams.json` und `CHAT.json` stehen die Verweise auf diese Sitzungen.

Das Plugin selbst benötigt kein eigenes Konto und keinen externen Dienst. Die Agenten nutzen die in OpenCode konfigurierten Modelle und Provider; dabei können Inhalte an den jeweiligen Modellprovider übertragen werden.

## Aufbau des Repos

```text
index.ts                 Plugin-Einstieg → src/index.ts (Server-Teil via package.json exports ".")
package.json             exports: "." → src/index.ts, "./gui-experimental" → plugin.toml
plugin.toml              Psychoscript-GUI-Manifest (OpenCode Desktop, Vertrag 1.23, Capabilities)
gui/parts.ts             Bausteine der Oberfläche (docs/DESIGN.md)
gui/init.ts              GUI-Einstieg (Fenster-Hälfte, Panel/Commands/Menü/Dialog, Zero-Build)
icons/                   eigene animierte SVG-Avatare (avatar-*.svg)
src/index.ts             Server-Teil (Storage, Skills/Tools, RPC, Automations, Sessions)
src/rpc.ts               RPC-Vertrag zwischen Server und GUI
src/server-i18n.ts       Sprache der Server-Meldungen, Fehlerkennungen
src/messages.de.ts       deutsche Texte der Server-Meldungen
src/types.ts             Datentypen
src/permissions.ts       Rechte-Presets und Guardrails
src/templates.ts         Agentenvorlagen
src/avatars.ts           Avatar-Katalog (SVG + Partikel-Motive, Quelle der GUI-Icons)
locales/                 Oberflächentexte je Sprache (en, de)
src/gui/                 gemeinsame GUI-Helfer, Zustand/Reconciliation, Benachrichtigungen
tests/                   Vitest-Tests (Rechte, Vorlagen, Avatare, Helper, State, Server/RPC/Tools, Isolation, GUI-Manifest/Smoke)
.github/workflows/ci.yml CI (Quality-Chain, Audit, Secret-Scan)
PLAN.md / STATUS.md      Roadmap und Fortschritt
```

## Tests & Isolation

- `tests/setup.ts` setzt für jeden Vitest-Lauf ein eigenes temporäres `XDG_CONFIG_HOME` als Guard; der Harness legt zusätzlich pro Test ein eigenes temporäres Basisverzeichnis an und bindet es beim Plugin-Setup fest an die Instanz.
- `tests/isolation.test.ts` prüft diese Isolation selbst (synthetisches Basiskonfigurationsverzeichnis, Unempfindlichkeit gegen spätere Env-Änderungen, sauberes Cleanup und Wiederherstellung sowie fehlgeschlagenes Setup).
- `tests/gui-plugin.test.ts` prüft Manifest/Exports/Entry, die 18 animierten Avatar-Icons und führt die GUI mit gestubbten Host-Services aus (Panel, Command, Menü, Dialog, Listen-/Vorlagen-/Editor-Render).
- `npm run typecheck` prüft Server/Tests (`tsconfig.json`) und die GUI gegen die von `@opencode/plugin` mitgelieferten Contract-Typen (`gui/tsconfig.json`).
- Tests greifen nie auf das echte `~/.config/opencode/agent-sidebar/` zu.

## Review- und Merge-Regeln

- Vor jedem Push: `npm run check` + Review durch den Reviewer-Bot `bot-repo-reviewer-0sxab` (Modell `opencode-go/deepseek-v4.1-flash`, Variante `max`, Preset `review`), Bericht unter `docs/reviews/`.
- Der allgemeine Whitespace-Check `git diff --staged --check` und pfadbezogene Varianten sind in den restriktiven Presets nicht automatisch erlaubt, weil Diff-Zeilen ausgegeben werden können. Stattdessen prüft der erlaubte, inhaltsfreie Projektbefehl `npm run check:whitespace` alle gestagten Textdateien – einschließlich versteckter Dateien (`.github/...`, `.gitignore`, `.gitleaks.toml`) und des endungslosen `scripts/githooks/pre-commit` – und meldet nur Datei/Zeile/Problem; Lesefehler gestagter Blobs brechen den Check mit Exit-Code 1 ab, Binärdateien werden separat gezählt. Der Hauptagent führt zusätzlich vor jedem Review `git diff --staged --check` mit vollständiger Ausgabe aus und dokumentiert das Ergebnis; der Reviewer kann diesen Check mit ausdrücklicher Freigabe ausführen.
- Details: [AGENTS.md](AGENTS.md) und [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Hilfe

Die [Anleitung](docs/GUIDE.de.md) zeigt erste Schritte, Beispiele und häufige Fragen. Die [Fehlerhilfe](docs/TROUBLESHOOTING.de.md) erklärt die häufigsten Meldungen und Probleme. Was sich geändert hat, steht im [Changelog](CHANGELOG.md) (englisch).

## Plugin deaktivieren

`opencode plugin remove github:Axe240-commits/open-code-bots` ausführen (mit `#<commit>`, falls so hinzugefügt), bei einem Klon stattdessen den Symlink löschen (`rm ~/.config/opencode/plugins/agent-sidebar`) und OpenCode neu starten. Die Daten unter `~/.config/opencode/agent-sidebar/` bleiben erhalten.

## Lizenz

[MIT](LICENSE). Fremde Pakete: [Third-party software](docs/THIRD-PARTY.md) (englisch).
