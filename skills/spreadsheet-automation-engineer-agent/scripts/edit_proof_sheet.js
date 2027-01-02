/**
 * A Google Sheet that keeps working when people edit it. Paste it into Extensions > Apps Script of your sheet.
 *
 * It copies records into one tab: from a Google Form, or from a tab where you paste an export. It finds columns by name (and by
 * a hidden tag when somebody renames one), rows by their id, and it never brings back a row that a person deleted.
 *
 * 1. Fill in SETTINGS.   2. Run rehearse() and read the log.   3. Run setUp() once.   After that it works by itself.
 *
 * It does NOT see who changed a cell, people typing in the same second as the script or a record without an id.
 * It writes only to the columns named below, to its own hidden tab and, in rehearse(), to a tab it makes and removes itself.
 */
const SETTINGS = {
  tab: 'Records',              // the tab people work in
  key: 'Record ID',            // the id of one record. For a form this script fills it
  fillOnce: ['Received', 'Name', 'Email', 'Message'], // written when the row is new. A correction by a person stays
  keepFresh: [],               // written again on every run. People should not type here
  from: 'form',                // 'form' or 'tab'
  form: {                      // the question in the form : the column in the sheet
    'Your name': 'Name',
    'Your question': 'Message',
  },
  formTime: 'Received',        // column for the time of the answer, '' for none
  formEmail: 'Email',          // column for the address, when the form collects it, '' for none
  lookBackDays: 30,            // answers of the last days are looked at again, so a missed one is caught up
  importTab: 'Import',         // for from: 'tab'
  memoryTab: '_written',       // hidden. Every id that was ever written. Do not delete it
};

// ---- what you run ----

/** Run once. Tags the columns, makes the memory, warns people who type in the script's columns, starts the triggers. */
function setUp() {
  const ss = SpreadsheetApp.getActive();
  const sheet = tab_(ss, SETTINGS.tab);
  const cols = columns_(sheet, names_(SETTINGS));
  Object.keys(cols).forEach((name) => tag_(sheet, cols[name], name));
  memory_(ss, SETTINGS.memoryTab, keysIn_(sheet, cols[SETTINGS.key]));
  [SETTINGS.key].concat(SETTINGS.keepFresh).forEach((name) => {
    const a1 = letter_(cols[name]) + ':' + letter_(cols[name]);
    sheet.getRange(a1).protect().setWarningOnly(true).setDescription('Filled by the script: ' + name);
  });
  const on = ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'run');
  if (!on.length) {
    if (SETTINGS.from === 'form') ScriptApp.newTrigger('run').forSpreadsheet(ss).onFormSubmit().create();
    ScriptApp.newTrigger('run').timeBased().everyHours(6).create(); // catches what a failed run missed
  }
  Logger.log('Ready. ' + run());
}

/** The triggers call this. You can run it by hand at any time: running it twice changes nothing. */
function run() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return 'Another run is still working. Nothing done.';
  try {
    const ss = SpreadsheetApp.getActive();
    const sheet = tab_(ss, SETTINGS.tab);
    const records = SETTINGS.from === 'form' ? fromForm_(ss) : fromTab_(ss);
    const cols = columns_(sheet, names_(SETTINGS));
    const report = sync_(sheet, memory_(ss, SETTINGS.memoryTab, keysIn_(sheet, cols[SETTINGS.key])), records, SETTINGS);
    const text = say_(report);
    if (report.look.length) tell_('Please look at ' + report.look.length + ' records', report.look.join('\n'));
    Logger.log(text);
    return text;
  } catch (err) {
    tell_('The sheet script stopped', err.message);
    throw err; // so that Google lists it as failed too
  } finally {
    lock.releaseLock();
  }
}

