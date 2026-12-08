/* VAPR 지도 계산부: 표고 격자 복원, 가시선, 경로별 연결 상태.
   조건은 논문 부록과 표 3 그대로 (가시선 표본 간격 90 m, 유효 지구 반경 8,500 km, 장애물 허용 20 m,
   단말 안테나 2 m, 지상 중계기 안테나 15 m·통달 25 km, UAV 해발 1,500 m·통달 40 km, 슬롯 30초).
   계획용 수요 모형: 효용 표본 간격 5분, 앞 지점 17.5분, 요청 반경은 계획 위치와 앞 지점 1.5 km, 목표 2 km. */
(function(root){
'use strict';
const D=root.VAPR_MAP;
const P={step:90,RE:8.5e6,tol:20,hNode:2,hRelay:15,rngG:25000,rngU:40000,uavAlt:1500,
 slot:30,tmin:600,H:3600,replan:300,dwell:5400,uavOn:3600,uavOff:5400,speed:{veh:15/3.6,foot:4/3.6},
 sample:300,ahead:1050,rHere:1500,rGoal:2000};
const W=D.w,H=D.h,PX=D.px,X0=D.x0,Y0=D.y0;
const bytes=b64=>{const s=atob(b64),o=new Uint8Array(s.length);for(let i=0;i<s.length;i++)o[i]=s.charCodeAt(i);return o};

/* 표고: 왼쪽·위·대각 이웃으로 예측한 값과의 차이를 1바이트로, 범위를 넘으면 0 뒤에 2바이트로 담음. 빈 칸은 -1 */
const Z=(()=>{const b=bytes(D.dem),o=new Int16Array(W*H);let p=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;let r=b[p++];
  if(r)r-=128;else{r=(b[p]|b[p+1]<<8)-32768;p+=2}
  o[i]=(y?(x?o[i-1]+o[i-W]-o[i-W-1]:o[i-W]):(x?o[i-1]:0))+r}
 return o})();
/* 가시 영역: 0과 1의 연속 길이를 번갈아 담음 (첫 구간은 0) */
const mask=b64=>{const b=bytes(b64),o=new Uint8Array(W*H);let p=0,i=0,v=0;
 while(p<b.length){let n=0,s=0,c;do{c=b[p++];n|=(c&127)<<s;s+=7}while(c&128);if(v)o.fill(1,i,i+n);i+=n;v^=1}
 return o};

/* 화소 중심 기준 쌍선형 보간. 범위 밖이거나 이웃에 빈 칸이 있으면 NaN */
function elev(x,y){const fx=(x-X0)/PX-.5,fy=(Y0-y)/PX-.5;
 if(!(fx>=0&&fy>=0&&fx<=W-1&&fy<=H-1))return NaN;
 const x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(x0+1,W-1),y1=Math.min(y0+1,H-1),tx=fx-x0,ty=fy-y0;
 const a=Z[y0*W+x0],b=Z[y0*W+x1],c=Z[y1*W+x0],d=Z[y1*W+x1];
 if(a<0||b<0||c<0||d<0)return NaN;
 return (a*(1-tx)+b*tx)*(1-ty)+(c*(1-tx)+d*tx)*ty}

/* a에서 b까지의 가시선. worst는 지형이 가시선(지구 곡률 반영)보다 가장 높이 올라온 높이(m), wt는 그 위치(0–1) */
function los(ax,ay,ah,bx,by,bh){const dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy),n=Math.max(1,Math.ceil(d/P.step));
 let worst=-1e9,wt=0;
 for(let i=1;i<n;i++){const t=i/n,z=elev(ax+dx*t,ay+dy*t);if(z!==z)continue;
  const d1=d*t,e=z-(ah+(bh-ah)*t-d1*(d-d1)/(2*P.RE));if(e>worst){worst=e;wt=t}}
 return {d,n,worst,wt,clear:worst<=P.tol}}

/* 중계기: 지상 3기(안테나 15 m)와 UAV(해발 1,500 m) */
const REL=D.relays.map(r=>({id:r.id,x:r.x,y:r.y,ground:elev(r.x,r.y),h:elev(r.x,r.y)+P.hRelay,rng:P.rngG,uav:false}))
 .concat([{id:D.uav.id,x:D.uav.x,y:D.uav.y,ground:elev(D.uav.x,D.uav.y),h:P.uavAlt,rng:P.rngU,uav:true}]);
