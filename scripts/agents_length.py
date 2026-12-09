#!/usr/bin/env python3
"""Refuse an AGENTS.md over its line cap, and a root AGENTS.md that names a missing `docs/` path.

    agents_length.py [--root DIR]

Every session loads these files whole, so the route map caps a module's own AGENTS.md and the root
file; this gate reads both caps from that sentence, the one owner of the numbers, on every change,
so a long file never lands (`apps/note-editor/AGENTS.md` reached 175 lines unseen). An AGENTS.md
below a `fixtures` or `testdata` folder is test input, not guidance. Reads `git ls-files`, so
untracked files never count. Prints one `path: N lines, over CAP` line per file. The root file also
fails on a `docs/...` path, linked or in code, that is no tracked file or folder, so a rule never
points at a register nobody wrote (`docs/answered-suspicions.md`, 2026-12-09).
Exit 0 with none, 1 with findings, 2 on a bad root or a route map with no caps.
"""
import argparse
import re
import sys
from pathlib import Path, PurePosixPath

sys.dont_write_bytecode = True  # no __pycache__ beside the root scripts, which no gate rule names
sys.path.insert(0, str(Path(__file__).resolve().parent))
from case_check import tracked  # noqa: E402  one reader of the tracked files

MODULE_CAP = re.compile(r"own `AGENTS\.md` of at most (\d+) lines")
ROOT_CAP = re.compile(r"this file stays at most (\d+) lines")
DOCS_PATH = re.compile(r"(?<![\w/.-])docs/[\w./-]*[\w/]")
FIXTURE_DIRS = {"fixture", "fixtures", "testdata"}


def missing_docs(text, tracked_paths):
    """The sorted `docs/` paths `text` names that are no tracked file or folder."""
    known = {"docs"}
    for path in tracked_paths:
        known.add(path)
        known.update(str(parent) for parent in PurePosixPath(path).parents)
    return sorted({found.rstrip("/") for found in DOCS_PATH.findall(text)} - known)


def caps(root_text):
    """(root cap, module cap) as the route map writes them, or None when it names neither."""
    root, module = ROOT_CAP.search(root_text), MODULE_CAP.search(root_text)
    return (int(root.group(1)), int(module.group(1))) if root and module else None


def over(files, root_cap, module_cap):
    """(path, lines, cap) for each AGENTS.md in `files`, a {path: text} map, over its cap."""
    found = []
    for path, text in sorted(files.items()):
        pure = PurePosixPath(path)
        if pure.name != "AGENTS.md" or FIXTURE_DIRS & {part.lower() for part in pure.parts[:-1]}:
            continue
        cap = root_cap if len(pure.parts) == 1 else module_cap
        count = len(text.splitlines())
        if count > cap:
            found.append((path, count, cap))
    return found


def main(argv=None):
    parser = argparse.ArgumentParser(description="Refuse an AGENTS.md over its line cap.")
    parser.add_argument("--root", default=".", help="the checkout to read, by default the current folder")
    given = parser.parse_args(argv).root
    try:
        root = Path(given).resolve()
        every = list(tracked(root))
        paths = [path for path in every if PurePosixPath(path).name == "AGENTS.md"]
        files = {path: (root / path).read_text(encoding="utf-8") for path in paths}
    except (OSError, RuntimeError) as error:
        print("agents-length: cannot read %s: %s" % (given, error), file=sys.stderr)
        return 2
    limits = caps(files.get("AGENTS.md", ""))
    if limits is None:
        print("agents-length: the root AGENTS.md states no line caps", file=sys.stderr)
        return 2
    found = over(files, *limits)
    for path, count, cap in found:
        print("%s: %d lines, over %d" % (path, count, cap))
    absent = missing_docs(files["AGENTS.md"], every)
    for path in absent:
        print("AGENTS.md: names %s, which does not exist" % path)
    return 1 if found or absent else 0


if __name__ == "__main__":
    sys.exit(main())
