"""The prepared art guard follows canonical specs rather than loader text."""
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil,sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from furniture_bake_integrity import make_provenance,verify_furniture_bake,SOURCES,FOLDER,prepared_ids

with TemporaryDirectory() as temp:
    p=Path(temp)
    inputs=['package.json','index.html','tools/runtime-files.json',
            'src/engine/scene/house.js','src/engine/scene/furniture-catalog.js',
            'src/rooms/architecture/furniture-art.js','src/engine/render/canvas-context.js',
            'src/engine/render/adaptive-context.js','src/app/runtime-options.js',*SOURCES,
            *(f'{FOLDER}/{id}.png' for id in prepared_ids()),f'{FOLDER}/provenance.json']
    for path in inputs:
        dest=p/path;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/path,dest)
    original=make_provenance(p)
    verify_furniture_bake(p)
    house=p/'src/engine/scene/house.js';house.write_text(house.read_text()+'\n// Unrelated loader edits.\n')
    assert make_provenance(p)==original
    catalog=p/'src/engine/scene/furniture-catalog.js';content=catalog.read_text()
    catalog.write_text(content.replace('"width":878','"width":879'))
    try:verify_furniture_bake(p)
    except ValueError as e:assert 'stale' in str(e)
    else:raise AssertionError('A changed source dimension must invalidate the cache')
    catalog.write_text(content.replace('"source":"concept"','"source":"bad"'))
    try:make_provenance(p)
    except ValueError as e:assert 'Invalid furniture' in str(e)
    else:raise AssertionError('Invalid source mode must be rejected')
    catalog.write_text(content+'\n// Irrelevant catalog formatting.\n')
    assert make_provenance(p)==original
print('Furniture cache guard follows actual source dimensions and strategy, not loading implementation or formatting.')
