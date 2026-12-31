import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createInterface} from 'node:readline';
const origin=new URL(process.argv[2]).origin;
const profile=mkdtempSync(join(tmpdir(),'realm-native-tabs-'));
const executable=process.env.REALM_CHROME_PATH??(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':process.platform==='win32'?join(process.env.PROGRAMFILES,'Google/Chrome/Application/chrome.exe'):'/usr/bin/chromium');
const args=['--no-first-run','--no-default-browser-check','--disable-search-engine-choice-screen','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=900,869','about:blank'];
const browser=spawn(executable,args,{stdio:['ignore','ignore','inherit']});
let browserError;
browser.on('error',e=>browserError=e);
let ws,next=0,closed=false;
const waiting=new Map(),events=[],sessionURLs=new Map(),requestURLs=new Map();
function send(method,params={},sessionId){
 const id=++next;
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{waiting.delete(id);reject(Error(method+' timeout'))},30000);
  waiting.set(id,m=>{clearTimeout(timer);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result)});
  ws.send(JSON.stringify({id,method,params,sessionId}));
 });
}
function push(event){events.push(event)}
async function cleanup(){
 if(closed)return;closed=true;
 if(ws?.readyState===1){try{await Promise.race([send('Browser.close'),sleep(1000)])}catch{}}
 try{ws?.close()}catch{}
 if(browser.exitCode===null)browser.kill();
 for(let i=0;i<40&&browser.exitCode===null;i++)await sleep(75);
 for(let i=0;i<10;i++){try{rmSync(profile,{recursive:true,force:true});break}catch{await sleep(200)}}
}
try{
 let port,path;
 for(let i=0;i<300;i++){
  if(browserError)throw browserError;
  if(browser.exitCode!==null)throw Error('Chrome exited');
  try{[port,path]=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n');if(port&&path)break}catch{}await sleep(100)
 }
 if(!port||!path)throw Error('Chrome did not expose CDP');
 ws=new WebSocket('ws://127.0.0.1:'+port+path);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=({data})=>{
  const m=JSON.parse(data),cb=waiting.get(m.id);
  if(cb){waiting.delete(m.id);cb(m);return}
  const p=m.params??{},sid=m.sessionId;
  if(m.method==='Runtime.exceptionThrown'){
   push({kind:'pageError',url:sessionURLs.get(sid)??'',error:p.exceptionDetails?.exception?.description??p.exceptionDetails?.text??'Runtime exception'})
  }else if(m.method==='Network.requestWillBeSent'){
   requestURLs.set((sid??'')+':'+p.requestId,p.request?.url??'');
  }else if(m.method==='Network.responseReceived'){
   push({kind:'response',url:p.response?.url,status:p.response?.status})
  }else if(m.method==='Network.loadingFailed'){
   const key=(sid??'')+':'+p.requestId;push({kind:'failed',url:sessionURLs.get(sid)??'',requestURL:requestURLs.get(key)??'',failed:p.errorText});requestURLs.delete(key)
  }else if(m.method==='Network.loadingFinished'){
   requestURLs.delete((sid??'')+':'+p.requestId)
  }else if(m.method==='Fetch.requestPaused'){
   const u=new URL(p.request.url),bad=['http:','https:'].includes(u.protocol)&&u.origin!==origin;
   if(bad)push({kind:'foreign',url:u.href});
   send(bad?'Fetch.failRequest':'Fetch.continueRequest',bad?{requestId:p.requestId,errorReason:'BlockedByClient'}:{requestId:p.requestId},sid).catch(e=>push({kind:'bridgeError',error:String(e)}))
  }
 };
 console.log(JSON.stringify({boot:true,args:args.map(a=>a.startsWith('--user-data-dir=')?'--user-data-dir=<temporary>':a)}));
 const input=createInterface({input:process.stdin,crlfDelay:Infinity});
 for await(const line of input){
  let req;
  try{
   req=JSON.parse(line);
   let result;
   if(req.method==='bridge.shutdown'){
    await cleanup();console.log(JSON.stringify({ok:true,events:events.splice(0)}));break
   }
   if(req.method==='bridge.drain')result=null;
   else if(req.method==='bridge.attach'){
    const {sessionId}=await send('Target.attachToTarget',{targetId:req.params.targetId,flatten:true});
    sessionURLs.set(sessionId,'about:blank');
    await send('Runtime.enable',{},sessionId);
    await send('Network.enable',{},sessionId);
    await send('Page.enable',{},sessionId);
    // Same native device/CSS size method as prior successful ten-tab driver.
    // No focus emulation, visibility override, throttling/focus launch flags.
    await send('Emulation.setDeviceMetricsOverride',{width:900,height:760,deviceScaleFactor:1,mobile:false},sessionId);
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]},sessionId);
    await send('Fetch.enable',{patterns:[{urlPattern:'http://*'},{urlPattern:'https://*'}]},sessionId);
    result={sessionId};
   }else{
    if(req.method==='Page.navigate')sessionURLs.set(req.sessionId,req.params.url);
    result=await send(req.method,req.params??{},req.sessionId)
   }
   console.log(JSON.stringify({ok:true,result,events:events.splice(0)}))
  }catch(e){console.log(JSON.stringify({ok:false,error:String(e),events:events.splice(0)}))}
 }
}catch(e){console.log(JSON.stringify({boot:false,error:String(e)}));process.exitCode=1}
finally{await cleanup()}
