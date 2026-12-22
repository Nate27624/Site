export function drawPondTurtle(g, turtlePose, {oval, ramp, path}) {
 const {sin, PI}=Math;
 const p=turtlePose,mix=(a,b,t=p)=>a+(b-a)*t;
 const rise=p*p*(3-2*p),dip=.65*sin(p*PI)*Math.max(0,1-p*2);
 const fill=(d,c)=>{g.fillStyle=c;g.fill(new Path2D(d))};
 g.save();g.translate(40,0);g.scale(-1,1); // Left faces the waterfall.
 oval(mix(18,17),mix(21.6,24.1),mix(13.2,10.6),2.5,'#3b29395e');
 // Draw the cane behind the moving arm. It starts tucked beside the shell
 // and rises into the grip, rather than popping into the finished pose.
 if(p>.12){
  const lift=Math.min(1,(p-.12)/.72);
  g.save();g.globalAlpha*=Math.min(1,lift*4);g.translate(mix(27.2,35.3,lift),24.8);
  g.rotate(mix(-1.16,-.055,lift));g.scale(1,mix(.53,1,lift));
  const curl=new Path2D('M.3 0Q-.9-6.6 .1-13.2Q.9-17.8 .2-20.3Q-.65-23.4-3.2-22.8Q-5-22.1-4.8-20.5');
  g.strokeStyle='#4b302c';g.lineWidth=2.6;g.stroke(curl);
  g.strokeStyle='#b28750';g.lineWidth=1.35;g.stroke(curl);
  path('#d4b078',.55,.23,-18.6,.18,-16.2,.01,-14.5);
  g.restore();
 }
 // The same root points hold the feet while the shell pivots over them.
 const knee=mix(9,13,rise),heel=mix(19,22.4,rise),footY=mix(19.7,23,rise);
 fill('M'+(knee-5)+' '+(footY-1.5)+'L'+(knee-2)+' '+(footY-5.4)+' '+(knee+4.4)+' '+(footY-5.6)+' '+(knee+5.2)+' '+(footY-.85)+' '+(knee+1)+' '+(footY+1.9)+' '+(knee-4)+' '+(footY+1.25)+'Z','#626d46');
 fill('M'+(heel-6)+' '+(footY-3.2)+'L'+(heel-.8)+' '+(footY-4.25)+' '+(heel+4)+' '+(footY-.45)+' '+(heel+2)+' '+(footY+1.4)+' '+(heel-4.5)+' '+(footY+1.2)+'Z','#788050');
 // The shell is a single articulated piece from the low stance to the pose.
 g.save();g.translate(17,19+dip);g.rotate(-.79*rise);g.scale(mix(1,.9,rise),mix(1,1.13,rise));g.translate(-17,-19);
 fill('M6 17Q6 12 10 8 14.5 4.6 20.5 5.3 26 6.3 28.5 10.8 30.1 14.1 28 18.4 23.5 21.1 14 20.3 8.5 20 6 17Z','#443b3e');
 fill('M7.5 15.6Q8 11 12 8.3 16 5.8 20.6 6.1 26 7 28 12.1L28.1 16Q24.3 18.7 16 18.9 11 18.8 7.5 15.6Z',
  ramp(10,7,22,19,'#b5a471','#89794e','#625642','#514442'));
 fill('M8.1 15.3Q12 17.5 17 17.6 23.4 17.8 28 14.5L28.1 16.8 24.5 19 17 20 11 19.2 8.5 18Z','#84714f');
 fill('M12 11L15 8.8 20 8.3 23.8 10.5 22.1 14.3 18.2 16 14.1 14.3Z',
  ramp(13,9,21,15,'#b5a46d','#9a8657','#79704d'));
 fill('M8.7 12.4L11.4 11.2 13.4 14.7 12 16.4 8.1 15.2Z','#9c8a63');
 fill('M23.8 11.1L25.7 10.1 27.5 12.9 27.5 15.3 24.1 16.9 22.5 14.3Z','#6d6546');
 fill('M14.6 15.1L18.2 16.3 19.6 18 16.8 18.5 12.8 17.6Z','#92805b');
 path('#65583c',.65,10.6,10.6,13,11,14.7,14.1,18.2,16,22.2,14.2,23.8,10.8,26.1,9.8);
 path('#b3a774',.62,13.5,10.1,16.2,8.9,20.2,8.7,21.9,9.2);
 path('#9a875d',.62,9.5,16.2,13.1,17.8,18.2,18.1,24.7,16.9);
 for(let k=0;k<20;k++){
  g.fillStyle=k%5===0?'#d9b98383':'#5a4e3d6b';
  g.fillRect(11+(k*7.37)%14,10+(k*3.83)%6,.48,k%4?.55:.75);
 }
 g.restore();
 const hx=mix(31.4,27.6,rise),hy=mix(15.1,7.25,rise)+dip;
 const shX=mix(24.8,20,rise),shY=mix(17,16.15,rise)+dip;
 // The long neck uncurls as the elder rises, then the head bows a touch.
 g.beginPath();g.moveTo(shX,shY);g.quadraticCurveTo(mix(29,23.1,rise),mix(15.1,12.9,rise),hx-1.6,hy+.6);
 g.lineCap='round';g.strokeStyle='#46543e';g.lineWidth=mix(5.2,5.7,rise);g.stroke();
 g.strokeStyle='#85904f';g.lineWidth=mix(3.85,4.3,rise);g.stroke();
 if(p>.27){
  g.save();g.globalAlpha*=Math.min(1,(p-.27)*2.8);
  fill('M17.1 17.8Q19.25 14 23.05 13.7L27.4 17.6 26.5 22.8 19.1 24.05 16.4 21.75Z','#6d6048');
  fill('M18.1 18.0L21.8 15.4 25.9 17.9 25.5 21.6 21.2 22.8 17.6 21.1Z',
   ramp(19,15,24,23,'#c3ac79','#af9866','#89714e'));
  path('#6e6147',.65,20,17,23,18.25,25.1,18.4);
  path('#8e7951',.55,19.6,19.7,22,20.75,25,20.2);
  g.restore();
 }
 // A continuous hand path settles into the staff grip.
 const handX=mix(27.3,34.8,rise),handY=mix(19.4,15.9,rise);
 const arm=new Path2D('M'+(shX+.5)+' '+(shY-1.4)+'Q'+mix(24,26.1,rise)+' '+mix(19,20,rise)+' '+handX+' '+handY);
 g.strokeStyle='#47563c';g.lineWidth=2.95;g.stroke(arm);
 g.strokeStyle='#8f9a60';g.lineWidth=1.95;g.stroke(arm);
 oval(handX,handY,1.2,.87,'#a2a870');
 g.save();g.translate(hx,hy);g.rotate(mix(.075,-.14,rise)+.19*rise*rise);
 fill('M-4.2 .7Q-4.9-2.4-2.35-3.65 0-4.75 2.3-3 4-1.85 5-.1L4.2 1.9 1.2 3.05-2.4 2.55Z','#4b5a3c');
 fill('M-3.3 .25Q-3.45-2.15-1.65-3.05.35-3.8 2.05-2.35L4.2-.12 3.68 1.42 1 2.25-1.85 1.74Z',
  ramp(0,-3,0,3,'#aeb271','#949c5f','#7e8b54'));
 if(p<.59){
  oval(1.55,-.95,1.02,mix(.93,.32,p/.59),'#c5b779');oval(1.68,-.98,.47,mix(.66,.19,p/.59),'#354135');
 }else{
  path('#454e37',.72,.5,-.84,1.6,-.43,2.53,-.82);
  path('#d2c58b',.67,.45,-1.95,1.6,-2.35,2.52,-1.94);
 }
 path('#636c45',.58,1.75,1.45,2.55,1.53,3.23,1.12);
 g.restore();g.restore();
}
