"""Prepare a version-pinned, opt-in same-site test route. Never deploys.

Requires the current approved main workflow as input; exact known
anchors prevent silently altering a newer release or existing routes.
The caller must review the diff and obtain authorization before any
publication. Only the opt-in /test/ and /next/ paths are added.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--base-workflow",type=Path,required=True)
p.add_argument("--pin",required=True)
p.add_argument("--artifact",type=Path,required=True)
p.add_argument("--source-backing",choices=("native","scene"),default="scene")
p.add_argument("--out",type=Path,required=True)
a=p.parse_args()
if not re.fullmatch(r"[0-9a-f]{40}",a.pin):p.error("Pin must be an exact commit SHA")
info=json.loads((a.artifact/"build-info.json").read_text());rev=info["revision"]
if not re.fullmatch(r"[0-9a-f]{12}",rev):p.error("Unexpected build revision")
js=hashlib.sha256((a.artifact/info["main"]).read_bytes()).hexdigest()
css=hashlib.sha256((a.artifact/info["style"]).read_bytes()).hexdigest()
s=a.base_workflow.read_text()
def inject(old,new):
    global s
    if s.count(old)!=1:raise ValueError("Base workflow has changed; inspect rather than replacing an unknown route: "+old)
    s=s.replace(old,new,1)
inject("      - uses: actions/configure-pages@v5",f"""      - uses: actions/checkout@v4
        with:
          ref: {a.pin}
          path: next-candidate
          persist-credentials: false
      - uses: actions/configure-pages@v5""")
inject("          python - <<'PY'\n          from pathlib import Path","""          (cd next-candidate && npm ci --ignore-scripts && python tools/build_site.py --output ../_next)
          python - <<'PY'
          from pathlib import Path""")
# Python heredoc embedded in YAML; replace only a fully recognized boundary.
new="""          # Add an explicitly version-pinned trial, not an OS-specific product.
          next_source=Path('_next')
          n=json.loads((next_source/'build-info.json').read_text())
          assert n['revision']=='@REV@',n
          assert hashlib.sha256((next_source/n['main']).read_bytes()).hexdigest()=='@JS@'
          assert hashlib.sha256((next_source/n['style']).read_bytes()).hexdigest()=='@CSS@'
          assert not (root/'next').exists() and not (root/'test').exists()
          shutil.copytree(next_source,root/'next')
          trial='../next/?view=full&amp;render=light&amp;input=frame&amp;kitchenMasonry=baked&amp;batch=scene-v2-sharp-gpu-composite&amp;canvas2d=@BACK@'
          (root/'test').mkdir()
          (root/'test/index.html').write_text(f'<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url={trial}"><title>Performance test</title><a href="{trial}">Open performance test</a>')
          index=root/'next/index.html';html=index.read_text();assert '</body>' in html
          index.write_text(html.replace('</body>',badge+'</body>',1))
          assert json.loads((root/'next/build-info.json').read_text())==n
          assert hashlib.sha256((root/'next'/n['main']).read_bytes()).hexdigest()=='@JS@'
          print('Root and previous test routes unchanged; new exact trial is',n['revision'])"""
def fill(text):
    return text.replace("@REV@",rev).replace("@JS@",js).replace("@CSS@",css).replace("@BACK@",a.source_backing)
inject("          print('Root and native beta unchanged; isolated GPU trial is',g['revision'])",fill(new))
inject("              print('Real opt-in GPU route boots, including safe fallback:',page.locator('#gpu-trial-status').inner_text())\n              browser.close()",fill("""              print('Real opt-in GPU route boots, including safe fallback:',page.locator('#gpu-trial-status').inner_text())
              page.close()
              page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
              errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
              page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 and not r.url.endswith('favicon.ico') else None)
              page.goto(f'http://127.0.0.1:{server.server_port}/test/',wait_until='domcontentloaded')
              page.wait_for_function("['active','native-fallback'].includes(document.querySelector('#layered-stage')?.dataset.sceneV2)",timeout=90000)
              assert 'batch=scene-v2-sharp-gpu-composite' in page.url and 'canvas2d=@BACK@' in page.url,page.url
              assert page.evaluate("document.documentElement.dataset.realmBuild")=='@REV@'
              assert page.locator('#gpu-trial-status').inner_text() in ('GPU active','Native fallback')
              page.mouse.move(550,400);page.wait_for_function("!document.querySelector('#layered-player').hidden")
              assert not errors,errors
              print('Nested candidate route boots:',page.locator('#gpu-trial-status').inner_text())
              browser.close()"""))
inject("              print('Nested retained GPU atlas correctness fixture passed; not a hardware FPS claim.')\n              browser.close()",fill("""              print('Nested retained GPU atlas correctness fixture passed; not a hardware FPS claim.')
              page.close()
              page=browser.new_page(viewport={'width':1024,'height':576});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
              page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 and not r.url.endswith('favicon.ico') else None)
              page.goto(f'http://127.0.0.1:{server.server_port}/next/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&canvas2d=@BACK@',wait_until='domcontentloaded')
              page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
              assert page.evaluate("document.querySelector('#layered-stage').sceneV2Stats().backend")=='webgl2'
              assert page.locator('#gpu-trial-status').inner_text()=='GPU active'
              assert page.evaluate("document.documentElement.dataset.realmBuild")=='@REV@'
              assert not errors,errors
              print('New candidate actual GL fixture passed; no hardware FPS claim.')
              browser.close()"""))
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(s)
print(json.dumps({"pin":a.pin,"revision":rev,"mainSha256":js,"styleSha256":css,"sourceBacking":a.source_backing,"route":"test/","published":False}))
