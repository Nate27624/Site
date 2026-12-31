import assert from "node:assert/strict";
import {previewLayout,validPreviewBacking,pointerWorld,guideCss,createPreviewResizeController,
 LOGICAL_WIDTH,LOGICAL_HEIGHT,LIVE_MAX_WIDTH,LIVE_MAX_HEIGHT} from "./native-preview-layout.js";
assert.deepEqual(previewLayout({fixture:true,dpr:99}),{cssWidth:255,cssHeight:273,backingWidth:255,backingHeight:273});
const wide=previewLayout({viewportWidth:900,viewportHeight:760,dpr:1});
assert.deepEqual(wide,{cssWidth:433,cssHeight:464,backingWidth:434,backingHeight:464});
const retina=previewLayout({viewportWidth:900,viewportHeight:760,dpr:2});
assert.equal(retina.cssWidth,wide.cssWidth);assert.equal(retina.cssHeight,wide.cssHeight);
assert.equal(retina.backingWidth,LIVE_MAX_WIDTH);assert.equal(retina.backingHeight,LIVE_MAX_HEIGHT);
const narrow=previewLayout({viewportWidth:320,viewportHeight:568,dpr:2});
assert.equal(narrow.cssWidth,296);assert(narrow.cssHeight<=408);
const short=previewLayout({viewportWidth:640,viewportHeight:320,dpr:1});
assert(short.cssHeight<=160);assert(short.cssWidth<=616);
for(const w of [1,24,25,27,100,320,375,600,900,3840])
 for(const h of [1,159,160,162,180,320,568,760,2160])
  for(const dpr of [.5,1,1.25,1.5,2,3,4]){
   const q=previewLayout({viewportWidth:w,viewportHeight:h,dpr});
   assert(q.cssWidth<=Math.max(1,w-24));assert(q.cssHeight<=Math.max(1,h-160));
   assert(q.backingWidth>=q.cssWidth&&q.backingHeight>=q.cssHeight);
   assert(validPreviewBacking(q.backingWidth,q.backingHeight),JSON.stringify(q));
  }
assert(!validPreviewBacking(574,614));assert(!validPreviewBacking(573,1));assert(!validPreviewBacking(255.5,273));
const project=[1.206186104263341,1.2053364269141533,198.94293793503476-455,63.8828306264501-246];
const guided=[[255,210],[277,230],[299,207],[319,207],[341,215],[270.8683401639344,328.8713756443299],[304.34746413934425,321.7313949742268],[338.5705686475414,313.8774162371134],[300,230],[340,270],[355,290],[360,320],[365,335],[360,340],[350,350],[355,335],[320,250]];
for(const layout of [wide,retina,narrow,short])for(const p of guided){
 const [x,y]=guideCss(p,project,layout.cssWidth,layout.cssHeight);
 const rect={left:19.5,top:123.125,width:layout.cssWidth,height:layout.cssHeight};
 assert(x>=0&&x<=rect.width&&y>=0&&y<=rect.height);
 const mapped=pointerWorld(x+rect.left,y+rect.top,rect,project);
 assert(Math.abs(mapped[0]-p[0])<1e-9&&Math.abs(mapped[1]-p[1])<1e-9);
}
let visible=true,measured=wide,applied=[],draws=0,resizes=[],serial=0,timers=new Map();
const r=createPreviewResizeController({initial:wide,measure:()=>measured,applyCss:x=>applied.push(x),requestDraw:()=>draws++,
 resizeBacking:(w,h)=>resizes.push([w,h]),canWork:()=>visible,
 schedule:fn=>{timers.set(++serial,fn);return serial},cancel:n=>timers.delete(n)});
r.refresh();assert.equal(timers.size,0);assert.equal(draws,0);
measured=narrow;r.refresh();assert.equal(applied.length,1);assert.equal(timers.size,1);assert.equal(resizes.length,0);
measured=short;r.refresh();assert.equal(applied.length,2);assert.equal(timers.size,1);assert.equal(draws,0);
const [id,fn]=timers.entries().next().value;timers.delete(id);fn();
assert.equal(draws,1);assert.equal(resizes.length,0);assert(r.commit());assert.deepEqual(resizes,[[short.backingWidth,short.backingHeight]]);
assert(!r.commit());r.refresh();assert.equal(timers.size,0);
measured=retina;r.refresh();assert.equal(timers.size,1);visible=false;r.park();assert.equal(timers.size,0);assert(!r.refresh());assert(!r.commit());
visible=true;r.refresh({immediate:true});assert.equal(draws,2);assert(r.commit());assert.equal(resizes.length,2);
r.installed(retina);assert(!r.commit());assert.equal(r.snapshot().backingCommits,2);
console.log("PASS exact fixture, bounded DPR 1/2 and viewport sweep, all 17 guide↔pointer roundtrips, settled resize/park/resume");
