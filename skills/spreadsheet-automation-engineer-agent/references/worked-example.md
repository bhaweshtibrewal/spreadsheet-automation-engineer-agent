# Worked example: requests from a form at Company A

Invented company, invented people. A founder has a Google Form "Ask for a quote" and works through the answers in the response
tab, together with a helper. Twice a row came back after they deleted it, and once all messages were in the wrong column.

## What the founder gave

Headers of the new tab: Record ID, Received, Name, Email, Message, Done. Questions in the form: "Your name", "Your question".
Answer to the one question: "We correct names by hand."

## What came back

The script with this block, and the steps to paste it:

```js
const SETTINGS = {
  tab: 'Requests', key: 'Record ID',
  fillOnce: ['Received', 'Name', 'Email', 'Message'], keepFresh: [],
  from: 'form', form: { 'Your name': 'Name', 'Your question': 'Message' },
  formTime: 'Received', formEmail: 'Email',
  lookBackDays: 30, importTab: 'Import', memoryTab: '_written',
};
```

"Done" is not in it: the script does not know that column and never writes there.

## The rehearsal

This log was captured on the stand-in for Google's services that the tests of this repo use (`node tests/stand_in.js show`). In
the user's sheet the same function makes the same list with Google's own services.

```text
ok    three new records arrive
ok    0007 stays 0007 and does not become 7
ok    an answer that starts with = stays text
ok    the same run again changes nothing
ok    a new column at the front
ok    a column moved
ok    headers renamed: found by the hidden tag
ok    rows sorted: the note is still beside its row
ok    a correction by a person stays
ok    a deleted row stays deleted
ok    7 against 0007 asks a person
ok    one record twice in one batch is one row
ok    a second column with the same name stops it
ok    and nothing was written
All 14 edits survived.
```

## The next weeks

- The helper renamed "Message" to "What they want". Nothing happened: the hidden tag found it.
- A request was deleted because it was spam. The next run said "0 added, 0 changed, 1 left out because a person deleted them".
- Somebody copied the column "Name". The script wrote nothing and sent one mail: "These columns are there more than once: Name.
  Rename one. Nothing was written." After the rename the next run caught up two requests.
- One answer began with `=IMPORTXML(`. It is in the sheet as text. As a formula it could have sent the content of other cells to a
  stranger.

## What was not promised

The founder also wanted the invoices from an accounting site every night. Its login has a CAPTCHA. The answer: no. The site can
send a report by email each Monday, and that can be read.
