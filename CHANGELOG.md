# Changelog

Changes that users notice. There is no numbered release yet; the plugin is installed from `main`.

## Unreleased

### Added

- Click the large preview or **Choose emoji** in a bot or team editor to browse eight categories or search by English or German name. Saving keeps joined emoji such as 👩‍💻 intact.
- From the start page, click the brain icon to create a bot or team directly from the chat picker.
- Shared team group chat: every team member runs in its own persistent working chat and posts visibly under its own name; supports `@Name` mentions, “All messages” vs. “Mentions only”, optional lead (hears your messages first) or equal members, anti-loop turn limit, and opening the team chat in its own window
- Agents with their own role, model, working folder, skills, memory, permissions and permanent chat, and teams with a lead, a shared board and delegation
- English and German interface and messages, following the language of OpenCode
- Control center: open approvals to answer, running and latest runs with outcome, duration and usage, the reason for errors, and integrations with problems
- Limits for tokens and money, per run and per day, and for the number of runs per day
- Several routines per agent and per team, by schedule, interval or changed files
- Integrations: state of MCP servers and services, connecting and disconnecting them, and a choice of MCP servers per agent
- One backup of all agents and teams, to restore them or move to another computer
- `scripts/always-on.mjs`, which keeps the agents running without an open app
- Use from a phone through the web interface of OpenCode (tested in a browser of that size, not on a real phone yet)
- A guided start: without a chat, the Agents button creates your first agent or lets you choose whose chat to open; without agents, the panel leads to the first chat in three steps
- Installation, updates and going back with `opencode plugin`, without a clone
- Names, headings and groups for screen readers; after going back or canceling while editing an existing entry, the keyboard continues where the editor was opened, and after saving or deleting at the saved or next entry
- Text in the panel is darker and easier to read, in the light and the dark scheme

### Changed

- New default tasks, agent and team instructions and the seven tool descriptions follow OpenCode's language (German or English). Saved content and automation names stay as they are.
- Cards, headings, hints and buttons look the same in every view
- Notifications are sparing: one per agent or team instead of one per approval; approval notices say where to answer them and clicking opens the control center
- Subagents stay within the permissions of the agent that starts them
- Data files carry a version. Older ones are converted after a backup, and those of a newer version are left alone

### Fixed

- Switching from the emoji to the team name now releases focus from the previous field even if the host leaves both active. Long emoji previews stay inside the avatar tile.
- The chat picker groups creation actions separately from agents and teams. On macOS, the editor and team chat windows leave space above the header for the window controls.

- OpenCode 2.7.0: the control center can answer identical copies of an approval in the session's folder. Conflicting requests still require a decision in the chat.
- Deleting a team waits for cancelled replies to finish writing, including when its last member is deleted. A failed working chat cleanup is listed with its session ID, even after a restart.
- A temporary connection failure no longer replaces an existing working chat.
- Fixed unresponsive text fields in the panel and team chat window. The views now refresh when a field gains or loses focus or its text changes
- The working folder button stays inside the agent and team forms in narrow panels
- Background session activity no longer redraws an open editor, and a new team starts with an empty name field instead of “New team”
- Auto-allowed permissions that finish within milliseconds no longer trigger a “needs you” notification
- A long hint in the team editor was cut off at the right edge
- After switching an integration or a routine on or off, the keyboard no longer jumps away
- Damaged routines are reported instead of silently disappearing from the list
- The lists of agents and teams say when OpenCode does not answer and they may be outdated
- Damaged data files can be saved from the interface before they are repaired
- A typing error in the schedule no longer removes a working routine
- An interrupted change of a team's lead no longer locks the team for ever when its chat has been deleted

## Aktuelle Änderungen auf Deutsch

- **Emojis:** Im Bot- und Team-Editor öffnet ein Klick auf die Vorschau oder **Emoji auswählen** acht Kategorien und eine Suche auf Deutsch und Englisch. Zusammengesetzte Emojis wie 👩‍💻 bleiben beim Speichern vollständig.
- **Eingabefelder:** Beim Wechsel vom Emoji zum Teamnamen verliert das Emoji-Feld den Fokus, auch wenn der Host beide Felder aktiv lässt. Die Vorschau bleibt bei langen Eingaben innerhalb der Kachel.
- **Darstellung:** Die Chatauswahl trennt „Neu erstellen“, „Agenten“ und „Teams“ mit Überschriften. Auf dem Mac bleibt in den separaten Fenstern für die Erstellung und den Team-Chat oben Platz für die Fensterknöpfe.

- **Startseite:** Über das Gehirn-Symbol kannst du direkt in der Chatauswahl einen Bot oder ein Team anlegen.
- **Team-Chat:** Mitglieder schreiben unter ihrem eigenen Namen. Mit `@Name` verteilst du Aufgaben. Der Chat lässt sich im eigenen Fenster öffnen, mit oder ohne Teamleitung.
- **Sprachen:** Oberfläche, Vorlagen, neue Standardaufträge, Agenten- und Teamanweisungen sowie die sieben Werkzeugbeschreibungen folgen OpenCode automatisch auf Deutsch oder Englisch. Gespeicherte Texte und Automationsnamen bleiben erhalten.
- **OpenCode 2.7.0:** Die Zentrale beantwortet identische Freigaben aus mehreren Ordnern einmal im zugehörigen Ordner. Widersprüche klärst du im Chat. Texteingaben im Editor reagieren wieder auf Klicks.
- **Arbeitschats:** Das Löschen wartet auch bei Entfernung des letzten Mitglieds auf ausstehende Schreibvorgänge. Offene Bereinigungen bleiben mit Session-ID sichtbar. Ein Verbindungsfehler ersetzt keinen bestehenden Chat mehr.
- **Weitere Funktionen:** [Agenten, Rechte, Routinen, Integrationen, Zentrale und Limits](README.de.md#funktionen) · [Sicherung und Umzug](README.de.md#daten--datenschutz)
