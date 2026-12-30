import assert from "node:assert/strict";
import { createFrameProfile, mountWorldProfiler, summarize } from "../labs/world/performance-profile.js";

assert.deepEqual(summarize([]), { count: 0, meanMs: null, p50Ms: null, p95Ms: null, p99Ms: null, worstMs: null });
assert.equal(summarize([9, 5, 19, 3]).p95Ms, 19);
assert.throws(() => createFrameProfile({ capacity: 0 }));
let now = 0;
const p = createFrameProfile({ now: () => now, capacity: 3 });
const frame = (ms, work = 2) => { now = ms + work; p.frame(ms, ms, now); };
p.mark("bootStart");
frame(10); frame(26); frame(43); frame(60); frame(110);
let report = p.report();
assert.deepEqual(report.raw.callbackGapMs, [17, 17, 50]);
assert.equal(report.callbackGap.totalCount, 4);
assert.equal(report.callbackGap.droppedOldest, 1);
assert.equal(report.frameWork.count, 3);
assert.equal(report.frameWork.totalCount, 5);
assert.equal(report.callbackGap.gapsOver25Ms, 1);
assert.equal(report.callbackGap.estimatedMissed60HzSlots, 2);
assert.equal(report.frameWork.p95Ms, 2);
assert.equal(report.startup.firstVisibleToRafRenderMs, 12);

now = 120; p.visibility(true); // Hide after a real sample.
frame(1000); // Simulate a rogue callback while hidden: excluded.
now = 2000; p.visibility(false);
frame(2010); frame(2027);
report = p.report();
assert.deepEqual(report.raw.callbackGapMs, [17, 50, 17]);
assert.equal(report.returnToFirstRafRender.p50Ms, 12);
assert.equal(report.visibilityChanges, 2);
assert.equal(report.callbackCount, 7);
assert.equal(report.recordedVisibleMs, 149);

p.pause(); frame(2120); p.resume(); frame(2200); frame(2217);
report = p.report();
assert.deepEqual(report.raw.callbackGapMs, [50, 17, 17]); // no pause gap.
assert.equal(report.callbackCount, 9);
p.reset(); frame(2234); frame(2250);
report = p.report();
assert.deepEqual(report.raw.callbackGapMs, [16]);
assert.equal(report.callbackCount, 2);
assert.equal(report.startup.firstVisibleToRafRenderMs, 12); // navigation startup survives sample reset.

now = 0;
const delayed = createFrameProfile({ now: () => now, hidden: true });
delayed.frame(10, 10, 11);
assert.equal(delayed.report().callbackCount, 0);
assert.equal(delayed.report().startup.firstVisibleMs, null);
now = 2000; delayed.visibility(false);
now = 2050; delayed.frame(2048, 2048, 2050);
assert.equal(delayed.report().startup.firstVisibleToRafRenderMs, 50);
assert.equal(delayed.report().returnToFirstRafRender.count, 0);

// Disabled mount does not read the document or create DOM.
assert.equal(mountWorldProfiler({ enabled: false, doc: new Proxy({}, {get() {throw Error("DOM read");}}) }), null);

