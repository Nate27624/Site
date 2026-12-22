const profiling=new URLSearchParams(location.search).get('debug')==='1';
// Silhouettes in original 1344 x 756 artwork coordinates, back to front.
// [animation group, sprite id, pivot x/y, SVG contours, optional pigment filter]
const shapes=[];
let group;
const add=(id,x,y,path,filter='')=>shapes.push({group,id,x,y,path,filter});
const oval=(x,y,a,b)=>`M${x-a} ${y}a${a} ${b} 0 1 0 ${2*a} 0a${a} ${b} 0 1 0 ${-2*a} 0Z`;
const box=(x,y,w,h)=>`M${x} ${y}h${w}v${h}h-${w}Z`;
group='Rooftop';
add('roof-trees',513,171,'M394 100L414 63 467 32 531 18 592 34 620 98 592 185 534 174 507 190 408 167Z','plant');
add('rear-fence',975,151,'M796 96L1021 140 1021 153 796 111Z M1014 140L1038 141 1039 174 1015 176Z M971 137L986 139 986 161 972 159Z');
add('solar-hut',689,182,'M596 118L632 63 810 108 802 168 694 194 599 184Z');
add('solar-roof',693,133,'M581 119L623 50 760 38 826 111 824 121 685 141 631 76 593 129Z');
add('solar-panel',712,87,'M632 55L756 43 816 109 692 127Z');
add('beacon-tower',858,158,'M818 158L828 115 833 112 833 67 859 58 887 67 889 113 901 151 853 173Z');
add('beacon-light',862,64,'M850 65L854 57 858 56 858 39Q848 28 862 22Q875 26 866 39L866 57 873 61 874 65Z');
add('roof-fence',653,184,'M525 132L825 163 824 175 524 144Z M535 130L556 132 555 182 538 183Z M591 138L611 139 610 188 593 189Z M647 143L666 144 665 197 649 195Z M707 149L728 151 727 201 708 199Z M751 154L771 155 770 206 750 205Z');
add('dish-base',946,165,'M922 161L934 151 937 112 952 110 958 151 974 157 975 170 947 175 924 172Z');
add('satellite-dish',944,109,'M927 98Q906 68 916 47Q928 30 969 53Q1005 73 1007 101Q1003 126 956 114L956 123 943 124 937 117Q922 117 927 98Z');
add('dish-receiver',956,85,'M943 80L948 74 954 75 983 45Q978 33 989 32Q1001 33 994 46L988 49 963 87 966 93 959 96 955 91 950 92Z');
add('roof-stairs',310,353,'M287 303L380 181 385 181 385 202 418 200 350 300 350 351 289 359Z');
add('stair-lantern',382,278,'M379 276L384 276 386 304 401 314 397 338 382 345 367 339 364 314 378 304Z');
add('left-trailing-ivy',439,207,'M405 231L451 242 439 313 417 327 401 309Z','plant');
add('left-roof-garden',473,169,'M389 147L438 99 510 113 539 152 530 202 508 211 498 269 484 225 433 215 397 187Z','plant');
add('left-wisteria-crown',449,137,'M390 133L420 107 459 105 510 116 515 156 486 177 414 181 387 166Z','petal');
add('left-wisteria-short',427,144,'M407 146L443 146 440 215 427 250 411 212Z','petal');
add('left-wisteria-long',464,143,'M446 143L492 141 481 211 468 289 452 277 446 202Z','petal');
add('ledge-garden',275,384,'M214 379L227 338 252 326 274 321 311 348 355 368 330 397 335 428 319 404 307 471 295 429 299 397 246 396Z','plant');
add('ledge-flowers',272,377,'M217 366L235 334 268 320 299 341 317 376 267 376 230 381Z','petal');
group='Facade';
add('window',309,560,'M251 648L252 511C258 430 368 428 373 509L372 651Z');
add('window-glass',307,538,'M269 628L270 516C276 456 351 452 356 513L356 622Z','blue');
add('awning-support',812,363,'M811 367L762 295 713 285 714 272 798 282 823 368Z');
add('striped-awning',658,233,'M462 303Q509 277 552 219L787 240Q740 301 687 334L687 353Q682 379 654 360Q636 370 624 356Q605 365 594 351Q578 360 568 348Q547 357 540 345Q525 355 514 344Q497 352 488 340Q465 349 462 334Z');
add('portal-arch',924,567,'M849 589L849 418C856 313 998 299 1006 412L1006 570 984 575 968 569 867 595Z');
add('portal-vortex',916,468,'M868 595V439C868 358 990 328 989 414V566Z');
add('portal-sconce',931,258,'M905 289L914 270 924 266 926 254 934 254 936 264 967 278 980 292 983 323 967 327 961 296 953 314Q925 344 905 318Z');
add('portal-globe',931,303,oval(930,303,22,25));
add('wall-lantern',1047,312,'M1043 310L1051 310 1053 321 1068 330 1065 370 1046 380 1028 371 1027 331 1042 321Z');
add('right-ivy',814,208,'M684 206L728 168 806 151 872 131 918 151 964 197 932 233 930 264 921 239 877 343 869 331 881 266 856 246 842 382 831 316 817 338 803 258 778 285 760 240 699 236Z','plant');
add('golden-fern',902,190,'M867 155L894 108 913 104 935 158 930 178 899 188 877 180Z','plant');
add('right-wisteria-crown',819,173,'M760 161L822 134 868 149 879 198 813 212 786 186 760 199Z','petal');
add('right-wisteria-tail',834,177,'M811 176L855 169 866 237 844 327 827 297 826 213Z','petal');
group='Clock';
add('grandfather-clock',1051,565,'M1017 414L1024 402Q1038 373 1076 392L1087 405 1084 520 1088 558 1042 574 1017 567Z');
add('clock-face',1059,429,oval(1059,429,14,20));
add('clock-hour-hand',1059,429,'M1056 431L1055 420 1058 420 1060 429 1059 432Z');
add('clock-minute-hand',1059,429,'M1057 429L1063 417 1065 418 1061 431 1058 432Z');
add('clock-pendulum',1057,456,box(1054,456,4,41)+oval(1056,497,9,9));
add('clock-left-weight',1049,458,box(1047,458,3,18)+oval(1049,477,5,8));
add('clock-right-weight',1065,455,box(1063,455,3,19)+oval(1065,474,5,7));
group='Kitchen';
add('pan-rack',433,398,'M385 402L478 381 479 389 387 414Z');
add('small-skillet',356,409,'M350 410L359 409 364 444 357 445Z'+oval(359,453,12,13)+oval(350,430,10,11));
add('black-skillet',396,401,'M391 403L399 401 402 446 394 447Z'+oval(398,466,26,26));
add('copper-skillet',426,397,'M420 397L429 392 431 415 423 417Z'+oval(426,423,14,15));
add('brass-skillet',452,389,'M448 390L455 387 457 434 449 435Z'+oval(451,453,24,23));
add('chime-frame',498,366,'M470 367L527 355 529 360 524 362 525 404 529 406 528 414 484 426 466 420 466 410 474 408 473 374 479 370 480 406 518 400 518 364 474 375Z');
add('brass-bell',500,363,box(498,363,4,22)+oval(500,394,14,14));
add('left-wall-light',498,422,'M481 451L489 428 498 423 512 441 514 460 488 463Z');
add('shelf-lamp',583,382,'M568 385L603 377 602 392 594 394 593 420 570 420Z');
add('range-light',745,342,'M697 333L793 345 800 391 700 377Z');
add('pull-chain',704,359,'M702 359H706L704 388H697Z');
add('upper-shelf',639,425,'M583 417L602 413 694 424 690 446 583 428Z');
add('lower-shelf',644,461,'M592 454L610 449 698 462 696 481 591 465Z');
add('shelf-bracket',617,431,'M600 425L618 427 618 455 614 454 612 442 602 436ZM610 465L619 467 617 475 612 475Z');
add('coffee-press',634,422,'M619 388L629 386 629 378 641 378 641 387 648 390 645 396 645 425 623 423 623 397 618 395Z');
const jar=(id,x,y,w,h)=>add(id,x+w/2,y+h,`M${x} ${y+6}l2 -5q${(w-4)/2} -3 ${w-4} 0l2 5v${h-8}q-${w/2} 5 -${w} 0Z`);
jar('shelf-sack',593,389,23,29);
jar('shelf-tin',646,394,18,31);
jar('spice-bottle',665,398,24,29);
jar('blue-tin',624,435,18,24);
jar('white-tin',643,440,18,23);
jar('brown-tin',662,442,17,25);
add('fridge',745,596,'M689 416L710 411 791 419 797 424 794 572 770 588 742 605 688 596Z');
add('fridge-left-door',692,471,'M690 418L725 423 724 524 689 518Z');
add('fridge-right-door',765,477,'M726 424L764 428 764 531 725 524Z');
add('fridge-freezer',723,530,'M690 519L764 531 763 596 734 606 690 593Z');
add('fridge-left-display',707,451,'M696 432L719 435 719 471 696 468Z');
add('fridge-right-display',745,454,'M733 436L756 438 756 472 733 469Z');
add('fridge-note',744,489,'M739 484L748 485 751 493 750 511 738 509Z');
jar('fridge-red-jar',717,388,18,27);
jar('fridge-green-jar',735,386,16,32);
jar('fridge-canister',751,396,24,25);
for(const [n,y] of [455,495,543].entries())add('side-shelf-'+(n+1),788,y,`M768 ${y}l39 4v9l-39 -5Z`);
jar('side-pepper',787,434,14,23);
jar('side-cinnamon',775,472,15,24);
jar('side-salt',790,478,12,20);
jar('side-coffee',771,511,21,30);
jar('side-tea',791,523,11,18);
add('tea-cart',773,632,'M730 575L776 561 816 569 811 626 766 639 731 631Z');
add('cart-drawer',790,613,'M772 611L807 601 807 619 772 629Z');
add('cart-tin',752,610,'M742 592L753 587 763 591 761 610 743 610Z');
jar('espresso-cup',754,564,14,13);
add('tea-mug',778,575,'M767 557L784 555 786 560Q795 553 793 568L785 570 783 576 769 575Z');
add('plant-pot',862,629,'M837 587Q846 577 887 584L890 592 885 599 883 624Q864 640 843 625Z');
add('plant-leaves',862,592,'M817 545Q825 530 850 556L844 519Q860 515 862 558Q881 524 899 549Q887 544 866 565Q895 541 906 573Q883 556 875 568Q894 565 902 590L879 582 861 594 852 581 822 591 829 572 845 567 817 568 823 558 845 557Z','plant');
group='Counter';
add('counter',473,626,'M371 568L513 533 577 546 575 612 425 649 373 636Z');
add('counter-drawer',455,600,'M433 592L483 578 483 606 432 619Z');
add('toaster',478,552,'M445 505L451 497 489 494 494 509 518 513 518 542 474 554 449 546Z');
add('toast',472,504,'M451 498L479 493 489 497 484 503 455 506Z');
jar('sugar-jar',394,536,28,34);
jar('flour-jar',421,518,30,50);
jar('small-milk-tin',451,531,17,29);
add('stove',630,628,'M570 554L629 535 708 554 705 617 631 641 568 619Z');
add('oven-window',655,611,'M623 588L697 570 695 615 621 630Z');
add('burner',638,558,'M592 556L628 544 689 553 654 568 615 566Z');
group='Chef';
add('chef-left-boot',539,588,'M530 586L547 588 547 626 540 633 525 633 524 624 531 617Z');
add('chef-right-boot',566,589,'M556 586L571 581 575 611 584 615 587 627 577 631 556 626 556 611Z');
add('chef-body',548,576,'M520 514L569 509 579 537 577 562 582 584 555 596 526 590 527 556 520 549Z');
add('chef-apron',552,521,'M536 518L565 519 572 533 579 583Q556 597 535 588L538 554 533 534Z');
add('chef-far-arm',574,532,'M570 527L579 524 591 531 601 524 608 530 598 540 586 544 574 541Z');
add('chef-far-hand',600,531,'M594 530Q596 515 610 518L619 511 623 517 608 529 606 536 599 537Z');
add('chef-head',551,516,'M514 488Q511 467 531 462L565 460Q586 461 591 482Q605 483 593 502L589 506Q577 524 539 522L518 510Q498 507 514 488Z');
add('chef-ear',519,499,oval(519,499,11,13));
add('chef-visor',564,498,'M539 489Q541 480 569 476Q586 472 588 496Q591 512 551 516Q538 516 539 489Z');
add('chef-left-eye',555,496,oval(554,496,6,8));
add('chef-right-eye',576,491,oval(576,491,6,8));
add('chef-smile',566,506,'M558 503L573 501 573 508 558 511Z');
add('chef-hat',544,471,'M518 462C488 466 491 425 519 430Q530 411 552 424C579 413 588 451 568 451L570 465 521 474Z');
add('chef-near-arm',531,538,'M520 539Q526 521 540 536L537 546 554 549 556 562 530 560Q518 556 520 539Z');
add('chef-utensil',565,555,'M562 553L583 548 591 551 590 556 563 560Z');
add('chef-near-hand',555,555,'M551 549Q559 545 571 554L569 563 558 565 548 560Z');
group='Cooking';
add('soup-pot',638,559,'M606 526L612 521 667 522Q690 516 679 533L669 536 666 553Q654 568 612 559L605 537Q587 535 601 526Z');
add('soup-surface',638,527,oval(638,527,31,8));
add('steam',639,529,'M630 524Q629 515 619 508C609 491 639 484 630 476L635 462 646 462 648 472Q675 482 661 495Q680 509 653 519L649 525Z','steam');
group='Balcony';
for(const [n,d] of ['M306 575L319 577 319 651 306 650Z','M365 589L377 590 377 664 365 661Z','M420 600L434 602 434 677 420 675Z','M542 599L557 596 557 665 542 670Z','M592 588L607 584 607 653 592 659Z','M644 576L658 573 658 641 644 645Z'].entries())add('rail-spindle-'+(n+1),[312,370,427,549,600,651][n],[651,664,677,668,655,643][n],d);
add('rail-lower-left',481,660,'M264 605L481 652 481 666 264 618Z');
add('rail-lower-right',498,665,'M498 660L700 603 700 615 498 672Z');
add('rail-top-left',487,618,'M257 554L488 610 491 633 257 570Z');
add('rail-top-right',491,618,'M488 610L702 550 706 565 491 633Z');
for(const [id,x,y,h] of [['left',248,553,96],['corner',472,604,101],['right',686,550,96]])add('post-'+id,x+16,y+h,`M${x} ${y+4}l16 -5 16 4v16l-4 2v${h-37}l5 3v13l-16 4 -18 -4v-14l4 -2V${y+22}l-3 -1Z`);
const W=900,H=730,X=192,Y=18;
const rasterScale=document.documentElement.dataset.sceneRender==='light'?1:2;

