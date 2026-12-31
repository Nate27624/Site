// Scene map traced against house-clean-v1.png at 835 x 471 reference pixels.
// Reference coordinates are independent of viewport and camera panning.
const mapWidth=835,mapHeight=471;
const mapPoints={"lounge":[310,319],"hall":[455,242],"portal":[300,198],"observatory":[365,192],"desk":[620,282],"terrace":[198,321],"landing":[448,295],"stairs":[419,354],"lab":[510,431],"backBend":[405,201],"eastBend":[451,213],"deskBend":[510,278],"deskEntry":[552,281],"loungeBend":[406,291],"rugBend":[365,315],"stairFoot":[397,401],"lowerBend":[411,431],"lowerHall":[458,440],"eastWalk":[472,270],"sofaRear":[335,198]};
const points=Object.fromEntries(Object.entries(mapPoints).map(([k,[x,y]])=>[k,[x/mapWidth*100,y/mapHeight*100]]));
const edges=[["portal","sofaRear"],["sofaRear","observatory"],["observatory","backBend"],["backBend","eastBend"],["eastBend","hall"],["hall","eastWalk"],["eastWalk","deskBend"],["deskBend","deskEntry"],["deskEntry","desk"],["landing","loungeBend"],["loungeBend","rugBend"],["rugBend","lounge"],["lounge","terrace"],["hall","landing"],["landing","stairs"],["stairs","stairFoot"],["stairFoot","lowerBend"],["lowerBend","lowerHall"],["lowerHall","lab"]];
const floorZones={"backFloor":[[273,195],[322,186],[365,178],[385,181],[381,191],[420,194],[460,201],[474,220],[440,232],[425,215],[389,210],[340,205],[300,207],[273,204]],"eastFloor":[[439,207],[481,214],[484,244],[510,254],[522,270],[551,270],[564,290],[493,286],[470,279],[455,302],[430,300],[410,304],[390,291],[423,272],[440,254]],"deskFloor":[[531,270],[570,272],[609,276],[653,276],[664,285],[635,294],[555,292],[532,283]],"loungeFloor":[[182,313],[218,303],[270,311],[312,310],[360,305],[390,281],[411,279],[433,295],[401,309],[368,326],[319,331],[262,332],[220,331],[182,328]],"stairFloor":[[432,289],[457,291],[467,308],[438,350],[408,390],[407,414],[424,431],[411,442],[390,432],[385,408],[398,377],[416,343],[437,311]],"labFloor":[[400,422],[438,423],[463,429],[491,423],[543,419],[553,434],[516,444],[477,451],[443,458],[421,445],[403,437]]};
const foregroundMasks=[["sofa",286,[[194,245],[195,237],[201,231],[211,226],[224,224],[236,219],[248,216],[260,213],[273,211],[281,208],[291,206],[304,206],[317,207],[327,210],[338,211],[348,215],[354,222],[354,231],[365,226],[375,225],[385,226],[395,229],[403,234],[409,239],[411,245],[411,257],[405,264],[398,267],[390,270],[380,270],[367,265],[353,260],[340,256],[327,252],[314,248],[300,247],[285,251],[270,256],[257,262],[250,269],[248,278],[238,284],[230,286],[218,284],[208,280],[202,274],[197,267],[194,257]]],["coffee-table",308,[[274,275],[278,270],[292,265],[304,262],[325,261],[340,264],[354,269],[365,275],[368,280],[367,289],[360,291],[359,300],[342,306],[300,307],[281,298],[280,291],[275,288]]],["search-globe",278,[[302,251],[303,245],[307,240],[312,236],[318,234],[324,235],[330,238],[334,243],[336,249],[335,255],[331,260],[324,265],[323,269],[329,271],[331,274],[327,277],[311,277],[307,274],[309,271],[315,269],[315,265],[308,261],[304,257]]],["table-mug-left",272,[[282,266],[284,260],[288,259],[293,261],[297,261],[299,264],[297,268],[294,269],[292,272],[285,271]]],["table-mug-right",272,[[339,265],[340,260],[345,259],[348,261],[349,269],[344,272],[340,270]]],["sofa-side-books",278,[[392,264],[407,261],[415,265],[415,272],[408,277],[394,274]]],["lounge-left-plant",297,[[153,267],[159,264],[165,269],[167,259],[174,260],[175,271],[181,270],[177,277],[174,291],[170,296],[162,296],[157,292],[154,281]]],["lounge-plant",278,[[409,244],[424,239],[441,246],[442,268],[430,278],[415,274]]],["terrace-bench",341,[[97,313],[112,306],[124,302],[132,297],[148,300],[163,305],[178,309],[185,313],[185,318],[181,321],[181,333],[175,337],[170,334],[170,326],[151,331],[124,332],[108,326],[108,339],[102,341],[98,337],[98,322],[94,320]]],["terrace-planter",382,[[242,332],[259,326],[280,333],[291,353],[282,368],[263,382],[251,369]]],["terrace-lantern",352,[[102,334],[106,329],[109,329],[109,325],[114,325],[115,329],[120,331],[122,337],[121,347],[116,351],[106,350],[103,346]]],["pond-lantern",369,[[289,351],[292,345],[296,344],[296,340],[302,340],[303,345],[308,349],[309,358],[305,365],[296,368],[290,365]]],["terrace-tree-trunk",314,[[61,285],[67,278],[74,279],[80,292],[85,301],[94,306],[95,311],[89,314],[76,307],[70,300],[64,295]]],["kitchen-counter",225,[[103,189],[110,184],[121,179],[139,176],[155,175],[171,176],[189,179],[210,185],[214,191],[212,197],[210,211],[203,216],[191,211],[177,218],[163,214],[147,221],[133,217],[120,224],[109,219],[105,208]]],["kitchen-stool-left",228,[[105,205],[111,202],[119,203],[125,207],[125,212],[122,215],[122,224],[118,228],[113,226],[113,217],[107,215]]],["kitchen-stool-right",225,[[173,203],[181,200],[190,202],[194,206],[193,211],[189,214],[189,221],[185,224],[179,222],[179,214],[174,211]]],["portal-side-plant",204,[[247,178],[252,171],[258,173],[262,168],[267,174],[273,171],[276,176],[270,183],[271,196],[265,203],[255,202],[250,196],[251,184]]],["portal-crate",207,[[220,185],[231,181],[245,186],[245,200],[234,206],[220,201]]],["observatory-bookcase",183,[[341,127],[348,121],[364,121],[370,125],[370,170],[365,176],[344,183],[341,178]]],["observatory-small-plant",174,[[370,153],[373,148],[377,149],[379,144],[383,149],[387,146],[390,151],[386,158],[386,169],[381,173],[375,171],[372,166]]],["observatory-telescope",197,[[398,147],[401,143],[411,138],[426,129],[435,123],[440,125],[445,130],[445,135],[438,139],[429,144],[416,151],[406,155],[401,154]]],["telescope-mount",197,[[414,149],[420,147],[425,150],[426,159],[421,164],[415,160]]],["telescope-leg-left",197,[[416,158],[419,159],[413,181],[408,196],[404,196],[408,181]]],["telescope-leg-right",197,[[420,158],[424,158],[431,176],[438,194],[434,197],[430,189],[423,170]]],["telescope-leg-center",195,[[419,162],[422,162],[424,192],[420,195],[418,190]]],["observatory-platform",203,[[438,174],[449,166],[462,162],[477,160],[493,162],[508,166],[519,173],[521,182],[518,191],[506,198],[490,202],[470,202],[453,198],[441,191],[437,184]]],["observatory-console",203,[[454,139],[461,135],[503,135],[511,141],[511,161],[505,166],[459,166],[454,161]]],["east-pillar",264,[[513,153],[522,150],[535,155],[539,165],[534,249],[526,260],[518,263],[514,256]]],["east-large-plant",265,[[482,233],[488,225],[495,226],[498,217],[506,218],[510,224],[514,225],[515,232],[508,238],[513,244],[513,255],[507,263],[497,264],[490,260],[487,247],[483,243]]],["east-plant",277,[[535,242],[547,237],[561,245],[565,263],[556,277],[542,275]]],["workstation-monitors",251,[[567,215],[569,204],[574,201],[591,201],[600,205],[605,199],[627,196],[641,199],[645,201],[661,198],[680,201],[686,205],[686,222],[680,227],[660,228],[645,224],[634,225],[610,224],[600,227],[581,231],[570,229]]],["workstation",278,[[550,235],[558,229],[577,226],[592,226],[605,229],[620,230],[635,229],[651,231],[663,234],[675,233],[692,237],[706,242],[708,247],[704,252],[694,256],[678,253],[665,250],[649,248],[632,246],[615,244],[600,242],[585,244],[570,248],[556,246],[551,242]]],["workstation-left-cabinet",274,[[554,244],[570,248],[592,243],[592,262],[580,273],[568,273],[554,267]]],["workstation-right-cabinet",279,[[669,251],[692,256],[704,251],[705,269],[694,278],[673,274]]],["desk-chair",278,[[605,232],[608,229],[614,228],[622,231],[628,237],[629,245],[635,247],[638,252],[637,258],[629,260],[629,268],[637,271],[637,274],[632,275],[625,272],[621,277],[616,276],[615,273],[620,268],[620,262],[612,258],[609,250]]],["desk-side-shelf",291,[[709,249],[720,246],[731,251],[734,281],[727,290],[712,286]]],["desk-side-globe",260,[[711,239],[715,234],[721,233],[726,237],[729,244],[726,249],[721,251],[721,254],[726,256],[726,259],[712,259],[712,256],[717,254],[717,251],[713,247]]],["desk-far-plant",277,[[792,254],[798,246],[805,243],[812,245],[818,249],[823,254],[818,260],[818,271],[812,276],[801,276],[795,270]]],["desk-front-planter",332,[[630,299],[636,292],[643,290],[647,284],[653,285],[657,281],[663,286],[669,283],[675,286],[681,282],[688,286],[694,290],[702,292],[710,298],[710,310],[704,315],[697,316],[697,326],[687,331],[683,327],[683,318],[660,322],[648,319],[648,328],[641,331],[636,325],[636,315],[630,311]]],["desk-small-planter",311,[[567,299],[570,293],[575,295],[579,287],[584,291],[589,287],[594,292],[598,296],[595,305],[591,310],[576,310],[570,306]]],["desk-front-lantern",332,[[597,312],[602,307],[605,307],[605,303],[611,303],[612,308],[617,313],[617,326],[613,331],[602,331],[598,326]]],["front-rail-left-top",365,[[311,344],[330,335],[350,326],[371,316],[391,305],[414,286],[414,291],[391,310],[371,321],[350,331],[330,340],[311,349]]],["front-rail-left-post-0",364,[[309,342],[310,339],[316,339],[317,342],[317,363],[316,366],[310,366],[309,364]]],["front-rail-left-post-1",358,[[323,338],[324,335],[326,335],[327,338],[327,357],[326,360],[324,360],[323,358]]],["front-rail-left-post-2",352,[[337,331],[338,328],[340,328],[341,331],[341,351],[340,354],[338,354],[337,352]]],["front-rail-left-post-3",345,[[350,325],[351,322],[353,322],[354,325],[354,344],[353,347],[351,347],[350,345]]],["front-rail-left-post-4",338,[[363,318],[364,315],[366,315],[367,318],[367,337],[366,340],[364,340],[363,338]]],["front-rail-left-post-5",331,[[377,311],[378,308],[380,308],[381,311],[381,330],[380,333],[378,333],[377,331]]],["front-rail-left-post-6",322,[[390,304],[391,301],[395,301],[396,304],[396,321],[395,324],[391,324],[390,322]]],["front-rail-left-post-7",308,[[406,288],[407,285],[413,285],[414,288],[414,307],[413,310],[407,310],[406,308]]],["desk-front-rail-top",341,[[475,291],[500,292],[522,298],[548,304],[574,311],[600,316],[600,321],[574,316],[548,309],[522,303],[500,297],[475,296]]],["desk-front-rail-post-0",319,[[470,283],[471,280],[479,280],[480,283],[480,318],[479,321],[471,321],[470,319]]],["desk-front-rail-post-1",317,[[485,281],[486,278],[494,278],[495,281],[495,316],[494,319],[486,319],[485,317]]],["desk-front-rail-post-2",318,[[502,291],[503,288],[507,288],[508,291],[508,317],[507,320],[503,320],[502,318]]],["desk-front-rail-post-3",322,[[516,298],[517,295],[519,295],[520,298],[520,321],[519,324],[517,324],[516,322]]],["desk-front-rail-post-4",326,[[531,301],[532,298],[534,298],[535,301],[535,325],[534,328],[532,328],[531,326]]],["desk-front-rail-post-5",330,[[545,304],[546,301],[550,301],[551,304],[551,329],[550,332],[546,332],[545,330]]],["desk-front-rail-post-6",333,[[560,307],[561,304],[563,304],[564,307],[564,332],[563,335],[561,335],[560,333]]],["desk-front-rail-post-7",337,[[573,311],[574,308],[578,308],[579,311],[579,336],[578,339],[574,339],[573,337]]],["desk-front-rail-post-8",339,[[589,314],[590,311],[594,311],[595,314],[595,338],[594,341],[590,341],[589,339]]],["stair-near-rail-top",431,[[415,407],[429,389],[443,364],[457,339],[472,313],[486,291],[486,296],[472,318],[457,344],[443,369],[429,394],[415,412]]],["stair-near-rail-post-0",432,[[410,405],[411,402],[419,402],[420,405],[420,431],[419,434],[411,434],[410,432]]],["stair-near-rail-post-1",411,[[426,390],[427,387],[429,387],[430,390],[430,410],[429,413],[427,413],[426,411]]],["stair-near-rail-post-2",391,[[438,369],[439,366],[441,366],[442,369],[442,390],[441,393],[439,393],[438,391]]],["stair-near-rail-post-3",371,[[449,348],[450,345],[452,345],[453,348],[453,370],[452,373],[450,373],[449,371]]],["stair-near-rail-post-4",349,[[461,327],[462,324],[464,324],[465,327],[465,348],[464,351],[462,351],[461,349]]],["stair-near-rail-post-5",329,[[472,305],[473,302],[477,302],[478,305],[478,328],[477,331],[473,331],[472,329]]],["stair-near-rail-post-6",314,[[481,287],[482,284],[490,284],[491,287],[491,313],[490,316],[482,316],[481,314]]],["basement-front-rail-top",450,[[304,393],[326,399],[348,409],[369,419],[392,426],[407,429],[407,434],[392,431],[369,424],[348,414],[326,404],[304,398]]],["basement-front-rail-post-0",415,[[300,390],[301,387],[307,387],[308,390],[308,414],[307,417],[301,417],[300,415]]],["basement-front-rail-post-1",420,[[317,397],[318,394],[320,394],[321,397],[321,419],[320,422],[318,422],[317,420]]],["basement-front-rail-post-2",426,[[330,402],[331,399],[333,399],[334,402],[334,425],[333,428],[331,428],[330,426]]],["basement-front-rail-post-3",431,[[345,408],[346,405],[348,405],[349,408],[349,430],[348,433],[346,433],[345,431]]],["basement-front-rail-post-4",438,[[359,415],[360,412],[362,412],[363,415],[363,437],[362,440],[360,440],[359,438]]],["basement-front-rail-post-5",444,[[374,421],[375,418],[377,418],[378,421],[378,443],[377,446],[375,446],[374,444]]],["basement-front-rail-post-6",449,[[388,426],[389,423],[393,423],[394,426],[394,448],[393,451],[389,451],[388,449]]],["basement-front-rail-post-7",451,[[401,424],[402,421],[410,421],[411,424],[411,450],[410,453],[402,453],[401,451]]],["terrace-rail-top",330,[[43,303],[58,298],[74,294],[90,290],[102,287],[102,292],[90,295],[74,299],[58,303],[43,308]]],["terrace-rail-post-0",330,[[39,300],[40,297],[46,297],[47,300],[47,329],[46,332],[40,332],[39,330]]],["terrace-rail-post-1",326,[[53,299],[54,296],[56,296],[57,299],[57,325],[56,328],[54,328],[53,326]]],["terrace-rail-post-2",323,[[66,295],[67,292],[69,292],[70,295],[70,322],[69,325],[67,325],[66,323]]],["terrace-rail-post-3",321,[[79,292],[80,289],[82,289],[83,292],[83,320],[82,323],[80,323],[79,321]]],["terrace-rail-post-4",319,[[92,289],[93,286],[95,286],[96,289],[96,318],[95,321],[93,321],[92,319]]],["terrace-rail-post-5",317,[[98,284],[99,281],[105,281],[106,284],[106,316],[105,319],[99,319],[98,317]]],["lab-reactor",413,[[495,351],[510,332],[535,332],[548,348],[550,373],[558,385],[554,398],[538,410],[513,411],[496,400],[487,387],[495,373]]],["lab-workbench",448,[[552,405],[576,391],[606,390],[632,400],[641,414],[636,433],[609,447],[576,444],[560,435]]],["lab-workbench-tools",445,[[570,400],[575,395],[582,395],[585,398],[591,397],[597,399],[603,397],[608,400],[609,405],[604,409],[587,410],[576,407]]],["lab-right-plant",439,[[627,414],[631,407],[636,410],[641,405],[647,409],[652,407],[655,414],[650,420],[650,432],[643,438],[635,437],[630,431]]]];
const frontProfiles={"sofa":[[193,262],[213,280],[230,286],[247,279],[270,256],[300,247],[333,255],[354,263],[389,274],[411,257]],"coffee-table":[[274,291],[280,298],[300,308],[340,307],[359,300],[368,291]],"search-globe":[[302,273],[317,278],[336,273]],"table-mug-left":[[282,269],[290,272],[299,269]],"table-mug-right":[[339,269],[344,272],[349,270]],"sofa-side-books":[[392,274],[408,278],[415,272]],"lounge-left-plant":[[153,288],[166,297],[181,286]],"lounge-plant":[[409,270],[424,278],[442,268]],"terrace-bench":[[94,330],[106,341],[130,333],[160,330],[174,338],[185,330]],"terrace-planter":[[242,366],[263,382],[279,378],[291,355]],"terrace-lantern":[[102,346],[113,352],[122,346]],"pond-lantern":[[289,364],[299,369],[309,363]],"terrace-tree-trunk":[[61,299],[76,313],[95,314]],"kitchen-counter":[[103,213],[120,225],[147,221],[177,218],[203,216],[214,205]],"kitchen-stool-left":[[105,220],[118,228],[125,221]],"kitchen-stool-right":[[173,217],[185,225],[194,217]],"portal-side-plant":[[247,195],[261,204],[276,193]],"portal-crate":[[220,201],[234,207],[245,200]],"observatory-bookcase":[[341,179],[353,183],[370,170]],"observatory-small-plant":[[370,166],[380,174],[390,166]],"observatory-telescope":[[398,190],[421,197],[445,190]],"telescope-mount":[[414,192],[421,197],[426,192]],"telescope-leg-left":[[404,197],[413,197],[419,193]],"telescope-leg-right":[[420,190],[434,197],[438,196]],"telescope-leg-center":[[418,194],[424,195]],"observatory-platform":[[437,186],[449,197],[470,203],[490,203],[506,198],[521,189]],"observatory-console":[[454,194],[480,203],[511,194]],"east-pillar":[[513,257],[522,264],[539,251]],"east-large-plant":[[482,254],[498,265],[515,254]],"east-plant":[[535,269],[549,277],[565,268]],"workstation-monitors":[[567,244],[600,247],[640,245],[686,251]],"workstation":[[550,258],[570,272],[590,271],[615,255],[640,254],[665,263],[694,278],[708,263]],"workstation-left-cabinet":[[554,267],[568,274],[592,264]],"workstation-right-cabinet":[[669,274],[694,279],[705,269]],"desk-chair":[[615,273],[631,278],[647,273]],"desk-side-shelf":[[709,286],[725,291],[734,281]],"desk-side-globe":[[711,257],[721,260],[729,257]],"desk-far-plant":[[792,269],[805,277],[823,269]],"desk-front-planter":[[630,315],[641,332],[660,323],[683,331],[697,327],[710,316]],"desk-small-planter":[[567,306],[582,311],[598,305]],"desk-front-lantern":[[597,327],[607,332],[617,327]],"front-rail-left-top":[[311,365],[332,355],[350,346],[370,336],[389,325],[414,307]],"front-rail-left-post-0":[[309,364],[317,364]],"front-rail-left-post-1":[[323,358],[327,358]],"front-rail-left-post-2":[[337,352],[341,352]],"front-rail-left-post-3":[[350,345],[354,345]],"front-rail-left-post-4":[[363,338],[367,338]],"front-rail-left-post-5":[[377,331],[381,331]],"front-rail-left-post-6":[[390,322],[396,322]],"front-rail-left-post-7":[[406,308],[414,308]],"desk-front-rail-top":[[475,320],[500,317],[522,322],[548,329],[574,335],[600,341]],"desk-front-rail-post-0":[[470,319],[480,319]],"desk-front-rail-post-1":[[485,317],[495,317]],"desk-front-rail-post-2":[[502,318],[508,318]],"desk-front-rail-post-3":[[516,322],[520,322]],"desk-front-rail-post-4":[[531,326],[535,326]],"desk-front-rail-post-5":[[545,330],[551,330]],"desk-front-rail-post-6":[[560,333],[564,333]],"desk-front-rail-post-7":[[573,337],[579,337]],"desk-front-rail-post-8":[[589,339],[595,339]],"stair-near-rail-top":[[414,431],[429,411],[443,386],[457,359],[472,332],[486,313]],"stair-near-rail-post-0":[[410,432],[420,432]],"stair-near-rail-post-1":[[426,411],[430,411]],"stair-near-rail-post-2":[[438,391],[442,391]],"stair-near-rail-post-3":[[449,371],[453,371]],"stair-near-rail-post-4":[[461,349],[465,349]],"stair-near-rail-post-5":[[472,329],[478,329]],"stair-near-rail-post-6":[[481,314],[491,314]],"basement-front-rail-top":[[304,415],[326,421],[348,431],[369,441],[392,448],[407,450]],"basement-front-rail-post-0":[[300,415],[308,415]],"basement-front-rail-post-1":[[317,420],[321,420]],"basement-front-rail-post-2":[[330,426],[334,426]],"basement-front-rail-post-3":[[345,431],[349,431]],"basement-front-rail-post-4":[[359,438],[363,438]],"basement-front-rail-post-5":[[374,444],[378,444]],"basement-front-rail-post-6":[[388,449],[394,449]],"basement-front-rail-post-7":[[401,451],[411,451]],"terrace-rail-top":[[43,330],[58,326],[74,322],[90,320],[102,317]],"terrace-rail-post-0":[[39,330],[47,330]],"terrace-rail-post-1":[[53,326],[57,326]],"terrace-rail-post-2":[[66,323],[70,323]],"terrace-rail-post-3":[[79,321],[83,321]],"terrace-rail-post-4":[[92,319],[96,319]],"terrace-rail-post-5":[[98,317],[106,317]],"lab-reactor":[[487,398],[505,408],[523,413],[538,410],[558,399]],"lab-workbench":[[552,429],[560,437],[576,445],[609,448],[632,436],[641,418]],"lab-workbench-tools":[[570,433],[590,445],[609,440]],"lab-right-plant":[[627,430],[641,439],[655,430]]};
const objectMap={"Antenna dish":[294,23,38,38],"Search globe":[318,258,64,66],"Sofa":[305,245,216,76],"Kitchen":[172,166,145,104],"Portal":[279,151,54,84],"Telescope":[420,160,63,67],"Orrery":[479,100,148,105],"Greenhouse":[693,126,174,108],"Workstation":[627,224,165,105],"Koi pond":[203,357,124,49],"Stairs":[419,350,87,107],"Lab reactor":[526,373,68,77],"Workbench":[595,415,88,53]};
function inPolygon(point,poly){if(typeof engineGeometry!=="undefined"&&engineGeometry)return engineGeometry.inPolygon(point,poly);const [x,y]=point;let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[c,d]=poly[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;}return hit;}
// Floor-level furniture footprints, distinct from the visible silhouettes.
// Six reference pixels of clearance approximate the cleaner's wheel footprint.
const blockedFootprints=[[[195,246],[225,232],[285,218],[325,221],[352,240],[384,239],[411,247],[410,261],[389,273],[350,263],[320,252],[298,248],[270,257],[249,273],[230,286],[211,280],[196,265]],[[276,282],[306,275],[341,276],[363,286],[364,294],[340,306],[299,308],[276,294]]];
function pointSegmentDistance(point,a,b){if(engineGeometry)return engineGeometry.pointSegmentDistance(point,a,b);const [x,y]=point,[ax,ay]=a,[bx,by]=b,t=Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2||1)));return Math.hypot(x-ax-t*(bx-ax),y-ay-t*(by-ay));}
function walkable(p){return Object.values(floorZones).some(poly=>inPolygon(p,poly))&&!blockedFootprints.some(poly=>inPolygon(p,poly)||poly.some((v,i)=>pointSegmentDistance(p,v,poly[(i+1)%poly.length])<6));}
function clearSegment(a,b){if(engineGeometry)return engineGeometry.clearSegment(a,b,walkable);const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2));for(let i=0;i<=steps;i++){const t=i/steps;if(!walkable([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]))return false;}return true;}
function depth(y){return 100+Math.round(y*10);}
// Piecewise floor-depth profiles: mask only the silhouette portions in front of each actor.
const sofaFront=frontProfiles.sofa;
function frontAt(x,line){if(typeof engineGeometry!=="undefined"&&engineGeometry)return engineGeometry.interpolateProfile(x,line);if(x<=line[0][0])return line[0][1];for(let i=1;i<line.length;i++){const [a,b]=line[i-1],[c,d]=line[i];if(x<=c)return b+(d-b)*(x-a)/(c-a);}return line[line.length-1][1];}
const occluderBounds=foregroundMasks.map(([name,base,poly])=>({name,base,poly,front:frontProfiles[name],minX:Math.min(...poly.map(p=>p[0])),maxX:Math.max(...poly.map(p=>p[0])),minY:Math.min(...poly.map(p=>p[1])),maxY:Math.max(...poly.map(p=>p[1]))}));
function occludersAt(x,y){return occluderBounds.filter(o=>x>=o.minX-75&&x<=o.maxX+75&&y>=o.minY-75&&y<=frontAt(x,o.front));}
function frontIntervals(o,y){const xs=[o.minX,...o.front.map(p=>p[0]).filter(x=>x>o.minX&&x<o.maxX),o.maxX],out=[];for(let i=1;i<xs.length;i++){let l=xs[i-1],r=xs[i],a=frontAt(l,o.front)-y,b=frontAt(r,o.front)-y;if(a<0&&b<0)continue;if(a<0)l+=(r-l)*(-a)/(b-a);else if(b<0)r=l+(r-l)*a/(a-b);if(r-l<.001)continue;const last=out[out.length-1];if(last&&Math.abs(last[1]-l)<.001)last[1]=r;else out.push([l,r]);}return out;}
function occlusionSlices(x,y,rect){const level=Math.round(y*2)/2;return occluderBounds.filter(o=>o.maxX>=rect.left&&o.minX<=rect.right&&o.maxY>=rect.top&&o.minY<=rect.bottom).map(o=>({o,intervals:frontIntervals(o,level)})).filter(v=>v.intervals.length);}
// Ground contact determines whole-object depth; mounted props share support depth.
const supportProfiles={"search-globe":"coffee-table","table-mug-left":"coffee-table","table-mug-right":"coffee-table","sofa-side-books":"sofa","observatory-console":"observatory-platform","observatory-telescope":"telescope-leg-center","telescope-mount":"telescope-leg-center","workstation-monitors":"workstation","desk-side-globe":"desk-side-shelf","lab-workbench-tools":"lab-workbench"};
const occluderByName=new Map(occluderBounds.map(o=>[o.name,o]));
// Source-aware silhouette refinement. The hand-traced outline is a semantic
// seed, not the final pixel mask. Refine only within a narrow uncertainty band.
let silhouetteRevision=0;
// Source registration visually checked against the exact 1670x941 artwork.
// Sofa contour fitted using seeded native-resolution GrabCut, then reviewed.
const sourceRegistration={"stair-near-rail-top":{"poly":[[418.5,373.4],[465.9,312.5],[468.5,310],[471.8,309.5],[473.6,310.8],[473.1,313.2],[469.9,315.2],[422.2,378.6],[420.1,378.1]],"front":[[418,404],[431,383],[445,366],[453,353],[463,343],[474,325]]},"stair-near-rail-post-0":{"poly":[[409.3,375],[414.7,372.5],[420.4,374.8],[421.1,379],[420,402.9],[417.9,406.5],[409.6,404.7],[409.2,399.5]],"front":[[409,405],[418,407],[421,403]]},"stair-near-rail-post-1":{"poly":[[420.4,375.6],[424.3,373.7],[425.3,376.4],[425.1,388.6],[423.8,390.1],[420.8,389.1]],"front":[[420,389],[425,391]]},"stair-near-rail-post-2":{"poly":[[428,365.4],[431.9,362.4],[432.5,365],[432.5,379.8],[431.1,381.1],[428.1,380.1]],"front":[[428,380],[433,382]]},"stair-near-rail-post-3":{"poly":[[440.8,350.6],[444.6,347.7],[445.4,350],[445.3,364.2],[444.1,365.8],[440.7,364.6]],"front":[[440,365],[446,366]]},"stair-near-rail-post-4":{"poly":[[449.7,337.8],[453.3,335],[454.1,337.1],[454,351.9],[452.7,353],[449.6,351.9]],"front":[[449,352],[455,354]]},"stair-near-rail-post-5":{"poly":[[458.1,325.1],[462.1,322.5],[463,324.8],[462.7,340.8],[461.4,342.6],[458.2,341.3]],"front":[[458,342],[463,343]]},"stair-near-rail-post-6":{"poly":[[467.5,282.4],[473.7,279.3],[479.6,282.4],[480.3,286.6],[479.2,323.1],[477.6,325.1],[472.1,325.3],[469.8,323.5],[469.7,311.5],[467.8,309.1]],"front":[[467,323],[474,326],[481,324]]},"stair-near-rail-post-7":{"poly":[[464.5,316.4],[468.5,313.9],[469,316.4],[468.9,331.2],[467.7,332.8],[464.9,331.7]],"front":[[464,332],[469,333]]},"stair-lower-rail-top":{"poly":[[416.8,393.1],[420.2,392.2],[430.6,400],[430.8,404.4],[428.8,405.8],[416.2,397.6]],"front":[[416,406],[431,431]]},"stair-lower-rail-post":{"poly":[[426.7,398.8],[432.2,397.2],[437.6,399.7],[438.1,404.6],[437.9,427.6],[436,431.6],[428,430.4],[426.6,427.9]],"front":[[426,429],[432,432],[439,430]]},"sofa":{"fitted":true,"poly":[[193,238],[193.5,250.1],[196,251.1],[196,270.6],[200,273.6],[200,276.6],[200.5,277.1],[204,276.6],[207.5,273.6],[212,274.6],[212.5,281.1],[214,280.6],[214.5,281.6],[216,281.6],[217,282.6],[219,282.1],[220,283.1],[221,282.6],[221.5,284.1],[223,283.6],[224.5,284.6],[226,284.1],[227,285.6],[229.5,285.1],[230.5,287.1],[231.5,287.1],[232,286.1],[233.5,287.1],[236,285.6],[240,285.1],[247.5,282.1],[248,278.6],[250,276.1],[250,266.6],[251.5,265.1],[283,255.1],[285.5,253.1],[292,251.1],[294,249.6],[300.5,248.6],[302.5,247.6],[303,246.1],[304,246.6],[304,248.6],[310,250.6],[311.5,250.1],[312.5,251.1],[315.5,251.1],[316.5,249.1],[319,249.6],[320,251.1],[324,251.1],[325,252.1],[325.5,256.1],[327.5,256.1],[328,257.1],[330,257.1],[331,256.1],[331.5,256.6],[331,258.1],[333.5,258.1],[339,260.1],[339,259.1],[341,257.6],[346,257.6],[348,259.1],[348,262.6],[350,261.6],[352.5,263.1],[357,263.6],[358.5,264.6],[364.5,265.6],[366.5,266.6],[375,267.1],[376.5,268.1],[380.5,268.6],[382.5,270.1],[389,268.6],[392,270.6],[397,271.6],[398.5,271.1],[399,268.6],[402,268.6],[403.5,265.1],[412.5,262.1],[410,261.1],[411,251.6],[409.5,243.5],[408.5,242],[405.5,241.5],[406,232.5],[404,232],[401.5,232.5],[399,235],[396.5,234],[391.5,234],[385,231.5],[384.5,229.5],[380,230],[372.5,228],[371,226.5],[370,227],[369,230.5],[366.5,230],[360,230.5],[356.5,229.5],[353.5,230],[353,226.5],[354,221.5],[352.5,222],[351.5,221],[352.5,219.5],[352,214],[350.5,212.5],[333,208.5],[330.5,209],[325,208.5],[323.5,209.5],[319,207],[316.5,207.5],[310,206.5],[299.5,206.5],[295,207],[291.5,209],[289,208],[282.5,208],[277.5,209.5],[274.5,209],[273,210],[266.5,211.5],[263.5,214],[258.5,213.5],[253.5,214.5],[252,215.5],[250,215.5],[248,217],[244.5,217],[243,218],[238,218.5],[237,219.5],[233,220],[231.5,221],[228.5,220.5],[224.5,223.5],[219,224.5],[214,226.5],[209,227],[207,228.5],[199.5,230.5],[197.5,232],[197,236]]},"front-rail-left-top":{"poly":[[319,340],[369,324],[375,324],[383,320],[413,290],[418,287],[421,288],[421,290],[416,293],[385,324],[376,329],[369,328],[319,345]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"front-rail-left-post-0":{"poly":[[313,341],[317.7,339],[323,341],[323,366],[319.5,368],[313,367]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"front-rail-left-post-1":{"poly":[[336,339],[338.82,337],[342,339],[342,358],[339.9,360],[336,359]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"front-rail-left-post-2":{"poly":[[350,333],[352.82,331],[356,333],[356,352],[353.9,354],[350,353]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"front-rail-left-post-3":{"poly":[[363,328],[365.35,326],[368,328],[368,346],[366.25,348],[363,347]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"front-rail-left-post-4":{"poly":[[370,321],[374.7,319],[380,321],[380,345],[376.5,347],[370,346]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"front-rail-left-post-5":{"poly":[[381.5,326],[383.85,324],[386.5,326],[386.5,337],[384.75,339],[381.5,338]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"front-rail-left-post-6":{"poly":[[390,315],[392.35,313],[395,315],[395,327],[393.25,329],[390,328]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"front-rail-left-post-7":{"poly":[[400,284.5],[404.7,282.5],[410,284.5],[410,313],[406.5,315],[400,314]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"front-rail-left-post-8":{"poly":[[415.5,287],[418.32,285],[421.5,287],[421.5,309],[419.4,311],[415.5,310]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"front-rail-left-crossbar":{"poly":[[320,357],[369,340],[370,343],[320,361]],"front":[[313,368],[337,361],[353,353],[366,348],[375,347],[384,339],[393,326],[407,315],[421,310]],"fitted":true,"exactRail":true},"basement-front-rail-top":{"poly":[[317,396],[332,399],[354,407],[375,413],[392,417],[394,419],[394,422],[391,423],[375,417],[353,411],[331,403],[317,400]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true},"basement-front-rail-post-0":{"poly":[[309,392],[313.7,390],[319,392],[319,414],[315.5,416],[309,415]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true},"basement-front-rail-post-1":{"poly":[[321,401],[323.35,399],[326,401],[326,415],[324.25,417],[321,416]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true},"basement-front-rail-post-2":{"poly":[[335,405],[337.82,403],[341,405],[341,421],[338.9,423],[335,422]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true},"basement-front-rail-post-3":{"poly":[[352,411],[354.82,409],[358,411],[358,428],[355.9,430],[352,429]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true},"basement-front-rail-post-4":{"poly":[[370,412],[374.7,410],[380,412],[380,434],[376.5,436],[370,435]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true},"basement-front-rail-post-5":{"poly":[[386,422],[388.35,420],[391,422],[391,438],[389.25,440],[386,439]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true},"basement-front-rail-post-6":{"poly":[[389,418],[393.23,416],[398,418],[398,442],[394.85,444],[389,443]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true},"basement-front-rail-post-7":{"poly":[[400,434],[402.82,432],[406,434],[406,446],[403.9,448],[400,447]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true},"basement-front-rail-incline":{"poly":[[396,422],[403,430],[407,433],[406,436],[403,437],[395,427]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true},"basement-front-rail-crossbar":{"poly":[[319,410],[369,426],[369,429],[319,413]],"front":[[314,416],[323,417],[338,423],[355,430],[375,436],[393,444],[403,448]],"fitted":true,"exactRail":true}};
function silhouette(o){return o.refined||o.poly;}
function silhouetteRow(o,row){
 if(o.detailRows)return o.detailRows.get(row)||[];
 if(!o.refinedRows)o.refinedRows=new Map();
 if(o.refinedRows.has(row))return o.refinedRows.get(row);
 const y=(row+.5)/2,p=silhouette(o),hits=[],intervals=[];
 if(y>=o.minY-3&&y<o.maxY+3){
  for(let i=0,j=p.length-1;i<p.length;j=i++){
   const [ax,ay]=p[j],[bx,by]=p[i];
   if((ay>y)!==(by>y))hits.push(ax+(bx-ax)*(y-ay)/(by-ay));
  }
  hits.sort((a,b)=>a-b);
  for(let i=0;i+1<hits.length;i+=2)intervals.push([Math.max(0,hits[i]),Math.min(mapWidth,hits[i+1])]);
 }
 o.refinedRows.set(row,intervals);return intervals;
}
function silhouetteContains(o,x,y){
 const pad=o.refined?3:0;
 if(x<o.minX-pad||x>o.maxX+pad||y<o.minY-pad||y>o.maxY+pad)return false;
 if(!o.refined&&!o.detailRows)return inPolygon([x,y],o.poly);
 return silhouetteRow(o,Math.floor(y*2)).some(([a,b])=>x>=a&&x<b);
}
function sourceEdgeRefine(poly,rgba,width,height,radius=2.5){
 const sx=width/mapWidth,sy=height/mapHeight;
 const samples=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  if(len<.001)continue;
  const nx=-dy/len,ny=dx/len,n=Math.max(1,Math.ceil(len/1.2));
  for(let j=0;j<n;j++)samples.push({x:a[0]+dx*j/n,y:a[1]+dy*j/n,nx,ny,corner:j===0});
 }
 if(samples.length<3)return {poly,changed:0,score:0};
 const color=(x,y)=>{
  const ix=Math.max(0,Math.min(width-1,Math.floor(x*sx))),iy=Math.max(0,Math.min(height-1,Math.floor(y*sy))),k=(iy*width+ix)*4;
  return [rgba[k],rgba[k+1],rgba[k+2]];
 };
 const distance=(a,b)=>Math.sqrt(.3*(a[0]-b[0])**2+.5*(a[1]-b[1])**2+.2*(a[2]-b[2])**2);
 const step=.5,range=Math.floor(radius/step),offsets=Array.from({length:range*2+1},(_,i)=>(i-range)*step);
 // Cross-edge contrast, averaged along the tangent, favors a continuous
 // boundary over isolated texture pixels. Penalize motion away from the seed.
 function evidence(p,d){
  let value=0;
  for(const t of [-.7,0,.7]){
   const x=p.x+p.nx*d-p.ny*t,y=p.y+p.ny*d+p.nx*t;
   value+=distance(color(x-p.nx*.8,y-p.ny*.8),color(x+p.nx*.8,y+p.ny*.8));
  }
  return value/3;
 }
 const choices=samples.map(p=>{
  if(p.corner)return {d:0,gain:0};
  const seed=evidence(p,0);let best=0,gain=0;
  for(const d of offsets){
   if(!d)continue;const contrast=evidence(p,d);
   const improvement=contrast-seed-5*Math.abs(d);
   if(contrast>=18&&improvement>Math.max(7,gain)){best=d;gain=improvement;}
  }
  return {d:best,gain};
 });
 let changed=0,score=0;
 const out=samples.map((p,i)=>{
  if(p.corner)return [p.x,p.y];
  const prev=choices[(i+choices.length-1)%choices.length].d,next=choices[(i+1)%choices.length].d,current=choices[i].d;
  // Reject isolated edge jumps; a neighboring sample must agree in direction.
  const d=current&&(Math.sign(prev)===Math.sign(current)||Math.sign(next)===Math.sign(current))?current:0;
  if(d){changed++;score+=choices[i].gain;}
  return [p.x+p.nx*d,p.y+p.ny*d];
 });
 return {poly:changed?out:poly,changed,score};
}

function detailKind(o){return /rail/.test(o.name)?"rail":/plant/.test(o.name)?"plant":null;}
// Use source-pixel colors to resolve thin silhouettes and gaps inside foliage.
// The traced polygon still supplies semantic identity and depth.
function nativeDetailRows(o,rgba,width,height){
 const kind=detailKind(o),l=Math.max(0,Math.floor(o.minX*2)-6),r=Math.min(mapWidth*2,Math.ceil(o.maxX*2)+6),t=Math.max(0,Math.floor(o.minY*2)-6),b=Math.min(mapHeight*2,Math.ceil(o.maxY*2)+6);
 const w=r-l,h=b-t,seed=new Uint8Array(w*h),colors=new Uint8Array(w*h*3),fg=new Map(),bg=new Map(),leaf=new Map();
 const dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]],green=(r,g,b)=>g>r+7&&g>b+5;
 const idx=(x,y)=>y*w+x,get=(x,y)=>x>=0&&x<w&&y>=0&&y<h?seed[idx(x,y)]:0;
 const add=(m,r,g,b)=>{const k=(r>>3)*1024+(g>>3)*32+(b>>3),v=m.get(k);if(v){v[0]+=r;v[1]+=g;v[2]+=b;v[3]++;}else m.set(k,[r,g,b,1]);};
 const palette=m=>[...m.values()].sort((a,b)=>b[3]-a[3]).slice(0,32).map(v=>v.slice(0,3).map(c=>c/v[3]));
 const nearest=(r,g,b,p)=>{let d=Infinity;for(const c of p)d=Math.min(d,.3*(r-c[0])**2+.5*(g-c[1])**2+.2*(b-c[2])**2);return d;};
 const canopyEnd=o.minY+(o.maxY-o.minY)*.65;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=idx(x,y),rx=(l+x+.5)/2,ry=(t+y+.5)/2;
  seed[i]=Number(inPolygon([rx,ry],o.poly));
  const k=(Math.min(height-1,Math.floor(ry*height/mapHeight))*width+Math.min(width-1,Math.floor(rx*width/mapWidth)))*4;
  colors.set(rgba.subarray(k,k+3),i*3);
 }
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=idx(x,y),inside=seed[i],c=i*3,rr=colors[c],gg=colors[c+1],bb=colors[c+2];
  if(!dirs.every(([dx,dy])=>get(x+dx,y+dy)===inside))continue;
  if(inside){add(fg,rr,gg,bb);if(kind==="plant"&&green(rr,gg,bb)&&(t+y+.5)/2<canopyEnd)add(leaf,rr,gg,bb);}
  else add(bg,rr,gg,bb);
 }
 const fp=palette(fg),bp=palette(bg),lp=palette(leaf);
 if(!fp.length||!bp.length)return null;
 const out=new Map();let added=0,removed=0;
 for(let y=0;y<h;y++){
  const spans=[];let start=-1;
  for(let x=0;x<=w;x++){
   let cut=false;
   if(x<w){
    const i=idx(x,y),inside=!!seed[i],c=i*3,rr=colors[c],gg=colors[c+1],bb=colors[c+2],ry=(t+y+.5)/2;
    let edge=99;
    for(let d=1;d<=3&&edge===99;d++)for(const [dx,dy] of dirs)if(get(x+dx*d,y+dy*d)!==Number(inside)){edge=d;break;}
    const df=nearest(rr,gg,bb,fp),db=nearest(rr,gg,bb,bp),dl=nearest(rr,gg,bb,lp);
    cut=inside;
    if(edge<=3){
     if(!inside&&kind!=="rail"&&df<=64&&db>df+100&&(ry>=canopyEnd||green(rr,gg,bb)))cut=true;
     if(inside&&db<=36&&df>db+100&&(kind==="rail"||(edge<=2&&ry<canopyEnd)))cut=false;
    }
    // Stair treads are supporting ground, not foreground. A broad trace can
    // include tread-colored pixels even well inside a rail seed; reject
    // confident local background matches across the whole rail width.
    if(kind==="rail"&&inside&&inPolygon([(l+x+.5)/2,ry],floorZones.stairFloor)&&db<=25&&df>db+36)cut=false;
    // Preserve the pot and leaf colors; clear confident background pixels.
    if(kind==="plant"&&inside&&ry<canopyEnd&&lp.length>=2&&!green(rr,gg,bb)&&db<=25&&dl>db+225)cut=false;
    if(cut&&!inside)added++;if(!cut&&inside)removed++;
   }
   if(cut&&start<0)start=x;
   if(!cut&&start>=0){spans.push([(l+start)/2,(l+x)/2]);start=-1;}
  }
  if(spans.length)out.set(t+y,spans);
 }
 const count=seed.reduce((sum,v)=>sum+v,0);
 if(removed>count*.45||added>count*.30)return null;
 return {rows:out,added,removed};
}
function paintSilhouette(g,o){
 if(o.detailRows){for(const [row,spans] of o.detailRows)for(const [a,b] of spans)g.fillRect(a,row/2,b-a,.5);return;}
 const p=silhouette(o);g.beginPath();g.moveTo(...p[0]);for(const v of p.slice(1))g.lineTo(...v);g.closePath();g.fill();
}

// Rail ownership is deliberately conservative. Terracotta tiles and pale
// grout must not be copied into the rail alpha just because a trace overlaps
// them. The warm timber, deep brown edges and gold highlights are retained.
// A false negative leaves the player visible; a false positive punches a
// floor-colored hole in the player, which is the more disruptive failure.
function railMaterialPixel(r,g,b,a=255){
 if(a<128)return false;
 const darkTimber=r<170&&r-g>=12&&g-b>=3&&b<=95;
 const warmTimber=r-g>=18&&g-b>=Math.max(22,g*.18)&&b<=100&&b<=g*.64&&(g<=r*.60||b<=g*.58);
 const gold=g>=125&&r>=g+12&&g-b>=55&&g>=r*.60;
 return darkTimber||warmTimber||gold;
}
function railMaterialRows(o,rgba,w,h){
 const rows=new Map();let removed=0;
 const left=Math.max(0,Math.floor(o.minX*2)-2),right=Math.min(mapWidth*2,Math.ceil(o.maxX*2)+2);
 const top=Math.max(0,Math.floor(o.minY*2)-2),bottom=Math.min(mapHeight*2,Math.ceil(o.maxY*2)+2);
 for(let row=top;row<bottom;row++){
  const y=(row+.5)/2,py=Math.min(h-1,Math.floor(y*h/mapHeight)),spans=[];let start=-1;
  for(let col=left;col<=right;col++){
   let owned=false;
   if(col<right){
    const x=(col+.5)/2;
    if(silhouetteContains(o,x,y)){
     const px=Math.min(w-1,Math.floor(x*w/mapWidth)),k=(py*w+px)*4;
     owned=railMaterialPixel(rgba[k],rgba[k+1],rgba[k+2],rgba[k+3]);
     if(!owned)removed++;
    }
   }
   if(owned&&start<0)start=col;
   if(!owned&&start>=0){spans.push([start/2,col/2]);start=-1;}
  }
  if(spans.length)rows.set(row,spans);
 }
 return {rows,removed,added:0};
}
function refineSceneSilhouettes(rgba,w,h){
 const stats=[];
 for(const [name,spec] of Object.entries(sourceRegistration)){
  let o=occluderByName.get(name);
  if(!o){o={name,base:Math.max(...spec.front.map(v=>v[1])),front:spec.front,extra:true};occluderBounds.push(o);occluderByName.set(name,o);}
  else{if(!o.originalPoly)o.originalPoly=o.poly;if(!o.originalFront)o.originalFront=o.front;}
  o.poly=spec.poly;o.front=spec.front||o.front;o.sourceFitted=!!spec.fitted;o.exactRail=!!spec.exactRail;
  o.minX=Math.min(...o.poly.map(p=>p[0]));o.maxX=Math.max(...o.poly.map(p=>p[0]));
  o.minY=Math.min(...o.poly.map(p=>p[1]));o.maxY=Math.max(...o.poly.map(p=>p[1]));
 }
 for(const o of occluderBounds){
  const radius=isRailing(o)?1:2.5;
  const result=o.sourceFitted||isRailing(o)?{poly:o.poly,changed:o.sourceFitted?o.poly.length:0,score:0}:sourceEdgeRefine(o.poly,rgba,w,h,radius);
  o.refined=result.poly;o.refinedRows=null;
  let pixel=detailKind(o)&&!o.exactRail?nativeDetailRows(o,rgba,w,h):null;
  o.detailRows=pixel?.rows||null;
  if(isRailing(o)){
   // Even source-registered rails must pass material ownership. An empty
   // result is intentional: never fall back to a floor-contaminated polygon.
   const material=railMaterialRows(o,rgba,w,h);
   pixel={rows:material.rows,added:0,removed:(pixel?.removed||0)+material.removed};
   o.detailRows=material.rows;o.railMaterialOwned=true;
  }
  stats.push({name:o.name,adjusted:pixel?pixel.added+pixel.removed:result.changed,gain:Math.round(result.score),nativeMask:!!pixel,added:pixel?.added||0,removed:pixel?.removed||0});
 }
 silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();
 return stats;
}
// The inclined stair handrail and its posts are one depth boundary. Using
// each post's own clamped ground height made adjacent posts disagree about
// which side of the stair rail the same actor occupied.
function contactDepth(o,x){
 // All members of an extracted railing share its foot-depth boundary.
 const family=independentRailObject(o)||worldObjectParts.has(o.name)?railFamily(o):null;
 const support=family?family+"-top":o.name.startsWith("stair-near-rail-")?"stair-near-rail-top":supportProfiles[o.name];
 return frontAt(x,(occluderByName.get(support)||o).front);
}
function contactOccluders(x,y,rect){return occluderBounds.filter(o=>o.maxX+3>=rect.left&&o.minX-3<=rect.right&&o.maxY+3>=rect.top&&o.minY-3<=rect.bottom&&y<=contactDepth(o,x));}

// Railings are hard foreground geometry, never a translucent phase-through overlay.
// The visual cursor foot can be behind a rail even when its projected shadow falls
// farther down the stairs. Use the front profile and the actual sprite bounds.
function isRailing(o){return /rail/.test(o.name);}
function cursorRailOccluders(x,y,contactY,rect){
 return contactOccluders(x,Math.min(y,contactY),rect).filter(isRailing);
}
function cursorOccluders(x,y,contactY,rect,phasing){
 const rails=cursorRailOccluders(x,y,contactY,rect);
 // Only a surface containing the actual player anchor can be phased through.
 const others=contactOccluders(x,contactY,rect).filter(o=>!isRailing(o)&&(detailKind(o)==='plant'||!phasing||!phaseVolumeContains(o,x,y)));
 return [...rails,...others];
}
// Opt-in stair foreground compositor. Source pixels are drawn as depth-sorted
// vertical strips, independently of actor layers; no rail-shaped actor holes.
// Keep the previous renderer available until real-art visual acceptance.
const stairLayerNames=new Set(),stairForegroundParts=new Map(),actorStairOverlay=new WeakMap();
function stairForegroundObject(o){return /^stair-(near|lower|far)-rail-/.test(o.name);}
function stairForegroundStrips(o,w,h,rgba){
 const sx=w/mapWidth,sy=h/mapHeight,stripWidth=4,parts=[];
 const l=Math.max(0,Math.floor((o.minX-1)*sx)),r=Math.min(w,Math.ceil((o.maxX+1)*sx));
 const t=Math.max(0,Math.floor((o.minY-1)*sy)),b=Math.min(h,Math.ceil((o.maxY+1)*sy));
 for(let x=l;x<r;x+=stripWidth){
  const sw=Math.min(stripWidth,r-x),sh=b-t,pixels=new Uint8ClampedArray(sw*sh*4);
  let count=0;
  for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){
   if(!silhouetteContains(o,(x+i+.5)/sx,(t+j+.5)/sy))continue;
   const k=((t+j)*w+x+i)*4;if(!rgba[k+3])continue;
   // Native pixels are checked again: half-reference-pixel row rounding
   // must never reintroduce a tile-colored edge into the extracted sprite.
   if(isRailing(o)&&!railMaterialPixel(rgba[k],rgba[k+1],rgba[k+2],rgba[k+3]))continue;
   pixels.set(rgba.subarray(k,k+4),(j*sw+i)*4);count++;
  }
  if(count)parts.push({x,y:t,w:sw,h:sh,pixels,count,z:depth(contactDepth(o,(x+sw*.5)/sx))+1});
 }
 return parts;
}
function installStairForeground(scene,rgba,w,h){
 const counts={};
 for(const o of occluderBounds.filter(stairForegroundObject)){
  const parts=stairForegroundStrips(o,w,h,rgba);
  if(!parts.length)continue;
  counts[o.name]=parts.reduce((sum,p)=>sum+p.count,0);
  for(const p of parts){
   const c=document.createElement("canvas");c.width=p.w;c.height=p.h;
   c.getContext("2d").putImageData(new ImageData(p.pixels,p.w,p.h),0,0);p.canvas=c;
  }
  stairForegroundParts.set(o.name,parts);stairLayerNames.add(o.name);
 }
 scene.dataset.stairLayers=JSON.stringify(counts);
}
// Independent non-stair rails use native source pixels, not floor-shaped
// actor cutouts. Keep geometry for floor receivers and collision queries.
const independentRailParts=new Map(),actorRailOverlay=new WeakMap();
// World-mode migration: physical records and independently composited sprite
// strips. The legacy renderer remains available while artwork is reviewed.
const worldObjectParts=new Map(),worldObjectRecords=new Map();
const worldObjectMode=new URLSearchParams(location.search).get("objects")==="world";
const worldFurnitureIds=new Set([
 "sofa","lounge-left-plant","lounge-plant",
 "coffee-table","search-globe","table-mug-left","table-mug-right","sofa-side-books",
 "terrace-bench","kitchen-stool-left","kitchen-stool-right","desk-chair",
 "desk-side-shelf","desk-side-globe","portal-crate","observatory-bookcase",
 "workstation-left-cabinet","workstation-right-cabinet"
]);
const worldMountedParents={"search-globe":"coffee-table","table-mug-left":"coffee-table","table-mug-right":"coffee-table","sofa-side-books":"sofa","desk-side-globe":"desk-side-shelf"};
const worldStripBase=new WeakMap();
// Fully authored replacement: sprite and static backing are separate files.
const authoredChairSpec={id:"desk-chair",sprite:"assets/objects/desk-chair/swivel.png",backing:"assets/objects/desk-chair/clean-backing.svg?v=5",
 spriteRect:[610,226,40,52],backingRect:[602,224,52,59],frameWidth:32,frameHeight:42,frames:16};
 let authoredChairRuntime=null;
 const chairSeatDirections=["ne","ne","e","e","se","se","s","s","sw","sw","w","w","nw","nw","n","n"];
 const chairSeatOffsets=[5,5,4,4,3,2,1,0,0,-1,-2,-3,-4,-5,-5,-4];
 function paintChairFrame(canvas,atlas,frame){const g=canvas.getContext("2d");g.imageSmoothingEnabled=false;g.clearRect(0,0,canvas.width,canvas.height);if(atlas.naturalWidth===128&&atlas.naturalHeight===168)g.drawImage(atlas,(frame%4)*32,Math.floor(frame/4)*42,32,42,0,0,canvas.width,canvas.height);else g.drawImage(atlas,0,0,canvas.width,canvas.height);}
 function setChairFrame(frame){const r=authoredChairRuntime;if(!r||r.frame===frame)return;paintChairFrame(r.canvas,r.atlas,frame);r.frame=frame;r.canvas.dataset.worldFrame=String(frame);r.scene.dataset.chairFrame=String(frame);}
 function chairSpinFrame(t){const u=Math.max(0,Math.min(1,t));return Math.floor((.5-.5*Math.cos(Math.PI*u))*16)%16;}
function loadWorldImage(src){
 return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error("Missing world art: "+src));im.src=src;});
}
async function loadAuthoredChair(){
 let sprite,animated=true;
 try{sprite=await loadWorldImage(authoredChairSpec.sprite);if(sprite.naturalWidth!==128||sprite.naturalHeight!==168)throw Error("Unexpected chair atlas dimensions");}
 catch(e){console.warn("Chair atlas unavailable; using independent static chair",e);sprite=await loadWorldImage("assets/objects/desk-chair/sprite.svg");animated=false;}
 return {sprite,animated,backing:await loadWorldImage(authoredChairSpec.backing)};
}
function nativeWorldRect(rect,w,h){const [x,y,sw,sh]=rect;return [Math.round(x*w/mapWidth),Math.round(y*h/mapHeight),Math.round(sw*w/mapWidth),Math.round(sh*h/mapHeight)];}
function prepareAuthoredChair(rgba,w,h,art){
 const c=document.createElement("canvas");c.width=w;c.height=h;
 const g=c.getContext("2d");g.imageSmoothingEnabled=false;
 g.putImageData(new ImageData(new Uint8ClampedArray(rgba),w,h),0,0);
 g.drawImage(art.backing,...nativeWorldRect(authoredChairSpec.backingRect,w,h));
 const clean=g.getImageData(0,0,w,h).data;
 const [x,y,sw,sh]=nativeWorldRect(authoredChairSpec.spriteRect,w,h);
 const sprite=document.createElement("canvas");sprite.width=sw;sprite.height=sh;
 const sg=sprite.getContext("2d");sg.imageSmoothingEnabled=false;paintChairFrame(sprite,art.sprite,0);
 const pixels=sg.getImageData(0,0,sw,sh).data;
 return {clean,sprite,pixels,x,y,w:sw,h:sh};
}
function installAuthoredChairGeometry(o,p,w,h){
 const sx=w/mapWidth,sy=h/mapHeight,rows=new Map();
 o.minX=p.x/sx;o.maxX=(p.x+p.w)/sx;o.minY=p.y/sy;o.maxY=(p.y+p.h)/sy;
 for(let row=Math.floor(o.minY*2);row<Math.ceil(o.maxY*2);row++){
  const j=Math.floor((row+.5)/2*sy)-p.y;if(j<0||j>=p.h)continue;
  let start=-1;const spans=[];
  for(let i=0;i<=p.w;i++){
   const v=i<p.w&&p.pixels[(j*p.w+i)*4+3]>=128;
   if(v&&start<0)start=i;
   if(!v&&start>=0){spans.push([(p.x+start)/sx,(p.x+i)/sx]);start=-1;}
  }
  if(spans.length)rows.set(row,spans);
 }
 o.detailRows=rows;
 o.refinedRows=null;
}

// Compact furniture is a coherent object. Only long rails need strip depth.
const worldCompactFootprints={
 "desk-chair":[[615,273],[624,265],[633,264],[647,272],[632,278],[620,276]],
 "kitchen-stool-left":[[105,220],[116,215],[125,221],[118,228]],
 "kitchen-stool-right":[[173,217],[185,213],[194,217],[185,225]]
};
function worldCompactContact(rec,x,footY,intersects){
 const p=rec.profile,lo=p[0][0],hi=p[p.length-1][0];
 const inside=x>=lo-2&&x<=hi+2&&intersects;
 const front=footY>=worldObjectDepth(rec,x)||inside;
 return {front,inside,depth:rec.sortDepth+(front?.35:-.35)};
}

function worldMountedDepth(rec){return rec.parent?3:1;}
// Apply an animation to the exclusive, static owner alpha rather than adding
// a second independent foreground copy. The original frame is immutable.
function worldPatchPixels(base,w,h,x,y,patch,data){
 const out=new Uint8ClampedArray(base);
 if(!patch||!data)return out;
 const l=Math.max(x,patch.x),t=Math.max(y,patch.y),r=Math.min(x+w,patch.x+patch.w),b=Math.min(y+h,patch.y+patch.h);
 for(let yy=t;yy<b;yy++)for(let xx=l;xx<r;xx++){
  const d=((yy-y)*w+xx-x)*4,q=((yy-patch.y)*patch.w+xx-patch.x)*4;
  if(base[d+3]&&data[q+3])out.set(data.subarray(q,q+3),d);
 }
 return out;
}
function worldPaintPatch(id,patch=null,data=null){
 if(worldObjectRecords.get(id)?.source==="authored-sprite")return;
 for(const c of worldObjectParts.get(id)||[]){
  const p=worldStripBase.get(c);if(!p)continue;
  const rgba=worldPatchPixels(p.pixels,c.width,c.height,p.x,p.y,patch,data);
  c.getContext("2d").putImageData(new ImageData(rgba,c.width,c.height),0,0);
 }
}
function worldMoveMug(id,frame){
 for(const c of worldObjectParts.get(id)||[]){
  c.style.translate="0 "+(-Math.round(frame/7*2)/c.height*100)+"%";
  c.dataset.worldFrame=String(frame);
 }
}
function worldAmbientOwner(ch){
 return ch.occluder||({"globe":"search-globe","desk-globe":"desk-side-globe"}[ch.name])||(phaseAReady&&ch.name==="monitors"?"workstation-monitors":null);
}

function worldObjectKind(o){return railFamily(o)?"rail":detailKind(o)==="plant"?"plant":"furniture";}
function worldObjectRecord(o){
 const family=railFamily(o),parent=worldMountedParents[o.name]||null,
 support=family?occluderByName.get(family+"-top")||o:parent?occluderByName.get(parent)||o:o;
 const profile=support.front.map(p=>[...p]);
 const tier=family==="basement-front-rail"?"lower":"upper";
 const height=Math.max(1,Math.max(...profile.map(p=>p[1]))-o.minY);
 // Physical footprint is separate from the visible sprite silhouette.
 // Use the existing sofa collision polygon, or a provisional contact band.
 const compact=worldCompactFootprints[o.name]||null;
 const footprint=parent?null:compact?compact.map(p=>[...p]):o.name==="sofa"?blockedFootprints[0].map(p=>[...p]):
  o.name==="coffee-table"?blockedFootprints[1].map(p=>[...p]):
  [...profile.map(([x,y])=>[x,y-2]),...profile.slice().reverse().map(([x,y])=>[x,y+2])];
 return {id:o.name,kind:parent?"mounted-prop":worldObjectKind(o),family,parent,tier,height,profile,footprint,
  silhouette:o.poly.map(p=>[...p]),passThrough:family||compact?"cross-fade":"legacy-solid",
  depthMode:compact?"whole":"profile",sortDepth:Math.max(...profile.map(p=>p[1])),
  footprintStatus:parent?"mounted":compact?"traced-candidate":o.name==="sofa"||o.name==="coffee-table"?"existing-collision":"provisional-contact-band",source:"registered-visible-pixels"};
}
function worldObjectDepth(record,x){return frontAt(x,record.profile);}
function worldRailCrossing(a,b,profile){
 if(!a||!b)return false;
 // Intersect the movement segment with each finite ground-contact segment.
 const rx=b[0]-a[0],ry=b[1]-a[1];
 if(Math.hypot(rx,ry)<.25)return false;
 for(let i=1;i<profile.length;i++){
  const p=profile[i-1],q=profile[i],sx=q[0]-p[0],sy=q[1]-p[1],den=rx*sy-ry*sx;
  if(Math.abs(den)<1e-8)continue;
  const dx=p[0]-a[0],dy=p[1]-a[1],t=(dx*sy-dy*sx)/den,u=(dx*ry-dy*rx)/den;
  if(t>1e-7&&t<=1+1e-7&&u>=0&&u<=1)return true;
 }
 return false;
}
// Reconstruct only the owned pixels using nearest visible donors. This is
// provisional hidden artwork, not a claim to recover the original background.
function repairWorldBacking(rgba,w,h,owner){
 const out=new Uint8ClampedArray(rgba),queue=new Int32Array(w*h),seen=new Uint8Array(w*h);
 let head=0,tail=0;
 const visit=(k,from)=>{if(k<0||k>=owner.length||!owner[k]||seen[k])return;
  seen[k]=1;out.set(out.subarray(from*4,from*4+4),k*4);queue[tail++]=k;};
 for(let k=0;k<owner.length;k++)if(owner[k]){
  const x=k%w;
  const donor=[x>0?k-1:-1,x<w-1?k+1:-1,k-w,k+w].find(v=>v>=0&&v<owner.length&&!owner[v]);
  if(donor!==undefined)visit(k,donor);
 }
 while(head<tail){const k=queue[head++],x=k%w;
  if(x>0)visit(k-1,k);if(x<w-1)visit(k+1,k);visit(k-w,k);visit(k+w,k);
 }
 return {pixels:out,repaired:tail};
}
// Shared chair registration: both the normal scene and full world experiment
// use the exact same transparent sprite, contact geometry and interaction.
function stageAuthoredChair(scene,fragment,chair,w,h,chairArt){
 const chairObject=occluderByName.get("desk-chair"),chairRecord=worldObjectRecord(chairObject);
 chairRecord.source="authored-sprite";chairRecord.asset=chairArt.animated?authoredChairSpec.sprite:"assets/objects/desk-chair/sprite.svg";chairRecord.backing=authoredChairSpec.backing;
 const c=chair.sprite;
 c.dataset.worldObject="desk-chair";c.dataset.worldKind="furniture";c.dataset.worldSource="authored-sprite";
 c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+chair.x/w*100+"%;top:"+chair.y/h*100+"%;width:"+chair.w/w*100+"%;height:"+chair.h/h*100+"%;z-index:"+(depth(chairRecord.sortDepth)+1);
 const chairCount=chair.pixels.filter((v,i)=>i%4===3&&v>0).length;
 if(!chairCount)throw Error("Authored chair is empty");
 worldStripBase.set(c,{x:chair.x,y:chair.y,pixels:chair.pixels});
 fragment.append(c);installAuthoredChairGeometry(chairObject,chair,w,h);
 return {chairRecord,c,chairCount};
}
function finishAuthoredChair(scene,staged,chairArt){
 const {chairRecord,c,chairCount}=staged;
 worldObjectRecords.set(chairRecord.id,chairRecord);worldObjectParts.set(chairRecord.id,[c]);
 authoredChairRuntime={canvas:c,atlas:chairArt.sprite,frame:0,scene,animated:chairArt.animated};
 c.dataset.worldFrame="0";scene.dataset.chairFrame="0";scene.dataset.chairArtwork=chairArt.animated?"swivel-atlas":"static-fallback";
 scene.dataset.authoredChair="ready";scene.dataset.authoredChairPixels=String(chairCount);
 if(new URLSearchParams(location.search).get("chair")==="hidden"){c.hidden=true;scene.dataset.chairInspection="hidden";}
 for(const old of scene.querySelectorAll('[data-furniture="desk-chair"]'))old.hidden=true;
}
function installStandaloneChair(scene,rgba,w,h,chairArt){
 const chair=prepareAuthoredChair(rgba,w,h,chairArt),fragment=document.createDocumentFragment();
 const [x,y,sw,sh]=nativeWorldRect(authoredChairSpec.backingRect,w,h);
 // Only the chair-free rectangle replaces the default CSS background. All
 // other objects, stairs and rail renderers retain their existing artwork.
 const backing=document.createElement("canvas");backing.id="desk-chair-backing";backing.width=sw;backing.height=sh;
 const pixels=new Uint8ClampedArray(sw*sh*4);
 for(let row=0;row<sh;row++){const at=((y+row)*w+x)*4;pixels.set(chair.clean.subarray(at,at+sw*4),row*sw*4);}
 backing.getContext("2d").putImageData(new ImageData(pixels,sw,sh),0,0);
 backing.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;z-index:0;left:"+x/w*100+"%;top:"+y/h*100+"%;width:"+sw/w*100+"%;height:"+sh/h*100+"%";
 fragment.append(backing);
 const staged=stageAuthoredChair(scene,fragment,chair,w,h,chairArt);
 scene.prepend(fragment);finishAuthoredChair(scene,staged,chairArt);
 silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();decodedMasks.clear();
}
// Independently authored workstation body. Native crop registration is exact;
// the original monitor faces remain on the source scene and animate normally.
const authoredDeskSpec={id:"workstation",rect:[1080,375,360,200],sprite:"assets/objects/workstation/desk.png?v=1",backing:"assets/objects/workstation/clean-backing.png?v=1",profile:[[554,270],[577,276],[595,267],[620,260],[635,260],[659,267],[681,278],[708,278]]};
async function installAuthoredDesk(scene,w,h){
 const mode=new URLSearchParams(location.search).get("desk");if(mode==="legacy")return;
 const [art,clean]=await Promise.all([loadWorldImage(authoredDeskSpec.sprite),loadWorldImage(authoredDeskSpec.backing)]);
 const [x,y,sw,sh]=authoredDeskSpec.rect;
 if(art.naturalWidth!==sw||art.naturalHeight!==sh||clean.naturalWidth!==sw||clean.naturalHeight!==sh||w!==1670||h!==941)throw Error("Unexpected workstation registration");
 const temp=document.createElement("canvas");temp.width=sw;temp.height=sh;const g=temp.getContext("2d");g.imageSmoothingEnabled=false;g.drawImage(art,0,0);
 const pixels=g.getImageData(0,0,sw,sh).data,fragment=document.createDocumentFragment(),parts=[];
 const pos=(c,l,t,cw,ch,z)=>{c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+l/w*100+"%;top:"+t/h*100+"%;width:"+cw/w*100+"%;height:"+ch/h*100+"%;z-index:"+z;};
 const backing=document.createElement("canvas");backing.id="workstation-backing";backing.width=sw;backing.height=sh;backing.getContext("2d").drawImage(clean,0,0);pos(backing,x,y,sw,sh,0);fragment.append(backing);
 const o=occluderByName.get("workstation"),rec=worldObjectRecord(o);rec.source="authored-sprite";rec.asset=authoredDeskSpec.sprite;rec.backing=authoredDeskSpec.backing;rec.profile=authoredDeskSpec.profile;rec.depthMode="profile";rec.sortDepth=Math.max(...rec.profile.map(p=>p[1]));
 let count=0;
 for(let i=0;i<sw;i+=4){
  const cw=Math.min(4,sw-i),data=new Uint8ClampedArray(cw*sh*4);let n=0;
  for(let j=0;j<sh;j++)for(let k=0;k<cw;k++){const at=(j*sw+i+k)*4;if(pixels[at+3]){data.set(pixels.subarray(at,at+4),(j*cw+k)*4);n++;}}
  if(!n)continue;
  const c=document.createElement("canvas");c.width=cw;c.height=sh;c.getContext("2d").putImageData(new ImageData(data,cw,sh),0,0);
  c.dataset.worldObject="workstation";c.dataset.worldSource="authored-sprite";c.dataset.worldKind="furniture";pos(c,x+i,y,cw,sh,depth(frontAt((x+i+cw/2)*mapWidth/w,rec.profile))+1);
  c.hidden=mode==="hidden";parts.push(c);fragment.append(c);count+=n;
 }
 if(count<10000)throw Error("Incomplete workstation sprite");
 // The new clean plate supersedes the old small chair backing, not the chair.
 const old=scene.querySelector("#desk-chair-backing");if(old)old.hidden=true;
 scene.append(fragment);worldObjectRecords.set(rec.id,rec);worldObjectParts.set(rec.id,parts);
 // The previous cabinet pixels and their animation masks must not reappear.
 for(const id of ["workstation-left-cabinet","workstation-right-cabinet"]){worldObjectParts.set(id,[]);for(const c of scene.querySelectorAll('[data-furniture="'+id+'"]'))c.hidden=true;}
 scene.dataset.authoredDesk="ready";scene.dataset.authoredDeskPixels=String(count);if(mode==="hidden")scene.dataset.deskInspection="hidden";
 silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();decodedMasks.clear();
}
// Phase A: use the same complete models and clean room backing as the art lab.
const phaseABase="assets/objects/workstation-parts/";
const phaseAIds={"desk-body":"workstation","left-cabinet":"workstation-left-cabinet","right-cabinet":"workstation-right-cabinet","chair":"desk-chair","side-shelf":"desk-side-shelf","side-globe":"desk-side-globe"};
let phaseAReady=false;
function phaseAId(id){return phaseAIds[id]||"workstation-"+id;}
async function loadPhaseA(w,h){
 if(w!==1670||h!==941)throw Error("Unexpected Phase A scene size");
 const response=await fetch(phaseABase+"manifest.json?v=2");if(!response.ok)throw Error("Phase A registry unavailable");
 const m=await response.json(),[ox,oy]=m.origin,[sw,sh]=m.size;
 if(m.version!==2||m.objects.length!==20||ox<0||oy<0||ox+sw>w||oy+sh>h)throw Error("Invalid Phase A registry");
 const seen=new Set();
 for(const o of m.objects){const [x,y,cw,ch]=o.rect;if(seen.has(o.id)||x<0||y<0||cw<=0||ch<=0||x+cw>sw||y+ch>sh||(o.parent&&!seen.has(o.parent))||(!o.parent&&!o.profile?.length))throw Error("Invalid Phase A object: "+o.id);seen.add(o.id);}
 const load=async o=>{const im=await loadWorldImage(phaseABase+o.asset);if(im.naturalWidth!==o.size[0]||im.naturalHeight!==o.size[1])throw Error("Invalid Phase A asset: "+o.asset);return im;};
 const [backs,images]=await Promise.all([Promise.all(m.backings.map(load)),Promise.all(m.objects.map(load))]);
 return {m,backs,images};
}
function installPhaseA(scene,w,h,art){
 const {m,backs,images}=art,[ox,oy]=m.origin,[sw,sh]=m.size,sx=w/mapWidth,sy=h/mapHeight;
 const fragment=document.createDocumentFragment(),staged=new Map(),counts={};
 const pos=(c,x,y,cw,ch,z)=>{c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+x/w*100+"%;top:"+y/h*100+"%;width:"+cw/w*100+"%;height:"+ch/h*100+"%;z-index:"+z;};
 const backing=document.createElement("canvas");backing.id="workstation-phase-a-backing";backing.width=sw;backing.height=sh;
 for(const im of backs)backing.getContext("2d").drawImage(im,0,0);
 pos(backing,ox,oy,sw,sh,0);fragment.append(backing);
 const convert=p=>p.map(([x,y])=>[(ox+x)/sx,(oy+y)/sy]);
 let chairStage=null;
 for(let i=0;i<m.objects.length;i++){
  const o=m.objects[i],id=phaseAId(o.id),[rx,ry,cw,ch]=o.rect,x=ox+rx,y=oy+ry,im=images[i];
  const parent=o.parent?staged.get(phaseAId(o.parent)).rec:null,profile=parent?parent.profile:convert(o.profile),sortDepth=Math.max(...profile.map(p=>p[1]));
  const rec={id,kind:parent?"mounted-prop":o.mount==="wall"?"wall-fixture":"furniture",parent:parent?.id||null,family:null,tier:o.tier,profile,sortDepth,footprint:o.footprint?convert(o.footprint):null,source:"authored-sprite",asset:phaseABase+o.asset,depthMode:o.id==="chair"?"whole":"profile",passThrough:o.id==="chair"?"cross-fade":"legacy-solid"};
  const sprite=document.createElement("canvas");sprite.width=cw;sprite.height=ch;const g=sprite.getContext("2d");g.imageSmoothingEnabled=false;
  if(o.frame)g.drawImage(im,...o.frame,0,0,cw,ch);else g.drawImage(im,0,0,cw,ch);
  const pixels=g.getImageData(0,0,cw,ch).data,count=pixels.filter((v,k)=>k%4===3&&v>0).length;
  if(!count)throw Error("Empty Phase A object: "+id);
  const scale=o.id==="chair"?1:authoredDetail,visual=scale===1?sprite:nativeObjectCanvas(cw*scale,ch*scale);
  if(scale!==1)visual.getContext("2d").drawImage(im,0,0,cw*scale,ch*scale);
  const parts=[],stride=o.id==="chair"?cw:4;
  for(let j=0;j<cw;j+=stride){
   const pw=Math.min(stride,cw-j),c=o.id==="chair"?sprite:document.createElement("canvas");
   if(o.id!=="chair"){c.width=pw*scale;c.height=ch*scale;c.getContext("2d").imageSmoothingEnabled=false;c.getContext("2d").drawImage(visual,j*scale,0,pw*scale,ch*scale,0,0,pw*scale,ch*scale);}c.dataset.rasterScale=String(scale);
   const d=o.id==="chair"?sortDepth:frontAt((x+j+pw/2)/sx,profile);
   c.dataset.worldObject=id;c.dataset.worldSource="authored-sprite";c.dataset.worldKind=rec.kind;c.dataset.phaseAObject=o.id;
   pos(c,x+j,y,pw,ch,depth(d)+(parent?3:1));
   c.hidden=new URLSearchParams(location.search).get("desk")==="hidden"||(o.id==="chair"&&new URLSearchParams(location.search).get("chair")==="hidden");
   parts.push(c);fragment.append(c);
  }
  staged.set(id,{rec,parts});counts[id]=count;
  if(o.id==="chair")chairStage={c:sprite,im,pixels,x,y,w:cw,h:ch,count};
 }
 // Commit only after every image and object has been staged successfully.
 const legacy=new Set([...m.legacyOccluders,...staged.keys()]);
 for(const id of legacy){for(const c of worldObjectParts.get(id)||[])c.remove();worldObjectParts.set(id,[]);worldObjectRecords.delete(id);for(const c of scene.querySelectorAll('[data-furniture="'+id+'"]'))c.hidden=true;}
 for(const id of ["desk-chair-backing","workstation-backing"]){const c=scene.querySelector("#"+id);if(c)c.hidden=true;}
 scene.append(fragment);
 for(const [id,{rec,parts}] of staged){worldObjectRecords.set(id,rec);worldObjectParts.set(id,parts);}
 const c=chairStage.c;worldStripBase.set(c,{x:chairStage.x,y:chairStage.y,pixels:chairStage.pixels});installAuthoredChairGeometry(occluderByName.get("desk-chair"),chairStage,w,h);
 authoredChairRuntime={canvas:c,atlas:chairStage.im,frame:0,scene,animated:true};c.dataset.worldFrame="0";
 scene.dataset.chairFrame="0";scene.dataset.chairArtwork="swivel-atlas";scene.dataset.authoredChair="ready";scene.dataset.authoredChairPixels=String(chairStage.count);
 scene.dataset.authoredDesk="ready";scene.dataset.authoredDeskPixels=String(counts.workstation);scene.dataset.phaseA="ready";scene.dataset.phaseAObjectCount=String(staged.size);
 if(new URLSearchParams(location.search).get("desk")==="hidden")scene.dataset.deskInspection="hidden";
 if(c.hidden)scene.dataset.chairInspection="hidden";
 if(scene.dataset.worldObjects==="ready"){const inventory=JSON.parse(scene.dataset.worldObjectInventory||"{}");for(const id of legacy)delete inventory[id];Object.assign(inventory,counts);scene.dataset.worldObjectInventory=JSON.stringify(inventory);scene.dataset.worldObjectCount=String(Object.keys(inventory).length);}
 phaseAReady=true;silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();decodedMasks.clear();
 if(new URLSearchParams(location.search).has("worldDebug"))installWorldVisibilityToggle();
}
function installWorldVisibilityToggle(){
 if(document.getElementById("world-visibility-toggle"))return;
 const toggle=document.createElement("button");toggle.id="world-visibility-toggle";toggle.textContent="Hide world objects";
 toggle.style.cssText="position:fixed;bottom:48px;left:12px;z-index:10003";
 let hidden=false;toggle.onclick=()=>{select.value="";hidden=!hidden;for(const parts of worldObjectParts.values())for(const c of parts)c.hidden=hidden;toggle.textContent=hidden?"Show world objects":"Hide world objects";toggle.setAttribute("aria-pressed",String(hidden));};
 toggle.setAttribute("aria-pressed","false");document.querySelector("main").append(toggle);
 const select=document.createElement("select");select.id="world-object-isolate";select.setAttribute("aria-label","Inspect independent object");select.style.cssText="position:fixed;bottom:82px;left:12px;z-index:10003;max-width:240px";
 const refresh=()=>{const value=select.value;select.replaceChildren(new Option("All world objects",""));for(const [id,rec] of worldObjectRecords)if(rec.source==="authored-sprite")select.add(new Option(id,id));if([...select.options].some(o=>o.value===value))select.value=value;};
 select.onfocus=refresh;select.onchange=()=>{hidden=false;toggle.textContent="Hide world objects";toggle.setAttribute("aria-pressed","false");for(const [id,parts] of worldObjectParts)for(const c of parts)c.hidden=!!select.value&&id!==select.value;};
 refresh();document.querySelector("main").append(select);
}

// Authored lounge uses the exact same replacement artwork as the combined lab.
const authoredLoungeBase="assets/objects/authored-v1/";
const authoredLoungePatch="art-lab/parallel-assets/repairs/lounge.png";
const authoredLoungeIds=["sofa","coffee-table","search-globe","table-mug-left","table-mug-right","sofa-side-books"];
const authoredExtraSpecs=[["kitchen-stool-left","kitchen-stool",24,28],["kitchen-stool-right","kitchen-stool",24,28],["terrace-bench","terrace-bench",95,47],["lounge-left-plant","potted-plant",33,43],["lounge-plant","potted-plant",33,43]];
const authoredLoungeMotion=new Map();
let authoredLoungeReady=false;
// Raster detail is independent from native scene geometry. Chair atlas and animated lounge keep their existing native frame resolution.
const authoredDetail=new URLSearchParams(location.search).get("detail")==="2"?2:1;
function nativeObjectCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").imageSmoothingEnabled=false;return c;}
function authoredObjectStage(id,model,rect,rec,w,h,asset){
 const [x,y,sw,sh]=rect,sx=w/mapWidth;
 const sprite=nativeObjectCanvas(sw,sh),g=sprite.getContext("2d");g.drawImage(model.full,0,0,sw,sh);
 const pixels=g.getImageData(0,0,sw,sh).data,count=pixels.filter((v,k)=>k%4===3&&v>0).length;if(!count)throw Error("Empty authored model "+id);
 const scale=model.parts?1:authoredDetail,visual=scale===1?sprite:nativeObjectCanvas(sw*scale,sh*scale);
 if(scale!==1)visual.getContext("2d").drawImage(model.full,0,0,sw*scale,sh*scale);
 const parts=[],stride=rec.depthMode==="whole"?sw:4;
 for(let i=0;i<sw;i+=stride){
  const pw=Math.min(stride,sw-i),c=nativeObjectCanvas(pw*scale,sh*scale);c.getContext("2d").drawImage(visual,i*scale,0,pw*scale,sh*scale,0,0,pw*scale,sh*scale);c.dataset.rasterScale=String(scale);
  const d=rec.depthMode==="whole"?rec.sortDepth:frontAt((x+i+pw/2)/sx,rec.profile);
  c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+(x+i)/w*100+"%;top:"+y/h*100+"%;width:"+pw/w*100+"%;height:"+sh/h*100+"%;z-index:"+(depth(d)+(rec.parent?3:1));
  c.dataset.worldObject=id;c.dataset.worldKind=rec.kind;c.dataset.worldSource="authored-sprite";c.dataset.authoredModel=asset;
  parts.push(c);
 }
 return {id,model,rec:{...rec,source:"authored-sprite",asset:authoredLoungeBase+asset+".svg"},parts,sprite,pixels,x,y,w:sw,h:sh,count,asset};
}
async function prepareAuthoredLounge(w,h,withExtras){
 if(!globalThis.AuthoredLounge)throw Error("Authored lounge loader missing");
 const state=await AuthoredLounge.load(authoredLoungeBase,authoredLoungePatch),sx=w/mapWidth,sy=h/mapHeight;
 const staged=[];
 let n=0;
 for(const group of AuthoredLounge.groups)for(const [asset,rect] of group.parts){
  const id=authoredLoungeIds[n++],o=occluderByName.get(id),rec=worldObjectRecord(o);
  rec.profile=group.profile.map(([x,y])=>[x/sx,y/sy]);rec.sortDepth=Math.max(...rec.profile.map(p=>p[1]));
  rec.depthMode="profile";staged.push(authoredObjectStage(id,state.models[asset],rect,rec,w,h,asset));
 }
 if(n!==authoredLoungeIds.length)throw Error("Incomplete lounge registry");
 const extras=withExtras?await Promise.allSettled(authoredExtraSpecs.map(async([id,asset,iw,ih])=>{
  const full=await loadWorldImage(authoredLoungeBase+asset+".svg");if(full.naturalWidth!==iw||full.naturalHeight!==ih)throw Error("Invalid "+asset);
  const o=occluderByName.get(id),rec=worldObjectRecord(o);
  const sw=Math.round((o.maxX-o.minX)*sx),sh=Math.round((o.maxY-o.minY)*sy);
  return authoredObjectStage(id,{full},[Math.round(o.minX*sx),Math.round(o.minY*sy),sw,sh],rec,w,h,asset);
 })): [];
 return {back:state.back,staged,extras:extras.filter(v=>v.status==="fulfilled").map(v=>v.value)};
}
function patchAuthoredLounge(rgba,w,h,art){
 const c=nativeObjectCanvas(w,h),g=c.getContext("2d");g.putImageData(new ImageData(new Uint8ClampedArray(rgba),w,h),0,0);g.drawImage(art.back,320,360);
 return g.getImageData(0,0,w,h).data;
}
function finishAuthoredLounge(scene,w,h,art,worldReady){
 const fragment=document.createDocumentFragment();
 if(!worldReady){const c=nativeObjectCanvas(580,310);c.id="authored-lounge-backing";c.getContext("2d").drawImage(art.back,0,0);
  c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+320/w*100+"%;top:"+360/h*100+"%;width:"+580/w*100+"%;height:"+310/h*100+"%;z-index:0";fragment.append(c);}
 const stages=[...art.staged,...(worldReady?art.extras.filter(v=>worldObjectRecords.has(v.id)):[])],counts={};
 for(const st of stages){
  for(const c of worldObjectParts.get(st.id)||[])c.remove();
  worldObjectParts.set(st.id,st.parts);worldObjectRecords.set(st.id,st.rec);
  for(const c of st.parts)fragment.append(c);
  for(const c of scene.querySelectorAll('[data-furniture="'+st.id+'"]'))c.hidden=true;
  installAuthoredChairGeometry(occluderByName.get(st.id),st,w,h);
  if(st.model.parts)authoredLoungeMotion.set(st.id,st);
  counts[st.id]=st.count;
 }
 scene.append(fragment);authoredLoungeReady=true;scene.dataset.authoredLounge="ready";scene.dataset.authoredLoungeCount=String(art.staged.length);scene.dataset.authoredExtraCount=String(stages.length-art.staged.length);
 if(worldReady){const inventory=JSON.parse(scene.dataset.worldObjectInventory||"{}");Object.assign(inventory,counts);scene.dataset.worldObjectInventory=JSON.stringify(inventory);scene.dataset.worldObjectCount=String(Object.keys(inventory).length);}
 silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();decodedMasks.clear();
 if(new URLSearchParams(location.search).has("worldDebug"))installWorldVisibilityToggle();
}
function animateAuthoredLounge(ms){
 for(const st of authoredLoungeMotion.values()){
  const g=st.sprite.getContext("2d");g.clearRect(0,0,st.w,st.h);
  if(!ms)g.drawImage(st.model.full,0,0,st.w,st.h);
  else for(const p of st.model.parts){const v=AuthoredLounge.pose(st.asset,p.id,ms);g.drawImage(p.im,st.asset==="search-globe"?v:0,st.asset==="search-globe"?0:v,st.w,st.h);}
  let x=0;for(const c of st.parts){const q=c.getContext("2d");q.clearRect(0,0,c.width,c.height);q.drawImage(st.sprite,x,0,c.width,c.height,0,0,c.width,c.height);x+=c.width;}
 }
}


 // Phase B: independently authored kitchen island. Opt-in until the repair is visually accepted.
 const kitchenBase="assets/objects/kitchen-parts/";
 let kitchenReady=false;
 async function loadKitchen(w,h){
  if(w!==1670||h!==941)throw Error("Unexpected kitchen scene dimensions");
  const res=await fetch(kitchenBase+"manifest.json?v=1");if(!res.ok)throw Error("Kitchen registry unavailable");
  const m=await res.json(),seen=new Map(),stages=[];
  if(m.version!==1||m.objects.length!==7)throw Error("Invalid kitchen registry");
  const validRect=([x,y,sw,sh])=>x>=0&&y>=0&&sw>0&&sh>0&&x+sw<=w&&y+sh<=h;
  const load=async spec=>{if(!validRect(spec.rect))throw Error("Invalid kitchen rect");const im=await loadWorldImage(kitchenBase+spec.asset);if(im.naturalWidth!==spec.rect[2]||im.naturalHeight!==spec.rect[3])throw Error("Invalid kitchen asset "+spec.asset);return im;};
  const [back,...images]=await Promise.all([load(m.backing),...m.objects.map(load)]);
  for(let i=0;i<m.objects.length;i++){
   const o=m.objects[i],parent=o.parent?seen.get(o.parent):null;
   if(seen.has(o.id)||(o.parent&&!parent))throw Error("Invalid kitchen parent "+o.id);
   const rec=parent?{...parent.rec,id:o.id,parent:o.parent,kind:"mounted-prop",footprint:null,passThrough:"legacy-solid"}:worldObjectRecord(occluderByName.get(o.id));
   const st=authoredObjectStage(o.id,{full:images[i]},o.rect,rec,w,h,o.asset.replace(/\.svg$/,""));
   st.rec.asset=kitchenBase+o.asset;st.rec.backing=kitchenBase+m.backing.asset;
   for(const c of st.parts)c.dataset.kitchenObject=o.id;
   stages.push(st);seen.set(o.id,st);
  }
  return {back,rect:m.backing.rect,stages,ids:new Set(stages.map(s=>s.id))};
 }
 function patchKitchen(rgba,w,h,art){
  const c=nativeObjectCanvas(w,h),g=c.getContext("2d");g.putImageData(new ImageData(new Uint8ClampedArray(rgba),w,h),0,0);g.drawImage(art.back,...art.rect);
  return g.getImageData(0,0,w,h).data;
 }
 function finishKitchen(scene,w,h,art,worldReady){
  const fragment=document.createDocumentFragment(),counts={};
  if(!worldReady){const [x,y,sw,sh]=art.rect,c=nativeObjectCanvas(sw,sh);c.id="kitchen-clean-backing";c.getContext("2d").drawImage(art.back,0,0);
   c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+x/w*100+"%;top:"+y/h*100+"%;width:"+sw/w*100+"%;height:"+sh/h*100+"%;z-index:0";fragment.append(c);}
  for(const st of art.stages){
   for(const c of worldObjectParts.get(st.id)||[])c.remove();
   worldObjectParts.set(st.id,st.parts);worldObjectRecords.set(st.id,st.rec);
   for(const c of st.parts)fragment.append(c);
   const legacy=occluderByName.get(st.id);if(legacy)installAuthoredChairGeometry(legacy,st,w,h);
   counts[st.id]=st.count;
  }
  scene.append(fragment);kitchenReady=true;scene.dataset.kitchenArtwork="ready";scene.dataset.kitchenObjectCount=String(art.stages.length);
  if(worldReady){const inventory=JSON.parse(scene.dataset.worldObjectInventory||"{}");Object.assign(inventory,counts);scene.dataset.worldObjectInventory=JSON.stringify(inventory);scene.dataset.worldObjectCount=String(Object.keys(inventory).length);}
  silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();decodedMasks.clear();
  if(new URLSearchParams(location.search).has("worldDebug"))installWorldVisibilityToggle();
 }

// Phase C: independent greenhouse plant models on the existing registered plant-free bed repair.
const greenhouseBase="assets/objects/greenhouse-parts/";
let greenhouseReady=false;
async function loadGreenhouse(w,h){
 const response=await fetch(greenhouseBase+"manifest.json");if(!response.ok)throw Error("Greenhouse registry unavailable");
 const m=await response.json(),valid=([x,y,sw,sh])=>x>=0&&y>=0&&sw>0&&sh>0&&x+sw<=w&&y+sh<=h;
 if(m.version!==1||m.objects.length!==4||!valid(m.backing.rect))throw Error("Invalid greenhouse registry");
 const back=await loadWorldImage(m.backing.asset);if(back.naturalWidth!==m.backing.rect[2]||back.naturalHeight!==m.backing.rect[3])throw Error("Invalid greenhouse backing");
 const seen=new Set(),stages=await Promise.all(m.objects.map(async o=>{
  if(seen.has(o.id)||!valid(o.rect))throw Error("Invalid greenhouse object");seen.add(o.id);
  const im=await loadWorldImage(greenhouseBase+o.asset);if(im.naturalWidth!==o.size[0]||im.naturalHeight!==o.size[1])throw Error("Invalid greenhouse model");
  const [x,y,sw,sh]=o.rect,sx=w/mapWidth,sy=h/mapHeight,foot=(y+sh-3)/sy;
  const profile=[[x/sx,foot],[(x+sw)/sx,foot]];
  const rec={id:o.id,kind:"plant",parent:null,family:null,tier:o.tier,profile,sortDepth:foot,footprint:null,depthMode:"whole",passThrough:"legacy-solid"};
  const st=authoredObjectStage(o.id,{full:im},o.rect,rec,w,h,o.asset);st.rec.asset=greenhouseBase+o.asset;st.rec.backing=m.backing.asset;
  for(const c of st.parts)c.dataset.greenhouseObject=o.id;
  return st;
 }));
 return {back,rect:m.backing.rect,stages};
}
function finishGreenhouse(scene,w,h,art,worldReady){
 const fragment=document.createDocumentFragment();
 if(!worldReady){const [x,y,sw,sh]=art.rect,c=nativeObjectCanvas(sw,sh);c.id="greenhouse-clean-backing";c.getContext("2d").drawImage(art.back,0,0);
 c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+x/w*100+"%;top:"+y/h*100+"%;width:"+sw/w*100+"%;height:"+sh/h*100+"%;z-index:0";fragment.append(c);}
 const counts={};for(const st of art.stages){worldObjectRecords.set(st.id,st.rec);worldObjectParts.set(st.id,st.parts);counts[st.id]=st.count;for(const c of st.parts)fragment.append(c);}
 scene.append(fragment);greenhouseReady=true;scene.dataset.greenhouseArtwork="ready";scene.dataset.greenhouseObjectCount=String(art.stages.length);
 if(worldReady){const inventory=JSON.parse(scene.dataset.worldObjectInventory||"{}");Object.assign(inventory,counts);scene.dataset.worldObjectInventory=JSON.stringify(inventory);scene.dataset.worldObjectCount=String(Object.keys(inventory).length);}
 if(new URLSearchParams(location.search).has("worldDebug"))installWorldVisibilityToggle();
}

// Phase D: fully authored basement machines, mounted components and clean backing.
const labBase="assets/objects/lab-parts/";
let labReady=false;
async function loadLab(w,h){return loadAuthoredRoom(w,h,{base:labBase,label:"lab",count:6,tier:"lower"});}
async function loadAuthoredRoom(w,h,{base,label,count,tier}){
 const res=await fetch(base+"manifest.json");if(!res.ok)throw Error(label+" registry unavailable");
 const m=await res.json(),seen=new Map(),stages=[];
 const valid=([x,y,sw,sh])=>x>=0&&y>=0&&sw>0&&sh>0&&x+sw<=w&&y+sh<=h;
 if(m.version!==1||m.objects.length!==count||!valid(m.backing.rect))throw Error("Invalid "+label+" registry");
 const [back,...images]=await Promise.all([loadWorldImage(base+m.backing.asset),...m.objects.map(o=>loadWorldImage(base+o.asset))]);
 if(back.naturalWidth!==m.backing.rect[2]||back.naturalHeight!==m.backing.rect[3])throw Error("Invalid "+label+" backing");
 for(let i=0;i<m.objects.length;i++){
  const o=m.objects[i],im=images[i],parent=o.parent?seen.get(o.parent):null;
  if(seen.has(o.id)||!valid(o.rect)||im.naturalWidth!==o.size[0]||im.naturalHeight!==o.size[1]||(o.parent&&!parent))throw Error("Invalid "+label+" object "+o.id);
  const wallMount=o.mount==="wall"||o.mount==="surface";
  if(wallMount&&(!Number.isFinite(o.depth)||o.depth<0||o.depth>mapHeight||!["upper","lower"].includes(o.tier)))throw Error("Invalid fixture mount "+o.id);
  const [x,y,sw,sh]=o.rect,sx=w/mapWidth;
  const rec=parent?{...parent.rec,id:o.id,parent:o.parent,kind:"mounted-prop",footprint:null}:wallMount?{id:o.id,kind:o.mount==="wall"?"wall-fixture":"surface-fixture",mount:o.mount,parent:null,family:null,profile:[[x/sx,o.depth],[(x+sw)/sx,o.depth]],sortDepth:o.depth,footprint:null,passThrough:"legacy-solid"}:worldObjectRecord(occluderByName.get(o.id));
  rec.tier=parent?parent.rec.tier:o.tier||tier;rec.depthMode="whole";
  const st=authoredObjectStage(o.id,{full:im},o.rect,rec,w,h,o.asset);st.rec.asset=base+o.asset;st.rec.backing=base+m.backing.asset;
  for(const c of st.parts)c.dataset[label+"Object"]=o.id;
  stages.push(st);seen.set(o.id,st);
 }
 const aliases=m.legacyAliases||[];if(aliases.some(id=>!occluderByName.has(id)||seen.has(id)))throw Error("Invalid "+label+" aliases");
 return {back,rect:m.backing.rect,stages,aliases,ids:new Set([...stages.map(st=>st.id),...aliases])};
}
function finishLab(scene,w,h,art,worldReady){finishAuthoredRoom(scene,w,h,art,worldReady,"lab");labReady=true;}
function finishAuthoredRoom(scene,w,h,art,worldReady,label){
 const fragment=document.createDocumentFragment(),counts={};
 if(!worldReady){const [x,y,sw,sh]=art.rect,c=nativeObjectCanvas(sw,sh);c.id=label+"-clean-backing";c.getContext("2d").drawImage(art.back,0,0);
 c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+x/w*100+"%;top:"+y/h*100+"%;width:"+sw/w*100+"%;height:"+sh/h*100+"%;z-index:0";fragment.append(c);}
 for(const st of art.stages){
  for(const c of worldObjectParts.get(st.id)||[])c.remove();
  worldObjectRecords.set(st.id,st.rec);worldObjectParts.set(st.id,st.parts);counts[st.id]=st.count;
  for(const c of st.parts)fragment.append(c);
  const legacy=occluderByName.get(st.id);if(legacy)installAuthoredChairGeometry(legacy,st,w,h);
 }
 for(const id of art.aliases){for(const c of worldObjectParts.get(id)||[])c.remove();worldObjectParts.set(id,[]);worldObjectRecords.delete(id);}
 scene.append(fragment);scene.dataset[label+"Artwork"]="ready";scene.dataset[label+"ObjectCount"]=String(art.stages.length);
 if(worldReady){const inventory=JSON.parse(scene.dataset.worldObjectInventory||"{}");Object.assign(inventory,counts);scene.dataset.worldObjectInventory=JSON.stringify(inventory);scene.dataset.worldObjectCount=String(Object.keys(inventory).length);}
 silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();decodedMasks.clear();
 if(new URLSearchParams(location.search).has("worldDebug"))installWorldVisibilityToggle();
}
function animateLab(ms){
 const light=ms?1+.16*Math.sin(ms/650):1;
 for(const c of worldObjectParts.get("lab-reactor-core")||[])c.style.filter=light===1?"":"brightness("+light.toFixed(3)+")";
}

const observatoryBase="assets/objects/observatory-parts/";
let observatoryReady=false;
let focusUntil=0;
async function loadObservatory(w,h){return loadAuthoredRoom(w,h,{base:observatoryBase,label:"observatory",count:7,tier:"upper"});}
function finishObservatory(scene,w,h,art,worldReady){finishAuthoredRoom(scene,w,h,art,worldReady,"observatory");observatoryReady=true;}
function animateObservatory(ms){
 const age=focusUntil-ms,boost=ms&&age>0?Math.sin(Math.PI*Math.min(1,age/1000))*.55:0;
 const glow=ms?1+.08*Math.sin(ms/750)+boost:1;
 for(const c of worldObjectParts.get("telescope-lens")||[])c.style.filter=glow===1?"":"brightness("+glow.toFixed(3)+")";
}
const outdoorBase="assets/objects/outdoor-parts/";
let outdoorReady=false;
const outdoorIds=new Set(["terrace-bench","terrace-lantern","portal-crate","portal-side-plant","terrace-planter","pond-lantern"]);
async function loadOutdoor(w,h){return loadAuthoredRoom(w,h,{base:outdoorBase,label:"outdoor",count:6,tier:"upper"});}
function finishOutdoor(scene,w,h,art,worldReady){finishAuthoredRoom(scene,w,h,art,worldReady,"outdoor");outdoorReady=true;}
function animateOutdoor(ms){
 for(const [i,id] of ["terrace-lantern","pond-lantern"].entries()){
  const glow=ms?1+.09*Math.sin(ms/340+i*1.7)+.035*Math.sin(ms/123+i):1;
  for(const c of worldObjectParts.get(id)||[])c.style.filter=glow===1?"":"brightness("+glow.toFixed(3)+")";
 }
}
const wallBase="assets/objects/wall-parts/";
let wallsReady=false;
async function loadWalls(w,h){return loadAuthoredRoom(w,h,{base:wallBase,label:"wall",count:10,tier:"lower"});}
function finishWalls(scene,w,h,art,worldReady){finishAuthoredRoom(scene,w,h,art,worldReady,"wall");wallsReady=true;}
function animateWalls(ms){
 const ids=["lab-wall-display-a-screen","lab-wall-display-b-screen","lab-wall-display-c-screen","lab-wall-display-d-screen","observatory-console-screen"];
 for(const [i,id] of ids.entries()){
  const glow=ms?1+.10*Math.sin(ms/850+i*1.3):1;
  for(const c of worldObjectParts.get(id)||[])c.style.filter=glow===1?"":"brightness("+glow.toFixed(3)+")";
 }
}
function installWorldObjects(scene,rgba,w,h,chairArt,loungeArt=null,kitchenArt=null,greenhouseArt=null,labArt=null,observatoryArt=null,outdoorArt=null,wallArt=null){
 const sx=w/mapWidth,sy=h/mapHeight,chair=prepareAuthoredChair(rgba,w,h,chairArt);
 // Remove the baked chair before any extraction; the authored chair is never
 // constructed from source silhouette pixels or included in ownership repair.
 rgba=loungeArt?patchAuthoredLounge(chair.clean,w,h,loungeArt):chair.clean;
 const replaced=loungeArt?new Set(authoredLoungeIds):new Set();
 if(kitchenArt){rgba=patchKitchen(rgba,w,h,kitchenArt);for(const id of kitchenArt.ids)replaced.add(id);}
 if(greenhouseArt)rgba=patchKitchen(rgba,w,h,greenhouseArt);
 if(labArt){rgba=patchKitchen(rgba,w,h,labArt);for(const id of labArt.ids)replaced.add(id);}
 if(observatoryArt){rgba=patchKitchen(rgba,w,h,observatoryArt);for(const id of observatoryArt.ids)replaced.add(id);}
 if(outdoorArt){rgba=patchKitchen(rgba,w,h,outdoorArt);for(const id of outdoorArt.ids)replaced.add(id);}
 if(wallArt){rgba=patchKitchen(rgba,w,h,wallArt);for(const id of wallArt.ids)replaced.add(id);}
 const selected=occluderBounds.filter(o=>o.name!=="desk-chair"&&!replaced.has(o.name)&&(railFamily(o)||worldFurnitureIds.has(o.name)));
 const records=selected.map(worldObjectRecord),owner=new Uint16Array(w*h);
 // Exclusive pixel ownership. Later foreground objects take precedence in
 // overlapping source contours; no pixel is duplicated across world sprites.
 for(let i=0;i<selected.length;i++){
  const o=selected[i],rec=records[i];
  const l=Math.max(0,Math.floor((o.minX-3)*sx)),r=Math.min(w,Math.ceil((o.maxX+3)*sx));
  const t=Math.max(0,Math.floor((o.minY-3)*sy)),b=Math.min(h,Math.ceil((o.maxY+3)*sy));
  for(let y=t;y<b;y++)for(let x=l;x<r;x++){
   const mx=(x+.5)/sx,my=(y+.5)/sy,k=y*w+x;
   if(!rgba[k*4+3]||!silhouetteContains(o,mx,my))continue;
   if(owner[k]){
    const previous=records[owner[k]-1];
    if(previous.parent===rec.id)continue;
    if(rec.parent!==previous.id&&worldObjectDepth(previous,mx)+worldMountedDepth(previous)/10>worldObjectDepth(rec,mx)+worldMountedDepth(rec)/10)continue;
   }
   owner[k]=i+1;
  }
 }
 // Do not pull unconverted foreground furniture/props into a new object.
 const unmigrated=occluderBounds.filter(o=>o.name!=="desk-chair"&&!replaced.has(o.name)&&!selected.includes(o));
 for(const o of unmigrated){
  const l=Math.max(0,Math.floor((o.minX-3)*sx)),r=Math.min(w,Math.ceil((o.maxX+3)*sx));
  const t=Math.max(0,Math.floor((o.minY-3)*sy)),b=Math.min(h,Math.ceil((o.maxY+3)*sy));
  for(let y=t;y<b;y++)for(let x=l;x<r;x++){
   const k=y*w+x;if(!owner[k])continue;
   const mx=(x+.5)/sx,my=(y+.5)/sy;
   if(contactDepth(o,mx)>=worldObjectDepth(records[owner[k]-1],mx)&&silhouetteContains(o,mx,my))owner[k]=0;
  }
 }
 const repaired=repairWorldBacking(rgba,w,h,owner),fragment=document.createDocumentFragment();
 const backing=document.createElement("canvas");backing.width=w;backing.height=h;backing.id="world-object-backing";
 backing.style.cssText="position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;image-rendering:pixelated";
 backing.getContext("2d").putImageData(new ImageData(repaired.pixels,w,h),0,0);
 fragment.append(backing);
 const staged=[],counts={};
 for(let i=0;i<selected.length;i++){
  const o=selected[i],rec=records[i],parts=[];
  const l=Math.max(0,Math.floor((o.minX-3)*sx)),r=Math.min(w,Math.ceil((o.maxX+3)*sx));
  const t=Math.max(0,Math.floor((o.minY-3)*sy)),b=Math.min(h,Math.ceil((o.maxY+3)*sy));
  let count=0;
  // Narrow registered strips allow sloped contact profiles to sort with
  // every actor independently in the shared scene (not in actor overlays).
  const stride=rec.depthMode==="whole"?Math.max(1,r-l):4;
  for(let x=l;x<r;x+=stride){
   const sw=Math.min(stride,r-x),sh=b-t;if(sh<=0)continue;
   const pixels=new Uint8ClampedArray(sw*sh*4);let n=0;
   for(let j=0;j<sh;j++)for(let k=0;k<sw;k++){
    const at=(t+j)*w+x+k;if(owner[at]!==i+1)continue;
    pixels.set(rgba.subarray(at*4,at*4+4),(j*sw+k)*4);n++;
   }
   if(!n)continue;
   const c=document.createElement("canvas");c.width=sw;c.height=sh;
   c.getContext("2d").putImageData(new ImageData(pixels,sw,sh),0,0);
   worldStripBase.set(c,{x,y:t,pixels});
   c.dataset.worldObject=rec.id;c.dataset.worldKind=rec.kind;
   c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+x/w*100+"%;top:"+t/h*100+"%;width:"+sw/w*100+"%;height:"+sh/h*100+"%;z-index:"+(depth(rec.depthMode==="whole"?rec.sortDepth:worldObjectDepth(rec,(x+sw/2)/sx))+worldMountedDepth(rec));
   fragment.append(c);parts.push(c);count+=n;
  }
  if(count){staged.push([rec,parts]);counts[rec.id]=count;}
 }
 const total=Object.values(counts).reduce((a,b)=>a+b,0);
 if((!loungeArt&&(!counts.sofa||!counts["coffee-table"]))||total!==repaired.repaired)throw Error("World object ownership incomplete");
 const chairStage=stageAuthoredChair(scene,fragment,chair,w,h,chairArt);
 counts["desk-chair"]=chairStage.chairCount;
 scene.prepend(fragment);scene.style.backgroundImage="none";
 finishAuthoredChair(scene,chairStage,chairArt);
 for(const [rec,parts] of staged){worldObjectRecords.set(rec.id,rec);worldObjectParts.set(rec.id,parts);}
 // Even empty rail components must not reintroduce old floor-shaped masks.
 for(const o of selected)if(railFamily(o)&&!worldObjectParts.has(o.name))worldObjectParts.set(o.name,[]);
 scene.dataset.worldObjects="ready";scene.dataset.worldObjectCount=String(staged.length+1);
 scene.dataset.worldObjectPixels=String(total);scene.dataset.worldObjectInventory=JSON.stringify(counts);
 silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();decodedMasks.clear();
 if(new URLSearchParams(location.search).has("worldDebug"))installWorldVisibilityToggle();
}

const railFamilies=["front-rail-left","desk-front-rail","terrace-rail","basement-front-rail"];
function railFamily(o){return railFamilies.find(n=>o.name.startsWith(n+"-"))||null;}
function independentRailObject(o){return independentRailParts.has(o.name);}
function installIndependentRailings(rgba,w,h){
 const next=new Map(),counts={};
 for(const o of occluderBounds.filter(railFamily)){
  const parts=stairForegroundStrips(o,w,h,rgba);
  if(!parts.length)continue;
  for(const p of parts){
   const c=document.createElement("canvas");c.width=p.w;c.height=p.h;
   c.getContext("2d").putImageData(new ImageData(p.pixels,p.w,p.h),0,0);p.canvas=c;
  }
  next.set(o.name,parts);
  const family=railFamily(o);
  counts[family]=(counts[family]||0)+parts.reduce((n,p)=>n+p.count,0);
 }
 // Keep every registered component out of the actor mask even when its
 // material ownership is empty. Missing wood is preferable to opaque floor.
 for(const o of occluderBounds.filter(railFamily))if(!next.has(o.name))next.set(o.name,[]);
 if(!railFamilies.every(n=>counts[n]>0))console.warn("Incomplete railing material extraction",counts);
 for(const [name,parts] of next)independentRailParts.set(name,parts);
 scene.dataset.railArtwork="independent";scene.dataset.railParts=String(next.size);scene.dataset.railPixels=JSON.stringify(counts);
 silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();decodedMasks.clear();
}
function drawIndependentRailings(layer,active,rect){
 if(!independentRailParts.size)return;
 const names=active.filter(independentRailObject).map(o=>o.name);
 let c=actorRailOverlay.get(layer);
 if(!c){c=document.createElement("canvas");c.className="rail-foreground";c.setAttribute("aria-hidden","true");layer.append(c);actorRailOverlay.set(layer,c);}
 c.dataset.rails=names.join("|");
 if(!names.length){c.hidden=true;return;}
 const w=1670,h=941,sx=w/mapWidth,sy=h/mapHeight;
 const l=Math.max(0,Math.floor(rect.left*sx)),t=Math.max(0,Math.floor(rect.top*sy)),r=Math.min(w,Math.ceil(rect.right*sx)),b=Math.min(h,Math.ceil(rect.bottom*sy));
 if(r<=l||b<=t){c.hidden=true;return;}
 const key=[l,t,r,b,draftRevisionKey(),draftMask?.editing?"preview:"+draftMask.previewRevision:"play",...names].join("|");
 c.hidden=false;if(c.dataset.key===key)return;c.dataset.key=key;
 c.width=r-l;c.height=b-t;c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+l/w*100+"%;top:"+t/h*100+"%;width:"+(r-l)/w*100+"%;height:"+(b-t)/h*100+"%;z-index:2147483645";
 const g=c.getContext("2d");g.imageSmoothingEnabled=false;
 for(const name of names)for(const p of independentRailParts.get(name)||[])
  if(p.x<r&&p.x+p.w>l&&p.y<b&&p.y+p.h>t)g.drawImage(p.canvas,p.x-l,p.y-t);
 eraseStairDraft(g,l,t,r,b);
}
function actorClipOccluders(active){return active.filter(o=>!stairLayerNames.has(o.name)&&!independentRailObject(o)&&!worldObjectParts.has(o.name));}
// Decide the full rail at the actor's foot, not at each rail pixel's x.
// Crop the redraw to the actor's bounds; do not repaint the surrounding floor.
function drawActorStairForeground(layer,active,rect){
 if(!stairLayerNames.size)return;
 const names=active.filter(o=>stairLayerNames.has(o.name)).map(o=>o.name);
 let c=actorStairOverlay.get(layer);
 if(!c){c=document.createElement("canvas");c.className="stair-foreground";c.setAttribute("aria-hidden","true");layer.append(c);actorStairOverlay.set(layer,c);}
 if(!names.length){c.hidden=true;return;}
 const sx=1670/mapWidth,sy=941/mapHeight,l=Math.max(0,Math.floor(rect.left*sx)),t=Math.max(0,Math.floor(rect.top*sy)),r=Math.min(1670,Math.ceil(rect.right*sx)),b=Math.min(941,Math.ceil(rect.bottom*sy));
 if(r<=l||b<=t){c.hidden=true;return;}
 const key=[l,t,r,b,draftRevisionKey(),draftMask?.editing?"preview:"+draftMask.previewRevision:"play",...names].join("|");c.hidden=false;
 if(c.dataset.key===key)return;c.dataset.key=key;
 c.width=r-l;c.height=b-t;c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+l/1670*100+"%;top:"+t/941*100+"%;width:"+(r-l)/1670*100+"%;height:"+(b-t)/941*100+"%;z-index:2147483646";
 const g=c.getContext("2d");g.imageSmoothingEnabled=false;
 for(const n of names)for(const p of stairForegroundParts.get(n)||[])if(p.x<r&&p.x+p.w>l&&p.y<b&&p.y+p.h>t)g.drawImage(p.canvas,p.x-l,p.y-t);
 eraseStairDraft(g,l,t,r,b);
}

 // Independent artwork from the approved isolated stair candidate. The old plate
 // is repaired only where the registered stair rails occurred; other rooms stay intact.
 // Native-art registration: the upper flight meets the tile landing at (423,311)
 // and (469,326); the bottom meets the terracotta landing at (367,390)/(413,405).
 // Horizontal tread run and vertical riser are separate projected vectors.
 const stairLayout={upper:[423,311],lower:[367,390],across:[46,15],steps:9};
 function buildIndependentStairArt(layout){
  const {upper,lower,across,steps}=layout;
  const fmt=n=>Number(n.toFixed(2)),xy=p=>p.map(fmt).join(",");
  const add=(p,q)=>[p[0]+q[0],p[1]+q[1]],mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  const polygon=(pts,fill)=>'<polygon points="'+pts.map(xy).join(" ")+'" fill="'+fill+'"/>';
  const line=(a,b,color,width=1)=>'<path d="M'+xy(a)+' L'+xy(b)+'" stroke="'+color+'" stroke-width="'+width+'" fill="none"/>';
  const floor=[],rear=[],front=[];
  const far=t=>mix(upper,lower,t),near=t=>add(far(t),across);
  const rise=5.5,run=[(lower[0]-upper[0])/steps,(lower[1]-upper[1])/steps-rise];
  const at=(a,u)=>add(a,[across[0]*u,across[1]*u]);
  // Recessed plum stone stringer, with warm coping, matches the basement wall.
  floor.push(polygon([near(0),near(1),add(near(1),[0,8]),add(near(0),[0,8])],"#514553"));
  floor.push(line(add(near(0),[0,7]),add(near(1),[0,7]),"#342e3e",1.5));
  const tops=["#d49a75","#dba180","#ce9573","#d8a07e"];
  const faces=["#a86c58","#b87860","#a56b58","#b27760"];
  for(let i=0;i<steps;i++){
   const a=far(i/steps),b=add(a,run),c=add(b,[0,rise]);
   // Side blocks have a low-lit face and a narrow stone mortar seam.
   floor.push(polygon([add(a,across),add(b,across),add(c,across),add(add(c,across),[0,7]),add(add(a,across),[0,7])],i%2?"#645363":"#71606c"));
   floor.push(line(add(add(c,across),[0,1]),add(add(c,across),[0,7]),"#443846",.75));
   // Individual tile courses: subtle shade variation and staggered grout.
   for(let j=0;j<3;j++){
    const u=j/3,v=(j+1)/3;
    floor.push(polygon([at(a,u),at(a,v),at(b,v),at(b,u)],tops[(i+j)%tops.length]));
    floor.push(polygon([at(b,u),at(b,v),at(c,v),at(c,u)],faces[(i+j)%faces.length]));
    if(j){
     floor.push(line(at(a,u),at(b,u),"#a66c56",.55));
     floor.push(line(at(b,u),at(c,u),"#865546",.7));
    }
   }
   floor.push(line(at(b,0),at(b,1),"#f2bd94",1.05));
   floor.push(line(at(c,0),at(c,1),"#744c49",.7));
   // Small tile glints run along the grain, never outside the tread.
   for(let j=0;j<3;j++){
    const p=at(mix(a,b,.36),j/3+.055),q=at(mix(a,b,.36),j/3+.19);
    floor.push(line(p,q,"#e7ad87",.65));
   }
  }
  // Keep the original upper and lower landings visible; a narrow mortar/nosing
  // seam meets the existing tile courses instead of painting a new landing slab.
  floor.push(line(far(0),near(0),"#b37d69",.8));
  floor.push(line(far(1),near(1),"#80514b",1));
  function rail(parts,edge,back){
   const base=t=>edge(t),railHeight=t=>back?21+3*t:18+11*t;
   const top=t=>add(base(t),[0,-railHeight(t)]);
   for(let i=0;i<=6;i++){
    const t=i/6,p=base(t),terminal=i===0||i===6;
    const half=terminal?3.6:1.65,hh=railHeight(t)+(terminal?(i===0?12:4):0),x=p[0],y=p[1];
    const a=[x-half,y-half*.36],b=[x+half,y+half*.36],c=[x+half,y-hh+half*.36],d=[x-half,y-hh-half*.36];
    parts.push(polygon([a,b,c,d],terminal?"#8e5d45":"#986747"));
    parts.push(polygon([b,add(b,[half*.6,-half*.38]),add(c,[half*.6,-half*.38]),c],"#594039"));
    parts.push(line(add(d,[.65,1]),add(a,[.65,-.6]),"#d3a06b",terminal?1.3:.75));
    if(terminal){
     const cap=[add(d,[-.7,-1]),add(c,[.8,-1]),add(c,[half*.8,-half*.6-2]),add(d,[half*.7,-half*.6-2])];
     parts.push(polygon(cap,"#f0c08a"));
     parts.push(line(cap[0],cap[1],"#d9a16c",1.2));
     parts.push(line(add(a,[-.55,-1.5]),add(b,[.6,-1.5]),"#d69d67",1.3));
    }
   }
   // Rich shaded handrail with a golden lit top and darker underside.
   const a=top(0),b=top(1);
   parts.push(line(add(a,[0,1]),add(b,[0,1]),"#573b35",5.2));
   parts.push(line(a,b,"#a97549",3.8));
   parts.push(line(add(a,[0,-1]),add(b,[0,-1]),"#e5b079",1.45));
   parts.push(line(add(a,[0,1.7]),add(b,[0,1.7]),"#805139",.8));
  }
  rail(rear,far,true);rail(front,near,false);
  return {floor:floor.join(""),rear:rear.join(""),front:front.join("")};
 }
 const independentStairArt=buildIndependentStairArt(stairLayout);
 let independentStairs=null;
 function stairSide(x,y){
  // Cross-flight depth uses the exact same projected axes as the artwork.
  const {upper,lower,across}=stairLayout;
  const dx=lower[0]-upper[0],dy=lower[1]-upper[1];
  const cx=upper[0]+across[0]/2,cy=upper[1]+across[1]/2;
  return (dy*(x-cx)-dx*(y-cy))/(dy*across[0]-dx*across[1]);
 }
 // Oblique stair coordinates: t follows the flight, side follows the width.
 function stairPosition(x,y){
  const {upper,lower,across}=stairLayout,dx=lower[0]-upper[0],dy=lower[1]-upper[1];
  return {t:(across[0]*(y-upper[1])-across[1]*(x-upper[0]))/(across[0]*dy-across[1]*dx),side:stairSide(x,y)};
 }
 const emptyStairTravel=()=>({point:null,direction:null,rail:null,crossed:false});
 let stairTravel=emptyStairTravel(),stairFadeTimer=null,stairFadeHold=false;
 function advanceStairTravel(state,x,y){
  const p=stairPosition(x,y),q=state.point;
  const local=p.t>=-.22&&p.t<=1.22&&Math.abs(p.side)<.85;
  let direction=local?state.direction:null,rail=null,crossed=false;
  if(q){
   const dt=p.t-q.t,ds=p.side-q.side;
   if(local&&Math.abs(dt)>.018&&Math.abs(dt)*97>Math.abs(ds)*48*.75)
    direction=dt>0?"down":"up";
   for(const edge of [-.5,.5]){
    const onFlight=p.t>=-.025&&p.t<=1.025;
    const lateral=Math.abs(ds)>.012&&Math.abs(ds)*48>Math.abs(dt)*97*.45;
    if(onFlight&&Math.abs(p.side-edge)<.105&&(lateral||state.rail===edge))rail=edge;
    if(lateral&&(q.side-edge)*(p.side-edge)<0){
     const f=(edge-q.side)/ds,t=q.t+(p.t-q.t)*f;
     if(t>=0&&t<=1)crossed=true;
    }
   }
  }
  return {point:p,direction,rail,crossed};
 }
 function stairRailVisibility(x,y,direction=null,footY=y){
  const {t,side}=stairPosition(x,y);
  // At the upper near-rail corner, a descending player enters behind
  // the rail; an ascending player exits onto the landing in front of it.
  // Rails have finite length. Extending the cross-flight half-plane beyond
  // the bottom post incorrectly paints that post over an actor on the landing.
  // The end plane is perpendicular to flight in projected stair coordinates,
  // not a horizontal screen-Y cut (the near and far post feet differ in Y).
  if(t>=1||t>=.85&&stairPosition(x,footY).t>=1-1e-6)return {showRear:false,showFront:false};
  const upperCorner=t>=-.12&&t<=.18&&side>=.32&&side<=.68;
  // Resolve the near terminal's narrow contact zone from travel history.
  // Ascending enters behind the post only once clearly on the flight;
  // descending remains behind until the foot reaches the bottom end plane.
  const lowerCorner=t>=.94&&side>=.32&&side<=.68;
  const showFront=upperCorner&&direction?direction==="down":
   lowerCorner&&direction==="up"?false:side<.5;
  return {showRear:side<-.5,showFront};
 }
 function resetStairTravel(cursor){
  if(stairFadeTimer!==null)clearTimeout(stairFadeTimer);
  stairFadeTimer=null;stairFadeHold=false;stairTravel=emptyStairTravel();
  delete cursor.dataset.stairFade;delete cursor.dataset.stairDirection;
 }
 function updateStairTravel(x,y,cursor,animate){
  if(!independentStairs){resetStairTravel(cursor);return;}
  stairTravel=advanceStairTravel(stairTravel,x,y);
  cursor.dataset.stairDirection=stairTravel.direction||"none";
  if(!animate){
   if(stairFadeTimer!==null)clearTimeout(stairFadeTimer);
   stairFadeTimer=null;stairFadeHold=false;delete cursor.dataset.stairFade;return;
  }
  // A fast pointer may jump completely across the thin rail between
  // events. Hold the fade briefly, then restore even without another move.
  if(stairTravel.crossed){
   if(stairFadeTimer!==null)clearTimeout(stairFadeTimer);
   stairFadeHold=true;
   stairFadeTimer=setTimeout(()=>{
    stairFadeTimer=null;stairFadeHold=false;
    if(stairTravel.rail===null)cursor.dataset.stairFade="clear";
   },95);
  }
  if(stairTravel.rail!==null||stairFadeHold)cursor.dataset.stairFade="active";
  else if(cursor.dataset.stairFade)cursor.dataset.stairFade="clear";
 }
 function stairArtCanvas(markup,w,h){
  const img=new Image();
  return new Promise((resolve,reject)=>{
   img.onload=()=>{const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");g.imageSmoothingEnabled=false;g.drawImage(img,0,0,w,h);resolve(c);};
   img.onerror=reject;img.src="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 835 471" preserveAspectRatio="none" shape-rendering="crispEdges">'+markup+'</svg>');
  });
 }
 async function installIndependentStairs(rgba,w,h){
  const [floor,rear,front]=await Promise.all(["floor","rear","front"].map(k=>stairArtCanvas(independentStairArt[k],w,h)));
  const sx=w/mapWidth,sy=h/mapHeight;
  const old=occluderBounds.filter(stairForegroundObject);
  const l=Math.floor(365*sx),t=Math.floor(255*sy),r=Math.ceil(482*sx),b=Math.ceil(440*sy);
  const patch=document.createElement("canvas");patch.width=w;patch.height=h;
  const g=patch.getContext("2d");g.imageSmoothingEnabled=false;
  const repair=g.createImageData(w,h),bad=new Uint8Array(w*h);
  // Only pixels owned by the old stair rail are replaced outside the new treads.
  for(let y=t;y<b;y++)for(let x=l;x<r;x++){
   const xx=(x+.5)/sx,yy=(y+.5)/sy;
   if(old.some(o=>silhouetteContains(o,xx,yy)))bad[y*w+x]=1;
  }
  for(let y=t;y<b;y++)for(let x=l;x<r;x++){
   const k=y*w+x;if(!bad[k])continue;
   let donor=-1;
   for(let d=1;d<=20&&donor<0;d++){
    for(const [dx,dy] of [[-d,0],[d,0],[0,-d],[0,d],[-d,-d],[d,-d],[-d,d],[d,d]]){
     const nx=x+dx,ny=y+dy;if(nx<l||nx>=r||ny<t||ny>=b||bad[ny*w+nx])continue;
     donor=ny*w+nx;break;
    }
   }
   if(donor>=0)repair.data.set(rgba.subarray(donor*4,donor*4+4),k*4);
  }
  g.putImageData(repair,0,0);g.drawImage(floor,0,0);g.drawImage(rear,0,0);g.drawImage(front,0,0);
  patch.id="independent-stair-base";patch.setAttribute("aria-hidden","true");
  patch.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated;z-index:2";
  // Remove only the obsolete stair-rail records, not surrounding deck/lab geometry.
  for(let i=occluderBounds.length-1;i>=0;i--)if(stairForegroundObject(occluderBounds[i]))occluderBounds.splice(i,1);
  independentStairs={rear,front,w,h};scene.prepend(patch);
  subtractReplacedStairMasks(g.getImageData(0,0,w,h).data,w,h,l,t,r,b);
  silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();decodedMasks.clear();
  scene.dataset.stairArtwork="independent";
 }
 // Existing deck/landing masks may intersect the replacement patch. Those
 // pixels now belong to its tread or independently rendered rail, not legacy art.
 function subtractReplacedStairMasks(rgba,w,h,l,t,r,b){
  const sx=w/mapWidth,sy=h/mapHeight,rows=new Map();
  for(let row=Math.floor(t/sy*2);row<Math.ceil(b/sy*2);row++){
   const py=Math.min(h-1,Math.floor((row+.5)/2*sy)),cuts=[];let start=-1;
   for(let px=l;px<=r;px++){
    const covered=px<r&&rgba[(py*w+px)*4+3]>=128;
    if(covered&&start<0)start=px;
    if(!covered&&start>=0){cuts.push([start/sx,px/sx]);start=-1;}
   }
   if(cuts.length)rows.set(row,cuts);
  }
  let trimmed=0;
  for(const o of occluderBounds){
   if(o.maxX+3<l/sx||o.minX-3>r/sx||o.maxY+3<t/sy||o.minY-3>b/sy)continue;
   const next=new Map();let changed=false;
   for(let row=Math.max(0,Math.floor((o.minY-3)*2));row<Math.min(mapHeight*2,Math.ceil((o.maxY+3)*2));row++){
    let spans=silhouetteRow(o,row).map(v=>[...v]);
    for(const [a,b] of rows.get(row)||[]){
     const out=[];
     for(const [x,y] of spans){
      if(y<=a||x>=b){out.push([x,y]);continue;}
      changed=true;if(x<a)out.push([x,a]);if(y>b)out.push([b,y]);
     }
     spans=out;
    }
    if(spans.length)next.set(row,spans);
   }
   if(changed){o.detailRows=next;o.refinedRows=null;trimmed++;}
  }
  scene.dataset.stairTrimmedMasks=String(trimmed);
 }
 function drawIndependentStairRails(layer,x,y,rect,direction=null,footY=y){
  if(!independentStairs)return;
  let c=actorStairOverlay.get(layer);
  if(!c){c=document.createElement("canvas");c.className="stair-foreground";c.setAttribute("aria-hidden","true");layer.append(c);actorStairOverlay.set(layer,c);}
  const {rear,front,w,h}=independentStairs,sx=w/mapWidth,sy=h/mapHeight;
  if(rect.right<370||rect.left>475||rect.bottom<260||rect.top>420){c.hidden=true;return;}
  const {showRear,showFront}=stairRailVisibility(x,y,direction,footY);
  if(!showRear&&!showFront){c.hidden=true;return;}
  const l=Math.max(0,Math.floor(rect.left*sx)),t=Math.max(0,Math.floor(rect.top*sy)),r=Math.min(w,Math.ceil(rect.right*sx)),b=Math.min(h,Math.ceil(rect.bottom*sy));
  if(r<=l||b<=t){c.hidden=true;return;}
  const key=[l,t,r,b,showRear,showFront,draftRevisionKey(),draftMask?.editing?"preview:"+draftMask.previewRevision:"play"].join("|");c.hidden=false;if(c.dataset.key===key)return;c.dataset.key=key;
  c.width=r-l;c.height=b-t;c.style.cssText="position:absolute;pointer-events:none;image-rendering:pixelated;left:"+l/w*100+"%;top:"+t/h*100+"%;width:"+(r-l)/w*100+"%;height:"+(b-t)/h*100+"%;z-index:2147483646";
  const g=c.getContext("2d");g.imageSmoothingEnabled=false;
  if(showRear)g.drawImage(rear,l,t,r-l,b-t,0,0,r-l,b-t);
  if(showFront)g.drawImage(front,l,t,r-l,b-t,0,0,r-l,b-t);
  eraseStairDraft(g,l,t,r,b);
 }

const actorLayers=new WeakMap(),maskCache=new Map(),rasterCache=new Map(),maskRequests=new WeakMap();
let engineGeometry=null,engineSceneModel=null,enginePlaneRenderer=null,engineSceneRenderer=null,engineActorRenderer=null,engineObjectAnimator=null;
// Explicit transparent pixels: no dependency on inline SVG fragment/luminance resolution.
function rasterActorMask(active){
 const names=active.map(o=>o.name).join("|");if(!names&&!draftEnabled())return "none";
 const key=silhouetteRevision+":"+draftRevisionKey()+names;
 if(rasterCache.has(key))return rasterCache.get(key);
 const c=document.createElement("canvas");c.width=1670;c.height=941;const g=c.getContext("2d");g.scale(c.width/mapWidth,c.height/mapHeight);
 g.fillStyle="#fff";g.fillRect(0,0,mapWidth,mapHeight);g.globalCompositeOperation="destination-out";
 for(const o of active)paintSilhouette(g,o);
 applyDraftRaster(g);
 const url='url("'+c.toDataURL("image/png")+'")';
 if(rasterCache.size>=96)rasterCache.delete(rasterCache.keys().next().value);rasterCache.set(key,url);return url;
}
// A CSS mask that has not decoded can temporarily make the entire actor invisible.
// Keep the old, decoded mask until the newest request is ready; stale requests
// may finish out of order but must never overwrite a newer selection.
const decodedMasks=new Map();
function decodedActorMask(url){
 if(decodedMasks.has(url))return decodedMasks.get(url);
 const im=new Image(),entry={image:im,decoded:false,promise:null};im.src=url.slice(5,-2);
 entry.promise=im.decode().then(()=>{entry.decoded=true;return true;},()=>false);
 if(decodedMasks.size>=96)decodedMasks.delete(decodedMasks.keys().next().value);
 decodedMasks.set(url,entry);return entry;
}
function liveActorMask(layer,active){
 const key=active.map(o=>o.name).join("|");
 const revisionKey=silhouetteRevision+":"+draftRevisionKey()+key;
 if(layer.dataset.maskKey===revisionKey&&layer.dataset.maskPending!=="error")return;
 const request={key};maskRequests.set(layer,request);layer.dataset.maskKey=revisionKey;layer.dataset.occluders=key;
 function apply(url){
  if(maskRequests.get(layer)!==request)return;
  layer.style.maskImage=url;layer.style.webkitMaskImage=url;layer.dataset.appliedMaskKey=key;layer.dataset.maskPending="false";
 }
 if(!key&&!draftEnabled()){apply("none");return;}
 const url=rasterActorMask(active),entry=decodedActorMask(url);
 if(entry.decoded){apply(url);return;}
 layer.dataset.maskPending="true";
 entry.promise.then(ok=>{
  if(maskRequests.get(layer)!==request)return;
  if(ok)apply(url);else layer.dataset.maskPending="error";
 });
}
// Player clipping is synchronous vector geometry, not a newly loaded CSS image.
// Union horizontal cross-sections at half-reference-pixel resolution (native art scale).
// The outer rectangle remains a clip even with no occluders, avoiding a compositor
// mode switch on every boundary. Adjacent row holes share exact edges.
const cursorClipCache=new Map();
function cursorClipPath(active,width,height){
 const key=silhouetteRevision+":"+width+"x"+height+":"+active.map(o=>o.name).join("|");
 if(cursorClipCache.has(key))return cursorClipCache.get(key);
 const sx=width/mapWidth,sy=height/mapHeight,fmt=n=>Number(n.toFixed(3));
 let path="M0 0H"+fmt(width)+"V"+fmt(height)+"H0Z";
 if(active.length){
  const min=Math.max(0,Math.floor((Math.min(...active.map(o=>o.minY))-3)*2));
  const max=Math.min(mapHeight*2,Math.ceil((Math.max(...active.map(o=>o.maxY))+3)*2));
  for(let row=min;row<max;row++){
   const y=(row+.5)/2,spans=[];
   for(const o of active){
    if(y<o.minY-3||y>=o.maxY+3)continue;
    for(const interval of silhouetteRow(o,row))spans.push([...interval]);
   }
   spans.sort((a,b)=>a[0]-b[0]);const merged=[];
   for(const span of spans){if(span[1]<=span[0])continue;const tail=merged[merged.length-1];if(tail&&span[0]<=tail[1])tail[1]=Math.max(tail[1],span[1]);else merged.push(span);}
   const top=fmt(row/2*sy),bottom=fmt((row+1)/2*sy);
   for(const [a,b] of merged)path+="M"+fmt(a*sx)+" "+top+"H"+fmt(b*sx)+"V"+bottom+"H"+fmt(a*sx)+"Z";
  }
 }
 const value='path(evenodd, "'+path+'")';
 if(cursorClipCache.size>=128)cursorClipCache.delete(cursorClipCache.keys().next().value);
 cursorClipCache.set(key,value);return value;
}
let draftMask=null;
// Explicit brush strokes override hard clipping, not merely the difference
// from the union. Unpainted pixels still honor original per-object depth.
function draftEnabled(){return !!(draftMask?.enabled&&draftMask.changed&&!draftMask.editing&&draftMask.correction);}
function correctionValue(data,k){return data[k+3]<128?0:data[k]>data[k+2]?1:-1;}
function draftOverrideAt(x,y){
 if(!draftEnabled()||x<0||x>=mapWidth||y<0||y>=mapHeight)return 0;
 const c=draftMask.correction,ix=Math.floor(x*c.width/mapWidth),iy=Math.floor(y*c.height/mapHeight);
 return correctionValue(c.data,(iy*c.width+ix)*4);
}
function compileDraftCorrection(strokes){
 if(!strokes.length)return null;
 const c=document.createElement("canvas");c.width=1670;c.height=941;
 const g=c.getContext("2d",{willReadFrequently:true});g.scale(c.width/mapWidth,c.height/mapHeight);
 for(const s of strokes){
  const color=s.mode==="add"?"#ff0000":"#0000ff";
  paintMaskSegment(g,"add",s.diameter,s.points[0],s.points[0],color);
  for(let i=1;i<s.points.length;i++)paintMaskSegment(g,"add",s.diameter,s.points[i-1],s.points[i],color);
 }
 const data=g.getImageData(0,0,c.width,c.height).data;
 const layer=()=>{const el=document.createElement("canvas");el.width=c.width;el.height=c.height;const ctx=el.getContext("2d");return {el,ctx,image:ctx.createImageData(c.width,c.height)};};
 const add=layer(),erase=layer();
 for(let k=0;k<data.length;k+=4){
  const v=correctionValue(data,k);if(!v)continue;
  const dest=v===1?add.image.data:erase.image.data;
  dest[k]=dest[k+1]=dest[k+2]=dest[k+3]=255;
 }
 add.ctx.putImageData(add.image,0,0);erase.ctx.putImageData(erase.image,0,0);
 return {width:c.width,height:c.height,data,add:add.el,erase:erase.el};
}
function applyDraftRaster(g){
 if(!draftEnabled())return;
 const c=draftMask.correction;
 g.save();g.setTransform(1,0,0,1,0,0);
 g.globalCompositeOperation="destination-out";g.drawImage(c.add,0,0);
 g.globalCompositeOperation="source-over";g.drawImage(c.erase,0,0);g.restore();
}
function draftRevisionKey(){return draftEnabled()?"draft:"+draftMask.revision+":" : "";}
// Separate rail redraws must obey the same explicit erase strokes as actor clips.
function eraseStairDraft(g,l,t,r,b){
 // While painting, the visible draft is newer than the compiled correction.
 if(draftMask?.editing){
  g.save();g.globalCompositeOperation="destination-in";g.drawImage(draftMask.g.canvas,l,t,r-l,b-t,0,0,r-l,b-t);g.restore();return;
 }
 if(!draftEnabled())return;
 g.save();g.globalCompositeOperation="destination-out";g.drawImage(draftMask.correction.erase,l,t,r-l,b-t,0,0,r-l,b-t);g.restore();
}
// Convert only the immediate sprite footprint to a synchronous vector clip.
// Erasing removes foreground pixels; new pixels are provisional hard occluders.
function draftClipPath(layer,g,rect,active=null,baseline=null){
 const width=layer.clientWidth,height=layer.clientHeight,c=g.canvas;
 const scaleX=c.width/mapWidth,scaleY=c.height/mapHeight;
 const l=Math.max(0,Math.floor(rect.left*scaleX)),t=Math.max(0,Math.floor(rect.top*scaleY));
 const r=Math.min(c.width,Math.ceil(rect.right*scaleX)),b=Math.min(c.height,Math.ceil(rect.bottom*scaleY));
 const fmt=n=>Number(n.toFixed(3)),sx=width/c.width,sy=height/c.height;
 let path="M0 0H"+fmt(width)+"V"+fmt(height)+"H0Z",count=0;
 if(r>l&&b>t){
  const w=r-l,h=b-t,edited=g.getImageData(l,t,w,h).data,original=baseline?baseline.getImageData(l,t,w,h).data:null;
  for(let j=0;j<h;j++){
   let start=-1;
   for(let i=0;i<=w;i++){
    const k=(j*w+i)*4+3;
    let cut=i<w&&edited[k]>=128;
    if(i<w&&active&&draftEnabled()){
     const correction=draftMask.correction,v=correctionValue(correction.data,((t+j)*c.width+l+i)*4);
     if(v!==0)cut=v===1;
     else{
      const x=(l+i+.5)/scaleX,y=(t+j+.5)/scaleY;
      cut=active.some(o=>silhouetteContains(o,x,y));
     }
    }else if(cut&&active&&original&&original[k]>=128){
     const x=(l+i+.5)/scaleX,y=(t+j+.5)/scaleY;
     cut=active.some(o=>silhouetteContains(o,x,y));
    }
    if(cut){count++;if(start<0)start=i;}
    else if(start>=0){
     const x0=fmt((l+start)*sx),x1=fmt((l+i)*sx),y0=fmt((t+j)*sy),y1=fmt((t+j+1)*sy);
     path+="M"+x0+" "+y0+"H"+x1+"V"+y1+"H"+x0+"Z";start=-1;
    }
   }
  }
 }
 layer.dataset.draftCutPixels=String(count);
 return 'path(evenodd, "'+path+'")';
}
function liveCursorClip(layer,active,rect=null){
 if(rect&&draftEnabled()){
  const key=active.map(o=>o.name).join("|");
  layer.style.clipPath=draftClipPath(layer,draftMask.g,rect,active,draftMask.baseline);
  layer.dataset.clipKey="draft";layer.dataset.occluders=key;layer.dataset.appliedMaskKey=key;layer.dataset.maskPending="false";return;
 }
 delete layer.dataset.draftCutPixels;
 const width=layer.clientWidth,height=layer.clientHeight,key=active.map(o=>o.name).join("|");
 const clip=cursorClipPath(active,width,height);
 if(layer.dataset.clipKey===silhouetteRevision+":"+width+"x"+height+":"+key)return;
 layer.style.clipPath=clip;
 layer.dataset.clipKey=silhouetteRevision+":"+width+"x"+height+":"+key;
 layer.dataset.occluders=key;layer.dataset.appliedMaskKey=key;layer.dataset.maskPending="false";
}
// Shadow receivers are independent of the cleaner's restricted navigation corridors.
// Additional polygons approximate the contiguous visible floor around traced furniture.
// Re-traced against the actual house-clean-v1.png at 835x471 (25px reference grid).
// These are floor TOP surfaces, not walls, vertical trim, or the whole island outline.
const shadowSurfaces={
 rearHall:[[221,195],[242,193],[269,188],[294,185],[319,184],[340,182],[364,174],[384,177],[398,186],[421,188],[452,199],[478,215],[486,233],[475,250],[451,266],[424,276],[410,282],[397,268],[402,252],[402,231],[374,219],[343,208],[310,203],[280,205],[250,210],[224,210]],
 loungeFloor:[[178,287],[195,273],[216,282],[242,283],[260,268],[282,256],[313,253],[342,262],[365,275],[390,276],[411,269],[435,285],[414,301],[390,315],[364,329],[339,341],[313,348],[288,354],[272,337],[245,330],[220,331],[190,323],[174,310]],
 terraceFloor:[[43,307],[67,299],[91,292],[113,285],[132,287],[158,293],[178,301],[192,312],[217,323],[242,329],[267,338],[286,349],[304,349],[305,359],[278,370],[252,380],[225,386],[197,385],[174,379],[147,371],[120,362],[95,353],[70,344],[46,334]],
 deskFloor:[[476,252],[504,245],[522,252],[547,260],[571,267],[598,269],[624,267],[651,268],[678,273],[705,276],[733,273],[760,274],[783,267],[805,260],[820,268],[820,278],[797,290],[770,301],[744,312],[718,323],[695,334],[670,342],[650,338],[625,329],[598,321],[572,314],[547,308],[522,300],[498,292],[476,283]],
 landing:[[419,268],[444,259],[467,257],[489,267],[506,277],[486,290],[467,300],[450,305],[434,299],[418,287]],
 stairFloor:[[434,292],[457,295],[470,309],[450,337],[437,358],[418,379],[404,401],[393,416],[375,408],[389,388],[405,365],[418,344],[432,320],[443,309]],
 labFloor:[[378,412],[395,411],[417,416],[438,413],[461,403],[484,394],[512,399],[539,409],[563,412],[588,419],[613,427],[634,429],[644,438],[618,447],[591,454],[566,447],[543,438],[520,447],[496,456],[471,466],[445,459],[420,447],[397,436],[378,426]],
};
// Water is an independent receiving medium, not a floor. The kitchen counter wall,
// raised greenhouse fascia and island vertical faces are never ground receivers.
const nonReceivers=[
 [[145,342],[166,333],[187,333],[211,337],[235,343],[258,350],[269,361],[250,373],[229,381],[205,382],[185,377],[165,368],[151,358]],
 [[97,205],[121,211],[150,217],[179,211],[205,205],[213,221],[198,245],[172,263],[152,255],[139,237],[113,225]],
 [[619,133],[649,142],[690,149],[733,154],[770,151],[805,144],[805,157],[773,171],[736,174],[694,166],[653,156],[619,148]],
];
// The orrery is a deliberately navigable aerial volume, not a physical floor.
// Traced conservatively within the existing Orrery interaction bounds (479,100,148,105).
const aerialReceivers={orreryAir:[[405,89],[419,65],[448,52],[479,48],[511,53],[535,68],[551,89],[553,111],[542,132],[520,150],[449,152],[425,141],[410,123],[405,107]]};
function aerialSurfaceAt(x,y){return Object.entries(aerialReceivers).find(([,poly])=>inPolygon([x,y],poly))?.[0]||null;}
function aerialReceiverAt(x,y){
 return aerialSurfaceAt(x,y)&&!nonReceivers.some(p=>inPolygon([x,y],p))&&!occluderBounds.some(o=>silhouetteContains(o,x,y))?aerialSurfaceAt(x,y):null;
}
function aerialShadowCoreFits(x,y){return [[0,0],[-3,0],[3,0],[0,-1.5],[0,1.5]].every(([dx,dy])=>!!aerialReceiverAt(x+dx,y+dy));}
function aerialShadowProjection(x,y,h){
 const surface=aerialSurfaceAt(x,y);if(!surface)return null;
 const gap=Math.max(5,Math.min(12,h*.5));
 for(let dy=gap;dy>=0;dy-=.5){
  if(aerialShadowCoreFits(x,y+dy))return {x,y:y+dy,surface,source:"air",height:dy,distance:dy};
 }
 // Permit a partially clipped soft shadow at the edge of the aerial volume.
 if(aerialReceiverAt(x,y))return {x,y,surface,source:"air",height:0,distance:0};
 return null;
}
const receiverTier={rearHall:"upper",loungeFloor:"upper",terraceFloor:"upper",deskFloor:"upper",landing:"upper",stairFloor:"stairs",labFloor:"lower"};
function floorSurfaceAt(x,y){return Object.entries(shadowSurfaces).find(([,p])=>inPolygon([x,y],p))?.[0]||null;}
function visibleReceiver(x,y){
 return !!floorSurfaceAt(x,y)&&!nonReceivers.some(p=>inPolygon([x,y],p))&&!occluderBounds.some(o=>silhouetteContains(o,x,y));
}
function projectionAllowed(surface,x,y){
 const tier=receiverTier[surface];
 // A point over the upper island cannot cast onto the basement beneath it.
 // The lower room becomes eligible only below the local front edge of the upper deck.
 if(tier==="lower"){const edge=x<430?372:x<500?340:x<650?330:315;return y>=edge;}
 if(tier==="stairs")return x>=375&&x<=475&&y>=270;
 return true;
}
function floorProjection(x,y){
 if(nonReceivers[0]&&inPolygon([x,y],nonReceivers[0]))return {x,y,height:113,supported:false,surface:null};
 for(let height=0;height<=112;height++){
  const yy=y+height;if(yy>=mapHeight)break;
  const surface=floorSurfaceAt(x,yy);
  if(surface&&projectionAllowed(surface,x,y)&&visibleReceiver(x,yy))return {x,y:yy,height,supported:true,surface};
 }
 return {x,y,height:113,supported:false,surface:null};
}
function shadowCoreFits(x,y){
 return [[0,0],[-3,0],[3,0],[0,-1.5],[0,1.5],[-2,-1],[2,-1],[-2,1],[2,1]].every(([dx,dy])=>visibleReceiver(x+dx,y+dy));
}
function shadowSegmentFits(a,b){
 const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/1.25));
 for(let i=0;i<=n;i++){const t=i/n;if(!shadowCoreFits(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t))return false;}
 return true;
}
function cursorShadowProjection(x,y){
 const result=(yy,surface,source)=>({x,y:yy,surface,source,height:yy-y,distance:yy-y});
 if(shadowCoreFits(x,y))return result(y,floorSurfaceAt(x,y),"contact");
 const none={x,y,surface:null,source:"none",height:113,distance:0};
 if(inPolygon([x,y],nonReceivers[0]))return none;
 for(let dy=1;dy<=112&&y+dy<=mapHeight;dy++){
  const yy=y+dy,surface=floorSurfaceAt(x,yy);
  if(surface&&projectionAllowed(surface,x,y)&&shadowCoreFits(x,yy))return result(yy,surface,"floor");
 }
 return none;
}
// The pointer is near the bottom of the sprite, not the ground plane.
// Reserve a visible gap below the thruster, but never push the contact
// point off a valid receiver or through furniture.
function shadowFootPoint(x,y,bodyHeight){
 const base={x,y};
 if(!shadowCoreFits(x,y))return base;
 const offset=Math.max(3,Math.min(8,bodyHeight*.28));
 for(const scale of [1,.75,.5,.25]){
  const p={x,y:y+offset*scale};
  if(shadowSegmentFits(base,p))return p;
 }
 return base;
}
let receiverMask=null;
function shadowReceiverMask(){
 if(receiverMask)return receiverMask;
 const c=document.createElement("canvas");c.width=1670;c.height=941;const g=c.getContext("2d");g.scale(c.width/mapWidth,c.height/mapHeight);
 function paint(poly){g.beginPath();g.moveTo(...poly[0]);for(let i=1;i<poly.length;i++)g.lineTo(...poly[i]);g.closePath();g.fill();}
 g.fillStyle="#fff";for(const p of [...Object.values(shadowSurfaces),...Object.values(aerialReceivers)])paint(p);
 g.globalCompositeOperation="destination-out";for(const p of nonReceivers)paint(p);for(const o of occluderBounds)paintSilhouette(g,o);
 receiverMask='url("'+c.toDataURL("image/png")+'")';return receiverMask;
}
// Screen-space visibility is not physical penetration. Rails are always
// foreground-only; plant canopies are porous, not solid collision volumes.
// Require a small interior core at the foot, never a hat/body overlap.
function phaseVolumeContains(o,x,y){
 if(isRailing(o)||!silhouetteContains(o,x,y))return false;
 if(detailKind(o)==="plant"&&y<o.minY+(o.maxY-o.minY)*.65)return false;
 return [[-1,0],[1,0],[0,-1],[0,1]].filter(([dx,dy])=>silhouetteContains(o,x+dx,y+dy)).length>=3;
}
function physicalFloorAt(x,y){
 const surface=floorSurfaceAt(x,y);
 return surface&&projectionAllowed(surface,x,y)&&!nonReceivers.some(p=>inPolygon([x,y],p))?surface:null;
}
function flightState(x,y){
 let ground=floorProjection(x,y);
 const override=draftOverrideAt(x,y);
 const overlaps=override===-1?[]:occluderBounds.filter(o=>silhouetteContains(o,x,y));
 const solids=overlaps.filter(o=>phaseVolumeContains(o,x,y));
 const phasing=override===1||solids.length>0;
 // A foreground rail can cover the foot projection on an otherwise valid
 // floor. Ground support must not depend on whether the shadow is visible.
 const plane=physicalFloorAt(x,y);
 if(!phasing&&plane&&overlaps.every(o=>isRailing(o)||detailKind(o)==="plant"))
  ground={x,y,height:0,supported:true,surface:plane};
 const anchorY=phasing?Math.min(ground.y,...solids.map(o=>contactDepth(o,x)-.5)):ground.y;
 return {ground,anchorY,phasing,hovering:!ground.supported||ground.height>7,objects:[...overlaps.map(o=>o.name),...(override===1?["painted-foreground"]:[])]};
}
// Use the sprite's projected footprint, not just the mouse point. Sample the
// actual body and hat extents at scene scale; ignore the decorative dash trail.
function cursorPresentation(x,y,w,h){
 const flight=flightState(x,y),rect={left:x-w*.46,right:x+w*.46,top:y-h*.92,bottom:y+h*.1};
 const front=cursorOccluders(x,y,flight.anchorY,rect,false);
 const names=new Set(flight.objects);let hits=0,total=0;
 for(let j=0;j<16;j++)for(let i=0;i<16;i++){
  const u=(i+.5)/16,v=(j+.5)/16;
  const body=v>.13&&v<.91&&Math.abs(u-.5)<.42;
  const hat=v<.3&&Math.abs(u-.5)<.43;
  const thruster=v>=.91&&Math.abs(u-.5)<.15;
  if(!body&&!hat&&!thruster)continue;
  total++;const p=[x+(u-.5)*w,y+(v-.9)*h];let hit=false;
  const override=draftOverrideAt(...p);
  if(override===1){names.add("painted-foreground");hit=true;}
  else if(override!==-1)for(const o of front)if(silhouetteContains(o,...p)){names.add(o.name);hit=true;}
  if(hit)hits++;
 }
 const coverage=hits/Math.max(total,1);
 // Phasing softens the player at solid intersections; hard rail masks remain active.
 // The independent cursor glint preserves the precise click location.
 const phasing=flight.phasing;
 const foot=shadowFootPoint(x,y,h),air=aerialShadowProjection(x,y,h),shadow=air||cursorShadowProjection(foot.x,foot.y);
 // Phase wins over hover on solid intersection; otherwise use actual receiver height.
 const mode=phasing?'phase':(air||!flight.ground.supported||flight.ground.height>Math.max(7,h*.35))?'hover':'normal';
 return {...flight,mode,phasing,hovering:mode==='hover',shadow,coverage,objects:[...names]};
}
// Keep raw geometry deterministic; only the visual phase entry has a dwell.
const phaseDwell=45;
function advancePhaseGate(state,rawMode,now){
 if(rawMode==="phase"){
  if(state.mode==="phase")return {since:state.since??now,release:null,mode:"phase",wait:0};
  const since=state.since??now,wait=Math.max(0,phaseDwell-(now-since));
  return {since,release:null,mode:wait>0?"hover":"phase",wait};
 }
 // A clear ground/air point must recover full opacity immediately.
 return {since:null,release:null,mode:rawMode,wait:0};
}
// Deployment requires sustained nearby physical ground; takeoff is immediate.
const wheelDwell=90;
function wheelEligible(raw,mode,h){
 const p=raw.shadow;
 return raw.mode==="normal"&&mode==="normal"&&raw.ground.supported&&p.source!=="air"&&raw.ground.height<=Math.max(7,h*.35);
}
function advanceWheelDrive(state,eligible,now,instant=false){
 if(!eligible)return {since:null,mode:"flight",wait:0};
 const since=state.since??now,wait=instant?0:Math.max(0,wheelDwell-(now-since));
 return {since,mode:wait?"flight":"roll",wait};
}
// Hand-authored, hard-edged animation cels, drawn at reference-pixel scale.
// Warm fire, amber embers, blue-grey smoke; no blurred particle textures.
const exhaustPalette={r:"#a74736",o:"#f07836",y:"#ffbf51",w:"#fff0a8",d:"#4c5264",s:"#a8aab0",l:"#e6e2db"};
const exhaustCels={
 flame:[
 ["...r...","...o...","..oy.r.","..owy..",".royyo.",".oywyo.","royyyor",".orrro."],
 [".r.....",".o..r..",".yo.o..",".yowyo.","roywyo.","royyyor",".orrr.."],
 ["....r..","..r.o..","..o.y..",".oyoyo.",".oywyo.","royyyor",".orrro."],
 ["..r....","..o....",".oy..r.",".yw.oo.","roywyo.","royyyor",".orrro."]],
 smoke:[
 ["..dd...","..sld..",".dsssd.",".dssdd.","..dd..."],
 ["..ddd..",".dslsd.","dssllsd","dsssssd",".dssdd.","..ddd.."],
 [".ddd...","dssld..","dsslsdd",".dssssd","..dddd."]],
 ember:[[".y.","ywy",".o."],[".o.","oyo",".r."]]
};
function exhaustProfile(speed){
 const v=Math.max(0,Number.isFinite(speed)?speed:0);
 // Speed is CSS pixels per millisecond: only deliberate fast swipes ignite.
 if(v<1.2)return {fire:0,spacing:Infinity,size:0};
 const fire=Math.max(.35,Math.min(1,(v-1.2)/1.6+.35));
 return {fire,spacing:5-1.5*fire,size:1+fire*1.25};
}
// Smoke is a softer, distance-sampled trail at ordinary rolling speeds.
function smokeProfile(speed){
 const v=Math.max(0,Number.isFinite(speed)?speed:0);
 if(v<.12||exhaustProfile(v).fire)return {active:false,spacing:Infinity,energy:0};
 const energy=Math.min(1,(v-.12)/.9);
 return {active:true,spacing:6-2*energy,energy};
}
function trailSamples(previous,current,spacing,carry,limit=64){
 const dx=current.x-previous.x,dy=current.y-previous.y,d=Math.hypot(dx,dy);
 if(d<.1)return {points:[],carry};
 let offset=spacing-Math.min(carry,spacing);
 if(d-offset>spacing*(limit-1))offset+=Math.floor((d-offset)/spacing-(limit-1))*spacing;
 const points=[];
 for(;offset<=d&&points.length<limit;offset+=spacing){const t=offset/d;points.push({x:previous.x+dx*t,y:previous.y+dy*t,t});}
 return {points,carry:(carry+d)%spacing};
}
function wheelTravelAngle(angle,dx,dy,radius=4.5){
 const sign=Math.abs(dx)>=Math.abs(dy)*.2?Math.sign(dx):Math.sign(dy);
 return (angle+sign*Math.hypot(dx,dy)*180/(Math.PI*radius))%360;
}
// Eight authored cel-like wheel poses. Distance selects the frame, not time,
// so stationary wheels never spin and reversing travel reverses the sequence.
function cartoonWheelPose(angle){
 const frame=Math.floor(((angle%360+360)%360)/45);
 const poses=[
  [0,1,1,0,0],[45,.86,1.17,1,-2],[90,1.24,.80,2,1.5],[135,1.08,.94,3,.75],
  [180,1,1,4,0],[225,.86,1.17,5,-2],[270,1.24,.80,6,1.5],[315,1.08,.94,7,.75]
 ];
 const [rotation,wide,tall,tread,bounce]=poses[frame];
 return {frame,rotation,wide,tall,tread,bounce};
}
// Eight screen-space travel poses. N is away (rear), S is toward (front).
// Wheel faces are perpendicular to the direction of travel in the floor plane.
// Head-on wheels show their tread edge, not a sideways circular hub.
const playerDirections=["e","se","s","sw","w","nw","n","ne"];
const playerPoses={
 e: {heading:0,   axleX:0,  axleY:-6, faceX:8, faceWidth:.33,faceVisible:1,backVisible:0,backX:0,hatX:3,hatAngle:-3,hatPinX:4,jetX:-2,shellShade:-3,wheelPerspective:1,   wheelSlant:0, hub:1,   tread:0,   leftNear:false},
 se:{heading:45,  axleX:10, axleY:-3, faceX:5, faceWidth:.72,faceVisible:1,backVisible:0,backX:0,hatX:2,hatAngle:-5,hatPinX:2,jetX:-1,shellShade:-2,wheelPerspective:.73, wheelSlant:8, hub:.8,  tread:.35,leftNear:false},
 s: {heading:90,  axleX:11, axleY:0,  faceX:0, faceWidth:1,  faceVisible:1,backVisible:0,backX:0,hatX:0,hatAngle:-9,hatPinX:0,jetX:0, shellShade:0, wheelPerspective:.52, wheelSlant:0, hub:0,   tread:1,   leftNear:null},
 sw:{heading:135, axleX:10, axleY:3,  faceX:-5,faceWidth:.72,faceVisible:1,backVisible:0,backX:0,hatX:-2,hatAngle:-13,hatPinX:-2,jetX:1,shellShade:2,wheelPerspective:.73,wheelSlant:-8,hub:.8,tread:.35,leftNear:true},
 w: {heading:180, axleX:0,  axleY:6,  faceX:-8,faceWidth:.33,faceVisible:1,backVisible:0,backX:0,hatX:-3,hatAngle:-15,hatPinX:-4,jetX:2,shellShade:3,wheelPerspective:1,  wheelSlant:0,hub:1,tread:0,leftNear:true},
 nw:{heading:-135,axleX:-10,axleY:3,  faceX:0, faceWidth:.72,faceVisible:0,backVisible:1,backX:-5,hatX:-2,hatAngle:-13,hatPinX:0,jetX:1,shellShade:2,wheelPerspective:.73,wheelSlant:8,hub:.8,tread:.35,leftNear:true},
 n: {heading:-90, axleX:-11,axleY:0,  faceX:0, faceWidth:1,  faceVisible:0,backVisible:1,backX:0,hatX:0,hatAngle:-9,hatPinX:0,jetX:0,shellShade:0,wheelPerspective:.52,wheelSlant:0,hub:0,tread:1,leftNear:null},
 ne:{heading:-45, axleX:-10,axleY:-3, faceX:0, faceWidth:.72,faceVisible:0,backVisible:1,backX:5,hatX:2,hatAngle:-5,hatPinX:0,jetX:-1,shellShade:-2,wheelPerspective:.73,wheelSlant:-8,hub:.8,tread:.35,leftNear:false}
};
function playerDirection(dx,dy,previous="s"){
 if(Math.hypot(dx,dy)<1.5)return previous;
 const a=Math.atan2(dy,dx),step=Math.PI/4;
 const prev=playerPoses[previous];
 if(prev){
  const d=a-prev.heading*Math.PI/180;
  if(Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<=step/2+Math.PI/36)return previous;
 }
 return playerDirections[(Math.round(a/step)+8)%8];
}
function actorMask(occluders,sliced=false){const entries=sliced?occluders:occluders.map(o=>({o,intervals:[[o.minX,o.maxX]]}));const key=entries.map(({o,intervals})=>o.name+":"+intervals.map(([l,r])=>l.toFixed(2)+","+r.toFixed(2)).join(";")).join("|");if(!key)return "none";if(maskCache.has(key))return maskCache.get(key);
const defs=[],cuts=[];for(let i=0;i<entries.length;i++){const {o,intervals}=entries[i],poly='<polygon points="'+o.poly.map(p=>p.join(",")).join(" ")+'" fill="black"/>';if(intervals.length===1&&intervals[0][0]===o.minX&&intervals[0][1]===o.maxX){cuts.push(poly);continue;}defs.push('<clipPath id="c'+i+'" clipPathUnits="userSpaceOnUse">'+intervals.map(([l,r])=>'<rect x="'+l.toFixed(2)+'" y="0" width="'+(r-l).toFixed(2)+'" height="'+mapHeight+'"/>').join("")+'</clipPath>');cuts.push('<g clip-path="url(#c'+i+')">'+poly+'</g>');}
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+mapWidth+' '+mapHeight+'" preserveAspectRatio="none"><defs>'+defs.join("")+'<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="'+mapWidth+'" height="'+mapHeight+'" style="mask-type:luminance"><rect width="'+mapWidth+'" height="'+mapHeight+'" fill="white"/>'+cuts.join("")+'</mask></defs><rect width="'+mapWidth+'" height="'+mapHeight+'" fill="white" mask="url(#cut)"/></svg>';
const url='url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';if(maskCache.size>=384)maskCache.delete(maskCache.keys().next().value);maskCache.set(key,url);return url;}
function resolveWorldActorDepth({element:el,x,y,contactY,width:w,height:h,support}){
let renderDepth=contactY;
if(worldObjectParts.has("sofa")&&support==="sofa")renderDepth=Math.max(contactY,...worldObjectRecords.get("sofa").profile.map(p=>p[1]))+.3;
if(worldObjectRecords.size){
 const player=el.id==="cursor-bot",footY=player?y+(el.dataset.drive==="roll"?h*.175:0):contactY;
 let passing=null,nearest=Infinity,decision=null;
 for(const rec of worldObjectRecords.values()){
  if(rec.depthMode!=="whole"||rec.mount||rec.parent||rec.id===support||worldObjectParts.get(rec.id)?.every(c=>c.hidden))continue;
  const o=occluderByName.get(rec.id);
  if(!o||x+w*.5<o.minX||x-w*.5>o.maxX||y+h*.2<o.minY||y-h>o.maxY)continue;
  const intersects=phaseVolumeContains(o,x,y)||inPolygon([x,footY],rec.footprint);
  const d=worldCompactContact(rec,x,footY,intersects);
  const distance=Math.abs(footY-worldObjectDepth(rec,x));
  if(distance<nearest){nearest=distance;decision=d;passing=player&&d.inside?rec.id:null;}
 }
 if(decision)renderDepth=decision.front?Math.max(renderDepth,decision.depth):Math.min(renderDepth,decision.depth);
 if(player){
  if(passing){el.dataset.worldFurnitureFade=passing;}
  else if(el.dataset.worldFurnitureFade){el.dataset.worldFurnitureFade="clear";}
 }
}
return {renderDepth,stairDirection:el.id==="cursor-bot"?stairTravel.direction:null};
}
function depthActor(el,percentX,percentY,groundY=null,phaseOverride=false,support=null){
 if(!engineActorRenderer)throw new Error("Renderer foundation is not ready");
 return engineActorRenderer.render({element:el,percentX,percentY,groundY,phaseOverride,support});
}
// Painter operates in canonical 835x471 reference coordinates, but exports
// the full native artwork resolution. The union is the initial foreground
// silhouette; object-specific depth/front profiles remain unchanged.
function drawPainterBaseline(g){
 g.clearRect(0,0,mapWidth,mapHeight);
 g.globalCompositeOperation="source-over";g.fillStyle="#ff4d79";
 for(const o of occluderBounds)if(!independentRailObject(o))paintSilhouette(g,o);
 // Independent rails use their extracted native alpha, exactly like the stairs.
 if(independentRailParts.size){
  const rails=document.createElement("canvas");rails.width=1670;rails.height=941;
  const rg=rails.getContext("2d");
  for(const parts of independentRailParts.values())for(const p of parts)rg.drawImage(p.canvas,p.x,p.y);
  rg.globalCompositeOperation="source-in";rg.fillStyle="#ff4d79";rg.fillRect(0,0,rails.width,rails.height);
  g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(rails,0,0,g.canvas.width,g.canvas.height);g.restore();
 }
 // The replacement stair has no old polygon records: use the exact rail alpha.
 // Do not include the tread/floor canvas, even where it overlaps the rails.
 if(independentStairs){
  const {rear,front,w,h}=independentStairs;
  const rails=document.createElement("canvas");rails.width=w;rails.height=h;
  const rg=rails.getContext("2d");rg.drawImage(rear,0,0);rg.drawImage(front,0,0);
  rg.globalCompositeOperation="source-in";rg.fillStyle="#ff4d79";rg.fillRect(0,0,w,h);
  g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(rails,0,0,g.canvas.width,g.canvas.height);g.restore();
 }
}
function paintMaskSegment(g,mode,diameter,a,b,color="#ff4d79"){
 g.save();g.globalCompositeOperation=mode==="erase"?"destination-out":"source-over";
 g.strokeStyle=g.fillStyle=color;g.lineCap="round";g.lineJoin="round";g.lineWidth=diameter;
 if(a[0]===b[0]&&a[1]===b[1]){g.beginPath();g.arc(a[0],a[1],diameter/2,0,Math.PI*2);g.fill();}
 else{g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();}
 g.restore();
}
function validPainterStroke(s){
 return s&&["add","erase"].includes(s.mode)&&Number.isFinite(s.diameter)&&s.diameter>=1&&s.diameter<=80&&Array.isArray(s.points)&&s.points.length>0&&s.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=mapWidth&&p[1]>=0&&p[1]<=mapHeight);
}
function painterBaselineId(){
 const data=JSON.stringify(occluderBounds.filter(o=>!o.extra).map(o=>[o.name,o.originalPoly||o.poly,o.originalFront||o.front]));
 let hash=2166136261;
 for(let i=0;i<data.length;i++)hash=Math.imul(hash^data.charCodeAt(i),16777619);
 // Old-layout brush strokes must never silently override the replacement stairs.
 const mode=new URLSearchParams(location.search).get("stairs");
 return (hash>>>0).toString(16)+"-rail-material-v3"+(mode==="independent"?"-independent-v3":"")+(new URLSearchParams(location.search).get("rails")==="independent"?"-rail-sprites-v1":"");
}
// Seat contact regions use the canonical scene coordinates. Middle cushion is
// derived from the native animation contour; end cushions are conservative estimates.
const sofaSeats=[
 {name:"left",dir:"se",poly:[[207,247],[219,239],[239,233],[251,238],[247,248],[229,258],[216,259]]},
 {name:"middle",dir:"se",poly:[[250.5,247],[258.5,244],[270,240.5],[281.5,239.5],[288.5,241.5],[293,245],[294.5,249],[293,252],[283.5,256.5],[273.5,261.5],[263,264.5],[255.5,263],[251.5,260]]},
 {name:"right",dir:"sw",poly:[[323,230],[335,230],[350,235],[363,239],[380,237],[393,241],[397,249],[388,257],[376,258],[361,253],[345,248],[332,244]]}
];
function deskChairSeatAt(x,y){
  if(!authoredChairRuntime||authoredChairRuntime.canvas.hidden)return null;
  const o=occluderByName.get("desk-chair");
  if(!silhouetteContains(o,x,y))return null;
  return {name:"desk-chair",x:phaseAReady?629.5:635,y:phaseAReady?251:253,groundY:277,dir:"ne",support:"desk-chair"};
 }
 function chairPointerInside(x,y){const [l,t,w,h]=authoredChairSpec.spriteRect;return x>=l-4&&x<=l+w+4&&y>=t-4&&y<=t+h+4;}
 function sofaSeatAt(x,y){
 const sofa=occluderByName.get("sofa"),p=[x,y];
 if(!inPolygon(p,sofa.poly)&&!silhouetteContains(sofa,x,y))return null;
 const props=["coffee-table","search-globe","table-mug-left","table-mug-right","sofa-side-books"];
 const blocked=(a,b)=>props.some(n=>silhouetteContains(occluderByName.get(n),a,b));
 if(blocked(x,y))return null;
 let best=null,distance=Infinity;
 for(const seat of sofaSeats){
  const xs=seat.poly.map(p=>p[0]),ys=seat.poly.map(p=>p[1]);
  for(let sy=Math.ceil(Math.min(...ys));sy<=Math.max(...ys);sy++)for(let sx=Math.ceil(Math.min(...xs));sx<=Math.max(...xs);sx++){
   const q=[sx,sy],d=(sx-x)**2+(sy-y)**2;
   if(d>=distance||!inPolygon(q,seat.poly)||!inPolygon(q,sofa.poly)||seat.poly.some((v,i)=>pointSegmentDistance(q,v,seat.poly[(i+1)%seat.poly.length])<3)||blocked(sx,sy))continue;
   distance=d;best={x:sx,y:sy,dir:seat.dir,name:seat.name};
  }
 }
 return best;
}
function sofaPointerInside(x,y){
 const p=[x,y],poly=occluderByName.get("sofa").poly;
 return inPolygon(p,poly)||poly.some((v,i)=>pointSegmentDistance(p,v,poly[(i+1)%poly.length])<=3);
}
function seatMotion(from,to,t,lift){const u=Math.max(0,Math.min(1,t)),q=u*u*(3-2*u);return [from[0]+(to[0]-from[0])*q,from[1]+(to[1]-from[1])*q-Math.sin(Math.PI*q)*lift];}
function referencePoint(scene,x,y){const r=scene.getBoundingClientRect();return [(x-r.left)/r.width*mapWidth,(y-r.top)/r.height*mapHeight];}
function installGeometryDebug(scene){if(!new URLSearchParams(location.search).has("geometry"))return;const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 835 471");svg.setAttribute("class","geometry-debug");svg.setAttribute("aria-hidden","true");function add(tag,attrs){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);svg.append(el);return el;}for(const poly of Object.values(shadowSurfaces))add("polygon",{points:poly.map(p=>p.join(",")).join(" "),fill:"#4aa5ff18",stroke:"#75b8ff","stroke-width":.45});for(const poly of Object.values(aerialReceivers))add("polygon",{points:poly.map(p=>p.join(",")).join(" "),fill:"#bd94ff25",stroke:"#bd94ff","stroke-width":.7});for(const poly of Object.values(floorZones))add("polygon",{points:poly.map(p=>p.join(",")).join(" "),fill:"#35e59930",stroke:"#35e599","stroke-width":.7});for(const [name,base,poly] of foregroundMasks)add("polygon",{points:poly.map(p=>p.join(",")).join(" "),fill:"#ffb24a18",stroke:"#ffb24a","stroke-width":.5});for(const poly of blockedFootprints)add("polygon",{points:poly.map(p=>p.join(",")).join(" "),fill:"#ff536733",stroke:"#ff5367","stroke-width":.8});for(const [name,line] of Object.entries(frontProfiles)){const profile=add("polyline",{points:line.map(p=>p.join(",")).join(" "),fill:"none",stroke:"#ff69c9","stroke-width":.7});const label=document.createElementNS(ns,"title");label.textContent=name;profile.append(label);}for(const [a,b] of edges)add("line",{x1:mapPoints[a][0],y1:mapPoints[a][1],x2:mapPoints[b][0],y2:mapPoints[b][1],stroke:"#fff","stroke-width":.8});for(const [name,[x,y]] of Object.entries(mapPoints)){add("circle",{cx:x,cy:y,r:1.7,fill:"#fff"});add("text",{x:x+3,y:y-3,fill:"#fff","font-size":6,stroke:"#122030","stroke-width":.7,"paint-order":"stroke"}).textContent=name;}scene.append(svg);}
const spots=[["Search globe",38,54,"lounge","Search the web, or launch a favorite site from the menu.","search"],["Sofa",35,49,"lounge","A good place to take a break. Orbit: Recharge time!"],["Kitchen",20,35,"portal","The kitchen is reserved for our future chef robot."],["Portal",34,32,"portal","Pick a destination from the quick links. No teleportation license required.","links"],["Telescope",50,35,"observatory","A little reminder that there is always more to discover."],["Antenna dish",35.3,4.9,"observatory","Scanning the sky."],["Orrery",57,21,"observatory","A miniature solar system, with a slowly changing light around its central assembly."],["Greenhouse",83,28,"desk","Sprout's future garden. Watch the leaves sway."],["Workstation",76,49,"desk","This is where the projects live. Browse Nate's GitHub for now.","projects"],["Koi pond",24,77,"terrace","Orbit: The fish are currently very good at being fish."],["Stairs",50,72,"landing","Head down to the experimental basement.","basement"],["Lab reactor",63,80,"lab","Experimental systems live down here. No touching the big glowing thing. Actually, you just did."],["Workbench",73,86,"lab","Future home of prototypes and tiny maintenance robots."]];
for(const spot of spots){const [x,y]=objectMap[spot[0]];spot[1]=x/mapWidth*100;spot[2]=y/mapHeight*100;}
function route(points,edges,start,end){if(engineGeometry)return engineGeometry.routeGraph(points,edges,start,end);if(!points[start]||!points[end])return null;const q=[[start]],seen=new Set([start]);while(q.length){const p=q.shift(),n=p[p.length-1];if(n===end)return p.slice(1);for(const e of edges){const other=e[0]===n?e[1]:e[1]===n?e[0]:null;if(other&&!seen.has(other)){seen.add(other);q.push([...p,other]);}}}return null;}
function makeCleaner(points, edges, route) {
  const jobs=["desk","hall","sofaRear","lounge","landing"];
  const state={at:"landing",pos:[...points.landing],phase:"dock",remaining:4,index:0,queue:[],dest:null};
  function arrive(){state.phase=state.at==="landing"?"dock":"clean";state.remaining=state.phase==="dock"?4:2;state.index=(state.index+1)%jobs.length;}
  function advance(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    if(state.phase!=="roll"){
      state.remaining=Math.max(0,state.remaining-dt);
      if(state.remaining>0)return;
      const target=jobs[state.index],path=route(points,edges,state.at,target);
      if(path===null){state.remaining=4;return;}
      state.queue=path;state.phase="roll";
      if(!state.queue.length){arrive();return;}
    }
    if(!state.dest)state.dest=state.queue.shift();
    const p=points[state.dest],dx=p[0]-state.pos[0],dy=p[1]-state.pos[1],d=Math.hypot(dx,dy),step=5*dt;
    if(d<=step){state.pos=[...p];state.at=state.dest;state.dest=null;if(!state.queue.length)arrive();}
    else if(d){state.pos[0]+=dx/d*step;state.pos[1]+=dy/d*step;}
  }
  return {state,advance};
}
function makeVisitor(points,edges,route){
  const state={at:"portal",pos:[...points.portal],dest:null,queue:[],target:null,heading:180};
  function go(target,instant=false){
    if(!Object.hasOwn(points,target))return false;
    const path=route(points,edges,state.dest||state.at,target);
    if(path===null)return false;
    state.target=target;
    if(instant){state.at=target;state.pos=[...points[target]];state.dest=null;state.queue=[];}
    else state.queue=path;
    return true;
  }
  function advance(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    if(!state.dest&&state.queue.length)state.dest=state.queue.shift();
    if(!state.dest)return;
    const p=points[state.dest],dx=p[0]-state.pos[0],dy=p[1]-state.pos[1],d=Math.hypot(dx,dy),step=28*dt;
    if(d>0)state.heading=Math.atan2(-dy*941/1670,-dx)*180/Math.PI;
    if(d<=step){state.pos=[...p];state.at=state.dest;state.dest=null;}
    else{state.pos[0]+=dx/d*step;state.pos[1]+=dy/d*step;}
  }
  return {state,go,advance};
}
(async function boot(){
if(document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),scene=$("scene"),robot=$("orbit"),frame=$("orbit-image"),dialog=$("dialogue"),line=$("line"),pause=$("pause"),reduce=matchMedia("(prefers-reduced-motion: reduce)");
const hud=$("hud"),world=$("world-view");
const [geometryModule,sceneModule,planeModule,sceneRendererModule,actorRendererModule,animationModule]=await Promise.all([
 import("./core/geometry.mjs"),
 import("./scene/scene-model.mjs"),
 import("./render/plane-renderer.mjs"),
 import("./render/scene-renderer.mjs"),
 import("./render/actor-renderer.mjs"),
 import("./animation/object-animator.mjs")
]);
engineGeometry=geometryModule;
const animatedObjects=spots.map(s=>({id:s[0],room:s[3],interaction:s[5]||"dialogue",animation:{
 idle:"calm-authored-idle",reaction:"contextual-click-reaction",reducedMotion:animationModule.AnimationPolicy.STATIC_WHEN_REDUCED
}}));
engineSceneModel=sceneModule.createSceneModel({width:mapWidth,height:mapHeight,points:mapPoints,edges,floors:floorZones,footprints:blockedFootprints,occluders:occluderBounds,objects:animatedObjects});
enginePlaneRenderer=new planeModule.PlaneRenderer(scene);
enginePlaneRenderer.registerAll(engineSceneModel.planes);
engineSceneRenderer=new sceneRendererModule.SceneRenderer({sceneElement:scene,mapWidth,mapHeight,planeRenderer:enginePlaneRenderer,depth,actorLayers});
engineActorRenderer=new actorRendererModule.ActorRenderer({
 sceneRenderer:engineSceneRenderer,
 resolveWorldDepth:resolveWorldActorDepth,
 selectOccluders:({element,x,y,contactY,rect,phaseOverride,support})=>element.id==="cursor-bot"?cursorOccluders(x,y,contactY,rect,phaseOverride).filter(o=>o.name!==support):contactOccluders(x,contactY,rect),
 filterClipOccluders:actorClipOccluders,
 applyCursorClip:liveCursorClip,
 applyActorMask:liveActorMask,
 drawRailings:drawIndependentRailings,
 drawStairs:drawIndependentStairRails,
 drawLegacyStairs:drawActorStairForeground,
 stairsEnabled:()=>!!independentStairs
});
engineObjectAnimator=new animationModule.ObjectAnimator({reducedMotion:reduce,onTrigger:(definition,spot)=>{
 if(definition.id==="Antenna dish"){if(moving()&&antennaScanAt===null)antennaScanAt=ambientElapsed;return;}
 animateObject(spot);
}});
engineObjectAnimator.registerAll(engineSceneModel.objects);
scene.dataset.engineLayers="modular";
scene.dataset.enginePlanes=String(engineSceneModel.planes.length);
scene.dataset.animatedObjects=String(engineSceneModel.objects.length);
const viewParams=new URLSearchParams(location.search),fullView=viewParams.get("view")==="full";
if(fullView){
 document.querySelector("main").dataset.view="full";
 $("world-hint").textContent="Whole house · Move your mouse to fly · Click objects to interact";
 world.setAttribute("aria-label","Explore the whole house");
}
const nextView=new URL(location.href);
if(fullView)nextView.searchParams.delete("view");else nextView.searchParams.set("view","full");
$("view-toggle").href=nextView.href;
$("view-toggle").textContent=fullView?"Immersive / pan view":"Fit whole house";
function centerWorld(){world.scrollLeft=Math.max(0,(scene.offsetWidth-world.clientWidth)/2);world.scrollTop=Math.max(0,(scene.offsetHeight-world.clientHeight)/2);}
centerWorld();installGeometryDebug(scene);
$("hud").addEventListener("toggle",()=>{if(hud.open)interact();});
const prefix="assets/characters/orbit/frames/",idle=["idle-01","idle-02","idle-03","idle-04"],all=[...idle,"joyful","curious","talking"],frameImages=new Map();
let requestedFrame="idle-01";
for(const name of all){
 const i=new Image(),entry={image:i,decoded:false,promise:null};i.src=prefix+name+".png";
 entry.promise=i.decode().then(()=>{entry.decoded=true;return true;},()=>false);frameImages.set(name,entry);
}
const dusty=$("dusty"),cleaner=makeCleaner(points,edges,route);let dustyReaction=0;
function renderCleaner(){const s=cleaner.state;dusty.style.left=s.pos[0]+"%";dusty.style.top=s.pos[1]+"%";depthActor(dusty,s.pos[0],s.pos[1]);dusty.dataset.phase=s.phase;dusty.dataset.react=String(dustyReaction>0);}
const visitor=makeVisitor(points,edges,route),avatar=$("visitor"),visitorSelect=$("visitor-select"),visitorStatus=$("visitor-status");
const root=document.querySelector("main"),cursor=avatar.cloneNode(true);
cursor.id="cursor-bot";cursor.removeAttribute("title");cursor.hidden=true;cursor.dataset.drive="flight";
for(const side of ["left","right"]){
 const pod=document.createElement("span");pod.className="bot-wheel bot-wheel-"+side;pod.setAttribute("aria-hidden","true");
 const tire=document.createElement("span");tire.className="bot-tire";
 const hub=document.createElement("span");hub.className="bot-hub";tire.append(hub);pod.append(tire);cursor.prepend(pod);
}
const backPanel=document.createElement("span");backPanel.className="bot-back";backPanel.setAttribute("aria-hidden","true");cursor.append(backPanel);
scene.append(cursor);const shadow=document.createElement("span");shadow.id="cursor-shadow";shadow.hidden=true;shadow.setAttribute("aria-hidden","true");const shadowLayer=document.createElement("span");shadowLayer.id="cursor-shadow-layer";shadowLayer.setAttribute("aria-hidden","true");shadowLayer.style.maskImage=shadowReceiverMask();shadowLayer.style.webkitMaskImage=shadowReceiverMask();shadowLayer.append(shadow);scene.prepend(shadowLayer);let shadowDebug=null;if(new URLSearchParams(location.search).has("shadow")||new URLSearchParams(location.search).has("states")){
 const overlay=document.createElement("span");overlay.id="receiver-debug";overlay.style.maskImage=shadowReceiverMask();scene.append(overlay);
 const ray=document.createElement("span");ray.id="receiver-ray";ray.hidden=true;scene.append(ray);
 const label=document.createElement("span");label.id="receiver-label";label.textContent="Move pointer to inspect floor projection";root.append(label);shadowDebug={ray,label};
}const glint=document.createElement("span");glint.id="cursor-glint";glint.hidden=true;glint.setAttribute("aria-hidden","true");root.append(glint);
let pointerLast=null,trailTimer=null,phaseTimer=null,phaseGate={since:null,mode:"normal",wait:0},wheelDrive={since:null,mode:"flight",wait:0},wheelAngle=0,facingDir='s',facingPoint=null;
function installStateMap(){
 if(!new URLSearchParams(location.search).has("states"))return;
 const c=document.createElement("canvas");c.id="state-map";c.width=Math.ceil(mapWidth/6);c.height=Math.ceil(mapHeight/6);scene.append(c);
 const g=c.getContext("2d"),r=scene.getBoundingClientRect(),w=40*mapWidth/r.width,h=40*mapHeight/r.height;
 const colors={normal:"#36d99b65",hover:"#509bff65",phase:"#ee6dce70"};
 const counts={normal:0,hover:0,phase:0,unsupported:0};
 for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
  const f=cursorPresentation(Math.min(mapWidth,i*6+3),Math.min(mapHeight,j*6+3),w,h);
  counts[f.mode]++;if(!f.shadow.surface)counts.unsupported++;
  g.fillStyle=colors[f.mode];g.fillRect(i,j,1,1);
 }
 const label=document.createElement("span");label.id="state-key";label.textContent="Green: normal · Blue: hover · Pink: phase · No receiver: "+counts.unsupported;root.append(label);
 c.dataset.counts=JSON.stringify(counts);
}
installStateMap();
const exhaustCanvas=document.createElement("canvas");exhaustCanvas.id="ground-exhaust";exhaustCanvas.width=mapWidth;exhaustCanvas.height=mapHeight;exhaustCanvas.hidden=true;exhaustCanvas.setAttribute("aria-hidden","true");
const exhaustLayer=document.createElement("div");exhaustLayer.id="ground-exhaust-layer";exhaustLayer.setAttribute("aria-hidden","true");exhaustLayer.style.maskImage=shadowReceiverMask();exhaustLayer.style.webkitMaskImage=shadowReceiverMask();exhaustLayer.append(exhaustCanvas);scene.append(exhaustLayer);
const smokeCanvas=document.createElement("canvas");smokeCanvas.id="smoke-exhaust";smokeCanvas.width=mapWidth;smokeCanvas.height=mapHeight;smokeCanvas.hidden=true;smokeCanvas.setAttribute("aria-hidden","true");scene.append(smokeCanvas);
const exhaustG=exhaustCanvas.getContext("2d"),smokeG=smokeCanvas.getContext("2d");
const exhaustParticles=[],smokeParticles=[];let exhaustAnchor=null,exhaustCarry=0,exhaustLastDraw=0,exhaustSerial=0,smokeAnchor=null,smokeCarry=0,exhaustRaf=null;
function resetFireAnchor(){exhaustAnchor=null;exhaustCarry=0;}
function resetSmokeAnchor(){smokeAnchor=null;smokeCarry=0;}
function resetExhaustAnchor(){resetFireAnchor();resetSmokeAnchor();}
function clearGroundExhaust(){if(exhaustRaf!==null)cancelAnimationFrame(exhaustRaf);exhaustRaf=null;resetExhaustAnchor();exhaustParticles.length=0;smokeParticles.length=0;exhaustG.clearRect(0,0,mapWidth,mapHeight);smokeG.clearRect(0,0,mapWidth,mapHeight);exhaustCanvas.hidden=true;smokeCanvas.hidden=true;exhaustCanvas.dataset.count="0";smokeCanvas.dataset.count="0";}
function addExhaustParticle(x,y,profile,now){
 if(!shadowCoreFits(x,y))return;
 const serial=exhaustSerial++;
 // Every distance sample contributes a flame: no random holes in the line.
 // Restore the original speed-dependent sprite scale, but keep the trail bounded.
 exhaustParticles.push({x,y,born:now,life:430+profile.fire*180,scale:Math.round(profile.size),kind:"flame",seed:serial%12,drift:0});
 if(exhaustParticles.length>80)exhaustParticles.splice(0,exhaustParticles.length-80);
 exhaustCanvas.hidden=false;requestExhaustFrame();
}
function addSmokeParticle(x,y,profile,now){
 if(!shadowCoreFits(x,y))return;
 const serial=exhaustSerial++;
 smokeParticles.push({x,y,born:now,life:480+profile.energy*180,scale:1,kind:"smoke",seed:serial%12,drift:(serial%5-2)*1.4,energy:profile.energy});
 if(smokeParticles.length>64)smokeParticles.splice(0,smokeParticles.length-64);
 smokeCanvas.hidden=false;requestExhaustFrame();
}
function emitGroundExhaust(e,presentation){
 if(!pointerLast||!moving()||seatState||root.dataset.maskEditor==="true"){resetExhaustAnchor();return;}
 if(cursor.dataset.drive!=="roll"||presentation?.mode!=="normal"){resetExhaustAnchor();return;}
 const dx=e.clientX-pointerLast.x,dy=e.clientY-pointerLast.y,dt=Math.max(8,e.timeStamp-pointerLast.t),distance=Math.hypot(dx,dy),speed=distance/dt,now=performance.now();
 const p=presentation?.shadow;
 if(!p?.surface||p.source==="air"||presentation.phasing||p.height>19||!shadowCoreFits(p.x,p.y)){resetExhaustAnchor();return;}
 const current={x:p.x,y:p.y,surface:p.surface},profile=exhaustProfile(speed),smoke=smokeProfile(speed);
 // Each effect has its own path history. Never bridge across a speed change,
 // an unsupported surface, or a takeoff.
 if(distance<.25){resetExhaustAnchor();return;}
 if(smoke.active){
  resetFireAnchor();
  const previous=smokeAnchor;smokeAnchor=current;
  if(!previous||previous.surface!==current.surface||!shadowSegmentFits(previous,current)){smokeCarry=0;addSmokeParticle(current.x,current.y,smoke,now);return;}
  const samples=trailSamples(previous,current,smoke.spacing,smokeCarry,48);
  smokeCarry=samples.carry;
  for(const q of samples.points)addSmokeParticle(q.x,q.y,smoke,now);
  return;
 }
 resetSmokeAnchor();
 if(!profile.fire){resetFireAnchor();return;}
 const previous=exhaustAnchor;exhaustAnchor=current;
 if(!previous||previous.surface!==current.surface||!shadowSegmentFits(previous,current)){exhaustCarry=0;addExhaustParticle(current.x,current.y,profile,now);return;}
 const samples=trailSamples(previous,current,profile.spacing,exhaustCarry);
 exhaustCarry=samples.carry;
 for(const q of samples.points)addExhaustParticle(q.x,q.y,profile,now);
}
function drawExhaustCel(g,cel,x,y,scale,alpha){
 g.globalAlpha=alpha;const left=Math.round(x-cel[0].length*scale/2),top=Math.round(y-cel.length*scale);
 for(let j=0;j<cel.length;j++)for(let i=0;i<cel[j].length;i++){const color=exhaustPalette[cel[j][i]];if(!color)continue;g.fillStyle=color;g.fillRect(left+i*scale,top+j*scale,scale,scale);}
}
function requestExhaustFrame(){
 if(exhaustRaf!==null)return;
 exhaustRaf=requestAnimationFrame(function frame(t){
  exhaustRaf=null;
  if(!moving()){clearGroundExhaust();return;}
  updateGroundExhaust(t);
  if(exhaustParticles.length||smokeParticles.length)requestExhaustFrame();
 });
}
function updateGroundExhaust(now){
 if(!exhaustParticles.length&&!smokeParticles.length&&exhaustCanvas.hidden&&smokeCanvas.hidden)return;
 if(now-exhaustLastDraw<1000/30)return;exhaustLastDraw=now;
 exhaustG.clearRect(0,0,mapWidth,mapHeight);smokeG.clearRect(0,0,mapWidth,mapHeight);
 let fireCount=0,smokeCount=0;
 for(const particles of [exhaustParticles,smokeParticles]){
  for(let i=particles.length-1;i>=0;i--){
   const p=particles[i],age=Math.max(0,(now-p.born)/p.life);
   if(age>=1){particles.splice(i,1);continue;}
   const kind=p.kind,cels=exhaustCels[kind],elapsed=Math.max(0,now-p.born);
   const frame=kind==="smoke"?Math.min(cels.length-1,Math.floor(age*cels.length)):(Math.floor(elapsed/58)+p.seed)%cels.length;
   const rise=kind==="flame"?0:kind==="smoke"?2*age+7*age*age:7*age;
   const scale=kind==="smoke"?(age>.65?2:1):kind==="ember"?1:p.scale;
   const g=kind==="smoke"?smokeG:exhaustG;if(kind==="smoke")smokeCount++;else fireCount++;
   const flicker=.88+.12*Math.sin(elapsed/32+p.seed*2.4);
   const alpha=kind==="smoke"?(.28+.14*p.energy)*Math.min(1,age*9)*(1-age):kind==="flame"?.95*flicker*Math.min(1,(1-age)/.32):Math.min(1,(1-age)*2.2);
   drawExhaustCel(g,cels[frame],p.x+(kind==="flame"?0:p.drift*age),p.y-rise,scale,alpha);
  }
 }
 // Keep the foreground smoke from painting directly over the moving robot.
 if(smokeCount&&!cursor.hidden){
  const worldRect=scene.getBoundingClientRect(),bot=cursor.getBoundingClientRect();
  const sx=mapWidth/worldRect.width,sy=mapHeight/worldRect.height;
  smokeG.clearRect((bot.left-worldRect.left)*sx,(bot.top-worldRect.top)*sy,bot.width*sx,bot.height*sy);
 }
 exhaustG.globalAlpha=1;smokeG.globalAlpha=1;exhaustCanvas.dataset.count=String(fireCount);smokeCanvas.dataset.count=String(smokeCount);exhaustCanvas.hidden=fireCount===0;smokeCanvas.hidden=smokeCount===0;
}
function resetShadow(){shadow.hidden=true;}
function setShadowTarget(x,y,f){
 const r=scene.getBoundingClientRect(),p=f.shadow;
 const distance=Math.max(0,p.y-y),width=cursor.offsetWidth*.88*(1+Math.min(distance,112)/190);
 // One shadow, no historical positions, no timers, no CSS or JS interpolation.
 shadow.style.left=p.x/mapWidth*100+"%";shadow.style.top=p.y/mapHeight*100+"%";
 shadow.style.width=width+"px";shadow.style.height=width*.40+"px";
 shadow.style.opacity=String(p.source==="air"?(f.mode==="phase"?.29:.52):f.mode==="phase"?Math.max(.22,.46-distance/260):Math.max(.32,.78-distance/260));shadow.hidden=!p.surface;
 shadowLayer.dataset.surface=p.surface||"none";shadowLayer.dataset.height=String(p.surface?distance:113);shadowLayer.dataset.source=p.source;
 shadowLayer.dataset.renderX=p.x.toFixed(3);shadowLayer.dataset.renderY=p.y.toFixed(3);shadowLayer.dataset.layers=p.surface?"1":"0";shadowLayer.dataset.mode=f.mode;
 if(shadowDebug){
  const dx=(p.x-x)*r.width/mapWidth,dy=(p.y-y)*r.height/mapHeight;
  shadowDebug.label.textContent=f.mode+(cursor.dataset.rawMode!==f.mode?" (phase transition)":"")+" · "+(p.surface||"no ground")+" · "+(p.surface?distance.toFixed(1)+"px":"unsupported")+" · "+f.objects.join(", ");
  shadowDebug.ray.hidden=!p.surface;shadowDebug.ray.style.left=x/mapWidth*100+"%";shadowDebug.ray.style.top=y/mapHeight*100+"%";
  shadowDebug.ray.style.width=Math.hypot(dx,dy)+"px";shadowDebug.ray.style.height="1px";shadowDebug.ray.style.transformOrigin="0 50%";shadowDebug.ray.style.transform="rotate("+Math.atan2(dy,dx)+"rad)";
 }
}
function applyPlayerFacing(dir){
 const f=playerPoses[dir];facingDir=dir;
 cursor.dataset.dir=dir;cursor.dataset.heading=String(f.heading);
 const props={"--axle-x":f.axleX+"px","--axle-y":f.axleY+"px","--face-x":f.faceX+"px","--face-width":f.faceWidth,"--face-visible":f.faceVisible,"--back-visible":f.backVisible,"--back-x":f.backX+"px","--hat-x":f.hatX+"px","--hat-angle":f.hatAngle+"deg","--hat-pin-x":f.hatPinX+"px","--jet-x":f.jetX+"px","--shell-shade":f.shellShade+"px","--wheel-perspective":f.wheelPerspective,"--wheel-slant":f.wheelSlant+"deg","--hub-visible":f.hub,"--tread-visible":f.tread,"--left-wheel-z":f.leftNear===false?0:2,"--right-wheel-z":f.leftNear===true?0:2,"--left-wheel-scale":f.leftNear===false?.84:1,"--right-wheel-scale":f.leftNear===true?.84:1};
 for(const [key,value] of Object.entries(props))cursor.style.setProperty(key,String(value));
}
applyPlayerFacing("s");
function clearTrail(){if(trailTimer!==null){clearTimeout(trailTimer);trailTimer=null;}cursor.dataset.dashing="false";cursor.style.setProperty("--wheel-suspension","0px");for(const key of ["--tire-wide","--tire-tall","--body-wide","--body-tall"])cursor.style.setProperty(key,"1");cursor.style.setProperty("--wheel-contact",".4");}
function hideCursor(){resetWorldRailTravel();resetStairTravel(cursor);clearGroundExhaust();clearSeat();if(phaseTimer!==null)clearTimeout(phaseTimer);phaseTimer=null;phaseGate={since:null,mode:"normal",wait:0};wheelDrive={since:null,mode:"flight",wait:0};wheelAngle=0;facingPoint=null;cursor.dataset.drive="flight";delete cursor.dataset.driveAnim;cursor.dataset.wheelFrame="0";cursor.style.setProperty("--wheel-turn","0deg");cursor.style.setProperty("--wheel-pose","0deg");cursor.style.setProperty("--tire-wide","1");cursor.style.setProperty("--tire-tall","1");cursor.style.setProperty("--tread-y","0px");scene.classList.remove("cursor-active");cursor.hidden=true;resetShadow();if(shadowDebug)shadowDebug.ray.hidden=true;cursor.dataset.phasing="false";glint.hidden=true;pointerLast=null;cursor.dataset.pressed="false";cursor.dataset.hover="false";clearTrail();}
function useDestinationMode(){delete root.dataset.input;hideCursor();}
function syncCursor(){cursor.dataset.animate=String(moving());if(!moving()){clearTrail();resetWorldRailTravel();resetStairTravel(cursor);}if(seatState)scheduleSeat();}
let seatState=null,seatRaf=null;
function clearSeat(){
 if(seatRaf!==null)cancelAnimationFrame(seatRaf);seatRaf=null;if(seatState?.target.support==="desk-chair")setChairFrame(0);seatState=null;delete cursor.dataset.seat;delete cursor.dataset.seatName;delete scene.dataset.playerSeat;
}
function setSeatPhase(phase){
 seatState.phase=phase;cursor.dataset.seat=phase;scene.dataset.playerSeat=phase;cursor.dataset.seatName=seatState.target.name;
}
function renderSeat(now=performance.now()){
 if(!seatState)return;
 const s=seatState,p=s.pointer,target=s.target,isChair=target.support==="desk-chair",duration=s.phase==="exit"?220:s.phase==="spin"?1600:390,t=moving()?Math.min(1,Math.max(0,(now-s.start)/duration)):1;
 if(s.phase==="exit"&&t>=1){clearSeat();phaseGate={since:null,mode:"normal",wait:0};wheelDrive={since:null,mode:"flight",wait:0};facingPoint=[p.x,p.y];positionCursor(p.x,p.y);return;}
 if(s.phase==="enter"&&t>=1){if(isChair&&authoredChairRuntime.animated&&moving()){s.start=now;setSeatPhase("spin");}else setSeatPhase("seated");}
 if(s.phase==="spin"&&duration===1600&&t>=1){
   setSeatPhase("seated");
   // A pointer moved away during the spin should not require another move
   // after the full revolution to release the robot.
   if(!chairPointerInside(...referencePoint(scene,p.x,p.y))){
    setChairFrame(0);applyPlayerFacing(chairSeatDirections[0]);
    s.from=[target.x,target.y];s.start=now;setSeatPhase("exit");
    return renderSeat(now);
   }
  }
 const frame=isChair&&s.phase==="spin"?chairSpinFrame(duration===1600?t:0):0;
 if(isChair){setChairFrame(frame);if(s.phase!=="exit")applyPlayerFacing(chairSeatDirections[frame]);}
 const chairAnchor=[630+chairSeatOffsets[frame],target.y];
 const point=s.phase==="seated"||s.phase==="spin"?(isChair?chairAnchor:[target.x,target.y]):seatMotion(s.from,s.phase==="exit"?referencePoint(scene,p.x,p.y):[target.x,target.y],t,s.phase==="exit"?9:14);
 s.visual=point;cursor.style.left=point[0]/mapWidth*100+"%";cursor.style.top=point[1]/mapHeight*100+"%";
 cursor.dataset.phasing="false";cursor.dataset.rawMode="seat";cursor.dataset.mode="seat";cursor.dataset.flight="seat";cursor.dataset.drive="flight";delete cursor.dataset.driveAnim;cursor.dataset.pressed="false";
 clearTrail();resetShadow();if(shadowDebug)shadowDebug.ray.hidden=true;
 shadowLayer.dataset.surface="none";shadowLayer.dataset.layers="0";shadowLayer.dataset.mode="seat";
 depthActor(cursor,point[0]/mapWidth*100,point[1]/mapHeight*100,isChair?target.groundY:target.y,false,target.support||"sofa");
 if(isChair&&s.phase!=="exit"){
  const chairZ=Number(authoredChairRuntime.canvas.style.zIndex),layer=actorLayers.get(cursor);
  const z=chairZ+((s.phase==="spin"||s.phase==="seated")&&(frame<=1||frame>=13)?-1:1);
  if(layer)layer.style.zIndex=String(z);cursor.style.zIndex=String(z);
 }
 glint.style.left=p.x+"px";glint.style.top=p.y+"px";glint.hidden=false;
}
function scheduleSeat(){
 if(seatRaf!==null)cancelAnimationFrame(seatRaf);seatRaf=null;renderSeat();
 if(seatState&&seatState.phase!=="seated"&&moving())seatRaf=requestAnimationFrame(function step(t){seatRaf=null;renderSeat(t);if(seatState&&seatState.phase!=="seated"&&moving())seatRaf=requestAnimationFrame(step);});
}
function beginSeat(e,target){
 resetWorldRailTravel();resetStairTravel(cursor);resetExhaustAnchor();
 if(phaseTimer!==null){clearTimeout(phaseTimer);phaseTimer=null;}
 const start=seatState?.visual||referencePoint(scene,e.clientX,e.clientY);
 clearSeat();root.dataset.input="mouse";scene.classList.add("cursor-active");cursor.hidden=false;
 pointerLast={x:e.clientX,y:e.clientY,t:e.timeStamp};seatState={target,from:start,visual:start,pointer:{x:e.clientX,y:e.clientY},start:performance.now(),phase:"enter"};
 applyPlayerFacing(target.dir);setSeatPhase("enter");interact();scheduleSeat();
}
function updateSeatPointer(x,y){
 if(!seatState)return false;seatState.pointer={x,y};
 const isChair=seatState.target.support==="desk-chair";
 if(isChair&&(seatState.phase==="enter"||seatState.phase==="spin"))return true;
 if(seatState.phase!=="exit"&&!(isChair?chairPointerInside(...referencePoint(scene,x,y)):sofaPointerInside(...referencePoint(scene,x,y)))){
  seatState.from=[...seatState.visual];seatState.start=performance.now();setSeatPhase("exit");scheduleSeat();
 }else renderSeat();
 return true;
}
// Do not leave a user without a pointer if depth calculation throws.
 const playerSafeMode=new URLSearchParams(location.search).get("playerSafe")==="1";
 let worldRailPoint=null,worldRailTimer=null;
 function resetWorldRailTravel(){
  worldRailPoint=null;if(worldRailTimer!==null)clearTimeout(worldRailTimer);worldRailTimer=null;
  delete cursor.dataset.worldRailFade;delete cursor.dataset.worldFurnitureFade;
 }
 function updateWorldRailTravel(x,y){
  if(!worldObjectParts.size||!moving()){resetWorldRailTravel();return;}
  const next=[x,y],previous=worldRailPoint;worldRailPoint=next;
  if(!previous)return;
  const families=new Set();
  for(const rec of worldObjectRecords.values()){
   if(rec.kind!=="rail"||families.has(rec.family))continue;
   families.add(rec.family);
   if(!worldRailCrossing(previous,next,rec.profile))continue;
   cursor.dataset.worldRailFade="active";
   if(worldRailTimer!==null)clearTimeout(worldRailTimer);
   worldRailTimer=setTimeout(()=>{worldRailTimer=null;cursor.dataset.worldRailFade="clear";},95);
   break;
  }
 }
 function clearPlayerOcclusion(){
  const layer=actorLayers.get(cursor);
  if(!layer)return;
  layer.style.clipPath="none";layer.style.maskImage="none";layer.style.webkitMaskImage="none";
  delete layer.dataset.clipKey;
  for(const c of layer.querySelectorAll(".stair-foreground,.rail-foreground"))c.hidden=true;
 }
 function recoverPlayerPointer(x,y,error){
  const r=scene.getBoundingClientRect();
  cursor.hidden=false;cursor.style.left=(x-r.left)+"px";cursor.style.top=(y-r.top)+"px";
  cursor.dataset.phasing="false";delete cursor.dataset.stairFade;delete cursor.dataset.worldFurnitureFade;
  cursor.dataset.renderFallback="true";
  clearPlayerOcclusion();
  // Native pointer remains available even if the custom sprite is not painted.
  scene.classList.remove("cursor-active");
  if(error)console.error("Player rendering fallback:",error);
 }
 function positionCursor(x,y){
  try{return positionCursorScene(x,y);}
  catch(error){recoverPlayerPointer(x,y,error);return null;}
 }
 function positionCursorScene(x,y){
 if(updateSeatPointer(x,y))return;
 const r=scene.getBoundingClientRect(),[mx,my]=referencePoint(scene,x,y);
 updateStairTravel(mx,my,cursor,moving());
 updateWorldRailTravel(mx,my);
 const raw=cursorPresentation(mx,my,cursor.offsetWidth*mapWidth/r.width,cursor.offsetHeight*mapHeight/r.height);
 const now=performance.now();
 phaseGate=advancePhaseGate(phaseGate,raw.mode,now);
 const mode=phaseGate.mode,f={...raw,mode,phasing:mode==="phase",hovering:mode==="hover"};
 const eligible=wheelEligible(raw,mode,cursor.offsetHeight*mapHeight/r.height);
 // Direct floor contact is conclusive. Do not require the moving pointer to
 // stay over one uninterrupted receiver for 90ms before showing wheels.
 // Keep the dwell for projected/nearby ground and immediate launch for air.
 const directContact=eligible&&raw.ground.height===0;
 wheelDrive=advanceWheelDrive(wheelDrive,eligible,now,reduce.matches||directContact);
 cursor.dataset.wheelEligible=String(eligible);cursor.dataset.groundSupport=raw.ground.surface||"none";
 if(cursor.dataset.drive!==wheelDrive.mode){
  cursor.dataset.drive=wheelDrive.mode;
  cursor.dataset.driveAnim=wheelDrive.mode==="roll"?"land":"launch";
 }
 if(wheelDrive.mode==="flight"){
  cursor.style.setProperty("--wheel-suspension","0px");
  if(exhaustParticles.length||smokeParticles.length||!exhaustCanvas.hidden||!smokeCanvas.hidden)clearGroundExhaust();
  else resetExhaustAnchor();
 }
 if(phaseTimer!==null){clearTimeout(phaseTimer);phaseTimer=null;}
 const wait=Math.min(...[phaseGate.wait,wheelDrive.wait].filter(v=>v>0));
 if(Number.isFinite(wait))phaseTimer=setTimeout(()=>{
  phaseTimer=null;if(pointerLast&&!cursor.hidden&&!document.hidden)positionCursor(pointerLast.x,pointerLast.y);
 },Math.max(1,Math.ceil(wait)));
 cursor.dataset.rawMode=raw.mode;
 cursor.style.left=(x-r.left)+"px";cursor.style.top=(y-r.top)+"px";
 cursor.dataset.mode=f.mode;cursor.dataset.flight=f.mode==="hover"?"hover":f.mode==="phase"?"phase":"ground";cursor.dataset.phasing=String(f.phasing);cursor.dataset.intersections=f.objects.join("|");cursor.dataset.height=String(f.ground.height);cursor.dataset.coverage=f.coverage.toFixed(3);
 // Rail posts and rails always occlude the robot when in front of it, even during phasing.
 depthActor(cursor,mx/mapWidth*100,my/mapHeight*100,raw.anchorY,f.phasing);
 if(playerSafeMode){clearPlayerOcclusion();delete cursor.dataset.stairFade;delete cursor.dataset.worldRailFade;delete cursor.dataset.worldFurnitureFade;}
 delete cursor.dataset.renderFallback;
 // Update the only shadow in the same event as the robot.
 setShadowTarget(mx,my,f);
 glint.style.left=x+"px";glint.style.top=y+"px";glint.hidden=false;
 return raw;
}
world.addEventListener("scroll",()=>{if(pointerLast&&!cursor.hidden)positionCursor(pointerLast.x,pointerLast.y);});
function pointerMove(e){
  if(root.dataset.maskEditor==="true")return;
  if(e.pointerType!=="mouse"){useDestinationMode();return;}
  if(document.hidden)return;
  root.dataset.input="mouse";scene.classList.add("cursor-active");cursor.hidden=false;
  if(seatState){updateSeatPointer(e.clientX,e.clientY);pointerLast={x:e.clientX,y:e.clientY,t:e.timeStamp};return;}
  const wasRolling=cursor.dataset.drive==="roll";
  // A subpixel deadband avoids random heading changes from mouse jitter.
  // Heading updates on real motion, before painting the current cursor position.
  if(!facingPoint)facingPoint=[e.clientX,e.clientY];
  else{
   const dx=e.clientX-facingPoint[0],dy=e.clientY-facingPoint[1];
   if(Math.hypot(dx,dy)>=1.5){const dir=playerDirection(dx,dy,facingDir);if(dir!==facingDir)applyPlayerFacing(dir);facingPoint=[e.clientX,e.clientY];}
  }
  const presentation=positionCursor(e.clientX,e.clientY);
  emitGroundExhaust(e,presentation);
  if(pointerLast&&wasRolling&&cursor.dataset.drive==="roll"&&moving()){
    const dx=e.clientX-pointerLast.x,dy=e.clientY-pointerLast.y;
    wheelAngle=wheelTravelAngle(wheelAngle,dx,dy);
    cursor.style.setProperty("--wheel-turn",wheelAngle.toFixed(2)+"deg");
    const pose=cartoonWheelPose(wheelAngle);
    cursor.dataset.wheelFrame=String(pose.frame);
    cursor.style.setProperty("--wheel-pose",pose.rotation+"deg");
    const speed=Math.hypot(dx,dy)/Math.max(8,e.timeStamp-pointerLast.t);
    const energy=Math.min(1,.35+speed*.8);
    cursor.style.setProperty("--tire-wide",String(1+(pose.wide-1)*energy));
    cursor.style.setProperty("--tire-tall",String(1+(pose.tall-1)*energy));
    cursor.style.setProperty("--tread-y",pose.tread+"px");
    cursor.style.setProperty("--wheel-suspension",(pose.bounce*energy).toFixed(2)+"px");
    cursor.style.setProperty("--body-wide",String(1+(pose.wide-1)*energy*.22));
    cursor.style.setProperty("--body-tall",String(1+(pose.tall-1)*energy*.22));
    cursor.style.setProperty("--wheel-contact",String(.4+(pose.wide-1)*energy));
    if(trailTimer!==null)clearTimeout(trailTimer);
    trailTimer=setTimeout(clearTrail,100);
  }
  cursor.dataset.hover=String(!!e.target.closest(".hotspot,#orbit,#dusty"));
  if(pointerLast&&moving()){
    const dx=e.clientX-pointerLast.x,dy=e.clientY-pointerLast.y,dt=Math.max(8,e.timeStamp-pointerLast.t);
    if(Math.hypot(dx,dy)/dt>.45){
      cursor.style.setProperty("--trail-angle",Math.atan2(-dy,-dx)*180/Math.PI+"deg");
      cursor.dataset.dashing="true";
      if(trailTimer!==null)clearTimeout(trailTimer);
      trailTimer=setTimeout(clearTrail,100);
    }
  }
  pointerLast={x:e.clientX,y:e.clientY,t:e.timeStamp};
}
cursor.addEventListener("animationend",e=>{if(e.animationName==="cartoonWheelLand"&&cursor.dataset.driveAnim==="land"||e.animationName==="cartoonWheelLaunch"&&cursor.dataset.driveAnim==="launch")delete cursor.dataset.driveAnim;});
// Use the actual sofa silhouette before the overlapping rectangular hotspots.
scene.addEventListener("click",e=>{
 if(root.dataset.maskEditor==="true"||root.dataset.input!=="mouse"||e.detail===0||e.button!==0)return;
 const point=referencePoint(scene,e.clientX,e.clientY),target=deskChairSeatAt(...point)||sofaSeatAt(...point);if(!target)return;
 e.preventDefault();e.stopImmediatePropagation();beginSeat(e,target);
},true);
scene.addEventListener("pointermove",pointerMove);
scene.addEventListener("pointerleave",()=>{if(root.dataset.maskEditor!=="true")hideCursor();});
scene.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"){pointerMove(e);cursor.dataset.pressed="true";}else useDestinationMode();});
window.addEventListener("pointerup",()=>{cursor.dataset.pressed="false";});
window.addEventListener("pointercancel",hideCursor);
window.addEventListener("blur",hideCursor);window.addEventListener("resize",()=>{place();renderCleaner();renderVisitor();if(pointerLast&&!cursor.hidden)positionCursor(pointerLast.x,pointerLast.y);});
document.addEventListener("visibilitychange",()=>{if(document.hidden)hideCursor();});

function installMaskPainter(){
 const canvas=document.createElement("canvas");canvas.id="mask-painter";canvas.width=1670;canvas.height=941;canvas.hidden=true;
 canvas.setAttribute("aria-label","Foreground mask painting canvas");scene.append(canvas);
 const g=canvas.getContext("2d",{willReadFrequently:true});g.scale(canvas.width/mapWidth,canvas.height/mapHeight);
 const baselineCanvas=document.createElement("canvas");baselineCanvas.width=canvas.width;baselineCanvas.height=canvas.height;
 const baselineG=baselineCanvas.getContext("2d",{willReadFrequently:true});baselineG.scale(canvas.width/mapWidth,canvas.height/mapHeight);
 drawPainterBaseline(baselineG);
 const ring=document.createElement("span");ring.id="mask-brush-ring";ring.hidden=true;scene.append(ring);
 const panel=document.createElement("section");panel.id="mask-painter-tools";panel.hidden=true;panel.setAttribute("aria-label","Mask painter");
 panel.innerHTML='<strong>Foreground mask painter</strong><p>Pink = possible foreground, not the floor. Rails only hide a robot when it is behind them. Drag to paint; right-drag erases. The robot is hidden while adding and stays in place while erasing so you can see clipping change instantly. Release Shift to test the draft.</p><div class="mask-controls"><button type="button" id="mask-add" aria-pressed="true">Add</button><button type="button" id="mask-erase" aria-pressed="false">Erase</button><label>Brush <input id="mask-size" type="range" min="1" max="60" value="12"><output id="mask-size-value">12 px</output></label></div><div class="mask-controls"><button type="button" id="mask-undo">Undo</button><button type="button" id="mask-redo">Redo</button><button type="button" id="mask-reset">Reset</button><button type="button" id="mask-export">Save / export JSON</button></div><div class="mask-controls"><label>Overlay opacity <input id="mask-opacity" type="range" min="0" max="90" value="46"></label><button type="button" id="mask-png">Export PNG</button></div><div class="mask-controls"><label><input type="checkbox" id="mask-live" checked> Use draft in normal view</label></div><span id="mask-painter-status" role="status"></span>';
 root.append(panel);
 const get=id=>panel.querySelector("#"+id),size=get("mask-size"),status=get("mask-painter-status");
 const baseline=painterBaselineId(),storageKey="site-mask-painter-v1-"+baseline;
 let strokes=[],redo=[],active=false,painting=null,mode="add",lastMouse=null,storageOK=true,initialized=false,previewPoint=null;
 draftMask={g,baseline:baselineG,changed:false,enabled:true,editing:false,revision:0,previewRevision:0,correction:null};
 function applyDraft(){
  draftMask.correction=compileDraftCorrection(strokes);draftMask.revision++;
  rasterCache.clear();decodedMasks.clear();
 }
 function refreshPreview(){
  if(!active||!previewPoint)return;
  if((painting?.mode||mode)!=="erase"){cursor.hidden=true;return;}
  cursor.hidden=false;cursor.dataset.phasing="false";cursor.dataset.animate="false";
  const r=scene.getBoundingClientRect(),w=cursor.offsetWidth*mapWidth/r.width,h=cursor.offsetHeight*mapHeight/r.height;
  const x=previewPoint[0],y=Math.min(mapHeight,previewPoint[1]+h*.4);
  cursor.style.left=x/mapWidth*100+"%";cursor.style.top=y/mapHeight*100+"%";
  draftMask.previewRevision++;
  depthActor(cursor,x/mapWidth*100,y/mapHeight*100,y,false);
  const layer=actorLayers.get(cursor);
  // The union is an editing guide, not a depth-independent actor mask.
  const names=new Set((layer.dataset.occluders||"").split("|"));
  const selectedOccluders=occluderBounds.filter(o=>names.has(o.name));
  layer.style.clipPath=draftClipPath(layer,g,{left:x-w*1.4,right:x+w*1.4,top:y-h*1.4,bottom:y+h*.5},selectedOccluders,baselineG);
  layer.dataset.clipKey="painter-preview";
 }
 function previewAt(p){previewPoint=p;refreshPreview();}
 function setStatus(message){status.textContent=message;}
 function refreshButtons(){get("mask-undo").disabled=!strokes.length;get("mask-redo").disabled=!redo.length;panel.dataset.strokes=String(strokes.length);}
 function redraw(){
  drawPainterBaseline(g);
  for(const s of strokes){
   paintMaskSegment(g,s.mode,s.diameter,s.points[0],s.points[0]);
   for(let i=1;i<s.points.length;i++)paintMaskSegment(g,s.mode,s.diameter,s.points[i-1],s.points[i]);
  }
  draftMask.changed=strokes.length>0;refreshButtons();refreshPreview();
 }
 draftMask.refreshBaseline=()=>{drawPainterBaseline(baselineG);redraw();};
 function persist(){
  try{localStorage.setItem(storageKey,JSON.stringify({schema:1,baseline,strokes}));storageOK=true;}
  catch(e){storageOK=false;}
  refreshButtons();setStatus(strokes.length+" saved stroke"+(strokes.length===1?"":"s")+(storageOK?" · draft saved locally":" · local storage unavailable; export before closing"));
 }
 function initialize(){
  if(initialized)return;initialized=true;
  try{const saved=JSON.parse(localStorage.getItem(storageKey)||"null");if(saved&&saved.baseline===baseline&&Array.isArray(saved.strokes)&&saved.strokes.every(validPainterStroke))strokes=saved.strokes;}
  catch(e){storageOK=false;}
  redraw();persist();if(strokes.length)applyDraft();
 }
 function point(e){
  const [x,y]=referencePoint(scene,e.clientX,e.clientY);
  return [Math.round(Math.max(0,Math.min(mapWidth,x))*100)/100,Math.round(Math.max(0,Math.min(mapHeight,y))*100)/100];
 }
 function brushRing(e){
  const [x,y]=point(e),r=scene.getBoundingClientRect(),d=Number(size.value);
  ring.style.left=x/mapWidth*100+"%";ring.style.top=y/mapHeight*100+"%";
  ring.style.width=d*r.width/mapWidth+"px";ring.style.height=d*r.height/mapHeight+"px";ring.hidden=false;
 }
 function setMode(next){
  mode=next;get("mask-add").setAttribute("aria-pressed",String(mode==="add"));get("mask-erase").setAttribute("aria-pressed",String(mode==="erase"));refreshPreview();
 }
 function finishStroke(){
  if(!painting)return;
  const current=painting;painting=null;
  if(canvas.hasPointerCapture(current.pointerId))canvas.releasePointerCapture(current.pointerId);
  strokes.push({mode:current.mode,diameter:current.diameter,points:current.points});draftMask.changed=true;redo=[];persist();refreshPreview();
 }
 function start(e){
  if(!active||painting||![0,2].includes(e.button))return;
  e.preventDefault();e.stopPropagation();const p=point(e);
  painting={pointerId:e.pointerId,mode:e.button===2?"erase":mode,diameter:Number(size.value),points:[p]};
  try{canvas.setPointerCapture(e.pointerId);}catch(_){}
  previewAt(p);paintMaskSegment(g,painting.mode,painting.diameter,p,p);draftMask.changed=true;brushRing(e);refreshPreview();
 }
 function move(e){
  if(!active)return;e.stopPropagation();brushRing(e);
  if(!painting){previewAt(point(e));return;}
  if(painting.pointerId!==e.pointerId)return;
  const events=e.getCoalescedEvents?.()||[];const samples=events.length?events:[e];
  for(const sample of samples){
   const p=point(sample),last=painting.points[painting.points.length-1];
   if(p[0]===last[0]&&p[1]===last[1])continue;
   paintMaskSegment(g,painting.mode,painting.diameter,last,p);painting.points.push(p);
  }
  refreshPreview();
 }
 function end(e){if(painting&&painting.pointerId===e.pointerId){e.stopPropagation();finishStroke();}}
 function undo(){finishStroke();if(strokes.length){redo.push(strokes.pop());redraw();persist();}}
 function redoStroke(){finishStroke();if(redo.length){strokes.push(redo.pop());redraw();persist();}}
 function exportData(){
  finishStroke();
  return {schema:"site-foreground-mask-review-v1",baselineCommit:"48386b23e4adf80818116aea7bd0115f101f7809",baselineId:baseline,artwork:"assets/environments/house-clean-v1.png",stairArtwork:independentStairs?"independent-v3":"original",referenceSize:{width:mapWidth,height:mapHeight},nativeSize:{width:canvas.width,height:canvas.height},semantics:"Pink is the edited foreground union. Explicit brush strokes override live clipping and phase overlap locally; untouched pixels retain object-specific depth.",baselineObjects:occluderBounds.map(o=>({name:o.name,base:o.base,polygon:o.poly,front:o.front,support:supportProfiles[o.name]||null})),strokes,editedMaskPng:canvas.toDataURL("image/png")};
 }
 function download(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 function save(){
  const data=exportData();download(new Blob([JSON.stringify(data)],{type:"application/json"}),"site-foreground-mask-review.json");
  setStatus("Exported review JSON. Upload it to the project chat for implementation.");
 }
 function show(){
  if(active)return;initialize();
  lastMouse=pointerLast?{x:pointerLast.x,y:pointerLast.y}:lastMouse;
  hideCursor();active=true;draftMask.editing=true;root.dataset.maskEditor="true";canvas.hidden=false;panel.hidden=false;
  previewAt(lastMouse?point({clientX:lastMouse.x,clientY:lastMouse.y}):[mapWidth/2,mapHeight/2]);
 }
 function hide(resume=true){
  if(!active)return;finishStroke();active=false;draftMask.editing=false;delete root.dataset.maskEditor;canvas.hidden=true;panel.hidden=true;ring.hidden=true;hideCursor();
  applyDraft();place();renderCleaner();renderVisitor();
  if(resume&&lastMouse){
   const {x,y}=lastMouse,target=document.elementFromPoint(x,y);
   if(target&&scene.contains(target))pointerMove({pointerType:"mouse",clientX:x,clientY:y,timeStamp:performance.now(),target});
  }
 }
 canvas.addEventListener("pointerdown",start);canvas.addEventListener("pointermove",move);
 canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);canvas.addEventListener("lostpointercapture",end);
 canvas.addEventListener("pointerleave",()=>{ring.hidden=true;});
 for(const type of ["click","dblclick","auxclick","contextmenu"])canvas.addEventListener(type,e=>{e.preventDefault();e.stopPropagation();});
 window.addEventListener("pointermove",e=>{if(e.pointerType==="mouse")lastMouse={x:e.clientX,y:e.clientY};},true);
 get("mask-add").onclick=()=>setMode("add");get("mask-erase").onclick=()=>setMode("erase");
 size.oninput=()=>{get("mask-size-value").textContent=size.value+" px";ring.hidden=true;};
 get("mask-opacity").oninput=e=>{canvas.style.opacity=String(Number(e.target.value)/100);};
 get("mask-live").onchange=e=>{draftMask.enabled=e.target.checked;};
 get("mask-undo").onclick=undo;get("mask-redo").onclick=redoStroke;
 get("mask-reset").onclick=()=>{finishStroke();if(strokes.length&&confirm("Reset the draft to the original foreground mask?")){strokes=[];redo=[];redraw();persist();}};
 get("mask-export").onclick=save;
 get("mask-png").onclick=()=>{finishStroke();canvas.toBlob(blob=>{if(blob){download(blob,"site-foreground-mask.png");setStatus("Exported PNG. JSON also includes the original geometry and brush strokes.");}},"image/png");};
 window.addEventListener("keydown",e=>{
  if(e.key==="Shift"&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target?.matches?.("input:not([type=range]),textarea,[contenteditable=true]")){show();return;}
  if(!active)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();e.stopPropagation();undo();}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="s"){e.preventDefault();e.stopPropagation();save();}
 },true);
 window.addEventListener("keyup",e=>{if(e.key==="Shift"&&!e.shiftKey)hide();},true);
 window.addEventListener("blur",()=>hide(false));
 document.addEventListener("visibilitychange",()=>{if(document.hidden)hide(false);});
 // Load the locally saved draft before the first gameplay frame.
 initialize();
}
installMaskPainter();
const roomNames={lounge:"Lounge",hall:"Hall",portal:"Portal",observatory:"Observatory",desk:"Workstation",terrace:"Terrace",landing:"Landing",stairs:"Stairs",lab:"Lab"};
for(const [value,name] of Object.entries(roomNames)){const option=document.createElement("option");option.value=value;option.textContent=name;visitorSelect.append(option);}
function renderVisitor(){const s=visitor.state;avatar.style.left=s.pos[0]+"%";avatar.style.top=s.pos[1]+"%";depthActor(avatar,s.pos[0],s.pos[1]);avatar.style.setProperty("--trail-angle",s.heading+"deg");avatar.dataset.animate=String(moving());avatar.dataset.dashing=String(moving()&&!!s.dest);const message=s.dest||s.queue.length?"Heading to "+roomNames[s.target]+".":"Visitor: "+roomNames[s.at]+".";if(visitorStatus.textContent!==message)visitorStatus.textContent=message;}
function moveVisitor(target){if(visitor.go(target,reduce.matches)){interact();renderVisitor();}}
visitorSelect.addEventListener("change",e=>{useDestinationMode();moveVisitor(e.target.value);e.target.value="";});
scene.addEventListener("click",e=>{if(e.target!==scene||root.dataset.input==="mouse")return;const p=referencePoint(scene,e.clientX,e.clientY);if(!walkable(p))return;let nearest=null,best=45;for(const name of Object.keys(roomNames)){const q=mapPoints[name],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<best&&clearSegment(p,q)){best=d;nearest=name;}}if(nearest)moveVisitor(nearest);});
let at="lounge",dest=null,queue=[],pos=[...points[at]],lastInput=performance.now(),lastTick=null,lastIdle=0,paused=false,reactionUntil=0,raf=null;
function place(){robot.style.left=pos[0]+"%";robot.style.top=pos[1]+"%";depthActor(robot,pos[0],pos[1]);}
function interact(){lastInput=performance.now();}
function say(message,speaker="Orbit"){$("speaker").textContent=speaker;line.textContent=message;dialog.hidden=false;if(speaker==="Orbit")reactionUntil=performance.now()+1800;interact();}
function go(target){if(!points[target])return;interact();const origin=dest||at;queue=route(points,edges,origin,target)||[];if(reduce.matches){at=target;dest=null;queue=[];pos=[...points[at]];place();}}
const effects={
 "Search globe":["globe","#a4f1f4"],"Sofa":["sofa","#ecc1a0"],"Kitchen":["kitchen","#e9d4ae"],"Portal":["portal","#8eecdf"],
 "Telescope":["telescope","#d4eefe"],"Orrery":["orrery","#f3d28d"],"Greenhouse":["greenhouse","#95d994"],
 "Workstation":["workstation","#91f0d9"],"Koi pond":["pond","#c4fff0"],"Stairs":["stairs","#f5d7a1"],
 "Lab reactor":["reactor","#9de6ed"],"Workbench":["workbench","#f4d091"]};
// Reuse the animation studio's native contours, preserving the original idle image.
const poly=(ox,oy,p)=>p.map(([x,y])=>[x+ox,y+oy]);
const definitions={
 sofa:{label:"Sofa seat cushion (moving component)",origin:[360,380],p:[[141,114],[157,108],[180,101],[203,99],[217,103],[226,110],[229,118],[226,124],[207,133],[187,143],[166,149],[151,146],[143,140]],kind:"compress"},
 "coffee-table":{label:"Left coffee mug (visible component)",origin:[360,380],p:[[205,139],[210,136],[225,137],[231,141],[231,158],[228,164],[221,167],[211,165],[207,161],[207,153],[203,152],[201,148],[202,143]],kind:"coffee"},
 "search-globe":{label:"Emissive globe grid and stem (background excluded)",origin:[360,380],p:[[243,88],[256,83],[270,83],[284,88],[300,98],[309,112],[310,125],[303,137],[290,144],[282,147],[282,158],[288,160],[300,163],[303,169],[296,174],[258,174],[249,169],[252,163],[271,158],[271,147],[259,142],[248,132],[243,120]],kind:"globe",key:"cyan"},
 telescope:{label:"Telescope tube (visible component)",origin:[780,140],p:[[18,157],[27,153],[38,146],[52,136],[66,127],[79,119],[91,111],[99,109],[106,113],[109,120],[107,126],[99,132],[83,140],[68,150],[50,158],[33,165],[25,165],[19,163]],kind:"focus"},
 orrery:{label:"Orrery luminous central assembly (visible component)",origin:[780,140],p:[[170,19],[177,22],[181,30],[196,39],[205,55],[205,72],[196,87],[181,95],[179,114],[174,121],[169,114],[166,98],[151,92],[141,82],[136,65],[140,49],[150,36],[165,29]],kind:"orbit",key:"gold"},
 workstation:{label:"Three independent monitor faces",origin:[1090,375],p:[[53,42],[104,29],[107,69],[54,84]],extra:[[[123,20],[178,20],[180,59],[123,67]],[[194,23],[247,36],[248,72],[194,62]]],kind:"screen"}
};
for(const o of Object.values(definitions)){o.polys=[poly(...o.origin,o.p),...(o.extra||[]).map(p=>poly(...o.origin,p))];}

const activeEffects=new Map(),preparedEffects=new Map();

// Sprite review: source-native RGBA assets, independent of depth ordering.
// The legacy geometry is only a search region; foreground and floor evidence
// are measured independently. Never promote unreviewed candidates by default.
function spriteFloorDecision(floorDistance,objectDistance,inFloor){
 return inFloor&&floorDistance<=36&&objectDistance>floorDistance+36;
}
function buildObjectSprites(rgba,w,h,objects,floors){
 const sx=w/mapWidth,sy=h/mapHeight,at=(x,y)=>(y*w+x)*4;
 const covered=new Uint8Array(w*h),floor=new Uint8Array(w*h),records=[];
 for(const o of objects){
  const x=Math.max(0,Math.floor((o.minX-3)*sx)),y=Math.max(0,Math.floor((o.minY-3)*sy)),r=Math.min(w,Math.ceil((o.maxX+3)*sx)),b=Math.min(h,Math.ceil((o.maxY+3)*sy));
  const sw=r-x,sh=b-y,mask=new Uint8Array(sw*sh);
  for(let j=0;j<sh;j++)for(let i=0;i<sw;i++)if(silhouetteContains(o,(x+i+.5)/sx,(y+j+.5)/sy)){mask[j*sw+i]=1;covered[(y+j)*w+x+i]=1;}
  records.push({o,x,y,w:sw,h:sh,mask});
 }
 // Floor evidence excludes every legacy object silhouette, not merely the
 // current object; otherwise nearby foreground becomes a background sample.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(!floors.some(p=>inPolygon([(x+.5)/sx,(y+.5)/sy],p)))continue;
  floor[y*w+x]=1;
 }
 const color=(x,y)=>{const k=at(x,y);return [rgba[k],rgba[k+1],rgba[k+2]];};
 const distance=(a,b)=>.3*(a[0]-b[0])**2+.5*(a[1]-b[1])**2+.2*(a[2]-b[2])**2;
 const nearest=(c,p)=>{let d=Infinity;for(const v of p){d=Math.min(d,distance(c,v));if(d===0)break;}return d;};
 function add(p,c){const k=(c[0]>>3)*1024+(c[1]>>3)*32+(c[2]>>3);if(!p.has(k))p.set(k,c);}
 const unionOld=covered,unionNew=new Uint8Array(w*h);
 for(const a of records){
  const {x,y,w:sw,h:sh,mask,o}=a,fg=new Map(),bg=new Map(),step=2;
  // Local samples only: avoid teaching the stair rail the colors of a
  // different room. Use floor zones as evidence, not as a hard subtraction.
  const l=Math.max(0,x-36),t=Math.max(0,y-36),r=Math.min(w,x+sw+36),b=Math.min(h,y+sh+36);
  for(let j=t;j<b;j+=step)for(let i=l;i<r;i+=step)if(floor[j*w+i]&&!covered[j*w+i])add(bg,color(i,j));
  const background=[...bg.values()];
  // Strong positive examples are interior colors unlike nearby visible
  // floor, or pixels outside the floor projection. No global palette.
  for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){
   const k=j*sw+i;if(!mask[k])continue;
   const c=color(x+i,y+j),d=nearest(c,background);
   if(d>100||!floor[(y+j)*w+x+i]&&d>36)add(fg,c);
  }
  const foreground=[...fg.values()],candidate=mask.slice(),removed=new Uint8Array(mask.length);
  let oldCount=0,newCount=0,uncertain=0,removedCount=0;
  for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){
   const k=j*sw+i;if(!mask[k])continue;oldCount++;
   const c=color(x+i,y+j),onFloor=!!floor[(y+j)*w+x+i],df=nearest(c,background),do_=nearest(c,foreground);
   if(background.length&&foreground.length&&spriteFloorDecision(df,do_,onFloor)){candidate[k]=0;removed[k]=1;removedCount++;}
   else if(onFloor&&df<=100)uncertain++;
   if(candidate[k]){newCount++;unionNew[(y+j)*w+x+i]=1;}
  }
  // Preserve native RGB precisely; alpha alone determines clipping.
  function sprite(bits){
   const c=document.createElement("canvas");c.width=sw;c.height=sh;
   const g=c.getContext("2d"),data=g.createImageData(sw,sh);
   for(let j=0;j<sh;j++)for(let i=0;i<sw;i++)if(bits[j*sw+i]){
    const k=(j*sw+i)*4,p=at(x+i,y+j);data.data.set(rgba.subarray(p,p+3),k);data.data[k+3]=255;
   }
   g.putImageData(data,0,0);return c;
  }
  Object.assign(a,{candidate,removed,old:sprite(mask),next:sprite(candidate),difference:sprite(removed),oldCount,newCount,removedCount,uncertain,backgroundSamples:bg.size,foregroundSamples:fg.size,review:!newCount?"empty":!bg.size?"no floor samples":"needs visual review"});
 }
 return {records,unionOld,unionNew,w,h};
}
function activateSpriteCandidates(batch){
 // Use the alpha of each independently generated sprite for every actor.
 // Map native pixel centers back into the existing half-reference-pixel
 // row contract. Keep the same contact depth; never infer depth from alpha.
 for(const a of batch.records){
  const rows=new Map(),sx=batch.w/mapWidth,sy=batch.h/mapHeight;
  for(let row=Math.max(0,Math.floor(a.y/sy*2));row<Math.min(mapHeight*2,Math.ceil((a.y+a.h)/sy*2));row++){
   const j=Math.floor((row+.5)/2*sy)-a.y;if(j<0||j>=a.h)continue;
   const spans=[];let start=-1;
   for(let i=0;i<=a.w;i++){
    const v=i<a.w&&a.candidate[j*a.w+i];
    if(v&&start<0)start=i;
    if(!v&&start>=0){spans.push([(a.x+start)/sx,(a.x+i)/sx]);start=-1;}
   }
   if(spans.length)rows.set(row,spans);
  }
  a.o.detailRows=rows;
 }
 silhouetteRevision++;cursorClipCache.clear();rasterCache.clear();decodedMasks.clear();
}
function installSpriteReview(batch,art){
 const panel=document.createElement("section");
 panel.id="sprite-review";panel.style.cssText="position:fixed;inset:3%;z-index:20000;background:#172338;color:#eef4ff;overflow:auto;padding:18px;font:14px system-ui;cursor:auto;box-shadow:0 0 0 100vmax #101827a8";
 panel.innerHTML='<h2>Independent sprite review</h2><p>Original art stays unchanged. Red = removed legacy foreground; cyan = retained foreground. Candidates are not visually approved. Toggle overlay or inspect every object against a checkerboard.</p><div style="display:flex;gap:12px;flex-wrap:wrap"><button data-close>Close review</button><a href="?sprites=preview" style="color:#90e7ff">Try experimental clipping</a><a href="?sprites=review" style="color:#90e7ff">Legacy clipping + review</a><button data-report>Download audit JSON</button><label>Overlay <input data-opacity type="range" min="0" max="100" value="55"></label><label>Object <select data-object></select></label><button data-download>Download selected PNG</button></div><p data-summary></p><div data-comparison style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px"></div><h3>Object inventory</h3><div data-cards style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:12px"></div>';
 const btn=document.createElement("button");btn.textContent="Sprite review";btn.style.cssText="position:fixed;bottom:12px;left:12px;z-index:10003;cursor:pointer";root.append(btn,panel);btn.onclick=()=>panel.hidden=!panel.hidden;panel.querySelector("[data-close]").onclick=()=>panel.hidden=true;
 const summary=panel.querySelector("[data-summary]"),sel=panel.querySelector("[data-object]"),comparison=panel.querySelector("[data-comparison]"),cards=panel.querySelector("[data-cards]");
 const {w,h,records,unionOld,unionNew}=batch;
 let changed=0;for(let i=0;i<unionOld.length;i++)if(unionOld[i]&&!unionNew[i])changed++;
 summary.textContent=records.length+" independent foreground parts · "+changed+" legacy-only scene pixels · "+records.reduce((n,a)=>n+a.uncertain,0)+" ambiguous per-object pixels · visual review pending";
 const canvas=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;c.style.cssText="width:100%;height:auto;image-rendering:pixelated;display:block";return c;};
 const figure=(parent,label,c)=>{const f=document.createElement("figure");f.style.margin="0";const t=document.createElement("figcaption");t.textContent=label;f.append(t,c);parent.append(f);};
 const original=canvas(w,h),overlay=canvas(w,h),isolated=canvas(w,h);original.getContext("2d").drawImage(art,0,0);figure(comparison,"Original approved scene",original);figure(comparison,"Overlay comparison",overlay);figure(comparison,"Candidate foreground only",isolated);
 isolated.style.background="repeating-conic-gradient(#627080 0% 25%,#293645 0% 50%) 0 0 / 16px 16px";
 const ig=isolated.getContext("2d");for(const a of records)ig.drawImage(a.next,a.x,a.y);
 const delta=canvas(w,h),dg=delta.getContext("2d"),id=dg.createImageData(w,h);
 for(let k=0;k<unionOld.length;k++)if(unionOld[k])id.data.set(unionNew[k]?[36,220,240,150]:[255,60,77,255],k*4);
 dg.putImageData(id,0,0);
 function redraw(){const g=overlay.getContext("2d");g.globalAlpha=1;g.drawImage(art,0,0);g.globalAlpha=Number(panel.querySelector("[data-opacity]").value)/100;g.drawImage(delta,0,0);g.globalAlpha=1;}
 panel.querySelector("[data-opacity]").oninput=redraw;redraw();
 const checker="repeating-conic-gradient(#708090 0% 25%,#354052 0% 50%) 0 0 / 12px 12px";
 for(const a of records){
  const option=document.createElement("option");option.value=a.o.name;option.textContent=a.o.name;sel.append(option);
  const card=document.createElement("article");card.id="sprite-"+a.o.name;card.style.cssText="padding:10px;background:#243348;border:1px solid #526479";
  const title=document.createElement("strong");title.textContent=a.o.name;
  const info=document.createElement("p");info.textContent=a.oldCount+" → "+a.newCount+" opaque pixels; "+a.removedCount+" removed; "+a.uncertain+" ambiguous; "+a.review;
  const grid=document.createElement("div");grid.style.cssText="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;align-items:start";
  for(const [name,source] of [["Legacy",a.old],["Candidate",a.next],["Removed",a.difference]]){const c=canvas(a.w,a.h);c.style.background=checker;c.getContext("2d").drawImage(source,0,0);figure(grid,name,c);}
  card.append(title,info,grid);cards.append(card);
 }
 sel.onchange=()=>document.getElementById("sprite-"+sel.value)?.scrollIntoView({block:"center"});
 function download(url,name){const a=document.createElement("a");a.href=url;a.download=name;a.click();}
 panel.querySelector("[data-download]").onclick=()=>{const a=records.find(v=>v.o.name===sel.value);if(a)download(a.next.toDataURL("image/png"),a.o.name+".png");};
 panel.querySelector("[data-report]").onclick=()=>{const report={source:"assets/environments/house-clean-v1.png",width:w,height:h,review:"unapproved",changed,objects:records.map(a=>({name:a.o.name,x:a.x,y:a.y,width:a.w,height:a.h,old:a.oldCount,candidate:a.newCount,removed:a.removedCount,ambiguous:a.uncertain,backgroundSamples:a.backgroundSamples,foregroundSamples:a.foregroundSamples,review:a.review}))};const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));download(url,"sprite-review.json");setTimeout(()=>URL.revokeObjectURL(url),1000);};
}

const nativeArt=new Image();let nativePixels=null,artW=0,artH=0;
nativeArt.onload=async()=>{if(nativeArt.naturalWidth!==1670||nativeArt.naturalHeight!==941)return;const c=document.createElement("canvas");c.width=artW=nativeArt.naturalWidth;c.height=artH=nativeArt.naturalHeight;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(nativeArt,0,0);try{nativePixels=g.getImageData(0,0,artW,artH).data;scene.dataset.artReady="true";}catch(e){scene.dataset.artReady="false";return;}
 try{const stats=refineSceneSilhouettes(nativePixels,artW,artH);const spriteMode=new URLSearchParams(location.search).get("sprites");if(spriteMode==="review"||spriteMode==="preview"){const batch=buildObjectSprites(nativePixels,artW,artH,occluderBounds,[...Object.values(floorZones),...Object.values(shadowSurfaces)]);if(spriteMode==="preview")activateSpriteCandidates(batch);scene.dataset.spriteMode=spriteMode;scene.dataset.spriteCount=String(batch.records.length);installSpriteReview(batch,nativeArt);}const sceneParams=new URLSearchParams(location.search),allAuthored=sceneParams.get("scene")==="authored",stairsMode=sceneParams.get("stairs")||(allAuthored?"independent":null);if(stairsMode==="independent"){try{await installIndependentStairs(nativePixels,artW,artH);}catch(e){scene.dataset.stairArtwork="fallback";console.error("Independent stairs:",e);}}else if(stairsMode==="layers")installStairForeground(scene,nativePixels,artW,artH);
 const params=sceneParams,regionEnabled=name=>params.get(name)==="independent"||(allAuthored&&!params.has(name)),phaseAEnabled=spriteMode!=="review"&&spriteMode!=="preview"&&params.get("phaseA")!=="legacy"&&params.get("desk")!=="legacy"&&params.get("chair")!=="legacy";
 let phaseAArt=null;if(phaseAEnabled){try{phaseAArt=await loadPhaseA(artW,artH);}catch(e){scene.dataset.phaseA="fallback";console.warn("Phase A assets:",e);}}
 let loungeArt=null;if(spriteMode!=="review"&&spriteMode!=="preview"&&params.get("phaseA")!=="legacy"&&params.get("lounge")!=="legacy"){try{loungeArt=await prepareAuthoredLounge(artW,artH,worldObjectMode);}catch(e){scene.dataset.authoredLounge="fallback";console.warn("Authored lounge assets:",e);}}
 let kitchenArt=null;if(regionEnabled("kitchen")&&spriteMode!=="review"&&spriteMode!=="preview"){try{kitchenArt=await loadKitchen(artW,artH);}catch(e){scene.dataset.kitchenArtwork="fallback";console.warn("Kitchen assets:",e);}}
 let greenhouseArt=null;if(regionEnabled("greenhouse")&&spriteMode!=="review"&&spriteMode!=="preview"){try{greenhouseArt=await loadGreenhouse(artW,artH);}catch(e){scene.dataset.greenhouseArtwork="fallback";console.warn("Greenhouse assets:",e);}}
 let labArt=null;if(regionEnabled("lab")&&spriteMode!=="review"&&spriteMode!=="preview"){try{labArt=await loadLab(artW,artH);}catch(e){scene.dataset.labArtwork="fallback";console.warn("Lab assets:",e);}}
 let observatoryArt=null;if(regionEnabled("observatory")&&spriteMode!=="review"&&spriteMode!=="preview"){try{observatoryArt=await loadObservatory(artW,artH);}catch(e){scene.dataset.observatoryArtwork="fallback";console.warn("Observatory assets:",e);}}
 let outdoorArt=null;if(regionEnabled("outdoor")&&spriteMode!=="review"&&spriteMode!=="preview"){try{outdoorArt=await loadOutdoor(artW,artH);}catch(e){scene.dataset.outdoorArtwork="fallback";console.warn("Outdoor assets:",e);}}
 let wallArt=null;if(regionEnabled("walls")&&spriteMode!=="review"&&spriteMode!=="preview"){try{wallArt=await loadWalls(artW,artH);}catch(e){scene.dataset.wallArtwork="fallback";console.warn("Wall assets:",e);}}
 if(worldObjectMode){try{const chairArt=await loadAuthoredChair();installWorldObjects(scene,nativePixels,artW,artH,chairArt,loungeArt,kitchenArt,greenhouseArt,labArt,observatoryArt,outdoorArt,wallArt);}catch(e){scene.dataset.worldObjects="fallback";console.error("World objects:",e);}}
 if(loungeArt)finishAuthoredLounge(scene,artW,artH,loungeArt,scene.dataset.worldObjects==="ready");
 if(kitchenArt)finishKitchen(scene,artW,artH,kitchenArt,scene.dataset.worldObjects==="ready");
 if(greenhouseArt)finishGreenhouse(scene,artW,artH,greenhouseArt,scene.dataset.worldObjects==="ready");
 if(labArt)finishLab(scene,artW,artH,labArt,scene.dataset.worldObjects==="ready");
 if(observatoryArt)finishObservatory(scene,artW,artH,observatoryArt,scene.dataset.worldObjects==="ready");
 if(outdoorArt)finishOutdoor(scene,artW,artH,outdoorArt,scene.dataset.worldObjects==="ready");
 if(wallArt)finishWalls(scene,artW,artH,wallArt,scene.dataset.worldObjects==="ready");
 if(phaseAArt){try{installPhaseA(scene,artW,artH,phaseAArt);}catch(e){scene.dataset.phaseA="fallback";console.warn("Phase A integration:",e);}}
 if(!phaseAReady&&!worldObjectMode&&spriteMode!=="review"&&spriteMode!=="preview"&&params.get("chair")!=="legacy"){try{installStandaloneChair(scene,nativePixels,artW,artH,await loadAuthoredChair());try{await installAuthoredDesk(scene,artW,artH);}catch(e){scene.dataset.authoredDesk="fallback";console.warn("Independent workstation:",e);}}catch(e){scene.dataset.authoredChair="fallback";console.warn("Independent chair:",e);}}
 if(scene.dataset.worldObjects!=="ready"&&new URLSearchParams(location.search).get("rails")==="independent"){try{installIndependentRailings(nativePixels,artW,artH);}catch(e){scene.dataset.railArtwork="fallback";console.error("Independent railings:",e);}}
 scene.dataset.depthRefined="true";scene.dataset.depthStats=JSON.stringify(stats);receiverMask=null;shadowLayer.style.maskImage=shadowReceiverMask();shadowLayer.style.webkitMaskImage=shadowReceiverMask();exhaustLayer.style.maskImage=shadowReceiverMask();exhaustLayer.style.webkitMaskImage=shadowReceiverMask();draftMask?.refreshBaseline?.();place();renderCleaner();renderVisitor();if(pointerLast&&!cursor.hidden)positionCursor(pointerLast.x,pointerLast.y);installDepthAudit(stats);}catch(e){scene.dataset.depthRefined="error";console.error("Depth refinement:",e);}};
function installDepthAudit(stats){
 if(!new URLSearchParams(location.search).has("depth"))return;
 const c=document.createElement("canvas");c.width=1670;c.height=941;c.className="geometry-debug";c.style.zIndex="10000";c.setAttribute("aria-hidden","true");scene.append(c);
 const g=c.getContext("2d");g.scale(c.width/mapWidth,c.height/mapHeight);g.lineWidth=.6;
 function outline(p,color){g.strokeStyle=color;g.beginPath();g.moveTo(...p[0]);for(const v of p.slice(1))g.lineTo(...v);g.closePath();g.stroke();}
 for(const o of occluderBounds){outline(o.poly,"#ffad5870");if(o.detailRows){g.fillStyle="#75f5ff70";paintSilhouette(g,o);}else outline(silhouette(o),"#75f5ff");}
 const label=document.createElement("span");label.style.cssText="position:fixed;left:12px;top:12px;z-index:10002;background:#172338ee;color:#fff;padding:8px;font:12px monospace;pointer-events:none";
 label.textContent="Orange: seed / cyan: native mask or source-edge contour | "+stats.filter(v=>v.adjusted).length+" objects refined, "+stats.reduce((n,v)=>n+v.adjusted,0)+" adjusted contour samples";root.append(label);
}
nativeArt.crossOrigin="anonymous";nativeArt.src="assets/environments/house-clean-v1.png";
function paletteMatch(k,r,g,b){if(k==="cyan")return (b>r+20&&g>r+12&&b>95)||(r>185&&g>210&&b>215);if(k==="gold")return (r>155&&g>75&&r>b+35&&g>b+5)||(r>225&&g>205&&b>155);if(k==="water")return b>r+24&&g>r+14&&b>80;if(k==="fallwater")return (b>r+12&&b>g+4&&b>95&&g>50)||(b>150&&g>130&&b>r+8)||(r>200&&g>210&&b>225);if(k==="leaf")return g>r+12&&g>b+6;if(k==="lamp")return r>145&&g>85&&r>b+30&&g>b+12;return true;}
const toNative=p=>p.map(([x,y])=>[x*1670/mapWidth,y*941/mapHeight]);
function sourceSpec(name){
 const id=effects[name][0],direct=definitions[{"globe":"search-globe"}[id]||id];if(direct)return direct;
 const names={kitchen:["kitchen-counter"],reactor:["lab-reactor"],workbench:["lab-workbench-tools"]}[id];
 if(names)return {polys:names.map(n=>toNative(occluderByName.get(n).poly)),kind:id,key:id==="reactor"?"cyan":null};
 const regions={pond:[[151,342],[204,331],[255,343],[260,357],[225,375],[183,373],[151,360]],portal:[[263,121],[283,113],[296,130],[296,175],[280,184],[263,169]],greenhouse:[[620,104],[755,104],[766,158],[632,166]],stairs:floorZones.stairFloor};
 if(regions[id])return {polys:[toNative(regions[id])],kind:id,key:{pond:"water",portal:"cyan",greenhouse:"leaf",stairs:null}[id]};
 return null;
}
function prepareEffect(name){return preparePatch(name,sourceSpec(name));}
function preparePatch(name,spec){if(preparedEffects.has(name))return preparedEffects.get(name);if(!nativePixels||!spec)return null;
 const all=spec.polys.flat(),x=Math.max(0,Math.floor(Math.min(...all.map(p=>p[0])))),y=Math.max(0,Math.floor(Math.min(...all.map(p=>p[1])))),w=Math.min(artW-x,Math.ceil(Math.max(...all.map(p=>p[0])))-x+1),h=Math.min(artH-y,Math.ceil(Math.max(...all.map(p=>p[1])))-y+1);
 const mask=new Uint8Array(w*h),rgba=new Uint8ClampedArray(w*h*4);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const p=((y+j)*artW+x+i)*4,k=j*w+i;if(spec.polys.some(v=>inPolygon([x+i+.5,y+j+.5],v))&&paletteMatch(spec.key,nativePixels[p],nativePixels[p+1],nativePixels[p+2])){mask[k]=1;rgba.set(nativePixels.subarray(p,p+4),k*4);}}
  const o={...spec,x,y,w,h,mask,rgba};preparedEffects.set(name,o);return o;
}
function reactionFrame(o,t){const out=o.rgba.slice();if(t<=0||t>=1)return out;const a=Math.sin(Math.PI*t),phase=Math.floor(t*14)/14;
 for(let j=0;j<o.h;j++)for(let i=0;i<o.w;i++){const k=j*o.w+i;if(!o.mask[k])continue;const p=k*4;let sy=j,sx=i,delta=0;
 switch(o.kind){
 case "compress":sy=j-Math.round(2*a*Math.sin(Math.PI*j/o.h)*Math.sin(Math.PI*i/o.w));delta=-6*a;break;
 case "screen":delta=a*(3+18*Math.exp(-Math.pow((j-phase*o.h)/3,2)));break;
 case "globe":delta=a*(3+16*(.5+.5*Math.cos(i*.25-phase*6.28)));break;
 case "orbit":delta=a*(4+17*(.5+.5*Math.cos(Math.atan2(j-o.h/2,i-o.w/2)*3-phase*6.28)));break;
 case "focus":delta=a*(2+12*Math.exp(-Math.pow((i-phase*o.w)/9,2)));break;
 case "pond":{const r=Math.hypot((i-o.w*.5),2*(j-o.h*.5));delta=a*9*Math.cos(r*.34-phase*16);sx=i+Math.round(a*Math.sin(r*.22-phase*10));break;}
 case "greenhouse":sx=i+Math.round(a*Math.sin(j*.18)*Math.sin(phase*6.28));delta=2*a;break;
 case "stairs":delta=a*7*Math.exp(-Math.pow((j-phase*o.h)/6,2));break;
 case "portal":case "reactor":delta=a*(4+15*(.5+.5*Math.cos(j*.13-phase*8)));break;
 case "workbench":delta=a*9*Math.exp(-Math.pow((i-phase*o.w)/8,2));break;
 case "kitchen":delta=a*5*Math.exp(-Math.pow((i-phase*o.w)/14,2));break;
 default:delta=5*a;
 }
 const q=sy*o.w+sx,from=sx>=0&&sx<o.w&&sy>=0&&sy<o.h&&o.mask[q]?q*4:p;
 for(let c=0;c<3;c++)out[p+c]=Math.max(0,Math.min(255,o.rgba[from+c]+delta));out[p+3]=o.rgba[p+3];
 }return out;
}
// Independent native-pixel ambient channels; original artwork and actor depth stay fixed.
const ambientChannels=[
 {name:"pond",source:"Koi pond",kind:"water",period:2400,offset:.15},
 {name:"waterfalls",kind:"waterfall",lipY:354,fadeY:6,poly:[[68,348],[74,343],[82,342],[90,346],[94,349],[91,354],[88,364],[89,449],[84,455],[67,455],[64,450],[65,375],[66,354]],period:1350,offset:0.2},
 {name:"waterfall-pond",kind:"waterfall",lipY:393,fadeY:6,poly:[[207,384],[226,381],[235,385],[239,393],[241,471],[210,471],[209,395]],period:1450,offset:0.37},
 {name:"waterfall-distant-left",kind:"waterfall",lipY:81,fadeY:3,poly:[[30,78],[35,76],[44,74],[43,77],[38,81],[39,124],[30,129]],period:1900,offset:0.61},
 {name:"waterfall-city",kind:"waterfall",lipY:50,fadeY:3,poly:[[769,48],[772,47],[776,48],[775,66],[769,66]],period:1650,offset:0.48},
 {name:"waterfall-distant-right",kind:"waterfall",lipY:105,fadeY:3,poly:[[802,102],[807,101],[813,103],[813,145],[806,146],[806,105]],period:1850,offset:0.78},
 {name:"waterfall-distant-low",kind:"waterfall",lipY:413,fadeY:3,poly:[[798,407],[805,407],[812,410],[812,445],[805,447],[803,413]],period:1750,offset:0.08},
 {name:"desk-globe",occluder:"desk-side-globe",kind:"globe",key:"cyan",period:3600,offset:.42},
 {name:"telescope-focus",source:"Telescope",kind:"optics",period:6900,offset:.12},
 {name:"observatory-console",occluder:"observatory-console",kind:"terminal",key:"cyan",period:5300,offset:.76},
 {name:"globe",source:"Search globe",kind:"globe",period:3500,offset:.12},
 {name:"monitors",source:"Workstation",kind:"terminal",period:4600,offset:.51},
 {name:"portal",source:"Portal",kind:"portal",period:2000,offset:.26},
 {name:"reactor",source:"Lab reactor",kind:"reactor",period:3900,offset:.68},
 {name:"greenhouse",source:"Greenhouse",kind:"foliage",period:5800,offset:.31},
 ...["lounge-left-plant","lounge-plant","portal-side-plant","observatory-small-plant","east-large-plant","east-plant","desk-far-plant","desk-front-planter","desk-small-planter","terrace-planter","lab-right-plant"].map((name,i)=>({name,occluder:name,kind:"foliage",key:"leaf",period:3900+i*211,offset:(i*.173)%1})),
 ...["terrace-lantern","pond-lantern","desk-front-lantern"].map((name,i)=>({name,occluder:name,kind:"lantern",key:"lamp",period:1900+i*370,offset:i*.29}))
];
const ambientLayer=document.createElement("div");ambientLayer.className="ambient-fx";ambientLayer.hidden=true;ambientLayer.setAttribute("aria-hidden","true");scene.append(ambientLayer);
const ambientPatches=new Map();let ambientElapsed=0,ambientStep=-1;
function ambientSpec(ch){
 // Restrict falling water to blue/cyan pixels immediately below the pond
 // and its visible outer lip; never alter the surrounding island/sky pixels.
 if(ch.kind==="waterfall")return {polys:[toNative(ch.poly)],key:"fallwater",kind:ch.kind,lipY:ch.lipY*941/mapHeight,fadeY:ch.fadeY*941/mapHeight};
 if(ch.source)return sourceSpec(ch.source);
 const o=occluderByName.get(ch.occluder);
 return o?{polys:[toNative(o.poly)],key:ch.key,kind:ch.kind}:null;
}
function ambientFrame(o,kind,phase){
 const out=o.rgba.slice(),angle=phase*Math.PI*2;
 for(let j=0;j<o.h;j++)for(let i=0;i<o.w;i++){
  const k=j*o.w+i;if(!o.mask[k])continue;
  const p=k*4,u=i/Math.max(1,o.w-1),v=j/Math.max(1,o.h-1);
  let sx=i,sy=j,d=0;
  switch(kind){
   case "water":{
    const wave=Math.sin(i*.16+j*.31-angle)+.42*Math.sin(i*.37-j*.23+angle*2);
    sx+=Math.round(3*wave);sy+=Math.round(2*Math.sin(i*.16+j*.17-angle));
    const crest=Math.pow(Math.max(0,Math.cos(j*.43+i*.065-angle*2)),10);
    const glint=Math.pow(Math.max(0,Math.cos(i*.12-j*.22+angle)),6);
    d=9*wave+32*crest*(.25+.75*glint);break;
   }
   case "waterfall":{
    // The surface approaches the edge slowly, turns over it, then joins the
    // established vertical curtain. All three use one continuous wave phase.
    const y=o.y+j+.5, rel=(y-o.lipY)/o.fadeY;
    const lane=.65+.35*Math.sin(i*.18+Math.sin(i*.075));
    const flow=j*.24-angle*3+i*.04;
    if(rel>=1){
     // Accepted falling-water renderer: retain exactly its original samples.
     const drift=3*Math.sin(flow);
     const sampleY=j+drift,y0=Math.floor(sampleY),mix=sampleY-y0;
     const rowPixel=y=>y>=0&&y<o.h&&o.mask[y*o.w+i]&&o.y+y+.5>o.lipY?(y*o.w+i)*4:p;
     const a=rowPixel(y0),b=rowPixel(y0+1);
     const light=10*Math.sin(flow)+44*Math.pow(Math.max(0,Math.cos(flow)),3)*lane;
     for(let c=0;c<3;c++){
      const shifted=o.rgba[a+c]*(1-mix)+o.rgba[b+c]*mix;
      out[p+c]=o.rgba[p+c]+(shifted-o.rgba[p+c]+light);
     }
     continue;
    }
    const clamp=t=>Math.max(0,Math.min(1,t));
    const smooth=t=>t*t*(3-2*t);
    // A narrow, staggered stream of surface ripples rolls over the lip.
    // Use the native painted water boundary per column; do not create foam
    // outside the existing silhouette or alter the established curtain.
    const top=o.spillTop?o.spillTop[i]:0;
    const start=Math.max(o.lipY-2.0*o.fadeY,o.y+top-.5);
    const span=Math.max(2,o.lipY-start);
    const enter=smooth(clamp((y-start)/Math.max(2,.34*span)));
    const approach=clamp((y-start)/span);
    const turn=smooth(clamp((rel+.65)/1.65));
    const join=smooth(clamp(rel));
    // Higher spatial frequency upstream means slower apparent travel.
    // At the seam both phase and phase derivative match the old curtain.
    // Adjacent flow lanes are staggered so the crest is never a white bar.
    const bend=Math.max(0,1-rel);
    const stagger=(.42*Math.sin(i*.18)+.20*Math.sin(i*.43))*Math.min(1,bend*bend);
    const surfaceFlow=flow-.19*o.fadeY*bend*bend+stagger;
    const ripple=Math.sin(surfaceFlow);
    const crest=Math.pow(Math.max(0,Math.cos(surfaceFlow)),5);
    const trough=Math.pow(Math.max(0,-Math.cos(surfaceFlow)),3);
    const thread=.58+.42*Math.pow(.5+.5*Math.sin(i*.32+Math.sin(i*.10)),2);
    // Keep the pond texture legible, then elongate the same features
    // vertically as they pass over the edge. No spray or opacity pulses.
    const driftX=.72*enter*(1-turn)*Math.sin(surfaceFlow+i*.08);
    const driftY=(.65+2.35*turn)*enter*ripple;
    const xx=i+driftX,yy=j+driftY,x0=Math.floor(xx),y0=Math.floor(yy);
    const fx=xx-x0,fy=yy-y0;
    const pixel=(x,y,curtain=false)=>x>=0&&x<o.w&&y>=0&&y<o.h&&o.mask[y*o.w+x]&&(!curtain||o.y+y+.5>o.lipY)?(y*o.w+x)*4:p;
    const aa=pixel(x0,y0),ab=pixel(x0+1,y0),ba=pixel(x0,y0+1),bb=pixel(x0+1,y0+1);
    // A small moving glint and its darker trailing trough make the actual
    // bend readable even when the static source is already very bright.
    const roll=Math.sin(Math.PI*clamp((rel+1.05)/2.05));
    // Soft cyan shoulders and a narrow pearl reflection follow the same
    // rolling crest. Break the highlight into smoothly connected short
    // threads rather than a flat white stripe or random sparkles.
    const shoulder=Math.pow(Math.max(0,Math.cos(surfaceFlow+.36)),3);
    const pearl=Math.pow(Math.max(0,Math.cos(surfaceFlow-.12)),12);
    const lace=.72+.28*Math.cos(i*.29+.6*Math.sin(i*.13));
    const reflection=enter*crest*thread*(17+9*approach+5*turn);
    const softLight=enter*shoulder*thread*roll*4;
    const edgeLight=enter*pearl*lace*roll*7;
    const shade=enter*(5*ripple-(3+6*roll)*trough);
    const sy=j+3*Math.sin(flow),cy=Math.floor(sy),cf=sy-cy;
    const ca=pixel(i,cy,true),cb=pixel(i,cy+1,true);
    const curtainLight=10*Math.sin(flow)+44*Math.pow(Math.max(0,Math.cos(flow)),3)*lane;
    for(let c=0;c<3;c++){
     const base=o.rgba[p+c];
     const surface=(o.rgba[aa+c]*(1-fx)+o.rgba[ab+c]*fx)*(1-fy)+(o.rgba[ba+c]*(1-fx)+o.rgba[bb+c]*fx)*fy;
     // Preserve source chroma: favor aqua on the soft reflection and
     // pearl on the crest, with a gentle highlight shoulder near white.
     const light=reflection+softLight*(c===0?.52:c===1?1:.86)+edgeLight*(c===0?.86:c===1?1:.92);
     const headroom=255-base;
     const highlight=light*(.68+.32*Math.min(1,headroom/48));
     const surfaceDelta=enter*(.78+.22*turn)*(surface-base)+shade+highlight;
     const curtain=o.rgba[ca+c]*(1-cf)+o.rgba[cb+c]*cf;
     const curtainDelta=curtain-base+curtainLight;
     out[p+c]=base+(1-join)*surfaceDelta+join*curtainDelta;
    }
    continue;
   }
   case "orbit":{
    const a=Math.atan2((v-.5)*1.3,u-.5),radius=Math.hypot(u-.5,v-.5);
    d=5*Math.sin(angle)+33*Math.pow(Math.max(0,Math.cos(a-angle-radius*5)),14);break;
   }
   case "globe":{
    // Rolling longitude lines on the existing sphere, with curved apparent
    // speed at its edges; retain its traced silhouette and pedestal.
    const x=2*u-1,latitude=2*v-1,lon=Math.asin(Math.max(-1,Math.min(1,x)));
    const band=Math.cos(lon*8-angle*2);
    sx+=Math.round(3*Math.sin(lon-angle)*Math.max(0,1-x*x));
    d=5*Math.sin(angle)+30*Math.pow(Math.max(0,band),12)*(1-.45*Math.abs(latitude));break;
   }
   case "optics":{
    const axial=u-v*.65,focus=.35+.22*Math.sin(angle);
    sx+=Math.round(2*Math.sin(angle)*Math.sin(Math.PI*u));
    sy-=Math.round(Math.sin(angle)*Math.sin(Math.PI*u));
    d=19*Math.exp(-Math.pow((axial-focus)*19,2))-3+4*Math.sin(angle);break;
   }
   case "terminal":{
    const screen=Math.min(2,Math.floor(u*3)),scan=(v-phase+screen*.31+2)%1;
    d=2*Math.sin(angle+screen*2)+10*Math.exp(-Math.pow((scan-.5)*22,2));
    if((Math.floor(i/3)+Math.floor(j/2)*7+screen*11)%31===0&&Math.floor(phase*8+screen)%3===0)d+=9;break;
   }
   case "portal":{
    const a=Math.atan2(v-.5,u-.5),r=Math.hypot(u-.5,v-.5);
    sx+=Math.round(3*Math.cos(a+angle));sy+=Math.round(3*Math.sin(a+angle));
    const swirl=Math.cos(3*a-r*22+angle*2);
    d=8*Math.sin(angle)+32*Math.pow(Math.max(0,swirl),7);break;
   }
   case "reactor":d=4*Math.sin(angle)+12*Math.pow(Math.max(0,Math.cos(j*.18-angle*2)),6);break;
   case "foliage":{
    const bend=(1-v)*(1-v)*Math.sin(angle+i*.045);sx+=Math.round(2*bend);d=5*bend;break;
   }
   case "lantern":d=5*Math.sin(angle)+3*Math.sin(angle*3+.7)+2*Math.sin(angle*7);break;
  }
  const q=sy*o.w+sx,from=sx>=0&&sx<o.w&&sy>=0&&sy<o.h&&o.mask[q]?q*4:p;
  for(let c=0;c<3;c++)out[p+c]=o.rgba[from+c]+d;
  // Preserve original alpha and all pixels outside the contour.
 }
 return out;
}
function ensureAmbient(ch){
 if(ambientPatches.has(ch.name))return ambientPatches.get(ch.name);
 const o=preparePatch("ambient:"+ch.name,ambientSpec(ch));if(!o)return null;
 if(ch.kind==="waterfall"){
  // Trace the upstream water boundary per native column once, not each frame.
  o.spillTop=new Int16Array(o.w).fill(o.h);
  for(let i=0;i<o.w;i++)for(let j=0;j<o.h;j++)if(o.mask[j*o.w+i]){o.spillTop[i]=j;break;}
 }
 const canvas=document.createElement("canvas");canvas.width=o.w;canvas.height=o.h;canvas.dataset.ambient=ch.name;
 canvas.style.cssText="left:"+o.x/artW*100+"%;top:"+o.y/artH*100+"%;width:"+o.w/artW*100+"%;height:"+o.h/artH*100+"%";
 ambientLayer.insertBefore(canvas,koiLayer);const g=canvas.getContext("2d"),patch={o,canvas,g,last:-1};
 ambientPatches.set(ch.name,patch);return patch;
}
// A small original pixel-art swimming cycle is rendered above the pond.
// Paths are validated against the water polygon; fish don't cross the bank.
// Do not modify/erase the baked source fish: these are additional tiny koi.
const pondSwimPoly=[[157,345],[204,335],[249,346],[252,358],[224,369],[185,368],[157,358]];
const koiSwimmers=[
 {cx:193,cy:352,rx:17,ry:6,period:9500,offset:.11,colors:["#f9e5b7","#e89d66","#9b5649"]},
 {cx:224,cy:355,rx:14,ry:6,period:12400,offset:.63,colors:["#e5e8dc","#df8461","#987173"]},
 {cx:207,cy:359,rx:11,ry:5,period:10800,offset:.36,colors:["#e9be77","#f6dda8","#ae6d4a"]}
];
function koiPose(f,ms){
 const a=(ms/f.period+f.offset)*Math.PI*2;
 return {x:f.cx+f.rx*Math.cos(a),y:f.cy+f.ry*Math.sin(a),angle:Math.atan2(f.ry*Math.cos(a),-f.rx*Math.sin(a)),tail:Math.sin(ms*.016+f.offset*6.28)};
}
const koiLayer=document.createElement("canvas");koiLayer.width=1670;koiLayer.height=941;koiLayer.dataset.ambientMotion="koi";koiLayer.style.cssText="inset:0;width:100%;height:100%;pointer-events:none";
ambientLayer.append(koiLayer);const koiG=koiLayer.getContext("2d");
function drawKoi(ms){
 const g=koiG;g.clearRect(0,0,koiLayer.width,koiLayer.height);g.save();g.scale(1670/mapWidth,941/mapHeight);
 g.beginPath();g.moveTo(...pondSwimPoly[0]);for(const p of pondSwimPoly.slice(1))g.lineTo(...p);g.closePath();g.clip();
 for(const f of koiSwimmers){
  const p=koiPose(f,ms);g.save();g.translate(Math.round(p.x*2)/2,Math.round(p.y*2)/2);g.rotate(p.angle);
  g.globalAlpha=.88;g.fillStyle=f.colors[2];g.fillRect(-2,-1,5,3);g.fillRect(-3,0,1,1);
  g.fillStyle=f.colors[0];g.fillRect(-2,-1,4,2);g.fillRect(1,0,2,1);
  g.fillStyle=f.colors[1];g.fillRect(-1,-1,1.5,2);g.fillRect(-3,Math.round(p.tail),1,1);
  g.fillStyle=f.colors[0];g.fillRect(-4,Math.round(p.tail),1.5,1.5);
  g.fillStyle="#34465a";g.fillRect(2,-.5,.5,.5);
  g.restore();
 }
 g.restore();
}
// Independent bounded additive pixel cels; preserve the original artwork and depth.
const propMotionSpecs=[
 {id:"coffee-steam",source:"Sofa",rect:[279,244,73,17]},
 {id:"kitchen-steam",source:"Kitchen",rect:[143,157,32,24]},
 {id:"greenhouse-water",source:"Greenhouse",rect:[643,119,72,37]},
 {id:"workbench-tools",source:"Workbench",rect:[570,385,39,18]}
];
const propMotion=propMotionSpecs.map(spec=>{
 const [x,y,w,h]=spec.rect,canvas=document.createElement("canvas");
 canvas.width=w*2;canvas.height=h*2;canvas.dataset.ambientMotion=spec.id;
 canvas.style.cssText="left:"+x/mapWidth*100+"%;top:"+y/mapHeight*100+"%;width:"+w/mapWidth*100+"%;height:"+h/mapHeight*100+"%";
 ambientLayer.append(canvas);return {...spec,canvas,g:canvas.getContext("2d")};
});
function propPixel(g,x,y,w,h,color,alpha=1){
 g.globalAlpha=alpha;g.fillStyle=color;g.fillRect(Math.round(x*2)/2,Math.round(y*2)/2,w,h);g.globalAlpha=1;
}
function steamCels(g,ms,x,y,period,offset){
 for(let i=0;i<4;i++){
  const f=(ms/period+offset+i/4)%1,px=x+Math.sin(f*6.28+i*.6)*1.8,py=y-f*13,alpha=.52*Math.sin(Math.PI*f);
  propPixel(g,px,py,1.5,1,"#e8dfcf",alpha);
  propPixel(g,px+.5,py-1,1,1,"#f5eadb",alpha*.77);
  if(f>.3)propPixel(g,px-1,py-1.5,.5,1,"#b7c7cb",alpha*.64);
 }
}
function drawPropMotion(ms){
 for(const {g,canvas,rect,id,source} of propMotion){
  canvas.hidden=activeEffects.has(source)||(labReady&&id==="workbench-tools")||(id==="coffee-steam"&&authoredLoungeReady&&["table-mug-left","table-mug-right"].every(id=>worldObjectParts.get(id)?.every(c=>c.hidden)));if(canvas.hidden)continue;
  g.clearRect(0,0,canvas.width,canvas.height);g.save();g.scale(2,2);g.translate(-rect[0],-rect[1]);
  if(id==="coffee-steam"){
   steamCels(g,ms,288,260,2300,.09);steamCels(g,ms,344,260,2700,.61);
  }else if(id==="kitchen-steam"){
   steamCels(g,ms,155,178,1900,.21);steamCels(g,ms,163,178,2350,.58);
  }else if(id==="greenhouse-water"){
   if((ms%8700)/8700<.48)for(let i=0;i<7;i++){
    const f=(ms/950+i*.147)%1,x=660+i*6+Math.sin(i*2.1)*2+f*3,y=122+f*23+i%2;
    propPixel(g,x,y,.5,1.5,"#abd6dc",.72*Math.sin(Math.PI*f));
    propPixel(g,x,y+1,.5,.5,"#e5f2df",.45*Math.sin(Math.PI*f));
   }
  }else if(id==="workbench-tools"){
   const phase=(ms%3200)/3200;
   propPixel(g,586,399,1,1,phase<.5?"#d0e6a1":"#809f96",.85);
   if(phase<.35)for(let i=0;i<4;i++){
    const f=(phase/.35+i*.21)%1,angle=-Math.PI*(.21+i*.19),dist=1+f*10,x=591+Math.cos(angle)*dist,y=400+Math.sin(angle)*dist;
    propPixel(g,x,y,.5,1,"#ffdc9a",1-f);
    if(f<.4)propPixel(g,x-.5,y+.5,1.5,.5,"#e8b97c",.7*(1-f));
   }
  }
  g.restore();
 }
}
// Source-art articulation: remove only the selected original pixels, reconstruct
// their exposed backing from neighboring source pixels, and move the original cel.
const articulated=new Map();
const rgbAt=(x,y)=>{const p=(Math.round(y)*artW+Math.round(x))*4;return [nativePixels[p],nativePixels[p+1],nativePixels[p+2]];};
function buildArticulation(id,rect,predicate,pivot,mode,source,options={}){
 const [rx,ry,rw,rh]=rect.map(Math.round),x=Math.max(0,rx),y=Math.max(0,ry),w=Math.min(artW,rx+rw)-x,h=Math.min(artH,ry+rh)-y;
 if(w<=0||h<=0)return null;
 const mask=new Uint8Array(w*h);
 let count=0;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const p=((y+j)*artW+x+i)*4;
  if(predicate(nativePixels[p],nativePixels[p+1],nativePixels[p+2],x+i,y+j)){mask[j*w+i]=1;count++;}
 }
 if(count<12||count>w*h*.62)return null;
 // Fill small isolated holes inside a selected silhouette, not exterior gaps.
 const seed=mask.slice();
 for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
  const k=j*w+i;if(!seed[k]&&seed[k-1]&&seed[k+1]&&seed[k-w]&&seed[k+w])mask[k]=1;
 }
 const canvas=document.createElement("canvas"),sprite=document.createElement("canvas"),back=document.createElement("canvas");
 canvas.width=sprite.width=back.width=w;canvas.height=sprite.height=back.height=h;
 canvas.dataset.articulation=id;canvas.style.cssText="left:"+x/artW*100+"%;top:"+y/artH*100+"%;width:"+w/artW*100+"%;height:"+h/artH*100+"%";
 const sg=sprite.getContext("2d"),bg=back.getContext("2d"),g=canvas.getContext("2d");
 const si=sg.createImageData(w,h),bi=bg.createImageData(w,h);
 // Source sprite and removal mask are separate. A narrow expanded removal
 // contour prevents stationary antialiased remnants around moving objects.
 const removed=mask.slice();
 if(options.remove)for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(options.remove(x+i,y+j))removed[j*w+i]=1;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=j*w+i,p=((y+j)*artW+x+i)*4;
  if(mask[k]){
   si.data.set(nativePixels.subarray(p,p+4),k*4);
   if(options.spritePixel){const rgb=options.spritePixel(x+i,y+j);if(rgb)for(let c=0;c<3;c++)si.data[k*4+c]=rgb[c];}
  }
  if(!removed[k]||mode==="sway")continue;
  const repaired=options.repair?.(x+i,y+j);
  if(repaired){for(let c=0;c<3;c++)bi.data[k*4+c]=repaired[c];bi.data[k*4+3]=255;continue;}
  // Fixed source ring/core geometry needs no speculative background repair.
  if(mode==="orbit"){bi.data.set(nativePixels.subarray(p,p+4),k*4);continue;}
  const rgb=[0,0,0];let weight=0;
  for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
   for(let d=1;d<=90;d++){
    const xx=i+dx*d,yy=j+dy*d;
    if(xx<0||yy<0||xx>=w||yy>=h)break;
    if(removed[yy*w+xx])continue;
    const q=((y+yy)*artW+x+xx)*4,z=1/Math.sqrt(d);
    for(let c=0;c<3;c++)rgb[c]+=nativePixels[q+c]*z;
    weight+=z;break;
   }
  }
  for(let c=0;c<3;c++)bi.data[k*4+c]=weight?rgb[c]/weight:nativePixels[p+c];bi.data[k*4+3]=255;
 }
 sg.putImageData(si,0,0);bg.putImageData(bi,0,0);
 g.imageSmoothingEnabled=false;ambientLayer.insertBefore(canvas,koiLayer);
 const o={id,x,y,w,h,canvas,g,sprite,back,pivot:[pivot[0]-x,pivot[1]-y],mode,source,count};
 if(mode==="sway")prepareCanopyWarp(o,mask);
 articulated.set(id,o);return o;
}
// These traces are measured against the actual 1670×941 clean plate.
const canopyTrace=[[15,527],[23,497],[45,486],[45,460],[76,454],[78,431],[101,429],[109,409],[139,413],[153,402],[177,406],[199,409],[217,402],[239,410],[245,436],[264,441],[280,452],[290,481],[286,512],[275,528],[247,525],[228,539],[200,549],[181,541],[166,532],[152,547],[130,538],[111,552],[90,556],[79,570],[54,570],[53,554],[28,556],[15,542]];
const ringPaths=[[[847,219],[852,209],[865,199],[883,190],[911,175],[938,164],[965,153],[993,143],[1025,133],[1050,131],[1071,132],[1080,139],[1077,149],[1064,160],[1045,173],[1022,184],[996,195],[968,205],[941,214],[913,223],[886,228],[864,228],[852,225],[847,219]],[[881,219],[885,209],[898,199],[920,189],[945,179],[968,171],[987,171],[1002,175],[1014,184],[1020,196],[1024,210],[1015,222],[1000,230],[977,237],[954,239],[929,239],[906,236],[890,231],[882,225],[881,219]],[[941,164],[945,166],[955,163],[965,158],[987,152],[1010,146],[1035,139],[1058,137],[1069,144],[1073,154],[1072,167],[1071,175],[1062,188],[1048,200],[1024,215]]];
const windmillBlades=[[[163,9],[166,8],[171,12],[178,23],[180,34],[178,44],[174,43],[168,36],[165,25],[163,15]],[[186,47],[191,47],[201,49],[216,54],[222,58],[219,60],[206,60],[194,57],[185,53]],[[173,53],[175,56],[173,62],[163,72],[150,81],[147,80],[149,73],[156,65],[166,56]]];
const sourcePlanets=[
 {x:1010,y:141,r:21,cx:963,cy:180,tilt:-.36,ratio:.23,period:21000},
 {x:892,y:184,r:17,cx:963,cy:180,tilt:-.36,ratio:.23,period:21000},
 {x:1024,y:215,r:12,cx:966,cy:205,tilt:-.22,ratio:.38,period:27000},
 {x:1071,y:175,r:5,cx:966,cy:205,tilt:-.22,ratio:.38,period:27000}
];
function planetIndex(x,y,pad=0){return sourcePlanets.findIndex(p=>((x-p.x)/(p.r+pad))**2+((y-p.y)/(p.r+pad))**2<1.04);}
function inOrreryCore(x,y){return ((x-954)/32)**2+((y-209)/34)**2<1.06||(Math.abs(x-954)<8&&((y>167&&y<179)||(y>239&&y<262)));}
function nearRing(x,y){
 if(x<838||x>1089||y<120||y>247)return false;
 for(const path of ringPaths)for(let i=1;i<path.length;i++){
  const [ax,ay]=path[i-1],[bx,by]=path[i],dx=bx-ax,dy=by-ay;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
  if((x-ax-t*dx)**2+(y-ay-t*dy)**2<30.25)return true;
 }
 return false;
}
function splitOrrery(o){
 const {w,h,x,y,sprite}=o,src=sprite.getContext("2d").getImageData(0,0,w,h);
 const make=()=>{const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");return {c,g,data:g.createImageData(w,h)};};
 const parts=Array.from({length:sourcePlanets.length+2},make);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=(j*w+i)*4;if(!src.data[k+3])continue;
  const p=planetIndex(x+i,y+j),part=p>=0?parts[p+2]:inOrreryCore(x+i,y+j)?parts[1]:parts[0];
  part.data.data.set(src.data.subarray(k,k+4),k);
 }
 for(const part of parts)part.g.putImageData(part.data,0,0);
 o.parts=parts.map(p=>p.c);
 o.ringMotion=prepareOrrerySurface(o.parts[0]);o.coreMotion=prepareOrrerySurface(o.parts[1]);
}
function prepareOrrerySurface(canvas){
 const g=canvas.getContext("2d"),src=g.getImageData(0,0,canvas.width,canvas.height),out=g.createImageData(canvas.width,canvas.height),indices=[];
 out.data.set(src.data);for(let k=0;k<src.data.length;k+=4)if(src.data[k+3])indices.push(k);
 return {g,src,out,indices};
}
function rotateOrrerySurfaces(o,ms){
 const {x,y,w,ringMotion:ring,coreMotion:core}=o,phase=ms*Math.PI*2/12500;
 for(const k of ring.indices){
  const p=k/4,xx=x+p%w,yy=y+Math.floor(p/w),a=Math.atan2((yy-190)*2.4,xx-963);
  const band=Math.pow(Math.max(0,Math.cos(a-phase)),5),delta=23*band-4;
  for(let c=0;c<3;c++)ring.out.data[k+c]=ring.src.data[k+c]+delta;
 }
 ring.g.putImageData(ring.out,0,0);
 for(const k of core.indices){
  const p=k/4,i=p%w,j=Math.floor(p/w),xx=x+i,yy=y+j,v=(yy-209)/34;
  let q=k,mix=0;
  // Rotate the visible sphere's original surface texture through longitude,
  // not its silhouette, spindle, or the foreground gold orbital crossing.
  if(Math.abs(v)<.95){
   const half=32*Math.sqrt(1-v*v),u=(xx-954)/Math.max(1,half);
   if(Math.abs(u)<.94&&Math.abs(yy-(209-.36*(xx-954)))>3.1){
    const sx=Math.round(954+half*Math.sin(Math.asin(u)+phase))-x;
    const candidate=(j*w+sx)*4;
    if(sx>=0&&sx<w&&core.src.data[candidate+3]){
     q=candidate;mix=.68*Math.min(1,(1-Math.abs(u))*5,(1-Math.abs(v))*7);
     if(Math.hypot(xx-954,yy-209)<10)mix*=.4;
    }
   }
  }
  for(let c=0;c<3;c++)core.out.data[k+c]=core.src.data[k+c]*(1-mix)+core.src.data[q+c]*mix+3*Math.sin(phase);
 }
 core.g.putImageData(core.out,0,0);
}
function orbitPosition(p,ms){
 const a=ms*Math.PI*2/p.period,c=Math.cos(p.tilt),s=Math.sin(p.tilt),dx=p.x-p.cx,dy=p.y-p.cy;
 const u=dx*c+dy*s,v=(-dx*s+dy*c)/p.ratio;
 const U=u*Math.cos(a)-v*Math.sin(a),V=(u*Math.sin(a)+v*Math.cos(a))*p.ratio;
 return {x:p.cx+U*c-V*s,y:p.cy+U*s+V*c,rear:V<0};
}
// Warp an entire locally blended source patch rather than moving thousands of
// disjoint pink flower pixels. The original backdrop and highlights stay coherent.
function prepareCanopyWarp(o,mask){
 const {w,h,x,y}=o,n=w*h,dist=new Uint8Array(n);dist.fill(255);
 const queue=new Int32Array(n);let head=0,tail=0;
 for(let k=0;k<n;k++)if(mask[k]){dist[k]=0;queue[tail++]=k;}
 while(head<tail){const k=queue[head++],d=dist[k]+1;if(d>9)continue;
  const i=k%w,j=Math.floor(k/w);
  for(const q of [i?k-1:-1,i<w-1?k+1:-1,j?k-w:-1,j<h-1?k+w:-1])if(q>=0&&dist[q]===255){dist[q]=d;queue[tail++]=q;}
 }
 const raw=new Uint8ClampedArray(n*4);
 for(let j=0;j<h;j++){const p=((y+j)*artW+x)*4;raw.set(nativePixels.subarray(p,p+w*4),j*w*4);}
 o.warp={dist,raw,out:o.g.createImageData(w,h)};
}
function drawCanopy(o,ms){
 const {w,h,g,pivot:[cx,cy],warp:{dist,raw,out}}=o;out.data.fill(0);
 for(let j=0;j<h;j++){
  const f=Math.max(0,Math.min(1,(cy-j)/Math.max(1,cy)));
  const breeze=(6*Math.sin(ms/1450+j*.008)+2*Math.sin(ms/780-j*.013))*f*f;
  for(let i=0;i<w;i++){
   const k=j*w+i;if(dist[k]>9)continue;
   const t=1-dist[k]/10,weight=t*t*(3-2*t),sx=Math.max(0,Math.min(w-1,i-Math.round(breeze*weight)));
   out.data.set(raw.subarray((j*w+sx)*4,(j*w+sx)*4+4),k*4);
  }
 }
 g.putImageData(out,0,0);
}
function nearBlade(x,y,pad=0){
 if(x<146-pad||x>223+pad||y<7-pad||y>82+pad)return false;
 return windmillBlades.some(p=>inPolygon([x,y],p)||p.some((v,i)=>{
  const q=p[(i+1)%p.length],dx=q[0]-v[0],dy=q[1]-v[1],t=Math.max(0,Math.min(1,((x-v[0])*dx+(y-v[1])*dy)/(dx*dx+dy*dy||1)));
  return (x-v[0]-t*dx)**2+(y-v[1]-t*dy)**2<=pad*pad;
 }));
}
function skyRepair(x,y){
 const sum=[0,0,0];let weight=0;
 for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]){
  for(let d=2;d<=64;d++){
   const xx=x+dx*d,yy=y+dy*d;if(xx<0||yy<0||xx>=artW||yy>=artH)break;
   if(planetIndex(xx,yy,5)>=0||inOrreryCore(xx,yy)||nearRing(xx,yy)||nearBlade(xx,yy,5))continue;
   const [r,g,b]=rgbAt(xx,yy);
   if(r>=85||b<=r+20||b<=g+10)continue;
   const z=1/Math.sqrt(d);sum[0]+=r*z;sum[1]+=g*z;sum[2]+=b*z;weight+=z;break;
  }
 }
 return weight?sum.map(v=>Math.round(v/weight)):[27,45,97];
}
function orreryRepair(x,y){
 const p=planetIndex(x,y,2.5);if(p<0)return null;
 if(p===0){
  // The large purple planet hides the observatory's horizontal timber beam.
  // Reconstruct that beam from an unobstructed section of the same beam.
  const rel=y-(134+(x-974)*.065);
  if(rel>=-1&&rel<=14){
   const donorX=966+((x-990+80)%8),donorY=Math.round(134+rel);
   return rgbAt(donorX,donorY);
  }
 }
 return skyRepair(x,y);
}
function restoreHiddenRingSegments(o){
 // Redraw only the missing portions of the orbit tracks that were obscured
 // by the original planet positions. Never paint across the surrounding sky.
 const {g,x,y}=o;
 g.save();g.translate(-x,-y);g.beginPath();
 for(const p of sourcePlanets){g.moveTo(p.x+p.r+2.5,p.y);g.arc(p.x,p.y,p.r+2.5,0,Math.PI*2);}
 g.clip();g.lineCap="round";g.lineJoin="round";
 for(let i=0;i<ringPaths.length;i++){
  const path=ringPaths[i];g.beginPath();g.moveTo(...path[0]);for(const p of path.slice(1))g.lineTo(...p);
  g.strokeStyle=i===0?"#ec9b36":"#b99647";g.lineWidth=i===0?2.8:1.4;g.stroke();
  g.strokeStyle=i===0?"#fff1ac":"#ead59a";g.lineWidth=i===0?1:0.6;g.stroke();
 }
 g.restore();
}
// Native source trace of the rooftop satellite dish and receiver; the mast and
// hinge below the bowl are stationary. Hide the repair overlay at rest.
const antennaTrace=[[559,27],[561,23],[565,20],[572,20],[580,22],[588,25],[594,28],[601,21],[602,18],[604,16],[608,16],[611,19],[611,22],[609,24],[605,25],[599,33],[605,39],[612,48],[616,56],[617,61],[615,65],[610,68],[603,69],[594,67],[585,63],[575,57],[568,50],[563,41],[560,34]];
const antennaScanDuration=2600;
let antennaScanAt=null;
function antennaAngle(age){
 if(age<=0||age>=antennaScanDuration)return 0;
 const t=age/antennaScanDuration,keys=[[0,0],[.25,-.23],[.75,.23],[1,0]];
 for(let i=1;i<keys.length;i++){const [end,b]=keys[i],[start,a]=keys[i-1];if(t<=end){const u=(t-start)/(end-start),ease=(1-Math.cos(Math.PI*u))/2;return a+(b-a)*ease;}}
 return 0;
}
function antennaPixel(r,g,b,x,y){return inPolygon([x+.5,y+.5],antennaTrace)&&!(b>r+18&&b>g+12);}
function antennaBacking(x,y){
 // The dish is against unobstructed navy sky. Sample the nearest sky at
 // the same height, avoiding the mast, rooftop and flowering foliage.
 const rgb=[0,0,0];let sum=0;
 for(const direction of [-1,1])for(let d=1;d<=70;d++){
  const xx=x+direction*d;if(xx<540||xx>650||inPolygon([xx+.5,y+.5],antennaTrace))continue;
  const p=rgbAt(xx,y);if(p[2]<=p[0]+18||p[2]<=p[1]+12)continue;
  const weight=1/Math.sqrt(d);for(let c=0;c<3;c++)rgb[c]+=p[c]*weight;sum+=weight;break;
 }
 return sum?rgb.map(v=>v/sum):null;
}
let articulationReady=false;
function prepareArticulations(){
 if(articulationReady)return;articulationReady=true;
 buildArticulation("pink-tree",[0,380,315,212],(r,g,b,x,y)=>
  inPolygon([x,y],canopyTrace)&&((r>95&&r>g+10&&b>g+4&&r>b-25)||(r>220&&g>180&&b>190&&r>g+3)),[144,579],"sway",null);
 const orrery=buildArticulation("gold-orrery",[710,25,500,330],(r,g,b,x,y)=>{
  if(x<840||x>1090||y<115||y>262)return false;
  if(planetIndex(x,y)>=0)return r>80&&(r>g+3||(r>180&&g>145))&&r>b-65;
  if(inOrreryCore(x,y))return r>135&&((r>g+5&&g>b+9)||(r>222&&g>180));
  return nearRing(x,y)&&((r>150&&g>80&&r>b+35&&g>b+18&&(r>204||g>155))||(r>225&&g>190&&b>120));
 },[954,209],"orbit","Orrery",{remove:(x,y)=>planetIndex(x,y,2.5)>=0,repair:orreryRepair});
 if(orrery)splitOrrery(orrery);
 // The original background turbine has three pink blades. Keep hub, tower
 // and rear tail fixed; rotate the three traced blades around their axle.
 buildArticulation("windmill",[125,0,115,109],(r,g,b,x,y)=>
  nearBlade(x,y,1.6)&&Math.hypot(x-180,y-50)>5&&r>70&&(r>g+5&&(r>b-25)||r>175&&g>140&&b>130),[180,50],"wind",null,{remove:(x,y)=>nearBlade(x,y,2.6)&&Math.hypot(x-180,y-50)>5,repair:skyRepair});
 const dish=buildArticulation("antenna-dish",[540,0,112,95],antennaPixel,[579,66],"dish",null,{repair:antennaBacking});
 if(dish)dish.canvas.hidden=true;
 scene.dataset.articulationStatus=JSON.stringify({objects:[...articulated.values()].map(o=>({id:o.id,pixels:o.count,rect:[o.x,o.y,o.w,o.h]})),windmill:{x:180,y:50,blades:3},waterfalls:6});
}
function drawOrrery(o,ms){
 const {g,parts}=o;
 restoreHiddenRingSegments(o);
 const planets=sourcePlanets.map((p,i)=>({...orbitPosition(p,ms),p,i}));
 const drawPlanet=q=>{g.drawImage(parts[q.i+2],Math.round(q.x-q.p.x),Math.round(q.y-q.p.y));};
 // Use the real original ring pixels and original planetary bodies. Keep the
 // ring support geometry registered to the window, and let light travel along it.
 rotateOrrerySurfaces(o,ms);g.drawImage(parts[0],0,0);
 for(const q of planets)if(q.rear)drawPlanet(q);
 g.drawImage(parts[1],0,0);
 for(const q of planets)if(!q.rear)drawPlanet(q);
}
function drawArticulations(ms){
 prepareArticulations();
 for(const o of articulated.values()){
  const {g,canvas,sprite,back,w,h,pivot:[cx,cy],mode,source}=o;
  if(mode==="dish"){
   const age=antennaScanAt===null?Infinity:ms-antennaScanAt;
   const angle=antennaAngle(age);
   canvas.hidden=age>=antennaScanDuration||age<0;
   canvas.dataset.angle=angle.toFixed(4);
   if(canvas.hidden){antennaScanAt=null;continue;}
   g.clearRect(0,0,w,h);g.drawImage(back,0,0);
   g.save();g.translate(cx,cy);g.rotate(angle);g.translate(-cx,-cy);g.drawImage(sprite,0,0);g.restore();
   continue;
  }
  canvas.hidden=!!source&&activeEffects.has(source);if(canvas.hidden)continue;
  g.clearRect(0,0,w,h);g.drawImage(back,0,0);
  if(mode==="sway"){
   drawCanopy(o,ms);
  }else if(mode==="orbit"){
   drawOrrery(o,ms);
  }else{
   const angle=ms*Math.PI*2/10500;
   g.save();g.translate(cx,cy);g.rotate(angle);g.translate(-cx,-cy);
   g.drawImage(sprite,0,0);g.restore();
  }
 }
}
// Small furniture animation batch: conservative interior masks and discrete
// source-pixel cels. These never move the exterior silhouette or alter the plate.
// Each prop has its own idle timing and a stronger local click reaction.
const furnitureMotionSpecs=[
 {id:"sofa-side-books",kind:"pages",period:9700,offset:.11,region:[.12,.14,.86,.76]},
 {id:"observatory-bookcase",kind:"pages",period:11400,offset:.38,region:[.15,.13,.83,.86]},
 {id:"portal-crate",kind:"lid",period:8500,offset:.62,region:[.13,.12,.88,.68]},
 {id:"kitchen-stool-left",kind:"cushion",period:7400,offset:.22,region:[.10,.10,.90,.46]},
 {id:"kitchen-stool-right",kind:"cushion",period:8300,offset:.79,region:[.10,.10,.90,.46]},
 {id:"terrace-bench",kind:"cushion",period:12100,offset:.49,region:[.10,.16,.90,.67]},
 {id:"desk-chair",kind:"chair",period:8900,offset:.33,region:[.14,.10,.79,.69]},
 {id:"workstation-left-cabinet",kind:"panel",period:7100,offset:.06,region:[.14,.19,.86,.82]},
 {id:"workstation-right-cabinet",kind:"panel",period:7900,offset:.58,region:[.14,.19,.86,.82]},
 {id:"desk-side-shelf",kind:"panel",period:10200,offset:.87,region:[.14,.20,.82,.82]}
];
const furnitureMotion=new Map(),furnitureClicks=new Map();
function furniturePose(spec,phase,reaction){
 // Sparse, eased idle action: the scene is calm between brief movements.
 const idle=phase<.27?Math.sin(Math.PI*phase/.27):0;
 const amount=Math.max(idle*.42,reaction);
 return Math.max(0,Math.min(7,Math.round(amount*7)));
}
function furnitureFrame(p,kind,frame){
 const out=new Uint8ClampedArray(p.rgba.length),a=frame/7;
 for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
  const k=j*p.w+i;if(!p.mask[k])continue;
  const u=i/Math.max(1,p.w-1),v=j/Math.max(1,p.h-1),edge=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
  let sx=i,sy=j,light=0;
  switch(kind){
   case "pages":
    // Small alternating book/page groups slide, then settle flush again.
    sx+=Math.round(a*edge*2*(Math.floor(v*5)%2?1:-1));
    light=10*a*edge*(Math.floor(u*4)%2?1:-1);break;
   case "lid":
    sy-=Math.round(3*a*edge*(1-v));
    light=12*a*edge*(1-2*v);break;
   case "cushion":
    sy-=Math.round(3*a*edge);
    light=-13*a*edge;break;
   case "chair":
    sx+=Math.round(3*a*edge*(1-v));
    sy+=Math.round(a*edge);light=8*a*edge*(1-2*u);break;
   case "panel":
    sx-=Math.round(2*a*edge);
    light=11*a*edge*(1-2*u);break;
  }
  const q=sy*p.w+sx,from=sx>=0&&sx<p.w&&sy>=0&&sy<p.h&&p.mask[q]?q*4:k*4;
  for(let c=0;c<3;c++)out[k*4+c]=p.rgba[from+c]+light;
  out[k*4+3]=p.rgba[k*4+3];
 }
 return out;
}
function ensureFurnitureMotion(spec){
 if(furnitureMotion.has(spec.id))return furnitureMotion.get(spec.id);
 const o=occluderByName.get(spec.id);if(!o||!nativePixels)return null;
 const [u0,v0,u1,v1]=spec.region,sx=artW/mapWidth,sy=artH/mapHeight;
 const x=Math.floor((o.minX+(o.maxX-o.minX)*u0)*sx),y=Math.floor((o.minY+(o.maxY-o.minY)*v0)*sy);
 const w=Math.ceil((o.minX+(o.maxX-o.minX)*u1)*sx)-x,h=Math.ceil((o.minY+(o.maxY-o.minY)*v1)*sy)-y;
 const rgba=new Uint8ClampedArray(w*h*4),mask=new Uint8Array(w*h);let count=0;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const mx=(x+i+.5)/sx,my=(y+j+.5)/sy,k=j*w+i;
  // Require a one-reference-pixel interior guard against both original and
  // refined contours; leave any ambiguous edges and background untouched.
  if(![[0,0],[-1,0],[1,0],[0,-1],[0,1]].every(([dx,dy])=>inPolygon([mx+dx,my+dy],o.poly)&&silhouetteContains(o,mx+dx,my+dy)))continue;
  const source=((y+j)*artW+x+i)*4;if(!nativePixels[source+3])continue;
  mask[k]=1;rgba.set(nativePixels.subarray(source,source+4),k*4);count++;
 }
 if(!count){furnitureMotion.set(spec.id,null);return null;}
 const p={x,y,w,h,rgba,mask,count,frames:[],last:-1};
 for(let i=0;i<8;i++)p.frames.push(new ImageData(furnitureFrame(p,spec.kind,i),w,h));
 const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;canvas.dataset.furniture=spec.id;canvas.dataset.spritePixels=String(count);
 canvas.style.cssText="left:"+x/artW*100+"%;top:"+y/artH*100+"%;width:"+w/artW*100+"%;height:"+h/artH*100+"%;pointer-events:none";
 ambientLayer.append(canvas);p.canvas=canvas;p.g=canvas.getContext("2d");furnitureMotion.set(spec.id,p);return p;
}
function drawFurnitureMotion(ms){
 for(const spec of furnitureMotionSpecs){
  // Source-derived animation frames must never repaint the authored chair.
  if(worldObjectRecords.get(spec.id)?.source==="authored-sprite"){
   const old=furnitureMotion.get(spec.id);if(old)old.canvas.hidden=true;
   continue;
  }
  const p=ensureFurnitureMotion(spec);if(!p)continue;
  const click=furnitureClicks.get(spec.id),age=click===undefined?Infinity:ms-click;
  const reaction=age>=0&&age<780?Math.sin(Math.PI*age/780):0;
  if(age>=780)furnitureClicks.delete(spec.id);
  const frame=furniturePose(spec,(ms/spec.period+spec.offset)%1,reaction);
  if(frame===p.last)continue;p.last=frame;p.canvas.dataset.frame=String(frame);
  if(worldObjectParts.has(spec.id)){
   p.canvas.hidden=true;worldPaintPatch(spec.id,p,p.frames[frame].data);
  }else p.g.putImageData(p.frames[frame],0,0);
 }
 scene.dataset.furnitureMotion=String([...furnitureMotion.values()].filter(Boolean).length);
}
scene.addEventListener("click",e=>{
 if(!moving()||root.dataset.maskEditor==="true"||e.detail===0||e.button!==0)return;
 const [x,y]=referencePoint(scene,e.clientX,e.clientY);
 const hit=furnitureMotionSpecs.filter(spec=>{const o=occluderByName.get(spec.id);return o&&silhouetteContains(o,x,y);}).sort((a,b)=>occluderByName.get(b.id).base-occluderByName.get(a.id).base)[0];
 if(hit){furnitureClicks.set(hit.id,ambientElapsed);scene.dataset.furnitureReaction=hit.id;}
},true);
// Mechanical detail sprites. Each component has its own transparent source
// sprite canvas and a separate restoration canvas; never animate a floor crop.
const mechanicalSpecs=[
 {id:"left-mug",owner:"table-mug-left",region:[.08,.08,.92,.92],mode:"bob",period:6800,offset:.12},
 {id:"right-mug",owner:"table-mug-right",region:[.08,.08,.92,.92],mode:"bob",period:7900,offset:.64},
 {id:"telescope-focus-knob",owner:"telescope-mount",region:[.20,.20,.80,.77],mode:"turn",period:5400,offset:.36},
 {id:"kitchen-drawer-left",owner:"kitchen-counter",region:[.16,.57,.31,.79],mode:"slide",period:8900,offset:.26},
 {id:"kitchen-drawer-right",owner:"kitchen-counter",region:[.67,.57,.83,.78],mode:"slide",period:9600,offset:.68},
 {id:"lab-drawer-left",owner:"lab-workbench",region:[.23,.58,.40,.79],mode:"slide",period:8200,offset:.41},
 {id:"lab-drawer-right",owner:"lab-workbench",region:[.61,.59,.79,.78],mode:"slide",period:10400,offset:.82},
 {id:"observatory-platform-panel",owner:"observatory-platform",region:[.29,.52,.71,.74],mode:"pulse",period:5200,offset:.09}
];
const mechanicalParts=new Map(),mechanicalReactions=new Map();
function mechanicalPose(spec,ms,reactionAt){
 const phase=(ms/spec.period+spec.offset)%1;
 const idle=phase<.36?Math.sin(Math.PI*phase/.36):0;
 const age=ms-(reactionAt??-1e9),reaction=age>=0&&age<950?Math.sin(Math.PI*age/950):0;
 return Math.round(7*Math.max(idle*.65,reaction));
}
function mechanicalOffset(mode,frame){
 const a=frame/7;
 return mode==="bob"?[0,-Math.round(a*2)]:mode==="slide"?[Math.round(a*2),Math.round(a)]:[0,0];
}
function ensureMechanicalPart(spec){
 if(mechanicalParts.has(spec.id))return mechanicalParts.get(spec.id);
 const o=occluderByName.get(spec.owner);if(!o||!nativePixels)return null;
 const [u0,v0,u1,v1]=spec.region,sx=artW/mapWidth,sy=artH/mapHeight;
 const x=Math.floor((o.minX+(o.maxX-o.minX)*u0)*sx),y=Math.floor((o.minY+(o.maxY-o.minY)*v0)*sy);
 const w=Math.ceil((o.minX+(o.maxX-o.minX)*u1)*sx)-x,h=Math.ceil((o.minY+(o.maxY-o.minY)*v1)*sy)-y;
 const pad=3,W=w+pad*2,H=h+pad*2,ox=x-pad,oy=y-pad;
 const valid=(xx,yy)=>[[0,0],[-1,0],[1,0],[0,-1],[0,1]].every(([dx,dy])=>inPolygon([(xx+.5)/sx+dx,(yy+.5)/sy+dy],o.poly)&&silhouetteContains(o,(xx+.5)/sx+dx,(yy+.5)/sy+dy));
 const source=new Uint8ClampedArray(W*H*4),mask=new Uint8Array(W*H),guard=new Uint8Array(W*H);
 let pixels=0;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const k=j*W+i,xx=ox+i,yy=oy+j;
  if(!valid(xx,yy))continue;guard[k]=1;
  if(i<pad||j<pad||i>=pad+w||j>=pad+h)continue;
  const src=(yy*artW+xx)*4;
  if(!nativePixels[src+3])continue;
  mask[k]=1;source.set(nativePixels.subarray(src,src+4),k*4);pixels++;
 }
 if(pixels<8){mechanicalParts.set(spec.id,null);return null;}
 // Only erase source pixels when a same-object, non-sprite backing sample
 // exists nearby. Otherwise retain the original pixel instead of inventing floor.
 const backing=new Uint8ClampedArray(source.length);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const k=j*W+i;if(!mask[k])continue;
  let best=null,bd=Infinity;
  for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){
   const xx=i+dx,yy=j+dy,d=dx*dx+dy*dy;
   if(d>=bd||xx<0||xx>=W||yy<0||yy>=H)continue;
   const q=yy*W+xx;if(mask[q]||!guard[q])continue;
   best=((oy+yy)*artW+ox+xx)*4;bd=d;
  }
  if(best===null)backing.set(source.subarray(k*4,k*4+4),k*4);
  else backing.set(nativePixels.subarray(best,best+4),k*4);
 }
 const frames=[];
 for(let frame=0;frame<8;frame++){
  const out=new Uint8ClampedArray(source.length),[dx,dy]=mechanicalOffset(spec.mode,frame);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const k=j*W+i;if(!guard[k])continue;
   const a=frame/7;
   let si=i-dx,sj=j-dy;
   if(spec.mode==="turn"){
    const angle=a*.18,cx=(W-1)/2,cy=(H-1)/2;
    si=Math.round(cx+(i-cx)*Math.cos(angle)+(j-cy)*Math.sin(angle));
    sj=Math.round(cy-(i-cx)*Math.sin(angle)+(j-cy)*Math.cos(angle));
   }
   const q=sj*W+si;
   if(si<0||si>=W||sj<0||sj>=H||!mask[q])continue;
   out.set(source.subarray(q*4,q*4+4),k*4);
   if(spec.mode==="pulse")for(let c=0;c<3;c++)out[k*4+c]+=Math.round(a*12*Math.sin(Math.PI*i/W));
  }
  frames.push(new ImageData(out,W,H));
 }
 const make=(role)=>{
  const canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;
  canvas.dataset.mechanical=spec.id;canvas.dataset.spriteRole=role;canvas.hidden=true;
  canvas.style.cssText="left:"+ox/artW*100+"%;top:"+oy/artH*100+"%;width:"+W/artW*100+"%;height:"+H/artH*100+"%;pointer-events:none";
  ambientLayer.append(canvas);return canvas;
 };
 const back=make("backing"),sprite=make("sprite");
 back.getContext("2d").putImageData(new ImageData(backing,W,H),0,0);
 sprite.dataset.spritePixels=String(pixels);
 const part={spec,back,sprite,g:sprite.getContext("2d"),frames,last:-1};mechanicalParts.set(spec.id,part);return part;
}
function drawMechanicalSprites(ms){
 for(const spec of mechanicalSpecs){
  if((kitchenReady&&spec.owner==="kitchen-counter")||(labReady&&spec.owner==="lab-workbench")||(observatoryReady&&spec.owner==="telescope-mount")){const old=mechanicalParts.get(spec.id);if(old){old.sprite.hidden=true;old.back.hidden=true;}continue;}
  const p=ensureMechanicalPart(spec);if(!p)continue;
  const frame=mechanicalPose(spec,ms,mechanicalReactions.get(spec.id));
  if(frame===p.last)continue;p.last=frame;
  if(worldObjectParts.has(spec.owner)&&spec.mode==="bob"){
   p.sprite.hidden=true;p.back.hidden=true;worldMoveMug(spec.owner,frame);continue;
  }
  p.sprite.hidden=frame===0;p.back.hidden=frame===0||spec.mode==="pulse";
  p.sprite.dataset.frame=String(frame);
  if(frame)p.g.putImageData(p.frames[frame],0,0);
 }
 scene.dataset.mechanicalSprites=String([...mechanicalParts.values()].filter(Boolean).length);
}
scene.addEventListener("click",e=>{
 if(!moving()||root.dataset.maskEditor==="true"||e.detail===0||e.button!==0)return;
 const [x,y]=referencePoint(scene,e.clientX,e.clientY);
 for(const spec of mechanicalSpecs){
  const o=occluderByName.get(spec.owner);if(!o||!silhouetteContains(o,x,y))continue;
  const [u0,v0,u1,v1]=spec.region,u=(x-o.minX)/(o.maxX-o.minX),v=(y-o.minY)/(o.maxY-o.minY);
  if(u>=u0&&u<=u1&&v>=v0&&v<=v1)mechanicalReactions.set(spec.id,ambientElapsed);
 }
},true);
function updateAmbient(dt){
 if(!nativePixels)return;ambientElapsed+=dt*1000;
 const step=Math.floor(ambientElapsed/(1000/12));ambientLayer.hidden=false;
 if(step===ambientStep)return;ambientStep=step;
 koiLayer.hidden=activeEffects.has("Koi pond");
 if(!koiLayer.hidden)drawKoi(ambientElapsed);
 drawPropMotion(ambientElapsed);
 drawArticulations(ambientElapsed);
 drawFurnitureMotion(ambientElapsed);
 if(authoredLoungeReady)animateAuthoredLounge(ambientElapsed);
 if(labReady)animateLab(ambientElapsed);
 if(observatoryReady)animateObservatory(ambientElapsed);
 if(outdoorReady)animateOutdoor(ambientElapsed);
 if(wallsReady)animateWalls(ambientElapsed);
 drawMechanicalSprites(ambientElapsed);
 scene.dataset.ambientStep=String(step);
 for(const ch of ambientChannels){
  if((greenhouseReady&&ch.source==="Greenhouse")||(labReady&&(ch.source==="Lab reactor"||ch.occluder==="lab-right-plant"))||(observatoryReady&&(ch.source==="Telescope"||ch.occluder==="observatory-small-plant"))||(outdoorReady&&outdoorIds.has(ch.occluder))||(wallsReady&&ch.occluder==="observatory-console")){const old=ambientPatches.get(ch.name);if(old)old.canvas.hidden=true;continue;}
  const patch=ensureAmbient(ch);if(!patch)continue;
  const owner=worldAmbientOwner(ch),inWorld=worldObjectParts.has(owner);
  const reacting=!!ch.source&&activeEffects.has(ch.source);
  patch.canvas.hidden=inWorld||reacting;
  if(reacting)continue;
  const frame=Math.floor(((step*(1000/12)/ch.period+ch.offset)%1)*48);
  if(frame===patch.last)continue;patch.last=frame;
  const data=ambientFrame(patch.o,ch.kind,frame/48);
  if(inWorld)worldPaintPatch(owner,patch.o,data);
  else patch.g.putImageData(new ImageData(data,patch.o.w,patch.o.h),0,0);
 }
}
function pauseAmbient(){ambientLayer.hidden=true;ambientStep=-1;antennaScanAt=null;if(authoredLoungeReady)animateAuthoredLounge(0);if(labReady)animateLab(0);if(observatoryReady){focusUntil=0;animateObservatory(0);}if(outdoorReady)animateOutdoor(0);if(wallsReady)animateWalls(0);
 if(worldObjectParts.size){
  for(const id of worldObjectParts.keys()){worldPaintPatch(id);if(id.startsWith("table-mug-"))worldMoveMug(id,0);}
  for(const p of ambientPatches.values())p.last=-1;
  for(const p of furnitureMotion.values())if(p)p.last=-1;
  for(const p of mechanicalParts.values())if(p)p.last=-1;
 }
}
const worldReactionOwners={"Sofa":"sofa","Search globe":"search-globe"};
function finishEffect(name,fx){if(fx.timer)cancelAnimationFrame(fx.timer);fx.el.remove();if(activeEffects.get(name)===fx)activeEffects.delete(name);
 const owner=worldReactionOwners[name];if(worldObjectParts.has(owner)){worldPaintPatch(owner);for(const ch of ambientChannels)if(worldAmbientOwner(ch)===owner&&ambientPatches.has(ch.name))ambientPatches.get(ch.name).last=-1;}
}
function clearEffects(){for(const [name,fx] of activeEffects)finishEffect(name,fx);}
function animateObject(s){
 if(!moving())return;const name=s[0],spec=effects[name];if(observatoryReady&&name==="Telescope"){focusUntil=ambientElapsed+1000;return;}if(!spec||(kitchenReady&&name==="Kitchen")||(greenhouseReady&&name==="Greenhouse")||(labReady&&(name==="Lab reactor"||name==="Workbench"))||(phaseAReady&&name==="Workstation")||(authoredLoungeReady&&(name==="Sofa"||name==="Search globe")))return;const old=activeEffects.get(name);if(old)finishEffect(name,old);
 const el=document.createElement("span");el.className="object-fx fx-"+spec[0];el.dataset.object=name;el.setAttribute("aria-hidden","true");scene.append(el);
 const fx={el,timer:null},start=performance.now(),duration=spec[0]==="pond"?1250:950;activeEffects.set(name,fx);for(const ch of ambientChannels)if(ch.source===name&&ambientPatches.has(ch.name))ambientPatches.get(ch.name).canvas.hidden=true;let prepared=null,canvas=null,g=null,last=-1;
 function draw(t){const progress=Math.min(1,(t-start)/duration);if(progress>=1||!moving()){finishEffect(name,fx);return;}
 if(!prepared){prepared=prepareEffect(name);if(prepared){const o=prepared;canvas=document.createElement("canvas");canvas.width=o.w;canvas.height=o.h;canvas.style.cssText="left:"+o.x/artW*100+"%;top:"+o.y/artH*100+"%;width:"+o.w/artW*100+"%;height:"+o.h/artH*100+"%";el.append(canvas);g=canvas.getContext("2d");}}
 const step=Math.floor(progress*14);if(g&&step!==last){last=step;const data=reactionFrame(prepared,step/14),owner=worldReactionOwners[name];
  if(worldObjectParts.has(owner)){el.hidden=true;worldPaintPatch(owner,prepared,data);}
  else g.putImageData(new ImageData(data,prepared.w,prepared.h),0,0);
 }
 fx.timer=requestAnimationFrame(draw);}
 fx.timer=requestAnimationFrame(draw);
}
function activate(s){interact();engineObjectAnimator.trigger(s[0],s);if(s[0]==="Antenna dish")return;if(root.dataset.input!=="mouse")moveVisitor(s[5]==="basement"?"lab":s[3]);go(s[3]);say(s[4]);switch(s[5]){case "search":hud.open=true;$("query").focus();break;case "links":hud.open=true;$("quicklinks").querySelector("a").focus();break;case "projects":hud.open=true;$("projects").focus();break;case "basement":go("lab");break;}}
const hitSizes=Object.fromEntries(Object.entries(objectMap).map(([name,[x,y,w,h]])=>[name,[w/mapWidth*100,h/mapHeight*100]]));
for(const s of spots){const b=document.createElement("button");b.className="hotspot";b.type="button";b.style.left=s[1]+"%";b.style.top=s[2]+"%";b.title=s[0];b.setAttribute("aria-label",s[0]);const [w,h]=hitSizes[s[0]];b.style.width=w+"%";b.style.height=h+"%";b.addEventListener("click",()=>activate(s));scene.append(b);const opt=document.createElement("option");opt.value=s[0];opt.textContent=s[0];$("room-select").append(opt);}
$("room-select").addEventListener("change",e=>{const s=spots.find(x=>x[0]===e.target.value);if(s)activate(s);e.target.value="";});
robot.addEventListener("click",()=>say("Orbit: Hi! I am still learning my way around. Want to explore?"));
function talkDusty(){dustyReaction=1.8;renderCleaner();const messages={dock:"Charging up. A tidy house is a happy house.",roll:"Excuse me! Important floor-related business.",clean:"Dust detected. Dust eliminated. Extremely satisfying."};say(messages[cleaner.state.phase],"Dusty");}
dusty.addEventListener("click",talkDusty);$("dusty-keyboard").addEventListener("click",talkDusty);
$("close-dialogue").addEventListener("click",()=>{dialog.hidden=true;interact();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!dialog.hidden)dialog.hidden=true;else hud.open=false;}interact();});
scene.addEventListener("pointerdown",interact);$("query").addEventListener("input",interact);
pause.addEventListener("click",()=>{paused=!paused;pause.textContent=paused?"Resume motion":"Pause motion";pause.setAttribute("aria-pressed",String(paused));interact();syncMotion();});
reduce.addEventListener("change",syncMotion);
document.addEventListener("visibilitychange",()=>{lastInput=performance.now();syncMotion();});
function moving(){return !document.documentElement.classList.contains('layered-home')&&!document.hidden&&!paused&&!reduce.matches;}
function setFrame(name){
 if(requestedFrame===name&&frame.dataset.frame===name)return;
 requestedFrame=name;const entry=frameImages.get(name);
 if(!entry||frame.dataset.frame===name)return;
 const apply=()=>{if(requestedFrame===name&&frame.dataset.frame!==name){frame.src=entry.image.src;frame.dataset.frame=name;}};
 if(entry.decoded)apply();else entry.promise.then(ok=>{if(ok)apply();});
}
function syncMotion(){lastTick=null;syncCursor();renderVisitor();if(!moving()){clearGroundExhaust();clearEffects();pauseAmbient();if(raf!==null)cancelAnimationFrame(raf);raf=null;setFrame("idle-01");}else if(raf===null){raf=requestAnimationFrame(tick);}}
function tick(t){raf=null;
 // A preference can change before the asynchronous media-query event.
 // Settle the same visual state rather than leaving the last ambient frame
 // visible when this scheduled tick notices reduced or paused motion.
 if(!moving()){syncMotion();return;}
 const dt=lastTick===null?0:Math.max(0,Math.min((t-lastTick)/1000,.05));lastTick=t;
updateAmbient(dt);visitor.advance(dt);renderVisitor();cleaner.advance(dt);dustyReaction=Math.max(0,dustyReaction-dt);renderCleaner();
if(!dest&&queue.length)dest=queue.shift();
if(dest){const p=points[dest],dx=p[0]-pos[0],dy=p[1]-pos[1],d=Math.hypot(dx,dy),step=8*dt;if(d<=step){pos=[...p];at=dest;dest=null;}else if(d){pos[0]+=dx/d*step;pos[1]+=dy/d*step;}place();}
if(!dest&&!queue.length&&dialog.hidden&&document.activeElement!==$("query")&&t-lastInput>18000&&t-lastIdle>12000){const options=["lounge","observatory","desk","terrace","portal"];go(options[(Math.floor(t/12000))%options.length]);lastIdle=t;}
const cycle=Math.floor(t/350)%16;const ix=cycle<10?0:[1,2,3,2,1,0][cycle-10];setFrame(t<reactionUntil?"joyful":idle[ix]);raf=requestAnimationFrame(tick);}
place();renderCleaner();renderVisitor();syncMotion();
$("search-form").addEventListener("submit",e=>{if(!$("query").value.trim())e.preventDefault();});
})();
