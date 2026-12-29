// Source cropping keeps the original image-to-world affine mapping. The
// existing device-space dirty clip remains authoritative; a sampling guard
// ensures the clipped pixels see the same neighboring source texels.
export function plateSubrect(rect,width,height,dirty,guard=4){
 if(!dirty)return {source:[0,0,width,height],dest:rect,full:true};
 const [x,y,w,h]=rect;let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
 for(const [dx,dy,dw,dh] of dirty){
  const a=Math.max(x,dx),c=Math.max(y,dy),e=Math.min(x+w,dx+dw),f=Math.min(y+h,dy+dh);
  if(e<=a||f<=c)continue;l=Math.min(l,a);t=Math.min(t,c);r=Math.max(r,e);b=Math.max(b,f);
 }
 if(!(l<r&&t<b))return null;
 const a=Math.max(0,Math.floor((l-x)*width/w)-guard),c=Math.max(0,Math.floor((t-y)*height/h)-guard);
 const e=Math.min(width,Math.ceil((r-x)*width/w)+guard),f=Math.min(height,Math.ceil((b-y)*height/h)+guard);
 const area=(e-a)*(f-c);
 if(area>=width*height*.9)return {source:[0,0,width,height],dest:rect,full:true};
 return {source:[a,c,e-a,f-c],dest:[x+a*w/width,y+c*h/height,(e-a)*w/width,(f-c)*h/height],full:false};
}

// A painter that consumes already-updated pose state can be skipped only
// when its complete visual support lies outside every dirty rectangle.
export function dirtyIntersects(rect,dirty,guard=2){
 if(!dirty)return true;
 const [x,y,w,h]=rect;return dirty.some(([l,t,dw,dh])=>x-guard<l+dw&&x+w+guard>l&&y-guard<t+dh&&y+h+guard>t);
}
