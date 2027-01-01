import assert from "node:assert/strict";
import {createQualificationPort,matchAccepted,classifyCase,compareActualPixels} from "../tools/native-actual-qualification-port.mjs";
const source={buildCommit:"a",buildTree:"b",artManifestSHA256:"c"},view={w:100,h:100,width:100,height:100,unit:1,left:0,top:0,projection:[1,1,0,0]};
const q=createQualificationPort({source,clock:()=>12});
function frame(revision,player=[12,30],overrides={}){return {revision,t:revision/60,wallMs:5,rooms:{"player-room":{avatarPresented:true,state:{player,visiblePlayer:player,ordinary:true,riders:1,...overrides}}}};}
function accept(revision,player,gen=1,key="a",overrides={}){q.accept({frame:frame(revision,player,overrides),view,generation:gen,submitted:revision,gpuFrames:revision,viewKey:key,hitActions:0,guarded:false});}
accept(1,[5,6]);let m=q.mark();q.activity({type:"pointermove",isTrusted:true,clientX:12,clientY:30});
accept(2,[5,6]);assert.equal(q.find(m,{point:[12,30],ordinary:true,eventType:"pointermove"}),null);
accept(3,[12,30],1,"a",{visiblePlayer:[5,6]});assert.equal(q.find(m,{point:[12,30],ordinary:true}),null);
accept(4,[12,30]);assert.equal(q.find(m,{point:[12,30],ordinary:true,eventType:"pointermove"}).revision,4);
assert.equal(matchAccepted(q.last(),{...m,generation:2},{point:[12,30]}),false);
assert.equal(matchAccepted(q.last(),{...m,viewKey:"other"},{point:[12,30]}),false);
assert.equal(matchAccepted(q.last(),{...m,source:{...source,buildCommit:"other"}},{point:[12,30]}),false);
assert.equal(matchAccepted(q.last(),{...m,eventSerial:q.last().eventSerial},{point:[12,30]}),false);
assert.equal(matchAccepted(q.last(),{...m,revision:4},{point:[12,30]}),false);
assert.throws(()=>q.accept({frame:{...frame(5),rooms:{"player-room":{state:{point:[12,30]}}}},view,generation:1,submitted:5,gpuFrames:5,viewKey:"a"}),/player\/visiblePlayer/);
m=q.mark();q.activity({type:"click",isTrusted:false});accept(5,[12,30],1,"a",{petPose:{kind:"seated",seatKind:"beanbag"},ordinary:false});assert.equal(q.find(m,{pose:"seated",eventType:"click"}),null);
q.activity({type:"click",isTrusted:true});accept(6,[12,30],1,"a",{petPose:{kind:"seated",seatKind:"beanbag"},ordinary:false});assert.equal(q.find(m,{pose:"seated",seat:"beanbag",eventType:"click"}).revision,6);
q.requestReplay();assert(q.takeReplay());assert.equal(q.takeReplay(),null);q.replayDone({pixels:{rgbPeak:0}});assert.equal(q.readReplay(),null);accept(7,[12,30]);assert.equal(q.readReplay().receipt.revision,7);
assert.equal(classifyCase({capability:false,passed:true}).status,"HOST_UNAVAILABLE");assert.equal(classifyCase({threshold:false,passed:true}).status,"THRESHOLD_NOT_REACHED");assert.equal(classifyCase({passed:false}).status,"FAIL");assert.equal(classifyCase({passed:true}).status,"PASS");
assert.deepEqual(compareActualPixels({w:1,h:1,b:new Uint8Array([1,2,3,255])},{w:1,h:1,b:new Uint8Array([2,2,3,255])}),{w:1,h:1,different:1,rgbPeak:1,alphaPeak:0});console.log("Accepted receipt source tests: stale/wrong coordinates/identity/trust/phase and uncovered cases rejected");
