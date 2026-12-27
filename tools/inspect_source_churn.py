"""Diagnostic readback of registered and conservative world source changes.

Never use this run as a frame benchmark: reading source pixel data forces
canvas completion. The staged build must expose the opt-in source snapshot.
"""
from argparse import ArgumentParser
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,travel,artifact
import json
class PreviewRoute(HTMLParser):
    route=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='meta' and a.get('http-equiv','').lower()=='refresh':
            self.route=a['content'].split('url=',1)[1]
def preview_url(root,port):
    parser=PreviewRoute();parser.feed((root/'try/index.html').read_text())
    if not parser.route:raise ValueError('Missing staged preview route')
    url=urljoin(f'http://127.0.0.1:{port}/try/',parser.route)
    return url+('&' if '?' in url else '?')+'debug=sources'
def inspect(root,out):
    server=server_for(root)
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch()
            page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
            errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
            url=preview_url(root,server.server_port)
            samples={};native_layers={}
            for cache in ('cold','warm'):
                page.goto(url,wait_until='domcontentloaded')
                try:
                    page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true && !!document.querySelector('#layered-stage')?.sceneV2SourceStats",timeout=30000)
                except Exception:
                    print(page.evaluate("()=>({url:location.href,modern:document.documentElement.classList.contains('layered-home'),stats:document.querySelector('#layered-stage')?.sceneV2Stats?.(),diagnostic:typeof document.querySelector('#layered-stage')?.sceneV2SourceStats})"),errors,flush=True)
                    raise
                rect=page.locator('#layered-stage').bounding_box()
                travel(page,rect,[(.18,.72),(.44,.61),(.68,.54),(.83,.73),(.52,.76),(.23,.42),(.50,.54)],5)
                page.wait_for_timeout(1500)
                native_layers[cache]=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return [...s.children].map(el=>{
                    const style=getComputedStyle(el),r=el.getBoundingClientRect();
                    return {id:el.id,tag:el.tagName,hidden:el.hidden,marked:el.hasAttribute('data-scene-v2-source'),z:style.zIndex,
                        opacity:style.opacity,visibility:style.visibility,display:style.display,mask:style.maskImage,
                        objectFit:style.objectFit,transform:style.transform,rect:[r.x,r.y,r.width,r.height]};
                  }).filter(r=>!r.hidden&&!r.marked&&r.display!=='none'&&r.visibility==='visible'&&Number(r.opacity)>0&&r.rect[2]>0&&r.rect[3]>0);}""")
                snapshots=[]
                for _ in range(5):
                    snapshots.append(page.evaluate("""async()=>{const s=document.querySelector('#layered-stage'),rows=s.sceneV2SourceStats();
                        return Promise.all(rows.filter(r=>r.visible).map(async r=>{
                           if(!r.conservative||r.kind!=='CANVAS'||!r.elementId)return r;
                           const c=document.getElementById(r.elementId);
                           if(!c)return r;
                           try{const b=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
                             if(b){const hash=await crypto.subtle.digest('SHA-256',await b.arrayBuffer());
                               r.pngHash=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');}
                           }catch(e){r.readError=String(e);}
                           return r;
                        }));
                    }"""))
                    page.wait_for_timeout(500)
                samples[cache]=snapshots
            result={'artifact':artifact(root),'browser':browser.version,'samples':samples,'native_layers':native_layers,'errors':errors}
            out.write_text(json.dumps(result,indent=2)+'\n')
            browser.close()
    finally:server.shutdown();server.server_close()
if __name__=='__main__':
    p=ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--output',type=Path,required=True)
    a=p.parse_args();inspect(a.root.resolve(),a.output)
