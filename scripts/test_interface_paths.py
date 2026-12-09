"""The `- Interface paths:` line of AGENTS.md asks for Handwriting Language renders on a change to any
Java source but the registry reader `scripts/registry.py` writes, `Registry.java` (#759).

`render_evidence.py` matches each pattern with `fnmatch`, whose `*` crosses `/`; these tests use the
same matching over the Java sources, so a new file the patterns miss fails here."""
import fnmatch
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "apps" / "handwriting-language" / "src"
READER = "apps/handwriting-language/src/com/supernotetools/lingo/Registry.java"
LINE = re.compile(r"^\s*-\s*Interface paths:\s*(.+)$", re.MULTILINE | re.IGNORECASE)
ENTRY = re.compile(r"`([^`]+)`\s+by\s+`([^`]+)`")


def is_interface(path):
    found = LINE.search((ROOT / "AGENTS.md").read_text(encoding="utf-8"))
    patterns = [pattern for pattern, _command in ENTRY.findall(found.group(1))] if found else []
    return any(fnmatch.fnmatch(path, pattern) for pattern in patterns)


class HandwritingLanguageInterfacePaths(unittest.TestCase):
    def test_the_registry_reader_alone_asks_for_no_renders(self):
        self.assertTrue((ROOT / READER).is_file())
        self.assertFalse(is_interface(READER))

    def test_the_settings_screen_still_asks_for_renders(self):
        self.assertTrue(is_interface("apps/handwriting-language/src/com/supernotetools/lingo/SettingsActivity.java"))

    def test_every_other_java_source_asks_for_renders(self):
        others = [str(file.relative_to(ROOT)) for file in sorted(SOURCES.rglob("*.java"))]
        others.remove(READER)
        self.assertGreater(len(others), 3)
        self.assertEqual([path for path in others if not is_interface(path)], [])


if __name__ == "__main__":
    unittest.main()
