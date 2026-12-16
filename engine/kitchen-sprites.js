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
add('portal-vortex',916,468,'M867 596L868 439C871 353 942 329 968 390Q974 410 970 444L970 568Z');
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
add('small-skillet',356,409,'M350 410L359 409 364 444 357 445Z'+oval(360,453,13,15)+oval(350,430,11,12));
add('black-skillet',396,401,'M390 401L399 397 404 447 393 449Z'+oval(398,467,27,28));
add('copper-skillet',426,397,'M420 397L429 392 431 415 423 417Z'+oval(426,424,15,17));
add('brass-skillet',452,389,'M446 388L456 385 458 435 448 438Z'+oval(452,454,25,25));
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
function canvas(w=W,h=H){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
async function art(name){
 const im=new Image();im.src=new URL('../assets/layered/'+name+'.svg',import.meta.url);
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
export async function createKitchen(){
 const [source,empty]=await Promise.all([art('portal-kitchen'),art('kitchen-empty')]);
 const mask=canvas().getContext('2d',{willReadFrequently:true});
 const owner=new Uint16Array(W*H),src=source.data;
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.style.cssText='position:absolute;visibility:hidden;pointer-events:none;width:1px;height:1px';svg.append(path);document.body.append(svg);
 mask.translate(-X,-Y);
 try{
  shapes.forEach(({path:d,filter},index)=>{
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
  });
 }finally{svg.remove()}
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
 base.getContext('2d').putImageData(baseData,0,0);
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
  g.putImageData(pixels,0,0);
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
 const rig=await createKitchen(),view=document.createElement('div');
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
}
mount().catch(error=>console.error('Kitchen using original artwork',error));

// Effects stay in artwork coordinates. The layout editor owns the sprite transforms.
export function animateKitchen({root,byId}){
 const stage=document.getElementById('layered-stage'), part=id=>byId.get(id);
 const tau=2*Math.PI,{sin,cos}=Math, clamp=x=>Math.max(0,Math.min(1,x));
 const ease=x=>(1-cos(Math.PI*clamp(x)))/2;
 const pans=['small-skillet','black-skillet','copper-skillet','brass-skillet'];
 const starts=new Map(),effects=[],changed=new Set();
 const editing=()=>stage.classList.contains('layout-editing');
 function layer(id,x,y,w,h,draw){
  const c=document.createElement('canvas'),p=part(id);
  c.width=w*2;c.height=h*2;c.dataset.motion=id;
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
   c.hidden=editing()||!p.visible;
   if(c.hidden)return;
   g.setTransform(2,0,0,2,-2*x,-2*y);g.clearRect(x,y,w,h);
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
  const el=part(id).sprite;changed.add(el);el.style.opacity=a;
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
 layer('portal-vortex',832,328,176,302,(g,t,age)=>{
  const pulse=Math.exp(-age('portal')*1.7);
  glow(g,918,483,87,'#757bff',.28+pulse*.4);
  glow(g,917,563,65,'#6affff',.22+.09*sin(t*3));
  g.clip(new Path2D('M869 591L869 439C871 361 944 329 966 392Q972 410 968 444L968 566Z'));
  g.translate(913,477);g.transform(1,-.18,0,1.86,0,0);
  const spin=t*.88+4*(1-pulse);
  dot(g,0,0,90,'#21106688');
  glow(g,0,0,47,'#110741',.96);
  g.globalCompositeOperation='lighter';
  for(let i=0;i<5;i++){
   g.beginPath();
   for(let j=0;j<=84;j++){
    const r=4+j*.76,a=i*tau/5+spin-r*.069+.06*sin(t*3+j*.15);
    g.lineTo(r*cos(a),r*sin(a));
   }
   g.strokeStyle=i%2?'#eb83ff99':'#5dfaff99';
   g.lineWidth=1.15;g.stroke();g.lineWidth=5;g.globalAlpha=.18;g.stroke();g.globalAlpha=1;
  }
  for(let i=0;i<72;i++){
   const f=(i*.618+t*.24+pulse*.3)%1,a=i*17+spin+f*3,r=68*(1-f);
   g.globalAlpha=sin(f*Math.PI);dot(g,r*cos(a),r*sin(a),.4+i%4*.24,'#caffff');
  }
  g.globalAlpha=1;glow(g,0,0,13+42*pulse,'#83faff',.5+pulse*.45);
 });
 for(const [id,x,y,r] of [['stair-lantern',382,324,63],['portal-globe',931,303,85],['wall-lantern',1047,353,72],['range-light',745,359,88],['shelf-lamp',582,401,51],['left-wall-light',498,447,49],['beacon-light',862,32,26]]){
  layer(id,x-r,y-r,r*2,r*2,(g,t)=>{
   const q=t+x,light=.48+.13*sin(q*3)+.08*sin(q*8.1)+.06*sin(q*13.9);
   glow(g,x,y,r,'#ff8a24',light);glow(g,x,y,r*.33,'#fff49e',light+.15);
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
 // Project a tilted dish, support ribs and feed horn around the vertical mast.
 layer('satellite-dish',868,9,160,127,(g,t,age)=>{
  const f=age('dish')/1.85;if(f>=1)return;
  const mix=Math.min(1,f*11,(1-f)*11);
  fade('satellite-dish',1-mix);fade('dish-receiver',1-mix);
  g.globalAlpha=mix;
  const a=tau*ease(f)-.58;
  function point(u,v,d){
   const x=.8*u+.6*d;
   return [946+x*cos(a)-v*sin(a),88+.6*u-.8*d+.36*(x*sin(a)+v*cos(a))];
  }
  function feed(){
   const b=point(0,0,0),tip=point(0,0,58);
   line(g,'#35253c',8,...b,...tip);line(g,'#ffe6cd',3,...b,...tip);
   dot(g,...tip,8,'#38273f');dot(g,...tip,5,'#b8faff');
  }
  const front=.8*.36+.6*sin(a)>0;
  line(g,'#382340',17,944,115,946,88);
  if(!front)feed();
  for(let j=0;j<48;j++){
   const arc=k=>point(49*cos(k*tau/48),49*sin(k*tau/48),15);
   const c=point(0,0,0),b=arc(j),e=arc(j+1);
   g.beginPath();g.moveTo(...c);g.lineTo(...b);g.lineTo(...e);g.closePath();
   g.fillStyle='hsl(326 31% '+((front?72:43)+12*sin(j*tau/48+a))+'%)';
   g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=1;g.stroke();
   if(j%6===0)line(g,'#6d506b',1.5,...c,...b);
  }
  for(let j=0;j<48;j++){
   const rim=k=>point(49*cos(k*tau/48),49*sin(k*tau/48),15);
   line(g,'#ffdecf',3,...rim(j),...rim(j+1));
  }
  if(front)feed();
 });
 function action(e){
  if(editing()||root.hidden||e.target.closest('button,input,select,details,a'))return;
  for(const id of [...pans,'satellite-dish','dish-receiver','dish-base','fridge','soup-pot','steam','portal-vortex']){
   const p=part(id),b=p.sprite.getBoundingClientRect();
   if(!p.visible||e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)continue;
   return pans.includes(id)?id:id==='fridge'?id:id==='portal-vortex'?'portal':id.includes('dish')?'dish':'soup';
  }
 }
 stage.addEventListener('click',e=>{
  const id=action(e);if(!id)return;
  const now=performance.now()/1000;
  if(id==='dish'&&now-starts.get(id)<1.85)return;
  starts.set(id,now);
 });
 let last=-1;
 function tick(ms){
  requestAnimationFrame(tick);
  if(ms-last<24)return;last=ms;
  for(const el of changed){el.style.opacity='';el.style.rotate='';el.style.transformOrigin='50% 50%'}
  changed.clear();
  if(root.hidden)return;
  const t=ms/1000,age=id=>t-(starts.get(id)??-Infinity);
  for(const effect of effects)effect(t,age);
  if(editing()){starts.clear();return}
  function swing(id,angle){
   const p=part(id),el=p.sprite;changed.add(el);
   el.style.transformOrigin=p.pivot[0]*100/p.w+'% '+p.pivot[1]*100/p.h+'%';
   el.style.rotate=angle+'rad';
  }
  fade('clock-hour-hand',0);fade('clock-minute-hand',0);
  swing('clock-pendulum',.12*sin(t*Math.PI));
  fade('steam',.48+.22*sin(3*t));
  for(const id of pans){
   const a=age(id);if(a<2.8)swing(id,.43*sin(a*13)*Math.exp(-1.7*a));
  }
 }
 requestAnimationFrame(tick);
}
