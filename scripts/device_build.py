#!/usr/bin/env python3
"""Build a plugin from the checkout for a device check, and install it with --install (#310).

    python3 scripts/device_build.py plugins/<folder> [--install] [--out DIR]
    python3 scripts/device_build.py waiting [--against REV | PATH...]

A device check tests the newest code on `main` without a version bump: the CI prerelease stays the
build of a version (docs/architecture.md › Device builds). The build keeps the plugin's
`versionName` and `versionCode`, since the owner ruled out version suffixes (#155) and PluginHost
updates a plugin over an equal `versionCode`; only the file name carries the commit, so the tablet's
picker never takes an older copy. `--install` hands the file to `inkctl plugin install
--same-version`, which proves the update by PluginHost's own install line. The install restarts
the plugin host, so a pen recorder `inkctl ink record start` turned on is off after it: the script
says so and turns it on again (#647).

The Ink Tools Helper app and the Lingo app are not plugins: they keep their CI build, whose stable
signing key lives only in the repository secrets (#223, docs/security.md).

`waiting` names the device checks a change waits for: for each plugin whose code the paths change
(the working tree against REV, default HEAD, or the PATHs), the open issues labelled
`status: needs-device-check` that name it, so a landing says which checks now need a build of `main`.
`gates.py` prints it after its gate lines, on standard error (#310). A plugin's code is what its gate
in `gates.json` covers, so a change under `packages/` reaches each plugin that bundles it.

Exit 0 when built (and installed), 2 on a refused input, 1 when the build fails, else inkctl's code;
`waiting` exits 1 when GitHub cannot be read.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re
import shutil
import subprocess
import sys
import zipfile
from typing import Callable, Sequence

ROOT = pathlib.Path(__file__).resolve().parent.parent
INKCTL = ROOT / "cli" / "inkctl" / "src" / "inkctl"
CONFIG = "PluginConfig.json"
# The shared code a plugin bundles: a change there changes the build too.
SHARED = "packages"
EXIT_FAILED, EXIT_USAGE = 1, 2
WAITING_LABEL = "status: needs-device-check"
IDENTITY = ("pluginID", "versionName", "versionCode")
# inkctl's PEN_RECORDING_FOLDER: one file per plugin whose pen recorder `inkctl ink record start`
# turned on. An install restarts the plugin host, which turns every recorder off (#647).
PEN_RECORDING = pathlib.Path.home() / ".cache" / "inkctl" / "pen-recording"
# Seconds for each try of turning a recorder on again after an install, and the number of tries.
REARM_TIMEOUT = "20"
REARM_TRIES = 3

Runner = Callable[..., subprocess.CompletedProcess]


class Refused(Exception):
    def __init__(self, code: int, message: str):
        super().__init__(message)
        self.code = code


def git(run: Runner, root: pathlib.Path, *words: str) -> subprocess.CompletedProcess:
    return run(["git", "-C", str(root), *words], capture_output=True, text=True)


def plugin_folder(root: pathlib.Path, name: str) -> pathlib.Path:
    """The plugin folder `name` names, or a refusal that says why it is none."""
    folder = (root / name).resolve()
    if folder.parent == (root / "apps").resolve():
        raise Refused(EXIT_USAGE, f"{name} is an app, not a plugin: it keeps its CI build, signed with the stable key only CI holds (#223)")
    if folder.parent != (root / "plugins").resolve() or not (folder / CONFIG).is_file():
        raise Refused(EXIT_USAGE, f"{name} is no plugin folder under plugins/ with a {CONFIG}")
    return folder


def commit_of(run: Runner, root: pathlib.Path, folder: pathlib.Path) -> str:
    """The short commit the build holds: the tree must be clean where the plugin's code lives, and
    the commit on origin/main, so the file name names the code inside it."""
    dirty = git(run, root, "status", "--porcelain", "--", str(folder), str(root / SHARED)).stdout.strip()
    if dirty:
        raise Refused(EXIT_USAGE, f"uncommitted changes under {folder.name} or {SHARED}/; commit and land them first:\n{dirty}")
    if git(run, root, "merge-base", "--is-ancestor", "HEAD", "origin/main").returncode != 0:
        raise Refused(EXIT_USAGE, "HEAD is not on origin/main; a device check builds landed code")
    return git(run, root, "rev-parse", "--short=7", "HEAD").stdout.strip()


def identity(config: dict) -> dict:
    return {key: str(config.get(key)) for key in IDENTITY}


def packaged_config(path: pathlib.Path) -> dict:
    with zipfile.ZipFile(path) as archive:
        member = next((name for name in archive.namelist() if name.rpartition("/")[2] == CONFIG), None)
        if member is None:
            raise Refused(EXIT_FAILED, f"{path} holds no {CONFIG}")
        return json.loads(archive.read(member))


def build(folder: pathlib.Path, out: pathlib.Path, commit: str, run: Runner) -> tuple[pathlib.Path, dict]:
    """Build the plugin and copy its package to out/<name>-<version>-main-<commit>.snplg."""
    package = json.loads((folder / "package.json").read_text(encoding="utf-8"))
    for words in ([sys.executable, str(ROOT / "scripts" / "npm_install.py")], ["npm", "run", "build"]):
        if run(words, cwd=folder).returncode != 0:
            raise Refused(EXIT_FAILED, f"{' '.join(words[-2:])} failed in {folder.name}")
    built = folder / "build" / "outputs" / f"{package['name']}.snplg"
    if not built.is_file():
        raise Refused(EXIT_FAILED, f"the build left no {built.relative_to(folder)}")
    expected = identity(json.loads((folder / CONFIG).read_text(encoding="utf-8")))
    found = identity(packaged_config(built))
    if found != expected:
        raise Refused(EXIT_FAILED, f"the package's {CONFIG} {found} differs from the checkout's {expected}")
    out.mkdir(parents=True, exist_ok=True)
    target = out / f"{package['name']}-{package['version']}-main-{commit}.snplg"
    shutil.copyfile(built, target)
    return target, found


def main(argv: Sequence[str] | None = None, run: Runner = subprocess.run, root: pathlib.Path = ROOT, recording_folder: pathlib.Path = PEN_RECORDING) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv[:1] == ["waiting"]:
        return main_waiting(argv[1:], run, root)
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("plugin", help="a plugin folder, such as plugins/ink-tools-probe")
    parser.add_argument("--install", action="store_true", help="install it with inkctl plugin install --same-version")
    parser.add_argument("--out", type=pathlib.Path, help="the folder for the file (default: the plugin's build/outputs)")
    args = parser.parse_args(argv)
    try:
        folder = plugin_folder(root, args.plugin)
        commit = commit_of(run, root, folder)
        target, config = build(folder, args.out or folder / "build" / "outputs", commit, run)
    except Refused as refusal:
        print(f"device_build: {refusal}", file=sys.stderr)
        return refusal.code
    print(f"built: {target} ({config['versionName']}, code {config['versionCode']}, {commit})")
    if not args.install:
        return 0
    recording = sorted(path.name for path in recording_folder.glob("*")) if recording_folder.is_dir() else []
    installed = run([str(INKCTL), "plugin", "install", str(target), "--same-version", "--overwrite"]).returncode
    if installed == 0:
        rearm(recording, run)
    return installed


def changed_plugins(root: pathlib.Path, paths: list[str]) -> list[pathlib.Path]:
    """The plugin folders whose gate the paths select: a plugin's code, with the packages it bundles.
    A Markdown path is no code, though a rule may name its folder."""
    import gates  # here, as gates.py imports this file in turn

    code = [path for path in paths if not path.endswith(".md")]
    selected = gates.select(gates.load(root), code) if code else {}
    return [root / "plugins" / name for name in selected if (root / "plugins" / name / CONFIG).is_file()]


def plugin_names(folder: pathlib.Path) -> list[str]:
    """The words an issue names the plugin by: its display name, its folder and its package name."""
    config = json.loads((folder / CONFIG).read_text(encoding="utf-8"))
    package = json.loads((folder / "package.json").read_text(encoding="utf-8")).get("name", "")
    return [name for name in (config.get("name"), folder.name, package) if name]


def names_plugin(text: str, names: list[str]) -> bool:
    """Whether the issue text names the plugin: the display name or folder in any case, the package
    name as a whole word in its own case (Lookup, never «lookup»)."""
    display, folder, *package = names
    lowered = text.lower()
    if display.lower() in lowered or folder.lower() in lowered:
        return True
    return any(re.search(rf"\b{re.escape(word)}\b", text) for word in package)


def repository(run: Runner, root: pathlib.Path) -> str:
    """owner/name from origin's URL, which ends in it in every form (https, ssh or a proxy path)."""
    url = git(run, root, "remote", "get-url", "origin").stdout.strip()
    found = re.search(r"([^/:]+)/([^/]+?)(?:\.git)?/?$", url)
    if not found:
        raise Refused(EXIT_FAILED, f"origin's URL names no owner/name: {url or 'no origin'}")
    return f"{found.group(1)}/{found.group(2)}"


