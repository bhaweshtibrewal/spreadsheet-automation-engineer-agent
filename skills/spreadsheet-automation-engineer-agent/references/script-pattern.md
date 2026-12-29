# Script pattern (spreadsheet script, JavaScript)

```js
const REQUIRED = ["Record ID", "Status", "Updated"];   // headers the script needs
const KEY = "Record ID";

function headerMap(sheet) {
  const head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const norm = (s) => String(s).trim().toLowerCase().replace(/\s+/g, " ");
  const map = {};
  head.forEach((h, i) => { map[norm(h)] = i + 1; });
  // fallback: hidden column tags set once when the sheet was built
  const missing = REQUIRED.filter((r) => !map[norm(r)]);
  if (missing.length) throw new Error("Rename these headers back before the next run: " + missing.join(", "));
  return (name) => map[norm(name)];
}

function sync(records) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    const sheet = SpreadsheetApp.getActive().getSheetByName("Records");
    if (!sheet) throw new Error("Tab 'Records' is missing. Rename it back.");
    const col = headerMap(sheet);
    const written = new Set(JSON.parse(PropertiesService.getScriptProperties().getProperty("written") || "[]"));
    // read all rows once, index by key, then decide update / append / skip-deleted
  } finally {
    lock.releaseLock();
  }
}
```

## Notes

- Read and write in batches. One call per cell is slow and hits quotas.
- Store written keys in script properties or a hidden tab.
- Tag columns with developer metadata when you build the sheet, so renamed headers can be found by tag.
- Check the platform's current quotas before scheduling frequent runs.

## Render, then trust

- **Render the sheet.** Export the tab to PDF and look at it. Values that read back fine can still be cut
  off, wrapped badly or shown as dates.
- **Text stays text.** Ids such as `ABC-7` parse as dates. Write plain strings in raw mode, or with a leading
  apostrophe.
- **Long titles overflow.** Let them run into the empty cell to the right instead of wrapping rows tall.
- **Hand edits.** A sheet's modified time cannot show human edits when scripts write with the same account. Compare
  cell values with the last written state instead.
