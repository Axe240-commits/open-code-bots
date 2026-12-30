# OpenCode Bots

**English** · [Deutsch](README.de.md)

Run a team of agents from the **Agents** sidebar in OpenCode Desktop. Give each bot its own model, working folder, skills, memory and permissions. Ask the team a question, see who replies and open any member's working chat to inspect the tools it used.

```bash
opencode plugin add github:Axe240-commits/open-code-bots
```

Installs the current `main` branch. [Finish setup](#installation) · [Create your first bot](docs/GUIDE.md) · [Update or roll back](#update-and-go-back) · [What's new](CHANGELOG.md)

**macOS** · Linux beta · Windows unsupported · **English or German automatically**, based on OpenCode's language.

- **Work together:** use `@Name` in the [team chat](#teams), share a board and choose a lead or work as peers.
- **Automate tasks:** start [routines](#routines) on a schedule or file change and choose which [MCP servers](#integrations) each agent can use.
- **Stay in control:** handle [approvals](#control-center) across folders, inspect errors and costs, and set [limits](#limits) for tokens, spending and runs.
- **Keep your setup:** return to earlier chats and [export agents and teams](#data--privacy) with their skills, notes and routines.

This repository contains the plugin (`agent-sidebar`), its tests and CI. The project notes are in German: [roadmap](PLAN.md), [status](STATUS.md), [contributor rules](AGENTS.md), [deployment](docs/DEPLOYMENT.md) and [review reports](docs/reviews/).

## What is ready, and what is beta

There is no numbered release yet. **Beta** means: built and tested automatically or in a browser, but not yet proven in real use.

| Area | State |
| --- | --- |
| Agents with chat, memory and skills on macOS | in use |
| Teams, control center, limits, several routines, file triggers, integrations, full backup | **beta:** no complete check in the desktop app yet |
| Use from a phone, and remote access | **beta:** only in a browser of that size, on the same computer |
| Always on | **beta:** macOS without a real restart of the computer; on Linux only the configuration was checked |
| Linux | **beta:** the automatic tests pass, nothing was tried by hand |
| Keyboard and screen readers | **beta:** no test with a real screen reader |
| Windows | **not supported:** many tests fail there, and the permission rules are written for macOS and Linux |

The [test plan](docs/TESTPLAN.md) (German) has the details.

## Installation

**You need:**

- macOS or Linux
- OpenCode Desktop with GUI plugin support (server and web client tested with **2.7.0**, GUI contract `1.23`)
- [Git](https://git-scm.com) and the `opencode` command in the terminal

```bash
opencode plugin add github:Axe240-commits/open-code-bots
```

Then restart OpenCode completely: quit the app, run `opencode service stop` and open the app again. OpenCode asks for permission and lists the capabilities the plugin requests. If the plugin is missing, see [Troubleshooting](docs/TROUBLESHOOTING.md#the-plugin-does-not-appear). This way of installing was tested with the server and the web interface, not in the desktop app yet.

### Update and go back

```bash
opencode plugin check      # is there something newer?
opencode plugin update     # install it
```

Right after OpenCode has started, both may say for a few seconds that there is no plugin or no update. Repeat `check` until it lists `agent-sidebar`.

There are no automatic updates: a new version gets the same rights on your computer, so you decide when. OpenCode may ask for permission again. Restart completely afterwards.

To go back, name the version you want and restart completely:

```bash
opencode plugin remove github:Axe240-commits/open-code-bots
opencode plugin add "github:Axe240-commits/open-code-bots#<commit>"
```

`opencode plugin check` shows the commit you have now; write it down before an update. A named version stays as it is, and `update` does not change it. To follow the newest one again:

```bash
opencode plugin remove "github:Axe240-commits/open-code-bots#<commit>"
opencode plugin add github:Axe240-commits/open-code-bots
```

Your agents are kept in `~/.config/opencode/agent-sidebar` and survive all of this. An older version may not understand data that a newer one has converted; it then changes nothing and says so. To be able to go back in that case too, copy that folder before updating, while OpenCode is stopped. When going back, stop OpenCode, move the current folder aside and put the copy in its place before you start the older version. What changed since the copy is then missing.

### From a clone, for development

You also need Node.js **22.19.0 or later** in the 22 LTS line (tested with 22.23.5), or 26 (tested with 26.13.1), npm, and [gitleaks](https://github.com/gitleaks/gitleaks) if you want to commit with the repository's hook.

```bash
git clone https://github.com/Axe240-commits/open-code-bots.git
cd open-code-bots
npm ci
mkdir -p ~/.config/opencode/plugins
ln -s "$PWD" ~/.config/opencode/plugins/agent-sidebar
```

Use either the clone or the package, not both. To switch to the package, delete the link (`rm ~/.config/opencode/plugins/agent-sidebar`) and an entry for it under `plugins` in `opencode.jsonc`, if there is one, before `opencode plugin add`; the agents stay.

**First steps:** the [guide](docs/GUIDE.md) leads you to your first agent and shows four more setups.

## Language

The interface follows OpenCode's language setting: German for a German interface, English for every other language. To add an interface language, add `locales/<id>.json` with the same keys as `locales/en.json`. The agent templates exist in English and German.

The sidebar sends its language with each request. The server uses it for messages, generated agent and team instructions, tool descriptions and new default tasks. Work started by a request keeps its language. Other background work uses the last language received, or the operating system's locale before the first request. Agents are asked to reply in your language.

Changing languages leaves saved tasks, skills, memory, messages and automation names intact. OpenCode uses those names to identify existing automations.

## Opening it

- **Title bar:** the **Agents** button (brain icon)
- **Command palette:** "Open agents panel" (default shortcut `Cmd/Ctrl+Alt+A`)
- **Side panel `+` menu:** **Agents**

With a chat open, the brain icon toggles the side panel. On the start page, choose **Create a new bot** or **Create a new team** under **Create new**. To open an existing chat, look under **Agents** or **Teams** below. Pick a template for a new bot or select members for a new team. You can cancel before saving without creating a chat.

Saving opens the new chat with the side panel. If you close the editor window, use the brain icon or **Resume creation** in the panel to return to your draft during the same session. **Cancel** discards your draft.

If you have no agents yet, OpenCode Bots offers to create your first one. A team needs at least one agent.

## Features

### Agents

- Create, edit, duplicate, delete, export and import agents (JSON)
- One backup of everything: see [Data & privacy](#data--privacy)
- 14 templates, including Repo Reviewer, Test Writer, Bug Hunter, Research Scout, Data Analyst, Release Planner and Team Lead
- 18 animated avatars for bots. For a bot or team, click the large preview or **Choose emoji**. Browse 160 emoji in eight categories, search in English or German, or paste your own into the field. Choosing an emoji replaces the animated avatar in the draft. Click **Save** to keep it.
- Model (including thinking variant) and working folder per agent
- Skills: choose existing OpenCode skills or write custom ones; an agent can only use the skills assigned to it
- Memory: one file per agent, loaded automatically; the agent can extend it with the `agent_sidebar_memory` tool
- One permanent chat per agent; **New chat** starts a fresh session and keeps the earlier ones
- **Run now** sends the agent its stored task
- Notifications when a run finishes, fails or needs your approval – once per agent or team, not for every approval, and not again for the same error until a run succeeds. OpenCode only shows them while its window is not in front; approvals already waiting and errors from before the app started are not announced. The title bar and the tab show the number of open approvals or new errors

### Permissions

| Preset | Behavior |
| --- | --- |
| 📖 Read only | Reading, searching and web are allowed. The shell only runs vetted read commands; writing is blocked. |
| 🔎 Review (Git & GitHub) | Like Read only, plus vetted read-only `gh` commands and project tests/checks. Other shell commands ask first. |
| 🛡️ Cautious | Reading is allowed; writing, shell and web ask first. |
| ⚖️ Balanced (default) | Reading and web are free; writing, shell and subagents ask first. |
| 🚀 Autonomous | Works in its folder without asking. Known risky commands (e.g. `rm`, `sudo`, `git push`, `npm publish`) and file access outside the folder still ask first; other shell commands do not. |
| 🧰 Custom | Set each area yourself. |

In every preset except Custom, reading `.env` files, keys and credentials asks first, and matches from such files are hidden in searches across folders. **Limits:** this does not cover shell commands such as `cat .env` in Cautious, Balanced and Autonomous, or file names in glob results.

**Subagents** may never do more than the agent that has started them: what the agent has to ask for, its subagent has to ask for as well, and what is denied stays denied. An approval given with "always" counts for both; only protected files such as `.env` are asked about every time. Stricter rules of the subagent itself still apply.

### Routines

Give an agent up to 20 routines, each with its own schedule (cron or interval) and task. **Routines** in the `More` menu shows the state, last run and next run of each one; there you can start, pause, change or remove it. Changes are saved at once.

Routines use OpenCode's automations and only run while OpenCode is running. If you change a paused routine or start a new chat for its agent, it is switched off, so that it does not start again unnoticed. Copied and imported agents start with their routines switched off.

A schedule with a mistake is refused, and the routine keeps running as before. If the last run failed or was stopped, the routine shows it.

A routine can also wait for changed files. Name folders or patterns in the working folder, such as `docs` or `**/*.md`; `.git` and `node_modules` never count. It starts once nothing has changed for about 5 seconds, or after a minute at the latest, and then at most once a minute and 12 times an hour. The task names the changed files. What changes during a run of the agent itself does not count, nor does anything that happens while OpenCode is closed. The home folder as a whole cannot be watched. OpenCode does not let plugins set up triggers for MCP events.

Teams can have routines as well: the lead gets the task on schedule, delegates subtasks and reports in the team chat. Every such run may delegate up to 8 subtasks.

### Teams

- Group agents into a team with a shared group chat, an optional lead (or all equal) and a shared board
- Every member runs in its own persistent working chat and posts visibly under its own name using `@Name` mentions
- `@Name` wakes the people you mention. Without a mention, **All messages** wakes everyone, giving an optional lead a six-second head start to assign work. In **Mentions only**, an unaddressed request goes to the lead; without a lead, mention someone to get a reply.
- An automatic turn limit pauses bot-to-bot replies after 12 messages per user message so teams cannot loop forever
- Open the team chat inside the panel or in its own window, and click any member to inspect its working chat
- The team board stays editable in the team editor
- Removing a member or team also cleans up its working chats. If ownership or deletion cannot be confirmed, the sidebar shows the session ID under open repairs. Check the chat in OpenCode before manually removing an orphan. The next startup clears the warning once the chat is gone.

### Integrations

The MCP icon above the list opens **Integrations**. It shows the MCP servers of the current folder and the connected services, each with its state and, if something is wrong, the error. The plugin only reads names and states; credentials stay in OpenCode. For services that are not connected it only shows how many there are, because OpenCode lists every model provider among them. **Connect a service** uses the ways OpenCode offers for it: signing in with the browser, an API key, existing credentials or a command, which is shown before it runs. MCP servers that need it have **Sign in**. **Disconnect** deletes the stored credentials in OpenCode, for all agents and chats. MCP servers can be switched on and off until OpenCode restarts, and tried again after an error. The control center lists MCP servers and services of the current folder that do not work, need a sign-in or could not be checked, without a notification. Approvals for their tools appear there under "Needs you" like all others. An API key is typed into a hidden field and goes from the interface straight to OpenCode. Services that ask for more details, such as some cloud providers, have to be connected in OpenCode itself, and environment variables cannot be changed here.

In the editor of an agent, **MCP servers** lets you choose which servers it may use. Without a choice it depends on its permissions: "Autonomous" and "Custom" may use every server, all others none. With a choice only the ticked servers are allowed, without asking each time; the others are hidden as soon as the plugin has seen them once, and servers that are added later stay blocked. The choice also applies to subagents the agent starts. If the names of two servers cannot be told apart in the names of their tools, for example `a b` and `a_b`, the agent needs both.

### Control center

OpenCode 2.7.0 can show the same approval in several open folders. The sidebar answers it once in the session's folder only if the copies match and that folder is unambiguous. If they conflict, decide in the chat.

**Needs you** lists open approvals and questions from agents, teams, team members and their subagents. You see the folder and everything the request contains (what the agent has passed to the tool, what OpenCode asks for, every file change) and can allow once, always allow or reject without opening the chat. If something cannot be shown in full, you can only reject it there and allow it in the chat. Questions are answered in the chat. "Always" is stored by OpenCode for the whole project, so it also applies to other agents there, and the rule is often broader than the single command (e.g. `touch *`). Rejecting usually ends the run.

The **Control center** tab also shows what is running and the latest runs of agents, teams and team subtasks: trigger, start, duration, result and usage. Select a run to see its details, with a button that opens its chat; the temporary chats of finished subtasks are deleted. The newest 100 runs per agent, 100 per team and 500 in total are kept, plus any that are still running. Runs from before the run history was introduced are not added. Many models report no price, which is shown as "No price reported" and does not mean the run was free. Runs can be missing if the connection to the event stream was interrupted. While it is interrupted for more than ten seconds, the control center says so and marks running runs as "Not up to date". A running run whose chat OpenCode gives no answer for is marked "Chat not reachable".

### Limits

In the editor of an agent or team, **Limits** sets how many tokens and how much money a run and a day may use, and how many runs there may be per day. Empty fields mean no limit.

- At a limit the run is stopped, with its subtasks and subagents. You get a notification, and the control center shows the reason.
- OpenCode reports usage after each step of the model including its tools, and before stopping the plugin checks that it hits the right run. So a run may go a little beyond its limit, usually by one step, or by more if OpenCode answers slowly.
- A subagent that still works in the background is stopped as well. The control center does not show that yet.
- When a daily limit is reached, **Run now** starts nothing. OpenCode itself starts routines and chat messages; such runs are stopped right after they begin.
- In a team, the lead and the members count together. An agent's limit applies to its own chats and routines, not to its work in a team.
- Tokens read again from the cache do not count. Many models report no price; only the limits for tokens and runs work for them.
- Counting starts with the first limit you set, and a day starts at midnight. Nothing is watched while OpenCode or the plugin is not running. If the connection to the events of OpenCode breaks for a moment, runs that lie entirely within this gap are missing.

## Always on, and on your phone

**Always on.** Routines run while the background service of OpenCode runs, even without an open app. After a restart of the computer or a crash it has to be started again, and routines that react to changed files wait until something wakes the plugin. This script does both, at every login and then every five minutes. It is part of the repository, so [clone it](#from-a-clone-for-development) and keep the folder; with the package installed, neither `npm ci` nor the link is needed:

```bash
node scripts/always-on.mjs install   # macOS (launchd) and Linux (systemd); "remove" undoes it
```

It also starts OpenCode again after you stopped it by hand. A sleeping computer runs nothing. On a Linux server, `loginctl enable-linger` keeps it running without a login.

**On your phone.** The web interface of OpenCode shows this plugin too, so there is no separate app. With [Tailscale](https://tailscale.com) on the computer and the phone, only your own devices reach it:

```bash
tailscale serve --bg 49374                                    # port of "opencode service status"
opencode pair --url https://<computer>.<your-tailnet>.ts.net  # link and QR code, valid once for 5 minutes
```

Open the link on the phone, enable the plugin when OpenCode asks, open a chat and choose **More... → Agents**. Messages are sent with the **Send** button. If `opencode service status` shows another port, use that one above. Approvals are in the control center.

- A paired phone can do everything OpenCode can do on your computer. If you lose it, change the password with `opencode service set password` and start the service again; that signs out every device.
- OpenCode did not slow down or block repeated wrong passwords in our test. Keep the long generated password and do not put the port on the open internet.
- Tested so far: sending a message, approving a command, seeing the run, and pausing and resuming a routine, in a browser with the size of a phone on the same computer. The way through Tailscale, a real phone, systemd and a real restart of the computer are not tested yet.

## Data & privacy

The plugin keeps its data in `~/.config/opencode/agent-sidebar/`: agents, teams, run history, memory, custom skills, boards, recovery journals and **shared group messages** (`teams/<team-id>/CHAT.json`). OpenCode stores the underlying agent, lead and member sessions separately. Copying this folder does not back up those sessions.

**Backup, or moving to another computer.** The import and export button above the list saves all agents and teams as one file, with instructions, memory, custom skills, routines, team boards and limits. Not included are chats, run history, today's usage, messages between team members and the credentials of services. The file is not encrypted, and memory and instructions may contain private things.

Importing it only adds: agents and teams that are here already stay as they are, and you see beforehand what will be added. On another computer, importing the same file twice creates everything twice. Routines start switched off. If a working folder does not exist, the import tells you which one is used instead; you can change it in the editor. An incomplete agent record or an unresolved change to routines, team leadership or deletions can block export. Working chat cleanup warnings alone do not block it.

The plugin needs no external service or account of its own. Your agents use the models configured in OpenCode, so content can be sent to those model providers.

Only one OpenCode process manages the bots at a time; in a second process they are locked until the first one quits. The recovery files are described in detail in the [German README](README.de.md#daten--datenschutz).

## Help

The [guide](docs/GUIDE.md) shows first steps, examples and common questions. [Troubleshooting](docs/TROUBLESHOOTING.md) explains the most common messages and problems. What has changed is in the [changelog](CHANGELOG.md).

## Development

```bash
npm run check      # lint, type check and tests
npm run test:host  # test against an isolated real OpenCode server, no model calls
git config core.hooksPath scripts/githooks  # secret scan before every commit
```

Tests never touch your real plugin data. `main` is protected: changes go through a pull request with green CI. After changing the interface, reload the plugin in OpenCode's plugin settings; changes to the server part need a restart.

## Removing it

Run `opencode plugin remove github:Axe240-commits/open-code-bots` (with `#<commit>` if you added it that way). With a clone, delete the link instead (`rm ~/.config/opencode/plugins/agent-sidebar`), and an entry for it under `plugins` in `opencode.jsonc` if there is one. Then restart OpenCode completely. The data in `~/.config/opencode/agent-sidebar/` stays until you delete it.

## License

[MIT](LICENSE). Packages of others: [third-party software](docs/THIRD-PARTY.md).
