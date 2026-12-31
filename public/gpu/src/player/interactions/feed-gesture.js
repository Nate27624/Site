// The glove remains attached to the actual scene cursor during the toss.
export function bindPondFeedGesture({stage,cursor,animate}){
// A quick feeding gesture stays attached to the cursor, not the pond layer.
const feedArm=document.createElementNS('http://www.w3.org/2000/svg','svg');
feedArm.setAttribute('viewBox','0 0 35 36');
feedArm.setAttribute('aria-hidden','true');
feedArm.style.cssText='position:absolute;left:0;top:0;width:35px;height:36px;overflow:visible;z-index:5;pointer-events:none;opacity:0';
feedArm.innerHTML='<g transform="translate(22 22)"><g><path d="M0 0Q5.4 3.7 10 .4" fill="none" stroke="#211a2b" stroke-width="2.2" stroke-linecap="round"/><path d="M9.5 1.5Q8.6-.7 10.5-1.4l1.3.3 1.8-1.2q1-.5 1.4.2.3.6-.5 1.4l1.9-.55q.95-.15 1 .55t-1 1.2l-1.8.8q1.3.1 1.1.75-.15.7-1.3.92l-2.2.25q-1.4.15-2.7-1.12Z" fill="#fffbed" stroke="#262033" stroke-width="1.05"/></g></g>';
cursor.append(feedArm);
const feedHand=feedArm.querySelector('g g');
let feedAnimation;
stage.tossPondFood=(event,x,y)=>{
 if(cursor.hidden||event.pointerType==='touch'||!animate())return null;
 const matrix=feedHand.parentElement.getScreenCTM();
 if(!matrix)return null;
 const shoulder=new DOMPoint(0,0).matrixTransform(matrix);
 const turn=Math.atan2(y-shoulder.y,x-shoulder.x)*180/Math.PI;
 feedHand.setAttribute('transform','rotate('+turn.toFixed(1)+')');
 const hand=feedHand.getScreenCTM();
 if(!hand)return null;
 const origin=new DOMPoint(16,.6).matrixTransform(hand);
 feedAnimation?.cancel();
 feedAnimation=feedArm.animate([{opacity:1},{opacity:1,offset:.56},{opacity:0}],{duration:460,easing:'ease-out'});
 return origin;
};
}
