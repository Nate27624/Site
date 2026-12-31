import {assetUrl} from '../../app/asset-url.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {preparedCutoutSpecs,preparedCutoutSize,paintPreparedCutout,copyPreparedCutout} from './prepared-cutout-art.js';

// Preload one small exact atlas. Source-version mismatches, slow downloads,
// missing assets and the explicit native diagnostic use the original art.
export function createPreparedCutouts(){
 const prepared=runtimeOptions.perf==='native'?null:new Image(),modes={};
 if(prepared){prepared.decoding='async';prepared.src=assetUrl('layered/prepared-cutouts/atlas.png');}
 function get(name,sources,canvas=null){
  const spec=preparedCutoutSpecs[name];
  const canonical=spec.sources.every((path,i)=>sources[i]?.currentSrc===assetUrl(path)||sources[i]?.currentSrc===assetUrl(path,'42'));
  const baked=prepared?.complete&&prepared.naturalWidth===preparedCutoutSize[0]&&prepared.naturalHeight===preparedCutoutSize[1]&&canonical;
  modes[name]=baked?'prepared-png':prepared?'native-fallback':'native';
  return baked?copyPreparedCutout(name,prepared,canvas):paintPreparedCutout(name,sources,canvas);
 }
 return {get,stats:()=>({...modes})};
}
