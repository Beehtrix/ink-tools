"""device_build.py over a fake checkout and a fake runner: no npm, git or tablet (#310)."""
from __future__ import annotations

import contextlib
import importlib.machinery
import importlib.util
import io
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import device_build  # noqa: E402
import gates  # noqa: E402

CONFIG = {"pluginID": "fake0plugin0id00", "versionName": "0.1.0 beta 2", "versionCode": "7", "pluginKey": "Fake"}


class FakeRunner:
    """Answers git, npm and inkctl as a clean checkout on origin/main would, and records each call."""

    def __init__(self, folder: pathlib.Path, dirty: str = "", on_main: bool = True, build_ok: bool = True, packaged: dict | None = None, rearm_ok: bool = True, rearm_lost: int = 0):
        self.folder, self.dirty, self.on_main, self.build_ok, self.rearm_ok = folder, dirty, on_main, build_ok, rearm_ok
        self.rearm_lost = rearm_lost
        self.packaged = CONFIG if packaged is None else packaged
        self.calls: list[list[str]] = []

    def __call__(self, words, **_):
        self.calls.append(list(words))
        answer = lambda code=0, out="": subprocess.CompletedProcess(words, code, out, "")  # noqa: E731
        if words[0] == "git":
            verb = words[3]
            if verb == "status":
                return answer(out=self.dirty)
            if verb == "merge-base":
                return answer(0 if self.on_main else 1)
            return answer(out="abc1234\n")
        if words[:3] == ["npm", "run", "build"]:
            if not self.build_ok:
                return answer(1)
            outputs = self.folder / "build" / "outputs"
            outputs.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(outputs / "Fake.snplg", "w") as archive:
                archive.writestr("PluginConfig.json", json.dumps(self.packaged))
            return answer()
        if words[1:4] == ["ink", "record", "start"]:
            if self.rearm_lost:
                self.rearm_lost -= 1
                return answer(4)
            return answer(0 if self.rearm_ok else 1)
        return answer()


