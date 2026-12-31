import {canvas2D} from "../../engine/render/canvas-context.js";
// Authored static furniture artwork. Original pixel masks, pigments, and dimensions.
export function makePiece(f,furnitureArt,accentAtlas){
 const canvas=document.createElement('canvas'),c=canvas2D(canvas);
 canvas.width=f.width;canvas.height=f.height;
 const sofa=f.id==='sofa',seat=f.id==='desk-chair';
 const [x,y,w,h]=sofa?[14,14,878,346]:seat?[418,214,240,322]:[42,141,988,400];
 c.scale(f.width/w,f.height/h);c.translate(-x,-y);c.lineJoin='round';
 function sample(d,dx=0,dy=0){
  c.save();c.clip(new Path2D(d));
  if(sofa)c.drawImage(furnitureArt,-760+dx,-800+dy,3340,1882);
  else c.drawImage(furnitureArt,-3240+dx,-1140+dy,5010,2823);
  c.restore();
 }
 function paint(d,fill,stroke='#371b28',width=3){
  const p=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
 }
 function shade(y0,y1,...colors){
  const grad=c.createLinearGradient(0,y0,0,y1);
  colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));return grad;
 }
 if(sofa){
  sample('M23 284V210Q24 200 33 198L30 135Q30 118 46 116L140 93Q154 79 212 68L235 69 299 52Q321 38 388 25L410 31Q462 14 519 29L529 39Q543 24 594 40L639 50Q654 52 649 87Q665 74 690 87L714 94 740 97 790 101 804 112Q863 114 865 134V166Q885 169 882 188V239L816 255 813 273 786 282V297L767 298 763 281 650 250 592 232 515 211 448 223 425 235 243 300 235 327 217 329 183 342 172 352 90 327 88 303 57 295 51 312 39 307 37 288Z');
  // Rebuild the bend in the same atlas coordinates as the two wings. The
  // original globe covers the piping, the seat faces and the lower rail.
  const wine='#431827';
  function velvet(d,swatch,dest,glaze,outline,width=2.6){
   const [u,v,sw,sh]=swatch;
   c.save();c.clip(new Path2D(d));
   c.drawImage(furnitureArt,380+u/2,400+v/2,sw/2,sh/2,...dest);
   c.restore();
   paint(d,glaze,outline,width);
  }
  // Trim the baked floor at the far end and behind the table. Keep both feet.
  c.save();c.globalCompositeOperation='destination-out';
  paint('M244 301L376 252 508 208 760 277 784 277 888 238V362H244Z','#000',null);
  paint('M767 270H892V340H767Z','#000',null);
  c.restore();
  const base='M342 233L506 180 665 222 665 255Q661 257 652 253L512 215Q506 213 498 216L349 262Z';
  velvet(base,[318,236,9,12],[340,178,328,88],shade(195,253,'#41152bea','#651d32da','#4e182bcc'),wine,3);
  paint('M348 257L501 209Q507 207 514 209L662 250',null,'#912c4066',2);
  paint('M505 184L505 211Q511 215 517 215V186Z','#30132388',null);
  // The return is a pair of upholstered panels, each with its own rounded
  // welt. Follow the adjoining seams and the light from the left window.
  const faceL='M410 169L495 147Q505 146 507 157L508 181Q508 185 503 186L430 209Q421 211 420 203Z';
  const faceR='M507 157Q509 148 517 150L594 169 585 201 513 186Q508 185 508 180Z';
  velvet(faceL,[370,194,27,14],[406,145,104,69],shade(153,206,'#d1494580','#a4354270','#671c31ac'),wine);
  velvet(faceR,[601,192,26,14],[503,148,93,57],shade(155,203,'#bf3e40a0','#8b253381','#681831c9'),wine);
  paint('M505 160Q503 168 505 180M512 162L512 179',null,'#f87b5b71',1.6);
  const cornerSeat='M382 146Q405 136 431 132L482 126Q513 112 546 122L610 145Q601 153 584 166L574 171Q570 172 563 170L518 160Q507 158 497 160L430 176Q423 178 417 174Q406 161 382 146Z';
  velvet(cornerSeat,[317,166,37,13],[380,113,233,68],shade(121,178,'#62192ee8','#be403caa','#e85d4991','#db5642cb'),'#692132',2.5);
  // Soft contact beneath the star pillow and backrest. Cover the last
  // blue fleck of the old globe without touching the pillow embroidery.
  paint('M392 143Q408 139 428 132L478 127 492 124Q512 110 534 116L613 138 596 148Q548 131 518 128Q487 127 453 145Q416 144 392 151Z',shade(116,148,'#481424','#6c2230c9','#78233200'),null);
  paint('M431 134L482 128Q512 114 530 119L608 140',null,'#401625',3);
  paint('M423 174Q430 175 445 171L496 158Q506 155 519 158L567 168',null,'#ff9770',2);
  paint('M450 169L475 163M518 157L532 160',null,'#ffc285aa',1.5);
  paint('M425 179L421 201M574 173L569 195',null,'#58192b',2);
  paint('M488 128Q495 128 500 138L495 130 508 123Z','#78253883',null);
  paint('M590 138Q554 143 549 147Q567 142 581 143Z','#8b26358c',null);
  // One continuous rounded arm down to the turned foot. The source art
  // ends behind a stack of books, so complete the end panel in perspective.
  const armEnd='M784 226Q784 212 795 207L866 181Q882 175 884 193V238Q884 245 876 247L793 279Q784 281 784 274Z';
  velvet(armEnd,[795,213,22,35],[781,175,106,108],shade(187,278,'#ce53455a','#96293855','#601a30ac'),'#451928',3);
  paint('M789 249Q826 237 881 215',null,'#611c2d82',2);
  paint('M787 231Q786 213 797 210L866 184Q877 180 880 189',null,'#f776555e',2.8);
  paint('M810 204Q814 211 813 226M850 189Q854 198 853 209',null,'#641c2f88',2);
  paint('M781 281L881 241 880 249 785 286 763 283 762 277Z','#311729','#261423',2);
  paint('M766 282L786 285 785 298 778 301 767 298Z',shade(282,300,'#401b28','#87503b'),'#261423',2.5);
  paint('M779 286V297',null,'#bc7951',2);
  paint('M865 255L879 250V263L867 268Z','#44232b','#2c1925',2);
 }else if(seat){
  // The casters, arm rest and opening below the seat share one silhouette.
  c.setTransform(f.width/84,0,0,f.height/102,-5*f.width/84,-5*f.height/102);
  const outline=new Path2D('M8 51L10 49 18 46 18 44 10 41 10 37 16 35 31 39 32 43 39 42 40 35 47 16Q49 9 58 9Q83 4 85 12L85 21 81 36Q88 34 83 42L78 46 77 50 79 51 78 58 69 63 62 69 56 69 53 68 49 69 49 81 57 79Q65 77 64 85L73 87Q78 88 78 97Q77 102 71 99L68 93 48 89 50 97V103Q46 106 43 104L42 98 42 89 21 94 20 99 14 99 14 91 17 88 27 86Q26 78 32 79L42 81 42 73 38 72 37 69 27 67 23 68 19 65 8 60Z M24 45L30 45 26 47 24 48Z M32 84L32 82 38 83Z M55 83L60 82 61 85Z');
  c.clip(outline,'evenodd');c.filter='saturate(83%) contrast(96%)';
  c.drawImage(accentAtlas,1170,455,100,110,0,0,100,110);
 }else{
  // Draw through the space occupied by the chair so the bay stays open.
  paint('M295 291L441 234 775 306 775 352 441 280 295 337Z',shade(234,350,'#2f1929','#64352d'));
  sample('M53 290L203 326 427 245 427 399 411 406 391 400 391 279 318 311 318 472 305 479 299 473 218 508 213 514 182 511 179 492 85 465 84 477 59 473 59 319 50 316Z');
  paint('M60 334L99 343 99 465 60 452Z',shade(334,465,'#382234','#5a3440','#311f31'),null);
  paint('M64 397L112 408',null,'#271926',4);
  sample('M560 258L909 328 1016 293 1019 320 1008 327 1008 435 987 448 985 487 972 494 971 341 938 355 938 523 917 534 901 530 901 508 872 527 857 525 851 517 754 501 753 334 563 290Z');
  paint('M52 291L203 329 451 233 910 329 1016 291 1018 319 910 363 450 268 203 357 52 316Z',shade(245,360,'#8b4831','#59252a','#9c5736'));
  paint('M52 291L424 176 1016 291 908 330 454 237 203 331Z',shade(179,332,'#965035','#dc8448','#ffc477','#c56d38'));
  c.save();c.clip(new Path2D('M52 291L424 176L1016 291L908 330L454 237L203 331Z'));
  function deskLight(x,y,rx,ry,rotation,color){
   c.save();c.translate(x,y);c.rotate(rotation);c.scale(rx,ry);
   const glow=c.createRadialGradient(0,0,0,0,0,1);
   glow.addColorStop(0,color);glow.addColorStop(1,'#9fc8db00');
   c.fillStyle=glow;c.fillRect(-1,-1,2,2);c.restore();
  }
  deskLight(297,249,136,26,-.32,'#74b9de34');
  deskLight(588,247,129,20,.20,'#74b9de30');
  deskLight(838,292,126,30,.20,'#a0d2de25');
  deskLight(1005,277,110,58,.15,'#ffb87b5e');
  c.restore();
  paint('M57 291L203 329 454 235 909 329 1013 292',null,'#ffda91',6);
  paint('M82 281L208 313 446 224 906 316 986 288M130 269L206 291 434 209 890 303 953 282',null,'#9a4c363f',2);
  sample('M65 289L65 211 89 200 109 204 129 193 153 198 157 264 182 251 214 271 218 285 242 292 241 301 180 319 119 294 90 299Z');
  sample('M821 175L842 160 867 164 891 163 892 262 937 153 950 152 948 180 925 236 939 248 944 227 960 222 972 239 978 291 955 302 930 297 924 310 901 319 866 309 866 286 828 276Z');
 }
 return canvas;
}
// Only the short lower landing return remains. Its last post meets the stone cheek.
export function joinedStair(source){
 const c=document.createElement('canvas');c.width=190;c.height=236;
 const ctx=canvas2D(c);
 ctx.clip(new Path2D('M0 104H74L79 110 86 106 95 110V153H190V236H0Z'));
 ctx.drawImage(source,0,0);return c;
}
// Remove neutral white matte below the tabletop once, before alpha hit testing.
export function cleanCoffeeTable(source){
 const c=document.createElement('canvas');c.width=source.naturalWidth;c.height=source.naturalHeight;
 const g=canvas2D(c);g.drawImage(source,0,0);
 const p=g.getImageData(0,0,c.width,c.height),d=p.data;
 for(let y=Math.floor(c.height*.56);y<c.height;y++)for(let x=0;x<c.width;x++){
  const i=(y*c.width+x)*4,r=d[i],b=d[i+2],v=d[i+1];
  if(Math.min(r,v,b)>=215&&Math.max(r,v,b)-Math.min(r,v,b)<=22)d[i+3]=0;
 }
 g.putImageData(p,0,0);return c;
}
