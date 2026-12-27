import assert from 'node:assert/strict';
import {shouldUseNativeBistro} from '../src/rooms/kitchen/bistro-composite.js';
for(const mode of [undefined,'preparing','priming','active','native','unavailable','native-fallback']){
 for(const failure of [undefined,null,'',false,0,'WebGL unavailable','Context lost']){
  for(const kitchen of [undefined,'canvas','settling','settled','partial','fallback','direct'])
   assert.equal(shouldUseNativeBistro(mode,failure,kitchen),mode==='native-fallback'&&kitchen==='settled'&&typeof failure==='string'&&failure.length>0,{mode,failure,kitchen});
 }
}
console.log('Native bistro permitted only after an actual terminal retained failure, not temporary fallback or active renderer.');
