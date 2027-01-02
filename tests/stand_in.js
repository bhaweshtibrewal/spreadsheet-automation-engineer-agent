// A small stand-in for Google's sheet services, so that edit_proof_sheet.js can be tested without an account.
// It copies the traits that break scripts: 00123 turns into 123, = starts a formula, tags move with their column.
const fs = require('fs'), vm = require('vm'), path = require('path');

function parse(v, format) {
  if (typeof v !== 'string') return { v };
  if (v[0] === "'") return { v: v.slice(1) };
  if (format === '@') return { v };
  if (v[0] === '=') return { v: '#RUN', f: v };
  if (v.trim() !== '' && !isNaN(v)) return { v: Number(v) };
  return { v };
}
class Range {
  constructor(s, r, c, h, w, whole) { Object.assign(this, { s, r, c, h, w, whole }); if (r < 1 || c < 1 || h < 1 || w < 1) throw new Error('The range must have at least one cell'); if (!whole && r + h - 1 > s.max) throw new Error('out of bounds'); }
  each(fn) { const out = []; for (let y = 0; y < this.h; y++) { const row = []; for (let x = 0; x < this.w; x++) row.push(fn(this.s.cell(this.r + y, this.c + x), y, x)); out.push(row); } return out; }
  getValues() { return this.each((c) => (c.v === undefined ? '' : c.v)); }
  getFormulas() { return this.each((c) => c.f || ''); }
  setValues(v) { if (v.length !== this.h || v.some((r) => r.length !== this.w)) throw new Error('size'); this.s.writes++; this.each((c, y, x) => { const p = parse(v[y][x], c.n); c.v = p.v; c.f = p.f; }); return this; }
  setValue(v) { return this.setValues([[v]]); }
  setNumberFormat(n) { this.each((c) => { c.n = n; }); return this; }
  getColumn() { return this.c; }
  protect() { const p = { setWarningOnly: () => p, setDescription: () => p }; return p; }
  addDeveloperMetadata(key, value) { if (!this.whole) throw new Error('only whole columns'); this.s.tags.push({ key, value, col: this.c }); return this; }
  sort({ column, ascending }) { const rows = this.s.g.splice(this.r - 1, this.h); rows.sort((a, b) => (String((a[column - 1] || {}).v) < String((b[column - 1] || {}).v) ? -1 : 1) * (ascending ? 1 : -1)); this.s.g.splice(this.r - 1, 0, ...rows); }
}
class Sheet {
  constructor(name) { this.name = name; this.g = []; this.tags = []; this.max = 20; this.writes = 0; this.form = null; }
  cell(r, c) { while (this.g.length < r) this.g.push([]); const row = this.g[r - 1]; while (row.length < c) row.push({}); return row[c - 1]; }
  full(c) { return c && ((c.v !== undefined && c.v !== '') || c.f); }
  getLastRow() { for (let r = this.g.length; r > 0; r--) if (this.g[r - 1].some((c) => this.full(c))) return r; return 0; }
  getLastColumn() { return Math.max(0, ...this.g.map((row) => { for (let c = row.length; c > 0; c--) if (this.full(row[c - 1])) return c; return 0; })); }
  getMaxRows() { return this.max; }
  insertRowsAfter(at, n) { this.max += n; }
  getRange(r, c, h = 1, w = 1) {
    if (typeof r === 'string') { const n = [...r.split(':')[0]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0); return new Range(this, 1, n, Math.max(1, this.g.length), 1, true); }
    return new Range(this, r, c, h, w);
  }
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
  insertColumnBefore(c) { this.g.forEach((row) => row.splice(c - 1, 0, {})); this.tags.forEach((t) => { if (t.col >= c) t.col++; }); }
  moveColumns(range, to) {
    const from = range.c, target = to > from ? to - 1 : to;
    const width = Math.max(...this.g.map((r) => r.length)); this.g.forEach((r) => { while (r.length < width) r.push({}); r.splice(target - 1, 0, r.splice(from - 1, 1)[0]); });
    const order = Array.from({ length: width }, (_, i) => i + 1); order.splice(target - 1, 0, order.splice(from - 1, 1)[0]);
    this.tags.forEach((t) => { t.col = order.indexOf(t.col) + 1; });
  }
  deleteRow(r) { this.g.splice(r - 1, 1); }
  hideSheet() { this.hidden = true; }
  getFormUrl() { return this.form; }
  createDeveloperMetadataFinder() { let k; const f = { withKey: (x) => { k = x; return f; }, find: () => this.tags.filter((t) => t.key === k).map((t) => ({ getLocation: () => ({ getColumn: () => this.getRange(String.fromCharCode(64 + t.col) + ':' + String.fromCharCode(64 + t.col)) }), remove: () => { this.tags = this.tags.filter((x) => x !== t); } })) }; return f; }
}
function world(settings) {
  const sheets = [], props = {}, mails = [], triggers = [], answers = [];
  const ss = { getName: () => 'Test', getSheets: () => sheets, getSheetByName: (n) => sheets.find((s) => s.name === n) || null, insertSheet: (n) => { const s = new Sheet(n); sheets.push(s); return s; }, deleteSheet: (s) => { sheets.splice(sheets.indexOf(s), 1); } };
  const questions = ['Your name', 'Your question'];
  const item = (t) => ({ getTitle: () => t });
  const trig = (kind) => { const t = { forSpreadsheet: () => t, onFormSubmit: () => { kind.k = 'form'; return t; }, timeBased: () => t, everyHours: () => { kind.k = 'time'; return t; }, create: () => { triggers.push(kind); } }; return t; };
  const env = {
    console, Logger: { log: () => {} }, SpreadsheetApp: { getActive: () => ss, flush: () => {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { if (v.length > 9216) throw new Error('Argument too large'); props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) }, MailApp: { sendEmail: (to, s, t) => mails.push([s, t]) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner' }) },
    ScriptApp: { getProjectTriggers: () => triggers.map((t) => ({ getHandlerFunction: () => t.f })), newTrigger: (f) => trig({ f }) },
    FormApp: { openByUrl: () => ({ getItems: () => questions.map(item), getResponses: (since) => answers.filter((a) => a.t >= since).map((a) => ({ getId: () => a.id, getTimestamp: () => a.t, getRespondentEmail: () => a.mail, getItemResponses: () => Object.keys(a.said).map((q) => ({ getItem: () => item(q), getResponse: () => a.said[q] })) })) }) },
  };
  vm.createContext(env);
  const file = path.join(__dirname, '../skills/spreadsheet-automation-engineer-agent/scripts/edit_proof_sheet.js');
  vm.runInContext(fs.readFileSync(file, 'utf8') + '\nObject.assign(SETTINGS, ' + JSON.stringify(settings || {}) + ');', env, { filename: file });
  return { env, ss, sheets, props, mails, triggers, answers, questions, Sheet };
}

const tests = {
  a_script_that_forgets_what_it_wrote_fails_the_rehearsal() {
    const w = world(); vm.runInContext('memory_ = () => ({ known: new Set(), add() {} })', w.env);
    throws(() => w.env.rehearse(), /WRONG. Do not run setUp/);
  },
  rehearse() { const w = world(); const t = w.env.rehearse(); if (process.argv[2] === 'show') console.log(t); ok(/All \d+ edits survived/.test(t) && !/WRONG/.test(t), t); ok(w.sheets.length === 0, 'the rehearsal cleans up'); },
  form_to_sheet() {
    const w = world(), s = w.ss.insertSheet('Records'); s.form = 'x';
    s.getRange(1, 1, 1, 6).setValues([['Record ID', 'Received', 'Name', 'Email', 'Message', 'Done']]);
    const now = new Date();
    w.answers.push({ id: 'r1', t: now, mail: 'a', said: { 'Your name': 'Ann', 'Your question': '=IMPORTXML("x")' } });
    w.env.setUp();
    ok(w.triggers.map((t) => t.k).join() === 'form,time', 'two triggers');
    w.env.setUp();
    ok(w.triggers.length === 2, 'set up twice makes no double trigger');
    ok(s.cell(2, 5).v === '=IMPORTXML("x")' && !s.cell(2, 5).f, 'an answer never runs as a formula');
    w.answers.push({ id: 'r2', t: now, mail: '', said: { 'Your name': ['B', 'C'] } }, { id: 'old', t: new Date(0), mail: '', said: {} });
    ok(/^1 added/.test(w.env.run()) && s.cell(3, 3).v === 'B, C' && s.cell(3, 5).v === '', 'the missed one is caught up');
    s.deleteRow(2);
    ok(/^0 added, 0 changed, 1 left out/.test(w.env.run()) && s.getLastRow() === 2, 'deleted stays deleted');
    w.questions[0] = 'Full name';
    throws(() => w.env.run(), /not in the form any more: Your name/);
    throws(() => w.env.run(), /not in the form/);
    ok(w.mails.length === 1, 'one mail a day for the same stop');
  },
  tab_to_sheet_with_tick_boxes_and_more_rows_than_the_grid() {
    const w = world({ from: 'tab', key: 'Order', fillOnce: ['Name'], keepFresh: ['Status'] });
    const s = w.ss.insertSheet('Records'), i = w.ss.insertSheet('Import');
    s.getRange(1, 1, 1, 4).setValues([['Order', 'Name', 'Status', 'Shipped']]);
    for (let r = 2; r <= 15; r++) s.getRange(r, 4).setValue(false);
    const rows = [['order ', 'NAME', 'status']]; for (let k = 1; k <= 40; k++) rows.push(['A' + k, 'N' + k, 'new']);
    i.max = 60; i.getRange(1, 1, 41, 3).setValues(rows);
    ok(/^40 added/.test(w.env.run()), 'added'); ok(s.cell(2, 1).v === 'A1' && s.cell(2, 4).v === false, 'starts under the header, not under the tick boxes');
    ok(s.cell(41, 1).v === 'A40', 'the grid grew');
    const before = s.writes; i.getRange(3, 3, 2, 1).setValues([['sent'], ['sent']]);
    ok(/^0 added, 2 changed/.test(w.env.run()) && s.writes - before === 1, 'two neighbours are one write');
  },
  a_note_without_an_id_is_never_given_to_a_new_record() {
    const w = world({ from: 'tab', key: 'Order', fillOnce: ['Name'], keepFresh: [] });
    const s = w.ss.insertSheet('Records'), i = w.ss.insertSheet('Import');
    s.getRange(1, 1, 1, 3).setValues([['Order', 'Name', 'Note']]); s.getRange(3, 3).setValue('my own line');
    i.getRange(1, 1, 3, 2).setValues([['Order', 'Name'], ['A1', 'x'], ['A2', 'y']]);
    w.env.run(); ok(s.cell(4, 1).v === 'A1' && s.cell(3, 1).v === undefined, 'goes below the note');
  },
  more_ids_than_a_property_can_hold() {
    const w = world(), m = w.env.memory_(w.ss, '_m', []); m.add(Array.from({ length: 3000 }, (_, k) => 'id-' + k));
    ok(w.env.memory_(w.ss, '_m', []).known.size === 3000, 'all are kept');
  },
  a_lost_memory_stops_the_run() {
    const w = world({ from: 'tab', key: 'Order', fillOnce: ['Name'], keepFresh: [] });
    const s = w.ss.insertSheet('Records'), i = w.ss.insertSheet('Import');
    s.getRange(1, 1, 1, 2).setValues([['Order', 'Name']]); i.getRange(1, 1, 2, 2).setValues([['Order', 'Name'], ['A1', 'x']]);
    w.env.run(); w.ss.deleteSheet(w.ss.getSheetByName('_written')); throws(() => w.env.run(), /Version history/);
  },
  missing_tab_and_column_write_nothing() {
    const w = world({ from: 'tab', key: 'Order', fillOnce: ['Name'], keepFresh: [] });
    throws(() => w.env.run(), /tab "Records" is missing/);
    const s = w.ss.insertSheet('Records'), i = w.ss.insertSheet('Import');
    s.getRange(1, 1, 1, 2).setValues([['Order', 'Who']]); i.getRange(1, 1, 2, 2).setValues([['Order', 'Name'], ['A1', 'x']]);
    throws(() => w.env.run(), /missing: Name/); ok(s.getLastRow() === 1, 'nothing written');
  },
  // Found on 2 January 2027.
  a_phone_number_keeps_its_zero_and_a_long_number_its_digits() {
    const w = world({ from: 'form' }), s = w.ss.insertSheet('Records'); s.form = 'x';
    s.getRange(1, 1, 1, 5).setValues([['Record ID', 'Received', 'Name', 'Email', 'Message']]);
    w.answers.push({ id: 'r1', t: new Date(), mail: 'a', said: { 'Your name': '01067', 'Your question': '987'.repeat(6) } },
      { id: 'r2', t: new Date(), mail: 'a', said: { 'Your name': '0.5', 'Your question': '42' } });
    w.env.run();
    ok(s.cell(2, 3).v === '01067' && s.cell(2, 5).v === '987'.repeat(6), 'kept: ' + s.cell(2, 3).v + ' ' + s.cell(2, 5).v);
    ok(s.cell(3, 3).v === 0.5 && s.cell(3, 5).v === 42, 'other numbers stay numbers');
  },
  a_number_kept_as_text_is_written_as_it_is_with_no_apostrophe() {
    const w = world({ from: 'tab', key: 'Order', fillOnce: ['Name'], keepFresh: [] });
    const s = w.ss.insertSheet('Records'), i = w.ss.insertSheet('Import'), sent = [];
    s.getRange(1, 1, 1, 2).setValues([['Order', 'Name']]); i.getRange(1, 1, 2, 2).setValues([['Order', 'Name'], ["'0007", "'01067"]]);
    const real = s.getRange.bind(s);
    s.getRange = (...a) => { const r = real(...a), set = r.setValues.bind(r); r.setValues = (v) => { sent.push(...v.map((x) => x[0])); return set(v); }; return r; };
    w.env.run();
    ok(sent.includes('0007') && sent.includes('01067') && !sent.some((v) => String(v)[0] === "'"), 'sent: ' + JSON.stringify(sent));
    ok(s.cell(2, 1).v === '0007' && s.cell(2, 2).v === '01067' && s.cell(2, 2).n === '@', 'kept');
  },
  an_id_that_lost_its_zeros_in_the_sheet_is_not_called_deleted() {
    const w = world({ from: 'tab', key: 'Order', fillOnce: ['Name'], keepFresh: [] });
    const s = w.ss.insertSheet('Records'), i = w.ss.insertSheet('Import');
    s.getRange(1, 1, 1, 2).setValues([['Order', 'Name']]); i.getRange(1, 1, 2, 2).setValues([['Order', 'Name'], ["'0007", 'x']]);
    w.env.run(); ok(s.cell(2, 1).v === '0007', 'written');
    s.cell(2, 1).v = 7; s.cell(2, 1).n = '0';
    const text = w.env.run(); ok(/0 left out because a person deleted them, 1 to look at/.test(text), text);
  },
  a_column_that_is_missing_or_double_in_the_import_stops_the_run() {
    const w = world({ from: 'tab', key: 'Order', fillOnce: ['Name'], keepFresh: ['Status'] });
    const s = w.ss.insertSheet('Records'), i = w.ss.insertSheet('Import');
    s.getRange(1, 1, 1, 3).setValues([['Order', 'Name', 'Status']]);
    i.getRange(1, 1, 2, 3).setValues([['Order', 'Name', 'State'], ['A1', 'x', 'paid']]);
    throws(() => w.env.run(), /"Import" has no column Status/); ok(s.getLastRow() === 1, 'nothing written');
    i.getRange(1, 3, 1, 2).setValues([['Status', 'status']]);
    throws(() => w.env.run(), /more than once: Status/); ok(s.getLastRow() === 1, 'nothing written');
  },
  letters() { const w = world(); ok([1, 26, 27, 702, 703].map(w.env.letter_).join() === 'A,Z,AA,ZZ,AAA', 'letters'); },
};
function ok(x, what) { if (!x) throw new Error('failed: ' + what); }
function throws(fn, re) { try { fn(); } catch (e) { ok(re.test(e.message), e.message); return; } throw new Error('did not stop: ' + re); }
let bad = 0;
for (const name of Object.keys(tests)) { try { tests[name](); } catch (e) { bad++; console.log('FAIL ' + name + ': ' + e.stack.split('\n').slice(0, 3).join(' | ')); } }
console.log(Object.keys(tests).length - bad + ' passed, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