/** Makes a tab with invented rows, does to it what people do, checks the result and removes the tab again. */
function rehearse() {
  const ss = SpreadsheetApp.getActive();
  const name = '_rehearsal', mem = '_rehearsal_written';
  if (ss.getSheetByName(name) || ss.getSheetByName(mem)) throw new Error('Remove the tabs ' + name + ' and ' + mem + ' first.');
  const S = { key: 'Record ID', fillOnce: ['Name'], keepFresh: ['Status'] };
  const rec = (id, who, status) => ({ 'Record ID': id, Name: who, Status: status });
  const sheet = ss.insertSheet(name);
  const log = [];
  let bad = 0;
  const check = (what, ok) => { log.push((ok ? 'ok    ' : 'WRONG ') + what); if (!ok) bad++; };
  const go = (list) => { SpreadsheetApp.flush(); return sync_(sheet, memory_(ss, mem, []), list, S); };
  const at = (id, col) => {
    const c = columns_(sheet, ['Record ID', col]);
    const row = sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getValues().find((r) => String(r[c['Record ID'] - 1]) === id);
    return row ? row[c[col] - 1] : undefined;
  };
  const stops = (list) => { try { go(list); return ''; } catch (e) { return e.message; } };
  try {
    sheet.getRange(1, 1, 1, 4).setValues([['Record ID', 'Name', 'Status', 'My notes']]);
    let c = columns_(sheet, ['Record ID', 'Name', 'Status']);
    Object.keys(c).forEach((n) => tag_(sheet, c[n], n));
    let r = go([rec('0007', 'Ann Example', 'new'), rec('0008', 'Ben Sample', 'new'), rec('0009', '=1+1', 'new')]);
    check('three new records arrive', r.added === 3);
    check('0007 stays 0007 and does not become 7', at('0007', 'Name') === 'Ann Example');
    check('an answer that starts with = stays text', at('0009', 'Name') === '=1+1');
    r = go([rec('0007', 'Ann Example', 'new'), rec('0008', 'Ben Sample', 'new')]);
    check('the same run again changes nothing', r.added === 0 && r.changed === 0);
    sheet.getRange(2, 4).setValue('call her');
    sheet.insertColumnBefore(1);
    go([rec('0007', 'Ann Example', 'paid')]);
    check('a new column at the front', at('0007', 'Status') === 'paid' && at('0007', 'My notes') === 'call her');
    c = columns_(sheet, ['Status', 'Record ID']);
    sheet.moveColumns(sheet.getRange(letter_(c.Status) + ':' + letter_(c.Status)), c['Record ID']);
    go([rec('0008', 'Ben Sample', 'paid')]);
    check('a column moved', at('0008', 'Status') === 'paid');
    c = columns_(sheet, ['Name']);
    sheet.getRange(1, c.Name).setValue('Customer');
    sheet.getRange(1, columns_(sheet, ['Status']).Status).setValue('State');
    go([rec('0008', 'Ben Sample', 'sent')]);
    check('headers renamed: found by the hidden tag', at('0008', 'Status') === 'sent');
    c = columns_(sheet, ['Record ID', 'Name', 'Status']);
    sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).sort({ column: c['Record ID'], ascending: false });
    go([rec('0007', 'Ann Example', 'sent')]);
    check('rows sorted: the note is still beside its row', at('0007', 'Status') === 'sent' && at('0007', 'My notes') === 'call her' && at('0009', 'Status') === 'new');
    const rowOf = (id) => sheet.getRange(1, c['Record ID'], sheet.getLastRow(), 1).getValues().findIndex((v) => String(v[0]) === id) + 1;
    sheet.getRange(rowOf('0008'), c.Name).setValue('Ben B. Sample');
    go([rec('0008', 'Ben Sample', 'sent')]);
    check('a correction by a person stays', at('0008', 'Name') === 'Ben B. Sample');
    sheet.deleteRow(rowOf('0009'));
    r = go([rec('0009', '=1+1', 'new')]);
    check('a deleted row stays deleted', r.gone === 1 && at('0009', 'Name') === undefined);
    r = go([rec('7', 'Ann Example', 'sent')]);
    check('7 against 0007 asks a person', r.look.length === 1 && r.added === 0);
    r = go([rec('0010', 'Eva Muster', 'new'), rec('0010', 'Eva Muster', 'paid')]);
    check('one record twice in one batch is one row', r.added === 1 && at('0010', 'Status') === 'paid');
    sheet.getRange(1, sheet.getLastColumn() + 1).setValue('Record ID');
    check('a second column with the same name stops it', /more than once/.test(stops([rec('0011', 'x', 'new')])));
    check('and nothing was written', at_(sheet, '0011') === 0);
  } finally {
    ss.deleteSheet(sheet);
    const m = ss.getSheetByName(mem);
    if (m) ss.deleteSheet(m);
    PropertiesService.getScriptProperties().deleteProperty('made:' + mem);
  }
  const text = log.join('\n') + '\n' + (bad ? bad + ' of ' + log.length + ' WRONG. Do not run setUp().' : 'All ' + log.length + ' edits survived.');
  Logger.log(text);
  if (bad) throw new Error(text);
  return text;
}

