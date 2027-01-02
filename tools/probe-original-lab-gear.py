"""Test-only extension to pinned original workshop source; exact painter remains unchanged."""
import pathlib,sys
p=pathlib.Path(sys.argv[1])/"src/rooms/workshop/workshop.js"
s=p.read_text()
assert s.count("function repaintFrame(target,phase){")==1
assert s.count("render(phase,last.time,last.age,true);")==1
assert s.count("source=lookup('layered-'+id);")==1
s='import {visualHitSurface} from "../../engine/render/static-effect-hit-surface.js";\n'+s
s=s.replace("function repaintFrame(target,phase){","function repaintFrame(target,phase,proofAge=last?.age){").replace("render(phase,last.time,last.age,true);","render(phase,last.time,proofAge,true);")
s=s.replace("source=lookup('layered-'+id);","""source=lookup('layered-'+id);
  if(id==='lab-gear')source.__gearProbe=body=>{
   if(!last||!part||body.naturalWidth!==source.width||body.naturalHeight!==source.height)throw Error('Gear original capture owner missing');
   const encode=bytes=>{let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(out);};
   const alpha=c=>{const d=canvas2D(c).getImageData(0,0,c.width,c.height).data,a=new Uint8Array(c.width*c.height);for(let i=0;i<a.length;i++)a[i]=d[i*4+3];return encode(a);};
   const actualEffect=source.toDataURL().split(',')[1],actualHit=alpha(visualHitSurface(source));
   const cels=[],effect=document.createElement('canvas'),hit=document.createElement('canvas');
   // Match canvas2d=scene original source CPU backing, not detached accelerated canvas.
   effect.id='layered-lab-gear-proof';effect.width=hit.width=source.width;effect.height=hit.height=source.height;
   const h=canvas2D(hit,{willReadFrequently:true});
   for(let i=0;i<=135;i++){
    repaintFrame(effect,'effect',i/60);
    h.resetTransform();h.clearRect(0,0,hit.width,hit.height);h.drawImage(body,0,0);h.drawImage(effect,0,0);
    cels.push({effect:effect.toDataURL().split(',')[1],hit:alpha(hit)});
   }
   const stage=source.parentElement,root=stage.getBoundingClientRect(),gear=source.getBoundingClientRect(),blockers=[];
   const excluded=new Set(['library-dust','napping-cat','cat-dreams','portal-return','pond-petals','tree-roots','pond-frog','pond-turtle','dome-crown','dome-harness','deck-underside','lounge-beanbag','lounge-media-bay','lounge-wii-console','lounge-snes-console','cherry-soil','cherry-soil-apron','pond-bank-weathering']);
   for(const c of stage.children){
    if(!c.id.startsWith('layered-')||c.tagName!=='CANVAS'||c.hidden||+c.style.zIndex<=1050||excluded.has(c.id.slice(8)))continue;
    const b=c.getBoundingClientRect();
    if(b.right<gear.left||b.left>gear.right||b.bottom<gear.top||b.top>gear.bottom)continue;
    const surface=visualHitSurface(c);
    blockers.push({id:c.id.slice(8),z:+c.style.zIndex,box:[b.x-root.x,b.y-root.y,b.width,b.height],size:[surface.width,surface.height],alpha:alpha(surface)});
   }
   return {actualEffect,actualHit,part:part.toDataURL().split(',')[1],cels,blockers};
  };""")
p.write_text(s)
