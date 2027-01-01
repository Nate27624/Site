// SOURCE-ONLY verifier, never enables depth admission or a render route.
import {ownsHeldSharedDepth} from "./native-shared-player-room.js";
import {ownsHeldPuppyEffect} from "./native-puppy-source.js";
import {ownsHeldCompiledAvatar} from "./native-scene-order.js";
export function verifyHeldPuppyFrame({frame,playerSnapshot,group,puppyEffect,compiled}){
 const revision=frame?.revision,band=playerSnapshot?.band;
 if(frame?.rooms?.["player-room"]!==playerSnapshot||!ownsHeldSharedDepth(playerSnapshot,group,revision,band)||
   !ownsHeldPuppyEffect(puppyEffect,revision,playerSnapshot.t,playerSnapshot.reduced)||
   !ownsHeldCompiledAvatar(compiled,frame,group))throw Error("HOLD puppy: exact current source and compiled frame identity required");
 return Object.freeze({revision,band,sourceOnly:true,dynamicDepthAdmitted:false,actualUpload:false});
}
