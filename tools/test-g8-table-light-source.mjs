import assert from "node:assert/strict";
import {tableLightCommands,TABLE_LIGHT_MAX,constellationBounds} from "../labs/world/native-coffee-table-light.js";
import {validateScopedCommands} from "../labs/world/gpu-scoped-command-pass.js";
let max=0,count=0;
for(let t=0;t<20;t+=.137)for(const age of [0,.01,.4,1.3,2.5,3.5999,3.6,100])for(const lifted of [null,"left","right"]){
 const commands=tableLightCommands(t,age,lifted,false);
 assert(commands.length===(age>0&&age<3.6?43:42)-(lifted?19:0));
 assert(commands.length<=TABLE_LIGHT_MAX);validateScopedCommands(commands,{allowTableConstellation:true});if(age>0&&age<3.6)assert(constellationBounds(age));
 assert.deepEqual(tableLightCommands(t,age,lifted,true),[]);
 max=Math.max(max,commands.length);count++;
}
console.log(JSON.stringify({cases:count,max,reducedAndLifted:true,sourceOnly:true}));
