// Shared ordered clip scope adapter, not an actor-specific renderer.
// drawFlat callback must preserve current framebuffer/stencil state, render
// without clearing, and not reset color masks. The engine owns color clear,
// viewport target, scissor, depth group isolation, and premultiplied blending.
import {singleSpriteClip} from "./gpu-native-single-sprite-clip.js";
import {validateNativeShadowGroup} from './gpu-native-sprite-shadow.js';
import {libraryForegroundMarkSupport} from './gpu-native-library-mark-support.js';
import {colorPremultiplied} from './gpu-native-shapes.js';
import {packCompoundClip,packStrokeUnion} from './gpu-native-stencil-scopes.js';
export function validateScopedCommands(commands,{maxDepth=6,allowTargetGroups=false,allowProjectedTargets=false,allowTypedGesture=false,allowPrinterRaster=false,allowCatDream=false,allowStudyBooks=false,allowWorkshop=false,allowStew=false,allowShoreRaster=false,allowStarBeam=false,allowStarProjector=false,allowSakura=false,allowWestIsle=false,allowStarDial=false,allowRoofMotion=false,allowTableConstellation=false,allowVault=false,allowDishCels=false,allowCabinetDrawers=false,allowIvy=false,allowGear=false,allowShadowGroups=false}={}){
 let depth=0,scoped=false;
 for(const c of commands){
  if(c.kind==='clip-push'){packCompoundClip(c.scope);if(++depth>maxDepth)throw Error('Scoped command depth budget');scoped=true;}
  else if(c.kind==='clip-pop'){if(--depth<0)throw Error('Unbalanced scoped command pop')}
  else if(c.kind==='native-stroke-union'){
   packStrokeUnion(c.segments,c.width);
   if(!Array.isArray(c.premul)||c.premul.length!==4||c.premul.some(v=>!Number.isFinite(v)||v<0||v>1)||c.premul.slice(0,3).some(v=>v>c.premul[3]+1e-7)||!Array.isArray(c.sourceToWorld)||c.sourceToWorld.length!==4||c.sourceToWorld.some(v=>!Number.isFinite(v))||!c.sourceToWorld[0]||!c.sourceToWorld[1])throw Error('Invalid native stroke scope');
   scoped=true;
  }else if(c.kind==='native-sprite-shadow-group'){if(!allowShadowGroups||depth===0)throw Error('HOLD native shadow requires ordered clip scope');validateNativeShadowGroup(c);}
  else if(c.kind==='projected-authored-target'){if(!allowProjectedTargets||depth!==0)throw Error('HOLD projected authored target inside unqualified clip scope');}
  else if(c.kind==='native-original-printer-raster'){if(!allowPrinterRaster||depth!==0)throw Error('HOLD original printer inside unqualified clip scope');}
  else if(c.kind==='native-original-study-vault'){if(!allowVault||depth!==0)throw Error('HOLD original vault inside unqualified clip scope');}
  else if(c.kind==='native-original-lab-gear-cels'){if(!allowGear||depth!==0)throw Error('HOLD original gear inside unqualified clip scope');}
  else if(c.kind==='native-original-dish-cels'){if(!allowDishCels||depth!==0)throw Error('HOLD original dish inside unqualified clip scope');}
  else if(c.kind==='native-original-study-books'){if(!allowStudyBooks||depth!==0)throw Error('HOLD original study bookshelf inside unqualified clip scope');}
  else if(c.kind==='native-original-kitchen-stew'){if(!allowStew||depth!==0)throw Error("HOLD original kitchen stew inside unqualified clip scope");}
  else if(c.kind==='native-original-workshop-display-scope'){if(!allowWorkshop||depth!==0)throw Error('HOLD original workshop display/scope inside unqualified clip scope');}
  else if(c.kind==='native-original-workshop-ivy'){if(!allowIvy||depth!==0)throw Error('HOLD original ivy clip scope');}
  else if(c.kind==='native-original-cabinet-drawers'){if(!allowCabinetDrawers||depth!==0)throw Error('HOLD original cabinet clip scope');}
  else if(c.kind==='native-original-table-constellation'){if(!allowTableConstellation||depth!==0)throw Error('HOLD original constellation inside unqualified scope');}
  else if(c.kind==='native-original-observatory-roof-motion'){if(!allowRoofMotion||depth!==0)throw Error('HOLD original roof base clip scope');}
  else if(c.kind==='native-original-star-dial'){if(!allowStarDial||depth!==0)throw Error('HOLD original star dial clip scope');}
  else if(c.kind==='native-original-star-projector'){if(!allowStarProjector||depth!==0)throw Error('HOLD original projector clip scope');}
  else if(c.kind==='native-original-sakura-isle'){if(!allowSakura||depth!==0)throw Error('HOLD original sakura clip scope');}
  else if(c.kind==='native-original-west-isle'){if(!allowWestIsle||depth!==0)throw Error('HOLD original west island clip scope');}
  else if(c.kind==='native-original-star-beam'){if(!allowStarBeam||depth!==0)throw Error('HOLD original star beam clip scope');}
  else if(c.kind==='native-original-shore-raster'){if(!allowShoreRaster||depth!==0)throw Error('HOLD original shore inside unqualified scope');}
  else if(c.kind==='native-original-cat-dream-raster'){if(!allowCatDream||depth!==0)throw Error('HOLD original cat dream inside unqualified clip scope');}
  else if(c.kind==='projected-authored-gesture'){if(!allowTypedGesture||depth!==0)throw Error('HOLD typed gesture inside unqualified clip scope');}
  else if(!(allowTargetGroups&&c.kind==='native-target-group')&&![undefined,'sprite','shape','textured-mesh','repeat-sprite'].includes(c.kind))throw Error('Unsupported scoped child '+c.kind);
 }
 if(depth!==0)throw Error('Unbalanced native clip scope');
 return scoped;
}
export function drawScopedCommands(commands,{gl,scopes,width,height,projection,rect,drawFlat,allowTargetGroups=false,allowProjectedTargets=false,allowTypedGesture=false,allowPrinterRaster=false,allowCatDream=false,allowStudyBooks=false,allowWorkshop=false,allowStew=false,allowShoreRaster=false,allowStarBeam=false,allowStarProjector=false,allowSakura=false,allowWestIsle=false,allowStarDial=false,allowRoofMotion=false,allowTableConstellation=false,allowVault=false,allowDishCels=false,allowCabinetDrawers=false,allowIvy=false,allowGear=false,allowShadowGroups=false,boundedLibraryStencilMarks=false,drawAnalyticSprite=null}){
 if(!validateScopedCommands(commands,{allowTargetGroups,allowProjectedTargets,allowTypedGesture,allowPrinterRaster,allowCatDream,allowStudyBooks,allowWorkshop,allowStew,allowShoreRaster,allowStarBeam,allowStarProjector,allowSakura,allowWestIsle,allowStarDial,allowRoofMotion,allowTableConstellation,allowVault,allowDishCels,allowCabinetDrawers,allowIvy,allowGear,allowShadowGroups}))return {runs:drawFlat(commands)??0,stencilCalls:0};
 if(!scopes||typeof drawFlat!=='function')throw Error('HOLD native stencil scope unavailable');
 const [l,t,r,b]=rect;
 if(!rect.every(Number.isInteger)||l<0||t<0||r>width||b>height||l>=r||t>=b)throw Error('Invalid scope scissor');
 const applyRect=()=>{gl.viewport(0,0,width,height);gl.enable(gl.SCISSOR_TEST);gl.scissor(l,height-b,r-l,b-t)};
 let pending=[],runs=0,stencilCalls=0;
 const flush=()=>{if(pending.length){applyRect();runs+=drawFlat(pending)??0;pending=[]}};
 let begun=false;
 try{applyRect();scopes.begin(width,height,projection);begun=true;
  for(let i=0;i<commands.length;i++){
   const c=commands[i];
   if(c.kind==='clip-push'){
    // Validate the original complete stream first. Keep its exact commands
    // for ancestor support scans, and omit only an admitted leaf scope.
    const cut=drawAnalyticSprite?singleSpriteClip(commands,i,scopes.depth):null;
    if(cut){flush();applyRect();runs+=drawAnalyticSprite(cut.sprite,cut.edges)??0;i+=2;continue;}
    flush();applyRect();const support=boundedLibraryStencilMarks?libraryForegroundMarkSupport(commands,i,projection,rect):null;stencilCalls+=scopes.push(c.scope,rect,support)??1}
   else if(c.kind==='clip-pop'){flush();applyRect();scopes.pop()}
   else if(c.kind==='native-stroke-union'){
    flush();applyRect();
    if(scopes.strokeBatch){let j=i+1;while(j<commands.length&&commands[j].kind==='native-stroke-union')j++;stencilCalls+=scopes.strokeBatch(commands.slice(i,j),rect);i=j-1;}
    else stencilCalls+=scopes.strokeUnion(c.segments,c.width,c.premul,c.sourceToWorld,rect)??2;
   }
   else pending.push(c);
  }
  flush();
 }finally{if(begun){applyRect();scopes.end()}gl.disable(gl.SCISSOR_TEST)}
 return {runs:runs+stencilCalls,stencilCalls};
}
// Compile original native stroke-group source descriptor to a union command.
// This preserves geometry and one-path blend, not source antialiasing parity.
export function nativeStrokeUnionCommand(c){
 if(c.kind!=='native-stroke-group'||c.style.union!=='one-native-path'||c.style.lineJoin!=='round'||c.style.lineCap!=='round'||c.matrix.length!==6||c.matrix[1]!==0||c.matrix[2]!==0)throw Error('Unsupported native stroke path');
 return {kind:'native-stroke-union',segments:c.segments,width:c.style.width,premul:colorPremultiplied(c.style.stroke,c.style.alpha),sourceToWorld:[c.matrix[0],c.matrix[3],c.matrix[4],c.matrix[5]]};
}