const UAVBIT=1<<(REL.length-1),GMASK=UAVBIT-1;

/* 한 지점에서 본 중계기별 상태 */
function look(x,y){const z=elev(x,y);
 return REL.map(r=>{const o=los(x,y,z+P.hNode,r.x,r.y,r.h);o.inRange=o.d<=r.rng;o.ok=o.clear&&o.inRange;return o})}
function visAt(x,y){const z=elev(x,y);if(z!==z)return 0;let m=0;
 for(let i=0;i<REL.length;i++){const r=REL[i],d=Math.hypot(r.x-x,r.y-y);if(d<=r.rng&&los(x,y,z+P.hNode,r.x,r.y,r.h).clear)m|=1<<i}
 return m}

/* 경로: 꺾은선 위의 거리 s(m)에 해당하는 좌표 */
function mkRoute(pts){const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
 return {pts,cum,len:cum[cum.length-1]}}
function at(rt,s){s=Math.max(0,Math.min(rt.len,s));let i=1;while(i<rt.cum.length-1&&rt.cum[i]<s)i++;
 const a=rt.pts[i-1],b=rt.pts[i],t=(s-rt.cum[i-1])/((rt.cum[i]-rt.cum[i-1])||1);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}
/* 좌표에서 가장 가까운 경로 위 거리 */
function nearest(rt,x,y){let best=1e18,bs=0;
 for(let i=1;i<rt.pts.length;i++){const a=rt.pts[i-1],b=rt.pts[i],ux=b[0]-a[0],uy=b[1]-a[1],l2=ux*ux+uy*uy;
  const t=Math.max(0,Math.min(1,((x-a[0])*ux+(y-a[1])*uy)/l2)),qx=a[0]+ux*t-x,qy=a[1]+uy*t-y,q=qx*qx+qy*qy;
  if(q<best){best=q;bs=rt.cum[i-1]+Math.sqrt(l2)*t}}
 return bs}

const ROUTES={plan:mkRoute(D.planned),altN:mkRoute(D.alts[0]),altS:mkRoute(D.alts[1]),off:mkRoute(D.off)};
const uavOn=t=>t%(P.uavOn+P.uavOff)<P.uavOn;

/* 경로와 이동 속도에 따른 슬롯별 상태. vis는 중계기별 가시선 비트, link는 연결 여부(UAV 일정 반영).
   이동을 마치면 목표 지점에서 1.5시간 머묾 */
const cache={};
function series(key,mode){const id=key+mode;if(cache[id])return cache[id];
 const rt=ROUTES[key],v=P.speed[mode],travel=rt.len/v,T=travel+P.dwell,K=Math.ceil(T/P.slot);
 const vis=new Uint8Array(K),link=new Uint8Array(K);let last=-1,lv=0;
 for(let k=0;k<K;k++){const s=Math.min(rt.len,k*P.slot*v);if(s!==last){const p=at(rt,s);lv=visAt(p[0],p[1]);last=s}
  vis[k]=lv;link[k]=(lv&GMASK)||((lv&UAVBIT)&&uavOn(k*P.slot))?1:0}
 const out=[];for(let k=0,a=-1;k<=K;k++){if(k<K&&!link[k]){if(a<0)a=k}else if(a>=0){out.push({a,b:k,long:(k-a)*P.slot>=P.tmin});a=-1}}
 return cache[id]={key,mode,rt,v,travel,T,K,vis,link,out}}

/* 시각 k(슬롯)에서 계획이 겨냥하는 다음 단절: 60분 안에 시작하고 10분 이상 이어지는 첫 예측 단절 */
function target(S,k){for(const o of S.out){if(!o.long||o.a<=k)continue;if((o.a-k)*P.slot>P.H)return null;
  let up=0;for(let j=k;j<o.a;j++)up+=S.link[j];return {a:o.a,b:o.b,up}}
 return null}

const api={P,W,H,PX,X0,Y0,Z,REL,ROUTES,GMASK,UAVBIT,elev,los,look,visAt,at,nearest,uavOn,series,target,
 viewG:()=>mask(D.viewG),viewU:()=>mask(D.viewU)};
root.VAPR_GEO=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