// Minimal DOM integration: exercise the actual exported mount, controls and export path.
let writes = 0, copies = [], downloaded = null, revoked = null, blocked = false;
class Element {
  constructor(doc, tag) { this.ownerDocument = doc; this.tag = tag; this.children = []; this.listeners = {}; this.style = {}; this._text = ""; }
  set textContent(s) { writes++; this._text = s; }
  get textContent() { return this._text; }
  append(el) { this.children.push(el); el.parent = this; }
  remove() { this.parent.children = this.parent.children.filter(x => x !== this); }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  setAttribute(name, value) { this[name] = value; }
  querySelector(tag) { for (const child of this.children) { if (child.tag === tag) return child; const nested = child.querySelector(tag); if (nested) return nested; } return null; }
  async emit(type, event = {}) { for(const fn of this.listeners[type] || []) await fn(event); }
  click() { if (this.tag === "a") downloaded = this.download; else return this.emit("click"); }
}
let storedBlob;
const doc = {
  hidden: false, visibilityState: "visible", listeners: {},
  defaultView: {
    innerWidth: 1536, innerHeight: 791, devicePixelRatio: 2.5,
    location: { pathname: "/Site/test/" },
    navigator: { userAgent: "test-browser", clipboard: {writeText: async value => copies.push(value)} },
    performance: {now: () => now}, matchMedia: () => ({ matches: false }), Blob,
    URL: { createObjectURL: blob => { storedBlob = blob; return "blob:test"; }, revokeObjectURL: url => {revoked=url;} },
    setTimeout: fn => fn(),
  },
  createElement(tag) { return new Element(doc, tag); },
  querySelector(selector) { return {content: selector.includes("asset") ? "asset-hash" : "build-hash"}; },
  addEventListener(type, fn) { this.listeners[type] = fn; },
};
doc.body = new Element(doc, "body");
const canvas = { width: 2020, height: 1039 };
const ui = mountWorldProfiler({ enabled: true, canvas, doc, getWorld: () => ({ frames: 7, parked: false, moves: 9 }) });
const panel = doc.body.children[0];
assert.equal(panel.id, "realm-performance");
const controls = panel.children.find(x => x.tag === "div");
const find = name => controls.children.find(x => x.textContent === name);
const before = writes;
for (let i=0; i<100; i++) {now=3000+16*i+1; ui.frame(now-1,now-1,now);}
assert.equal(writes, before); // no per-frame DOM mutations
await panel.emit("keydown", {stopPropagation() { blocked = true }});
assert.equal(blocked, true);
await find("Refresh").click();
assert.match(panel.querySelector("pre").textContent, /Callback cadence \(mean\): 62.5 callbacks\/s/);
await find("Pause").click();
assert.equal(ui.isRecording(), false);
await find("Copy JSON").click();
const exported = JSON.parse(copies[0]);
assert.equal(exported.context.build, "build-hash");
assert.equal(exported.context.assetSet, "asset-hash");
assert.deepEqual(exported.context.backing, [2020, 1039]);
assert.match(exported.caveat, /not compositor presentation or physical display FPS/);
assert.equal(exported.callbackGap.count, 99);
assert.equal(exported.frameWork.count, 100);
await find("Download JSON").click();
assert.equal(downloaded, "realm-performance.json");
assert.equal(revoked, "blob:test");
assert.equal(JSON.parse(await storedBlob.text()).schema, exported.schema);
await find("Resume").click();
assert.equal(ui.isRecording(), true);
await find("Reset").click();
assert.equal(ui.report().callbackCount, 0);

console.log("world performance profile: percentile, ring, visibility, pause, reset, startup & UI export tests passed");

// User-reported long gaps: attribute prior synchronous frame work, not
// the current callback, and keep input-to-open distinct from render completion.
{
  let now=0;
  const p=createFrameProfile({now:()=>now,capacity:3});
  now=100;p.openRequest("dailyDive",80,"hover");
  now=110;p.opened("dailyDive");
  p.beginFrame();p.cacheBuild(3);p.frame(116,112,118,{queue:1,render:5});
  p.beginFrame();p.frame(150,149,151,{queue:.5,render:1.5});
  let a=p.report(152).attribution;
  assert.deepEqual(a.interactions,[{name:"dailyDive",mode:"hover",inputToOpenRequestMs:20,openRequestToCompleteMs:10,openCompleteToNextRenderMs:8,inputToNextRenderMs:38}]);
  assert.deepEqual(a.longGaps,[{callbackGapMs:34,previousFrame:{workMs:6,queueMs:1,renderMs:5,cacheBuildMs:3,cacheBuildAttempts:1}}]);
  assert.equal(a.stages.cacheBuild.meanMs,1.5);
  now=152;p.openRequest("mailbox",null,"scene");p.pause();p.resume();
  now=153;p.opened("mailbox");p.beginFrame();p.frame(154,154,155,{queue:0,render:1});
  a=p.report(156).attribution;
  assert.equal(a.longGaps.length,1);
  assert.equal(a.interactions.at(-1).inputToOpenRequestMs,null);
  assert.equal(a.interactions.at(-1).openRequestToCompleteMs,null);
  p.visibility(true,156);p.visibility(false,170);
  for(let i=0;i<200;i++){p.beginFrame();p.frame(200+i*34,200+i*34,201+i*34,{queue:0,render:1})}
  a=p.report(7000).attribution;
  assert.equal(a.longGaps.length,128);
  assert.equal(a.stages.render.count,3);
  p.reset(7000);assert.deepEqual(p.report(7000).attribution.longGaps,[]);
}
console.log("Opt-in previous-frame and interaction-stage attribution: PASS");
