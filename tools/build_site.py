"""Stage a production build using an explicit allowlist, never the checkout."""
import argparse
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def build(output):
    output = output.resolve()
    if output == ROOT or output in ROOT.parents:
        raise ValueError("Refusing to use the repository or an ancestor as output")
    if output.exists() and any(output.iterdir()):
        if not (output / ".realm-build").is_file():
            raise ValueError("Output is nonempty and is not a generated Realm build")
        shutil.rmtree(output)
    output.mkdir(parents=True, exist_ok=True)
    paths = json.loads((ROOT / "tools/runtime-files.json").read_text())
    assert len(paths) == len(set(paths)), "Duplicate runtime file"
    for name in paths:
        relative = Path(name)
        source = (ROOT / relative).resolve()
        if relative.is_absolute() or not source.is_relative_to(ROOT) or not source.is_file() or not source.stat().st_size:
            raise ValueError(f"Invalid or empty runtime file: {name}")
        if any(part.startswith(".") for part in relative.parts) or relative.parts[0] in {"docs", "tests", "tools"} or relative.parts[:2] == ("assets", "reference"):
            raise ValueError(f"Development or private file in production manifest: {name}")
        destination = output / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, destination)
    (output / ".nojekyll").touch()
    (output / ".realm-build").write_text("Generated from tools/runtime-files.json.\n")
    print(f"Staged {len(paths)} approved runtime files in {output}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    build(parser.parse_args().output)