def waiting_issues(run: Runner, root: pathlib.Path) -> list[dict]:
    """The open issues labelled `status: needs-device-check`, pull requests left out."""
    try:
        found = run(["gh", "api", "-X", "GET", f"repos/{repository(run, root)}/issues", "--paginate",
                     "-f", f"labels={WAITING_LABEL}", "-f", "state=open", "-f", "per_page=100",
                     "--jq", ".[] | select(.pull_request | not) | {number, title, body}"],
                    capture_output=True, text=True)
    except FileNotFoundError:
        raise Refused(EXIT_FAILED, "gh is not installed, so the open issues cannot be read") from None
    if found.returncode != 0:
        raise Refused(EXIT_FAILED, f"gh api failed: {(found.stderr or found.stdout).strip() or f'exit {found.returncode}'}")
    return [json.loads(line) for line in found.stdout.splitlines() if line.strip()]


def waiting(root: pathlib.Path, paths: list[str], run: Runner = subprocess.run) -> list[str]:
    """One line per plugin the paths change, naming the device checks that now wait for its build.
    No plugin changed: no line and no GitHub call."""
    folders = changed_plugins(root, paths)
    if not folders:
        return []
    issues = waiting_issues(run, root)
    lines = ["device checks waiting for a build of main (python3 scripts/device_build.py plugins/<folder> --install):"]
    for folder in folders:
        names = plugin_names(folder)
        named = [issue for issue in issues if names_plugin(f"{issue['title']}\n{issue.get('body') or ''}", names)]
        listed = ", ".join(f"#{issue['number']}" for issue in named) or "none"
        lines.append(f"  {folder.name} ({names[0]}): {listed}")
    return lines