// ---- how it works ----

function norm_(s) { return String(s).trim().toLowerCase().replace(/\s+/g, ' '); }
function loose_(s) { return norm_(s).replace(/^0+(?=.)/, ''); }
function names_(S) { return [S.key].concat(S.fillOnce, S.keepFresh); }

function letter_(n) {
  let s = '';
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function tab_(ss, name) {
  const sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error('The tab "' + name + '" is missing. Name it back. Nothing was written.');
  return sheet;
}

/** {name: column number}. By header first, by hidden tag second. Missing or double: stop before anything is written. */
function columns_(sheet, names) {
  const head = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0].map(norm_);
  const out = {}, missing = [], twice = [];
  names.forEach((name) => {
    const at = head.reduce((list, h, i) => (h === norm_(name) ? list.concat(i + 1) : list), []);
    if (at.length === 1) { out[name] = at[0]; return; }
    if (at.length > 1) { twice.push(name); return; }
    const tags = sheet.createDeveloperMetadataFinder().withKey('col:' + norm_(name)).find()
      .map((m) => m.getLocation().getColumn()).filter(Boolean).map((r) => r.getColumn());
    if (tags.length === 1) out[name] = tags[0]; else missing.push(name);
  });
  if (twice.length) throw new Error('These columns are there more than once: ' + twice.join(', ') + '. Rename one. Nothing was written.');
  if (missing.length) throw new Error('These columns are missing: ' + missing.join(', ') + '. Name them back. Nothing was written.');
  const used = Object.keys(out).map((n) => out[n]);
  if (new Set(used).size < used.length) throw new Error('Two names point at one column. Name the columns back. Nothing was written.');
  return out;
}

function tag_(sheet, col, name) {
  const key = 'col:' + norm_(name);
  sheet.createDeveloperMetadataFinder().withKey(key).find().forEach((m) => m.remove());
  sheet.getRange(letter_(col) + ':' + letter_(col)).addDeveloperMetadata(key, name);
}

function keysIn_(sheet, col) {
  const last = sheet.getLastRow();
  return last < 2 ? [] : sheet.getRange(2, col, last - 1, 1).getValues().map((r) => String(r[0]).trim()).filter(Boolean);
}

/** The ids ever written, in a hidden tab: a script property holds only 9 KB. If the tab is gone, stop: deleted rows would return. */
function memory_(ss, name, present) {
  const props = PropertiesService.getScriptProperties();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    if (props.getProperty('made:' + name)) {
      throw new Error('The hidden tab "' + name + '" was deleted. Bring it back from File > Version history. Without it, deleted rows would return. Nothing was written.');
    }
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1).setValue('Ids written by the script. Do not delete.');
    sheet.hideSheet();
    props.setProperty('made:' + name, 'yes');
  }
  const known = new Set(keysIn_(sheet, 1));
  const add = (keys) => {
    const fresh = Array.from(new Set(keys)).filter((k) => !known.has(k));
    if (!fresh.length) return;
    put_(sheet, sheet.getLastRow() + 1, 1, fresh.map((k) => [k]), true);
    fresh.forEach((k) => known.add(k));
  };
  add(present);
  return { known, add };
}

