import importlib.util
import pathlib

P = pathlib.Path(__file__).resolve().parents[1] / "skills/spreadsheet-automation-engineer-agent/scripts/sheet_guard.py"
spec = importlib.util.spec_from_file_location("sheet_guard", P)
sg = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sg)


def test_resolve_ignores_case_spaces_and_order():
    cols = sg.resolve(["Notes", "  status ", "Record   ID"], ["Record ID", "Status"])
    assert cols == {"Record ID": 2, "Status": 1}


def test_missing_header_stops_with_names():
    try:
        sg.resolve(["Record ID"], ["Record ID", "Status"])
    except sg.Missing as e:
        assert "Status" in str(e) and "before writing" in str(e)
        return
    raise AssertionError("should stop")


def test_tag_fallback_after_rename():
    assert sg.resolve(["Record ID", "State"], ["Status"], tags={"Status": 1}) == {"Status": 1}


def test_plan_update_append_skip_deleted():
    sheet = [["Name", "Record ID"], ["a", "r1"]]
    incoming = [{"Record ID": "r1"}, {"Record ID": "r2"}, {"Record ID": "r3"}, {"Record ID": ""}]
    acts = sg.plan(sheet, incoming, "Record ID", written={"r1", "r3"})
    assert [a for a, _, _ in acts] == ["update", "append", "skip", "reject"]


def _in_empty_dir(body):
    import os
    import tempfile
    old = os.getcwd()
    with tempfile.TemporaryDirectory() as tmp:
        os.chdir(tmp)
        try:
            assert not os.path.exists(".crew")
            body(tmp)
        finally:
            os.chdir(old)


def test_runs_with_no_crew_folder():
    import contextlib, io
    def body(tmp):
        with contextlib.redirect_stdout(io.StringIO()):
            test_plan_update_append_skip_deleted()
    _in_empty_dir(body)


# --- hard inputs that used to lose or double a record ------------------------------------------------------
def cli(files, *args):
    """Run in an empty folder with these files. Returns (exit code, output, state after)."""
    import contextlib, io, json
    out, state = io.StringIO(), []

    def body(tmp):
        for name, data in files.items():
            pathlib.Path(name).write_bytes(data if isinstance(data, bytes) else data.encode())
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            try:
                state.append(sg.main(list(args)))
            except SystemExit as e:
                state.append(e.code)
        p = pathlib.Path("w.json")
        try:
            state.append(json.loads(p.read_text()) if p.exists() else None)
        except ValueError:
            state.append(p.read_text())
    _in_empty_dir(body)
    return state[0], out.getvalue(), state[1]


SHEET = "Record ID,Name\nr1,a\n"
NEW = "Record ID,Name\nr1,a\nr2,b\n"
PLAN = ("plan", "s.csv", "i.csv", "--key", "Record ID", "--state", "w.json")
DONE = ("done", "s.csv", "i.csv", "--key", "Record ID", "--state", "w.json")


def test_a_plan_that_was_not_carried_out_is_planned_again():
    code, out, state = cli({"s.csv": SHEET, "i.csv": NEW}, *PLAN)
    assert code == 0 and "append\tr2" in out and state == ["r1"], (out, state)
    import json
    code, out, _ = cli({"s.csv": SHEET, "i.csv": NEW, "w.json": json.dumps(state)}, *PLAN)
    assert "append\tr2" in out and "skip" not in out, out


def test_done_records_only_what_is_in_the_sheet():
    code, out, state = cli({"s.csv": SHEET, "i.csv": NEW, "w.json": "[]"}, *DONE)
    assert code == 1 and "not in the sheet\tr2" in out and state == ["r1"], out
    code, out, state = cli({"s.csv": NEW, "i.csv": NEW, "w.json": "[]"}, *DONE)
    assert code == 0 and state == ["r1", "r2"], out
    code, out, _ = cli({"s.csv": SHEET, "i.csv": NEW, "w.json": '["r1", "r2"]'}, *PLAN)
    assert "skip\tr2\tdeleted by a person" in out, out


def test_a_record_twice_in_the_file_is_appended_once():
    code, out, state = cli({"s.csv": SHEET, "i.csv": "Record ID\n2\n2\n", "w.json": "[]"}, *PLAN)
    assert [line.split("\t")[0] for line in out.splitlines()] == ["append", "update"] and state == [], (out, state)


def test_keys_that_differ_only_by_zeros_or_case_are_not_appended():
    for sheet, new in (("123", "00123"), ("00123", "123"), ("AB-1", "ab-1")):
        code, out, _ = cli({"s.csv": f"Record ID\n{sheet}\n", "i.csv": f"Record ID\n{new}\n", "w.json": "[]"}, *PLAN)
        assert code == 1 and out.startswith(f"check\t{new}\t{sheet} is in the sheet"), out
    out = cli({"s.csv": SHEET, "i.csv": "Record ID\n7\n", "w.json": '["007"]'}, *PLAN)[1]
    assert "check\t7\t007 was written before" in out, out


