# Getting started

**English** · [Deutsch](GUIDE.de.md)

You need OpenCode with a model that answers in a normal chat, and the [installed plugin](../README.md#installation).

## Your first agent

An agent that answers questions with sources from the web. It cannot change your files.

1. Click **Agents** in the title bar. If no chat is open and you have no agents, press **Create and open chat** and go to step 4. If you see the chat picker, choose “Create a new bot”, then **Research Scout** and **Save**. Continue at step 4.
2. Press **Start with “Research Scout”**. If you already have agents, press **New agent** and choose the template **Research Scout**.
3. Leave everything as it is, press **Save**, then **Open chat**. With several agents, click the picture of the agent instead.
4. Ask it something, for example: "Which Node.js version is the current LTS, and until when is it supported?"

The chat stays with the agent, so you can go on there tomorrow. **New chat** starts afresh and keeps the old one.

**What to change first:** under **Task / system prompt** you write what the agent is and how it should work. **Permissions** decide what it may do without asking. **Memory** is what it always knows; it can add to it by itself.

## More examples

### Keep an eye on a web page

1. **New agent**, template **Watcher**.
2. Add at the end of **Task / system prompt** what to watch, for example: "Target: https://example.com/prices, the price of the basic plan."
3. In the prepared routine, press **Edit**, switch on **Run automatically** and press **Apply**. It then runs every 24 hours.
4. **Save**. Try it at once with the lightning button on the card.

The agent remembers the last state in its memory. If the window of OpenCode is not in front, you get a notification when a run is done; what it found is in its chat.

### Documentation that follows the code

1. **New agent**, template **Docs Keeper**. As **Working folder**, choose your project.
2. In the prepared routine, press **Edit**, choose **When files change** as **Trigger** and enter `src`. Switch on **Run automatically** and press **Apply**.
3. **Save**.

With the permissions of the template it asks before it writes. The request waits in the **Control center** under **Needs you**, where you see the change and choose **Allow once** or **Reject**. If it cannot be shown in full, you allow it in the chat. If you want it to work without asking, choose "Autonomous", preferably in a folder under version control.

### A team that builds and reviews

1. Create three agents from the templates **Team Lead**, **Test Writer** and **Repo Reviewer**, all with your project as **Working folder**.
2. Open the tab **Teams** and press **New team**. From the start page, click the brain icon and choose “Create a new team”. Tick all three and choose the Team Lead as **Team lead**.
3. As **Team goal / default task**, write for example: "Add missing tests for the most important functions and have them reviewed."
4. **Save**, then press the lightning button on the card of the team.

The lead splits the task, hands out at most 8 subtasks per run and sums up the result in the team chat.

To talk directly to the group, open the team and type `@Test Writer Which edge cases are missing?` using the member's saved name. Each member posts under its own name. Select a member to inspect its working chat. With no lead in mentions-only mode, include `@Name` in each request.

OpenCode's language setting also controls the sidebar, new templates and generated instructions. Choose German for German; all other languages use English. Existing tasks keep their original wording.

### Keep costs under control

Open an agent or team that you have already saved. Under **Limits**, enter for example 5 as **Runs per day** and a number of **Tokens per day**, then press **Save limits**. At the limit the run is stopped, and the control center shows why. Once a daily limit is reached, the lightning button starts nothing more that day. A limit in dollars only works for models that report a price.

## Questions

**Does it cost anything?** The plugin does not. The models your agents use cost what they cost in OpenCode.

**Do agents work while the app is closed?** Yes, as long as the background service of OpenCode runs and the computer is awake. After a restart, routines that react to changed files wait until something wakes the plugin, for example opening the app. See [Always on](../README.md#always-on-and-on-your-phone).

**What is the difference between a skill and memory?** A skill is a guide the agent opens when it fits the task. Memory is loaded on every run. Put working methods into skills, and facts and preferences into memory.

**Which permissions should I choose?** "Read only" for research, "Review" for checking code, "Balanced" for work where you want to approve each change. "Autonomous" is not complete protection: shell commands mostly run without asking.

**Why does my agent not see an MCP server?** Most permissions block them until you choose them under **MCP servers** in the editor.

**Can two agents share a memory?** No, each has its own. A team shares a team board.

**Can I move my agents to another computer?** Yes, with **Import and export** above the list of agents. See [Data & privacy](../README.md#data--privacy).

**Something does not work.** See [Troubleshooting](TROUBLESHOOTING.md).
