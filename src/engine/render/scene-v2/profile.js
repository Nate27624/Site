// One scene renderer, different device-independent work budgets. The
// lower budgets never change authored animation clocks or mouse cadence.
const profiles=Object.freeze({
 'scene-v2':{width:960,backend:'auto',hz:30},
 'scene-v2-gpu':{width:960,backend:'gpu',hz:30},
 'scene-v2-2d':{width:960,backend:'2d',hz:30},
 'scene-v2-hd':{width:1280,backend:'auto',hz:30},
 'scene-v2-fast':{width:960,backend:'auto',hz:60},
 'scene-v2-lean':{width:800,backend:'auto',hz:20,roomHz:20,ambientFactor:2,kitchenHz:15},
 'scene-v2-lean-2d':{width:800,backend:'2d',hz:20,roomHz:20,ambientFactor:2,kitchenHz:15},
 'scene-v2-ceiling':{width:960,backend:'2d',hz:10,roomHz:15,ambientFactor:4,kitchenHz:10,ceiling:true}
});
export const isSceneV2=mode=>Object.hasOwn(profiles,mode);
export const sceneV2Profile=mode=>isSceneV2(mode)?profiles[mode]:null;
