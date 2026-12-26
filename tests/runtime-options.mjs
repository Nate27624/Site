import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {parseRuntimeOptions,selectedRuntimeOptions,runtimeOptionKeys,compactDefaults,resolveRuntimeOptions,runtimePreset} from '../src/app/runtime-options.js';
const source=fs.readFileSync(new URL('../src/app/route-scene.js',import.meta.url),'utf8');
const route=(search)=>{
 let layered=false;
 vm.runInNewContext(source,{URLSearchParams,location:{search,protocol:'https:'},
  document:{documentElement:{classList:{add:c=>{if(c==='layered-home')layered=true}}}}});
 return layered;
};
assert.deepEqual(selectedRuntimeOptions(parseRuntimeOptions('')),{});
for(const key of runtimeOptionKeys){
 const query='?view=full&'+key+'=sample';
 assert(route(query),key+' must remain a modern route');
 assert.deepEqual(selectedRuntimeOptions(parseRuntimeOptions(query)),{[key]:'sample'});
}
const selected=parseRuntimeOptions('?view=full&prime=budget&batch=live-screen&fallbody=crop&debug=1&debug=0&measure=1&other=ignored');
assert(Object.isFrozen(selected));
assert.deepEqual(selectedRuntimeOptions(selected),{batch:'live-screen',debug:'1',fallbody:'crop',measure:'1',prime:'budget'});
assert(!route('?view=full&other=ignored'));
assert(route('?scene=layered&other=ignored'));
assert(!route('?view=legacy&batch=live'));
console.log('Diagnostic options are parsed consistently, reported locally, and remain on the modern route.');

const requested=parseRuntimeOptions('?view=full');
const compact=resolveRuntimeOptions(requested,'light');
assert.deepEqual(selectedRuntimeOptions(compact),compactDefaults);
assert.equal(runtimePreset(requested,'light'),'compact-prepared');
assert.equal(runtimePreset(requested,'detail'),'native');
assert.deepEqual(selectedRuntimeOptions(resolveRuntimeOptions(requested,'detail')),{});
assert.deepEqual(selectedRuntimeOptions(resolveRuntimeOptions(parseRuntimeOptions('?perf=native'),'light')),{perf:'native'});
const explicit=resolveRuntimeOptions(parseRuntimeOptions('?kitchen=native&pond=native&depth=watch'),'light');
assert.equal(explicit.kitchen,'native');assert.equal(explicit.pond,'native');assert.equal(explicit.depth,'watch');
assert.equal(explicit.furniture,'baked');
assert(Object.isFrozen(compact));
console.log('Compact defaults, detail preservation and explicit native comparison are deterministic.');
