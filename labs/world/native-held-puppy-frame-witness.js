// SOURCE-ONLY verifier, never enables depth admission or a render route.
import {ownsHeldSharedDepth} from "./native-shared-player-room.js";
import {ownsHeldPuppyEffect} from "./native-puppy-source.js";
import {ownsHeldCompiledPair} from "./native-scene-order.js";
export function verifyHeldPuppyFrame({frame,playerSnapshot,group,puppyEffect,compiled}){
 const revision=frame?.revision,band=playerSnapshot?.band;
 if(frame?.rooms?.["player-room"]!==playerSnapshot||!ownsHeldSharedDepth(playerSnapshot,group,revision,band)||
   frame.rooms?.["lab-puppy-room"]?.slots?.["effect:lab-puppy"]?.commands[0]!==puppyEffect||frame.t!==playerSnapshot.t||frame.reduced!==playerSnapshot.reduced||
   !ownsHeldPuppyEffect(puppyEffect,revision,playerSnapshot.t,playerSnapshot.reduced)||
   !ownsHeldCompiledPair(compiled,frame,group,band,puppyEffect))throw Error("HOLD puppy: exact current source and compiled frame identity required");
 return Object.freeze({revision,band,sourceOnly:true,dynamicDepthAdmitted:false,actualUpload:false});
}