function canvas(w=W,h=H){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
async function art(name){
 const im=new Image();im.src=new URL('../../../assets/layered/'+name+'.svg',import.meta.url);
 await im.decode();const c=canvas(),g=c.getContext('2d',{willReadFrequently:true});
 g.drawImage(im,0,0);return g.getImageData(0,0,W,H);
}
function match(filter,r,g,b){
 switch(filter){
 case 'petal':return b>g+12&&r>g+6&&b>62;
 case 'plant':return g>b+4&&g>r*.61||g>r&&g>28||r>180&&g>120&&b<g*.73;
 case 'blue':return b>r+15;
 case 'steam':return r>163&&g>113&&b>95&&g>r*.61&&b>g*.62;
 default:return true;
 }
}
// Local underpaint for small moving details. Larger occlusions use the empty room.
const under={
 'chef-left-eye':'#081831','chef-right-eye':'#081831','chef-smile':'#091931',
 'chef-visor':'#ede7d8','chef-ear':'#ba958a','chef-apron':'#343044',
 'clock-hour-hand':'#f4d19f','clock-minute-hand':'#f4d19f','clock-pendulum':'#492737','clock-left-weight':'#42232c','clock-right-weight':'#42232c',
 'clock-face':'#77402b','dish-receiver':'#dfb6c4','solar-panel':'#554360',
 'portal-globe':'#9d5020','soup-surface':'#69363a','fridge-left-display':'#d09877',
 'fridge-right-display':'#e7b18d','fridge-note':'#dfa580','fridge-left-door':'#704432',
 'fridge-right-door':'#5e372b','fridge-freezer':'#875337','oven-window':'#502a21',
 'cart-drawer':'#55252b','counter-drawer':'#764128','toast':'#48252b','burner':'#965023'
};
// Extend occluded object silhouettes behind foreground parts without
// stealing pixels from them. Colors run from the lit edge to the shadow.
const backing={
 'chef-head':[0xfff6df,0xaa7e76],'chef-body':[0x535063,0x241e30],'chef-apron':[0xfff9e8,0xe1b3ad],
 'chef-left-boot':[0x41394c,0x131626],'chef-right-boot':[0x41394c,0x131626],
 'chef-far-hand':[0xffc778,0x873517],'chef-far-arm':[0x776873,0x111222],'chef-near-arm':[0x746279,0x171727],
 'soup-pot':[0x66403e,0x211e30],'soup-surface':[0xffcb45,0xffef89],
 'oven-window':[0x8b4c28,0x3a181a],stove:[0xbc7540,0x63351e],burner:[0x1b1522,0x2a2225],
 'counter-drawer':[0xb66632,0x74472b],counter:[0xd6954a,0x633225],toaster:[0x9f5834,0x432532],
 'tea-cart':[0xaf6953,0x693031],window:[0x854e34,0x442530],'pan-rack':[0x513344,0x201429],
 'solar-hut':[0x56475c,0x372534],'roof-fence':[0xaf7247,0x532524],'rear-fence':[0x865531,0x412223],
 'plant-pot':[0x3e221e,0x945134],'striped-awning':[0x914759,0xe5b3a6],
 'portal-arch':[0x713a3a,0x2f1b3c],'portal-vortex':[0x291585,0x5235b5],
 'rail-top-left':[0x98522b,0x5d3629],'rail-top-right':[0xd39348,0x784432]
};
const parents={
 'chef-left-eye':'chef-visor','chef-right-eye':'chef-visor','chef-smile':'chef-visor','chef-visor':'chef-head','chef-ear':'chef-head','chef-apron':'chef-body',
 'clock-hour-hand':'clock-face','clock-minute-hand':'clock-face','clock-pendulum':'grandfather-clock','clock-left-weight':'grandfather-clock','clock-right-weight':'grandfather-clock','clock-face':'grandfather-clock',
 'dish-receiver':'satellite-dish','solar-panel':'solar-roof','portal-globe':'portal-sconce','soup-surface':'soup-pot',
 'fridge-left-display':'fridge-left-door','fridge-right-display':'fridge-right-door','fridge-note':'fridge-right-door',
 'fridge-left-door':'fridge','fridge-right-door':'fridge','fridge-freezer':'fridge','oven-window':'stove','cart-drawer':'tea-cart','counter-drawer':'counter','toast':'toaster','burner':'stove'
};
// The rooftop rails are extracted against the existing art, including the
// overlapping leaves. Match the landing rail's stain without disturbing
// that alpha, the source texture, or the footprint of the roof fence.
function stainRoofTimber(pixels,material){
 const d=pixels.data;
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const shade=rgb(material.outline), face=rgb(material.face), light=rgb(material.glint);
 for(let i=0;i<d.length;i+=4){
  const r=d[i],g=d[i+1],b=d[i+2];
  if(!d[i+3]||r<g+6||r<b+8)continue;
  const t=Math.min(1,(.5*r+.36*g+.14*b)/215);
  const dark=t<.52, fraction=dark?t/.52:(t-.52)/.48;
  const a=dark?shade:face, c=dark?face:light;
  d[i]=.46*r+.54*(a[0]+(c[0]-a[0])*fraction);
  d[i+1]=.46*g+.54*(a[1]+(c[1]-a[1])*fraction);
  d[i+2]=.46*b+.54*(a[2]+(c[2]-a[2])*fraction);
 }
}
// Raster preparation is synchronous per piece. Yield between pieces so
// initializing the stovetop doesn't block pointer input or the first scene paint.
const yieldKitchen=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));

