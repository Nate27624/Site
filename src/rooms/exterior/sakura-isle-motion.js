// Literal original sakura island flow and retained body grid (native seed 465a3e).
import {islandDrift} from "./citadel-motion.js";
const F=Object.freeze;
export const SAKURA_BOX=F([1215,567,119,154]),SAKURA_ART=F([1530,740,140,182]),SAKURA_BODY_GRID=F([33,35,242,228]),SAKURA_FLOW_GRID=F([62,67,20,87]);
export const SAKURA_SHAPE="M1552 808L1566.5 801.5 1568.5 792 1561.5 790.5 1567 782.5 1580 790 1578 803 1591 800 1597.5 792 1588.5 785 1592.5 778 1602.5 776.5 1598.5 771 1613.5 763 1623 765.5 1633 780.5 1628.5 791 1618 794.5 1618.5 805 1638 797.5 1645.5 789 1653.5 797 1648.5 805.5 1664.5 809.5 1658.5 828.5 1652 831 1647.5 849 1639.5 844 1623.5 863.5 1623 823.5 1607.5 823 1606.5 865.5 1599.5 869.5 1592.5 858.5 1589 859.5 1582.5 840.5 1579 849.5 1571.5 841.5 1569 829.5 1563 832Z";
export const SAKURA_PERIOD=7000/60;
const [X,Y,W,H]=SAKURA_ART,[, ,SW,SH]=SAKURA_BOX,sx=SW/W,sy=SH/H;
export const sakuraDrift=(t,a)=>islandDrift(t,a,1);
export function paintSakuraCascade(g,water,t){
 const x=1607,y=823,w=16,h=92;
 g.drawImage(water,x,y,w,h);
 for(let i=0;i<10;i++){
  const f=(i*.618+t*(.39+i%3*.07))%1,u=x+w*(.21+.54*(i*7%11)/10),v=y+h*f,len=Math.min(4+i%6,h*.24)*(1-f*.48);
  g.globalAlpha=Math.min(1,f*15)*Math.pow(1-f,1.55)*.64;
  g.beginPath();g.lineTo(u,v);g.lineTo(u+.35*f,v+len);g.strokeStyle=i%3?"#99e0ff":"#cdfbff";g.lineWidth=i%2?.68:1.1;g.stroke();
 }
 g.globalAlpha=1;
}
export function paintSakuraFlow(g,water,t){
 g.resetTransform();g.clearRect(0,0,g.canvas.width,g.canvas.height);
 g.setTransform(sx,0,0,sy,-X*sx-SAKURA_FLOW_GRID[0],-Y*sy-SAKURA_FLOW_GRID[1]);g.save();g.lineJoin=g.lineCap="round";
 try{paintSakuraCascade(g,water,t);}finally{g.restore();}
}
export function paintSakuraHit(g,water,t,a){
 g.resetTransform();g.clearRect(0,0,SW,SH);g.save();g.scale(sx,sy);g.translate(-X,-Y);g.translate(0,sakuraDrift(t,a));g.lineJoin=g.lineCap="round";
 g.save();g.clip(new Path2D(SAKURA_SHAPE));g.fillStyle="#fff";g.fillRect(X,Y,W,H);g.restore();paintSakuraCascade(g,water,t);g.restore();
}
export function sakuraWorldTile(id,drift){
 const [x,y,w,h]=SAKURA_BOX;
 if(id==="sakura-body"){const [l,t,bw,bh]=SAKURA_BODY_GRID;return [x+l*w/(W*2),y+(t/2+drift)*h/H,bw*w/(W*2),bh*h/(H*2)];}
 const [l,t,bw,bh]=SAKURA_FLOW_GRID;return [x+l,y+t+drift*h/H,bw,bh];
}
