import unittest

from scripts import project_updates

SHA = "a" * 40
START = "2026-12-26T16:42:45Z"


def pull(number, merged_at, *, sha=None, head="feature", base="main", title=None):
    return {
        "number": number,
        "title": title or f"Change {number}",
        "merged_at": merged_at,
        "updated_at": merged_at,
        "merge_commit_sha": sha or (str(number) * 40)[:40],
        "head": {"ref": head},
        "base": {"ref": base},
    }


class ProjectUpdatesTest(unittest.TestCase):
    def test_collects_new_merged_ancestors_and_preserves_curated_rows(self):
        curated = {
            "pr": 40,
            "mergedAt": "2026-12-26T16:50:00Z",
            "title": "Curated title",
            "detail": "Curated detail",
            "href": "/roadmap/",
            "action": "Read roadmap",
        }
        newer = pull(43, "2026-12-26T17:02:00Z", sha=SHA, title="Newest")
        older = pull(42, "2026-12-26T16:45:00Z", sha="b" * 40)
        boundary = pull(41, START, sha="c" * 40)
        rows = project_updates.collect(
            [curated], lambda page: [newer, older, boundary], {SHA, "b" * 40, "c" * 40}
        )

        self.assertEqual([row["pr"] for row in rows], [43, 40, 42, 41])
        self.assertEqual(rows[1], curated)
        self.assertEqual(rows[0]["mergedAt"], newer["merged_at"])
        self.assertEqual(rows[0]["title"], "Newest")
        self.assertEqual(rows[0]["href"], "/pulse/?category=project")
        self.assertEqual(rows[0]["commit"], SHA)

    def test_paginates_and_filters_unusable_pull_requests(self):
        pages = {
            1: [
                pull(51, "2026-12-26T17:10:00Z", sha="d" * 40),
                pull(50, "2026-12-26T17:09:00Z", sha="e" * 40, head="rescan/daily"),
            ],
            2: [
                pull(49, "2026-12-26T17:08:00Z", sha="f" * 40, base="release"),
                pull(48, "2026-12-26T17:07:00Z", sha="1" * 40),
            ],
            3: [],
        }
        seen = []

        def fetch(page):
            seen.append(page)
            return pages[page]

        old = {
            "pr": 48,
            "mergedAt": "2026-12-26T17:07:00Z",
            "title": "Keep this curated row",
            "detail": "",
            "href": "/",
            "action": "Open",
        }
        original_size = project_updates.PAGE_SIZE
        project_updates.PAGE_SIZE = 2
        try:
            rows = project_updates.collect([old], fetch, {"d" * 40, "e" * 40, "f" * 40, "1" * 40})
        finally:
            project_updates.PAGE_SIZE = original_size
        self.assertEqual(seen, [1, 2, 3])
        self.assertEqual([row["pr"] for row in rows], [51, 48])
        self.assertEqual(rows[1], old)

    def test_skips_unmerged_and_non_ancestor_rows(self):
        merged = pull(61, "2026-12-26T17:01:00Z", sha="2" * 40)
        unmerged = pull(60, "2026-12-26T17:00:00Z", sha="3" * 40)
        unmerged["merged_at"] = None
        rows = project_updates.collect([], lambda page: [merged, unmerged], {"3" * 40})
        self.assertEqual(rows, [])

    def test_propagates_github_fetch_errors(self):
        error = RuntimeError("GitHub unavailable")

        def fetch(page):
            raise error

        with self.assertRaises(RuntimeError) as raised:
            project_updates.collect([], fetch, set())
        self.assertIs(raised.exception, error)


if __name__ == "__main__":
    unittest.main()
