"""Account for original scheduled pointer events, not duplicate coalesced copies."""
import math

def match_scheduled_inputs(events,start_ms,count,hz):
    step=1000/hz
    tolerance=min(4.0,step*.2)
    matches={};duplicates=0;unmatched=0
    for event in events:
        for timestamp in event['coalesced'] or [event['timestamp']]:
            index=round((timestamp-start_ms)/step)
            if not 0<=index<count or abs(timestamp-(start_ms+index*step))>tolerance:
                unmatched+=1
                continue
            delay=max(0,event['at']-timestamp)
            if index in matches:
                duplicates+=1
                matches[index]=min(matches[index],delay)
            else:matches[index]=delay
    values=sorted(matches.values())
    return {
        'matchedSourceCount':len(matches),
        'missingSourceCount':count-len(matches),
        'duplicateSourceCount':duplicates,
        'unmatchedSourceCount':unmatched,
        'matchedSourceP95Ms':values[max(0,math.ceil(len(values)*.95)-1)] if values else None,
    }
