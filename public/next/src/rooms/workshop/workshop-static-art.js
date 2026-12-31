// Immutable workshop artwork, independent from the source registration and
// the printer/robot interaction state. Coordinates remain in the authored
// art planes and the caller supplies the current canvas drawing scope.
export function paintWorkshopLining(g,{accents,contact,halo,path,ramp}){
 g.translate(-680,-510);
 // Slate is laid and lit in wall space. Keep the dividing corner dark,
 // the sawn ridges a little uneven, and the amber light local to the cell rack.
 function brick(d,x,y,slope,width){
  g.save();g.clip(new Path2D(d));g.translate(x,y);g.transform(1,slope,0,1,0,0);
  g.fillStyle='#221e2d';g.fillRect(0,0,width,170);
  for(let j=0;j<12;j++)for(let i=-1;i*32<width;i++){
   const seed=(i*79+j*43+917)%59;
   const l=i*32+(j%2)*15.7+(seed%5-2)*.43,h=j*14+(seed%3-1)*.4,w=30.7;
   const slab=new Path2D(`M${l+1.6} ${h+.65}L${l+w-2.7} ${h+.18}L${l+w} ${h+1.55}L${l+w-.32} ${h+11.9}L${l+w-2.1} ${h+13.2}L${l+1.4} ${h+12.85}L${l+.3} ${h+11.45}L${l+.45} ${h+2}Z`);
   g.fillStyle=j%3===0?ramp(l,h,l+3,h+13,'#575061','#454051','#353041'):
    seed%3===0?ramp(l,h,l+3,h+13,'#534b53','#403b48','#332e3b'):
    ramp(l,h,l+3,h+13,'#4b485a','#38384a','#2c293a');
   g.fill(slab);
   path('#a6929d38',.65,l+2.2,h+1.25,l+9,h+1,l+19,h+.86,l+w-2.8,h+1.03);
   g.save();g.clip(slab);
   for(let k=0;k<19;k++){
    const q=l+1+(seed+k*47)%280/10,r=h+.8+(seed*3+k*29)%111/10;
    g.fillStyle=k%3?'#27283b35':'#beaba020';
    g.fillRect(q,r,.6+k%8*.28,.47+k%3*.25);
   }
   path('#23233534',.65,l+7,h+9.6,l+12,h+8.9,l+21,h+9.5);
   g.restore();
  }
  g.fillStyle=ramp(0,0,0,28,'#151021ed','#1915267a','#21182a00');g.fillRect(0,0,width,28);
  g.restore();
 }
 brick('M687 648L777 537 798 530V619L687 665Z',685,575,-.404,115);
 brick('M798 530L1055 591V677L798 619Z',797,529,.239,260);
 brick('M1078 584L1150 549V630L1078 665Z',1077,584,-.485,76);
 for(const [x,y,u,v] of [[692,660,798,617],[798,617,1054,674],[1079,661,1149,628]]){
  path('#211624',6,x,y,u,v);path('#745052',1.4,x,y-3,u,v-3);
 }
 const conduit=[799,542,851,554,860,551,1035,592,1041,597,1041,618];
 path('#1c1526',4, ...conduit);
 path('#71514a',1.5,...conduit);
 path('#bc89603b',.75,800,541,851,553,860,550,1036,592);
 for(const [x,y] of [[823,547],[973,578],[1020,588]]){
  path('#39303e',4,x,y-2,x-1,y+2);path('#b78461',1.2,x,y-2,x-1,y+2);
 }
 // Screen leads share the copper conduit and meet the tabletop below.
 path('#161623',3,938,596,938,616,945,623,945,633);
 path('#715952',.8,937,598,937,617,944,624,944,633);
 for(const [x,y] of [[938,613],[945,628]]){
  path('#241d2a',2.75,x-2,y,x+2,y+.7);path('#af8765',.8,x-2,y-.6,x+2,y+.1);
 }
 // The blueprint and cell rack reflect off the stone, not the workshop air.
 g.save();g.clip(new Path2D('M798 530L1055 591V677L798 619Z'));
 halo(901,590,54,'#3478c7',.24);halo(824,572,44,'#f39855',.30);
 halo(848,619,36,'#f4ac68',.23);
 g.fillStyle=ramp(799,0,814,0,'#171526ac','#20182a00');g.fillRect(798,535,16,96);
 g.restore();
 // A small copper pot and fern are restored from the workroom concept.
 // The foot sits on the back apron: the rack and the mailbox layer in
 // front of it, and the stair fascia protects the leaves at the top.
 if(accents.naturalWidth){
  contact(727,654,13,3.8);
  g.save();g.translate(705.7,558.8);g.scale(.69,.53);
  const leaf=new Path2D('M8 143Q17 139 25 140Q23 133 17 131Q24 129 29 135L31 123 34 118 36 111 42 108 37 114 35 121 37 126 39 120 43 117 51 118 44 120 40 125 37 133 42 132Q50 128 58 134Q52 134 45 136L41 139Q49 139 55 148L57 153 50 148 43 146 39 146 35 151 34 158 40 154 45 155 49 160 46 162 44 171 39 176 26 179 20 175 16 166 13 162 13 158 19 154 23 154 26 157 27 151 25 145 21 143 17 146 11 148 4 149Z');
  g.clip(leaf);
  g.filter='saturate(.76) brightness(.84)';
  g.drawImage(accents,-880,-630);
  g.restore();
 }

}

