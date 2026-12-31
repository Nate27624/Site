// Authored model-space contacts for the layered master art. The original
// source layout bases are deliberately distinct from the current placed boxes:
// collision polygons are projected from source coordinates into edited layout.
export function createSceneGeometry(includeKitchen) {
// Manually registered polygons on the approved raw house, in native image coordinates.
// Narrow stair and roof surfaces have separate receiver IDs to prevent trails bridging tiers.
const surfaces=[
 ['roof',[[977,253],[1083,223],[1298,248],[1180,292]]],
 ['upper',[[80,374],[152,333],[348,303],[418,306],[508,289],[530,278],[705,247],[833,255],[833,434],[925,401],[1007,433],[1190,480],[1298,446],[1313,448],[1058,555],[789,505],[696,487],[650,512],[484,480],[328,433],[330,377],[225,359],[158,378],[80,357]]],
 ['garden-walk',[[100,358],[328,357],[372,456],[320,527],[75,525]]],
 ['lounge',[[47,513],[162,495],[229,475],[324,446],[475,389],[673,441],[760,492],[645,520],[604,568],[426,630],[298,637],[197,606],[24,525]]],
 ['main-stairs',[[675,505],[764,518],[669,659],[578,641]]],
 ['landing',[[511,657],[578,637],[669,660],[697,682],[647,706],[505,673]]],
 ['basement',[[700,677],[782,624],[855,603],[974,640],[1059,685],[989,728],[904,711],[841,751],[765,733],[648,713]]]
];
const baseFootprints=[
 ...(includeKitchen?[['kitchen',[[48,316],[169,292],[239,292],[355,295],[350,346],[208,367],[50,348]],367,4]]:[]),
 ['sofa',[[290,436],[310,416],[462,393],[628,417],[627,450],[582,465],[503,439],[469,437],[354,485],[291,463]],485,5],
 ['coffee-table',[[420,477],[517,477],[539,498],[501,513],[420,497]],511,6],
 ['workstation',[[860,441],[995,393],[1138,441],[1091,461],[1061,448],[1061,428],[997,407],[938,428],[938,448],[905,461]],461,5],
 ['desk-chair',[[976,445],[1007,445],[1017,460],[1003,467],[979,463],[971,454]],467,7],
 ['potted-plant',[[1163,415],[1170,411],[1179,411],[1186,416],[1185,421],[1174,424],[1164,421]],424,7],
 ['blossom-tree',[[99,496],[139,475],[185,481],[197,489],[172,503],[133,510],[105,506]],510,7],
 ['media-console',[[201,461],[305,436],[320,468],[231,493],[204,488]],493,6],
 ['koi-pond',[[21,533],[165,506],[337,511],[441,550],[423,611],[294,635],[209,621],[42,552]],635,8]
];
const layoutBases={...(includeKitchen?{kitchen:[27,0,523,424]}:{}),"sofa":[289,342,340,146],"rug":[305,434,350,114],"coffee-table":[412,419,130,94],"workstation":[857,341,284,121],"desk-monitors":[919,332,150,56],"desk-chair":[969,400,49,67],"potted-plant":[1145,362,55,62],"blossom-tree":[42,335,190,176],"koi-pond":[12,484,448,256],"stair-rail-left":[497,476,190,236],"stair-rail-right":[658,472,150,211],"terrace-fence":[520,195,330,137],"rocket":[900,40,250,88]};
// Traced contact paths follow the feet of the posts, not the full rail bounding boxes.
const railPaths=[
 {id:'garden-vines',box:[961,210,316,146],paths:[[[965,255],[1179,292],[1254,262]]]},
 {id:'stair-rail-left',z:9,paths:[[[585,630],[508,668],[635,707]]]},
 {id:'stair-rail-right',z:10,paths:[[[773,514],[668,648],[698,678]]]},
 // Follow the curved rear sill through the lantern posts.
 {id:'observatory-rail',box:[543,193,312,90],paths:[[[552,271],[610,260],[670,253],[745,250],[810,253],[845,256]]]}
];
// Ground contact in local percentages. Sloped fronts can have several feet,
// particularly the inside corners of the sectional and the study desk.
// Each row shares one depth line, but uses every part's own live silhouette.
const depthGroups=[
 ['sofa napping-cat',[[0,82],[18,99],[27,91],[57,57],[87,82],[100,68]]],
 ['coffee-table',[[0,66],[47,99],[100,71]]],
 ['lounge-books',95],
 ['lounge-beanbag',[[0,71],[22,81],[50,91],[76,88],[100,72]]],
 ['media-console mountain-screen',[[0,80],[25,98],[100,78]]],
 ['blossom-tree',96],['tree-roots',94],['pond-turtle',78],['pond-lamp',96],['pond-frog',91],
 ['workstation desk-monitors desk-keys desk-keyboard-left desk-mug desk-succulent',
  [[0,88],[15,99],[45,70],[85,99],[100,86]]],
 ['desk-chair',96],['portrait',98],
 ['crystal-cabinet cabinet-globe cabinet-drawer-0 cabinet-drawer-1',96],
 ['lectern open-journal',94],['brass-scope',96],
 ['garden-table tea-light',95],['reading-chair',95],
 ['lab-bench lab-drawers lab-puppy lab-tools',[[0,74],[58,99],[100,78]]],
 ['server-rack',98],['lab-vials',96],['lab-core',97],['lab-bin',98],
 ['mailbox mail-post mail-door mail-letter mail-flag mail-garden',94],
 ...['study-palm','potted-plant','balcony-palm','lab-planter']
   .map(id=>[id,96])
].map(([names,front])=>({ids:names.split(' '),front}));
 return {surfaces,baseFootprints,layoutBases,railPaths,depthGroups};
}
