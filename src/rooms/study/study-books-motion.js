// Literal original study bookshelf registration (465a3e04 study.js).
// Separate the authored pose from its bounded raster; no independent clock.
// Exclusive source silhouettes: the page edges belong to their own book, not the wall.
const studyBookCuts=[
 [1139,382,0,'M1139 354L1142 352 1156 353 1165 356 1165 384 1159 386 1139 382Z'],
 [1165,384,.17,'M1149 352L1150 350 1159 350 1169 352 1172 354 1171 382 1165 384V356Z'],
 [1171,382,.24,'M1159 349L1161 346 1169 346 1179 348 1181 350 1181 378 1171 382V354Z'],
 [1181,378,.29,'M1168 346L1176 341 1187 343 1189 346V375L1181 378V350Z'],
 [1189,375,.33,'M1175 342L1180 338 1193 339 1198 342V372L1189 375V346Z'],
 [1198,372,.37,'M1185 338L1190 336 1203 337 1205 340V369L1198 372V342Z'],
 [1205,369,.39,'M1199 337L1204 337 1210 339V367L1205 369Z'],
 [1210,367,.43,'M1209 350L1213 348 1219 350V364L1210 367Z']
];
const studyBookScale=.32;

const studyBookRest='M1139 380.5V354L1148.5 351.5 1149 348.5 1159 346.5 1160.5 343 1174 341 1177 338.5 1196 337 1208.5 340 1208.5 348 1219 349 1219 366 1159 386 1139 384Z';
const freeze=Object.freeze,clamp=(x)=>Math.min(1,Math.max(0,x));
export const STUDY_BOOKS_ID="study-books", STUDY_BOOKS_BOX=freeze([893,251,115,65]), STUDY_BOOKS_SOURCE=freeze([1127,316,133,79]);
export const STUDY_BOOKS_CROP=freeze([1125,314,137,83]);
export const STUDY_BOOKS_LIP="M1132 383L1139 382 1159 385 1226 365 1226 371.5 1159 394.5 1132 389Z";
export function createStudyBooksMotion(){
 let down=false,start=-10,poses=studyBookCuts.map(()=>0),from=poses.slice();
 function advance(t){
  const age=t-start,fixed=!down&&age>1.22;
  if(fixed)poses.fill(0);
  else for(let i=studyBookCuts.length-1;i>=0;i--){
   const lean=studyBookCuts[i][2],u=clamp((age-(down?7-i:i)*.082)/(down?.38:.55)),impact=Math.min(1,u/.76);
   const k=down?impact**2-.045*Math.sin(Math.PI*Math.max(0,u-.76)/.24):1-(1-u)**3;
   poses[i]=from[i]*(1-k)-(down?lean:0)*k;
  }
  return freeze({fixed,down,age,angles:freeze(poses.slice())});
 }
 function toggle(now){from=poses.slice();down=!down;start=now;}
 return freeze({advance,toggle});
}
export function paintStudyBooks(g,frame,age,{cut,halo}){
 if(frame.fixed)cut(studyBookRest);
 else for(let i=studyBookCuts.length-1;i>=0;i--){
  const [x,y,,d]=studyBookCuts[i];
  g.save();g.translate(x,y);g.transform(1,-studyBookScale,0,1,0,0);
  g.rotate(frame.angles[i]);g.transform(1,studyBookScale,0,1,0,0);g.translate(-x,-y);
  cut(d);g.restore();
 }
 // Front lip remains in front of every rotating book, exactly as authored.
 cut(STUDY_BOOKS_LIP);
 if(age<1.35)halo(1192,361,23,'#ffcf72',.26*Math.sin(age*Math.PI/1.35));
}
