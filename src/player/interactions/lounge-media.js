// User-activated guitar audio and persistent TV controls. The pointer merely
// dispatches actions to this room controller; audio and storage live here.
export function createLoungeMediaControls({stage,lookup,focusTarget,onHidden=()=>{}}) {
 const $=lookup;
// Audio is created only within the player's first speaker click/tap.
const riffNotes=[
 [0,43,.65],[.15,55,.38],[.30,59,.48],[.47,62,.46],[.65,66,.58],[.92,62,.39],
 [1.10,48,.63],[1.23,55,.39],[1.39,60,.49],[1.57,64,.48],[1.74,67,.63],[2.02,64,.39],
 [2.23,50,.55],[2.38,57,.43],[2.53,62,.51],[2.73,66,.54],
 [3,43,.58],[3.04,55,.52],[3.08,59,.40],[3.12,62,.36],[3.16,67,.43]
];
const leftSpeaker=[207,409,237,453],rightSpeaker=[293,394,312,437],tvBox=[227,381,293,440];
let disposed=false;
const cabinetVisible=()=>!disposed&&!stage.classList.contains('layout-editing')&&!$('layered-media-console')?.hidden;
let riffContext,activeRiff=null;
const strings=new Map();
function guitarString(ctx,midi){
 if(strings.has(midi))return strings.get(midi);
 const rate=ctx.sampleRate,hz=440*2**((midi-69)/12),delay=rate/hz-.5;
 const length=Math.ceil(delay)+2,wire=new Float32Array(length);
 let seed=midi*9689,prev=0;
 for(let i=0;i<length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  prev=.56*prev+.44*(seed/2147483648-1);
  wire[i]=prev;
 }
 const channel=ctx.createBuffer(1,Math.round(rate*(midi<53?1.64:1.48)),rate),data=channel.getChannelData(0);
 let body=0,prior=0;
 for(let i=0;i<data.length;i++){
  const head=i%length,read=(head+length-delay)%length,k=Math.floor(read),f=read-k;
  const vibration=wire[k]*(1-f)+wire[(k+1)%length]*f;
  wire[head]=(.57*vibration+.43*prior)*(midi<53?.996:.994);prior=vibration;
  body=.965*body+.035*vibration;
  const attack=Math.min(1,i/(rate*.003)),tail=Math.min(1,(data.length-i)/(rate*.14));
  data[i]=(vibration*.72+body*.32)*attack*tail;
 }
 strings.set(midi,channel);return channel;
}
function endRiff(run,cancel=false){
 if(activeRiff!==run)return;
 activeRiff=null;delete stage.dataset.loungeRiff;
 if(cancel){for(const source of run.notes)try{source.stop()}catch{};for(const node of run.nodes)try{node.disconnect()}catch{}}
}
// A trusted speaker gesture may prime Web Audio synchronously while the
// scene's existing authoritative input transaction completes on its frame.
// Priming never starts music and leaves original note graph untouched.
function ensureRiffContext(){
 const AC=window.AudioContext||window.webkitAudioContext;
 if(disposed||!AC)return null;
 try{riffContext??=new AC();return riffContext}catch{return null}
}
function prepareGuitarAudio(){
 if(!cabinetVisible())return false;
 const ctx=ensureRiffContext();if(!ctx)return false;
 try{Promise.resolve(ctx.resume()).catch(()=>{});return true}catch{return false}
}
function playGuitarRiff(){
 if(activeRiff||!cabinetVisible())return;
 const ctx=ensureRiffContext();if(!ctx)return;
 const run={notes:[],nodes:[]};
 activeRiff=run;
 ctx.resume().then(()=>{
  if(activeRiff!==run||document.hidden){endRiff(run);return}
  const volume=ctx.createGain(),warmth=ctx.createBiquadFilter();
  volume.gain.value=.34;
  warmth.type='lowpass';warmth.frequency.value=3950;warmth.Q.value=.3;
  warmth.connect(volume);volume.connect(ctx.destination);run.nodes.push(warmth,volume);
  const start=ctx.currentTime+.018;
  stage.dataset.loungeRiff='playing';
  for(const [i,[at,midi,velocity]] of riffNotes.entries()){
   const note=ctx.createBufferSource(),touch=ctx.createGain();
   note.buffer=guitarString(ctx,midi);touch.gain.value=velocity;
   note.connect(touch);touch.connect(warmth);run.notes.push(note);run.nodes.push(note,touch);
   note.onended=()=>{
    try{note.disconnect();touch.disconnect()}catch{}
    if(i===riffNotes.length-1){
     try{warmth.disconnect();volume.disconnect()}catch{};endRiff(run);
    }
   };
   note.start(start+at);
  }
 }).catch(()=>endRiff(run,true));
}
function visibility(){if(document.hidden){if(activeRiff)endRiff(activeRiff,true);onHidden();}}
document.addEventListener('visibilitychange',visibility);
const tvPowerKey='personalRealm.loungeTvPower';
const tvControl=focusTarget('Toggle TV power',tvBox,()=>{if(cabinetVisible())toggleLoungeTv()});
let tvInitiallyOn=true;
try{tvInitiallyOn=localStorage.getItem(tvPowerKey)!=='off'}catch{}
setLoungeTv(tvInitiallyOn);
focusTarget('Play guitar riff on left speaker',leftSpeaker,playGuitarRiff);
focusTarget('Play guitar riff on right speaker',rightSpeaker,playGuitarRiff);
function toggleLoungeTv(){
 if(disposed)return false;
 const on=stage.dataset.loungeTv==='off';
 setLoungeTv(on);
 // Waking the TV for the Wii does not change the player's saved choice.
 try{localStorage.setItem(tvPowerKey,on?'on':'off')}catch{}
}
function setLoungeTv(on){
 if(disposed)return false;
 stage.dataset.loungeTv=on?'on':'off';
 tvControl.setAttribute('aria-pressed',String(on));
 stage.dispatchEvent(new Event('lounge-tv-change'));
}
 function dispose(){if(disposed)return;disposed=true;document.removeEventListener('visibilitychange',visibility);if(activeRiff)endRiff(activeRiff,true);strings.clear();if(riffContext){const ctx=riffContext;riffContext=null;try{Promise.resolve(ctx.close()).catch(()=>{})}catch{}}}
 return {leftSpeaker,rightSpeaker,tvBox,cabinetVisible,prepareGuitarAudio,playGuitarRiff,toggleLoungeTv,setLoungeTv,dispose};
}
