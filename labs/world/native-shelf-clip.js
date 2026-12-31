// Exact source-native shelf clip geometry for shared stencil scopes.
// Restricted SVG grammar supports the actual c75 M/L/H/V/Q/Z paths only.
// No curve flattening. Cubics/arcs or unexpected open paths fail closed.
export function parseNativeClipPath(d){
 const re=/[A-Za-z]|[-+]?(?:\d*\.?\d+)(?:[eE][-+]?\d+)?/g;
 if(typeof d!=='string'||d.replace(re,'').replace(/[,\s]/g,''))throw Error('Invalid native clip path token');
 const tokens=d.match(re)??[],loops=[];let i=0,command=null,current=[0,0],start=null,segments=[];
 const letter=s=>typeof s==='string'&&/^[A-Za-z]$/.test(s);
 const num=()=>{if(i>=tokens.length||letter(tokens[i]))throw Error('Missing native path number');const v=Number(tokens[i++]);if(!Number.isFinite(v))throw Error('Invalid path number');return v};
 const pair=rel=>{const x=num(),y=num();return rel?[current[0]+x,current[1]+y]:[x,y]};
 const segment=(to,control=null)=>{if(!start)throw Error('Native path missing move');segments.push({kind:control?'quadratic':'line',from:current.slice(),...(control?{control}:{}),to});current=to};
 const close=()=>{if(!start||!segments.length)throw Error('Empty native clip loop');if(JSON.stringify(current)!==JSON.stringify(start))segment(start.slice());loops.push(segments);current=start;start=null;segments=[]};
 while(i<tokens.length){
  if(letter(tokens[i]))command=tokens[i++];
  if(!command)throw Error('Missing native clip command');
  const type=command.toUpperCase(),rel=command!==type;
  if(type==='M'){if(start)throw Error('Unclosed native clip loop');current=pair(rel);start=current.slice();command=rel?'l':'L'}
  else if(type==='L')segment(pair(rel));
  else if(type==='H'){const x=num();segment([rel?current[0]+x:x,current[1]])}
  else if(type==='V'){const y=num();segment([current[0],rel?current[1]+y:y])}
  else if(type==='Q'){const control=pair(rel),to=pair(rel);segment(to,control)}
  else if(type==='Z'){close();command=null}
  else throw Error('Unsupported native clip command '+type);
 }
 if(start||!loops.length)throw Error('Unclosed native clip path');
 return loops;
}
const LECTERN='M109 271L171 254 206 280 206 289 199 291 205 323 201 325 198 317 145 330 145 337 140 338 137 313 119 307 116 329 111 330 113 300 110 287 104 281Z M119 288L135 300 136 311 119 307Z M147 327L195 316 195 313 146 324Z M145 302L194 291 194 300 175 298 146 308Z';
const JOURNAL='M109 266L115 263 115 258 137 252Q142 251 147 257Q148 252 153 252L170 248 175 249 199 269 203 277 204 281 169 290 141 297 138 295Z';
const OUTER='M-1000 -1000H2000V2000H-1000Z ';
function mapPath(d,m){
 const p=([x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 return parseNativeClipPath(d).map(loop=>loop.map(q=>({kind:q.kind,from:p(q.from),...(q.control?{control:p(q.control)}:{}),to:p(q.to)})));
}
export function shelfForegroundClip(){
 // Exact c75 shelfForeground registration for lectern and open journal:
 // same native source and placed box, two separate evenodd intersections.
 const [x,y,w,h]=[542,240,97,106],[a,b,c,d]=[94,217,120,130],m=[w/c,0,0,h/d,x-a*w/c,y-b*h/d];
 return {paths:[LECTERN,JOURNAL].map(p=>({op:'intersect',rule:'evenodd',segments:mapPath(OUTER+p,m)}))};
}
export function shelfBayClip(row,box,source=[673,232,60,125]){
 const [left,right]=[row.edges[0],row.edges.at(-1)],y=row.y,base=y-(right-left)*row.slope;
 if(!row.enclosed)throw Error('Native shelf bay not enclosed');
 const [x,v,w,h]=box,[a,b,c,d]=source,m=[w/c,0,0,h/d,x-a*w/c,v-b*h/d];
 const exact='M'+left+' '+y+'L'+right+' '+base+'v-24l-'+(right-left)+' '+(y-base)+'Z';
 return {rect:box.slice(),paths:[{op:'intersect',rule:'nonzero',segments:mapPath(exact,m)}]};
}
