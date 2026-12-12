// Run: node tests/world-navigation.cjs
const fs=require("node:fs"),assert=require("node:assert/strict"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"../index.html"),"utf8");
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new Function(js);
const map=js.match(/const mapPoints=([^\n]+);/)[1],edges=js.match(/const edges=([^\n]+);/)[1];
const start=js.indexOf("function route(points"),end=js.indexOf("(function boot(){",start);
assert(start>=0&&end>start);
const {points,links,route,makeNavigator,makeOrbit,makeCleaner,makeVisitor,makeActivityReservations}=new Function(
 "const mapPoints="+map+";const points=Object.fromEntries(Object.entries(mapPoints).map(([k,[x,y]])=>[k,[x/835*100,y/471*100]]));const edges="+edges+";"+js.slice(start,end)+";return {points,links:edges,route,makeNavigator,makeOrbit,makeCleaner,makeVisitor,makeActivityReservations};")();
let checks=0;function ok(value){assert(value,"check "+checks);checks++}
function onGraph(pos){return links.some(([a,b])=>{const p=points[a],q=points[b],dx=q[0]-p[0],dy=q[1]-p[1],u=((pos[0]-p[0])*dx+(pos[1]-p[1])*dy)/(dx*dx+dy*dy);return u>=-1e-8&&u<=1+1e-8&&Math.hypot(pos[0]-p[0]-u*dx,pos[1]-p[1]-u*dy)<1e-7;});}
const orbit=makeOrbit(points,links,route),dusty=makeCleaner(points,links,route),visitor=makeVisitor(points,links,route);
const activities=new Set(),jobs=new Set();
for(let i=0;i<12000;i++){orbit.advance(.05);dusty.advance(.05);activities.add(orbit.state.activity);jobs.add(dusty.state.phase);ok(onGraph(orbit.state.pos));ok(onGraph(dusty.state.pos));}
for(const activity of ["recharge","travel","stargaze","inspect","watch-fish","patrol"])ok(activities.has(activity));
ok(jobs.size===3);
ok(visitor.go("desk"));visitor.advance(.1);const before=visitor.state.pos.slice();ok(visitor.go("terrace"));ok(visitor.state.pos.every((x,i)=>x===before[i]));
for(let i=0;i<1000;i++){visitor.advance(.05);ok(onGraph(visitor.state.pos));}
ok(visitor.state.at==="terrace");ok(!visitor.go("missing"));ok(visitor.go("lab",true)&&visitor.state.at==="lab");
ok(orbit.go("portal",true)&&orbit.state.activity==="greet");const frozen=JSON.stringify(orbit.state);orbit.advance(0);orbit.advance(NaN);ok(frozen===JSON.stringify(orbit.state));
const a=makeOrbit(points,links,route),b=makeOrbit(points,links,route);
for(let i=0;i<6000;i++){a.advance(.05);b.advance(.05);ok(JSON.stringify(a.state)===JSON.stringify(b.state));}
const disconnected=makeNavigator({a:[0,0],b:[1,1]},[],route,"a",1);ok(!disconnected.go("b"));ok(!disconnected.busy());

const reservations=makeActivityReservations(),coordinatedOrbit=makeOrbit(points,links,route,reservations),coordinatedDusty=makeCleaner(points,links,route,reservations);
const seenOrbit=new Set(),seenDusty=new Set();
for(let i=0;i<36000;i++){
  coordinatedOrbit.advance(.05);coordinatedDusty.advance(.05);
  seenOrbit.add(coordinatedOrbit.state.activity);seenDusty.add(coordinatedDusty.state.phase);
  ok(!coordinatedOrbit.state.resource||coordinatedOrbit.state.resource!==coordinatedDusty.state.resource);
  for(const [actor,state] of [["orbit",coordinatedOrbit.state],["dusty",coordinatedDusty.state]]){
    ok(state.resource===null||reservations.owner(state.resource)===actor);
    ok(Object.values(reservations.snapshot()).filter(x=>x===actor).length===(state.resource?1:0));
  }
}
ok(seenOrbit.has("stargaze")&&seenOrbit.has("watch-fish")&&seenOrbit.has("inspect"));ok(seenDusty.has("clean")&&seenDusty.has("dock"));
const previous=coordinatedOrbit.state.resource;
ok(!coordinatedOrbit.go("missing"));ok(coordinatedOrbit.state.resource===previous);
ok(coordinatedOrbit.go("portal",true));ok(!previous||reservations.owner(previous)!=="orbit");
const locked=makeActivityReservations();for(const key of Object.keys(points))ok(locked.claim("lock:"+key,key));
const waitingCleaner=makeCleaner(points,links,route,locked),waitingOrbit=makeOrbit(points,links,route,locked);
for(let i=0;i<600;i++){waitingCleaner.advance(.05);waitingOrbit.advance(.05);}
ok(waitingCleaner.state.phase==="wait"&&waitingOrbit.state.activity==="wait");
ok(locked.release("lock:desk","desk"));
let acquired=false;for(let i=0;i<600;i++){waitingCleaner.advance(.05);waitingOrbit.advance(.05);if(locked.owner("desk")==="dusty"||locked.owner("desk")==="orbit")acquired=true;}
ok(acquired);
ok(!locked.release("intruder","landing"));ok(locked.owner("landing")==="lock:landing");
const exclusive=makeActivityReservations();ok(exclusive.claim("actor","one"));ok(exclusive.claim("actor","one"));ok(!exclusive.claim("actor","two"));ok(!exclusive.claim("other","one"));ok(!exclusive.claim("","three"));
console.log(JSON.stringify({checks,activities:[...activities],cleaner:[...jobs],coordinatedActivities:[...seenOrbit]}));
