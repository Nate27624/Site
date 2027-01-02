"""Build untouched pinned original, then copy and instrument proof-only staged source."""
from pathlib import Path
import hashlib,json,shutil,subprocess,sys
P=Path
src=P("native/candidate-site").resolve();dst=P("native/dial-proof-site").resolve();info=json.loads((src/"build-info.json").read_text())
assert info["revision"]=="66848c480d9c";sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert any(x.is_file() and sha(x)=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d" for x in src.rglob("*66848c480d9c*"))
original_main=sha(src/info["main"])
shutil.copytree(src,dst)
p=dst/"src/rooms/observatory/observatory-instruments.js";before=p.read_text()
assert sha(p)==hashlib.sha256((P("native/src/rooms/observatory/observatory-instruments.js")).read_bytes()).hexdigest()
needle=" let g,accents;"
assert before.count(needle)==1
hook=P("harness/tools/g8-star-dial-probe.js").read_text()
p.write_text(before.replace(needle,needle+"\n"+hook))
subprocess.run([str(P("native/node_modules/.bin/esbuild").resolve()),"src/app/main.js","--bundle","--format=esm","--target=es2022","--platform=browser","--minify","--legal-comments=eof","--outfile="+info["main"]],cwd=dst,check=True)
assert sha(src/info["main"])==original_main
assert sha(src/info["main"])==original_main
seal={"originalRevision":info["revision"],"originalBundle":original_main,"proofBundle":sha(dst/info["main"]),"sourceBefore":sha(src/"src/rooms/observatory/observatory-instruments.js"),"sourceAfter":sha(p)}
P("dial-proof-seal.json").write_text(json.dumps(seal));print("PROOF_ONLY_BUNDLE",json.dumps(seal))
