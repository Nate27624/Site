import {canvas2D} from '../../engine/render/canvas-context.js';
import {localPivotQuad} from '../../engine/render/scene-v2/direct-composite.js';

export const windmillArtBox=Object.freeze([126,-4,110,144]);
export const windmillWorldBox=Object.freeze([56,1,91,119]);
const mastBox=[173,49,15,75],bladeBox=[141,4,86,81],hubBox=[175,45,12,12],pivot=[181,51];
const mastPath='M178 53L182.5 53 186 119Q181 123 175 120Z';
const bladePath='M175.33 45.33Q163.33 38.33 163.33 10.67Q166.67 2.67 178.67 30L179.67 44 185.67 50Q199.33 43.67 221.67 57.67Q222.67 62.67 201.67 60.33L186.33 53 182 55 175.67 55.33Q162.67 72 149.67 81.33Q142 81.33 156.33 63.33L166 55 174 52Z';

export const windmillAngle=t=>t*.56+.18*Math.sin(t*.58);
// These are the original native cached atlas crops, at the original
// two-pixel authoring density. No new silhouette, light, or texture.
export function createWindmillTiles(atlas,makeCanvas=()=>document.createElement('canvas'),cropSource=false){
 function tile([x,y,w,h],clip){
  const c=makeCanvas();c.width=w*2;c.height=h*2;const g=canvas2D(c);
  if(!g)throw Error('Windmill texture unavailable');
  g.setTransform(2,0,0,2,-x*2,-y*2);g.save();clip(g);
  // Keep the same authored scale and interpolation at the tile boundary.
  // A 1px source gutter is enough for the existing bilinear sampling;
  // never ask the rasterizer to draw the entire concept into a tiny tile.
  if(cropSource)g.drawImage(atlas,x-1,y-1,w+2,h+2,x-1,y-1,w+2,h+2);
  else g.drawImage(atlas,0,0);
  g.restore();return c;
 }
 return {
  mast:tile(mastBox,g=>g.clip(new Path2D(mastPath))),
  blades:tile(bladeBox,g=>g.clip(new Path2D(bladePath))),
  hub:tile(hubBox,g=>{g.beginPath();g.arc(pivot[0],pivot[1],4.5,0,Math.PI*2);g.clip();})
 };
}
export function paintWindmill(g,tiles,angle){
 g.drawImage(tiles.mast,...mastBox);
 g.save();g.translate(...pivot);g.rotate(angle);g.translate(-pivot[0],-pivot[1]);g.drawImage(tiles.blades,...bladeBox);g.restore();
 g.drawImage(tiles.hub,...hubBox);
}
export function createWindmillMotion(getTiles){
 let cached=null,source=null;
 return {
  parts(){
   const tiles=getTiles();if(!tiles)return null;
   if(source!==tiles){
    source=tiles;cached=[
     {id:'mast',source:tiles.mast,quad:()=>localPivotQuad(mastBox,pivot,0,windmillArtBox)},
     {id:'blades',source:tiles.blades,quad:pose=>localPivotQuad(bladeBox,pivot,pose.angle,windmillArtBox)},
     {id:'hub',source:tiles.hub,quad:()=>localPivotQuad(hubBox,pivot,0,windmillArtBox)}
    ];
   }
   return cached;
  },
  frame:t=>({angle:windmillAngle(t)}),inspect:pose=>pose
 };
}