class DeviceBuildTest(unittest.TestCase):
    def setUp(self):
        self.root = pathlib.Path(tempfile.mkdtemp()).resolve()
        self.addCleanup(shutil.rmtree, self.root)
        self.folder = self.root / "plugins" / "fake"
        self.folder.mkdir(parents=True)
        (self.folder / "PluginConfig.json").write_text(json.dumps(CONFIG), encoding="utf-8")
        (self.folder / "package.json").write_text(json.dumps({"name": "Fake", "version": "0.1.0-beta.2"}), encoding="utf-8")
        (self.root / "apps" / "ink-tools-helper").mkdir(parents=True)

    def run_script(self, runner, *words):
        err, out = io.StringIO(), io.StringIO()
        with contextlib.redirect_stderr(err), contextlib.redirect_stdout(out):
            code = device_build.main(list(words), run=runner, root=self.root, recording_folder=self.root / "pen-recording")
        return code, out.getvalue(), err.getvalue()

    def test_names_the_copy_by_commit_and_keeps_the_version(self):
        code, out, _ = self.run_script(FakeRunner(self.folder), "plugins/fake")
        target = self.folder / "build" / "outputs" / "Fake-0.1.0-beta.2-main-abc1234.snplg"
        self.assertEqual(code, 0)
        self.assertIn(f"built: {target} (0.1.0 beta 2, code 7, abc1234)", out)
        self.assertEqual(device_build.identity(device_build.packaged_config(target)), device_build.identity(CONFIG))

    def test_install_hands_the_file_to_inkctl_as_a_same_version_update(self):
        runner = FakeRunner(self.folder)
        self.assertEqual(self.run_script(runner, "plugins/fake", "--install")[0], 0)
        target = self.folder / "build" / "outputs" / "Fake-0.1.0-beta.2-main-abc1234.snplg"
        self.assertEqual(runner.calls[-1], [str(device_build.INKCTL), "plugin", "install", str(target), "--same-version", "--overwrite"])

    def test_an_install_turns_a_noted_pen_recorder_on_again_and_says_so(self):
        (self.root / "pen-recording").mkdir()
        (self.root / "pen-recording" / "smart-pen").write_text("1\n", encoding="utf-8")
        runner = FakeRunner(self.folder)
        code, out, _ = self.run_script(runner, "plugins/fake", "--install")
        self.assertEqual(code, 0)
        self.assertEqual(runner.calls[-1], [str(device_build.INKCTL), "ink", "record", "start", "--plugin", "smart-pen", "--timeout", device_build.REARM_TIMEOUT])
        self.assertIn("turned smart-pen's pen recorder off", out)
        self.assertIn("smart-pen's pen recorder is on again", out)

    def test_a_rearm_lost_in_the_restarting_host_is_sent_again(self):
        (self.root / "pen-recording").mkdir()
        (self.root / "pen-recording" / "smart-pen").write_text("1\n", encoding="utf-8")
        runner = FakeRunner(self.folder, rearm_lost=1)
        code, out, err = self.run_script(runner, "plugins/fake", "--install")
        self.assertEqual(code, 0)
        self.assertEqual(sum(call[1:4] == ["ink", "record", "start"] for call in runner.calls), 2)
        self.assertIn("smart-pen's pen recorder is on again", out)
        self.assertNotIn("stays off", err)

    def test_a_failed_rearm_says_how_to_turn_the_recorder_on(self):
        (self.root / "pen-recording").mkdir()
        (self.root / "pen-recording" / "smart-pen").write_text("1\n", encoding="utf-8")
        runner = FakeRunner(self.folder, rearm_ok=False)
        code, _, err = self.run_script(runner, "plugins/fake", "--install")
        self.assertEqual(code, 0)
        self.assertIn("turn it on with: inkctl ink record start --plugin smart-pen", err)

    def test_an_install_with_no_recorder_on_starts_none(self):
        runner = FakeRunner(self.folder)
        _, out, _ = self.run_script(runner, "plugins/fake", "--install")
        self.assertNotIn("record", " ".join(" ".join(call) for call in runner.calls))
        self.assertNotIn("recorder", out)

    def test_refuses_uncommitted_changes(self):
        runner = FakeRunner(self.folder, dirty=" M packages/ui-kit/src/Button.tsx")
        code, _, err = self.run_script(runner, "plugins/fake")
        self.assertEqual(code, 2)
        self.assertIn("uncommitted changes", err)
        self.assertNotIn(["npm", "run", "build"], runner.calls)

    def test_refuses_a_commit_not_on_main(self):
        self.assertEqual(self.run_script(FakeRunner(self.folder, on_main=False), "plugins/fake")[0], 2)

    def test_refuses_an_app_and_an_unknown_folder(self):
        code, _, err = self.run_script(FakeRunner(self.folder), "apps/ink-tools-helper")
        self.assertEqual(code, 2)
        self.assertIn("keeps its CI build", err)
        self.assertEqual(self.run_script(FakeRunner(self.folder), "plugins/missing")[0], 2)

    def test_a_failed_build_never_reports_built(self):
        code, out, _ = self.run_script(FakeRunner(self.folder, build_ok=False), "plugins/fake", "--install")
        self.assertEqual((code, out), (1, ""))

    def test_a_package_with_another_version_fails(self):
        runner = FakeRunner(self.folder, packaged={**CONFIG, "versionCode": "6"})
        code, _, err = self.run_script(runner, "plugins/fake")
        self.assertEqual(code, 1)
        self.assertIn("differs from the checkout", err)


ISSUES = [
    {"number": 12, "title": "Crop in Fake Tool", "body": "Checked on the tablet."},
    {"number": 13, "title": "A heading", "body": "Seen in `plugins/fake/src/a.ts` on the device."},
    {"number": 14, "title": "Lookup places an insert", "body": "Other words."},
    {"number": 15, "title": "Something else", "body": None},
]


class PluginConfigNameTest(unittest.TestCase):
    def test_reads_the_package_config_inkctl_reads(self):
        # inkctl owns the name of a .snplg's config file; this script's copy must match it (#295).
        loader = importlib.machinery.SourceFileLoader("inkctl_config", str(device_build.INKCTL))
        spec = importlib.util.spec_from_loader(loader.name, loader)
        inkctl = importlib.util.module_from_spec(spec)
        loader.exec_module(inkctl)
        self.assertEqual(device_build.CONFIG, inkctl.PLUGIN_CONFIG_FILE)


class FakeGitHub:
    """Answers git's origin and gh's list of open issues labelled `status: needs-device-check`."""

    def __init__(self, issues=ISSUES, gh_ok: bool = True):
        self.issues, self.gh_ok = issues, gh_ok
        self.calls: list[list[str]] = []

    def __call__(self, words, **_):
        self.calls.append(list(words))
        if words[0] == "git" and words[3:5] == ["remote", "get-url"]:
            return subprocess.CompletedProcess(words, 0, "http://proxy@127.0.0.1:1/git/owner/repo\n", "")
        if words[0] == "gh":
            if not self.gh_ok:
                return subprocess.CompletedProcess(words, 1, "", "HTTP 401: Bad credentials")
            return subprocess.CompletedProcess(words, 0, "".join(json.dumps(issue) + "\n" for issue in self.issues), "")
        return subprocess.CompletedProcess(words, 0, "", "")


