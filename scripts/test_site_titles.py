"""Every site page has a title in the Workbench pattern and a meta description (#785).

The title rule is Workbench's `public-pages.md` › Titles: ` | ` as the one separator, never a middle
dot or a dash, the brand last on an inner page and first on the home page, at most 60 characters.
"""
from __future__ import annotations

import pathlib
import re
import unittest

SITE = pathlib.Path(__file__).resolve().parent.parent / "site"
BRAND = "Ink Tools"
TITLE = re.compile(r"<title>(.*?)</title>", re.DOTALL)
DESCRIPTION = re.compile(r'<meta name="description" content="([^"]+)">')


def title_problems(rel: str, title: str) -> list[str]:
    """What breaks the title rule for the page at `rel`, or nothing."""
    problems = []
    if any(mark in title for mark in ("·", "—", "–")):
        problems.append(f"{rel}: the title separator is ` | `, never a dot or a dash")
    if len(title) > 60:
        problems.append(f"{rel}: the title has {len(title)} characters, more than 60")
    if rel == "index.html":
        if not title.startswith(f"{BRAND} | "):
            problems.append(f"{rel}: the home title starts with «{BRAND} | »")
    elif not title.endswith(f" | {BRAND}"):
        problems.append(f"{rel}: an inner title ends with « | {BRAND}»")
    return problems


class SiteTitlesTest(unittest.TestCase):
    def test_a_dot_separator_or_a_misplaced_brand_fails(self) -> None:
        self.assertEqual(title_problems("index.html", "Ink Tools | Supernote plugins"), [])
        self.assertEqual(title_problems("privacy/index.html", "Privacy policy | Ink Tools"), [])
        self.assertTrue(title_problems("privacy/index.html", "Privacy policy · Ink Tools"))
        self.assertTrue(title_problems("index.html", "Supernote plugins | Ink Tools"))
        self.assertTrue(title_problems("404.html", "Ink Tools | Page not found"))
        self.assertTrue(title_problems("404.html", "Page not found " + "x" * 60 + " | Ink Tools"))

    def test_every_page_has_a_title_in_the_pattern_and_a_description(self) -> None:
        pages = sorted(SITE.rglob("*.html"))
        self.assertTrue(pages)
        for page in pages:
            rel = page.relative_to(SITE).as_posix()
            text = page.read_text(encoding="utf-8")
            with self.subTest(page=rel):
                title = TITLE.search(text)
                self.assertIsNotNone(title)
                self.assertEqual(title_problems(rel, title.group(1).strip()), [])
                self.assertIsNotNone(DESCRIPTION.search(text))


if __name__ == "__main__":
    unittest.main()
