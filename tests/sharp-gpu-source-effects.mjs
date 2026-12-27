import assert from 'node:assert/strict';
import {sourceEffects,sameSourceEffects} from '../src/engine/render/scene-v2/source-effects.js';
import {sceneAtlasVertices,sceneAtlasStride} from '../src/engine/render/scene-v2/gpu-backend.js';
const plain={width:'100px',height:'50px',clipPath:'none',maskImage:'none',filter:'none',mixBlendMode:'normal'};
const clipped=sourceEffects({...plain,clipPath:'inset(0px 19.33% 0px 0px)'});
assert.deepEqual(clipped.clip,[0,0,.8067,1]);assert.equal(clipped.error,null);
assert.deepEqual(sourceEffects({...plain,clipPath:'inset(5px 10px)'}).clip,[.1,.1,.9,.9]);
const masked=sourceEffects({...plain,maskImage:'linear-gradient(to right, rgba(0, 0, 0, 0) 18%, rgb(0, 0, 0) 34%)'});
assert.deepEqual(masked.ramp,[.18,.34]);assert.equal(masked.error,null);
assert.ok(sourceEffects({...plain,clipPath:'polygon(10% 0, 90% 30%, 0 100%)'}).error);
assert.ok(sourceEffects({...plain,maskImage:'url(mask.svg)'}).error);
assert.ok(sourceEffects({...plain,filter:'blur(2px)'}).error);
assert.ok(sameSourceEffects(clipped,sourceEffects({...plain,clipPath:'inset(0px 19.33% 0px 0px)'})));
const el={},record={id:'rail',element:el,visible:true,z:1,localZ:0,nestedZ:0,order:0,alpha:1,geometry:[0,0,100,0,0,50,100,50],effects:clipped};
const packed={width:200,height:200,slots:new Map([['rail',{x:0,y:0,width:100,height:50}]])};
const shadow=new Map([[el,{u:30,v:40,rx:20,ry:10,alpha:.25}]]);
const data=sceneAtlasVertices([record],packed,shadow);
assert.equal(data.length,sceneAtlasStride*12);
assert.ok(Math.abs(data[sceneAtlasStride]-80.67)<.001); // clipped right vertex
assert.ok(Math.abs(data[sceneAtlasStride+2]-.40335)<.00001); // matching UV crop
const s=6*sceneAtlasStride;assert.ok(Math.abs(data[s+14]-.3)<.00001);assert.ok(Math.abs(data[s+17]-.1)<.00001);assert.equal(data[s+18],.25);
console.log('Rail clipping matches texture UVs; known rocket mask and ordered receiver shadow survive atlas projection.');