/** Write one column of values. Text that starts with = or + gets an apostrophe, so an answer in a form never runs as a formula.
 * A number with a 0 in front or more than 15 digits gets a plain text cell: Sheets would drop the 0 of a phone number or round the end. */
function put_(sheet, row, col, values, asText) {
  const need = row + values.length - 1;
  if (need > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), need - sheet.getMaxRows());
  const range = sheet.getRange(row, col, values.length, 1);
  if (asText) range.setNumberFormat('@');
  else values.forEach((r, i) => { if (typeof r[0] === 'string' && /^(0\d+|\d{16,})$/.test(r[0])) sheet.getRange(row + i, col, 1, 1).setNumberFormat('@'); });
  range.setValues(values.map((r) => [typeof r[0] === 'string' && /^[=+]/.test(r[0]) ? "'" + r[0] : r[0]]));
}

function same_(a, b) {
  const v = (x) => (Object.prototype.toString.call(x) === '[object Date]' ? x.getTime() : String(x === null || x === undefined ? '' : x));
  return v(a) === v(b);
}

function sync_(sheet, memory, records, S) {
  const cols = columns_(sheet, names_(S));
  const last = sheet.getLastRow(), width = sheet.getLastColumn();
  const grid = last > 1 ? sheet.getRange(2, 1, last - 1, width).getValues() : [];
  const rowOf = new Map(), twice = new Set(), near = new Map();
  let lastKeyed = 1;
  grid.forEach((r, i) => {
    const k = String(r[cols[S.key] - 1]).trim();
    if (!k) return;
    if (rowOf.has(k)) twice.add(k);
    rowOf.set(k, i + 2);
    near.set(loose_(k), k);
    lastKeyed = i + 2;
  });
  memory.known.forEach((k) => { if (!near.has(loose_(k))) near.set(loose_(k), k); });
  const report = { added: 0, changed: 0, gone: 0, look: [] }, fresh = new Map(), changes = {};
  records.forEach((rec, i) => {
    const k = String(rec[S.key] === undefined || rec[S.key] === null ? '' : rec[S.key]).trim();
    if (!k) { report.look.push('record ' + (i + 1) + ' has no ' + S.key); return; }
    if (twice.has(k)) { report.look.push(k + ' is in the sheet more than once'); return; }
    if (rowOf.has(k)) {
      const row = rowOf.get(k);
      S.keepFresh.forEach((name) => {
        if (rec[name] !== undefined) (changes[name] = changes[name] || new Map()).set(row, rec[name]);
      });
    } else if (memory.known.has(k) && !(near.get(loose_(k)) !== k && rowOf.has(near.get(loose_(k))))) report.gone++;
    else if (near.has(loose_(k)) && near.get(loose_(k)) !== k) report.look.push(k + ' looks like ' + near.get(loose_(k)) + '. The same record?');
    else fresh.set(k, Object.assign({}, fresh.get(k), rec));
  });
  const touched = new Set();
  Object.keys(changes).forEach((name) => {
    const col = cols[name];
    const todo = Array.from(changes[name]).filter(([row, v]) => !same_(grid[row - 2][col - 1], v)).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < todo.length;) { // neighbours go in one write
      let j = i + 1;
      while (j < todo.length && todo[j][0] === todo[j - 1][0] + 1) j++;
      put_(sheet, todo[i][0], col, todo.slice(i, j).map((t) => [t[1]]));
      i = j;
    }
    todo.forEach((t) => touched.add(t[0]));
  });
  report.changed = touched.size;
  if (fresh.size) {
    const list = Array.from(fresh.entries());
    // tick boxes and formulas filled down make a sheet look full to row 1000: go below the last id if those rows are really empty
    let start = lastKeyed + 1;
    const n = Math.min(list.length, last - lastKeyed);
    if (n > 0) {
      const v = sheet.getRange(start, 1, n, width).getValues(), f = sheet.getRange(start, 1, n, width).getFormulas();
      if (v.some((r, y) => r.some((x, c) => x !== '' && x !== false && !f[y][c]))) start = last + 1;
    }
    names_(S).filter((name) => name !== S.key).forEach((name) => {
      if (list.some(([, rec]) => rec[name] !== undefined)) put_(sheet, start, cols[name], list.map(([, rec]) => [rec[name] === undefined ? '' : rec[name]]));
    });
    put_(sheet, start, cols[S.key], list.map(([k]) => [k]), true);
    report.added = list.length;
  }
  SpreadsheetApp.flush();
  const now = new Set(keysIn_(sheet, cols[S.key])); // only ids that are really there count as written
  memory.add(records.map((r) => String(r[S.key] === undefined || r[S.key] === null ? '' : r[S.key]).trim()).filter((k) => k && now.has(k)));
  return report;
}

