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
