// Source seam test only; real DOM/browser fixture separately exercises the exact modules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=process.argv[2]||'.';
const read=p=>fs.readFileSync(root+'/'+p,'utf8');
function imports(s){return s.replace(/^import .*;\n/gm,'')}
const node=()=>({style:{},classList:{toggle(){},contains(){return false}},setAttribute(){},append(){},addEventListener(){},contains(){return false},toggleAttribute(){},remove(){this.removed=true;}})
let stage,realm=false,attrs=new Set(),guideOpen=false,repositions=0,visibility,headStyles=[],shadowStyles=[],dailyDisposed=false;
globalThis.document={hidden:false,documentElement:{classList:{toggle(k,v){assert.equal(k,'realm-mouse');realm=v;} }},body:{append(x){stage=x}},head:{append(x){headStyles.push(x)}},createElement:node,addEventListener(k,fn){if(k==='visibilitychange')visibility=fn}};
const actualDaily=read('labs/world/native-daily-dive.js'),actualBridge=read('labs/world/native-ui-bridge.js'),controller=read('src/ui/daily-deep-dive.js');
const mount=new Function('initializeDailyDive','createCursorView',imports(actualDaily).replace('export function','function')+'\nreturn mountWorldDailyDive')(
 ()=>({host:{toggleAttribute(k,v){assert.equal(k,'data-native-avatar-presented');v?attrs.add(k):attrs.delete(k)}},shadow:{append(x){shadowStyles.push(x)}},menu:{get open(){return guideOpen}},reposition(){repositions++},dispose(){dailyDisposed=true;}}),()=>({querySelector(){return null}}));
const heading={step(){},steer(){},rest(){},angle:0,turning:false};
const args={heading,frameQueue:{request(){},cancel(){}},location:()=>null,move(){},resume(){},geometry:()=>({left:10,top:20,unit:2}),onOpen(){},onClose(){},reduce:{matches:false},resolveAsset:n=>'/Site/assets/'+n};
let d=mount(args);
assert.equal(headStyles.length,1);assert.equal(shadowStyles.length,1);
assert.equal(headStyles[0].textContent,'@font-face{font-family:DynaPuff;src:url("/Site/assets/fonts/dynapuff-latin.woff2") format("woff2");font-style:normal;font-weight:400 700;font-display:swap}');
assert(!shadowStyles[0].textContent.includes('@font-face'));assert(shadowStyles[0].textContent.includes(':host([data-native-avatar-presented]) .trigger'));
assert(read('src/styles/foundation.css').includes('@font-face{font-family:DynaPuff;src:url(../../assets/fonts/dynapuff-latin.woff2) format("woff2");font-style:normal;font-weight:400 700;font-display:swap}'));
assert(!realm&&!attrs.size); d.setAvatarPresented(true);assert(realm&&attrs.size===1);d.setAvatarPresented(false);assert(!realm&&!attrs.size);
d.resize();assert.equal(repositions,1);assert.equal(stage.style.width,'2688px');assert.equal(stage.style.height,'1512px');
assert(actualDaily.includes(':host([data-native-avatar-presented]) .trigger'));assert(!actualDaily.includes('.trigger,.tail{cursor:none'));
assert(controller.includes('function reposition(){invalidateBounds();if(menu.open){positionMenu();guide.queue()}}'));
assert(controller.includes('return {host,shadow,trigger,menu,reposition,dispose}'));
d.dispose();assert(dailyDisposed&&headStyles[0].removed&&stage.removed&&!realm);
let dailyArgs,mailArgs,mailOpen=false,shown=false,resume=[],released=[];
const source=imports(actualBridge).replaceAll('export function','function')+'\nreturn mountNativeWorldUi';
const bridge=new Function('createWorldFrameQueue','mountWorldDailyDive','initializeMailbox','createNativeMailboxHit',source)(
 ()=>({flush(){}}),a=>{dailyArgs=a;return {menu:{get open(){return guideOpen}},resize(){},contains(){return false},setAvatarPresented(v){shown=v}}},
 a=>{mailArgs=a; a.stage.addEventListener('open-mailbox',()=>{mailOpen=true;a.onOpen()});return {isOpen:()=>mailOpen,close(){mailOpen=false;a.onClose()}}},()=>()=>true);
let ui=bridge({map:{boxes:{mailbox:[0,0,1,1]}},masks:{},heading,clock:()=>1,reduce:{matches:false},location:()=>null,move(){},resume:(...p)=>resume.push(p),geometry:()=>({left:0,top:0,unit:1}),resolveAsset:n=>n,releaseWorldInput:k=>released.push(k)});
assert(!shown);ui.setAvatarPresented(true);assert(shown);
dailyArgs.onOpenRequest('dailyDive',1,'mouse');guideOpen=true;dailyArgs.onOpen();assert(!shown);ui.setAvatarPresented(true);assert(!shown);assert(!ui.action([0,0],1,0));assert.deepEqual(released,['dailyDive']);
dailyArgs.resume(7,8);dailyArgs.onClose();guideOpen=false;await Promise.resolve();assert.deepEqual(resume,[[7,8]]);assert(!shown);ui.setAvatarPresented(true);assert(shown);
ui.resize();assert(!shown);ui.setAvatarPresented(true);assert(shown);document.hidden=true;visibility();assert(!shown);ui.setAvatarPresented(true);assert(!shown);document.hidden=false;
assert(ui.action([0,0],1,1));assert(!shown);ui.setAvatarPresented(true);assert(!shown);assert(!dailyArgs.canOpen());ui.closeMailbox();await Promise.resolve();ui.setAvatarPresented(true);assert(shown);
console.log('Native Daily Dive document-scoped original DynaPuff face/disposal, pointer fallback, modal ownership, close handoff, resize, hidden-state guards PASS (source seams only)');
