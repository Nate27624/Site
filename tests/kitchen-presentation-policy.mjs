import assert from 'node:assert/strict';
import {canPresentKitchenImage,canInstallDecodedKitchenImage} from '../src/rooms/kitchen/kitchen-presentation-policy.js';
const check=(idleMs,timedOut,silenceMs)=>canPresentKitchenImage({idleMs,timedOut,silenceMs});
assert(!check(15,false,100));assert(!check(0,true,500));assert(!check(3,false,5000));
assert(check(4,false,350));assert(check(0,true,1200));assert(check(10,false,5000));
console.log('Kitchen presentation respects recent pointer input and uses an idle-timeout backstop only after silence.');

const install=(silenceMs,hidden=false,connected=true)=>canInstallDecodedKitchenImage({silenceMs,hidden,connected});
assert(!install(349));assert(install(350));assert(install(1000));
assert(!install(2000,true));assert(!install(2000,false,false));
console.log('A decoded swap needs no second idle wait unless fresh input, tab hiding or disconnect intervenes.');
