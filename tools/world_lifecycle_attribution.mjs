// Host and page use separate monotonic clock origins. A CDP round-trip only
// brackets an evaluating page's clock reading; it does not synchronize clocks.
export function clockOffsetBounds(probes, allowanceMs = 1) {
  if (!probes.length || !Number.isFinite(allowanceMs) || allowanceMs < 0) return null;
  let low=-Infinity,high=Infinity;
  for(const {hostStartMs,pageMs,hostEndMs} of probes){
    if(![hostStartMs,pageMs,hostEndMs].every(Number.isFinite)||hostEndMs<hostStartMs)return null;
    low=Math.max(low,hostStartMs-pageMs-allowanceMs);
    high=Math.min(high,hostEndMs-pageMs+allowanceMs);
  }
  return low<=high?[low,high]:null;
}
export function attributeReturn(row,{hostActivationStartMs,hostActivationAckMs,hostObservedReadyMs,clockProbes}) {
  const fields=["visibilityHandlerMs","runtimeStartMs","rafStartMs","renderStartMs","drawCompletedMs","readyMs"];
  const times=fields.map(k=>row[k]);
  if(row.status!=="ready"||row.kind!=="return"||!times.every(Number.isFinite)||
    times.some((v,i)=>i&&v<times[i-1]))throw Error("No ordered completed visible RAF return for generation "+row.generation);
  if(![hostActivationStartMs,hostActivationAckMs,hostObservedReadyMs].every(Number.isFinite)||
    hostActivationStartMs>hostActivationAckMs||hostActivationAckMs>hostObservedReadyMs)throw Error("Invalid host activation clock");
  const offset=clockOffsetBounds(clockProbes);
  // Do not clamp a negative result or fabricate a point estimate when origins
  // disagree. A bracket includes CDP transport and any clock uncertainty.
  const toHost=page=>offset?[page+offset[0],page+offset[1]]:null;
  const visibilityHost=toHost(times[0]),drawHost=toHost(times[4]),readyHost=toHost(times[5]);
  const beforeStamp=stamp=>stamp&&stamp.map(v=>v-hostActivationStartMs);
  const afterStamp=stamp=>stamp&&[hostObservedReadyMs-stamp[1],hostObservedReadyMs-stamp[0]];
  return {
    generation:row.generation,clockOffsetBoundsMs:offset,clockProbes,
    hostActivationStartMs,hostActivationAckMs,hostObservedReadyMs,
    clockCaveat:"Round-trip brackets with 1ms timer allowance assume one stable offset across the measured switch. Null means no common offset. Brackets, not physical presentation.",
    activationAckMs:hostActivationAckMs-hostActivationStartMs,
    activationToVisibilityBoundsMs:beforeStamp(visibilityHost),
    completedDrawToObservedReadyBoundsMs:afterStamp(drawHost),readyToObservedReadyBoundsMs:afterStamp(readyHost),
    pageVisibilityToRuntimeStartMs:times[1]-times[0],pageRuntimeStartToRafMs:times[2]-times[1],
    pageRafToRenderStartMs:times[3]-times[2],pageRenderCpuMs:times[4]-times[3],
    pageVisibilityToCompletedDrawMs:times[4]-times[0],pageCompletedDrawToReadyMs:times[5]-times[4],
    row,
  };
}
