// Native CDP activation in ten real Chrome tabs, patterned on the proven
// world_ten_tabs.mjs harness. No Playwright focus emulation or forced state.
// Measures actual parked frames and source scratch lifecycle, not scanout.
import {spawn} from "node:child_process";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as sleep} from "node:timers/promises";
import assert from "node:assert/strict";
const url=new URL(process.argv[2]);assert.equal(url.hostname,"127.0.0.1");
const out=process.argv[3],dims=[1536,791,2.5],[width,height,deviceScaleFactor]=dims;
const executable=process.env.REALM_CHROME_PATH??(process.platform==="win32"?join(process.env.PROGRAMFILES,"Google/Chrome/Application/chrome.exe"):process.platform==="darwin"?"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome":"/usr/bin/chromium");
const profile=mkdtempSync(join(tmpdir(),"small-motion-native-tabs-"));
const args=["--no-first-run","--no-default-browser-check","--disable-search-engine-choice-screen","--remote-debugging-port=0","--user-data-dir="+profile,"--window-size="+width+","+(height+109),"about:blank"];
if(process.env.LAB_NO_SANDBOX==="1")args.unshift("--no-sandbox");
const browser=spawn(executable,args,{stdio:["ignore","ignore","inherit"]});let browserError;browser.on("error",e=>browserError=e);
const report={host:process.platform,physicalDeviceVerified:false,headless:false,viewport:dims,tabCount:10,observations:[],pass:false,errors:[]};
let ws;
function save(){writeFileSync(out,JSON.stringify(report,null,2)+"\n");}
const INIT=`(()=>{
 const nativeRAF=window.requestAnimationFrame.bind(window),nativeCancel=window.cancelAnimationFrame.bind(window),pending=new Set(),s={requests:0,callbacks:0,hiddenCallbacks:0,cancels:0};
 window.requestAnimationFrame=f=>{let id=nativeRAF(t=>{pending.delete(id);s.callbacks++;if(document.hidden)s.hiddenCallbacks++;f(t)});pending.add(id);s.requests++;return id;};
 window.cancelAnimationFrame=id=>{pending.delete(id);s.cancels++;return nativeCancel(id);};
 window.smallMotionRafSnapshot=()=>({...s,pending:pending.size});
})();`;
try{
 let port,path;
 for(let i=0;i<300;i++){if(browserError)throw browserError;if(browser.exitCode!==null)throw Error("Chrome exited");try{[port,path]=readFileSync(join(profile,"DevToolsActivePort"),"utf8").split("\n");break;}catch{await sleep(100)}}
 assert(port&&path,"Chrome did not expose DevToolsActivePort");
 ws=new WebSocket("ws://127.0.0.1:"+port+path);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 let id=0;const pending=new Map();
 ws.onmessage=({data})=>{const m=JSON.parse(data),cb=pending.get(m.id);if(cb){pending.delete(m.id);cb(m);}};
 function send(method,params={},sessionId){const next=++id;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(next);reject(Error(method+" timeout"))},30000);pending.set(next,m=>{clearTimeout(timer);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result)});ws.send(JSON.stringify({id:next,method,params,sessionId}));});}
 report.browser=await send("Browser.getVersion");
 async function create(background){const {targetId}=await send("Target.createTarget",{url:"about:blank",background,newWindow:false});const {sessionId}=await send("Target.attachToTarget",{targetId,flatten:true});await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor,mobile:false},sessionId);await send("Page.addScriptToEvaluateOnNewDocument",{source:INIT},sessionId);return {targetId,sessionId};}
 const activate=t=>send("Target.activateTarget",{targetId:t.targetId});
 const navigate=t=>send("Page.navigate",{url:url.href},t.sessionId);
 const evalPage=async(t,expression)=>(await send("Runtime.evaluate",{expression,returnByValue:true},t.sessionId)).result.value;
 async function state(t){return evalPage(t,`(()=>{const c=document.querySelector('canvas'),w=window.world;return {hidden:document.hidden,ready:!!c?.hasAttribute('data-ready'),canvases:document.querySelectorAll('canvas').length,backing:c?c.width*c.height:0,frames:w?.frames??0,clock:w?.time??0,parked:w?.parked??false,rocket:w?.rocketState?.()??null,puppy:w?.puppyState?.()??null,raf:window.smallMotionRafSnapshot?.()??null}})()`);}
 async function waitFor(fn,label){for(let i=0;i<400;i++){const value=await fn();if(value)return value;await sleep(150);}throw Error("Timed out: "+label);}
 function parked(s){
  return s.hidden&&s.parked&&!s.ready&&s.backing===1&&s.canvases===1&&
    s.rocket?.scratchPixels===0&&s.puppy?.scratchPixels===0&&s.puppy?.alphaBytes===0&&s.raf?.pending===0;
 }
 function visible(s){return !s.hidden&&!s.parked&&s.ready&&s.backing>1&&s.canvases===1&&s.frames>3&&s.rocket?.scratchPixels>0&&s.puppy?.scratchPixels>0;}
 const tabs=[];const states=()=>Promise.all(tabs.map(state));
 const unit=Math.min((width-2*Math.min(26,Math.max(8,width*.012)))/1344,height/862),left=(width-1344*unit)/2,top=(height-756*unit)/2;
 const x=left+899*unit,y=top+634*unit;
 async function clickDog(t){
  await send("Input.dispatchMouseEvent",{type:"mouseMoved",x,y,button:"none"},t.sessionId);
  await send("Input.dispatchMouseEvent",{type:"mousePressed",x,y,button:"left",clickCount:1},t.sessionId);
  await send("Input.dispatchMouseEvent",{type:"mouseReleased",x,y,button:"left",clickCount:1},t.sessionId);
 }
 for(let i=0;i<10;i++){
  const t=await create(i!==0);tabs.push(t);await activate(t);await navigate(t);
  const ready=await waitFor(async()=>{const all=await states();return all.every((s,j)=>j===i?visible(s):parked(s))?all:null;},"tab "+i+" ready and previous parked");
  await clickDog(t);
  const clicked=await waitFor(async()=>{const s=await state(t);return s.puppy?.serial===1&&s.puppy?.alphaBytes===3072&&s.puppy?.alphaReads>0?s:null;},"actual dog click and exact source alpha on tab "+i);
  report.observations.push({index:i,states:ready,clicked});save();
 }
 const before=await states();assert(before.every((s,i)=>i===9?visible(s):parked(s)));
 await sleep(1200);const after=await states();
 for(let i=0;i<9;i++){
  const a=before[i],b=after[i];assert(parked(b));assert.equal(a.frames,b.frames);assert.equal(a.clock,b.clock);
  assert.equal(a.rocket.paints,b.rocket.paints);assert.equal(a.puppy.paints,b.puppy.paints);assert.equal(a.puppy.alphaReads,b.puppy.alphaReads);
  assert.equal(a.raf.callbacks,b.raf.callbacks);assert.equal(a.raf.requests,b.raf.requests);assert.equal(a.raf.hiddenCallbacks,b.raf.hiddenCallbacks);
 }
 assert(after[9].frames>before[9].frames,"Foreground didn't render");report.dwell={before,after};
 const firstOld=after[0],start=performance.now();await activate(tabs[0]);
 const settled=await waitFor(async()=>{const all=await states();return all.every((s,i)=>i===0?visible(s)&&s.frames>firstOld.frames:parked(s))?all:null},"first returned native visibility");
 report.return={elapsedMs:performance.now()-start,firstOld,settled};
 assert.equal(settled[0].puppy.serial,firstOld.puppy.serial);
 assert(settled[0].rocket.paints>firstOld.rocket.paints&&settled[0].puppy.paints>firstOld.puppy.paints);
 report.pass=true;save();
 for(const t of tabs)await send("Target.closeTarget",{targetId:t.targetId});
}catch(error){report.errors.push(String(error));save();}
finally{try{ws?.close();}catch{}browser.kill();await sleep(300);try{rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});}catch{}}
console.log(JSON.stringify({pass:report.pass,errors:report.errors,tabCount:report.tabCount,returnMs:report.return?.elapsedMs},null,2));process.exitCode=report.pass?0:1;
