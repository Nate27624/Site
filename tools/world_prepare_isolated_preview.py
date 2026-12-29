"""Stage, never deploy, exact last live Pages bytes plus an isolated world route."""
import argparse,hashlib,json,shutil,tarfile,time,urllib.request
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument("published",type=Path)
parser.add_argument("candidate",type=Path)
parser.add_argument("output",type=Path)
parser.add_argument("report",type=Path)
parser.add_argument("--live",default="https://nate27624.github.io/Site/")
args=parser.parse_args()
root=args.output
assert not root.exists();root.mkdir(parents=True)
tar=args.published/"artifact.tar";assert tar.is_file(),list(args.published.iterdir())
def digest(b):return hashlib.sha256(b).hexdigest()
with tarfile.open(tar) as archive:
    members=archive.getmembers()
    assert all(m.isfile() or m.isdir() for m in members), 'no links or special paths'
    archive.extractall(root,filter='data')
def manifest(p):return {f.relative_to(p).as_posix():digest(f.read_bytes())for f in p.rglob('*')if f.is_file()}
before=manifest(root);assert before and 'index.html' in before
keys=['index.html','build-info.json','try/index.html','beta/build-info.json','gpu/build-info.json','next/build-info.json','test/index.html','static/index.html','static/world/build-info.json','static/profile/index.html','static/world/profile.html']
# Verify live versioned JS and CSS as well, not just landing redirects.
for prefix in ('','beta/','gpu/','next/','static/world/'):
    meta=json.loads((root/(prefix+'build-info.json')).read_text())
    keys.extend(prefix+meta[k]for k in ('main','style'))
checked={}
for name in sorted(set(keys)):
    assert name in before,name
    url=args.live+name
    for i in range(3):
        try:
            request=urllib.request.Request(url,headers={'Cache-Control':'no-cache','User-Agent':'Realm-preview-integrity'})
            with urllib.request.urlopen(request,timeout=20) as response:blob=response.read()
            break
        except Exception:
            if i==2:raise
            time.sleep(1+i)
    assert digest(blob)==before[name],('live route changed',name,before[name],digest(blob))
    checked[name]=before[name]
candidate=args.candidate
lines=(candidate/'stage.sha256').read_text().splitlines();expected={}
for line in lines:
    h,n=line.split('  ',1)
    f=candidate/n;assert f.is_file()and f.is_relative_to(candidate/'stage')and '..' not in Path(n).parts,n
    assert digest(f.read_bytes())==h,n
    expected[Path(n).relative_to('stage').as_posix()]=h
assert manifest(candidate/'stage')==expected
directory=root/'realm';assert not directory.exists(),'existing /realm/ protected'
shutil.copytree(candidate/'stage',directory)
assert manifest(directory)==expected
(directory/'index.html').write_text('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=test/"><title>Personal Realm preview</title><a href="test/">Open Personal Realm preview</a>')
after=manifest(root);assert all(after[n]==h for n,h in before.items())
assert set(after)-set(before)=={'realm/index.html',*('realm/'+n for n in expected)}
report={'existingPathsPreserved':len(before),'verifiedLivePaths':checked,'addedPaths':len(after)-len(before),'candidateManifest':expected,'stagedManifest':after,'publicDeployment':False}
args.report.parent.mkdir(parents=True,exist_ok=True);args.report.write_text(json.dumps(report,indent=2)+'\n')
print(len(before),'exact previous Pages files preserved;',len(checked),'current live key bytes matched;',len(after)-len(before),'nested candidate paths added. Nothing published.')
