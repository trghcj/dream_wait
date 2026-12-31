import tempfile
import unittest
from pathlib import Path

from app import site_path


class SitePath(unittest.TestCase):
    def test_finds_the_built_site(self):
        with tempfile.TemporaryDirectory() as folder:
            page = Path(folder) / "dist" / "index.html"
            page.parent.mkdir()
            page.write_text("hello")
            self.assertEqual(site_path(Path(folder)), page)

    def test_says_what_to_do_when_the_site_is_not_built(self):
        with tempfile.TemporaryDirectory() as folder, self.assertRaises(SystemExit) as stop:
            site_path(Path(folder))
        self.assertIn("npm run build", str(stop.exception))


if __name__ == "__main__":
    unittest.main()
