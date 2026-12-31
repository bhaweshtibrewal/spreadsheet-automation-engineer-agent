<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.png">
  <img src="assets/header-light.png" alt="Spreadsheet Automation Engineer Agent: Let a script fill your team's sheet without breaking when someone edits it. A free, open-source AI agent by Bhawesh Tibrewal." width="100%">
</picture>

# Spreadsheet Automation Engineer: sheets that fill themselves and survive edits

AI agent skill for Claude, ChatGPT and Gemini. Works in Claude Code, Codex, Cursor and GitHub Copilot too.

<h3>Let a script fill your team's sheet without breaking when someone edits it.</h3>

<a href="LICENSE"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/badge-licence-dark.svg"><img src="assets/badge-licence-light.svg" alt="Licence: APACHE-2.0" height="30"></picture></a> <a href="CHANGELOG.md"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/badge-version-dark.svg"><img src="assets/badge-version-light.svg" alt="Version: 0.5.2" height="30"></picture></a> <a href="https://www.npmjs.com/package/bhaweshtibrewal-crew"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/badge-mcp-dark.svg"><img src="assets/badge-mcp-light.svg" alt="Mcp: ON NPM" height="30"></picture></a> <a href="https://bhaweshtibrewal.com/ai-agents/spreadsheet-automation-engineer-agent/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/badge-site-dark.svg"><img src="assets/badge-site-light.svg" alt="Website of the crew" height="30"></picture></a>

<h3><a href="#quick-install">Install</a> &nbsp;·&nbsp; <a href="https://github.com/bhaweshtibrewal/ai-agents">The whole AI crew</a></h3>

<p><picture><source media="(max-width: 600px)" srcset="assets/demo-phone.svg"><img src="assets/demo.svg" alt="A captured run of the rehearsal: 14 things people do to a sheet, such as moving a column, renaming headers and deleting a row. All 14 are survived." width="100%"></picture></p>

</div>

