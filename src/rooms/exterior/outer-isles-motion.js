// Literal original forest/eastern islands, source seed 465a3e.
import {islandDrift} from "./citadel-motion.js";
const F=Object.freeze;
export const OUTER_IDS=F(["west-isle","east-isle"]),OUTER_PERIOD=7000/60;
export const OUTER_SPECS=F(Object.fromEntries(Object.entries({"west-isle":{"id":"west-isle","box":[0,72,95,170],"art":[0,80,160,286],"phase":0,"body":[12,98,144,119],"shape":"M15 147.5L19 143.5 29 144 31.5 139Q19 137 34.5 123.5Q42 122.5 45 134.5L53 135.5 48 129.5Q50.5 121.5 59.5 125Q55.5 111 73.5 102Q84.5 100.5 96 121L87.5 129 80 129.5 80.5 135.5 92 137.5 106.5 129.5 107.5 122.5Q93 120.5 111 109.5L119.5 117.5 113.5 122 113 131Q125.5 117 141 135.5L129.5 142.5 129.5 150.5 151.5 151 146 170 137.5 182 132 179 122 194.5 116 192.5 105 213.5 90.5 199.5 79.5 195 79 158.5 60.5 159.5 60 193.5 51 192.5 40.5 178.5 33 179.5 27.5 168.5 19.5 164.5Z","water":[60,157,19,197],"bodyGrid":[23,35,290,240],"flowGrid":[33,43,17,125]},"east-isle":{"id":"east-isle","box":[1263,158,79,119],"art":[1550,160,120,186],"phase":4,"body":[1558,163,104,88],"shape":"M1569 200L1587.5 195.5 1587.5 191Q1562.5 189.5 1589.5 174L1600.5 186 1593 191 1592 197 1606 193 1609 188.5 1602 186 1609 179.5 1616.5 186Q1618.5 167.5 1630.5 166.5Q1643 164.5 1654.5 187.5L1646 195 1659 200 1652 219.5 1645.5 227.5 1638.5 225.5 1625.5 242.5 1624 209.5 1613 209 1612.5 248.5 1604.5 237.5 1599 235.5 1593 237 1584.5 218 1578.5 220Z","water":[1613,209,11,125],"bodyGrid":[15,5,210,178],"flowGrid":[39,29,13,88]}}).map(([id,v])=>[id,F({...v,box:F(v.box),art:F(v.art),body:F(v.body),water:F(v.water),bodyGrid:F(v.bodyGrid),flowGrid:F(v.flowGrid)})])));
export const outerDrift=(spec,t,a)=>islandDrift(t,a,spec.phase);
export function paintOuterCascade(g,spec,water,t){
 const [x,y,w,h]=spec.water;g.drawImage(water,x,y,w,h);
 for(let i=0;i<10;i++){
  const f=(i*.618+t*(.39+i%3*.07))%1,u=x+w*(.21+.54*(i*7%11)/10),v=y+h*f,len=Math.min(4+i%6,h*.24)*(1-f*.48);
  g.globalAlpha=Math.min(1,f*15)*Math.pow(1-f,1.55)*.64;g.beginPath();g.lineTo(u,v);g.lineTo(u+.35*f,v+len);g.strokeStyle=i%3?"#99e0ff":"#cdfbff";g.lineWidth=i%2?.68:1.1;g.stroke();
 }g.globalAlpha=1;
}
export function paintOuterFlow(g,spec,water,t){
 const [X,Y,W,H]=spec.art,[,,w,h]=spec.box,[l,top]=spec.flowGrid,sx=w/W,sy=h/H;
 g.resetTransform();g.clearRect(0,0,g.canvas.width,g.canvas.height);g.setTransform(sx,0,0,sy,-X*sx-l,-Y*sy-top);g.save();g.lineJoin=g.lineCap="round";
 try{paintOuterCascade(g,spec,water,t);}finally{g.restore();}
}
export function paintOuterHit(g,spec,water,t,a,opaque){
 const [X,Y,W,H]=spec.art,[,,w,h]=spec.box;g.resetTransform();g.clearRect(0,0,w,h);g.save();g.scale(w/W,h/H);g.translate(-X,-Y);g.translate(0,outerDrift(spec,t,a));g.lineJoin=g.lineCap="round";g.save();g.clip(new Path2D(spec.shape));g.drawImage(opaque,X,Y,W,H);g.restore();paintOuterCascade(g,spec,water,t);g.restore();
}
export function outerWorldTile(spec,part,drift){
 const [x,y,w,h]=spec.box,[,,W,H]=spec.art;
 if(part==="body"){const [l,t,bw,bh]=spec.bodyGrid;return [x+l*w/(W*2),y+(t/2+drift)*h/H,bw*w/(W*2),bh*h/(H*2)];}
 const [l,t,bw,bh]=spec.flowGrid;return [x+l,y+t+drift*h/H,bw,bh];
}
