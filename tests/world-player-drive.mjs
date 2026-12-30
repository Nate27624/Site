import assert from 'node:assert/strict';
import {createWorldDrive,worldDriveGeometry,driveDamage,paintDriveAvatar,paintDriveShadow} from '../labs/world/player-drive.js';
import {createSceneGeometry} from '../src/engine/scene/placement-data.js';
import {BASE_BOXES} from '../src/engine/scene/scene-layout-model.js';
import {createContactQuery} from '../src/engine/scene/contact-query.js';
import {createBoxProjection} from '../src/engine/core/scene-space.js';
import {playerBounds} from '../labs/world/player-atlas.js';

const map={kitchenActors:{},boxes:{"blossom-sway":[20,319.984375,210.984375,195.984375],sofa:[315,326,361,139],"coffee-table":[425,405,157.984375,114]}};
const authored=createSceneGeometry(true),geom=worldDriveGeometry(map);
assert.deepEqual(geom.surfaces,authored.surfaces);
const contact=createContactQuery({...geom,isPhysical:()=>true});
const player=createWorldDrive(map);
let pose=player.update([650,350],0,1,true);
assert.equal(pose.contact,'upper');assert.equal(pose.extension,1);assert.equal(pose.shadow.dist,0);
assert.deepEqual(pose.wheel,player.update([650,350],.1,1,true).wheel);
pose=player.update([665,350],.116,1,true);
assert.notEqual(pose.wheel.frame,0);
const stationary=player.update([665,350],.3,1,true);
assert.equal(stationary.wheel.frame,pose.wheel.frame);
assert.equal(stationary.energy,0,"stationary tire suspension stops, spokes do not jump");
assert.equal(player.update([900,550],.4,1,true).extension,1);
pose=player.update([900,550],.5,1,true);
assert(!pose.contact&&pose.shadow.dist>0&&pose.extension>0&&pose.extension<1);
assert.equal(player.update([900,550],.61,1,true).extension,0);
pose=player.update([650,350],.7,1,true);assert.equal(pose.extension,0);
pose=player.update([650,350],.85,1,true);assert(pose.extension>0&&pose.extension<1);
assert.equal(player.update([650,350],1,1,true).extension,1);
pose=player.update([250,550],1.1,1,false);
assert.equal(pose.blocked,true);assert.equal(pose.shadow,null);assert.equal(pose.extension,0);
pose=player.update([800,350],1.2,1,false);assert.equal(pose.extension,1);
assert.equal(player.update(null,1.3,1,true),null);
pose=player.update([1300,170],1.4,1,true);assert.equal(pose.contact,null);assert.equal(pose.shadow,null);
// Grid-sampled contact/blocked/projection acceptance using the native query
// over frozen authored placement. Validate the port does not add a fake
// rectangular floor to sky, solid furniture or pond.
let compared=0;
for(let y=160;y<740;y+=29)for(let x=40;x<1300;x+=37){
 player.reset();const p=player.update([x,y],0,1,false),isBlocked=contact.blocked(x,y);
 assert.equal(p.blocked,isBlocked);assert.equal(p.contact,isBlocked?null:contact.surface(x,y));
 const projected=isBlocked?null:contact.projection(x,y);
 if(projected&&!(projected.y>257&&projected.y<431&&projected.x<834))assert.deepEqual(p.shadow,projected);
 if(p.shadow){const [l,t,w,h]=driveDamage(p.shadow);assert(l<p.shadow.x&&t<p.shadow.y&&l+w>p.shadow.x&&t+h>p.shadow.y);}
 compared++;
}
// Inspect drawing commands without dependence on a software rasterizer.
// Free flight remains the original atlas draw, wheels use the body-only atlas
// and don't read canvas pixels. Contact shadows are clipped to floor receivers.
const calls=[];const ctx=new Proxy({globalAlpha:1},{
 get(o,k){return k in o?o[k]:(...args)=>{calls.push([k,...args]);if(k==='createRadialGradient')return {addColorStop(...a){calls.push(['stop',...a]);}};if(k==='getImageData')assert.fail('runtime pixel readback');};}
});
const sprites={headings:'flight-art',seated:'same-authored-body'},at=[650,350];
paintDriveAvatar(ctx,sprites,at,0,0,false,{extension:0});
assert.deepEqual(calls.map(a=>a[0]),['drawImage']);
assert.equal(calls[0][1],'flight-art');calls.length=0;
player.reset();pose=player.update(at,0,1,false);
paintDriveAvatar(ctx,sprites,at,0,0,false,pose);
assert(calls.filter(a=>a[0]==='roundRect').length>=4);
assert.equal(calls.filter(a=>a[0]==='drawImage').length,1);
assert.equal(calls.find(a=>a[0]==='drawImage')[1],'same-authored-body');
assert.equal(calls.filter(a=>a[0]==='save').length,calls.filter(a=>a[0]==='restore').length);
const [l,t,w,h]=playerBounds(at);assert(l<at[0]-14&&l+w>at[0]+14&&t<at[1]-13&&t+h>at[1]+5);
calls.length=0;paintDriveShadow(ctx,pose.shadow,'floor-clip');
assert.deepEqual(calls.find(a=>a[0]==='clip'),['clip','floor-clip']);
assert.equal(calls.filter(a=>a[0]==='stop').length,3);
console.log('Native ground support and projection ('+compared+' points), wheels and flight transitions, stationary cels, original body art, dirty bounds and no readback PASS');
const {avatarMaskOverlap}=await import('../labs/world/player-drive.js');
const meta={size:[100,100],box:[0,0,100,100]},mask=new Uint8Array(10000);
assert.equal(avatarMaskOverlap(mask,meta,[50,50]),false);
mask[32*100+50]=1;
assert.equal(avatarMaskOverlap(mask,meta,[50,50]),false,"isolated transparent-edge pixel does not justify ghost");
mask[32*100+57]=1;
assert.equal(avatarMaskOverlap(mask,meta,[50,50]),true);
assert.equal(avatarMaskOverlap(mask,meta,[110,50]),false);
assert.equal(avatarMaskOverlap(null,meta,[50,50]),false);
const {drivePaintKey}=await import('../labs/world/player-drive.js');
const stable=createWorldDrive(map);const ground=stable.update([650,350],0,1,true);
assert.equal(drivePaintKey(0,0,true,ground),drivePaintKey(0,.1,true,ground));
assert.notEqual(drivePaintKey(0,0,true,ground),drivePaintKey(0,4.8*.43,true,ground));
assert.notEqual(drivePaintKey(0,0,true,ground),drivePaintKey(.01,0,true,ground));
assert.notEqual(drivePaintKey(0,0,true,ground),drivePaintKey(0,0,true,{...ground,extension:.5}));
assert.equal(drivePaintKey(0,0,true,null),drivePaintKey(.001,0,true,null));