function at_(sheet, id) {
  return sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getValues().filter((r) => r.some((x) => String(x) === id)).length;
}

function fromForm_(ss) {
  const url = ss.getSheets().map((s) => s.getFormUrl()).find(Boolean);
  if (!url) throw new Error('No form is linked to this sheet. In the form: Responses > Link to Sheets.');
  const form = FormApp.openByUrl(url);
  const titles = form.getItems().map((i) => norm_(i.getTitle()));
  const lost = Object.keys(SETTINGS.form).filter((q) => titles.indexOf(norm_(q)) < 0);
  if (lost.length) throw new Error('These questions are not in the form any more: ' + lost.join(', ') + '. Change SETTINGS.form. Nothing was written.');
  const since = new Date(Date.now() - SETTINGS.lookBackDays * 864e5);
  return form.getResponses(since).map((r) => {
    const rec = {};
    rec[SETTINGS.key] = r.getId();
    if (SETTINGS.formTime) rec[SETTINGS.formTime] = r.getTimestamp();
    if (SETTINGS.formEmail) rec[SETTINGS.formEmail] = r.getRespondentEmail() || '';
    const said = {};
    r.getItemResponses().forEach((a) => { said[norm_(a.getItem().getTitle())] = [].concat(a.getResponse()).join(', '); });
    Object.keys(SETTINGS.form).forEach((q) => { rec[SETTINGS.form[q]] = said[norm_(q)] || ''; });
    return rec;
  });
}

function fromTab_(ss) {
  const rows = tab_(ss, SETTINGS.importTab).getDataRange().getValues();
  const names = names_(SETTINGS), head = rows[0].map(norm_);
  if (head.indexOf(norm_(SETTINGS.key)) < 0) throw new Error('The tab "' + SETTINGS.importTab + '" has no column ' + SETTINGS.key + '. Nothing was written.');
  const lost = names.filter((n) => head.indexOf(norm_(n)) < 0), twice = names.filter((n) => head.indexOf(norm_(n)) !== head.lastIndexOf(norm_(n)));
  if (lost.length) throw new Error('The tab "' + SETTINGS.importTab + '" has no column ' + lost.join(', ') + '. Name it back, or take it out of SETTINGS. Nothing was written.');
  if (twice.length) throw new Error('The tab "' + SETTINGS.importTab + '" has these columns more than once: ' + twice.join(', ') + '. Rename one. Nothing was written.');
  return rows.slice(1).filter((r) => r.some((x) => x !== '')).map((r) => {
    const rec = {};
    names.forEach((n) => { const i = head.indexOf(norm_(n)); if (i >= 0) rec[n] = r[i]; });
    return rec;
  });
}

function say_(r) {
  return r.added + ' added, ' + r.changed + ' changed, ' + r.gone + ' left out because a person deleted them, ' + r.look.length + ' to look at.';
}

/** One mail a day for the same message. The free quota is 100 recipients a day. */
function tell_(subject, text) {
  const props = PropertiesService.getScriptProperties();
  const mark = new Date().toISOString().slice(0, 10) + subject + text.slice(0, 200);
  if (props.getProperty('told') === mark) return;
  props.setProperty('told', mark);
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), subject + ': ' + SpreadsheetApp.getActive().getName(), text);
}
