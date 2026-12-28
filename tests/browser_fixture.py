"""Core interaction tests can run against immutable production bytes."""
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit
import json
import os

RELEASE=os.environ.get('REALM_RELEASE_TEST')=='1'
# Explicit test target only; the normal release gate still goes through the
# deployed /try/ redirect and strictly requires the active GPU route.
PRESENTATION=os.environ.get('REALM_RELEASE_PRESENTATION','published')
if PRESENTATION not in ('published','native-static'):raise ValueError('Unknown release presentation')
NATIVE_QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native-atlas-view'
# Preserve the original GPU assertion for published and source tests.
# The explicit native test route must stay deliberately native, not fall
# back from an attempted compositor. No assertion is removed.
PRESENTATION_READY = ("s=>{const p=s.sceneV2Stats?.();return s.dataset.sceneV2==='native-static'&&p?.nativeSelected===true&&!p?.failure&&p?.graphPrepares===0&&!document.querySelector('#realm-v2-scene')}"
    if RELEASE and PRESENTATION=='native-static' else "s=>!s.sceneV2Stats||s.sceneV2Stats().active")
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
      native:(()=>{const s=document.querySelector('#layered-stage'),p=s?.sceneV2Stats?.();return s?.dataset.sceneV2==='native-static'&&p?.nativeSelected===true&&!p?.failure&&p?.graphPrepares===0&&!document.querySelector('#realm-v2-scene')})(),
      fallback:window.__releaseFallbacks??[],lifecycle:window.__releaseLifecycle??[]})""")
    assert '/'+BUILD['main'] in state['script'],state
    assert '/'+BUILD['style'] in state['styles'],state
    assert (state['native'] if PRESENTATION=='native-static' else state['active']) and not state['fallback'],state

def settle(page):
    if PRESENTATION=='native-static':
        page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.sourceOwners===52&&s.staticEffectCoordinatorStats()?.regions.reduce((n,r)=>n+r.atlasViews,0)===39&&s.kitchenPresentationProgress?.earlyDirect===35}""",timeout=90000)
    else:page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
    assert_release(page)

def visit(page,url,**kwargs):
    if not RELEASE:return page.goto(url,**kwargs)
    # Test what a visitor gets, not injected renderer flags. Source-only
    # hook tests are not in the release group.
    parsed=urlsplit(url)
    actual=urlunsplit((parsed.scheme,parsed.netloc,'/',NATIVE_QUERY,'')) if PRESENTATION=='native-static' else urlunsplit((parsed.scheme,parsed.netloc,'/try/','',''))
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
