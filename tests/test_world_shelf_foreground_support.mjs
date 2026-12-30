import test from "node:test";
import assert from "node:assert/strict";
import {authoredForegroundBounds,shelfForegroundSupport,restShelfClipRequired} from "../labs/world/shelf-foreground-support.js";
const box=[542,240,97,106],source=[94,217,120,130];
const paths=[
"M109 266L115 263 115 258 137 252Q142 251 147 257Q148 252 153 252L170 248 175 249 199 269 203 277 204 281 169 290 141 297 138 295Z",
"M109 271L171 254 206 280 206 289 199 291 205 323 201 325 198 317 145 330 145 337 140 338 137 313 119 307 116 329 111 330 113 300 110 287 104 281Z M119 288L135 300 136 311 119 307Z M147 327L195 316 195 313 146 324Z M145 302L194 291 194 300 175 298 146 308Z"
];
const bounds=paths.map(p=>authoredForegroundBounds(p,box,source));
const west=[546,216.1875,39.984375,100.796875],east=[585.25,207.328125,39.984375,100.796875];
const support=[west,east].map(b=>shelfForegroundSupport(bounds,b));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,[a,b]);
test("native journal projection includes all quadratic controls and lectern corners",()=>{
 const x=542+(104-94)*97/120,y=240+(248-217)*106/130;
 for(const s of support)near(s[1],y);
 near(support[0][0],x);near(support[1][0],east[0]);
 near(support[0][0]+support[0][2],west[0]+west[2]);
 near(support[1][0]+support[1][2],east[0]+east[2]);
 assert.deepEqual(authoredForegroundBounds("M0 0Q5 99 10 0Z",[0,0,10,100],[0,0,10,100]),[0,0,10,99]);
});
test("unrecognized and invalid paths or extents fail closed",()=>{
 for(const p of ["M0 0 A1 1 0 0 0 2 2Z","M0 0q1 2 3 4Z","M1Z","M1 2Q3 4Z","",null])assert.equal(authoredForegroundBounds(p,box,source),null);
 assert.equal(shelfForegroundSupport([bounds[0],null],west),null);
 assert.equal(restShelfClipRequired(null,[],1,1),true);
 assert.equal(restShelfClipRequired(support[0],null,1,1),true);
 assert.equal(restShelfClipRequired(support[0],[],0,1),true);
});
const backingDirty=(r,x,y,sx,sy)=>{
 const [l,t,w,h]=r,px=Math.floor(x+l*sx),py=Math.floor(y+t*sy),pw=Math.ceil(w*sx)+2,ph=Math.ceil(h*sy)+2;
 return [(px-1-x)/sx,(py-1-y)/sy,(pw+2)/sx,(ph+2)/sy];
};
test("actual integer-rounded backing dirty path: lamp disjoint, journal/shelf transition overlap",()=>{
 for(const [sx,sy,x,y] of [[1.367,1.354,233.08,47.68],[.711,.719,8.273,100.91],[.25,.248,6.25,160.35]]){
   const d=r=>backingDirty(r,x,y,sx,sy);
   for(let i=0;i<2;i++){
     assert.equal(restShelfClipRequired(support[i],[d([528,163,66,70])],sx,sy),false);
     assert.equal(restShelfClipRequired(support[i],[d(box)],sx,sy),true);
     assert.equal(restShelfClipRequired(support[i],[d([west,east][i])],sx,sy),true);
     const [l,t]=support[i];assert.equal(restShelfClipRequired(support[i],[d([l-1,t-1,1,1])],sx,sy),true);
   }
   // Telescope intersects east or its guard, but cannot affect west.
   assert.equal(restShelfClipRequired(support[0],[d([606.984375,177,105,135])],sx,sy),false);
   assert.equal(restShelfClipRequired(support[1],[d([606.984375,177,105,135])],sx,sy),true);
 }
});
