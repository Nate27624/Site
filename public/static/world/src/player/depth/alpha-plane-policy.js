// Scheduled prewarming must never compete with scene startup or pointer
// movement. An uncached source continues to use the original live stencil;
// the cache is only a performance optimization, not a readiness gate.
export function alphaPlaneMayBuild({enabled,sceneReady,inputSilence,idleTime,timedOut}){
 if(!enabled)return true;
 if(!sceneReady||inputSilence<350)return false;
 return idleTime>=5||timedOut&&inputSilence>=1200;
}
