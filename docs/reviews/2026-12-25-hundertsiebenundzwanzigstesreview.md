# Review 127 – Fehlerhilfe, Changelog und Lizenzen

**Stand:** `docs/goal-7` · `24615e6` auf `80dc6ac` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1114 Tests bestanden, 1 übersprungen**, 56 Dateien grün.

### Merge-Blocker

🔴 **K214 – Gesperrte Agenten: falscher Knopfname in der Fehlerhilfe**
`docs/TROUBLESHOOTING.md:21`, `docs/TROUBLESHOOTING.de.md:21`, Beleg `gui/init.ts:1341–1344, 3123`

Die Anleitung sagt nach dem Beenden des anderen OpenCode-Prozesses: „press **Refresh**“ / „drücke **Aktualisieren**“. Genau im Zustand der zitierten Meldung („Another OpenCode process is already managing the bots…“) ist `state.blocked` gesetzt; `renderPanel()` zeigt dann den Blockiert-Bildschirm mit Header **ohne Aktionen** (`gui/init.ts:3123`). Dort gibt es **keinen Refresh-Knopf**, sondern nur den Knopf **Reload** / **Erneut laden** in `loadErrorView()` (`gui/init.ts:1341–1344`). Nutzer folgen der Anleitung und finden den genannten Knopf nicht. **Fix:** Beide Fassungen auf **Reload** / **Erneut laden** korrigieren; optional den vollen Meldungstext zitieren (angezeigt wird „The agent data could not be loaded: Another OpenCode process…“).

🔴 **K215 – MCP-Server und Dienste: falsche Knopfnamen für Dienste**
`docs/TROUBLESHOOTING.md:69–77`, `docs/TROUBLESHOOTING.de.md:61–66`, Beleg `gui/init.ts:2405–2414, 2456–2460`, `src/gui/integrations.ts:21–25`

Der Abschnitt gilt für „An MCP server or service“, beschreibt aber nur die Knöpfe der MCP-Server-Karten:

- Bei **Diensten** liefert `serviceStatus()` für jedes Problem nur das Badge **Sign-in needed** und die Karte hat ausschließlich **Sign in again** / **Neu anmelden** (`gui/init.ts:2458`) – weder **Sign in** / **Anmelden** noch einen **Error**-Zustand mit **Try again** / **Erneut versuchen**.
- Bei **MCP-Servern** gibt es **Sign in** nur bei `needs_auth` mit gesetzter `integrationId` (`2409`), und **Try again** bei `failed`/`needs_auth` (`2410`).
- Der Hinweis „Switched on here, but off again later“ betrifft ebenfalls nur MCP-Server, nicht Dienste.

Ein Nutzer mit einem abgelaufenen Dienstkonto (z. B. „OpenAI · Anmeldung nötig“) sucht vergeblich nach **Sign in** oder **Try again**. **Fix:** Nach MCP-Server und Dienst getrennt formulieren: MCP-Server `needs_auth` → **Sign in** (falls angeboten), `failed` → **Try again**; Dienst mit Problem → **Sign in again**; Hinweis zum Ausschalten nur beim MCP-Server.

### Folgepunkte

🟠 **W285 – Changelog verspricht ein Läufe-Limit pro Lauf**
`CHANGELOG.md:12`, Beleg `src/types.ts:205–213`

„Limits for tokens, money and runs, per run and per day“ liest sich so, als gäbe es Tokens-, Geld- und **Läufe**-Limits jeweils pro Lauf und pro Tag. In `Limits` gibt es aber nur `runTokens`, `runCost`, `dayTokens`, `dayCost` und `dayRuns` – ein Läufe-Limit pro Lauf existiert nicht. **Fix:** „Limits for tokens and money per run and per day, and a daily limit for runs.“ (bzw. entsprechend auf Deutsch, falls der Changelog zweisprachig wird).

**H191 – Kleine Unstimmigkeiten und Testlücken**

- `PLAN.md:378` nennt als Teil des Punkts „Nutzerhandbuch, Troubleshooting, **FAQ**, Changelog, Beispiel-Setups“; in „Fertig“ und „Offen“ fehlt die FAQ. Entweder als offen führen oder aus der Aufzählung streichen.
- Der Changelog führt die Probleme mit Integrationen in der Zentrale nicht auf (weder unter Added noch beim Control-Center-Punkt), obwohl das eine sichtbare Funktion ist. Ebenso fehlt die Pause/Fortsetzen-Prüfung in Handygröße nicht dort, aber die neue Kontrollzentrum-Funktion ist die größere Lücke.
- `tests/docs.test.ts` prüft nur, ob Blockzitate als Teilstrings in den Meldungskatalogen vorkommen und Links existieren. Es prüft weder Knopfnamen gegen `locales/*.json`/`gui/init.ts` noch die inhaltliche Übereinstimmung von deutscher und englischer Fassung; die beiden Knopf-Fehler K214/K215 wären damit nicht aufgefallen. Die deutsche Fassung lässt außerdem einige zitierte Meldungen als Blockzitat aus (z. B. Reparaturfall, Dateiänderungen, Home-Ordner), was inhaltlich aber keinen Widerspruch erzeugt.

### Geprüft

- Ursachen und Lösungen der Fehlerhilfe sind sonst stimmig: vollständiger Neustart (inklusive Hinweis auf unterbrochene Chats), Prozesssperre, Ladefehler mit Sicherungskopie und Verweis auf `DATA-FORMAT.md`, neuere Datenversion mit `git pull`/`npm ci`, Reparaturfälle mit Neustart, Datei-Auslöser und `always-on.mjs`, pausierte/ausgeschaltete und kopierte/importierte Routinen, Tageslimit, Dateimuster/Home-Ordner, Rechte, Freigaben unter **Needs you**/**Braucht dich**, MCP-Auswahlregeln („Autonomous“/„Custom“ ohne Auswahl, sonst unter **MCP servers**/**MCP-Server**), Skill-Zuweisung, Benachrichtigungen, Handy-Kopplung und Problembericht mit Datenschutzwarnung. Die Schritte gefährden keine Daten; das Ändern von Datendateien wird ausdrücklich nur bei beendetem OpenCode empfohlen.
- Changelog-Aussagen zu Agenten/Teams, Schnittstelle/Sprache, Kontrollzentrum, Routinen, Limits, Integrationen, Sicherung, Dauerbetrieb, Handy, Benachrichtigungen, Subagentenrechten, Dateiversionierung und den drei Fehlerbehebungen stimmen mit dem Code überein (einschließlich der W283-Behebung); nur die Läufe-Limit-Formulierung ist zu breit.
- `docs/THIRD-PARTY.md` passt zu `package.json`/`package-lock.json`: direkte Pakete mit Lizenz `MIT` (`@opencode/plugin`, `vitest`, `oxlint`) und `Apache-2.0` (`typescript`), die erlaubte Lizenzliste entspricht `tests/licenses.test.ts`, und die Einschränkung „nur die Angaben in package-lock.json geprüft, keine Rechtsberatung“ ist ausdrücklich benannt.
- `AGENTS.md:43`, `STATUS.md:82–83`, `README.md`/`README.de.md` und die Plan-Aktualisierung sind konsistent; das Reviewer-Modell ist auf `opencode-go/deepseek-v4.1-flash` korrigiert.

Keine Dateien geändert.

**Merge-Freigabe für `24615e6`: Nein. K214 und K215 vor dem Merge korrigieren.**