export async function createKitchen({railMaterial=null}={}){
 const [source,empty]=await Promise.all([art('portal-kitchen'),art('kitchen-empty')]);
 const mask=canvas().getContext('2d',{willReadFrequently:true});
 const owner=new Uint16Array(W*H),src=source.data;
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.style.cssText='position:absolute;visibility:hidden;pointer-events:none;width:1px;height:1px';svg.append(path);document.body.append(svg);
 mask.translate(-X,-Y);
 try{
  let slice=performance.now();
  for(const [index,{path:d,filter}] of shapes.entries()){
   path.setAttribute('d',d);
   const b=path.getBBox(),x=Math.max(0,Math.floor(b.x-X)),y=Math.max(0,Math.floor(b.y-Y));
   const w=Math.min(W-x,Math.ceil(b.width)+2),h=Math.min(H-y,Math.ceil(b.height)+2);
   mask.clearRect(X,Y,W,H);mask.fill(new Path2D(d));
   const a=mask.getImageData(x,y,w,h).data;
   for(let v=0;v<h;v++)for(let u=0;u<w;u++){
    if(a[(v*w+u)*4+3]<110)continue;
    const k=(v+y)*W+u+x,i=4*k;
    if(src[i+3]&&match(filter,src[i],src[i+1],src[i+2]))owner[k]=index+1;
   }
   if(performance.now()-slice>=8){await yieldKitchen();slice=performance.now()}
  }
 }finally{svg.remove()}
 await yieldKitchen();
 const parts=shapes.map(({id,group,x,y},i)=>({id,group,z:i+1,anchor:[x-X,y-Y],x:W,y:H,right:0,bottom:0,visible:true,dx:0,dy:0,angle:0,alpha:1}));
 const base=canvas(),baseData=new ImageData(new Uint8ClampedArray(src),W,H),bg=baseData.data;
 const layers=parts.map(p=>[p.z]);
 for(const p of parts){
  p.parent=parents[p.id]||null;
  for(let name=p.parent;name;name=parents[name])layers[parts.findIndex(a=>a.id===name)].push(p.z);
 }
 const paints=parts.map(p=>under[p.id]?parseInt(under[p.id].slice(1),16):null);
 for(let k=0;k<owner.length;k++){
  if(!owner[k])continue;
  const n=owner[k]-1,p=parts[n],x=k%W,y=Math.floor(k/W),i=k*4;
  if(x<p.x)p.x=x;if(y<p.y)p.y=y;if(x>p.right)p.right=x;if(y>p.bottom)p.bottom=y;
  for(let c=0;c<4;c++)bg[i+c]=empty.data[i+c];
 }
 // Feather one continuous wall behind all four hanging pans, including old shadows.
 for(let y=388;y<509;y++)for(let x=335;x<486;x++){
  const k=(y-Y)*W+x-X;
  if(owner[k])continue;
  const blend=Math.min(1,Math.max(0,Math.min(x-335,486-x,509-y,y-388+(x-477)*.23,x-342-(y-448)*.47))/11);
  for(let c=0;c<3;c++)bg[k*4+c]+=blend*(empty.data[k*4+c]-bg[k*4+c]);
 }
 base.getContext('2d').putImageData(baseData,0,0);
 await yieldKitchen();
 let pixelSlice=performance.now();
 for(const p of parts){
  if(p.right<p.x||p.bottom<p.y)throw Error('Empty kitchen sprite: '+p.id);
  p.w=p.right-p.x+1;p.h=p.bottom-p.y+1;p.pivot=[p.anchor[0]-p.x,p.anchor[1]-p.y];
  p.sprite=canvas(p.w,p.h);
  const g=p.sprite.getContext('2d'),pixels=g.createImageData(p.w,p.h);
  const tones=backing[p.id];
  if(tones){
   mask.clearRect(X,Y,W,H);mask.fill(new Path2D(shapes[p.z-1].path));
  }
  const coverage=tones&&mask.getImageData(p.x,p.y,p.w,p.h).data;
  for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){
   const k=(y+p.y)*W+x+p.x;
   const i=k*4,j=(y*p.w+x)*4;
   if(owner[k]!==p.z){
    if(coverage&&coverage[j+3]>=110&&owner[k]>p.z){
     const t=y/p.h;
     for(let c=0;c<3;c++){
      const shift=(2-c)*8;
      pixels.data[j+c]=((tones[0]>>shift)&255)*(1-t)+((tones[1]>>shift)&255)*t;
     }
     pixels.data[j+3]=255;
    }else if(layers[p.z-1].includes(owner[k])&&(!tones||coverage[j+3]>=110)){
     let child=parts[owner[k]-1];
     while(child.parent!==p.id)child=parts.find(a=>a.id===child.parent);
     const color=paints[child.z-1];
     pixels.data.set([color>>16,color>>8&255,color&255,255],j);
    }
    continue;
   }
   for(let c=0;c<4;c++)pixels.data[j+c]=src[i+c];
  }
  if(railMaterial&&(p.id==='roof-fence'||p.id==='rear-fence'))stainRoofTimber(pixels,railMaterial);
  g.putImageData(pixels,0,0);
  if(performance.now()-pixelSlice>=8){await yieldKitchen();pixelSlice=performance.now()}
  // The glass, weights and swinging brass must share a clean recessed case.
  if(['grandfather-clock','clock-pendulum','clock-left-weight','clock-right-weight'].includes(p.id)){
   g.save();g.translate(-X-p.x,-Y-p.y);
   if(p.id==='grandfather-clock'){
    const wood=g.createLinearGradient(1044,0,1075,0);
    ['#241322','#4e2e34','#351c29','#21121d'].forEach((c,i)=>wood.addColorStop(i/3,c));
    g.fillStyle=wood;g.fill(new Path2D('M1044 463L1076 456V517L1044 525Z'));
   }else{
    g.clearRect(X+p.x,Y+p.y,p.w,p.h);
    const bob=p.id==='clock-pendulum',cx=bob?1056:X+p.anchor[0],cy=bob?497: p.id==='clock-left-weight'?477:474,r=bob?7:3.7;
    const brass=g.createRadialGradient(cx-2,cy-2,.1,cx,cy,r);
    brass.addColorStop(0,'#fff1a0');brass.addColorStop(.75,'#e99a43');brass.addColorStop(1,'#965237');
    g.fillStyle='#f5ba66';g.fillRect(cx-.9,461-(cx-1044)*.18,1.8,cy-460+(cx-1044)*.18);
    g.fillStyle=brass;g.strokeStyle='#ffda81';g.lineWidth=1;g.beginPath();g.ellipse(cx,cy,r,bob?7:5,0,0,Math.PI*2);g.fill();g.stroke();
   }
   g.restore();
  }
 }
 const room=canvas();room.getContext('2d').putImageData(empty,0,0);
 function render(target,solo=null,clean=false){
  const g=target.getContext('2d');g.clearRect(0,0,W,H);
  if(!solo)g.drawImage(clean?room:base,0,0);
  for(const p of parts){
   if(solo?p.id!==solo:!p.visible)continue;
   g.save();g.globalAlpha=p.alpha;
   g.translate(p.anchor[0]+p.dx,p.anchor[1]+p.dy);g.rotate(p.angle);
   g.drawImage(p.sprite,-p.pivot[0],-p.pivot[1]);g.restore();
  }
 }
 const byId=new Map(parts.map(p=>[p.id,p]));
 return {parts,byId,base,room,render,hit:(x,y)=>parts[owner[Math.floor(y)*W+Math.floor(x)]-1]};
}
export function options(select,parts){
 for(const group of new Set(parts.map(p=>p.group))){
  const opt=document.createElement('optgroup');opt.label=group;
  for(const p of parts.filter(p=>p.group===group))opt.append(new Option(p.id.replaceAll('-',' '),p.id));
  select.append(opt);
 }
}
async function mount(){
 const im=document.getElementById('layered-kitchen'),panel=document.getElementById('kitchen-controls');
 if(!im||!panel||!document.documentElement.classList.contains('layered-home'))return;
 const rig=await createKitchen({railMaterial:im.parentElement.landingRailMaterial}),view=document.createElement('div');
 rig.base.style.cssText='position:absolute;inset:0;width:100%;height:100%';
 view.append(rig.base);
 for(const p of rig.parts){
  p.sprite.dataset.kitchenPart=p.id;
  Object.assign(p.sprite.style,{position:'absolute',left:p.x/9+'%',top:p.y/7.3+'%',width:p.w/9+'%',height:p.h/7.3+'%',zIndex:p.z,transformOrigin:p.pivot[0]/p.w*100+'% '+p.pivot[1]/p.h*100+'%'});
  view.append(p.sprite);
 }
 view.id='kitchen-sprites';view.setAttribute('aria-hidden','true');view.hidden=true;
 im.after(view);
 function sync(){
  view.hidden=im.hidden;
  Object.assign(view.style,{pointerEvents:'none',position:'absolute',left:im.style.left||'2.00893%',top:im.style.top||'0',width:im.style.width||'38.91369%',height:im.style.height||'56.08466%',transform:im.style.transform,zIndex:getComputedStyle(im).zIndex});
 }
 const select=panel.querySelector('select'),visible=panel.querySelector('input');
 options(select,rig.parts);select.value='chef-hat';
 function redraw(){
  for(const p of rig.parts){
   p.sprite.hidden=!p.visible;
   p.sprite.style.opacity=p.alpha;
   p.sprite.style.translate=(100*p.dx/p.w)+'% '+(100*p.dy/p.h)+'%';
   p.sprite.style.rotate=p.angle+'rad';
  }
  visible.checked=rig.byId.get(select.value).visible;
  view.dispatchEvent(new Event('kitchen-visibility'));
 }
 select.onchange=()=>visible.checked=rig.byId.get(select.value).visible;
 visible.onchange=()=>{rig.byId.get(select.value).visible=visible.checked;redraw()};
 panel.querySelector('button').onclick=()=>{for(const p of rig.parts)p.visible=true;redraw()};
 redraw();sync();im.style.opacity='0';
 new MutationObserver(sync).observe(im,{attributes:true,attributeFilter:['hidden','style']});
 panel.hidden=false;
 // Animation hooks use radians and sprite-space pixels. Redraw only on changes.
 window.kitchenRig={...rig,root:view,redraw};
 window.dispatchEvent(new Event('kitchen-ready'));
 animateKitchen(window.kitchenRig);
 await yieldKitchen();
 await mountBistro(window.kitchenRig);
 if(rasterScale===1)settleKitchenArtwork(window.kitchenRig).catch(()=>{});
}
// These older kitchen pieces already have fixed painted pixels: their
// movement is CSS only. Release their composited canvas backing stores
// once an identical decoded image is ready, one piece at a time.
async function settleKitchenArtwork({parts,root}){
 if(!root.isConnected||!('toBlob' in HTMLCanvasElement.prototype))return;
 const visible=parts.filter(p=>p.visible).sort((a,b)=>b.w*b.h-a.w*a.h);
 const idle=()=>new Promise(resolve=>{
  if(globalThis.requestIdleCallback)requestIdleCallback(resolve,{timeout:400});
  else setTimeout(resolve,60);
 });
 for(const p of visible){
  await idle();
  if(!root.isConnected)return;
  const c=p.sprite;
  if(document.hidden||c.hidden||!(c instanceof HTMLCanvasElement))continue;
  const blob=await new Promise(resolve=>c.toBlob(resolve));
  if(!blob)continue;
  const image=new Image(),url=URL.createObjectURL(blob);
  image.src=url;
  try{await image.decode()}catch{URL.revokeObjectURL(url);continue}
  if(p.sprite!==c||!c.isConnected){URL.revokeObjectURL(url);continue}
  image.width=c.width;image.height=c.height;image.alt='';image.draggable=false;
  image.dataset.kitchenPart=p.id;image.hidden=c.hidden;image.style.cssText=c.style.cssText;image.style.objectFit='fill';
  c.replaceWith(image);p.sprite=image;
  // Pending style restores still reference the old node for one tick.
  // A decoded blob no longer needs its object URL to stay renderable.
  URL.revokeObjectURL(url);c.width=c.height=0;
 }
}
mount().catch(error=>console.error('Kitchen using original artwork',error));

