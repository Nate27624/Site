import assert from 'node:assert/strict';
import {createWorldPondPainter} from '../labs/world/pond-painter.js';
import {pondRoute,koiPose} from '../src/rooms/pond/koi-motion.js';
globalThis.Path2D=class{
 constructor(path){this.path=path;}
 rect(){}
 moveTo(){}
 lineTo(){}
 closePath(){}
};
const orange={id:'orange'},blue={id:'blue'},lilies={id:'lilies'};
const pond=createWorldPondPainter({orange,blue,lilies});
const calls=[],draws=[];
const ctx=new Proxy({},{
 get:(o,k)=>o[k]??((...args)=>{calls.push([k,...args]);if(k==='drawImage')draws.push(args);}),
 set:(o,k,v)=>(o[k]=v,true),
});
const poses=[0,1].map(i=>koiPose(1,i,pondRoute(1,i)));
const state={pellets:[],nips:[],quiet:[]};
pond.surface(ctx,1,poses,state);
assert.equal(draws.filter(x=>x[0]===orange).length,14);
assert.equal(draws.filter(x=>x[0]===blue).length,15);
assert.equal(draws.at(-1)[0],lilies);
assert.deepEqual(draws.at(-1).slice(1),[160,666]);
assert.equal(calls.filter(x=>x[0]==='clip').length,2);
assert.equal(calls.filter(x=>x[0]==='save').length,calls.filter(x=>x[0]==='restore').length);
const before=calls.length;
pond.flight(ctx,1,{...state,pellets:[{x:340,y:710,sx:320,sy:700,start:.9,land:1.2,size:1.8}]});
assert(calls.slice(before).some(x=>x[0]==='ellipse'));
assert.equal(calls.filter(x=>x[0]==='save').length,calls.filter(x=>x[0]==='restore').length);
console.log('Pond painter: original koi strips and lily layering, source clip, flight, balanced context PASS');