**Spreadsheet Automation Engineer Agent** is a free, open-source AI agent skill. It gives you a complete script for a Google Sheet that fills itself from a form or an export and keeps working when people sort, rename, move or delete. It works in any agent that loads the open Agent Skills format: Claude Code and the Claude apps, ChatGPT, Gemini, Codex, Cursor, GitHub Copilot and local agents (see [Use it with](#use-it-with)). An `AGENTS.md` copy covers other coding agents.

## What it does

<h3>Stops before it writes to the wrong column</h3>

<img align="right" src="assets/row-1.svg" alt="Stops before it writes to the wrong column: a captured run" width="470">

If someone renames a header the script writes nothing and says which names to put back.

<br clear="all">

<h3>A deleted row stays deleted</h3>

<img align="right" src="assets/row-2.svg" alt="A deleted row stays deleted: a captured run" width="470">

A record written before and now gone is skipped, so nobody's tidy-up is undone.

<br clear="all">

<h3>Checks a login can be automated first</h3>

<img align="right" src="assets/row-3.svg" alt="Checks a login can be automated first: quoted from the worked example" width="470">

If the app has a CAPTCHA it says so and offers another way in before any code is written.

<br clear="all">

**What it won't do:** the data model behind the sheet (use the [Database Engineer Agent](https://github.com/bhaweshtibrewal/database-engineer-agent)), reports on its data (use the [Data Analyst Agent](https://github.com/bhaweshtibrewal/data-analyst-agent)) or connecting two apps by API (use the [Integrations Engineer Agent](https://github.com/bhaweshtibrewal/integrations-engineer-agent)).

<details>
<summary><b>Everything it does, in full</b></summary>

- Gives a complete Apps Script for a form or a pasted export, with a rehearsal of 14 edits (`scripts/edit_proof_sheet.js`).
- Checks that an automation is possible (API, emailed report, CAPTCHA, one-time codes) before promising it.
- Designs shared sheets with a key column, owned columns and a help tab that says what people can safely change.
- Locates each column by its header name (a hidden tag backs it up) plus each row by its record key at write time.
- Stops before any write when a header or tab is missing and names the exact fix.
- Remembers written keys so rows people delete stay deleted.
- Ships `scripts/sheet_guard.py` to prototype the column check and the update, append or skip plan from CSV exports.
- **Render, then trust.** Each write is checked by rendering the tab, ids stay text and hand edits are found by
  comparing values.
- **Self-setup.** On first use it reads `.crew/profile.md` and `.crew/spreadsheet-automation-engineer-agent.md`,
  works first and offers to save your answers after (never a secret, never over your edits).

</details>

<details>
<summary><b>Repeat the runs on this page</b></summary>

Every terminal on this page is a captured run of the files in this repo. Nothing in it was edited, long lines are only
wrapped. To repeat them:

```bash
git clone https://github.com/bhaweshtibrewal/spreadsheet-automation-engineer-agent
cd spreadsheet-automation-engineer-agent
node tests/stand_in.js show
cd "$(git rev-parse --show-toplevel)/examples"
python3 ../skills/spreadsheet-automation-engineer-agent/scripts/sheet_guard.py check renamed.csv --require "Record ID,Status"
python3 ../skills/spreadsheet-automation-engineer-agent/scripts/sheet_guard.py plan sheet.csv incoming.csv --key "Record ID" --state written.json
```

</details>

## Quick install

```bash
npx skills add bhaweshtibrewal/spreadsheet-automation-engineer-agent
```

It works as a Claude skill and a Claude Code plugin. The routes for ChatGPT, Gemini, Codex, Cursor, GitHub Copilot
and local agents are under [Use it with](#use-it-with). Every install route is under [Install](#install).

## Use it over MCP

Load this agent, or the whole AI crew, into any MCP client (Claude Code, Claude Desktop, Cursor, Codex,
Gemini CLI and more) with the free local MCP server [bhaweshtibrewal-crew](https://github.com/bhaweshtibrewal/bhaweshtibrewal-crew).
It runs on your own machine and checks every file against the hub catalogue.

```bash
# this agent only
claude mcp add spreadsheet-automation-engineer -- npx -y bhaweshtibrewal-crew --only spreadsheet-automation-engineer-agent
# the whole crew
claude mcp add crew -- npx -y bhaweshtibrewal-crew
```

Setup lines for other clients are in the [MCP server README](https://github.com/bhaweshtibrewal/bhaweshtibrewal-crew#readme).

<details>
<summary><b>First run, how it works and the rules it follows</b></summary>

## First run

The skill works first and sets up later. It asks for the header row and where the records come from. After the first result it can
save your answers in `.crew/spreadsheet-automation-engineer-agent.md`, next to `.crew/profile.md` (shared by every crew member), when you agree. Say
"reconfigure" later to change them. No secrets are stored, only environment variable names.

## How it works

1. The skill is one folder: `skills/spreadsheet-automation-engineer-agent/SKILL.md`.
2. The agent loads it when a request matches the skill's description, or when it is asked for by name.
3. It follows the written workflow step by step and asks only for what is missing.
4. The skill is plain Markdown plus one Apps Script and one small standard-library Python script: no binary, no background process and no account.

## Rules it follows

From `SKILL.md`, word for word:

- Never write by column or row number. Never bring back what a person deleted.
- Something is missing or double: stop before the first write and say what to rename.
- Never work around a CAPTCHA or a one-time code. Respect the terms of the other app.
- One field has one owner. A column where people type is never overwritten.
- The user pastes, allows and starts the script. You have no access to the sheet and say so.
- No keys or passwords in the script. Sheets with personal data are shared by name, never "anyone with the link".
- Short, plain sentences.

</details>

<details>
<summary><b>When to use it and example prompts</b></summary>

## When to use it

The skill loads when a request looks like one of these:

- Sending form responses or tool events into a shared sheet.
- Syncing status between a system and a sheet in both directions.
- Fixing a sheet script that broke after someone edited the sheet.
- Asking whether a nightly download or login can be automated.
- Handing a scripted sheet over to a team.

## Example prompts

```text
Our support tool should log every incoming message as a row in the team's sheet, and the team updates the Status column
by hand. Build it so column moves, renames and deleted rows never break it.
```

</details>

<details>
<summary><b>What it does not do</b></summary>

## What the script does not do

The run above uses the stand-in for Google's services that the tests of this repo use. In your sheet, paste `edit_proof_sheet.js`, run
`rehearse()` and read the log: it makes an invented tab, does to it what people do and removes it again. Only then you switch it
on. It costs nothing and runs in your own Google account.

</details>

<details>
<summary><b>Use it with Claude, ChatGPT, Gemini, Codex, Cursor, GitHub Copilot and local agents</b></summary>

## Use it with

Spreadsheet Automation Engineer Agent is one folder in the open Agent Skills format (`skills/spreadsheet-automation-engineer-agent/SKILL.md`), so any agent that loads that format can use it as a skill. The routes below follow each tool's own docs. This repo's CI checks the format with the Agent Skills validator.

| Where | How to add it | Docs |
|---|---|---|
| Claude Code | Run `/plugin marketplace add bhaweshtibrewal/ai-agents` then `/plugin install spreadsheet-automation-engineer-agent@bhaweshtibrewal` or copy `skills/spreadsheet-automation-engineer-agent/` into `~/.claude/skills/` | [Skills](https://code.claude.com/docs/en/skills) |
| Claude apps (web, desktop, mobile) | Zip `skills/spreadsheet-automation-engineer-agent/` and upload it as a skill, with code execution on | [Using skills](https://support.claude.com/en/articles/12512180-using-skills-in-claude) |
| Claude API | Upload the folder with the Skills API (`/v1/skills`) | [Agent Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) |
| ChatGPT (Business, Enterprise, Healthcare and Edu) | Skills, then Add, then Upload from your computer | [Skills in ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt) |
| ChatGPT (other plans) | Add `SKILL.md` to a Project (or as a skill where your plan has them) and ask it to follow the file | n/a |
| Gemini app (web, Mac, mobile; 18 or over) | Upload `SKILL.md`, the folder or a `.zip` of it on the Skills page | [Skills for Gemini Apps](https://support.google.com/gemini/answer/17094296) |
| Codex (CLI, IDE extension, app) | Copy the folder into `.agents/skills/` in the repo or `~/.agents/skills/` | [Codex skills](https://learn.chatgpt.com/docs/build-skills) |
| Antigravity and Gemini CLI | Copy the folder into `.agents/skills/` in the workspace or `~/.agents/skills/` | [Antigravity skills](https://antigravity.google/docs/skills), [Gemini CLI skills](https://geminicli.com/docs/cli/skills/) |
| Cursor (now Grok Build) | Copy the folder into `.agents/skills/` or `~/.cursor/skills/` | [Skills](https://docs.grok.com/build/agents-window/skills) |
| GitHub Copilot (VS Code, CLI, cloud agent, JetBrains) | Copy the folder into `.github/skills/`, `.agents/skills/` or `~/.copilot/skills/` | [About agent skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills) |
| Windsurf (now Devin Desktop) | Copy the folder into `.agents/skills/` or `~/.agents/skills/` | [Skills](https://docs.devin.ai/desktop/cascade/skills) |
| OpenCode, goose and other local agents | Copy the folder into `.agents/skills/` or `~/.agents/skills/`; on a local model run `ollama launch opencode` | [OpenCode skills](https://opencode.ai/docs/skills/), [goose skills](https://goose-docs.ai/docs/guides/context-engineering/using-skills), [Ollama](https://docs.ollama.com/integrations) |
| Any other agent | Point it at `AGENTS.md`, or paste `SKILL.md` into its instructions | [AGENTS.md](https://agents.md) |

One copy into the shared `.agents/skills/` folder serves Codex, Antigravity, Gemini CLI, GitHub Copilot, Devin Desktop, OpenCode and goose:

```bash
git clone https://github.com/bhaweshtibrewal/spreadsheet-automation-engineer-agent
mkdir -p ~/.agents/skills && cp -R spreadsheet-automation-engineer-agent/skills/spreadsheet-automation-engineer-agent ~/.agents/skills/
```

Helper scripts run only where the agent can run code. The Gemini app and the Claude API give them no internet access.

</details>

<details>
<summary><b>FAQ</b></summary>

## FAQ

### What is Spreadsheet Automation Engineer Agent?

Spreadsheet Automation Engineer Agent is a free, open-source AI agent skill published as part of Bhawesh Tibrewal's AI Crew. It gives you a complete script for a Google Sheet that fills itself from a form or an export and keeps working when people sort, rename, move or delete.

### Is Spreadsheet Automation Engineer Agent a Claude skill?

Yes. Spreadsheet Automation Engineer Agent is a Claude skill in the open Agent Skills format: Claude Code, the Claude apps and the Claude API all load `SKILL.md` folders. It also installs as a Claude Code plugin from the crew marketplace.

### Does Spreadsheet Automation Engineer Agent work with ChatGPT and Gemini?

Yes. ChatGPT Business, Enterprise, Healthcare and Edu workspaces can upload it as a skill. The Gemini app (web, Mac and mobile, signed in, 18 or over) takes a `SKILL.md`, folder or `.zip` upload. On other ChatGPT plans, add `SKILL.md` to a Project (or as a skill where your plan has them) and ask it to follow the file. Every route is under [Use it with](#use-it-with).

### Does Spreadsheet Automation Engineer Agent work with Codex, Cursor, GitHub Copilot or Gemini CLI?

Yes. Each of them loads Agent Skills folders, per its own docs. Copy `skills/spreadsheet-automation-engineer-agent/` into `.agents/skills/` in your project, or into `~/.agents/skills/` for every project. Cursor is now called Grok Build, and Gemini CLI is being replaced by Antigravity, which reads the same folder. Any other coding agent can follow `AGENTS.md`.

### Can Spreadsheet Automation Engineer Agent run with a local model?

Yes, through a local agent that loads skills, such as OpenCode or goose. Copy the folder into `~/.agents/skills/`, then start the agent on a local model, for example with `ollama launch opencode`.

### How is Spreadsheet Automation Engineer Agent installed?

Run `npx skills add bhaweshtibrewal/spreadsheet-automation-engineer-agent`. The other routes are under [Install](#install): the Claude Code plugin marketplace, a manual copy or `AGENTS.md`.

### Is Spreadsheet Automation Engineer Agent free?

Yes. It is licensed under Apache-2.0, so it can be used, changed and shared, in commercial work too.

</details>

<details>
<summary><b>Every install route</b></summary>

## Install

### 1. From the crew marketplace (all agents)

```text
/plugin marketplace add bhaweshtibrewal/ai-agents
/plugin install spreadsheet-automation-engineer-agent@bhaweshtibrewal
```

### 2. From this repo alone

```text
/plugin marketplace add bhaweshtibrewal/spreadsheet-automation-engineer-agent
/plugin install spreadsheet-automation-engineer-agent@spreadsheet-automation-engineer-agent
```

### 3. `npx skills add`

```bash
npx skills add bhaweshtibrewal/spreadsheet-automation-engineer-agent
```

### 4. Manual copy

```bash
git clone https://github.com/bhaweshtibrewal/spreadsheet-automation-engineer-agent
cp -R spreadsheet-automation-engineer-agent/skills/spreadsheet-automation-engineer-agent ~/.claude/skills/
```

For one project only, copy into `<project>/.claude/skills/` instead.

### 5. Codex, Gemini CLI, Cursor, Copilot and other agents

Copy `skills/spreadsheet-automation-engineer-agent/` into `.agents/skills/` (one project) or `~/.agents/skills/` (all projects). The route for each
tool is under [Use it with](#use-it-with). An agent that does not load skills can follow `AGENTS.md`.

Installer commands change between versions. If one fails, check it against your tool's docs.

</details>

<details>
<summary><b>Repo layout and checks</b></summary>

## Repo layout

```text
skills/spreadsheet-automation-engineer-agent/SKILL.md  the workflow (Agent Skills format)
AGENTS.md                         the same workflow for other agents
skills/spreadsheet-automation-engineer-agent/references/   settings and limits, feasibility check, help tab, worked example
skills/spreadsheet-automation-engineer-agent/scripts/sheet_guard.py   header check and write plan
tests/                            plain-assert tests (python3 tests/run_all.py)
skills/spreadsheet-automation-engineer-agent/scripts/edit_proof_sheet.js   the complete Apps Script
tests/stand_in.js                 a stand-in for Google's sheet services (needs node)
tools/check_repo.py               lint: leaks, ids, contact details, house style
.claude-plugin/plugin.json        plugin manifest
.claude-plugin/marketplace.json   single-plugin marketplace
.github/workflows/check.yml       CI: lint, skill format check, gitleaks
CHANGELOG.md                      release notes
assets/                           header, demo and social preview images
llms.txt                          a short map of this repo for coding agents
CITATION.cff                      how to cite this repo
.github/repo-meta.json            GitHub description and topics
```

## Checking the repo

```bash
export CHECK_BANNED_WORDS=path/to/banned-words.txt   # your own private list, one word per line, never committed
python3 tools/check_repo.py --generic   # --generic: the video-study checks (post ids, view counts, captions) are off
gitleaks detect --source .
python3 tests/run_all.py   # the tests: standard library only, no network
python3 tests/run_all.py   # the tests: standard library only, no network
python3 tests/run_all.py   # the tests: standard library only, no network
pip install skills-ref && agentskills validate skills/spreadsheet-automation-engineer-agent   # the skills-ref package installs agentskills
```

In CI the word list comes from the `CHECK_BANNED_WORDS` repo secret (the words themselves, one per line) and the
allow list from the `CHECK_ALLOW_PATTERNS` repo secret (one pattern per line).

</details>

<details>
<summary><b>More</b></summary>

## What the scripts do not see

`edit_proof_sheet.js`: It does not see who changed a cell, or a record without an id. It is tested on a stand-in for Google's services,
so run `rehearse()` in your own sheet before `setUp()`. It is for Google Sheets, not for Excel.

`sheet_guard.py`: It sees your export, not the live sheet. It cannot see who removed a row.
Without `--state` it cannot tell a row a person deleted from one that was never written.

</details>

## Make this agent better

Did it get something wrong? You can help from your browser. No terminal and no setup.

- **Tell us what went wrong:** [open the form](https://github.com/bhaweshtibrewal/spreadsheet-automation-engineer-agent/issues/new?template=agent-got-it-wrong.yml&agent=Spreadsheet%20Automation%20Engineer%20Agent). It asks three things: what you asked, what came back and what you expected.
- **Fix the words yourself:** [open this agent's text](https://github.com/bhaweshtibrewal/spreadsheet-automation-engineer-agent/edit/main/skills/spreadsheet-automation-engineer-agent/SKILL.md), change it and press the green button. GitHub makes
  your own copy and the pull request.
- **Suggest an agent we do not have:** [open the form](https://github.com/bhaweshtibrewal/ai-agents/issues/new?template=request-an-agent.yml).

Every report gets an answer or a fix within 15 days. [How it works, in one page](https://github.com/bhaweshtibrewal/ai-agents/blob/main/CONTRIBUTING.md).

## About the maker

Built by **Bhawesh Tibrewal**, an AI entrepreneur helping the world adapt to AI. His ventures:

- **[Xtarvrse](https://xtarvrse.com)**: starts and runs AI companies, one for each problem people face with AI.
- **[Quayutec](https://quayutec.com)**: one room where AI agents, tools and people work together.
- **[Xtarwall](https://xtarwall.com)**: agentic security for everything you ship.

Want help getting more from this skill, or a version tuned to your team? Connect with Bhawesh on
[LinkedIn](https://www.linkedin.com/in/bhaweshtibrewal), [GitHub](https://github.com/bhaweshtibrewal) or
[bhaweshtibrewal.com](https://bhaweshtibrewal.com).

## Licence

Apache License 2.0. See `LICENSE` and `NOTICE`. To cite this repo, use `CITATION.cff`.

Spreadsheet Automation Engineer Agent, Copyright 2026 Bhawesh Tibrewal.

> **See every agent in Bhawesh Tibrewal's AI Crew:** [the crew hub](https://github.com/bhaweshtibrewal/ai-agents) · [the website with every agent](https://bhaweshtibrewal.com/ai-agents/)
