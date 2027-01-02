#!/usr/bin/env python3
"""Prototype edit-proof sheet writes from CSV exports. Standard library only.

  sheet_guard.py check SHEET.csv --require "Col A,Col B"
  sheet_guard.py plan SHEET.csv INCOMING.csv --key "Record ID" [--state written.json]
  sheet_guard.py done SHEET-AFTER.csv INCOMING.csv --key "Record ID" --state written.json

check: finds required columns by header (case and spaces ignored). Missing or double ones stop the run.
plan:  for each incoming record, update when its key is in the sheet, append when never written,
       skip when it was written before and is now gone (a person deleted it) and check when a key differs only by
       letter case or zeros at the start (a spreadsheet turns 00123 into 123) or is in the sheet more than once.
done:  run it on a fresh export after the plan was carried out. It adds the incoming keys that are now in the sheet to
       the state file. A plan alone never counts a planned row as written. The state file only ever gains keys.

Exit codes: 0 fine, 1 when a column is missing or double, a record needs a look or a planned row is not in the sheet,
2 when a file could not be read or holds no rows.
It does NOT see: the live sheet (only your export of it), or who removed a row. Without --state it cannot tell a row
a person deleted from one that was never written. It writes nothing but the state file.
"""
import argparse
import collections
import csv
import io
import json
import os
import pathlib
import re
import sys
import unicodedata


class Missing(Exception):
    pass


def norm(s):
    return re.sub(r"\s+", " ", str(s)).strip().lower()


def show(text, most=300):
    """Text from a file, safe on a screen: one line, no control codes, no hidden characters, not endless."""
    flat = "".join(c for c in " ".join(str(text).split()) if unicodedata.category(c) not in ("Cc", "Cf"))
    return flat[:most]


def resolve(header, required, tags=None):
    """Return {required name: column index}. tags maps a required name to a fallback index from hidden metadata."""
    out, missing, double = {}, [], []
    for name in required:
        at = [i for i, h in enumerate(header) if norm(h) == norm(name)]
        if len(at) == 1:
            out[name] = at[0]
        elif tags and name in tags and tags[name] < len(header):
            out[name] = tags[name]
        else:
            (double if at else missing).append(name)
    if missing:
        raise Missing("stop before writing. Rename these headers back: " + ", ".join(missing))
    if double:
        raise Missing("stop before writing. These headers are there more than once: " + ", ".join(double))
    return out


def loose(key):
    """What is left of a key when a spreadsheet has changed it: no zeros at the start, one letter case."""
    return key.strip().lower().lstrip("0")


TWICE = re.compile(r"is in the sheet \d+ times")  # the key is there, a person decides which row is the right one


def plan(sheet_rows, incoming, key, written):
    if not sheet_rows:
        raise Missing("sheet export is empty")
    k = resolve(sheet_rows[0], [key])[key]
    keys = [r[k].strip() for r in sheet_rows[1:] if len(r) > k and r[k].strip()]
    present, times = set(keys), collections.Counter(keys)
    changed = {loose(x) for x in present}
    near = {loose(x): (x, "was written before") for x in written}
    near.update({loose(x): (x, "is in the sheet") for x in present})
    names = {norm(h): h for rec in incoming for h in rec if h is not None}
    if incoming and norm(key) not in names:
        raise Missing(f"stop before writing. The incoming file has no column {key}")
    actions = []
    for rec in incoming:
        kv = (rec.get(names[norm(key)]) or "").strip()
        if not kv:
            actions.append(("reject", kv, "no key"))
        elif times[kv] > 1:
            actions.append(("check", kv, f"is in the sheet {times[kv]} times"))
        elif kv in present:
            actions.append(("update", kv, ""))
        elif kv in written and loose(kv) not in changed:  # 123 in the sheet can be 00123 from before
            actions.append(("skip", kv, "deleted by a person"))
        elif loose(kv) in near:
            other, where = near[loose(kv)]
            actions.append(("check", kv, f"{other} {where}: only zeros at the start or letter case differ"))
        else:
            actions.append(("append", kv, ""))
            present.add(kv)  # the same record again in this file is an update, not a second row
            near[loose(kv)] = (kv, "is in this file too")
    return actions


def read_text(path):
    """The text of a file saved as UTF-8 (with or without a mark, as Excel does) or as UTF-16 with a mark."""
    with open(path, "rb") as fh:
        raw = fh.read()
    return raw.decode("utf-16" if raw[:2] in (b"\xff\xfe", b"\xfe\xff") else "utf-8-sig")


def read_rows(path):
    rows = [r for r in csv.reader(io.StringIO(read_text(path), newline="")) if any(c.strip() for c in r)]
    if not rows:
        raise ValueError(f"{path} is empty, so nothing was checked")
    return rows


def read_incoming(path, key):
    header, *rows = read_rows(path)
    resolve(header, [key])
    if not rows:
        raise ValueError(f"{path} has a header but no records, so nothing was planned")
    return [dict(zip(header, r)) for r in rows]


def read_state(path):
    if not path.exists():
        print(f"note: {path} does not exist yet, so a row a person deleted cannot be told from a new one", file=sys.stderr)
        return set()
    data = json.loads(read_text(path))
    if not isinstance(data, list):
        raise ValueError(f"{path} must be a list of keys")
    return {str(x).strip() for x in data}


def save_state(path, written):
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(sorted(written)) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def run(a):
    if a.cmd == "check":
        required = [c.strip() for c in a.require.split(",") if c.strip()]
        if not required:
            raise ValueError("--require names no column, so nothing was checked")
        cols = resolve(read_rows(a.sheet)[0], required)
        print("ok: " + ", ".join(f"{n} -> column {i + 1}" for n, i in cols.items()))
        return 0
    state = pathlib.Path(a.state) if a.state else None
    before = read_state(state) if state else set()
    acts = plan(read_rows(a.sheet), read_incoming(a.incoming, a.key), a.key, before)
    now = before | {kv for act, kv, why in acts if act == "update" or TWICE.fullmatch(why)} - {kv for act, kv, _ in acts if act == "append"}
    if state and now != before:
        save_state(state, now)
    if a.cmd == "done":
        double = [(kv, why) for _, kv, why in acts if TWICE.fullmatch(why)]
        for kv, why in dict.fromkeys(double):
            print(f"look\t{show(kv)}\t{why}")
        lost = [(act, kv, why) for act, kv, why in acts if act in ("append", "check", "reject") and not TWICE.fullmatch(why)]
        for act, kv, why in lost:
            print(f"not in the sheet\t{show(kv)}\t{show(why)}".rstrip())
        print(f"{len(now - before)} key(s) added to {state}, {len(lost)} incoming record(s) not in the sheet")
        return 1 if lost or double else 0
    for act, kv, why in acts:
        print(f"{act}\t{show(kv)}\t{show(why)}".rstrip())
    return 1 if any(act in ("reject", "check") for act, _, _ in acts) else 0


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter, allow_abbrev=False)
    sub = p.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check", allow_abbrev=False)
    c.add_argument("sheet")
    c.add_argument("--require", required=True)
    for name in ("plan", "done"):
        q = sub.add_parser(name, allow_abbrev=False)
        q.add_argument("sheet")
        q.add_argument("incoming")
        q.add_argument("--key", required=True)
        q.add_argument("--state", required=name == "done")
    try:
        return run(p.parse_args(argv))
    except Missing as e:
        print(f"sheet_guard: {e}", file=sys.stderr)
        return 1
    except (OSError, ValueError, csv.Error) as e:
        print(f"error: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