def main_waiting(argv: Sequence[str], run: Runner, root: pathlib.Path) -> int:
    parser = argparse.ArgumentParser(prog="device_build.py waiting", description="name the device checks a change waits for")
    parser.add_argument("paths", nargs="*", help="the changed paths (default: the working tree against --against)")
    parser.add_argument("--against", metavar="REV", default="HEAD", help="the base of the change (default HEAD)")
    args = parser.parse_args(argv)
    paths = args.paths or [line for line in git(run, root, "diff", "--name-only", "--no-renames", args.against).stdout.splitlines() if line]
    try:
        lines = waiting(root, paths, run)
    except Refused as refusal:
        print(f"device_build: {refusal}", file=sys.stderr)
        return refusal.code
    print("\n".join(lines or ["device checks waiting: none, no plugin's code changed"]))
    return 0


def rearm(plugins: list[str], run: Runner) -> None:
    """Say that the install turned each noted pen recorder off, and turn it on again (#647).
    The install returns at PluginHost's success line, about a second before the old host process
    dies: a request sent then is read by the dying process and never answered, and the new one
    answers the next request in about a second [measured, Manta, 2026-12-02]. So a short wait is
    tried REARM_TRIES times."""
    for plugin in plugins:
        start = [str(INKCTL), "ink", "record", "start", "--plugin", plugin]
        print(f"device_build: the install restarted the plugin host, which turned {plugin}'s pen recorder off; its tape so far is lost")
        if any(run([*start, "--timeout", REARM_TIMEOUT]).returncode == 0 for _ in range(REARM_TRIES)):
            print(f"device_build: {plugin}'s pen recorder is on again")
        else:
            print(f"device_build: {plugin}'s pen recorder stays off; turn it on with: inkctl {' '.join(start[1:])}", file=sys.stderr)


if __name__ == "__main__":
    sys.exit(main())
