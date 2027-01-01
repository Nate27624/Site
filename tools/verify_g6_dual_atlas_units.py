"""Exact reachable source inventory for reserved WebGL units 2/3.
Existing owners may explicitly bind 0/1 or restore a previously captured
ACTIVE_TEXTURE; only the opt-in packed backend binds reserved units."""
import pathlib,json,re,sys
m=json.loads(pathlib.Path(sys.argv[1]).read_text());rows=[];bad=[]
for name in m["inputs"]:
 if not name.endswith(".js") or name.endswith("native-g6-page-batch-actual-entry.js"):continue
 p=pathlib.Path(name);src=p.read_text()
 for hit in re.finditer(r'\.activeTexture\(\s*([^\)\n;]+)\)',src):
  arg=hit.group(1).strip();rows.append([name,arg])
  if arg in ("gl.TEXTURE0","gl.TEXTURE1"):continue
  if name.endswith("labs/world/gpu-packed-backend.js") and arg in ("gl.TEXTURE2","gl.TEXTURE3"):continue
  if re.fullmatch(r"[A-Za-z_$][\w$]*",arg) and re.search(r"\b"+re.escape(arg)+r"\s*=\s*gl\.getParameter\(gl\.ACTIVE_TEXTURE\)",src):continue
  if arg=="saved.active" and re.search(r"\bactive\s*=\s*gl\.getParameter\(gl\.ACTIVE_TEXTURE\)",src) and re.search(r"\bsaved\s*=\s*\{active\s*,",src):continue
  bad.append([name,arg])
print(json.dumps({"observedCalls":rows,"unqualified":bad},indent=2))
if bad:raise SystemExit(1)
