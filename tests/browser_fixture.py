"""Core interaction tests can run against immutable production bytes."""
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit
import json
import os

RELEASE=os.environ.get('REALM_RELEASE_TEST')=='1'
BUILD=None
WATCH="""(()=>{
 if(window.__releaseWatchInstalled)return;
 window.__releaseWatchInstalled=true;window.__releaseFallbacks=[];window.__releaseLifecycle=[];
 let active=false,last;
 const watch=()=>{const s=document.querySelector('#layered-stage'),state=s?.dataset.sceneV2;
  if(!state||state===last)return;
  if(state==='active')active=true;
  if(active&&state==='native-fallback')window.__releaseFallbacks.push(performance.now());
  window.__releaseLifecycle.push({state,t:performance.now(),failure:s.sceneV2Stats?.().failure??null});last=state;
 };
 new MutationObserver(watch).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-scene-v2']});
})()"""
def release_root(source_root: Path):
    global BUILD
    if not RELEASE:return source_root
    root=Path(os.environ['REALM_BUILD_DIR']).resolve()
    if not (root/'.realm-build').is_file():raise ValueError('Expected an actual staged release directory')
    BUILD=json.loads((root/'build-info.json').read_text())
    return root

def assert_release(page):
    if not RELEASE:return
    state=page.evaluate("""()=>({script:[...document.scripts].filter(s=>s.type==='module').map(s=>new URL(s.src).pathname),
      styles:[...document.querySelectorAll('link[rel=stylesheet]')].map(s=>new URL(s.href).pathname),
      active:document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true,
      fallback:window.__releaseFallbacks??[],lifecycle:window.__releaseLifecycle??[]})""")
    assert '/'+BUILD['main'] in state['script'],state
    assert '/'+BUILD['style'] in state['styles'],state
    assert state['active'] and not state['fallback'],state

def settle(page):
    page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
    assert_release(page)

def visit(page,url,**kwargs):
    if not RELEASE:return page.goto(url,**kwargs)
    # Test what a visitor gets, not injected renderer flags. Source-only
    # hook tests are not in the release group.
    parsed=urlsplit(url)
    actual=urlunsplit((parsed.scheme,parsed.netloc,'/try/','',''))
    page.add_init_script(WATCH)
    result=page.goto(actual,**kwargs)
    page.wait_for_url('**/?*batch=*',timeout=30000)
    settle(page)
    return result

def reload_home(page,**kwargs):
    if RELEASE:assert_release(page)
    result=page.reload(**kwargs)
    if RELEASE:settle(page)
    return result
