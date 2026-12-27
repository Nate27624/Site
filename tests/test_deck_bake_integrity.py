"""The exact prepared deck cache cannot silently survive source or binary edits."""
import json,shutil,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'tools'))
from deck_bake_integrity import verify_deck_extension
manifest=verify_deck_extension(ROOT)
with tempfile.TemporaryDirectory() as directory:
    root=Path(directory)
    names=list(manifest['sources'])+['assets/layered/prepared-deck/provenance.json','assets/layered/prepared-deck/deck-extension.png']
    for name in names:
        dst=root/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/name,dst)
    assert verify_deck_extension(root)==manifest
    source=root/'src/rooms/architecture/deck-stone-texture.js';source.write_bytes(source.read_bytes()+b'\n')
    try:verify_deck_extension(root);raise RuntimeError('Stale source was accepted')
    except AssertionError:pass
    shutil.copyfile(ROOT/source.relative_to(root),source)
    png=root/'assets/layered/prepared-deck/deck-extension.png';png.write_bytes(png.read_bytes()+b'bad')
    try:verify_deck_extension(root);raise RuntimeError('Stale PNG was accepted')
    except AssertionError:pass
print('Exact deck source and PNG provenance rejects both modified source and texture.')
