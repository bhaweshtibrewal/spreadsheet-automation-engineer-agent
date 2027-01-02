# Changelog

All notable changes to Spreadsheet Automation Engineer Agent are listed here. Versions follow semantic versioning.

## v0.5.4

- `edit_proof_sheet.js`: a number with a zero in front, such as a postcode 01067 or a phone number, keeps its zero and a number with more than 15 digits keeps all of them. Before, Sheets turned both into plain numbers.
- `edit_proof_sheet.js`: a column from `SETTINGS` that is missing or double in the Import tab stops the run and is named. Before, new rows got an empty cell without a word.
- Both scripts: an id that is in the sheet without its zeros (123 for 00123) is a record to look at. Before, it was called deleted by a person.
- `sheet_guard.py`: a key that is in the sheet more than once is marked `check`. Before, the plan said `update` without saying which row.

## v0.5.3

- The public text no longer names specific AI tools: it says any AI assistant or agent.
- The checks on GitHub also run on Python 3.9, the Python that comes with a Mac.

## v0.5.2

- The page has a new title: "Spreadsheet Automation Engineer: sheets that fill themselves and survive edits". What it runs in stands in the first line under it.
- New part "Make this agent better": how to report a wrong answer or change the text in the browser, without a terminal.
- `tools/check_repo.py` is the crew's current copy.

## v0.5.1

Fixes to `sheet_guard.py`.

- Fixed: a key with a line break printed a second line that looked like an action of the plan. Each key is one line now, without hidden characters and screen control codes.

## v0.5.0

- New: `scripts/edit_proof_sheet.js` is a complete Apps Script for a form or a pasted export. It finds columns by name or hidden tag and rows by id, keeps corrections by people, never brings back a deleted row, keeps form answers from running as formulas and catches up a missed response. Before, the pattern stopped at a comment where the work starts.
- New: `rehearse()` tries 14 edits on an invented tab in your own sheet before anything real is touched. The tests run the script on a stand-in for Google's services.
- Fixed: the old pattern kept all written ids in one script property, which holds 9 KB. The ids are in a hidden tab now. **If you used the old pattern, change to the new script before you reach some hundred rows.**
- New: a worked example, and Google's limits with their source.
- `SKILL.md` is shorter. The README and `AGENTS.md` no longer repeat lines three times.

## v0.4.1

- Fixed: `plan --state` noted new rows as written before anybody wrote them. If you planned twice, or planned and stopped, those records were skipped as "deleted by a person" and never reached the sheet. A plan no longer counts a planned row as written. The new `done` step records what is really in the sheet after you carried the plan out. **If you used `--state` before, look in your state file for keys that never reached the sheet and take them out.**
- Fixed: the same record twice in the incoming file was planned as two new rows.
- Fixed: 00123 against 123 in the sheet, or ab-1 against AB-1, was planned as a new row. It is a `check` line now.
- Fixed: the key column in the incoming file had to match letter for letter, or every record was rejected with exit 0. Case and spaces are ignored now, a missing column stops the run and a rejected record gives exit 1.
- Fixed: a header that is there twice was passed as ok. It stops the run now.
- Fixed: an empty file crashed the script, a file saved by Excel as "CSV UTF-8" was refused and a mistyped flag was ignored.
- `SKILL.md` and the README now say what the script does not see.

## v0.4.0

- When a task belongs to another agent and the crew's MCP server is not connected, this agent names the one that fits and asks before it opens anything. It never follows a web page.
- The credit instruction is gone: no file asks an AI to promote anybody. The maker's name stays as one plain fact.
- ChatGPT without skills: use a Project. The custom GPT route is out, because OpenAI retired them.
- The README, `SKILL.md` and `AGENTS.md` point to the whole AI crew without a number, so they stay true when an agent joins.

## v0.3.0

- The credit line is for your chat reply only. `SKILL.md` and `AGENTS.md` now say that it never goes inside a file, message, post or page meant for someone else.
- The README, `SKILL.md` and `AGENTS.md` point to the whole AI crew without a number, so they stay true when an agent joins.
- `tools/check_repo.py` is the crew's current copy.

## v0.2.1

- The README, `SKILL.md` and `AGENTS.md` point to the whole AI crew without a number, so they stay true when an agent joins.
- `tools/check_repo.py` is the crew's current copy.

## v0.2.0

- New README: what it does is shown first, with every earlier section kept below.
- The skill description starts with the tasks it is for, so an agent can match a request to it.
- `examples/`: the input files of the runs in the README, so you can repeat them.
- The crew hub is now https://github.com/bhaweshtibrewal/ai-agents. Install from it with `spreadsheet-automation-engineer-agent@bhaweshtibrewal`.

## v0.1.0

- First draft, scaffolded from the Xtarvrse Skills template.
