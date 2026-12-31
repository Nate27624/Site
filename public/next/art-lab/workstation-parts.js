/* Data-driven workstation object decomposition. All dimensions are native pixels. */
(function(root){"use strict";
const BASE="../assets/objects/workstation-parts/";
function image(url,w,h){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>im.naturalWidth===w&&im.naturalHeight===h?resolve(im):reject(Error("Invalid image size: "+url));im.onerror=()=>reject(Error("Missing asset: "+url));im.src=url;});}
function validate(m){const seen=new Set(),[W,H]=m.size;
 for(const o of m.objects){const [x,y,w,h]=o.rect;if(seen.has(o.id)||x<0||y<0||w<=0||h<=0||x+w>W||y+h>H)throw Error("Invalid object: "+o.id);seen.add(o.id);if(o.parent&&!seen.has(o.parent))throw Error("Parent must precede child: "+o.id);if(!o.parent&&(!o.profile||(!o.footprint&&o.mount!=="wall")))throw Error("Missing floor geometry: "+o.id);if(o.anchor[0]<0||o.anchor[0]>=w||o.anchor[1]<0||o.anchor[1]>=h)throw Error("Invalid anchor: "+o.id);}
 return m;
}
function contact(line,x){if(x<=line[0][0])return line[0][1];for(let i=1;i<line.length;i++){const [a,b]=line[i-1],[c,d]=line[i];if(x<=c)return b+(d-b)*(x-a)/(c-a);}return line.at(-1)[1];}
async function load(){const r=await fetch(BASE+"manifest.json");if(!r.ok)throw Error("Workstation registry unavailable");const m=validate(await r.json());const [backs,objects]=await Promise.all([Promise.all(m.backings.map(b=>image(BASE+b.asset,...b.size))),Promise.all(m.objects.map(async o=>({...o,im:await image(BASE+o.asset,...o.size)})))]);
 return {m,backs,objects,byId:Object.fromEntries(objects.map(o=>[o.id,o])),hidden:new Set()};
}
function isolate(c,o){c.canvas.width=o.rect[2];c.canvas.height=o.rect[3];c.imageSmoothingEnabled=false;if(o.frame)c.drawImage(o.im,...o.frame,0,0,...o.rect.slice(2));else c.drawImage(o.im,0,0,...o.rect.slice(2));}
function backing(c,s){for(const im of s.backs)c.drawImage(im,...s.m.origin);}
function drawObject(c,s,o){if(s.hidden.has(o.id))return;const [ox,oy]=s.m.origin,[x,y,w,h]=o.rect;if(o.frame)c.drawImage(o.im,...o.frame,ox+x,oy+y,w,h);else c.drawImage(o.im,ox+x,oy+y,w,h);}
function draw(c,s){for(const o of s.objects)drawObject(c,s,o);}
function foreground(s,o,x,y){const p=o.parent?s.byId[o.parent]:o;return contact(p.profile,x-s.m.origin[0])+s.m.origin[1]>y;}
function redraw(c,s,x,y,left,top,size){c.save();c.beginPath();c.rect(left,top,size,size);c.clip();for(const o of s.objects)if(foreground(s,o,x,y))drawObject(c,s,o);c.restore();}
root.WorkstationParts=Object.freeze({load,validate,contact,backing,draw,drawObject,foreground,redraw,isolate});
})(globalThis);