export function paintWorkshopMat(g,{path,ramp}){
 const rim=new Path2D('M9 42L96 2 280 41 190 89Z');
 // The bound edge sits on the tile rather than reading as a raised panel.
 path('#24182730',4,10,44,191,93,279,44);
 g.fillStyle='#231727';g.fill(new Path2D('M8 44L96 3 281 42 191 92Z'));
 g.save();g.clip(rim);
 g.fillStyle=ramp(60,12,99,92,'#241e39','#493453','#583b51','#35283f');g.fill(rim);
 // Weave and embroidery are painted once in the floor plane, not in screen space.
 const project=(u,v)=>[9+87*v+181*u+3*u*v,42-40*v+47*u-8*u*v];
 const stitch=(color,width,points)=>path(color,width,...points.flatMap(([u,v])=>project(u,v)));
 for(const [offset,step,color] of [[0,3,'#1c152e40'],[1,3,'#e5a28f22'],[2,3,'#e5a28f22']]){
  g.strokeStyle=color;g.lineWidth=.5;g.beginPath();
  for(let i=offset;i<1700;i+=step){
   const u=(i*151%1709)/1709,v=(i*541%1699)/1699;
   g.moveTo(...project(u,v));g.lineTo(...project(u+.008+i%4*.004,v));
  }
  g.stroke();
 }
 for(const [inset,color,width] of [[.045,'#bd7858',1.6],[.078,'#e8bc77',.9],[.112,'#8f5969',.65]]){
  const v=inset*1.57;
  stitch(color,width,[[inset,v],[1-inset,v],[1-inset,1-v],[inset,1-v],[inset,v]]);
 }
 for(let k=0;k<4;k++){
  const u=k===0||k===3?.155:.845,v=k<2?.23:.77;
  const sign=k===0||k===3?1:-1,side=k<2?1:-1;
  for(const [reach,c] of [[.109,'#d5a06a'],[.075,'#a4656a']])
   stitch(c,.75,[[u,v+side*reach],[u+sign*reach*.65,v+side*reach],[u+sign*reach*.65,v],[u+sign*reach,v],[u+sign*reach,v-side*reach*.5]]);
  stitch('#e9bb7c',.65,[[u-.014,v],[u,v-.041],[u+.014,v],[u,v+.041],[u-.014,v]]);
 }
 for(const [u,v] of [[.34,.34],[.53,.47],[.72,.60]]){
  stitch('#b886752e',.9,[[u-.10,v],[u,v-.18],[u+.10,v],[u,v+.18],[u-.10,v]]);
 }
 g.restore();
 // The fringe threads follow the side edge and pick up the warm apron light.
 g.strokeStyle='#695062';g.lineWidth=.9;g.stroke(rim);
 for(let i=2;i<57;i++){
  const u=i/59,[x,y]=project(u,0),len=.9+(i*19%6)*.31;
  path(i%4===0?'#b7846d92':'#4e3a4cb9',.53,x,y,x-.12*len,y+len);
 }
}
