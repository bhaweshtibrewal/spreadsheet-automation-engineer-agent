#!/usr/bin/env python3
"""Prototype edit-proof sheet writes from CSV exports. Standard library only.

  sheet_guard.py check SHEET.csv --require "Col A,Col B"
  sheet_guard.py plan SHEET.csv INCOMING.csv --key "Record ID" [--state written.json]

check: finds required columns by header (case and spaces ignored). Missing ones stop with what to rename back.
plan:  for each incoming record, update when its key is in the sheet, append when never written,
       skip when it was written before and is now gone (a person deleted it).
"""
import csv
import json
import pathlib
import re
import sys


class Missing(Exception):
    pass


def norm(s):
    return re.sub(r"\s+", " ", str(s)).strip().lower()


def resolve(header, required, tags=None):
    """Return {required name: column index}. tags maps a required name to a fallback index from hidden metadata."""
    idx = {norm(h): i for i, h in enumerate(header)}
    out, missing = {}, []
    for name in required:
        if norm(name) in idx:
            out[name] = idx[norm(name)]
        elif tags and name in tags and tags[name] < len(header):
            out[name] = tags[name]
        else:
            missing.append(name)
    if missing:
        raise Missing("stop before writing. Rename these headers back: " + ", ".join(missing))
    return out


def plan(sheet_rows, incoming, key, written):
    if not sheet_rows:
        raise Missing("sheet export is empty")
    k = resolve(sheet_rows[0], [key])[key]
    present = {r[k].strip() for r in sheet_rows[1:] if len(r) > k and r[k].strip()}
    actions = []
    for rec in incoming:
        kv = (rec.get(key) or "").strip()
        if not kv:
            actions.append(("reject", kv, "no key"))
        elif kv in present:
            actions.append(("update", kv, ""))
        elif kv in written:
            actions.append(("skip", kv, "deleted by a person"))
        else:
            actions.append(("append", kv, ""))
    return actions


def read_rows(path):
    with open(path, newline="", encoding="utf-8") as fh:
        return list(csv.reader(fh))


def main(argv):
    try:
        if len(argv) >= 4 and argv[0] == "check" and argv[2] == "--require":
            cols = resolve(read_rows(argv[1])[0], [c.strip() for c in argv[3].split(",") if c.strip()])
            print("ok: " + ", ".join(f"{n} -> column {i + 1}" for n, i in cols.items()))
            return 0
        if len(argv) >= 5 and argv[0] == "plan" and argv[3] == "--key":
            state = pathlib.Path(argv[argv.index("--state") + 1]) if "--state" in argv else None
            written = set(json.loads(state.read_text(encoding="utf-8"))) if state and state.exists() else set()
            with open(argv[2], newline="", encoding="utf-8") as fh:
                incoming = list(csv.DictReader(fh))
            acts = plan(read_rows(argv[1]), incoming, argv[4], written)
            for a, kv, why in acts:
                print(f"{a}\t{kv}\t{why}".rstrip())
            if state:
                written |= {kv for a, kv, _ in acts if a in ("append", "update")}
                state.write_text(json.dumps(sorted(written)) + "\n", encoding="utf-8")
            return 0
    except Missing as e:
        print(f"sheet_guard: {e}", file=sys.stderr)
        return 1
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
