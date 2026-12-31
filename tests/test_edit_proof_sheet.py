"""Runs the Apps Script against a stand-in for Google's sheet services. Needs node; without it the test says so and is not counted as proof."""
import pathlib
import shutil
import subprocess

HERE = pathlib.Path(__file__).resolve().parent


def test_the_script_survives_every_edit_on_the_stand_in():
    node = shutil.which("node")
    if not node:
        print("NOT RUN: node is not installed, so edit_proof_sheet.js was not tested here")
        return
    r = subprocess.run([node, str(HERE / "stand_in.js")], capture_output=True, text=True, timeout=60)
    assert r.returncode == 0 and "0 failed" in r.stdout, r.stdout + r.stderr
