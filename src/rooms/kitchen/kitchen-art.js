import {canvas2D} from "../../engine/render/canvas-context.js";
import {runtimeOptions} from '../../app/runtime-options.js';
// Shared authored source geometry and raster preparation primitives.
import { assetUrl } from "../../app/asset-url.js";
const profiling=runtimeOptions.debug==='1';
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
 const im=new Image();im.src=assetUrl('layered/'+name+'.svg','42');
 await im.decode();const c=canvas(),g=canvas2D(c,{willReadFrequently:true});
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


export {shapes,W,H,X,Y,rasterScale,canvas,art,match,under,backing,parents,stainRoofTimber,yieldKitchen,profiling};
