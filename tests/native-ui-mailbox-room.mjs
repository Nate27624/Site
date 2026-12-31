// Actual authored mailbox motion provider inside the native room owner.
// No DOM or GPU qualification; those are covered by separate real browser fixtures.
import assert from "node:assert/strict";
import fs from "node:fs";
import {createNativeMailboxUiRoom} from "../labs/world/native-mailbox-ui-room.js";
const map=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/world.json","utf8")),glyphs=JSON.parse(fs.readFileSync("labs/world/art/native-mailbox-glyphs/manifest.json","utf8")).glyphs;
const keys=["mailbox","mail-door","mail-flag","mail-letter"].map(id=>"effect:"+id),log=[];
const room=createNativeMailboxUiRoom({map,assets:{glyphManifest:k=>{assert.equal(k,"mailGlyphManifest");return glyphs;}},slotKeys:{"mailbox-ui":keys}});
const ctx=(revision,t,open,motionAt,openedAt=motionAt)=>({clock:{revision,t},ui:{state:{mailbox:{open,motionAt,openedAt}},hitMailbox:(p,u)=>p[0]===7&&u===2,activateMailbox:(...args)=>{log.push(args);return true;}},inputTimestamp:123});
room.initialize(ctx(0,0,false,null));let rest=room.snapshot();assert.deepEqual(Object.keys(rest.slots),keys);assert.equal(rest.slots["effect:mail-flag"].commands.length,0);assert.equal(rest.slots["effect:mail-letter"].commands.length,0);assert(!room.wantsFrame());
const p={point:[7,9],unit:2};assert.equal(room.hit("mailbox",p,ctx(1,1,false,null)),"mailbox");assert.equal(room.hit("mailbox",{point:[6,9],unit:2},ctx(1,1,false,null)),null);
assert(room.activate("mailbox","mailbox",p,ctx(1,1,false,null)));assert.deepEqual(log,[[[7,9],2,123]]);
room.advance(ctx(1,1,true,1));assert(room.wantsFrame());
room.advance(ctx(2,1.7,true,1));const animated=room.snapshot();assert(animated.slots["effect:mail-flag"].commands.length>0);assert(animated.slots["effect:mail-letter"].commands.length>0);
room.advance(ctx(3,1.8,false,1));assert(room.wantsFrame()); // closing DOM does not truncate original letter flight
room.advance(ctx(4,2,true,2));assert.equal(room.snapshot().slots["effect:mail-letter"].commands.length,0);
room.advance(ctx(5,4.5,false,2));assert(!room.wantsFrame());assert.deepEqual(room.snapshot().slots,rest.slots);
room.advance(ctx(6,4.6,true,2,4.6));assert(!room.wantsFrame());assert.deepEqual(room.snapshot().slots,rest.slots); // reduced reopen leaves motionAt untouched
assert.throws(()=>room.advance(ctx(6,4.7,true,2)),/requires original UI clock/);
console.log("PASS actual source-native mailbox owner: all four slots, source hit delegation, original motionAt/reopen/reduced/rest and scheduler demand");