// Effects stay in artwork coordinates. The layout editor owns the sprite transforms.
export function animateKitchen({root,byId}){
 const stage=document.getElementById('layered-stage'), part=id=>byId.get(id);
 const tau=2*Math.PI,{sin,cos}=Math, clamp=x=>Math.max(0,Math.min(1,x));
 const ease=x=>(1-cos(Math.PI*clamp(x)))/2;
 const pans=['small-skillet','black-skillet','copper-skillet','brass-skillet'];
 const starts=new Map(),effects=[];
 let changed=new Set(),previous=new Set();
 function restoreInactive(){
  for(const el of previous){
   if(changed.has(el))continue;
   el.style.opacity='';el.style.scale='';el.style.rotate='';el.style.transformOrigin='50% 50%';
  }
  previous.clear();
 }
 const editing=()=>stage.classList.contains('layout-editing');
 function layer(id,x,y,w,h,draw){
  const c=document.createElement('canvas'),p=part(id);
  const scale=rasterScale;
  c.width=w*scale;c.height=h*scale;c.dataset.motion=id;
  p.sprite.after(c);
  const g=c.getContext('2d');
  function align(){
   const s=p.sprite.style,sx=parseFloat(s.width)*9/p.w,sy=parseFloat(s.height)*7.3/p.h;
   const dx=(x-192-p.x)*sx,dy=(y-18-p.y)*sy;
   Object.assign(c.style,{position:'absolute',pointerEvents:'none',zIndex:s.zIndex,
    left:parseFloat(s.left)+dx/9+'%',top:parseFloat(s.top)+dy/7.3+'%',
    width:w*sx/9+'%',height:h*sy/7.3+'%',transform:s.transform,
    transformOrigin:(p.w*sx/2-dx)*100/(w*sx)+'% '+(p.h*sy/2-dy)*100/(h*sy)+'%'});
  }
  align();stage.addEventListener('layered-layout-change',align);
  effects.push((t,age)=>{
   const hidden=editing()||!p.visible;
   if(c.hidden!==hidden)c.hidden=hidden;
   if(c.hidden)return;
   g.setTransform(scale,0,0,scale,-scale*x,-scale*y);g.clearRect(x,y,w,h);
   g.save();draw(g,t,age);g.restore();
  });
 }
 function glow(g,x,y,r,color,strength){
  const grad=g.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
  g.save();g.globalAlpha*=strength;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
 }
 function line(g,color,width,...coords){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();
  for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
  g.stroke();
 }
 function dot(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
 }
 function fade(id,a){
  const p=part(id);if(!p.visible)return;
  const el=p.sprite;changed.add(el);
  if(el.style.opacity!==String(a))el.style.opacity=a;
 }
 layer('clock-face',1042,406,34,46,g=>{
  const now=new Date(),seconds=now.getSeconds()+now.getMilliseconds()/1000;
  const minutes=now.getMinutes()+seconds/60,hours=now.getHours()+minutes/60;
  g.translate(1059,429);g.transform(.68,-.17,0,1,0,0);
  dot(g,0,0,18,'#ffdfa1');
  for(let i=0;i<12;i++){
   line(g,'#703626',i%3?1.3:2.4,0,-17,0,i%3?-15:-13);g.rotate(tau/12);
  }
  g.lineCap='round';
  for(const [id,f,len,w,color] of [['clock-hour-hand',hours/12,9,3.1,'#39192c'],['clock-minute-hand',minutes/60,14,2.2,'#321b34'],[null,seconds/60,16,1.4,'#e02f26']]){
   if(id&&!part(id).visible)continue;
   g.save();g.rotate(f*tau);line(g,color,w,0,3,0,-len);g.restore();
  }
  dot(g,0,0,2.1,'#832833');
 });
 // A small night landscape is shared by the doorway and the passage beyond it.
 function night(g,t){
  const sky=g.createLinearGradient(0,-120,0,120);
  ['#100937','#32207b','#9880ff','#ffc0ca','#53399c','#15113e'].forEach((c,i)=>sky.addColorStop([0,.32,.51,.59,.62,1][i],c));
  g.fillStyle=sky;g.fillRect(-230,-135,460,270);
  for(let i=0;i<240;i++){
   const x=(i*137.33)%446-223,y=-118+(i*43.737)%132;
   g.globalAlpha=.65+.29*sin(i+t*1.2);
   dot(g,x,y,i%9?.45:1,'#d6ffff');
  }
  g.globalAlpha=1;
  glow(g,2,-12,37,'#95eeff',.92);dot(g,2,-12,10,'#eeffff');
  for(let j=0;j<3;j++){
   g.beginPath();g.moveTo(-230,24);
   for(let x=-230;x<=230;x+=2){
    const h=12+5*j+sin(x*.12+j)*4+sin(x*.37)*1.3-Math.min(19,Math.abs(x)*.55);
    g.lineTo(x,h);
   }
   g.lineTo(230,25);g.fillStyle=['#7152b4','#462d91','#201257'][j];g.fill();
  }
  for(let i=0;i<40;i++){
   const y=26+i*2.4,x=sin(i*78+t)*(.08*y);
   line(g,i%3?'#b390ff88':'#ffe7edcc',1.1,x-y*.13,y,x+y*.13,y);
  }
 }
 // Register the stone reveal and the moving sky in a single coordinate
 // system. The narrow shaded return at the right is part of the arch.
 const concept=new Image();
 concept.src=new URL('../../../assets/layered/realm-concept.webp',import.meta.url);
 const masonry=new Path2D('M9 177V72C9 39 36 13 61 13C88 11 110 31 110 66V164L101 167 89 164 21 179Z');
 const opening=new Path2D('M21 179V76C21 49 39 31 58 29C77 28 89 44 89 69V165Z');
 layer('portal-vortex',828,315,185,300,(g,t,age)=>{
  const a=age('portal'),pull=a<2?sin(Math.PI*a/2):0;
  g.translate(834,317);g.scale(1.55,1.55);
  g.save();g.clip(masonry);
  if(concept.naturalWidth){
   g.drawImage(concept,505,200,122,184,0,0,122,184);
  }
  g.restore();
  g.clip(opening);g.translate(55,98);g.transform(1,-.19,0,1.72,0,0);
  const sky=g.createRadialGradient(0,0,0,0,0,48);
  ['#d1ffff','#775bf5','#372a9b','#211361','#110c3c'].forEach((c,i)=>sky.addColorStop([0,.09,.32,.75,1][i],c));
  g.fillStyle=sky;g.fillRect(-48,-60,96,120);
  g.globalCompositeOperation='lighter';
  for(let i=0;i<74;i++){
   const b=i*2.4+t*.09,r=3+(i*17.31+t*.9)%49;
   g.globalAlpha=.42+.33*sin(t*1.15+i);
   dot(g,r*cos(b),r*sin(b),i%9?.29:.62,'#bbeaff');
  }
  for(let j=0;j<3;j++){
   const phase=t*.34+j*tau/3+pull*.9;
   g.beginPath();
   for(let i=0;i<=155;i++){
    const u=i/155,b=phase+u*8.1,r=(3+u*33)*(1+.035*sin(4*b+t*.6));
    g.lineTo(r*cos(b),r*sin(b));
   }
   const color=j===0?'#59ceff':j===1?'#b877ff':'#428bff';
   const tint=g.createRadialGradient(0,0,0,0,0,38);
   tint.addColorStop(0,color);tint.addColorStop(.7,color);tint.addColorStop(.91,color+'55');tint.addColorStop(1,color+'00');
   g.lineCap='round';
   for(const [w,alpha] of [[6,.08],[2.5,.2],[.72,.72]]){
    g.strokeStyle=tint;g.lineWidth=w;g.globalAlpha=alpha;g.stroke();
   }
  }
  g.globalAlpha=.9;glow(g,0,0,8+pull*14,'#79edff',.65);
  dot(g,0,0,1.7+pull*4,'#ecffff');
 });
 function enter(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||stage.querySelector('.passage'))return;
  const door=part('portal-vortex').sprite.getBoundingClientRect(),box=stage.getBoundingClientRect();
  const x=door.left+door.width/2,y=door.top+door.height/2;
  const bot=document.getElementById('layered-player');
  let flight;
  if(bot&&!bot.hidden){
   const b=bot.getBoundingClientRect(),dx=x-b.left-b.width/2,dy=y-b.top-b.height/2;
   flight=bot.animate([{translate:'0 0',scale:1,opacity:1},{offset:.24,translate:dx+'px '+dy+'px',scale:.06,opacity:0},{offset:.83,opacity:0,scale:.06},{opacity:1,scale:1,translate:'0 0'}],{duration:3400,easing:'ease-in-out'});
  }
  const c=document.createElement('canvas');c.className='passage';c.width=1344;c.height=756;
  c.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
  stage.append(c);
  const g=c.getContext('2d'),start=performance.now(),cx=(x-box.left)*1344/box.width,cy=(y-box.top)*756/box.height;
  function travel(now){
   const t=(now-start)/1000;
   if(t>=3.4||editing()||root.hidden){c.remove();flight?.cancel();return}
   const f=ease((t-.45)/1.1)*ease((3.4-t)/.94);
   g.clearRect(0,0,1344,756);
   if(f>0){
    g.save();g.translate(cx+(672-cx)*f,cy+(378-cy)*f);
    g.scale(1+2.2*f,1+2.2*f);
    g.beginPath();g.ellipse(0,0,26+230*f,60+185*f,0,0,tau);g.clip();
    night(g,now/1000);
    g.globalCompositeOperation='lighter';
    for(let i=0;i<140;i++){
     const b=i*2.4+t*.22,r=16+250*((i*.618+t*.5)%1)**2;
     line(g,'#81eaff99',.6,r*cos(b),r*sin(b),r*1.07*cos(b),r*1.07*sin(b));
    }
    g.restore();
   }
   requestAnimationFrame(travel);
  }
  requestAnimationFrame(travel);
 }
 for(const [id,x,y,r] of [['stair-lantern',382,324,63],['portal-globe',931,303,85],['wall-lantern',1047,353,72],['range-light',745,359,88],['shelf-lamp',582,401,51],['left-wall-light',498,447,49],['beacon-light',862,32,26]]){
  layer(id,x-r,y-r,r*2,r*2,(g,t)=>{
   const q=t+x,light=.225+.018*sin(q*.86)+.008*sin(q*1.79);
   glow(g,x,y,r,'#ff8a24',light);glow(g,x,y,r*.33,'#fff49e',light+.075);
  });
 }
 layer('soup-surface',589,445,100,104,(g,t,age)=>{
  const boost=Math.exp(-age('soup')*1.6);
  glow(g,638,526,39,'#ffaa16',.35+.14*sin(t*5));
  for(let i=0;i<13;i++){
   const f=(t*(.85+i%3*.14)+i*.381)%1;
   dot(g,614+i*4,528+sin(i*9)*2-f*f*(6+boost*21),sin(f*Math.PI)*2.5,'#fff8b9');
  }
  if(!part('steam').visible)return;
  for(let i=0;i<3;i++)for(let j=0;j<32;j++){
   const f=(j/32+t*.52+i*.32)%1;
   g.globalAlpha=.13*sin(f*Math.PI);
   dot(g,622+i*15+sin(f*8-t*3+i)*7,523-f*66,2+f*5,'#ffeada');
  }
 });
 function stamp(g,id){
  const p=part(id);if(p.visible)g.drawImage(p.sprite,p.x+192,p.y+18);
 }
 const doors=['fridge-left-door','fridge-right-door','fridge-left-display','fridge-right-display','fridge-note'];
 layer('fridge',633,393,188,182,(g,t,age)=>{
  const a=age('fridge'),open=ease(a/.52)*ease((3.6-a)/.65);
  if(!open)return;
  for(const id of doors)fade(id,0);
  g.save();g.translate(690,418);g.transform(1,.15,0,1,0,0);
  g.fillStyle='#275173';g.fillRect(0,0,74,101);
  g.fillStyle='#a4edf7';g.fillRect(4,5,66,92);
  for(let row=0;row<3;row++){
   const y=32+row*31;
   for(let i=0;i<4;i++){
    const x=9+i*15,h=12+(i*7+row*3)%11;
    g.fillStyle=['#ff7755','#73984f','#fff4cf','#e9a138'][(i+row)%4];
    g.fillRect(x,y-h,10,h);g.fillRect(x+2,y-h-3,6,4);
    g.fillStyle='#ffffffbb';g.fillRect(x+1,y-h+4,8,4);
   }
   line(g,'#fff',3,5,y,69,y);
  }
  g.restore();glow(g,727,473,89,'#83eeff',open*.44);
  for(const side of [-1,1]){
   const x=side<0?690:764,angle=open*2.03;
   g.save();g.translate(x,0);g.transform(cos(angle),-side*.48*sin(angle),0,1,0,0);g.translate(-x,0);
   for(const id of side<0?[doors[0],doors[2]]:[doors[1],doors[3],doors[4]])stamp(g,id);
   g.restore();
  }
  for(let i=0;i<9;i++){
   const f=(t*.69+i*.23)%1,x=696+i*8,y=532-75*f;
   g.globalAlpha=open*sin(f*Math.PI);line(g,'white',1.6,x-3,y,x+3,y);line(g,'white',1.6,x,y-4,x,y+4);
  }
 });
 // Rotate the original rim and feed around the mast. The rim's short axis
 // is the foreshortened normal of the dish, measured from the source art.
 layer('satellite-dish',861,-12,176,157,(g,t,age)=>{
  const f=age('dish')/2.65;if(f>=1)return;
  const a=tau*ease(f),mix=clamp(Math.min(f,1-f)*14);
  fade('satellite-dish',1-mix);fade('dish-receiver',1-mix);
  g.globalAlpha=mix;
  // Camera up is (0,-.94,.342). Resolve the normal in that basis.
  const u=.53*cos(a)+.10*sin(a),v=.10*cos(a)-.53*sin(a);
  const ny=-.79+.342*v,nz=.287+.94*v;
  const x=946+14*u/.53,y=76+9*(v-.10);
  const angle=Math.atan2(u,-ny),short=52*Math.abs(nz);
  const tip=[x+29*u/.53,y+46*ny];
  function feed(){
   if(!part('dish-receiver').visible)return;
   const sx=x-u*9,sy=y-ny*9;
   dot(g,sx,sy,8,'#3f2741');dot(g,sx,sy,6,'#fff0d9');
   line(g,'#23182e',5,sx,sy,...tip);line(g,'#beb4d3',2,sx,sy,...tip);
   g.save();g.translate(tip[0]-989,tip[1]-41);
   const p=part('dish-receiver');
   g.drawImage(p.sprite,980-p.x-192,31-p.y-18,18,18,980,31,18,18);
   g.restore();
  }
  // The cutout includes the top of the mast. Bridge it to the fixed pedestal.
  line(g,'#291b33',17,946,129,944,108);
  line(g,'#ad94a8',12,946,129,944,108);
  line(g,'#fbe4cd',3,951,129,949,110);
  line(g,'#2a203e',18,944,115,x,y);
  line(g,'#877391',11,944,115,x,y);
  dot(g,944,109,10,'#342241');dot(g,944,109,7,'#9586a1');
  if(nz<0)feed();
  g.save();g.translate(x,y);g.rotate(angle);
  const shell=g.createLinearGradient(-52,0,52,0);
  ['#372845','#84668c','#d8bfd0','#665378','#2e2341'].forEach((c,i)=>shell.addColorStop(i/4,c));
  g.beginPath();g.moveTo(-52,0);g.bezierCurveTo(-49,short+21,49,short+21,52,0);
  g.fillStyle=shell;g.fill();g.strokeStyle='#281935';g.lineWidth=2;g.stroke();
  g.beginPath();g.ellipse(0,0,52,Math.max(.6,short),0,0,tau);
  g.fillStyle=shell;g.fill();g.stroke();
  if(nz>0){
   g.save();g.clip();g.scale(1,short/19.8);g.rotate(-.611);g.translate(-960,-76);
   stamp(g,'satellite-dish');
   // Fill the receiver socket before drawing the independently projected feed.
   const enamel=g.createLinearGradient(966,50,942,91);
   enamel.addColorStop(0,'#c59bb6');enamel.addColorStop(.59,'#e2b6c2');enamel.addColorStop(1,'#ffe8c6');
   g.beginPath();g.moveTo(940,82);g.lineTo(969,45);g.lineTo(983,54);
   g.lineTo(964,82);g.lineTo(971,96);g.lineTo(953,99);g.fillStyle=enamel;g.fill();
   g.restore();
   g.beginPath();g.ellipse(0,0,52,Math.max(.6,short),0,0,tau);
   g.lineWidth=2;g.strokeStyle='#ffede0';g.stroke();
  }
  g.restore();
  if(nz>=0)feed();
 });
 layer('chef-far-hand',546,446,134,114,(g,t,age)=>{
  const cycle=Math.min(age('chef'),t%14);
  const taste=ease(cycle/.85)*ease((2.1-cycle)/.75);
  const x=638+13*cos(3*t),y=525+3*sin(3*t);
  const tx=x+(573-x)*taste,ty=y+(506-y)*taste;
  const hx=602-9*taste+3*cos(3*t),hy=528-10*taste;
  line(g,'#452139',5,hx,hy,tx,ty);line(g,'#ffd389',2,hx,hy-1,tx,ty-1);
  g.fillStyle='#54263b';g.beginPath();g.ellipse(tx,ty,7,3,-.18,0,tau);g.fill();
  line(g,'#ffc052',2,tx-4,ty-1,tx+4,ty-2);
  if(taste>.86){
   g.globalAlpha=(taste-.86)/.14;
   line(g,'#ff86ac',4,592,467,596,471,600,465);
  }
 });
 layer('toast',436,420,70,92,(g,t,age)=>{
  const f=age('toast')/1.3;if(f>=1)return;
  const rise=4*f*(1-f);
  fade('toast',0);g.translate(471,499-rise*60);g.rotate(-.16+sin(tau*f)*.28);
  g.scale(1,.24+.76*rise);
  g.fillStyle='#f1a64c';g.strokeStyle='#602b21';g.lineWidth=2.5;
  g.beginPath();g.moveTo(-13,12);g.lineTo(-13,-4);g.bezierCurveTo(-25,-21,25,-21,13,-4);g.lineTo(13,12);g.closePath();g.fill();g.stroke();
  g.fillStyle='#ffdd86';g.fillRect(-9,-9,18,18);g.fillStyle='#fffaaf';g.fillRect(-4,-5,9,8);
 });
 for(const [id,x,y] of [['left-wisteria-long',465,236],['right-wisteria-tail',838,277]]){
  layer(id,x-51,y-28,105,155,(g,t)=>{
   for(let i=0;i<4;i++){
    const f=(t*.083+i*.263+x*.013)%1;
    g.globalAlpha=.85*sin(f*Math.PI);g.fillStyle=i%2?'#ffc8e9':'#c88bed';
    g.beginPath();g.ellipse(x+sin(f*8+i)*13+f*20,y-18+f*142,3,1.6,t+i,0,tau);g.fill();
   }
  });
 }
 // Keep the attachment seam still while a wave passes through the valance.
 layer('striped-awning',457,212,340,166,(g,t)=>{
  const p=part('striped-awning');fade(p.id,0);
  for(let x=0;x<p.w;x+=2){
   const h=p.h+sin(t*1.23+x*.042)*1.85;
   g.drawImage(p.sprite,x,0,2,p.h,p.x+192+x,p.y+18,2,h);
  }
 });
 function action(e){
  if(editing()||root.hidden||e.target.closest('button,input,select,details,a'))return;
  const stone=root.querySelector('[data-kitchen-part="gateway-stonework"]');
  if(stone?.pin&&part('portal-vortex').visible){
   const r=stone.getBoundingClientRect();
   const x=(e.clientX-r.left)/r.width*stone.width,y=(e.clientY-r.top)/r.height*stone.height;
   if(Math.abs(x-stone.pin.x)<stone.pin.w&&Math.abs(y-stone.pin.y)<stone.pin.h)return 'portal';
  }
  for(const id of [...pans,'toast','toaster','brass-bell','chime-frame','chef-head','chef-body','satellite-dish','dish-receiver','dish-base','fridge','soup-pot','steam','portal-vortex']){
   const p=part(id);if(!p.visible)continue;
   const b=p.sprite.getBoundingClientRect();
   if(!p.visible||e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)continue;
   if(id.startsWith('toast'))return 'toast';
   if(id.startsWith('chef'))return 'chef';
   if(id==='brass-bell'||id==='chime-frame')return 'bell';
   return pans.includes(id)?id:id==='fridge'?id:id==='portal-vortex'?'portal':id.includes('dish')?'dish':'soup';
  }
 }
 stage.addEventListener('click',e=>{
  const id=action(e);if(!id)return;
  const now=performance.now()/1000;
  if(id==='dish'&&now-starts.get(id)<2.65)return;
  if(id==='portal'){
   stage.dispatchEvent(new Event('portal-enter'));
   enter();
  }
  starts.set(id,now);
 });
 let last=-1;
 let tickRAF=null;
 function queuetick(){if(tickRAF===null&&!document.hidden)tickRAF=requestAnimationFrame(tick)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(tickRAF!==null)cancelAnimationFrame(tickRAF);tickRAF=null}else queuetick()});
 function tick(ms){
  tickRAF=null;if(document.hidden)return;queuetick();
  if(root.hidden||document.hidden||document.documentElement.classList.contains('profile-static'))return;
  // Offset the two kitchen passes by one 60 Hz frame.
  const slot=Math.floor(ms*.03);
  if(last===slot)return;
  last=slot;const started=profiling?performance.now():0;
  [changed,previous]=[previous,changed];
  const t=ms/1000,age=id=>t-(starts.get(id)??-Infinity);
  for(const effect of effects)effect(t,age);if(profiling)root.dataset.effectMs=(performance.now()-started).toFixed(2);
  if(editing()){starts.clear();restoreInactive();return}
  function swing(id,angle){
   const p=part(id),el=p.sprite;if(!p.visible)return;changed.add(el);
   el.style.transformOrigin=p.pivot[0]*100/p.w+'% '+p.pivot[1]*100/p.h+'%';
   el.style.rotate=angle+'rad';
  }
  fade('clock-hour-hand',0);fade('clock-minute-hand',0);
  swing('clock-pendulum',.105*sin(t*Math.PI));
  fade('steam',.48+.22*sin(3*t));
  const bell=age('bell');
  if(bell<3)swing('brass-bell',.36*sin(14*bell)*Math.exp(-1.5*bell));
  for(const id of ['chef-left-eye','chef-right-eye']){
   if(!part(id).visible)continue;
   const el=part(id).sprite;changed.add(el);
   el.style.scale='1 '+(1-.94*Math.max(0,1-Math.abs(t%4.7-2.4)/.14));
  }
  swing('chef-far-hand',.1*sin(3*t));
  for(const [i,id] of ['left-wisteria-long','left-wisteria-short','right-wisteria-tail'].entries())
   swing(id,.019*sin(t*.95+i)+.006*sin(2*t+i));
  for(const id of pans){
   const a=age(id);if(a<2.8)swing(id,.275*sin(a*10)*Math.exp(-1.53*a));
  }
  restoreInactive();
 }
 queuetick();
}

