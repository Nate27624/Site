import assert from "node:assert/strict";
import {createNativeEntryBootClock} from "./native-entry-profile.js";
class Doc extends EventTarget{constructor(hidden){super();this.hidden=hidden;}set(v){this.hidden=v;this.dispatchEvent(new Event("visibilitychange"));}}
{
 let now=5;const p=createNativeEntryBootClock(new Doc(false),{now:()=>now});
 now=45;p.submitted(now);assert.equal(p.snapshot().entryModuleObservedAtMs,5);assert.equal(p.snapshot().visibleToFirstSubmissionWallMs,40);assert.equal(p.snapshot().activeVisibleBootMs,40);
}
{
 let now=10;const doc=new Doc(true),p=createNativeEntryBootClock(doc,{now:()=>now});
 assert.equal(p.snapshot().entryFirstVisibleObservedAtMs,null);
 now=100;doc.set(false);now=120;doc.set(true);now=125;doc.set(true);now=200;doc.set(false);now=240;p.submitted(now);
 assert.deepEqual(p.snapshot(),{scope:"entry module observed visibility to first successful CPU render submission; no display presentation timing",entryModuleObservedAtMs:10,entryFirstVisibleObservedAtMs:100,firstSubmissionAtMs:240,visibleToFirstSubmissionWallMs:140,hiddenTransitionsBeforeSubmit:1,hiddenTimeBeforeSubmitMs:80,activeVisibleBootMs:60});
 now=300;doc.set(true);assert.equal(p.snapshot().hiddenTransitionsBeforeSubmit,1); // listener detached after first submission
}
{
 let now=10;const doc=new Doc(true),p=createNativeEntryBootClock(doc,{now:()=>now});assert.throws(()=>p.submitted(15),/Invalid native entry/);p.dispose();now=20;doc.set(false);assert.equal(p.snapshot().entryFirstVisibleObservedAtMs,null);
}
console.log("PASS entry first-visible boot clock, hidden wall/active separation and disposal");
