"""Unit tests for the exact frozen-stage verifier, including fail-closed input."""
import hashlib
import importlib.util
from pathlib import Path
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location("world_noon_stage", Path(__file__).resolve().parents[1] / "tools/world_noon_stage.py")
stage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stage)


class StageTest(unittest.TestCase):
    def test_closed_inventory_and_hash(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            files = {"stage/test/index.html": b"HTML", "stage/test/world.js": b"SOURCE"}
            raw = "".join(f"{hashlib.sha256(value).hexdigest()}  {name}\n" for name,value in sorted(files.items())).encode()
            archive = root / "input.zip"
            with zipfile.ZipFile(archive, "w") as z:
                for name, data in files.items(): z.writestr(name, data)
                z.writestr("stage.sha256", raw)
            dst = root / "target"
            stage.unpack_frozen(archive, dst, stage.digest(archive.read_bytes()), stage.digest(raw))
            self.assertEqual(set(stage.verify_stage(dst)), files.keys())
            (dst / "stage/test/unlisted.txt").write_text("unexpected")
            with self.assertRaises(ValueError): stage.verify_stage(dst)
            (dst / "stage/test/unlisted.txt").unlink()
            (dst / "stage/test/world.js").write_text("changed")
            with self.assertRaises(ValueError): stage.verify_stage(dst)
            with self.assertRaises(ValueError): stage.unpack_frozen(archive, root / "bad", "0" * 64, stage.digest(raw))

    def test_bad_paths(self):
        for name in ("stage/../escape", "stage/test/a\\b", "/stage/test/a", "stage/a:b", "stage//a"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                stage.parse_manifest(("a"*64 + "  " + name + "\n").encode())


if __name__ == "__main__":
    unittest.main()
