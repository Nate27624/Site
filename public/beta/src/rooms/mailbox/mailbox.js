import { bindDrawRegistration } from "../../engine/render/room-drawing.js";
export function registerMailbox({registerSprite,registerNook,getContext,getTime,
 stage,motion,reduce,chestShape,contact,pivot,path,oval,star,gold}) {
 const {cos,PI}=Math;let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const nookPart=bindDrawRegistration(registerNook,5,getContext,enter);
// Share a hinge clock so mouse and keyboard activation move all pieces together.
let mailAt=-10;
stage.addEventListener('open-mailbox',()=>{if(motion.checked&&!reduce.matches)mailAt=getTime()});
// All four pieces use the same registration point on the proposal sheet.
const postBox=[687,632,99,99],mailSource=[0,0,120,120];
function mailPiece(id,label,d,render){
 nookPart(id,label,postBox,mailSource,d,(t,a,paint)=>{
  const age=t-mailAt,ease=x=>.5-.5*cos(PI*Math.max(0,Math.min(1,x)));
  render(paint,ease(age/.36)-ease((age-1.7)/.53),t,age);
 },855,790);
}
mailPiece('mail-post','Front terrace • timber post','M50 50H65V104H50Z',paint=>{
 contact(56,108,43,10);paint();
});
mailPiece('mail-garden','Front terrace • rock garden',
 'M12 104L19 99 16 94 22 94 17 89 25 90 23 83 30 87 30 79 39 87 34 74 45 80 50 91 63 91 67 80 79 74 74 82 82 81 77 89 85 86 88 92 94 91 91 96 99 100 92 102 87 109 78 109 74 115 66 115 60 120 48 120 42 116 32 116 27 111 20 111Z',paint=>paint());
mailPiece('mailbox','Front terrace • red letterbox',
 'M28 52V38Q28 27 39 24L61 16Q78 13 82 31V47L55 59Z',(paint,open)=>{
 paint();
 if(open>0){
  g.globalAlpha=Math.min(1,open*4);
  chestShape('M30 51V37C31 21 53 24 53 42V56Z','#301429','#ff9672');
 }
});
mailPiece('mail-door','Mailbox • hinged door',
 'M28 52V38C29 20 54 19 55 42V59Z',(paint,open)=>{
 g.translate(41,55);g.transform(1,0,.44*open,1-1.34*open,0,0);g.translate(-41,-55);paint();
});
sprite('mail-flag','Mailbox • signal flag',postBox,t=>{
 const p=Math.max(0,1-Math.abs(t-mailAt-1.1)/1.1);
 if(!p)return;
 g.scale(.825,.825);g.globalAlpha=Math.min(1,p*5);
 pivot(68,21,-1.3*(1-p),()=>{
  path('#532737',3,68,21,68,5);path('#ffc781',1,68,21,68,5);
  chestShape('M68 5L82 2 80 7 82 10 68 13Z','#ef4338');
 });
});
sprite('mail-letter','Mailbox • sealed letter',postBox,t=>{
 const a=t-mailAt;
 if(a<.15||a>2)return;
 const lift=Math.min(1,(a-.15)/.6,(2-a)/.5);
 g.translate(34-12*lift,36-24*lift);g.rotate(.16-.33*lift);g.scale(lift,lift);
 chestShape('M-11 -7H11V7H-11Z','#fff1c2');
 chestShape('M-11 -7L0 2 11 -7Z','#fff8d7','#c2885b');
 oval(0,1,2.3,2.3,'#c43938');star(14,-5,2,gold);
});
 return {isAnimating:now=>now-mailAt<2.4};
}
