const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('src/app/route-scene.js','utf8');
function layered(search,protocol='https:'){
 const classes=new Set();
 vm.runInNewContext(source,{URLSearchParams,location:{search,protocol},document:{documentElement:{classList:{add:c=>classes.add(c)}}}});
 return classes.has('layered-home');
}
for(const key of ['view','v','gpu','batch','debug','render','kitchen','depth','depthmask','paint','pond','preload','furniture','surface','prime','kitchenPresent','measure','fallbody']){
 assert(layered(key==='view'?'?view=full':'?view=full&'+key+'=test'),key+' must keep the modern route');
}
assert(layered('?view=full&surface=image&prime=visible&furniture=baked'));
assert(layered('?scene=layered&unknown=1'));
assert(!layered('?scene=legacy'));
assert(!layered('?view=full&stairs=layers'));
assert(!layered('', 'file:'));
console.log('Default, diagnostic, explicit modern, and legacy routes remain distinct.');
