"""Source and local/tempdir guard tests; no network/Pages permission."""
import unittest
import tempfile
from pathlib import Path
import materialize_frozen_pages as m


class Guards(unittest.TestCase):
    def test_manifest_and_additive(self):
        h = "0" * 64
        original = m.manifest(f"{h}  public/index.html\n".encode())
        self.assertEqual(original, {"index.html": h})
        self.assertEqual(m.verify_additive(original, {**original, "new/index.html": h}, "new"),
                         {"new/index.html"})
        for invalid in ("../bad", ".git/config", ".github/workflows/x", "/bad", "x//bad"):
            with self.assertRaises(ValueError):
                m.manifest(f"{h}  public/{invalid}\n".encode())
        with self.assertRaises(ValueError):
            m.manifest(f"{h}  public/X\n{h}  public/x\n".encode())
        for invalid in ({"index.html": "1" * 64, "new/index.html": h}, {"new/index.html": h},
                        {**original, "elsewhere/index.html": h}, {**original, "new/A": h, "new/a": h}):
            with self.assertRaises(ValueError):
                m.verify_additive(original, invalid, "new")
        with self.assertRaises(ValueError):
            m.verify_additive({"New/previous.html": h}, {"New/previous.html": h, "new/index.html": h}, "new")

    def test_materialize_exact_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "snapshot"
            public = root / "public"
            public.mkdir(parents=True)
            (root / "SNAPSHOT.md").write_text("private provenance, not public")
            (root / "PUBLIC.sha256").write_text("outside public")
            (public / "index.html").write_bytes(b"<html>test</html>")
            (public / "index.html").chmod(0o644)
            expected, total = m.inventory(public)
            stage = Path(tmp) / "stage"
            self.assertEqual(m.materialize(public, stage, expected, total), expected)
            self.assertEqual(m.inventory(stage), (expected, total))
            self.assertFalse((stage / "SNAPSHOT.md").exists())
            self.assertFalse((stage / "PUBLIC.sha256").exists())
            with self.assertRaises(ValueError):
                m.materialize(public, stage, expected, total)
            (public / "link").symlink_to(public / "index.html")
            with self.assertRaises(ValueError):
                m.inventory(public)
            (public / "link").unlink()
            (public / "index.html").chmod(0o755)
            with self.assertRaises(ValueError):
                m.inventory(public)


if __name__ == "__main__":
    unittest.main()
