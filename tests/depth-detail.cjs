// Run: node tests/depth-detail.cjs
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const s=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
new Function(s.match(/<script>([\s\S]*?)<\/script>/)[1]);
const detail=s.slice(s.indexOf("function detailKind("),s.indexOf("function refineSceneSilhouettes("));
const run=new Function("const mapWidth=40,mapHeight=40,floorZones={stairFloor:[]};"+s.match(/function inPolygon\([^\n]+/)[0]+detail+
String.raw`
const w=80,h=80,rgba=new Uint8Array(w*h*4),o={name:"test-plant",minX:10,maxX:30,minY:10,maxY:30,poly:[[10,10],[30,10],[30,30],[10,30]]};
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let c=[55,65,105];if(x>=20&&x<60&&y>=20&&y<60)c=y<46?(x%4<2?[32,150,68]:[45,125,50]):[150,95,55];if(x>=34&&x<42&&y>=26&&y<36)c=[55,65,105];rgba.set([...c,255],(y*w+x)*4);}
const v=nativeDetailRows(o,rgba,w,h),at=(x,y)=>v.rows.get(y)?.some(([a,b])=>x/2>=a&&x/2<b)||false;
const flat=new Uint8Array(w*h*4).fill(100),same=nativeDetailRows(o,flat,w,h);
const rail={name:"test-rail",minX:10,maxX:13,minY:10,maxY:30,poly:[[10,10],[13,10],[13,30],[10,30]]};
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=x>=20&&x<26&&y>=20&&y<60?[185,140,70]:[40,55,90];rgba.set([...c,255],(y*w+x)*4);}
const rm=nativeDetailRows(rail,rgba,w,h),railAt=(x,y)=>rm.rows.get(y)?.some(([a,b])=>x/2>=a&&x/2<b)||false;
return {gap:!at(38,30),leaf:at(26,30),pot:at(38,52),removed:v.removed,uniform:same.added===0&&same.removed===0,rail:railAt(23,40)&&!railAt(30,40)};
`);
const result=run();assert.equal(result.gap,true);assert.equal(result.leaf,true);assert.equal(result.pot,true);assert.equal(result.removed,80);assert.equal(result.uniform,true);assert.equal(result.rail,true);
const decl=s.split("\n").filter(v=>/^const (foregroundMasks|frontProfiles|supportProfiles|occluderByName|occluderBounds)=|^function frontAt/.test(v)).join("\n");
const compare=new Function(decl+"\nconst independentRailObject=()=>false,worldObjectParts=new Map(),railFamily=()=>null;\n"+s.match(/function contactDepth\(o,x\)\{[\s\S]*?\n\}/)[0]+`
const group=occluderBounds.filter(o=>o.name.startsWith("stair-near-rail-"));
let checked=0;
for(let x=405;x<=495;x+=.5){const base=contactDepth(group[0],x);for(const o of group){if(contactDepth(o,x)!==base)throw Error("inconsistent stair rail depth");checked++;}}
return checked;
`);
assert.equal(compare(),1448);
console.log("Depth detail synthetic tests passed",result,"stair depth comparisons:",compare());
