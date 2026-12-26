import { SCENE_WIDTH, SCENE_HEIGHT } from "../engine/core/scene-space.js";
(()=>{
if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage');
const W=SCENE_WIDTH,H=SCENE_HEIGHT,defaults={...stage.realmDefaults,...($('layered-kitchen')?{kitchen:[27,0,523,424]}:{}),"sofa":[315,326,361,139],"rug":[312,426,356,121],"coffee-table":[425,405,158,114],"workstation":[861,333,273,111],"desk-monitors":[907,301,177,66],"desk-chair":[957,377,73,92],"potted-plant":[1273,379,52,60],"blossom-tree":[20,320,211,196],"koi-pond":[12,484,448,256],"stair-rail-left":[497,476,190,236],"stair-rail-right":[658,472,150,211],"terrace-fence":[520,195,330,137],"rocket":[900,40,250,88]},ids=Object.keys(defaults);
const baseOrder=['dome','rocket','house','greenhouse',...($('layered-kitchen')?['kitchen']:[]),'rug','rails','player-fx','sofa','workstation','coffee-table','desk-monitors','desk-chair','potted-plant','blossom-tree','koi-pond','terrace-fence',...Object.keys(stage.realmDefaults||{}),'stair-rail-left','stair-rail-right'];
const behind={"garden-vines":["garden-carpet","reading-chair","garden-table","tea-light","garden-blooms"],"library-dust":["sofa","napping-cat","cat-dreams","coffee-table"],"study-balustrade":["balcony-palm"],"house":["dome-lights","deck-underside"],"dome":["west-isle","east-isle","sky-city","sakura-isle","dome-crown"],"blossom-tree":["sun-banner","pond-bank-weathering","cherry-soil"],"koi-pond":["cherry-soil-apron"],"workstation":["study-rug","monitor-glow","gallery-print","hanging-pot"],"potted-plant":["wall-vault","portrait"],"orrery":["dome-harness"],"desk-chair":["desk-keyboard-left"]};
const inserted=new Set(Object.values(behind).flat());
const defaultOrder=baseOrder.filter(id=>!inserted.has(id)).flatMap(id=>[...(behind[id]||[]),id]);
function place(el,b,a){const [x,y,w,h]=b;Object.assign(el.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%',transformOrigin:'50% 50%',transform:`rotate(${a}deg)`})}
for(const id of ids){const el=$('layered-'+id);el.draggable=false;place(el,defaults[id],0)}
for(const [index,id] of defaultOrder.entries()){
 const el=$('layered-'+id);if(el)el.style.zIndex=String((index+1)*10)
}
stage.dispatchEvent(new CustomEvent('layered-layout-change',{detail:{...defaults,rotations:{},layerOrder:defaultOrder}}));
})();
