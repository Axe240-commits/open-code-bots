# Troubleshooting

**English** · [Deutsch](TROUBLESHOOTING.de.md)

Messages of the plugin are quoted as they appear in an English interface; `…` stands for a name or a reason.

**Restarting completely** comes up several times below. Closing the window is not enough, because the background service of OpenCode keeps running. Quit the app, run `opencode service stop`, and open the app again. This interrupts running chats.

## The plugin does not appear

There is no **Agents** button in the title bar.

1. In OpenCode, open **Settings → Extensions → Plugins**. The plugin must be listed and switched on. After an update OpenCode may ask again for permission.
2. If it is not listed, run `opencode plugin list` in the terminal, twice with a few seconds in between: right after a start it finds nothing. If the plugin is missing both times, [install it again](../README.md#installation). If you use a clone instead, check that `~/.config/opencode/plugins/agent-sidebar` points to the folder of this repository and that `npm ci` has been run there.
3. Restart completely.
4. If a clone is still missing, enter the full path of that link under `plugins` in `~/.config/opencode/opencode.jsonc`, for example `"plugins": ["/Users/you/.config/opencode/plugins/agent-sidebar"]`, and restart completely again.

## The agents are locked

> Another OpenCode process is already managing the bots. Please continue there, or quit it and try again.

Two OpenCode servers use the same data, for example the app and `opencode serve` in a terminal. Quit one of them, then press **Reload**.

> The bots could not be started. Please restart OpenCode completely.

> The bots are not active in this folder. Please restart OpenCode completely.

> … was changed outside this OpenCode instance; nothing was overwritten. Please restart OpenCode completely.

Restart completely. The plugin has not overwritten anything. In future, change the data files only while OpenCode is not running.

> … was written by a newer version of this plugin (data version …, supported up to …). Nothing was changed. Please update the plugin.

An older version of the plugin is installed than the one you used before. Run `opencode plugin update`, or `git pull` and `npm ci` in the folder of a clone, then restart completely. If you installed a certain version (`#<commit>`), `update` does not change it; [add the plugin without it](../README.md#update-and-go-back).

> The agent data could not be loaded: …

A data file is damaged or cannot be read. The view offers to save a copy of it; do that first. How to repair it or go back to a backup is described in [Datenformat (German)](DATA-FORMAT.md#beschädigte-datei-reparieren).

> The routines could not be loaded and are not shown. Those that were set up may still run. After the repair, restart OpenCode completely. …

Only `routines.json` is affected. Quit OpenCode, run `opencode service stop`, copy the file somewhere safe, then repair it; its structure is described in [Datenformat (German)](DATA-FORMAT.md#routinen-routinesjson). If the message says that a newer version wrote it, update the plugin instead. Do not delete or empty the file: the plugin would lose track of the routines that OpenCode still runs.

## A repair case is open

> This agent has an open routine repair case (…). Please fix it first, or restart OpenCode so that it can be resolved.

The plugin was interrupted while it changed several things at once, and does not know for certain how far it got. Changes to that agent or team are locked so that nothing is lost or created twice. Restart completely: the plugin then checks again and usually settles it. If it stays, please report it.

## A routine does not run

- **OpenCode is not running, or the computer was asleep.** Routines only run while the background service runs.
- **It reacts to changed files, and OpenCode was restarted.** Until something wakes the plugin, such routines wait. Opening the app is enough; without the app, use `scripts/always-on.mjs`, see [Always on](../README.md#always-on-and-on-your-phone).
- **It is paused or switched off.** Copied and imported routines start switched off. A paused routine is switched off when it is changed or its agent gets a new chat.
- **A daily limit has been reached.** The run then stops right after it begins; the control center shows the reason. The day ends at midnight.

> Files changed too often: … runs were started within an hour. The next one follows later.

This protects you from two agents that keep reacting to each other's files. Choose narrower file patterns if it happens often.

> The home folder as a whole cannot be watched. Please choose a working folder inside it.

Give the agent a working folder of its own.

## An agent does not do what it should

- **It is not allowed to.** Check its permissions in the editor. With "Read only" it changes nothing.
- **It waits for you.** Open approvals are in the control center under **Needs you**.
- **A tool of an MCP server is missing.** Only "Autonomous" and "Custom" may use MCP servers without a choice. For all others, choose them under **MCP servers** in the editor. Under **Integrations** you see whether the server works.
- **A skill is missing.** An agent can only use the skills assigned to it.

## An MCP server or service does not work

Open **Integrations**; the reason is next to the entry.

For an **MCP server**:

- **It needs a sign-in:** press **Sign in**. Without that button, press **Try again**, or enter the credentials in the configuration of OpenCode.
- **It shows an error:** press **Try again**. If the error stays, check the command or address in the configuration of OpenCode.
- **It was switched on here and is off again later:** this lasts only until OpenCode restarts. Change it permanently in the configuration of OpenCode.

For a **service**, press **Sign in again**. If the service can only be connected with more details or an environment variable, you see the message below and have to do it in OpenCode itself.

If the browser cannot reach your computer while you sign in, use **Enter code** if it is offered.

> … needs more details to connect. Please do that in the settings of OpenCode.

This service asks for more than a key or a sign-in, which the plugin does not support yet.

## Notifications are missing

OpenCode shows them only while its window is not in front. The plugin is also sparing on purpose: one per agent or team, not one per approval. The number in the title bar shows open approvals or new errors.

## The phone does not get in

- The link of `opencode pair` works once and for five minutes. Create a new one.
- The plugin is missing: enable it when OpenCode asks, then open a chat and choose **More... → Agents**.
- After a new password every device has to be paired again.
- Remote access through Tailscale is described, but not tested yet.

## Reporting a problem

Open an [issue](https://github.com/Axe240-commits/open-code-bots/issues) with the exact message, what you did before, your operating system and the output of `opencode --version`.

The log is in `~/.local/share/opencode/log/opencode.log`. The log and the data files can contain file paths, tasks and other private things. Read what you copy from them, and leave out what nobody should see.
