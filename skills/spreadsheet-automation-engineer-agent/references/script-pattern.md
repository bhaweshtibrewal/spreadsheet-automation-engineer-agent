# Settings, limits and other sources

The script is `scripts/edit_proof_sheet.js`. Copy it whole. Only the `SETTINGS` block at the top changes.

## Settings for a form

```js
const SETTINGS = {
  tab: 'Requests', key: 'Record ID',
  fillOnce: ['Received', 'Name', 'Email', 'Message'], keepFresh: [],
  from: 'form', form: { 'Your name': 'Name', 'What do you need?': 'Message' },
  formTime: 'Received', formEmail: 'Email',
  lookBackDays: 30, importTab: 'Import', memoryTab: '_written',
};
```

The form stays linked to its own response tab. The script fills a second tab, "Requests", where people work. Never let people
work in the response tab: a script and Google then write to the same rows. `formEmail` is `''` when the form does not collect
addresses.

## Settings for a pasted export

```js
const SETTINGS = {
  tab: 'Orders', key: 'Order',
  fillOnce: ['Name', 'Address'], keepFresh: ['Status', 'Paid'],
  from: 'tab', form: {}, formTime: '', formEmail: '',
  lookBackDays: 30, importTab: 'Import', memoryTab: '_written',
};
```

Paste the new export over the old one in "Import" and run `run`. Records that are not in the export are left alone.

## Limits, read on 31 December 2026

From Google's [quota page](https://developers.google.com/apps-script/guides/services/quotas). A free account first, Google
Workspace second.

| Limit | Free | Workspace | What it means here |
|---|---|---|---|
| One run | 6 minutes | 6 minutes | The script writes neighbours together. Some thousand records fit, not a hundred thousand |
| All triggers in a day | 90 minutes | 6 hours | Every 6 hours is far below. Every minute is not a good idea |
| Mail recipients in a day | 100 | 1,500 | It mails only you, once a day for the same message |
| One script property | 9 KB | 9 KB | Why the ids are in a hidden tab. A list in a property breaks after some hundred ids |

- A trigger [runs as the person who made it](https://developers.google.com/apps-script/guides/triggers/installable), even when a
  colleague sets it off. That person leaves, the sheet stops. Let the account that stays run `setUp`.
- Changes by a script do not start a trigger. A chain of two scripts needs the clock.

## Another source

Write one function that gives a list of records, for example `{ 'Order': 'A17', 'Status': 'paid' }`, and call it in `run()` where
`fromForm_` is called. All the rest stays. An API key goes into Project settings > Script properties, never into the code.
A report by email: read the attachment with `GmailApp` in the same function and nothing else.

## Two-way sync

Give each column one owner. The sheet owns what people type, the other system owns what it works out. Send only the columns
that the sheet owns back, and stamp the time in a column of its own. Two owners for one column means that one of them loses
work every night.

## When it stops

| Message | What happened | Do |
|---|---|---|
| "These columns are missing" | A header was renamed before `setUp` tagged it, or the column was deleted | Name it back, run `setUp` |
| "more than once" | Somebody copied a column | Rename the copy |
| "The hidden tab was deleted" | Somebody tidied up | File > Version history. Do not make a new one: deleted rows would return |
| "looks like 0007" | An import lost the zeros at the start | Decide if it is the same record. Correct the import |
| "not in the form any more" | A question was reworded | Change the left side in `SETTINGS.form` |

## Text stays text

`00123` becomes 123 and `ABC-7` can become a date when a script writes them as they are. The script sets the id column to plain
text first. If your export already lost the zeros, the fault is in the program that opened the CSV before you.