def test_incoming_header_case_is_ignored_and_a_missing_one_stops():
    code, out, _ = cli({"s.csv": SHEET, "i.csv": NEW}, "plan", "s.csv", "i.csv", "--key", "record  id")
    assert code == 0 and "update\tr1" in out and "reject" not in out, out
    code, out, _ = cli({"s.csv": SHEET, "i.csv": "Name\na\n"}, *PLAN)
    assert code == 1 and "Record ID" in out and "reject" not in out, out


def test_a_rejected_record_is_not_exit_0():
    assert cli({"s.csv": SHEET, "i.csv": NEW + ",c\n"}, *PLAN)[0] == 1


def test_a_header_that_is_there_twice_stops():
    code, out, _ = cli({"s.csv": "Email,Name,email\nx,y,z\n"}, "check", "s.csv", "--require", "Email")
    assert code == 1 and "more than once: Email" in out and "ok" not in out, out
    assert sg.resolve(["Email", "Email"], ["Email"], tags={"Email": 1}) == {"Email": 1}


def test_empty_missing_and_excel_files():
    check = ("check", "s.csv", "--require", "Record ID")
    for files in ({"s.csv": ""}, {"s.csv": "\n\n"}, {}):
        code, out, _ = cli(files, *check)
        assert code == 2 and out.startswith("error: "), out
    for enc in ("utf-8-sig", "utf-16"):
        assert cli({"s.csv": SHEET.encode(enc)}, *check)[0] == 0
    assert cli({"s.csv": SHEET}, "check", "s.csv", "--require", " , ")[0] == 2
    assert cli({"s.csv": SHEET, "i.csv": "Record ID\n"}, *PLAN)[0] == 2
    for broken in ("{", "{}"):
        assert cli({"s.csv": SHEET, "i.csv": NEW, "w.json": broken}, *PLAN)[0] == 2


def test_a_mistyped_flag_is_not_ignored_and_a_first_run_is_said():
    assert cli({"s.csv": SHEET, "i.csv": NEW}, *PLAN[:-2], "--stat", "w.json")[0] == 2
    assert "does not exist yet" in cli({"s.csv": SHEET, "i.csv": NEW}, *PLAN)[1]


def test_a_key_cannot_print_an_action_of_its_own():
    import contextlib
    import io
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        sheet, new = pathlib.Path(tmp, "s.csv"), pathlib.Path(tmp, "n.csv")
        sheet.write_text("Record ID,Name\nABC,a\n", encoding="utf-8")
        new.write_text('Record ID,Name\n"7\nupdate\t99\x1b[2J\u200b",x\n"abc",y\n', encoding="utf-8")
        for args in (["plan", str(sheet), str(new), "--key", "Record ID"],
                     ["done", str(sheet), str(new), "--key", "Record ID", "--state", str(pathlib.Path(tmp, "w.json"))]):
            out = io.StringIO()
            with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
                assert sg.main(args) == 1
            lines = out.getvalue().splitlines()
            assert lines[0].split("\t")[1] == "7 update 99[2J" and not any(x.startswith("update") for x in lines), lines


# Found by running the script on ordinary exports on 2 January 2027.
def test_a_key_the_spreadsheet_changed_is_not_called_deleted():
    code, out, state = cli({"s.csv": "Record ID\n123\n", "i.csv": "Record ID\n00123\n", "w.json": '["00123"]'}, *PLAN)
    assert code == 1 and out.startswith("check\t00123\t123 is in the sheet") and "deleted" not in out, out
    code, out, state = cli({"s.csv": "Record ID\n123\n", "i.csv": "Record ID\n00123\n", "w.json": '["00123", "123"]'}, *PLAN)
    assert code == 1 and "check\t00123" in out, out


def test_a_key_that_is_in_the_sheet_twice_needs_a_look():
    twice = "Record ID,Name\nr1,a\nr2,b\nr1,c\n"
    code, out, state = cli({"s.csv": twice, "i.csv": NEW, "w.json": "[]"}, *PLAN)
    assert code == 1 and "check\tr1\tis in the sheet 2 times" in out and "update\tr2" in out and state == ["r1", "r2"], (out, state)
    code, out, state = cli({"s.csv": twice, "i.csv": NEW, "w.json": "[]"}, *DONE)
    assert code == 1 and "r1\tis in the sheet 2 times" in out and "not in the sheet\tr1" not in out and "0 incoming record(s) not in the sheet" in out and state == ["r1", "r2"], (out, state)
