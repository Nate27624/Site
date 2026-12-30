import {createWorldDrive,driveDamage,createFloorClip,paintDriveShadow,paintDriveAvatar,avatarMaskOverlap,drivePaintKey} from '../player-drive.js';
import {createPlayerHeading,playerBounds} from '../player-atlas.js';
import {createDepthPainter,prepareDepthOcclusion} from '../depth-occlusion.js';
import {createWorldPond} from '../pond-simulation.js';
import {createWorldPondPainter} from '../pond-painter.js';
import {painterSlots,paintInBox} from '../painter-slots.js';
import {createSceneGeometry} from '../../../src/engine/scene/placement-data.js';
import {frontGap} from '../../../src/engine/core/scene-space.js';
import {branchBounds} from '../../../src/rooms/pond/blossom-composite.js';
import {petalPose,pondPetalPose} from '../../../src/rooms/pond/petal-motion.js';
import {paintWaterfallCrest} from '../../../src/rooms/pond/waterfall-visual.js';
import {drawTrimmed} from '../trimmed-atlas.js';

export const INCLUDED=["avatar-drive-wheels-shadow-depth","static-all-plates","blossom-branches-and-petals","pond-fish-feed-glints-rings","waterfall-crest-flow","coffee-table-idle","pond-petals"];
export async function createSlice(base,{decodedSky=false}={}){
 const read=async(path,json=false)=>{const r=await fetch(new URL(path,base));if(!r.ok)throw Error(path);return json?r.json():r.arrayBuffer();};
 const [map,branches,meta,mask,depthBytes]=await Promise.all([read("world.json",true),read("../assets/layered/blossom-motion.json",true),read("pond/pond.json",true),read("pond/water-hit.bin"),read("world-depth-alpha.bin")]);
 const painter=painterSlots(map),sprites={},rects={};
 const nativeMediaMasks=Object.fromEntries(await Promise.all(["sofa","coffee-table"].map(async id=>[id,new Uint8Array(await read(id+"-hit.bin"))])));
 const paths={sky:"../assets/layered/sky.webp",branches:"../assets/layered/blossom-branches.png",veil:"../assets/layered/prepared-waterfall/waterfall-veil.png",streaks:"../assets/layered/prepared-waterfall/waterfall-streaks.png",playerCompact:"player-compact.webp",lilies:"pond/lilies.png",orangeAtlas:"pond/orange-atlas.png",blueAtlas:"pond/blue-atlas.png","coffee-table":"coffee-table.png",frogPerched:"frog-perched.png",turtleBank:"turtle-bank.png",cat:"cat.png",beanbag:"beanbag.png"};
 for(const [name,l,t,r,b] of map.layers){if(name==="player")continue;paths[name]=name+".webp";rects[name]=[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5];}
 await Promise.all(Object.entries(paths).map(async([name,path])=>{const image=new Image();image.src=new URL(path,base);await image.decode();sprites[name]=image;}));
 if(decodedSky){
  // Natural source resolution, no viewport cache or resize/resample here.
  // Read the decoded raster into a common RGBA source. Keep the old direct source
  // unchanged in the reference arm; this is a separately labeled experiment.
  const original=sprites.sky,decoded=document.createElement("canvas");decoded.width=original.naturalWidth;decoded.height=original.naturalHeight;
  const d=decoded.getContext("2d",{alpha:true,colorSpace:"srgb"});d.drawImage(original,0,0);
  sprites.sky=await createImageBitmap(decoded,{premultiplyAlpha:"premultiply",colorSpaceConversion:"none"});
 }
 for(const k of ["headings","seated"])sprites[k]={atlas:sprites.playerCompact,compactEntries:map.playerCompact.entries[k]};
 const pond=createWorldPond(new Uint8Array(mask),meta.mask.bankBox),pondPainter=createWorldPondPainter({...sprites,koiCompact:map.koiCompact});
 const drive=createWorldDrive(map),floor=createFloorClip(drive.surfaces),heading=createPlayerHeading(),depthPainter=createDepthPainter(prepareDepthOcclusion(map.depthOcclusion,new Uint8Array(depthBytes)));
 const {depthGroups,railPaths}=createSceneGeometry(false);
 const tree=map.boxes["blossom-sway"],flow=map.boxes["water-flow"],reducedMotion={matches:false},stats={draws:0,step:0};let burst=-100,ctx,player=null,unit=1,lastT=0,frames=0;
 const tiles=new Map();let tileRasterMs=0,tilePixels=0,commands=[],projection,w,h;
 function prepare(width,height,cssW,cssH){w=width;h=height;unit=Math.min((cssW-2*Math.min(26,Math.max(8,cssW*.012)))/1344,cssH/862);const left=(cssW-1344*unit)/2,top=(cssH-756*unit)/2;
  projection={scaleX:w/cssW*unit,scaleY:h/cssH*unit,offsetX:w/cssW*left,offsetY:h/cssH*top,unit};}
 const project=([x,y,a,b])=>[x*projection.scaleX+projection.offsetX,y*projection.scaleY+projection.offsetY,a*projection.scaleX,b*projection.scaleY];
 function image(id,img,box){commands.push({id,image:img,rect:project(box),dynamic:false});}
 function tile(id,box,paint){
  const start=performance.now();const [x,y,a,b]=project(box),left=Math.floor(x)-4,top=Math.floor(y)-4,width=Math.ceil(x+a)-left+4,height=Math.ceil(y+b)-top+4;
  if(width<=0||height<=0||width*height>2200000)throw Error("bad tile "+id);
  let c=tiles.get(id);if(!c){c=document.createElement("canvas");tiles.set(id,c);}
  if(c.width!==width||c.height!==height){c.width=width;c.height=height;}
  const g=c.getContext("2d",{alpha:true});g.resetTransform();g.clearRect(0,0,width,height);g.globalAlpha=1;g.globalCompositeOperation="source-over";
  g.setTransform(projection.scaleX,0,0,projection.scaleY,projection.offsetX-left,projection.offsetY-top);
  // Depth painter resets to *global* backing pixels. Translate reset into the bounded tile, never change mask source coordinates.
  ctx=new Proxy(g,{get(target,key){if(key==="resetTransform")return()=>target.setTransform(1,0,0,1,-left,-top);const val=Reflect.get(target,key,target);return typeof val==="function"?val.bind(target):val;},set(target,key,val){return Reflect.set(target,key,val,target);}});
  paint(ctx);commands.push({id,image:c,rect:[left,top,width,height],dynamic:true});tilePixels+=width*height;tileRasterMs+=performance.now()-start;
 }
function behind([x, y]) {
  for (const [id, box, band] of [
    ["blossom-tree", tree, "tree"],
    ["sofa", map.boxes.sofa, "sofa"],
    ["coffee-table", map.boxes["coffee-table"], "table"],
  ]) {
    const [l, t, w, h] = box;
    if (x < l - 18 || x > l + w + 18 || y < t || y > t + h + 30) continue;
    if (frontGap(box, depthGroups.find((g) => g.ids[0] === id).front, x, y) > 0)
      return band;
  }
  for (const { id, paths } of railPaths) {
    if (!id.startsWith("stair-rail")) continue;
    for (const path of paths)
      for (let i = 1; i < path.length; i++) {
        const [a, b] = path[i - 1],
          [c, d] = path[i],
          u = Math.max(0, Math.min(1, (x - a) / (c - a || 1)));
        const gap = b + (d - b) * u - y;
        if (Math.abs(a + (c - a) * u - x) < 17 && gap > 0 && gap < 60)
          return "rails";
      }
  }
  return "front";
}
function paintTree(t) {
  const [x, y, w, h] = tree;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 260, h / 241);
  ctx.beginPath();
  ctx.rect(0, 0, 260, 241);
  ctx.clip();
  for (let i = 0; i < 20; i++) {
    const p = petalPose(i, t, t - burst);
    if (!p.visible) break;
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = "#ffd4ec";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 3, 1.5, p.angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawTrimmed(ctx,sprites.branches,map.blossomCompact?.entries[0],[0,0,260,241],[0,0,260,241]);
  const step = (map.step + Math.floor(t * 15)) % 108;
  stats.step = step;
  branches.forEach(([px, py, angles], i) => {
    const [l, v, b, d] = branchBounds[i];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angles[step]);
    drawTrimmed(ctx,sprites.branches,map.blossomCompact?.entries[i+1],
      [((i+1)%4)*260+l,Math.floor((i+1)/4)*241+v,b,d],[l-px,v-py,b,d]);
    ctx.restore();
  });
  stats.draws += 13;
  ctx.restore();
}
function waterfall(t) {
  const [x, y, w, h] = flow;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 225, w / 225);
  ctx.beginPath();
  ctx.moveTo(6, 80);
  for (const [a, b] of [
    [56, 98],
    [112.5, 119],
    [169, 140],
    [218, 160],
    [216, (225 * h) / w],
    [6, (225 * h) / w],
  ])
    ctx.lineTo(a, b);
  ctx.closePath();
  ctx.clip();
  for (const [image, period, delay, alpha] of [
    [sprites.veil, 2.84, 0, 0.72],
    [sprites.streaks, 1.64, 0.546, 0.86],
  ]) {
    ctx.globalAlpha = alpha;
    for (
      let v = ((((t + delay) / period) % 1) - 1) * image.height;
      v < (225 * h) / w;
      v += image.height
    ) {
      ctx.drawImage(image, 0, v);
      stats.draws++;
    }
  }
  ctx.restore();
}
function pondPetals(t) {
  ctx.save();
  ctx.translate(152, 393);
  ctx.lineWidth = 0.45;
  for (let i = 0; i < 5; i++) {
    const p = pondPetalPose(i, t);
    if (p.wet > 0) {
      ctx.globalAlpha = 0.54 * Math.sin(Math.PI * p.wet) * (1 - 0.22 * p.wet);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius, p.radius * 0.37, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#fff0ff";
      ctx.stroke();
    }
    ctx.globalAlpha = p.opacity * (1 - 0.35 * p.wet);
    ctx.beginPath();
    ctx.ellipse(p.petalX, p.petalY, 2.6, 1.1, p.angle, 0, Math.PI * 2);
    ctx.fillStyle = "#ffb9d8";
    ctx.strokeStyle = "#cf5795";
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

 function frame(t,point,feed=false){
  if(!projection)throw Error("prepare first");const begin=performance.now();frames++;commands=[];tileRasterMs=0;tilePixels=0;
  if(player&&point)heading.steer(point[0]-player[0],point[1]-player[1]);player=point;heading.step(Math.max(0,t-lastT),true);lastT=t;
  if(feed){const [px,py,pw,ph]=map.boxes["pond-flight"],sx=15+(point[0]-px)*560/pw,sy=605+(point[1]-py)*340/ph;pond.feed(sx,sy,t);}
  const drivePose=drive.update(player,t,unit,true),poses=pond.update(t),band=player?behind(player):"none";
  const depthBefore=depthPainter.snapshot();let avatarMasked=false;
  function avatar(name){if(band!==name||!player)return;const shadow=drivePose?.shadow;if(shadow)tile("shadow",driveDamage(shadow),g=>paintDriveShadow(g,shadow,floor));
   tile("avatar",playerBounds(player),g=>{const paint=c=>paintDriveAvatar(c,sprites,player,heading.angle,t,true,drivePose);avatarMasked=depthPainter.draw(g,player,projection,paint,drivePose?.extension>.001,drivePaintKey(heading.angle,t,true,drivePose));if(!avatarMasked)paint(g);});}
  function avatarLocator(name){if(band!==name||avatarMasked||!drivePose)return;const id=name==="tree"?"blossom-tree":name==="sofa"?"sofa":name==="table"?"coffee-table":null;if(!id)return;
   if(id==="blossom-tree"?!drive.onTreeFoot(player):!avatarMaskOverlap(nativeMediaMasks[id],map.mediaMasks[id],player))return;
   const box=id==="blossom-tree"?tree:map.boxes[id],group=depthGroups.find(g=>g.ids[0]===id);if(!box||!group)return;const gap=frontGap(box,group.front,...player);if(gap<=0)return;
   tile("avatar-locator",playerBounds(player),g=>{g.save();g.globalAlpha=1-.62*Math.min(1,gap*unit/8);paintDriveAvatar(g,sprites,player,heading.angle,t,true,drivePose);g.restore();});
  }
  function slotBand(name){for(const slot of painter[name]){if(slot.plate){image(slot.plate,sprites[slot.plate],rects[slot.plate]);continue;}const box=map.boxes[slot.effect];switch(slot.effect){
   case "pond-surface":tile("pond",box,g=>paintInBox(g,box,470,130,()=>pondPainter.surface(g,t,poses,pond.paintState,false)));break;
   case "pond-flight":if(pond.paintState.pellets.length)tile("flight",box,g=>paintInBox(g,box,560,340,()=>pondPainter.flight(g,t,pond.paintState)));break;
   case "water-crest":tile("crest",box,g=>paintInBox(g,box,240,140,()=>paintWaterfallCrest(g,t)));break;
   case "coffee-table":image("coffee-table",sprites["coffee-table"],box);break;
   case "frog":image("frog",sprites.frogPerched,box);break;
   case "turtle":image("turtle",sprites.turtleBank,box);break;
   case "beanbag":image("beanbag",sprites.beanbag,box);break;
   case "cat":image("cat",sprites.cat,box);break;
   default:break; // intentionally not part of the explicitly scoped benchmark; inventory below fails a FULL renderer gate.
  }}}
  const skyScale=Math.max(w/projection.scaleX/1344,h/projection.scaleY/756);
  image("sky",sprites.sky,[672-672*skyScale,378-378*skyScale,1344*skyScale,756*skyScale]);
  slotBand("base");avatar("tree");tile("tree",tree,()=>paintTree(t));avatarLocator("tree");slotBand("pond");tile("waterfall",flow,()=>waterfall(t));slotBand("house");
  avatar("sofa");slotBand("sofa");avatarLocator("sofa");avatar("table");slotBand("table");avatarLocator("table");tile("pond-petals",[152,393,123,186],()=>pondPetals(t));avatar("rails");slotBand("rails");avatar("front");
  return {commands,simulationAndRasterMs:performance.now()-begin,tileRasterMs,tilePixels,stats:{frames,time:t,drive:drivePose,depth:depthPainter.snapshot(),avatarMasked,pond:pond.snapshot(t),included:INCLUDED,excluded:[...new Set(Object.values(painter).flat().filter(s=>s.effect).map(s=>s.effect).filter(k=>!["pond-surface","pond-flight","water-crest","coffee-table","frog","turtle","beanbag","cat"].includes(k)))],fullRendererGate:false}};
 }
 function release(){depthPainter.release();for(const c of tiles.values())c.width=c.height=1;tiles.clear();}
 return {prepare,frame,release,scatter(t){burst=t;},feedPoint:[map.boxes["pond-flight"][0]+(348-15)*map.boxes["pond-flight"][2]/560,map.boxes["pond-flight"][1]+(721-605)*map.boxes["pond-flight"][3]/340]};
}
