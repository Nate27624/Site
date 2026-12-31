import {paintRadialHalo as glow} from "../../src/engine/render/radial-light.js";

// Native 465a3e04 creates a 185×300 kitchen canvas at (828,315)
// with a stable masonry reveal and this animated interior. Its published
// dirty support is [36,44,111,239]. Keep the immutable masonry in the
// frozen plate and repaint only the opaque vortex opening.
export const PORTAL_SOURCE=Object.freeze([828,315,185,300]);
export const PORTAL_SUPPORT=Object.freeze([36,44,111,239]);
const KITCHEN_SOURCE=Object.freeze([192,18,900,730]);
const NATIVE_KITCHEN=Object.freeze([27,0,523,424]);
const OPENING="M21 179V76C21 49 39 31 58 29C77 28 89 44 89 69V165Z";
const TAU=2*Math.PI,{sin,cos}=Math;

export function portalRegistration(map){
  // Existing frozen worlds have no separate portal manifest. Apply only to
  // the known native bake with the recovered source registration:
  // clock box is an independent marker nested in the same kitchen rig.
  if(!map.captureMembers?.some(m=>m.id==="kitchen-sprites"&&m.originalBand==="base")||
     !map.painterBands?.base.some(s=>s.plate==="base-consolidated-0")||
     !map.clock||map.clock.rootFilter!=="none"||!Array.isArray(map.clock.box)||map.clock.box.length!==4)return null;
  const [x0,y0,w,h]=NATIVE_KITCHEN,[dx,dy,sw,sh]=KITCHEN_SOURCE;
  const sx=w/sw,sy=h/sh;
  const expected=[x0+(1042-dx)*sx,y0+(406-dy)*sy,34*sx,46*sy];
  if(!map.clock.box.every((v,i)=>Math.abs(v-expected[i])<.03))return null;
  const [x,y]=PORTAL_SOURCE,[l,t,pw,ph]=PORTAL_SUPPORT;
  return {box:[x0+(x+l-dx)*sx,y0+(y+t-dy)*sy,pw*sx,ph*sy],scale:[sx,sy]};
}
export const portalFrame=(t,still)=>still?0:Math.floor(Math.max(0,t)*30)/30;
export const portalPull=age=>age>=0&&age<2?sin(Math.PI*age/2):0;

function dot(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
}
export function paintPortalOpening(g,opening,t,pull=0){
  // Literal authored 465a3e04 vortex interior. No static masonry pixels
  // are repainted; neither paths nor canvas sizes depend on the viewport.
  g.save();
  g.translate(834,317);g.scale(1.55,1.55);g.clip(opening);
  g.translate(55,98);g.transform(1,-.19,0,1.72,0,0);
  const sky=g.createRadialGradient(0,0,0,0,0,48);
  ["#d1ffff","#775bf5","#372a9b","#211361","#110c3c"].forEach((c,i)=>sky.addColorStop([0,.09,.32,.75,1][i],c));
  g.fillStyle=sky;g.fillRect(-48,-60,96,120);
  g.globalCompositeOperation="lighter";
  for(let i=0;i<74;i++){
    const b=i*2.4+t*.09,r=3+(i*17.31+t*.9)%49;
    g.globalAlpha=.42+.33*sin(t*1.15+i);
    dot(g,r*cos(b),r*sin(b),i%9?.29:.62,"#bbeaff");
  }
  for(let j=0;j<3;j++){
    const phase=t*.34+j*TAU/3+pull*.9;
    g.beginPath();
    for(let i=0;i<=155;i++){
      const u=i/155,b=phase+u*8.1,r=(3+u*33)*(1+.035*sin(4*b+t*.6));
      g.lineTo(r*cos(b),r*sin(b));
    }
    const color=j===0?"#59ceff":j===1?"#b877ff":"#428bff";
    const tint=g.createRadialGradient(0,0,0,0,0,38);
    tint.addColorStop(0,color);tint.addColorStop(.7,color);tint.addColorStop(.91,color+"55");tint.addColorStop(1,color+"00");
    g.lineCap="round";
    for(const [w,alpha] of [[6,.08],[2.5,.2],[.72,.72]]){
      g.strokeStyle=tint;g.lineWidth=w;g.globalAlpha=alpha;g.stroke();
    }
  }
  g.globalAlpha=.9;glow(g,0,0,8+pull*14,"#79edff",.65);
  dot(g,0,0,1.7+pull*4,"#ecffff");
  g.restore();
}
export function createPortalPainter(registration){
  if(!registration)return null;
  const [left,top,width,height]=PORTAL_SUPPORT,[sourceX,sourceY]=PORTAL_SOURCE;
  // A single native-density 26,529-pixel scratch cel, not an eagerly
  // decoded multi-megabyte atlas or independent visible composited surface.
  const cel=document.createElement("canvas");cel.width=width;cel.height=height;
  const local=cel.getContext("2d"),opening=new Path2D(OPENING);
  let frame=-1,previousPull=-1,paints=0;
  return {
    box:registration.box,
    paint(g,t,pull=0){
      if(frame!==t||previousPull!==pull){
        local.resetTransform();local.clearRect(0,0,width,height);
        local.setTransform(1,0,0,1,-sourceX-left,-sourceY-top);
        paintPortalOpening(local,opening,t,pull);
        frame=t;previousPull=pull;paints++;
      }
      g.drawImage(cel,...registration.box);
    },
    snapshot:()=>({frame,pull:previousPull,paints,pixels:width*height,box:registration.box.slice()}),
  };
}