// Sample the library's brick arch once at load. Each pair follows a joint
// from the outside of the course to the inside. Warp only the masonry,
// leaving the original lamp, hearth and portal on their own layers.
function archBand(art){
 // Reuse intact stones where leaves or books obscure the donor arch.
 const stones=[
  [549,184,557,197],[561,176,566,192],[574,171,575,187],
  [588,171,587,187],[604,176,600,191],[618,187,611,199],
  [627,198,618,207],[631,210,624,219]
 ];
 const joints=stones.concat(stones.slice(0,-1).reverse());
 const sample=canvas(132,94),s=sample.getContext('2d');
 s.drawImage(art,505,167,132,94,0,0,132,94);
 const data=s.getImageData(0,0,132,94).data;
 const band=canvas(360,204),ctx=band.getContext('2d'),out=ctx.createImageData(360,204);
 for(let j=0;j<band.height;j++)for(let i=0;i<band.width;i++){
  const x=(i+.5)/3-60,y=(j+.5)/3-60+x*.135;
  if(y>0)continue;
  const angle=Math.atan2(-y,-x),u=angle/Math.PI*(joints.length-1);
  const n=Math.min(joints.length-2,Math.floor(u)),a=joints[n],b=joints[n+1],f=u-n;
  const ca=Math.cos(angle),sa=Math.sin(angle);
  const inner=1/Math.hypot(ca/35.5,sa/38),outer=1/Math.hypot(ca/(x<0?52:46),sa/54);
  const v=(outer-Math.hypot(x,y))/(outer-inner);
  if(v<0||v>1)continue;
  const pos=k=>a[k]+(b[k]-a[k])*f;
  const sx=pos(0)*(1-v)+pos(2)*v-505.5,sy=pos(1)*(1-v)+pos(3)*v-167.5;
  const ix=Math.floor(sx),iy=Math.floor(sy),px=sx-ix,py=sy-iy;
  const p=4*(iy*132+ix),dst=4*(j*360+i);
  for(let c=0;c<3;c++)out.data[dst+c]=
   (data[p+c]*(1-px)+data[p+c+4]*px)*(1-py)+(data[p+c+528]*(1-px)+data[p+c+532]*px)*py;
  // Keep the arch independent of the ivy. Continue the warm brick
  // pigment through small flecks of green in the reference.
  if(out.data[dst+1]>.76*out.data[dst]&&out.data[dst+1]>out.data[dst+2]){
   out.data[dst]=107+107*v;out.data[dst+1]=49+80*v;out.data[dst+2]=52+12*v;
  }
  out.data[dst+3]=255;
 }
 ctx.putImageData(out,0,0);return band;
}
// Work in the same 1344 x 756 floor coordinates as the hearth and sill.
// These details are painted once and are behind the refrigerator door.
function joinHearth(g,art){
 const {PI}=Math;
 g.save();g.scale(1/.744,1/.714);g.translate(-9,-14);
 g.lineJoin='round';g.lineCap='round';
 function fill(d,color){
  const p=new Path2D(d);g.fillStyle=color;g.fill(p);return p;
 }
 function edge(d,c,w=1){
  g.strokeStyle=c;g.lineWidth=w;g.stroke(typeof d==='string'?new Path2D(d):d);
 }
 function shade(x,y,u,v,...colors){
  const ramp=g.createLinearGradient(x,y,u,v);
  colors.forEach((c,i)=>ramp.addColorStop(i/(colors.length-1),c));return ramp;
 }
 function pool(x,y,rx,ry,c){
  g.save();g.translate(x,y);g.scale(rx,ry);
  const light=g.createRadialGradient(0,0,0,0,0,1);
  light.addColorStop(0,c);light.addColorStop(1,c.slice(0,7)+'00');
  g.fillStyle=light;g.fillRect(-1,-1,2,2);g.restore();
 }
 // A common shadow beds the door, pier and step into the tile floor.
 pool(399,332,38,10,'#35182dc0');
 pool(395,337,23,5,'#36152bb0');
 pool(494,320,18,5,'#341529ad');
 // Brick spandrel behind the vine. Fade up into the lamp's golden plaster.
 g.save();
 g.clip(new Path2D('M390 158L448 183 416 240 390 240Z'));
 g.fillStyle=shade(423,170,401,206,'#84463200','#9f5930e8','#74352e','#633433');
 g.fillRect(390,155,61,85);
 pool(408,188,7,8,'#884329c9');
 edge('M392 187L416 182M392 201L423 194M408 184V197','#461f2b9a',1);
 edge('M392 188L415 183M392 202L423 195','#ffb26066',.8);
 g.restore();
 pool(434,182,26,14,'#ffad5794');
 pool(457,166,36,27,'#ff9e373d');
 // Match mortar across the corner by drawing both faces from one list
 // of heights. Use several unoccluded stones below the original ivy.
 const courses=[211,223,235,249,261,273,285,299,311,326];
 for(let i=0;i<courses.length-1;i++){
  const y=courses[i],h=courses[i+1]-y;
  const row=[356,379,396,339][i%4];
  for(const left of [true,false]){
   const width=left?11.75:27.5;
   g.save();g.translate(392,y);g.transform(left?-1:1,left?-.232:-.187,0,1,0,0);
   if(left){
    g.save();g.translate(width,0);g.scale(-1,1);
    g.drawImage(art,501,row-1,14,12,0,0,width,h+.8);
    g.restore();
   }else{
    g.drawImage(art,516,row,10,11,0,0,width,h+.8);
   }
   g.fillStyle=shade(0,0,0,h,'#622a236e','#db885428','#8229370a','#2a112935');
   g.fillRect(0,0,width,h);
   g.fillStyle=shade(0,0,width,0,'#fca15f58','#7c2e2505','#24112766');
   g.fillRect(0,0,width,h);
   edge('M0 0H'+width,'#351326c9',1.1);
   edge('M0 1H'+(width-.4),'#ffc68180',.75);
   // Small bevel nicks break the otherwise uniform glints on the blocks.
   const chip=2+(i*7.6)%(.72*width);
   edge('M'+chip+' .5l1.6 .4 .8 -.3','#552231ab',.9);
   edge('M'+chip+' 1.4l1.6 .2','#ffc58c61',.55);
   g.restore();
  }
 }
 edge('M392 211V320','#f4a5636e',1.1);
 edge('M380.4 211V320','#341f2bcc',1);
 pool(385,222,19,32,'#ff9d396a');
 g.fillStyle=shade(409,0,419,0,'#9167ff00','#835beb36','#b4a0ffc9');g.fillRect(409,242,10,90);
 // The library and portal have the same warm brickwork. Follow the
 // spring line of the arch down the opposite side of the doorway.
 g.save();g.translate(490,232.7);g.transform(1,-.155,0,1,0,0);
 g.drawImage(art,516,301,11,122,0,-1,10,91);
 g.fillStyle=shade(0,0,10,0,'#e5a5fc87','#9f66472c','#4e20377d');g.fillRect(0,-1,10,91);
 g.restore();
 g.drawImage(archBand(art),394.5,177.5,120,68);
 pool(413,229,22,38,'#ff942f52');
 pool(454,184,42,30,'#ffb34f74');
 g.save();g.translate(454.5,237.5);g.transform(1,-.135,0,1,0,0);
 const outer='M-52 0A52 54 0 0 1 0 -54A46 54 0 0 1 46 0';
 edge(outer,'#422033',1.6);
 edge('M-51 0A51 53 0 0 1 0 -53A45 53 0 0 1 45 0','#ffcd894f',.9);
 edge('M-35.5 0A35.5 38 0 0 1 35.5 0','#36182e',1.65);
 edge('M-36.7 0A36.7 39.2 0 0 1 36.7 0','#ffd389cd',1.1);
 // Slightly projecting central voussoir catches the pendant's light.
 const key=fill('M-6 -55Q0 -57 6 -55L4 -39Q0 -40 -4 -39Z',shade(-6,-53,4,-40,'#e49a4c','#8d472c','#be7136'));
 edge(key,'#492035',1.05);edge('M-5 -54Q0 -55 5 -54M-5 -54L-3.6 -41','#ffdc91',.85);
 fill('M0 -53L1 -49 3.2 -48 1 -47 0 -43 -1 -47 -3.2 -48 -1 -49Z','#ffdf83');
 g.restore();
 edge('M419.2 242V333M490 233V321','#37203b',1.3);
 edge('M418 243V329M491 233V318','#d6b5f894',.9);
 edge('M416.6 248V312','#4924508c',.75);
 edge('M492.5 233V318','#4820428c',.65);
 // Carved coping wraps both faces of the support.
 function ledge(y,h,projection){
  const x0=381-projection,x1=419+projection;
  g.save();g.translate(0,y);
  const front=new Path2D('M'+x0+' -3.5L393 0 '+x1+' -5v'+h+'L393 '+h+' '+x0+' '+(h-3.5)+'Z');
  g.save();g.clip(front);
  g.drawImage(art,499,408,17,18,x0,-4,393-x0,h+5);
  g.drawImage(art,515,408,14,19,393,-5,x1-393,h+6);
  g.fillStyle=shade(x0,0,x1,0,'#4620306e','#ffb55f55','#311b2d32','#31163179','#9371d648');
  g.fillRect(x0,-6,x1-x0,h+8);
  g.restore();
  edge(front,'#3b1b2e',1);
  edge('M'+(x0+.6)+' -2.6L393 1 '+(x1-.6)+' -4','#efb476ac',.9);
  edge('M393 1V'+(h-.7),'#fbb17261',1);
  g.restore();
 }
 ledge(320,14,1);ledge(334,4.8,2.3);ledge(317,4,1.7);
 ledge(246.5,4,1.6);
 fill('M379 244L393 247.5 421 242.5V244L393 249 379 245Z','#d08c45');
 edge('M380 244L393 247.4 420 242.5','#ffd27c',.75);
 fill('M489 232L501 230V235L489 237Z','#6d3c37');
 edge('M489 232L501 230V235L489 237Z','#32162b');
 edge('M490 233L500 231','#ecac5c',1.1);
 // Inset brass star chart on the portal-facing stone. Its center is
 // aligned with the portal activation glow, independent of the vine.
 const matrix=g.getTransform(),pin=matrix.transformPoint({x:405.7,y:278.5});
 g.canvas.pin={x:pin.x,y:pin.y,w:matrix.a*7.5,h:matrix.d*24};
 g.save();g.translate(405.7,278.5);g.transform(.94,-.18,0,1,0,0);
 const recess=fill('M0 -24L6 -18V18L0 24 -6 18V-18Z',shade(-6,0,6,0,'#38192c','#533144','#2e1931'));
 edge(recess,'#2d1328',1.7);edge(recess,shade(-3,-20,3,20,'#ffcf75','#965131','#db9d58'),.8);
 edge('M0 -16V16M-3 -12L0 -9 3 -12M-3 12L0 9 3 12','#c88849',.8);
 for(const y of [-17,17]){
  g.beginPath();g.arc(0,y,1.3,0,2*PI);g.fillStyle='#ffe49c';g.fill();
 }
 const socket=fill('M0 -8L5.3 0 0 8 -5.3 0Z','#6c3b39');edge(socket,'#e3a549',1);
 fill('M0 -6L3.5 0 0 6 -3.5 0Z',shade(-1,-6,2,5,'#70e8ff','#7272e6','#43287c'));
 fill('M0 -5L.8 -1 3 0 .8 1 0 5 -.8 1 -3 0 -.8 -1Z','#e3ffff');
 g.restore();
 g.restore();
}

