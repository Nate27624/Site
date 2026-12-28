import {permanentNativePresentation} from '../../engine/render/scene-v2/profile.js';
// A scene-ready, low-pressure presentation conversion must leave ongoing
// pointer motion alone. Long idle timeouts are a backstop only after silence.
export function canPresentKitchenImage({idleMs,timedOut,silenceMs}){
 return (idleMs>=4&&silenceMs>=350)||(timedOut&&silenceMs>=1200);
}

// Encoding and decoding already happened in a granted idle opportunity.
// Installing one decoded image is a small atomic DOM swap; a second idle
// timeout is unnecessary unless fresh user input interrupted the quiet time.
export function canInstallDecodedKitchenImage({silenceMs,hidden,connected}){
 return connected&&!hidden&&silenceMs>=350;
}

// Only the experimental retained renderer can consume the existing canvas
// pixels directly. Explicit diagnostic/user choices and native detail keep
// their existing presentation policy.
export function shouldRetainGpuKitchen({rasterScale,profile,requestedPresentation}){
 return rasterScale===1&&profile?.preferCanvasKitchen===true&&requestedPresentation===null;
}
// Resizes/editor visits may temporarily show native art without a permanent
// renderer failure. Do not begin replacing source elements in those cases.
export function shouldSettleGpuKitchenFallback(state,failure){return permanentNativePresentation(state,failure);}