class WaitingTest(unittest.TestCase):
    """`waiting` names, per changed plugin, the open device checks that name it (#310)."""

    def setUp(self):
        self.root = pathlib.Path(tempfile.mkdtemp()).resolve()
        self.addCleanup(shutil.rmtree, self.root)
        for folder, name, key in (("fake", "Fake Tool", "Fake"), ("other", "Other Tool", "Lookup")):
            (self.root / "plugins" / folder).mkdir(parents=True)
            (self.root / "plugins" / folder / "PluginConfig.json").write_text(json.dumps({"name": name}), encoding="utf-8")
            (self.root / "plugins" / folder / "package.json").write_text(json.dumps({"name": key}), encoding="utf-8")
        (self.root / "gates.json").write_text(json.dumps({
            "gates": [{"name": "docs", "command": "true"}, {"name": "fake", "command": "true"}, {"name": "other", "command": "true"}],
            "rules": [{"path": "plugins/fake/", "gates": ["fake"]}, {"path": "plugins/other/", "gates": ["other"]},
                      {"path": "packages/shared/", "gates": ["fake"]}, {"path": "*.md", "gates": ["docs"]}]}), encoding="utf-8")

    def test_names_the_open_checks_of_each_changed_plugin(self):
        runner = FakeGitHub()
        lines = device_build.waiting(self.root, ["plugins/fake/src/a.ts", "plugins/other/App.tsx"], runner)
        self.assertEqual(lines[1:], ["  fake (Fake Tool): #12, #13", "  other (Other Tool): #14"])
        gh = next(call for call in runner.calls if call[0] == "gh")
        self.assertIn("repos/owner/repo/issues", gh)
        self.assertIn("labels=status: needs-device-check", gh)

    def test_a_shared_package_reaches_the_plugin_that_bundles_it(self):
        lines = device_build.waiting(self.root, ["packages/shared/src/b.ts"], FakeGitHub())
        self.assertEqual(lines[1:], ["  fake (Fake Tool): #12, #13"])

    def test_a_plugin_no_check_names_says_none(self):
        lines = device_build.waiting(self.root, ["plugins/other/App.tsx"], FakeGitHub(issues=ISSUES[:2]))
        self.assertEqual(lines[1:], ["  other (Other Tool): none"])

    def test_no_plugin_code_changed_reads_no_issue(self):
        runner = FakeGitHub()
        self.assertEqual(device_build.waiting(self.root, ["plugins/fake/README.md", "docs/a.md"], runner), [])
        self.assertEqual(runner.calls, [])

    def test_a_failed_read_is_a_failure_never_none(self):
        with self.assertRaisesRegex(device_build.Refused, "Bad credentials"):
            device_build.waiting(self.root, ["plugins/fake/src/a.ts"], FakeGitHub(gh_ok=False))
        err = io.StringIO()
        with contextlib.redirect_stderr(err), contextlib.redirect_stdout(io.StringIO()):
            code = device_build.main(["waiting", "plugins/fake/src/a.ts"], run=FakeGitHub(gh_ok=False), root=self.root)
        self.assertEqual(code, 1)
        self.assertIn("gh api failed", err.getvalue())

    def test_the_gate_summary_prints_them_on_standard_error_only(self):
        out, err = io.StringIO(), io.StringIO()
        with mock.patch.object(device_build, "waiting", lambda root, paths: ["device checks waiting", "  fake (Fake Tool): #12"]), \
                contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = gates.main(["--root", str(self.root), "plugins/fake/src/a.ts"])
        self.assertEqual((code, out.getvalue()), (0, "fake\ttrue\n"))
        self.assertIn("  fake (Fake Tool): #12", err.getvalue())

    def test_the_gate_summary_says_when_github_cannot_be_read(self):
        def refuse(root, paths):
            raise device_build.Refused(1, "gh api failed: offline")
        out, err = io.StringIO(), io.StringIO()
        with mock.patch.object(device_build, "waiting", refuse), contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = gates.main(["--root", str(self.root), "plugins/fake/src/a.ts"])
        self.assertEqual((code, out.getvalue()), (0, "fake\ttrue\n"))
        self.assertIn("device checks waiting: unknown, gh api failed: offline", err.getvalue())


if __name__ == "__main__":
    unittest.main()
