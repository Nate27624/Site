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
