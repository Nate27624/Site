import {registerVisualSurface,notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {canvas,rasterScale} from './kitchen-art.js';

// Source creation, atlas registration and per-source animation are
// independent from authored room artwork and interaction state. The
// ordered canvas tree is the presentation contract for depth and batching.
export function createBistroSurfaces({kitchen,art,clock}){
 const layers=[],dynamicSources=new Set(),rotatingSources=new Set();
 function adopt(id,[x,y,w,h],c){
  registerVisualSurface(c);c.dataset.kitchenPart=id;c.atlasBox=[x,y,w,h];
  Object.assign(c.style,{position:'absolute',left:(x-42)/488*100+'%',top:(y-118)/388*100+'%',width:w/488*100+'%',height:h/388*100+'%'});
  kitchen.append(c);return c;
 }
 function surface(id,x,y,w,h){
  const scale=rasterScale,c=adopt(id,[x,y,w,h],canvas(w*scale,h*scale));
  const g=canvas2D(c);g.setTransform(scale,0,0,scale,-x*scale,-y*scale);return g
 }
 function draw(g,path,from=art){
  g.save();g.clip(new Path2D(path));g.drawImage(from,0,0);g.restore()
 }
 // Bake the seven pan/stool shadows once. Padding is in atlas units,
 // and the pivot remains registered to the original artwork.
 function piece(id,box,path,origin,from=art){
  const pan=id.startsWith('hanging-pan-'),stool=id.startsWith('cherry-stool-');
  if(pan||stool)box=[box[0]-5,box[1]-5,box[2]+10,box[3]+12];
  const g=surface(id,...box);draw(g,path,from);
  if(pan||stool){
   const c=g.canvas,source=canvas(c.width,c.height);
   canvas2D(source).drawImage(c,0,0);
   if(stool)c.depthSprite=source;
   g.save();g.resetTransform();g.clearRect(0,0,c.width,c.height);
   g.shadowColor=pan?'#45192270':'#38142d66';
   const shadowDensity=rasterScale/2;
   g.shadowOffsetX=2.5*shadowDensity;g.shadowOffsetY=5*shadowDensity;g.shadowBlur=5*shadowDensity;
   g.drawImage(source,0,0);g.restore();
  }
  if(origin)g.canvas.style.transformOrigin=(origin[0]-box[0])/box[2]*100+'% '+(origin[1]-box[1])/box[3]*100+'%';
  return g.canvas
 }
 function animate(id,box,fn,phase=clock){
  const g=surface(id,...box);dynamicSources.add(g.canvas);
  let previous;
  layers.push(()=>{const key=phase();
   if(key===previous)return;
   previous=key;g.clearRect(...box);g.save();fn(g);g.restore();notifyVisualPaint(g.canvas);
  });
  return g.canvas;
 }
 function rotate(el,degrees){
  const angle=degrees+'deg';
  if(el.style.rotate!==angle)el.style.rotate=angle;
 }
 function spin(el,angle){
  dynamicSources.add(el);rotatingSources.add(el);
  layers.push(()=>rotate(el,angle()));
 }
 return {surface,adopt,draw,piece,animate,spin,layers,dynamicSources,rotatingSources};
}