// The kitchen shares the second atlas already decoded for the greenhouse chair.
// Coordinates below are in that atlas. Only the rear masonry stays on the wall.
async function mountBistro({root,parts,base}){
 const stage=document.getElementById('layered-stage'),art=stage.accentAtlas;
 await art.decode();
 const kitchen=document.createElement('div');
 kitchen.id='arched-kitchen';
 // Native house span x=41..404, y=98..374. Keep the outer roof and portal.
 kitchen.style.cssText='position:absolute;left:'+((9+42*.744-27)/523*100)+'%;top:'+((14+118*.714)/424*100)+'%;width:'+(488*.744/523*100)+'%;height:'+(388*.714/424*100)+'%;pointer-events:none;z-index:240;filter:saturate(.76) brightness(.97) contrast(.91)';
 const source=canvas(530,506),b=source.getContext('2d');
 b.drawImage(art,0,0);
 const layers=[],hits=[],reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const {sin,cos,PI}=Math;
 let t=0,dim=false;
 function surface(id,x,y,w,h){
  const scale=rasterScale;
  const c=canvas(w*scale,h*scale);c.dataset.kitchenPart=id;c.atlasBox=[x,y,w,h];
  Object.assign(c.style,{position:'absolute',left:(x-42)/488*100+'%',top:(y-118)/388*100+'%',width:w/488*100+'%',height:h/388*100+'%'});
  kitchen.append(c);
  const g=c.getContext('2d');g.setTransform(scale,0,0,scale,-x*scale,-y*scale);return g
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
   source.getContext('2d').drawImage(c,0,0);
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
 function animate(id,box,fn,phase){
  const g=surface(id,...box);
  let previous,painted=-Infinity;
  layers.push(()=>{const key=phase?phase():id==='lantern-spill'?dim:id==='tangerine'?(fruit()<1.4?t:0):id==='espresso'?(coffee()<3.3?t:0):t;
   if(key===previous)return;
   previous=key;painted=t;g.clearRect(...box);g.save();fn(g);g.restore();
  });
  if(id==='lantern-spill')g.canvas.style.animation='realm-dome-twinkle 4s ease-in-out infinite alternate';
 }
 function rotate(el,degrees){
  const angle=degrees+'deg';
  if(el.style.rotate!==angle)el.style.rotate=angle;
 }
 function press(box,fn){hits.push({box,fn})}
 function age(box,...extra){let start=-50;for(const bounds of [box,...extra])press(bounds,()=>start=reduced.matches?(start===-1?-50:-1):t);return ()=>t-start}
 function pulse(a,len){return a<len?sin(PI*a/len)**2:0}
 function glow(g,x,y,r,tint,a){
  const f=g.createRadialGradient(x,y,0,x,y,r);
  f.addColorStop(0,tint);f.addColorStop(1,tint+'00');g.save();g.globalAlpha=a;g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);g.restore()
 }
 // Unwrap the left cabinet run so its stone lip, mortar courses and
 // drawer rails line up horizontally. Restore the missing timber and stone
 // from the original artwork in this plane, not with screen-space patches.
 const rectified=canvas(376,470),registered=rectified.getContext('2d',{willReadFrequently:true});
 const slope=.22;
 registered.setTransform(1,slope,0,1,0,0);
 registered.drawImage(art,0,0);
 const finish=canvas(376,470),material=finish.getContext('2d',{willReadFrequently:true});
 // Copy two uninterrupted drawers and the countertop nosing at their
 // existing pitch. The final joint follows the intact corner drawer.
 material.drawImage(rectified,191,401,68,54,246,401,68,54);
 material.drawImage(rectified,258,401,3,54,313,401,10,54);
 // The parts of the backsplash hidden by the chef are lit by the same
 // arch lamp. Use the warm edge colors of the original brick courses,
 // interpolated across the wall with soft corners and fine stone grain.
 const knots=[
  [344,[242,142,48],[250,171,70]],
  [352,[229,140,46],[246,155,63]],
  [355,[203,106,32],[223,116,48]],
  [358,[247,153,53],[246,154,54]],
  [377,[239,131,43],[248,141,55]],
  [381,[214,109,33],[220,116,45]],
  [384,[249,167,65],[253,170,72]],
  [395,[229,131,49],[239,130,57]],
  [398,[184,84,32],[203,99,44]],
  [401,[243,178,102],[246,176,99]],
  [405,[250,212,140],[252,201,126]]
 ];
 const tile=material.getImageData(239,343,89,63),mortarPixels=tile.data;
 for(let j=0;j<63;j++){
  const y=343+j;
  let n=1;while(n<knots.length-1&&y>knots[n][0])n++;
  const [p0,west0,east0]=knots[n-1],[p1,west1,east1]=knots[n];
  const v=Math.min(1,Math.max(0,(y-p0)/(p1-p0)));
  for(let i=0;i<89;i++){
   const x=239+i,idx=(j*89+i)*4,u=Math.min(1,Math.max(0,(x-246)/73));
   const phase=(x+3*(y>357)+18*(y>383))%36;
   const mortar=y<396 ? Math.exp(-(((phase-16)/1.45)**2)) : 0;
   const jitter=((Math.imul(x*137+j*237,2654435761)>>>19)&31)/31-.5;
   const grain=5.4*jitter+2.3*cos(x*.32-y*.18)+2.1*sin(x*.22+y*.49);
   const lamp=7*sin(PI*u)*Math.max(0,1-(y-344)/56);
   for(let k=0;k<3;k++){
    const a=west0[k]*(1-u)+east0[k]*u,d=west1[k]*(1-u)+east1[k]*u;
    const val=a*(1-v)+d*v+grain+lamp-mortar*(k===0?18:13);
    mortarPixels[idx+k]=y<401?val:mortarPixels[idx+k]*v+val*(1-v);
   }
   mortarPixels[idx+3]=255;
  }
 }
 material.putImageData(tile,239,343);
 // The blend just covers the old character, retaining original shelves,
 // other objects, and intact corners around the cleaned area.
 const stencil=canvas(376,470),mask=stencil.getContext('2d');
 mask.filter='blur(3px)';
 mask.fill(new Path2D('M239 350Q258 345 276 348Q301 348 307 361Q322 373 306 384L310 392Q321 399 319 412L309 427Q325 437 313 451L269 454 255 447 258 422Q252 414 250 405L254 387 247 376Q240 368 239 350Z'));
 material.globalCompositeOperation='destination-in';material.drawImage(stencil,0,0);
 b.save();b.transform(1,-slope,0,1,0,0);b.drawImage(finish,0,0);b.restore();
 // Lift the actual handles and cookware without carrying a ring of the
 // backsplash with them. Repair only the original silhouettes and their
 // painted shadows; borrow from nearby pixels along the same brick course.
 const panSpecs=[
  [328.7,291.8,13.8,14.1,258,328.4],
  [359.4,293.2,15.8,15.2,254,357.9],
  [386.2,272.1,10.1,10.3,254,386.8],
  [416.2,276.7,11,11.1,256,416.4]
 ];
 const tex=canvas(143,82),panWall=tex.getContext('2d'),region=[299,241,143,82];
 panWall.drawImage(art,...region,0,0,143,82);
 const nearby=panWall.getImageData(0,0,143,82),repair=panWall.createImageData(143,82);
 const course=x=>(x-345)*(x<345?-.195:.155);
 const masked=(x,y)=>{
  let coverage=0;
  for(const [cx,cy,rx,ry,hinge,hx] of panSpecs){
   const basin=1.6-Math.hypot((x-cx-.75)/(rx+1.2),(y-cy-2.7)/(ry+1.2))*1.27;
   const lever=y>hinge+4&&y<cy-ry+2?(4.2-Math.abs(x-hx-.72))*.38:0;
   coverage=Math.max(coverage,basin,lever);
  }
  return Math.min(1,Math.max(0,coverage));
 };
 function sample(x,y){
  const i=Math.round(x-region[0]),j=Math.round(y-region[1]);
  if(i<0||i>=143||j<0||j>=82)return null;
  const idx=(j*143+i)*4,a=nearby.data;
  if(a[idx]<98||a[idx+1]>a[idx]*.85||a[idx+2]>a[idx]*.57)return null;
  return [a[idx],a[idx+1],a[idx+2]];
 }
 for(let j=0;j<82;j++)for(let i=0;i<143;i++){
  const x=region[0]+i,y=region[1]+j,k=(j*143+i)*4;
  const f=masked(x,y);
  if(f<.025)continue;
  const values=[];
  // Interpolate along both sides of the same mortar horizon. Filtering
  // excludes the steam already painted into the stove side of the atlas.
  for(const dir of [-1,1]){
   for(let d=3;d<61;d+=2){
    const sx=x+d*dir,sy=y+course(sx)-course(x);
    if(masked(sx,sy)>.025||(sx>=397&&sx<=408&&sy>279)||(sx>=357&&sy>310))continue;
    const c=sample(sx,sy);
    if(c){values.push([c,1/(5+d),sx]);break}
   }
  }
  if(!values.length)continue;
  const grain=1.1*sin(x*1.04+y*.27)+.8*sin(x*.625-y*.8);
  const total=values.reduce((sum,v)=>sum+v[1],0);
  for(let c=0;c<3;c++)repair.data[k+c]=values.reduce((sum,[rgb,w,sx])=>sum+(rgb[c]+(sx-x)*(.34-c*.05))*w,0)/total+grain;
  const edge=Math.min(1,f*1.55);
  repair.data[k+3]=255*edge*edge*(3-2*edge);
 }
 panWall.putImageData(repair,0,0);
 // Soften tiny interpolation transitions while retaining the exact stencil
 // at the original rack and circular shadows.
 const softened=canvas(143,82),soft=softened.getContext('2d');
 soft.filter='blur(1.15px)';soft.drawImage(tex,0,0);
 const blurred=soft.getImageData(0,0,143,82).data;
 for(let i=0;i<repair.data.length;i+=4){
  if(repair.data[i+3]<4||blurred[i+3]<6)continue;
  for(let c=0;c<3;c++)repair.data[i+c]=.18*repair.data[i+c]+.82*blurred[i+c];
 }
 panWall.putImageData(repair,0,0);
 b.drawImage(tex,region[0],region[1]);
 // Clip the old balcony out of the backing layer so the house floor shows
 // through between the stools and beneath the kitchen counter.
 const backing=base.getContext('2d');
 backing.save();backing.globalCompositeOperation='destination-out';
 backing.fill(new Path2D('M32 536L450 487L635 493L642 529L737 529L737 636L724 730H25Z'));
 backing.restore();
 const apron=surface('hearth-landing',143,350,419,201);
 function shadow(x,y,w,h,angle,opacity){
  apron.save();apron.translate(x,y);apron.rotate(angle);apron.scale(w,h);
  const f=apron.createRadialGradient(0,0,0,0,0,1);
  f.addColorStop(0,'#31162d');f.addColorStop(.53,'#31162d99');f.addColorStop(1,'#31162d00');
  apron.globalAlpha=opacity;apron.fillStyle=f;apron.fillRect(-1,-1,2,2);apron.restore()
 }
 shadow(364,465,144,28,-.21,.57);
 shadow(385,464,120,8,-.21,.47);
 shadow(484,421,65,22,.12,.55);
 shadow(246,483,61,18,.31,.47);
 // Keep the whole stove arch in a single texture through the shared pier.
 const wall=surface('hearth-arches',42,118,496,388);
 const outline='M47 284L93 266L105 248L218 219L242 177L261 152L345 151L435 152L504 163L527 197L527 245L515 259V422L496 421L460 432L314 484L282 497L203 473L100 460L47 441Z';
 draw(wall,outline,source);
 const stone=surface('gateway-stonework',466,190,204,285);
 joinHearth(stone,art);
 // Extract the trailing ivy by pigment so gaps between pairs of leaves
 // stay open over both the bricks and the violet return.
 const ivy=canvas(47,168),leaves=ivy.getContext('2d');
 leaves.drawImage(art,499,162,47,168,0,0,47,168);
 const pixels=leaves.getImageData(0,0,47,168),rgba=pixels.data;
 for(let i=0;i<rgba.length;i+=4){
  const x=i/4%47,y=Math.floor(i/188);
  const r=rgba[i],v=rgba[i+1],b=rgba[i+2];
  rgba[i+3]*=Math.min(1,Math.max(0,(v-.72*r+2)/12))*Math.min(1,Math.max(0,(v-b+1)/12));
  // The lamp next to the vine is the same gold as its tips. Follow
  // the narrowing stem to keep that sliver out of the leaf mask.
  if((y>53&&x>30)||(y>65&&x>26)||(y>91&&x>24)||(y>76&&x<6))rgba[i+3]=0;
 }
 leaves.putImageData(pixels,0,0);
 animate('gateway-ivy',[490,154,85,183],g=>{
  g.translate(511,162);g.rotate(.011*sin(t*.69));
  g.transform(1.24,0,.018,.94,0,0);
  g.shadowColor='#1a0e1ccc';g.shadowBlur=4;g.shadowOffsetY=3;
  g.drawImage(ivy,-11,0);
 });
 // Fit each path to the original cookware, then pivot at its fixed hook
 // instead of importing the old shadow or part of the wall into the motion.
 const pendulum=(a,sign)=>a>0&&a<3?sign*14.2*sin(a*9.2)*Math.exp(-1.57*a):0;
 for(const [i,[x,y,rx,ry,top,hx]] of panSpecs.entries()){
  const a=age([x-rx-2,top,x+rx+2,y+ry+3]),Y=y-ry+2;
  const shape='M'+(hx-2)+' '+top+'L'+(hx+1.9)+' '+top+
    'L'+(x+2.1)+' '+(Y+1)+'L'+(x-2.1)+' '+(Y+1)+'Z M'+(x-rx)+' '+y+
    'a'+rx+' '+ry+' 0 1 0 '+(2*rx)+' 0a'+rx+' '+ry+' 0 1 0 '+(-2*rx)+' 0Z';
  const pan=piece('hanging-pan-'+i,[x-rx-3,top-1,rx*2+6,y+ry-top+5],shape,[hx,top]);
  layers.push(()=>rotate(pan,reduced.matches?0:pendulum(a(),i%2?-1:1)))
 }
 const easeDoor=q=>{const u=Math.max(0,Math.min(1,q));return u*u*(3-2*u)};
 let action={at:-50,from:0,to:0};
 const fridge=()=>{
  const age=t-action.at;
  if(reduced.matches)return action.to;
  if(action.to===1&&age>3.3)return 1-easeDoor((age-3.3)/.72);
  return action.from+(action.to-action.from)*easeDoor(age/(action.to?.65:.55))
 };
 function toggleFridge(){
  const from=fridge(),closing=action.to===1&&(reduced.matches||t-action.at<3.3);
  action={at:t,from,to:closing?0:1};
 }
 press([431,274,505,391],toggleFridge);
 press([477,391,505,423],toggleFridge);
 press([505,284,521,379],()=>{if(fridge()>.7)toggleFridge()});
 piece('enamel-fridge',[428,269,78,162],'M432 275L453 269L499 280L502 416L484 426L432 414Z');
 const fridgeDoor=new Path2D('M434 277L497 284V362L434 352Z');
 const shelfPlate=canvas(126,170),shelfPen=shelfPlate.getContext('2d');
 const fridgeFace=(g,d,fill,edge,wide=.72)=>{
  const p=typeof d==='string'?new Path2D(d):d;g.fillStyle=fill;g.fill(p);
  if(edge){g.strokeStyle=edge;g.lineWidth=wide;g.stroke(p)}
 };
 const tint=(g,x0,y0,x1,y1,stops)=>{
  const s=g.createLinearGradient(x0,y0,x1,y1);
  stops.forEach((c,i)=>s.addColorStop(i/(stops.length-1),c));return s
 };
 shelfPen.scale(2,2);shelfPen.translate(-434,-277);
 shelfPen.clip(fridgeDoor);
 fridgeFace(shelfPen,'M434 277L497 284V363L434 353Z','#5b4856');
 fridgeFace(shelfPen,'M438 282L493 288V357L438 348Z','#d3bbad','#7b6171',1.4);
 fridgeFace(shelfPen,'M439 284L490 289V352L440 344Z',tint(shelfPen,440,284,489,351,['#9fb7bc','#ded4c0','#afaaae']));
 fridgeFace(shelfPen,'M439 284L445 289V342L440 344Z','#788694');
 fridgeFace(shelfPen,'M490 289L493 288V357L490 351Z','#71697b');
 fridgeFace(shelfPen,'M449 288L474 291V292.6L449 289.6Z','#fff3c5');
 shelfPen.save();shelfPen.transform(1,.122,0,1,440,286);
 function jar(g,x,y,w,h,c0,c1){
  const cap=Math.min(3,w*.29);
  fridgeFace(g,`M${x+cap} ${y-h-2}h${w-2*cap}v3l${cap} 2v${h-2}q${-w*.5} 2 ${-w} 0v${2-h}l${cap} -2Z`,
   tint(g,x,y,x+w,y,[c0,c1,c0]),'#59465688');
  fridgeFace(g,`M${x+cap-.45} ${y-h-3}h${w-2*cap+.9}v2.75h${2*cap-w-.9}Z`,'#c6a27b');
  fridgeFace(g,`M${x+1} ${y-h+5}h${w-2}v${h*.29}h${2-w}Z`,'#fae1b9bb');
  g.fillStyle='#f9ece286';g.fillRect(x+1.35,y-h+4,.8,h-4.5);
 }
 jar(shelfPen,3,25,10.5,14,'#8e594d','#ddb282');
 jar(shelfPen,18,25,12,17,'#687159','#a9b997');
 jar(shelfPen,36,25,11,10,'#93715c','#d6ac7d');
 jar(shelfPen,7,53,9,12.8,'#83586d','#d6a6a4');
 jar(shelfPen,21,53,12,9.7,'#8e6372','#cfa7b6');
 fridgeFace(shelfPen,'M35 48L44 45 48 47V54H35Z','#b49964','#735d59');
 for(const y of [26,54]) {
  fridgeFace(shelfPen,`M2 ${y-1.5}H48L51 ${y+.5}H1Z`,'#eee2c8');
  fridgeFace(shelfPen,`M1 ${y+.5}H51V${y+3}H1Z`,'#9f99a6','#675d72');
  fridgeFace(shelfPen,`M2 ${y+.25}H50V${y+.9}H2Z`,'#f2e9d2');
 }
 shelfPen.restore();
 const hingeX=497,hingeY=284;
 animate('refrigerator-door',[426,264,106,119],g=>{
  const progress=fridge();
  if(progress<.001)return;
  g.drawImage(shelfPlate,434,277,63,85);
  const theta=1.88*progress,c=cos(theta),swing=sin(theta);
  // Face and liner share a hinge. Camera foreshortening changes width;
  // skew gives the free edge the same depth direction as the upper sill.
  g.save();g.translate(hingeX,hingeY);g.transform(c,-.23*swing,0,1,0,0);g.translate(-hingeX,-hingeY);
  if(c>0){
   g.save();g.clip(fridgeDoor);g.drawImage(art,0,0);g.restore();
  }else{
   fridgeFace(g,fridgeDoor,tint(g,434,352,498,284,['#a58e87','#d6c9b0','#e3cfb2']),'#836d70',1.7);
   fridgeFace(g,'M439 284L491 290V354L439 346Z','#b4aba7','#f3d9b6',1.4);
   for(const y of [305,327,346]){
    fridgeFace(g,`M441 ${y-2}L490 ${y+3}V${y+8}L441 ${y+2}Z`,
     tint(g,438,y,438,y+7,['#ded1ba','#92838b']),'#887583');
   }
  }
  g.restore();
  // A slim enamel edge stays visible when the panel passes edge-on.
  const edgeX=hingeX-63*c,upper=277+14.49*swing,lower=upper+75;
  fridgeFace(g,`M${edgeX} ${upper}l${2.8*swing} -.8v75l${-2.8*swing} .8Z`,
   tint(g,edgeX,upper,edgeX+3,upper,['#836473','#d9b4aa','#a58291']));
  g.strokeStyle='#efc4a5a6';g.lineWidth=.58;g.beginPath();g.moveTo(edgeX,upper+.5);g.lineTo(edgeX,lower-.35);g.stroke();
 },fridge);
 const soup=age([364,302,432,355]);
 const pot=piece('stew-pot',[379,313,51,35],'M382 322L391 319Q404 315 421 320L428 323L423 328L421 342Q404 349 388 342L386 329Z',[405,343]);
 layers.push(()=>rotate(pot,reduced.matches?0:soup()<2?2.7*sin(10*soup())*Math.exp(-1.7*soup()):0));
 animate('simmer',[365,256,77,99],g=>{
  const heat=pulse(soup(),2);
  glow(g,404,324,24,'#ffae38',.23+.045*sin(4*t)+heat*.26);
  for(let i=0;i<5;i++){
   const q=(i*.2+t*.49)%1;
   g.fillStyle='#ffefa6';g.globalAlpha=sin(q*PI);g.beginPath();g.arc(393+i*5+sin(t*4+i),324-q*(4+heat*6),1.35*sin(q*PI),0,PI*2);g.fill()
  }
  for(let j=0;j<3;j++){
   g.beginPath();g.lineJoin='round';
   for(let i=0;i<28;i++){
    const q=i/28;
    g.lineTo(401+j*2+q*(7*sin(q*8-t*1.7+j*.6)+2),319-q*(37+heat*14))
   }
   g.strokeStyle='#fff3dc';g.lineWidth=2.5+j;g.globalAlpha=.11+.045*sin(t*2+j);g.stroke()
  }
 });
 // The chef is on a break; retain the rig so it can be restored.
 const showBistroChef=false;
 if(showBistroChef){
 const greet=age([242,284,345,390]);
 const chef=parts.filter(p=>p.group==='Chef'&&!p.id.endsWith('boot'));
 animate('pastry-chef',[232,270,157,138],g=>{
  const taste=pulse(greet(),2),lift=sin(1.9*t);
  g.translate(282,343+1.2*lift);g.scale(.79,.79);g.translate(-549,-491);
  for(const p of chef){
   g.save();const x=p.x+192,y=p.y+18;
   const head=/head|ear|hat|visor|eye|smile/.test(p.id);
   if(head){g.translate(550,517);g.rotate(.035*lift-.12*taste);g.translate(-550,-517)}
   if(p.id.includes('eye')){g.translate(0,y+6);g.scale(1,1-.93*Math.max(0,1-Math.abs(t%4.7-2.4)/.15));g.translate(0,-y-6)}
   if(p.id.includes('far-')){g.translate(575,530);g.rotate(-.28-.16*sin(t*3)-.7*taste);g.translate(-575,-530)}
   g.drawImage(p.sprite,x,y);g.restore()
  }
  const x=606-27*taste,y=516-19*taste-5*sin(t*3);
  g.lineWidth=4;g.strokeStyle='#532f32';g.beginPath();g.moveTo(x,y);g.lineTo(699-111*taste,470+25*taste+4*cos(3*t));g.stroke();
  g.strokeStyle='#f3c675';g.lineWidth=1.6;g.stroke()
 });
 }

 const islandPath='M206 404L254 395L275 393L317 387L366 378L424 368L477 380L478 392L469 396V450L319 482L282 496L272 491L247 481L212 468V418L206 414Z';
 const island=piece('walnut-island',[201,365,282,135],islandPath);
 const face=island.getContext('2d');
 face.save();face.clip(new Path2D('M315 424L469 395V454L315 487Z'));
 for(let i=0;i<31;i++){
  const x=315+i*5,dy=(x-318)*-.203;
  face.drawImage(art,288+i%6*5,437,5,39,x,421+dy,5.2,65)
 }
 face.restore();
 // Extend the local tile pattern behind the three stool legs.
 wall.save();wall.clip(new Path2D('M314 433L469 402V469L314 499Z'));
 wall.clearRect(314,402,156,99);wall.restore();
 const kitchenStools=[];
 for(const [i,x,y] of [[0,352,438],[1,397,428],[2,443,417]]){
  let sat=-100,released=Infinity;
  shadow(x+1,y+45,26,7,-.17,.46);
  for(const dx of [-18,0,18])shadow(x+dx,y+(dx?44:48),5,2.5,-.17,.72);
  const stool=piece('cherry-stool-'+i,[x-25,y-13,50,66],
   'M'+(x-21)+' '+y+'c0 -14 42 -15 42 -1v6q0 5 -8 7l8 33h-5l-4 -15 -9 4v14h-5v-13l-13 -3 -3 15h-5l8 -37q-6 -1 -6 -10Z',[x,y+45]);
  kitchenStools.push({stool,x,y,settle:()=>{sat=t;released=Infinity},release:()=>{released=t}});
  const ctx=stool.getContext('2d'),still=canvas(stool.width,stool.height);
  still.getContext('2d').drawImage(stool,0,0);
  let painted=0;
  layers.push(()=>{
   const p=t-sat-.32,q=t-released;
   const u=Math.max(0,Math.min(1,p/.17)),v=Math.max(0,Math.min(1,q/.31));
   const load=u*u*(3-2*u)*(1-v*v*(3-2*v));
   const relax=p>0&&p<.8?sin(p*16)*Math.exp(-p*6):0;
   const unload=q>0&&q<.48?sin(q*18)*Math.exp(-q*6):0;
   const pressure=Math.round((1.65*load+.94*relax*(1-v)-.68*unload)*24)/24;
   if(pressure===painted)return;
   painted=pressure;stool.dataset.compression=String(pressure);
   ctx.save();ctx.resetTransform();
   // The hardwood legs remain fixed. Absorb the landing in the
   // upholstery by redistributing just its upper pixel rows.
   const width=stool.width,foot=Math.round(61*rasterScale/2);
   ctx.clearRect(0,0,width,foot);
   for(let row=0;row<foot;row++){
    const edge=Math.sin(PI*row/foot),source=row-pressure*rasterScale/2*edge*edge;
    if(source>=0)ctx.drawImage(still,0,source,width,1,0,row,width,1);
   }
   ctx.restore();
  });
 }
 stage.kitchenStoolSeat=(choice)=>{
  if(root.hidden||stage.classList.contains('layout-editing'))return null;
  const room=kitchen.getBoundingClientRect(),view=stage.getBoundingClientRect();
  if(!room.width||!view.width)return null;
  const px=typeof choice==='number'?NaN:42+(choice.clientX-room.left)*488/room.width;
  const py=typeof choice==='number'?NaN:118+(choice.clientY-room.top)*388/room.height;
  const i=typeof choice==='number'?choice:kitchenStools.findIndex(({x,y})=>{
   const dx=(px-x)/22,dy=(py-y-3)/11;
   return dx*dx+dy*dy<=1||(Math.abs(px-x)<15&&py>y+4&&py<y+30);
  });
  const entry=kitchenStools[i];
  if(!entry)return null;
  const x=(room.left+(entry.x-42)*room.width/488-view.left)*1344/view.width;
  const y=(room.top+(entry.y-118+3)*room.height/388-view.top)*756/view.height;
  return {x,y,area:[x-19,y-13,x+19,y+21],dir:-1.9,kitchenStool:i,settle:entry.settle,release:entry.release};
 };
 piece('cookie-tray',[347,367,70,33],'M351 391L354 383L362 382L363 376L375 370L385 375L395 372L404 376L406 383L413 386L412 390L372 398Z');
 piece('fruit-bowl',[251,377,66,42],'M254 400L262 396L269 388L280 390L287 382L298 387L306 394L313 396L308 410Q285 421 264 411Z');
 const fruit=age([252,382,316,416]);
 animate('tangerine',[260,331,55,80],g=>{
  if(fruit()>1.4)return;
  const f=fruit()/1.4;
  g.translate(10*sin(PI*f),-43*Math.abs(sin(2*PI*f))*(1-f));
  draw(g,'M279 392a8 8 0 1 1 16 0a8 8 0 1 1 -16 0')
 });
 const coffee=age([127,319,185,378]);
 piece('espresso-machine',[125,314,61,63],'M130 327L167 320L181 325V366L140 374L130 370Z');
 animate('espresso',[102,273,111,111],g=>{
  const f=pulse(coffee(),3.3);
  if(!f)return;
  glow(g,161,339,15,'#ffc460',.82*f);
  for(let j=0;j<5;j++){
   const u=(t*.6+j*.2)%1;glow(g,157+sin(7*u+t)*7,324-u*36,5+7*u,'#ffefdb',.42*f*sin(PI*u))
  }
 });
 const lamps=[[88,342],[366,220],[467,259]];
 for(const [x,y] of lamps)press([x-19,y-28,x+18,y+17],()=>dim=!dim);
 animate('lantern-spill',[42,144,486,332],g=>{
  if(dim){g.fillStyle='#2618384a';g.fill(new Path2D(outline))}
  for(const [x,y] of lamps){
   glow(g,x,y,63,'#ffad4f',dim?.04:.18+.016*sin(t*1.6+x)+.007*cos(3*t+y));
   glow(g,x,y,23,'#fff3a2',dim?.02:.21)
  }
 });
 // All three fixed surfaces precede the moving ivy. Preserve their original
 // clipping and draw order, then release the temporary construction buffers.
 const masonry=surface('gateway-stonework',42,118,628,433);
 kitchen.insertBefore(masonry.canvas,apron.canvas);
 masonry.drawImage(apron.canvas,143,350,419,201);
 masonry.drawImage(wall.canvas,42,118,496,388);
 masonry.drawImage(stone.canvas,466,190,204,285);
 const pin=stone.canvas.pin;
 masonry.canvas.pin={...pin,x:pin.x+rasterScale*(466-42),y:pin.y+rasterScale*(190-118)};
 for(const ctx of [apron,wall,stone]){
  ctx.canvas.remove();ctx.canvas.width=0;ctx.canvas.height=0;
 }
 root.append(kitchen);
 // Keep the original roof garden, clock, dish, and door. Retire only the old fittings.
 for(const p of parts){
  if(['Kitchen','Balcony','Chef','Counter','Cooking'].includes(p.group)||['window','window-glass','awning-support','striped-awning'].includes(p.id)){
   p.visible=false;p.sprite.hidden=true
  }else if(/wisteria|right-ivy|ledge-|left-trailing-ivy/.test(p.id)){
   p.sprite.style.zIndex=250;
   if(p.id==='right-ivy'){
    // The former awning shares a few dark pixels with the rooftop leaves.
    // Taper those remnants behind the new, independently moving sprig.
    const ctx=p.sprite.getContext('2d');
    ctx.save();ctx.translate(-X-p.x,-Y-p.y);
    ctx.globalCompositeOperation='destination-out';
    const fade=ctx.createLinearGradient(0,267,0,319);
    fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000');
    ctx.fillStyle=fade;ctx.fillRect(786,266,88,160);ctx.restore();
   }
  }
 }
 stage.addEventListener('click',e=>{
  if(root.hidden||e.target.closest('button,input,select,details,a'))return;
  const r=kitchen.getBoundingClientRect(),x=42+(e.clientX-r.left)*488/r.width,y=118+(e.clientY-r.top)*388/r.height;
  hits.find(({box:[l,u,r,b]})=>x>=l&&x<=r&&y>=u&&y<=b)?.fn()
 });
 let last=-100;
 let renderRAF=null;
 function queuerender(){if(renderRAF===null&&!document.hidden)renderRAF=requestAnimationFrame(render)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(renderRAF!==null)cancelAnimationFrame(renderRAF);renderRAF=null}else queuerender()});
 function render(ms){
  renderRAF=null;if(document.hidden)return;queuerender();
  if(root.hidden||document.hidden||document.documentElement.classList.contains('profile-static'))return;
  const slot=Math.floor(ms*.03+.5);
  if(last===slot)return;
  last=slot;t=ms/1000;
  if(reduced.matches)t=0;
  const started=profiling?performance.now():0;for(const paint of layers)paint();if(profiling)root.dataset.paintMs=(performance.now()-started).toFixed(2)
 }
 queuerender();
}
