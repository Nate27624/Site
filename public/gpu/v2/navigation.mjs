// Pure geometry-based navigation; no renderer dependency.
export function buildNavigation(surfaces,obstacles,options={}){
 const step=options.step??.25,radius=options.radius??.28,eps=1e-7;
 const nodes=new Map(),levels=[...new Set(surfaces.map(s=>s.y))];
 const key=(y,i,j)=>`${y}:${i}:${j}`;
 const on=(x,z,y)=>surfaces.some(s=>s.y===y&&x>=s.x0-eps&&x<=s.x1+eps&&z>=s.z0-eps&&z<=s.z1+eps);
 const clear=(x,z,y)=>!obstacles.some(b=>b.y1>y+.06&&b.y0<y+.82&&x>b.x0-radius&&x<b.x1+radius&&z>b.z0-radius&&z<b.z1+radius);
 const safe=(x,z,y)=>[-radius,0,radius].every(dx=>[-radius,0,radius].every(dz=>on(x+dx,z+dz,y)))&&clear(x,z,y);
 for(const y of levels){const ss=surfaces.filter(s=>s.y===y);const bounds=[Math.min(...ss.map(s=>s.x0)),Math.max(...ss.map(s=>s.x1)),Math.min(...ss.map(s=>s.z0)),Math.max(...ss.map(s=>s.z1))];
 for(let i=Math.floor(bounds[0]/step);i<=Math.ceil(bounds[1]/step);i++)for(let j=Math.floor(bounds[2]/step);j<=Math.ceil(bounds[3]/step);j++){
 const x=(i+.5)*step,z=(j+.5)*step;if(safe(x,z,y)){const id=key(y,i,j);nodes.set(id,{id,x,y,z,i,j,edges:[]});}
 }}
 for(const n of nodes.values())for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const v=nodes.get(key(n.y,n.i+di,n.j+dj));if(v&&safe((n.x+v.x)/2,(n.z+v.z)/2,n.y))n.edges.push(v.id);}
 function nearest(p,{max=Infinity,bounds=null}={}){let best=null,d=max*max;for(const n of nodes.values()){if(n.stair||n.y!==p.y)continue;if(bounds&&(n.x<bounds.x0||n.x>bounds.x1||n.z<bounds.z0||n.z>bounds.z1))continue;const dd=(n.x-p.x)**2+(n.z-p.z)**2;if(dd<d){d=dd;best=n;}}return best;}
 function link(a,b){if(!a.edges.includes(b.id))a.edges.push(b.id);if(!b.edges.includes(a.id))b.edges.push(a.id);}
 for(const [index,s] of (options.stairs??[]).entries()){const start=nearest(s.start,{max:.42}),end=nearest(s.end,{max:.42});if(!start||!end)throw Error('Stair landing not connected: '+index);let prev=start;for(const [i,p] of s.points.entries()){const n={id:'stair:'+index+':'+i,...p,stair:true,edges:[]};nodes.set(n.id,n);link(prev,n);prev=n;}link(prev,end);}
 function route(start,end){if(!start||!end)return null;const queue=[start.id],parent=new Map([[start.id,null]]);for(let k=0;k<queue.length;k++){const id=queue[k];if(id===end.id){const path=[];for(let cur=id;cur!==null;cur=parent.get(cur))path.push(nodes.get(cur));return path.reverse();}for(const e of nodes.get(id).edges)if(!parent.has(e)){parent.set(e,id);queue.push(e);}}return null;}
 return {nodes,nearest,route,safe};
}
