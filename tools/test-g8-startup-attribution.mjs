import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const {createNativeEntryBootClock}=await import(pathToFileURL(resolve(process.argv[2],'labs/world/native-entry-profile.js')));
let now=0,listener=null;
const doc={hidden:false,addEventListener(t,cb){assert.equal(t,'visibilitychange');listener=cb},removeEventListener(t,cb){assert.equal(listener,cb);listener=null}};
const c=createNativeEntryBootClock(doc,{now:()=>now});
now=2;c.mark("preflight-attempt");now=4;c.mark("hardware-preflight");now=7;doc.hidden=true;listener();
now=19;doc.hidden=false;listener();now=20;c.mark("preflight-attempt");now=22;c.mark("hardware-preflight");now=30;c.mark("canonical-map");now=50;c.mark("preflight-complete");now=60;c.mark("backend-ready");now=65;c.submitted(65);now=99;c.mark("backend-start");
const q=c.snapshot();assert.equal(q.preflightAttempts,2);assert.equal(q.hiddenTimeBeforeSubmitMs,12);assert.equal(q.activeVisibleBootMs,53);assert.equal(q.phaseIntervalsMs.entryToLastPreflightAttemptMs,20);assert.equal(q.phaseIntervalsMs["hardware-preflight"],2);assert.equal(q.phaseIntervalsMs["canonical-map"],8);assert.equal(q.phaseIntervalsMs.lastStageToFirstSubmitMs,5);assert.equal(Object.values(q.phaseIntervalsMs).reduce((a,b)=>a+b,0),65);assert.equal(q.phaseMarks.length,7);assert.equal(listener,null);
console.log('startup phase retry, hidden interval, exact accounting and post-submit no-op passed');