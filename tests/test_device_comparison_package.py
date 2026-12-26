"""A/B preview generation preserves the staged candidate and original renderer."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from make_device_comparison import build,LOADER_TAG

with TemporaryDirectory() as tmp:
    p=Path(tmp);before=p/'baseline';after=p/'candidate'
    (before/'engine').mkdir(parents=True);after.mkdir()
    original=b'<!doctype html><script>/* layered-home */</script><script>/* profile */</script><main>v249</main>'
    (before/'index.html').write_bytes(original)
    (before/'engine/layered-editor.js').write_text('Original renderer',encoding='utf-8')
    (after/'index.html').write_bytes(b'<!doctype html>exact candidate')
    (after/'.realm-build').write_text('fixture',encoding='utf-8')
    a,b=p/'first.zip',p/'second.zip'
    assert build(before,after,a)==build(before,after,b)==9
    assert a.read_bytes()==b.read_bytes()
    with ZipFile(a) as z:
        assert z.testzip() is None
        assert b'\r\n' in z.read('Start-Preview.cmd') and b'\n' not in z.read('Start-Preview.cmd').replace(b'\r\n',b'')
        assert z.read('candidate/index.html')==(after/'index.html').read_bytes()
        assert z.read('candidate/.realm-build')==(after/'.realm-build').read_bytes()
        assert z.read('baseline/engine/layered-editor.js')==(before/'engine/layered-editor.js').read_bytes()
        assert z.read('baseline/index.html').replace(LOADER_TAG,b'',1)==original
        assert 'localhost' not in z.read('baseline/diagnostic/measure-loader.js').decode()
        assert "v249-reference" in z.read('baseline/diagnostic/device-measurement.js').decode()
    assert (before/'index.html').read_bytes()==original
    try:build(before,after,before/'bad.zip')
    except ValueError:pass
    else:raise AssertionError('Should not write preview inside supplied original stage.')
print('Deterministic A/B preview preserves both staged sites and adds only the opt-in reference probe.')
