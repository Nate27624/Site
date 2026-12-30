import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../tools/world_startup_probe.js',import.meta.url),'utf8');

function fixture(eager) {
  let now=0, id=0, ready=false, observer;
  const callbacks=new Map();
  function raf(fn) {
    assert.equal(typeof fn,'function');
    callbacks.set(++id,fn);
    return id;
  }
  const sandbox={
    performance:{now:()=>now},
    document:{querySelector:()=>ready?{}:null},
    MutationObserver: class {constructor(fn){observer=fn} observe(){}},
    requestAnimationFrame:raf,
    cancelAnimationFrame:n=>callbacks.delete(n),
    world:{frames:0},
  };
  sandbox.window=sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source,sandbox);
  const advance=(t,ms=0)=>{
    now=t+ms;
    const batch=[...callbacks];
    callbacks.clear();
    for(const [_,fn] of batch) fn.call(sandbox,t);
  };
  if(eager){ now=4; ready=true; observer(); }
  advance(16);
  assert.equal(sandbox.startup.firstRenderCompletedMs,null);
  if(eager) assert.equal(sandbox.startup.ready,4);
  const deleted=sandbox.requestAnimationFrame(()=>{ throw Error('canceled callback ran') });
  sandbox.cancelAnimationFrame(deleted);
  sandbox.requestAnimationFrame(()=>{}); // unrelated callback
  advance(32);
  assert.equal(sandbox.startup.firstRenderCompletedMs,null);
  sandbox.requestAnimationFrame(function(t){
    assert.equal(this,sandbox);
    assert.equal(t,48);
    now+=130;
    sandbox.world.frames++;
    if(!eager) ready=true;
  });
  advance(48);
  assert.equal(sandbox.startup.firstRenderCompletedMs,178);
  assert.equal(sandbox.startup.firstRenderCallbackStartedMs,48);
  assert.equal(sandbox.startup.firstRenderRafTimestampMs,48);
  assert.equal(sandbox.startup.firstRenderCallbackDurationMs,130);
  assert.equal(sandbox.startup.ready,eager?4:178);
  assert.deepEqual([...sandbox.startup.frames],[16,32,48]);
  assert.equal(sandbox.startup.framesBefore,0);
  assert.equal(sandbox.startup.framesAfter,1);
  assert.equal(sandbox.requestAnimationFrame,raf); // not measuring subsequent frames
  advance(64);
  assert.equal(callbacks.size,0); // heartbeat terminates at actual first render
  assert.deepEqual([...sandbox.startup.frames],[16,32,48]);
}
fixture(true);
fixture(false);
console.log('Startup probe measures first completed world RAF identically for eager and render-ready arms; native cancellation and callback semantics retained.');
