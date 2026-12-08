/* 그림 1. 예측 가능한 통신 단절과 단말 캐시의 역할 (개념도)
   가상 지형(높이 3.5배 과장) 위에서 단말이 계획 경로를 따라 09:40–10:30에 이동할 때
   지상 중계기 가시선, UAV 체공 일정, 통신 상태, 단말 캐시의 유효한 사본을 한 시각으로 묶어 보여 줌.
   지형, 경로, 시각, 요청은 설명용 가정. 갱신 주기와 유효기간은 실험 설정값(페이지 표 5).
   통신: 지상 중계기 가시선 또는 체공 중인 UAV 가시선 가운데 하나라도 있으면 연결.
   캐시: 연결 중에는 새 버전이 나오는 대로 갱신, 단절 중에는 요청 시점에 유효한 사본으로만 응답.
   브라우저에서는 그림을 그리고, node에서는 모형만 내보냄(점검용: node -e "require('./fig1.js')"). */
(function(){
'use strict';

/* ================= 모형 ================= */
function model(){
 /* 고정 시드 그래디언트 잡음 */
 function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
 const rand=rng(20261208),PERM=new Uint8Array(512),GA=new Float32Array(256),GB=new Float32Array(256);
 for(let i=0;i<256;i++){PERM[i]=i;const a=rand()*Math.PI*2;GA[i]=Math.cos(a);GB[i]=Math.sin(a)}
 for(let i=255;i>0;i--){const j=Math.floor(rand()*(i+1)),t=PERM[i];PERM[i]=PERM[j];PERM[j]=t}
 for(let i=0;i<256;i++)PERM[i+256]=PERM[i];
 const fade=t=>t*t*t*(t*(t*6-15)+10);
 function noise(x,y){const X=Math.floor(x),Y=Math.floor(y),xf=x-X,yf=y-Y,u=fade(xf),v=fade(yf);
  const d=(i,j)=>{const k=PERM[PERM[(X+i)&255]+((Y+j)&255)];return GA[k]*(xf-i)+GB[k]*(yf-j)};
  const a=d(0,0),b=d(1,0),c=d(0,1),e=d(1,1);return a+(b-a)*u+(c-a)*v+(a-b-c+e)*u*v}
 function fbm(x,y,o){let s=0,a=1,f=1,n=0;for(let i=0;i<o;i++){s+=a*noise(x*f,y*f);n+=a;a*=.5;f*=2.03}return s/n}
 function ridged(x,y,o){let s=0,a=1,f=1,n=0;for(let i=0;i<o;i++){const r=Math.max(0,1-Math.abs(noise(x*f,y*f))*1.7);s+=a*r*r;n+=a;a*=.5;f*=2.1}return s/n}

 /* 무대: 동서 12 km, 남북 7 km, 0.05 km 격자. 시각은 09:00 기준 분 */
 const W=12,D=7,NX=240,NY=140,DX=W/NX,DY=D/NY,T0=40,T1=90,OUT=[60,80];
 const REL={x:1.7,y:5.2,mast:35},UAV={x:5.6,y:2.2,z:2100};
 const WP=[[0.9,1.0],[2.3,1.3],[3.7,1.2],[5.0,1.45],[6.3,1.75],[7.6,1.9],[8.7,2.4],[9.5,3.4],[10.0,4.5],[10.4,5.5],[10.9,6.15]];

 /* 계획 경로: Catmull-Rom 곡선을 길이 기준 401점으로 재표본화 */
 const dense=[];
 for(let i=0;i<WP.length-1;i++){const P=k=>WP[Math.max(0,Math.min(WP.length-1,k))],p0=P(i-1),p1=P(i),p2=P(i+1),p3=P(i+2);
  for(let k=0;k<40;k++){const t=k/40,t2=t*t,t3=t2*t,c=q=>0.5*(2*p1[q]+(-p0[q]+p2[q])*t+(2*p0[q]-5*p1[q]+4*p2[q]-p3[q])*t2+(-p0[q]+3*p1[q]-3*p2[q]+p3[q])*t3);dense.push([c(0),c(1)])}}
 dense.push(WP[WP.length-1]);
 const cum=[0];for(let i=1;i<dense.length;i++)cum.push(cum[i-1]+Math.hypot(dense[i][0]-dense[i-1][0],dense[i][1]-dense[i-1][1]));
 const LEN=cum[cum.length-1],NR=401,RT=[];
 for(let k=0,i=0;k<NR;k++){const s=LEN*k/(NR-1);while(i<dense.length-2&&cum[i+1]<s)i++;const r=(s-cum[i])/((cum[i+1]-cum[i])||1);
  RT.push({x:dense[i][0]+(dense[i+1][0]-dense[i][0])*r,y:dense[i][1]+(dense[i+1][1]-dense[i][1])*r})}
 function at(f){f=Math.min(1,Math.max(0,f));const k=f*(NR-1),i=Math.min(NR-2,Math.floor(k)),r=k-i;
  return {x:RT[i].x+(RT[i+1].x-RT[i].x)*r,y:RT[i].y+(RT[i+1].y-RT[i].y)*r}}

 /* 지형 (m): 큰 형태 + 잡음. 경로 주변은 잡음을 줄이고 조금 낮춰 도로가 골짜기를 지나게 함.
    RG: 경로 가까운 남서쪽 끝에서 북동쪽으로 이어지는 능선(지상 중계기 가시선을 가리는 능선). [x, y, 기준면 위 높이(m), 폭(km)] */
 const RG=[[4.65,2.42,300,0.42],[5.4,3.1,520,0.58],[6.2,3.85,720,0.78],[6.95,4.3,610,0.7],[7.6,4.75,690,0.72],[8.4,5.4,500,0.62],[9.2,6.2,330,0.55]];
 const RGS=[];for(let i=0;i<RG.length-1;i++){const a=RG[i],b=RG[i+1],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/0.06);
  for(let k=0;k<n;k++){const t=k/n,e=t*t*(3-2*t);RGS.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*e,a[3]+(b[3]-a[3])*e])}}
 RGS.push(RG[RG.length-1]);
 function shape(x,y,r){return 430+18*y+r
   +300*Math.exp(-(((x-REL.x)/0.95)**2+((y-REL.y)/0.85)**2))
   +250*Math.exp(-(((x-10.6)/1.5)**2+((y-6.9)/0.8)**2))
   +190*Math.exp(-(((x-4.2)/1.8)**2+((y-6.9)/0.8)**2))}
 function detail(x,y,r){const m=Math.min(1,r/600);
  return 100*fbm(x*0.34+3.1,y*0.34+7.7,4)+(m>0.01?170*m*(ridged(x*0.62+11.3,y*0.62+2.9,4)-0.45):0)}
 const NV=(NX+1)*(NY+1),N1=NX+1,HG=new Float32Array(NV),RD=new Float32Array(NV).fill(1e9),RR=new Float32Array(NV);
 /* 격자점마다 경로까지 거리²와 능선 높이: 표본 주변 격자점만 갱신 */
 for(let k=0;k<NR;k+=2){const px=RT[k].x,py=RT[k].y,ci=Math.round(px/DX),cj=Math.round(py/DY),ri=Math.ceil(1/DX),rj=Math.ceil(1/DY);
  for(let j=Math.max(0,cj-rj);j<=Math.min(NY,cj+rj);j++)for(let i=Math.max(0,ci-ri);i<=Math.min(NX,ci+ri);i++){const a=i*DX-px,b=j*DY-py,q=a*a+b*b,n=j*N1+i;if(q<RD[n])RD[n]=q}}
 for(const [rx,ry,rh,rw] of RGS){const ci=Math.round(rx/DX),cj=Math.round(ry/DY),ri=Math.ceil(3*rw/DX),rj=Math.ceil(3*rw/DY),iw=1/(rw*rw);
  for(let j=Math.max(0,cj-rj);j<=Math.min(NY,cj+rj);j++)for(let i=Math.max(0,ci-ri);i<=Math.min(NX,ci+ri);i++){const a=i*DX-rx,b=j*DY-ry,q=(a*a+b*b)*iw;
   if(q<9){const v=rh*Math.exp(-q),n=j*N1+i;if(v>RR[n])RR[n]=v}}}
 for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const x=i*DX,y=j*DY,n=j*N1+i,d=Math.sqrt(RD[n]),r=RR[n];
  HG[n]=shape(x,y,r)+detail(x,y,r)*(1-0.75*Math.exp(-((d/0.35)**2)))-35*Math.exp(-((d/0.3)**2))}
 function h(x,y){x=Math.min(W,Math.max(0,x))/DX;y=Math.min(D,Math.max(0,y))/DY;
  const i=Math.min(NX-1,Math.floor(x)),j=Math.min(NY-1,Math.floor(y)),u=x-i,v=y-j,k=j*(NX+1)+i;
  return HG[k]*(1-u)*(1-v)+HG[k+1]*u*(1-v)+HG[k+NX+1]*(1-u)*v+HG[k+NX+2]*u*v}
 const hR=h(REL.x,REL.y)+REL.mast;

 /* 가시선: 두 점 사이 40 m 간격 표본에서 지형이 선보다 높은지 확인. first = 처음 가리는 지점(비율), top = 가장 높이 솟은 지점 */
 function los(ax,ay,az,bx,by,bz){const dist=Math.hypot(bx-ax,by-ay),n=Math.max(8,Math.ceil(dist/0.04));
  let first=-1,maxE=-1e9,top=0;
  for(let k=1;k<n;k++){const f=k/n,e=h(ax+(bx-ax)*f,ay+(by-ay)*f)-(az+(bz-az)*f);if(e>maxE){maxE=e;top=f}if(e>0&&first<0)first=f}
  return {ok:maxE<=0,first,top,maxE,dist}}
 function st(t){t=Math.min(T1,Math.max(T0,t));const f=(t-T0)/(T1-T0),p=at(f),z=h(p.x,p.y)+2,
  g=los(REL.x,REL.y,hR,p.x,p.y,z),on=!(t>=OUT[0]&&t<OUT[1]),u=los(UAV.x,UAV.y,UAV.z,p.x,p.y,z);
  return {t,f,x:p.x,y:p.y,z,g,on,u,link:g.ok||(on&&u.ok)}}
 /* 15초 간격 계열과 단절 구간 [a, b) */
 const SER=[];for(let k=0;k<=(T1-T0)*4;k++)SER.push(st(T0+k/4));
 const DOWN=[];for(let k=0;k<SER.length;k++){const s=SER[k];if(!s.link){const L=DOWN[DOWN.length-1];if(L&&L[1]===s.t)L[1]=s.t+0.25;else DOWN.push([s.t,s.t+0.25])}}
 const GBLK=(SER.find(s=>!s.g.ok)||{t:null}).t;

 /* 단말 캐시: 갱신 주기 U(분), 위상 ph, 유효기간 L(분), 처음 받은 시각 get. 지도 타일은 갱신 없음, 무기한.
    위상은 그림 6(갱신 규칙)과 같게 둠: 단절 시작 때 아군 위치 09:59 버전(10:09 만료), 센서 자료 09:55 버전(10:10 만료), 정보 보고 09:30 버전(11:30 만료) */
 const ITEMS=[{k:'pos',n:'아군 위치',U:1,ph:0,L:10,get:40.5},{k:'sen',n:'센서 자료',U:5,ph:0,L:15,get:41},
  {k:'int',n:'정보 보고',U:30,ph:0,L:120,get:41.5},{k:'map',n:'지도 타일',U:0,ph:0,L:Infinity,get:42}];
 /* 단절 중 요청 (설명용 가정): [시각, 자료] */
 const REQ=[[64,'pos'],[67,'map'],[69,'sen'],[74,'int'],[76,'pos'],[78,'sen']];
 function lastLink(t){for(const [a,b] of DOWN)if(t>=a&&t<b)return a-1e-6;return t}
 function gen(it,t){if(t<it.get)return null;const tau=lastLink(t);return it.U?it.ph+Math.floor((tau-it.ph)/it.U)*it.U:it.get}
 function valid(it,t){const g=gen(it,t);return g!==null&&t-g<=it.L}
 const item=k=>ITEMS.find(i=>i.k===k);
 function served(r){return valid(item(r[1]),r[0])}
 return {W,D,NX,NY,DX,DY,NV,HG,h,hR,REL,UAV,RT,NR,LEN,at,los,st,SER,DOWN,GBLK,T0,T1,OUT,ITEMS,REQ,gen,valid,item,served,lastLink};
}
if(typeof module!=='undefined'&&module.exports){module.exports=model();return}
if(typeof document==='undefined'||!document.getElementById('f1box'))return;
/* 계산과 첫 그리기는 페이지 글이 먼저 보인 뒤에 함 */
requestAnimationFrame(()=>setTimeout(init,0));
function init(){
const M=model();

/* ================= 그림 ================= */
const $=id=>document.getElementById(id);
const box=$('f1box');
const cv=$('f1c'),ov=$('f1o'),hd=$('f1h'),stEl=$('f1st'),tl=$('f1t'),pf=$('f1p'),phs=$('f1ph');
const {W,D,NX,NY,DX,DY,NV,HG,h,hR,REL,UAV,RT,NR,at,los,st,SER,DOWN,T0,T1,OUT,ITEMS,REQ,gen,valid,item,served}=M;
const hm=m=>{const t=540+Math.floor(m+1e-6);return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),f1=v=>Math.round(v*10)/10;
const C={g:'#008940',dg:'#164f33',red:'#b3283a',ink:'#17201b',sub:'#56635b',line:'#dbe2dd',uav:'#774990',rel:'#985625',node:'#1c568a'};
const PH=[52,59,72,84];  /* 장면 버튼 시각 */
let T=PH[0],sm=false,CW=0,CH=0,S=1,OX=0,OY=0;

/* ---------- 투영: 남쪽 약간 동쪽에서 33° 내려다보는 정사영, 높이 3.5배 ---------- */
const EL=33*Math.PI/180,SE=Math.sin(EL),CE=Math.cos(EL),EX=3.5,AZ=-9*Math.PI/180,CA=Math.cos(AZ),SA=Math.sin(AZ),ZB=250;
function P3(x,y,z){const X=(x-W/2)*CA-(y-D/2)*SA,Y=(x-W/2)*SA+(y-D/2)*CA,Z=z/1000*EX;return [X,-(Y*SE+Z*CE),Y*CE-Z*SE]}
const sp=(x,y,z)=>{const p=P3(x,y,z);return [OX+p[0]*S,OY+p[1]*S]};

/* 정점 투영(화면 크기 계산용)과 정점 색(높이별 색, 서남서쪽 빛 음영, 급경사 바위색): 크기와 무관하므로 한 번만 계산 */
const N1=NX+1,VU=new Float32Array(NV),VV=new Float32Array(NV),VR=new Float32Array(NV),VG=new Float32Array(NV),VB=new Float32Array(NV);
const FOG=[244,247,244];let YG0=1e9,YG1=-1e9;
{const LX=-0.55,LY=-0.3,LZ=0.78,LN=Math.hypot(LX,LY,LZ);
 const STOPS=[[380,[158,192,124]],[620,[176,202,134]],[820,[192,204,146]],[1000,[204,198,160]],[1180,[212,204,184]],[1350,[230,226,216]]],ROCK=[176,166,148];
 const ramp=z=>{if(z<=STOPS[0][0])return STOPS[0][1];for(let i=1;i<STOPS.length;i++)if(z<=STOPS[i][0]){const [a,c0]=STOPS[i-1],[b,c1]=STOPS[i],t=(z-a)/(b-a);return [c0[0]+(c1[0]-c0[0])*t,c0[1]+(c1[1]-c0[1])*t,c0[2]+(c1[2]-c0[2])*t]}return STOPS[STOPS.length-1][1]};
 const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
 for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const k=j*N1+i,z=HG[k],p=P3(i*DX,j*DY,z);VU[k]=p[0];VV[k]=p[1];
  const i0=Math.max(0,i-1),i1=Math.min(NX,i+1),j0=Math.max(0,j-1),j1=Math.min(NY,j+1);
  const gx=(HG[j*N1+i1]-HG[j*N1+i0])/((i1-i0)*DX*1000),gy=(HG[j1*N1+i]-HG[j0*N1+i])/((j1-j0)*DY*1000),kk=EX*0.9,nx=-gx*kk,ny=-gy*kk,nl=Math.hypot(nx,ny,1);
  const lam=Math.max(0,(nx*LX+ny*LY+LZ)/(nl*LN)),shade=0.6+0.5*lam,rock=ss(0.2,0.48,Math.hypot(gx,gy))*ss(650,900,z)*0.8,c=ramp(z);
  VR[k]=(c[0]+(ROCK[0]-c[0])*rock)*shade;VG[k]=(c[1]+(ROCK[1]-c[1])*rock)*shade;VB[k]=(c[2]+(ROCK[2]-c[2])*rock)*shade}
 for(const [x,y] of [[0,0],[W,0],[W,D],[0,D]]){const Y=(x-W/2)*SA+(y-D/2)*CA;YG0=Math.min(YG0,Y);YG1=Math.max(YG1,Y)}}

/* 경로 표본이 지형에 가려 보이지 않는지: 표본에서 시점 쪽으로 광선을 따라가며 지형과 비교 */
const VIS=RT.map(p=>{const z0=h(p.x,p.y)+8,dx=-CE*SA,dy=-CE*CA,dz=SE/EX*1000;
 for(let s=0.05;s<6;s+=0.05){const x=p.x+dx*s,y=p.y+dy*s;if(x<0||x>W||y<0||y>D)break;if(h(x,y)>z0+dz*s)return false}return true});

/* ---------- 크기 결정 ---------- */
function layout(){CW=box.clientWidth||600;sm=CW<600;
 let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;const acc=p=>{u0=Math.min(u0,p[0]);u1=Math.max(u1,p[0]);v0=Math.min(v0,p[1]);v1=Math.max(v1,p[1])};
 for(let k=0;k<NV;k++)acc([VU[k],VV[k]]);
 for(const [x,y] of [[0,0],[W,0],[W,D],[0,D]])acc(P3(x,y,ZB));
 acc(P3(UAV.x,UAV.y,UAV.z));
 const pl=sm?6:14,pr=sm?6:14,pt=sm?44:58,pb=sm?14:22;
 S=(CW-pl-pr)/(u1-u0);OX=pl-u0*S;OY=pt-v0*S;CH=Math.round((v1-v0)*S+pt+pb);box.style.height=CH+'px'}

/* ---------- 지형 그리기 (크기가 바뀔 때만) ----------
   화면 열마다 앞쪽에서 뒤쪽으로 지형을 따라가며, 지금까지 그린 가장 높은 화면 위치보다 위로 올라온 부분만 칠함(높이 버퍼).
   색은 표본 사이에서 선형 보간. 높이 100 m 구간이 아래·왼쪽 이웃과 다르면 등고선(500 m마다 진하게), 뒤쪽 지형과 맞닿은 윤곽은 조금 어둡게. */
function surface(PW,PHd,dpr){const s=S*dpr,ox=OX*dpr,oy=OY*dpr,img=new ImageData(PW,PHd),px=img.data,ZK=EX*CE/1000,fk=0.2/(YG1-YG0),dY=0.025,F0=FOG[0],F1=FOG[1],F2=FOG[2];
 let LV=new Int16Array(PHd),DP=new Float32Array(PHd),pLV=new Int16Array(PHd).fill(-1),pDP=new Float32Array(PHd);
 for(let c=0;c<PW;c++){const X=(c+0.5-ox)/s,cx0=W/2+X*CA,cy0=D/2-X*SA;LV.fill(-1);
  let ya=-1e9,yb=1e9;{const a=-cx0/SA,b=(W-cx0)/SA;ya=Math.max(ya,Math.min(a,b));yb=Math.min(yb,Math.max(a,b))}
  {const a=-cy0/CA,b=(D-cy0)/CA;ya=Math.max(ya,Math.min(a,b));yb=Math.min(yb,Math.max(a,b))}
  if(yb>ya){let pv=0,pr=0,pg=0,pb=0,pz=0,pY=0,vmin=Infinity,first=true,prow=-1,pa=0,aR=0,aG=0,aB=0;
   for(let Y=ya;;Y+=dY){if(Y>yb)Y=yb;
    let x=cx0+Y*SA,y=cy0+Y*CA;x=x<0?0:x>W?W:x;y=y<0?0:y>D?D:y;
    const fx=x/DX,fy=y/DY;let i=Math.floor(fx),j=Math.floor(fy);if(i>NX-1)i=NX-1;if(j>NY-1)j=NY-1;
    const u=fx-i,w=fy-j,k=j*N1+i,a=(1-u)*(1-w),b=u*(1-w),e=(1-u)*w,d=u*w,k2=k+N1;
    const z=HG[k]*a+HG[k+1]*b+HG[k2]*e+HG[k2+1]*d,r=VR[k]*a+VR[k+1]*b+VR[k2]*e+VR[k2+1]*d,g=VG[k]*a+VG[k+1]*b+VG[k2]*e+VG[k2+1]*d,bb=VB[k]*a+VB[k+1]*b+VB[k2]*e+VB[k2+1]*d;
    const v=oy-(Y*SE+z*ZK)*s;
    if(first)first=false,vmin=v;
    else if(v<vmin){const inv=1/(v-pv),dR=r-pr,dG=g-pg,dB=bb-pb,dYY=Y-pY,dZ=z-pz;let rb=Math.ceil(vmin)-1,done=true;
     /* 걸쳐 있던 줄: 새로 덮인 비율만큼 색을 더하고, 다 덮이면 기록 */
     if(prow>=0){const top=v>prow?v:prow,add=vmin-top;
      if(add>0){const t=((top+vmin)/2-pv)*inv,f=(pY+dYY*t-YG0)*fk,R=pr+dR*t,G=pg+dG*t,B=pb+dB*t;aR+=(R+(F0-R)*f)*add;aG+=(G+(F1-G)*f)*add;aB+=(B+(F2-B)*f)*add;pa+=add}
      if(v>prow)done=false;
      else{if(prow<PHd){const o=(prow*PW+c)*4;px[o]=aR/pa;px[o+1]=aG/pa;px[o+2]=aB/pa;px[o+3]=255}rb=prow-1;prow=-1}}
     if(done){/* 완전히 덮이는 줄 */
      let r0=Math.ceil(v);if(r0<0)r0=0;if(rb>PHd-1)rb=PHd-1;
      for(let row=rb;row>=r0;row--){const t=(row+0.5-pv)*inv,Yi=pY+dYY*t,f=(Yi-YG0)*fk,R=pr+dR*t,G=pg+dG*t,B=pb+dB*t,o=(row*PW+c)*4;
       px[o]=R+(F0-R)*f;px[o+1]=G+(F1-G)*f;px[o+2]=B+(F2-B)*f;px[o+3]=255;LV[row]=Math.floor((pz+dZ*t)/100);DP[row]=Yi}
      /* 새로 걸치는 줄: 아래쪽 일부만 덮임 */
      const cv0=Math.ceil(v),fr=cv0-v;
      if(fr>1e-6&&cv0>=1){prow=cv0-1;const t=(v+fr/2-pv)*inv,Yi=pY+dYY*t,f=(Yi-YG0)*fk,R=pr+dR*t,G=pg+dG*t,B=pb+dB*t;
       aR=(R+(F0-R)*f)*fr;aG=(G+(F1-G)*f)*fr;aB=(B+(F2-B)*f)*fr;pa=fr;if(prow<PHd){LV[prow]=Math.floor((pz+dZ*t)/100);DP[prow]=Yi}}}
     vmin=v}
    pv=v;pr=r;pg=g;pb=bb;pz=z;pY=Y;if(Y>=yb)break}
   /* 맨 위에 걸친 줄은 덮인 비율을 투명도로 (하늘과 부드럽게 이어짐) */
   if(prow>=0&&prow<PHd&&pa>0){const o=(prow*PW+c)*4;px[o]=aR/pa;px[o+1]=aG/pa;px[o+2]=aB/pa;px[o+3]=Math.round(pa*255)}
   for(let row=0;row<PHd;row++){const l=LV[row];if(l<0)continue;let m=1;
    const lb=row+1<PHd?LV[row+1]:-1,lp=pLV[row];
    if(lb>=0&&lb!==l&&Math.abs(DP[row+1]-DP[row])<0.1)m=Math.max(l,lb)%5===0?0.76:0.87;
    else if(lp>=0&&lp!==l&&Math.abs(pDP[row]-DP[row])<0.1)m=Math.max(l,lp)%5===0?0.76:0.87;
    if(row>0&&LV[row-1]>=0&&DP[row-1]-DP[row]>0.3)m=Math.min(m,0.82);
    if(m<1){const o=(row*PW+c)*4;px[o]*=m;px[o+1]*=m;px[o+2]*=m}}}
  let t=LV;LV=pLV;pLV=t;t=DP;DP=pDP;pDP=t}
 return img}
function drawTerrain(){const dpr=Math.min(2,window.devicePixelRatio||1),PW=Math.round(CW*dpr),PHd=Math.round(CH*dpr);cv.width=PW;cv.height=PHd;
 const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,CW,CH);
 /* 받침 그림자 */
 {const a=sp(0,0,ZB),b=sp(W,0,ZB),c=sp(W,D,ZB),cx=(a[0]+c[0])/2,cy=Math.max(a[1],b[1])+4,rx=(c[0]-a[0])/2*1.02;
  g.save();g.translate(cx,cy);g.scale(1,0.08);const gr=g.createRadialGradient(0,0,0,0,0,rx);gr.addColorStop(0,'rgba(23,32,27,.20)');gr.addColorStop(1,'rgba(23,32,27,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,rx,0,Math.PI*2);g.fill();g.restore()}
 /* 지표면 */
 {const oc=document.createElement('canvas');oc.width=PW;oc.height=PHd;oc.getContext('2d').putImageData(surface(PW,PHd,dpr),0,0);
  g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(oc,0,0);g.restore()}
 /* 옆면: 남쪽 면과 동쪽 면 */
 const face=(pts)=>{const top=pts.map(([x,y])=>sp(x,y,h(x,y))),bot=pts.slice().reverse().map(([x,y])=>sp(x,y,ZB));
  let y0=1e9,y1=-1e9;for(const p of top.concat(bot)){y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
  const gr=g.createLinearGradient(0,y0,0,y1);gr.addColorStop(0,'#b29572');gr.addColorStop(.55,'#9a7c5c');gr.addColorStop(1,'#7f6550');
  g.beginPath();top.concat(bot).forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fillStyle=gr;g.fill();
  g.strokeStyle='rgba(255,240,220,.22)';g.lineWidth=1;
  for(const fr of [0.45,0.72]){g.beginPath();pts.forEach(([x,y],i)=>{const z=ZB+(h(x,y)-ZB)*fr,p=sp(x,y,z);i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])});g.stroke()}
  g.strokeStyle='#5f7d4b';g.lineWidth=1.6;g.lineJoin='round';g.beginPath();top.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke()};
 const south=[],east=[];for(let i=0;i<=NX;i++)south.push([i*DX,0]);for(let j=0;j<=NY;j++)east.push([W,j*DY]);
 face(east);face(south)}

/* ---------- 글자 폭과 라벨 상자 ---------- */
let MC=null,FF='';
const tw=(s,fs,fw)=>{if(!MC){MC=document.createElement('canvas').getContext('2d');FF=getComputedStyle(document.body).fontFamily}MC.font=fw+' '+fs+'px '+FF;return MC.measureText(s).width};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* 흰 바탕 라벨. a: 'c' 가운데, 'l' 왼쪽 끝 기준, 'r' 오른쪽 끝 기준. 화면 안으로 밀어 넣음 */
function pill(x,y,text,color,o={}){const fs=o.fs||(sm?11.5:12.5),fw=o.fw||600,w=tw(text,fs,fw)+(sm?10:12),hh=fs+(sm?7:8);
 let x0=o.a==='l'?x:o.a==='r'?x-w:x-w/2;x0=clamp(x0,2,CW-w-2);
 return `<g${o.tip?` data-tip="${esc(o.tip)}" style="pointer-events:auto"`:''}><rect x="${f1(x0)}" y="${f1(y-hh/2)}" width="${f1(w)}" height="${f1(hh)}" rx="4" fill="#fff" fill-opacity=".94" stroke="${o.stroke||C.line}"/>`
  +`<text x="${f1(x0+w/2)}" y="${f1(y+fs*0.36)}" text-anchor="middle" font-size="${fs}" font-weight="${fw}" fill="${color}">${esc(text)}</text></g>`}

/* ---------- 기호 ---------- */
function tower(x,y,H){const w=H*0.42,l=x-w/2,r=x+w/2,tl=x-H*0.06,tr=x+H*0.06,ty=y-H;let s=`<path d="M${f1(l)} ${f1(y)}L${f1(tl)} ${f1(ty)}M${f1(r)} ${f1(y)}L${f1(tr)} ${f1(ty)}`;
 for(let q=0;q<4;q++){const a=q/4,b=(q+1)/4,ya=y-H*a,yb=y-H*b,la=l+(tl-l)*a,ra=r+(tr-r)*a,lb=l+(tl-l)*b,rb=r+(tr-r)*b;s+=`M${f1(la)} ${f1(ya)}L${f1(rb)} ${f1(yb)}M${f1(ra)} ${f1(ya)}L${f1(lb)} ${f1(yb)}`}
 return s+`M${f1(x)} ${f1(ty)}V${f1(ty-H*0.2)}" fill="none" stroke="${C.rel}" stroke-width="${sm?1.2:1.5}" stroke-linecap="round"/><circle cx="${f1(x)}" cy="${f1(ty-H*0.2)}" r="${sm?2.2:2.8}" fill="${C.rel}"/>`}
function drone(x,y,k,off){const c=off?'#a99bb3':C.uav,a=`stroke="${c}" stroke-width="${f1(1.6*k)}"`;
 let s=`<g${off?' opacity=".55"':''}><path d="M${f1(x-13*k)} ${f1(y-4*k)}L${f1(x+13*k)} ${f1(y+4*k)}M${f1(x+13*k)} ${f1(y-4*k)}L${f1(x-13*k)} ${f1(y+4*k)}" ${a}/>`;
 for(const [dx,dy] of [[-13,-4],[13,-4],[-13,4],[13,4]])s+=`<ellipse cx="${f1(x+dx*k)}" cy="${f1(y+dy*k-1.5*k)}" rx="${f1(7*k)}" ry="${f1(1.7*k)}" fill="${c}" fill-opacity=".55"/>`;
 return s+`<rect x="${f1(x-6*k)}" y="${f1(y-3.5*k)}" width="${f1(12*k)}" height="${f1(7*k)}" rx="${f1(2.5*k)}" fill="${c}" stroke="#fff" stroke-width="1"/></g>`
  +(off?`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(20*k)}" fill="none" stroke="${C.red}" stroke-width="1.2" stroke-dasharray="3 3"/>`:'')}
function truck(x,y,k){return `<g transform="translate(${f1(x)} ${f1(y)}) scale(${k})"><rect x="-10" y="-9" width="13" height="7.5" rx="1.4" fill="${C.node}" stroke="#fff" stroke-width="1.1"/>`
 +`<path d="M3 -7.5h4.2l2.8 3v3H3z" fill="${C.node}" stroke="#fff" stroke-width="1.1" stroke-linejoin="round"/><circle cx="-6" cy="-0.6" r="2.4" fill="#17201b" stroke="#fff" stroke-width=".9"/><circle cx="5.5" cy="-0.6" r="2.4" fill="#17201b" stroke="#fff" stroke-width=".9"/></g>`}
function dbIcon(x,y,k,col){const rx=10*k,ry=3.2*k,hh=17*k;
 return `<g fill="${col}" stroke="#fff" stroke-width="1"><path d="M${f1(x-rx)} ${f1(y)}v${f1(hh)}a${f1(rx)} ${f1(ry)} 0 0 0 ${f1(2*rx)} 0v${f1(-hh)}"/><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}"/>`
  +`<path d="M${f1(x-rx)} ${f1(y+hh/2)}a${f1(rx)} ${f1(ry)} 0 0 0 ${f1(2*rx)} 0" fill="none"/></g>`}

/* ---------- 상태별 문장 ---------- */
/* 지금 시각 직전 2.5분 안에 들어온 요청 */
function recent(t){let r=null;for(const q of REQ)if(q[0]<=t+1e-9&&t<q[0]+2.5)r=q;return r}
function tally(t){let n=0,k=0;for(const r of REQ)if(r[0]<=t+1e-9){n++;if(served(r))k++}return [n,k]}
function phase(s){return s.t>=OUT[1]?3:!s.link?2:!s.g.ok?1:0}
function sentence(s){const t=hm(s.t),p=phase(s);
 if(p===0)return `<b>${t} 연결.</b> 지상 중계기와 UAV 중계기를 거쳐 원격 저장소에 접근. 임무 계획으로 10:00–10:20 단절을 미리 예측하고, 단절 중 필요할 자료를 그 전에 캐시에 받아 두고 새 버전이 나오는 대로 갱신`;
 if(p===1)return `<b>${t} UAV 경유 연결.</b> 능선이 지상 중계기 가시선을 가려 UAV 중계기로만 연결. 10:00에 UAV가 일정상 자리를 비우면 단절. 캐시 사본은 단절 직전까지 계속 새 버전으로 갱신`;
 if(p===2){const [n,k]=tally(s.t);return `<b>${t} 단절.</b> 지상 중계기는 능선에 가리고 UAV는 일정상 부재. 원격 저장소에 접근할 수 없어 캐시에 있고 요청 시점에 유효한 사본으로만 응답. `+(n?`지금까지 요청 ${n}건 중 ${k}건 응답`:'아직 요청 없음')}
 const [n,k]=tally(s.t);return `<b>${t} 재연결.</b> UAV가 돌아와 원격 저장소 접근 재개, 보유 사본을 새 버전으로 갱신. 단절 중 요청 ${n}건 중 ${k}건은 캐시로 응답, ${n-k}건은 사본 만료로 응답하지 못함`}

/* ---------- 장면 덧그림 (시각이 바뀔 때마다) ---------- */
let RS=[],cur=null;
function drawOv(){const s=st(T);cur=s;const k=sm?0.8:1,fs=sm?11.5:12.5;let o='';
 RS=RT.map(p=>sp(p.x,p.y,h(p.x,p.y)+6));
 const vp=sp(s.x,s.y,s.z+6),relG=sp(REL.x,REL.y,h(REL.x,REL.y)),TH=sm?26:36,relTop=[relG[0],relG[1]-TH*1.2],up=sp(UAV.x,UAV.y,UAV.z);
 /* 원격 저장소와 지상 중계기 사이 기간망 */
 const rp=[sm?18:26,sm?14:18];
 o+=`<path d="M${f1(rp[0])} ${f1(rp[1]+18*k)}V${f1(relTop[1])}H${f1(relTop[0]-6)}" fill="none" stroke="${C.sub}" stroke-width="1.4"/>`;
 o+=dbIcon(rp[0],rp[1],k*0.95,C.dg)+`<text class="lb" x="${f1(rp[0]+14*k)}" y="${f1(rp[1]+10*k)}" font-size="${fs}" font-weight="700" fill="${C.ink}">원격 저장소</text>`;
 /* 경로: 연결 구간 녹색, 예측 단절 구간 적색, 지형에 가린 부분은 그리지 않음 */
 const fA=(OUT[0]-T0)/(T1-T0),fB=(OUT[1]-T0)/(T1-T0),seg=(a,b,col,w)=>{let d='',pen=false;for(let i=Math.round(a*(NR-1));i<=Math.round(b*(NR-1));i++){if(!VIS[i]){pen=false;continue}d+=(pen?'L':'M')+f1(RS[i][0])+' '+f1(RS[i][1]);pen=true}
  return `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="${w+3.5}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`};
 o+=seg(0,fA,C.g,sm?3:3.6)+seg(fB,1,C.g,sm?3:3.6)+seg(fA,fB,C.red,sm?3.4:4.2);
 const RP=t=>{const i=Math.round((t-T0)/(T1-T0)*(NR-1));return RS[i]};
 /* 예측: 10:10 위치까지의 지상 중계기 가시선 (단말이 아직 연결 중일 때만) */
 const mid=(OUT[0]+OUT[1])/2,pB=RP(mid);
 if(s.t<OUT[0]&&s.g.ok){const b=st(mid),fr=b.g.first,x=relTop[0]+(pB[0]-relTop[0])*fr,y=relTop[1]+(pB[1]-relTop[1])*fr;
  o+=`<path d="M${f1(relTop[0])} ${f1(relTop[1])}L${f1(pB[0])} ${f1(pB[1])}" stroke="${C.red}" stroke-width="1.4" stroke-dasharray="5 4" opacity=".8"/>`
   +`<circle cx="${f1(pB[0])}" cy="${f1(pB[1])}" r="${sm?3.2:4}" fill="#fff" stroke="${C.red}" stroke-width="1.6"/>`+cross(x,y,sm?5:6)
   +pill(x,y-(sm?17:22),sm?'능선에 가림':'10:10 위치는 능선에 가림',C.red,{fs:sm?11:12})}
 /* 단절 경계 시각 */
 for(const tt of OUT){const p=RP(tt);o+=`<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${sm?3.6:4.4}" fill="#fff" stroke="${C.red}" stroke-width="1.8"/>`+pill(p[0],p[1]+(sm?14:17),hm(tt),C.red,{fs:sm?11:12})}
 {const p=RP(mid+(sm?0:1.5));o+=pill(p[0],p[1]+(sm?33:40),sm?'예측 단절':'예측 단절 10:00–10:20',C.red,{fw:700})}
 if(!sm){const p1=RP(48),p2=RP(86);if(Math.abs(T-48)>4)o+=pill(p1[0],p1[1]+19,'연결',C.g);if(Math.abs(T-86)>4.5)o+=pill(p2[0]+10,p2[1]+4,'재연결',C.g,{a:'l'})}
 {const p=RS[0];o+=`<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${sm?3.6:4.4}" fill="#fff" stroke="${C.ink}" stroke-width="1.8"/>`+pill(p[0],p[1]+(sm?14:17),'출발',C.ink,{fs:sm?11:12});
  const q=RS[NR-1];o+=`<path d="M${f1(q[0])} ${f1(q[1]-6)}l5 6-5 6-5-6z" fill="${C.ink}" stroke="#fff" stroke-width="1.2"/>`+pill(q[0],q[1]-(sm?17:20),'목표',C.ink,{fs:sm?11:12})}
 /* 지상 중계기 */
 o+=`<ellipse cx="${f1(relG[0])}" cy="${f1(relG[1])}" rx="${f1(TH*0.3)}" ry="${f1(TH*0.08)}" fill="rgba(23,32,27,.25)"/>`+tower(relG[0],relG[1],TH);
 o+=pill(relTop[0]+(sm?8:10),relTop[1]-(sm?6:8),'지상 중계기',C.rel,{a:'l',fs,tip:'지상 중계기: 언덕 위 고정 중계기. 단말과의 사이를 지형이 가리면 연결 불가'});
 /* 가시선 */
 const vt=[vp[0],vp[1]-(sm?7:9)];
 if(s.g.ok)o+=`<path d="M${f1(relTop[0])} ${f1(relTop[1])}L${f1(vt[0])} ${f1(vt[1])}" stroke="#fff" stroke-width="4" opacity=".7"/><path d="M${f1(relTop[0])} ${f1(relTop[1])}L${f1(vt[0])} ${f1(vt[1])}" stroke="${C.g}" stroke-width="2"/>`;
 else{const fr=s.g.first,x=relTop[0]+(vt[0]-relTop[0])*fr,y=relTop[1]+(vt[1]-relTop[1])*fr;
  o+=`<path d="M${f1(relTop[0])} ${f1(relTop[1])}L${f1(vt[0])} ${f1(vt[1])}" stroke="${C.red}" stroke-width="1.8" stroke-dasharray="5 4"/>`+cross(x,y,sm?5:6.5)+pill(x,y-(sm?15:18),'능선에 가림',C.red,{fs:sm?11:12})}
 if(s.on&&s.u.ok)o+=`<path d="M${f1(up[0])} ${f1(up[1]+4)}L${f1(vt[0])} ${f1(vt[1])}" stroke="#fff" stroke-width="4" opacity=".7"/><path d="M${f1(up[0])} ${f1(up[1]+4)}L${f1(vt[0])} ${f1(vt[1])}" stroke="${C.g}" stroke-width="2"/>`;
 /* UAV */
 o+=drone(up[0],up[1],sm?0.75:1,!s.on);
 const ul=up[0]+(sm?18:24),uy=up[1]-(sm?2:4);
 o+=`<text class="lb" x="${f1(ul)}" y="${f1(uy)}" font-size="${fs}" font-weight="700" fill="${s.on?C.uav:'#8b7c96'}">UAV 중계기</text>`;
 if(T<OUT[0])o+=`<text class="lb" x="${f1(ul)}" y="${f1(uy+fs+3)}" font-size="${fs-1}" fill="${C.sub}">10:00–10:20 부재 예정</text>`;
 else if(!s.on)o+=`<text class="lb" x="${f1(ul)}" y="${f1(uy+fs+3)}" font-size="${fs-1}" font-weight="700" fill="${C.red}">일정상 부재 (10:20 복귀)</text>`;
 /* 단말 (끌 수 있음을 보이도록 흰 원 위에) */
 o+=`<circle cx="${f1(vp[0])}" cy="${f1(vp[1]-(sm?4:5))}" r="${sm?13:16}" fill="#fff" fill-opacity=".7" stroke="${C.node}" stroke-opacity=".45" stroke-width="1.2"/>`+truck(vp[0],vp[1],sm?0.9:1.1);
 const p=phase(s),rq=recent(T);let tag=p===2?(sm?hm(T)+' 단절, 캐시로만 응답':hm(T)+' 단절 · 캐시의 유효한 사본으로만 응답'):p===1?hm(T)+' UAV 경유 연결':p===3?hm(T)+' 재연결':hm(T)+' 연결',tc=p===2?C.red:C.g,tb=p===2?'#e7b3ba':'#b5d9c3';
 if(rq){const ok=served(rq);tag=hm(rq[0])+' '+item(rq[1]).n+(sm?(ok?' 요청: 캐시로 응답':' 요청: 응답 못함'):' 요청: '+(ok?'캐시 사본으로 응답':'사본 만료, 응답 못함'));tc=ok?C.g:C.red;tb=ok?'#b5d9c3':'#e7b3ba'}
 o+=pill(vp[0],vp[1]-(sm?24:30),tag,tc,{fw:700,stroke:tb});
 ov.setAttribute('viewBox',`0 0 ${CW} ${CH}`);ov.setAttribute('width',CW);ov.setAttribute('height',CH);ov.innerHTML=o;
 hd.style.left=f1(vp[0])+'px';hd.style.top=f1(vp[1]-4)+'px'}
function cross(x,y,r){return `<path d="M${f1(x-r)} ${f1(y-r)}L${f1(x+r)} ${f1(y+r)}M${f1(x+r)} ${f1(y-r)}L${f1(x-r)} ${f1(y+r)}" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M${f1(x-r)} ${f1(y-r)}L${f1(x+r)} ${f1(y+r)}M${f1(x+r)} ${f1(y-r)}L${f1(x-r)} ${f1(y+r)}" stroke="${C.red}" stroke-width="2.4" stroke-linecap="round"/>`}

/* ---------- 지형 단면 ---------- */
function drawProf(){const s=cur,w=pf.clientWidth||400,two=w<box.clientWidth*0.7,H=sm?150:two?Math.max(172,TLH):190,x0=sm?4:6,x1=w-(sm?8:10),y0=40,y1=H-24;pf.setAttribute('viewBox',`0 0 ${w} ${H}`);pf.style.height=H+'px';
 const n=160,ax=REL.x,ay=REL.y,bx=s.x,by=s.y,zs=[];for(let q=0;q<=n;q++){const f=q/n;zs.push(h(ax+(bx-ax)*f,ay+(by-ay)*f))}
 const zTop=Math.max(hR+30,...zs)+40,zBot=Math.min(...zs)-60,X=f=>x0+f*(x1-x0),Y=z=>y1-(z-zBot)/(zTop-zBot)*(y1-y0);
 let o=`<text x="${x0}" y="15" font-size="13.5" font-weight="700" fill="${C.ink}">지상 중계기–단말 지형 단면</text>`
  +`<text x="${x1}" y="15" text-anchor="end" font-size="13.5" font-weight="700" fill="${s.g.ok?C.g:C.red}">${s.g.ok?'가시선 확보':'능선에 가림'}</text>`;
 o+=`<path class="p-ter" d="M${X(0)} ${y1}`+zs.map((z,q)=>`L${f1(X(q/n))} ${f1(Y(z))}`).join('')+`L${X(1)} ${y1}Z"/>`;
 const la=[X(0),Y(hR)],lb=[X(1),Y(s.z)];
 o+=`<path d="M${f1(la[0])} ${f1(la[1])}L${f1(lb[0])} ${f1(lb[1])}" class="p-los ${s.g.ok?'p-ok':'p-dn'}"/>`;
 if(!s.g.ok){const f=s.g.first,x=X(f),y=la[1]+(lb[1]-la[1])*f,tf=s.g.top,tx=X(tf),tz=zs[Math.round(tf*n)];o+=cross(x,y,5);
  o+=`<text x="${f1(tx)}" y="${f1(Y(tz)-8)}" text-anchor="middle" font-size="12" font-weight="600" fill="${C.red}" class="halo">능선</text>`}
 o+=tower(la[0]+6,Y(zs[0]),Math.max(14,Y(zs[0])-la[1]))+`<rect x="${f1(lb[0]-5)}" y="${f1(lb[1]-5)}" width="10" height="10" class="p-node"/>`;
 o+=`<text x="${x0}" y="${H-6}" font-size="12" class="p-t">지상 중계기</text><text x="${x1}" y="${H-6}" text-anchor="end" font-size="12" class="p-t">단말 ${hm(T)} 위치</text>`
  +`<text x="${(x0+x1)/2}" y="${H-6}" text-anchor="middle" font-size="11.5" class="p-t">높이 3.5배 과장</text>`;
 pf.innerHTML=o}

/* 새 버전을 받은 시각: 연결 중에는 생성 즉시, 단절 중 생성된 버전은 재연결 때 가장 새것 하나만 */
function receipts(it){const out=[];if(!it.U)return out;
 for(let g=it.ph+Math.ceil((it.get-it.ph)/it.U+1e-9)*it.U;g<=T1+1e-9;g+=it.U){const dn=DOWN.find(([a,b])=>g>=a&&g<b);
  if(!dn)out.push(g);else if(g+it.U>=dn[1])out.push(dn[1])}
 return [...new Set(out)]}
/* ---------- 시간축: 통신 원인 3행 + 캐시 4행 ---------- */
let TLG={x0:0,x1:1},TLH=240;
function drawTL(){const w=tl.clientWidth||600,lw=sm?0:150,x0=lw+(sm?4:6),x1=w-(sm?8:12),X=t=>x0+(t-T0)/(T1-T0)*(x1-x0);TLG={x0,x1};
 const rows=[{k:'g',n:'지상 중계기 가시선'},{k:'u',n:'UAV 체공'},{k:'l',n:'통신 상태',big:1},{k:'hd'}].concat(ITEMS.map(it=>({k:'c',it,n:it.n,sub:it.L===Infinity?'무기한':'유효 '+(it.L>=60?it.L/60+'시간':it.L+'분')})));
 const lab=sm?16:0,bh=sm?11:12;let y=26,body='',top='';
 const runs=fn=>{const out=[];let a=T0,prev=fn(T0);for(let t=T0+0.05;t<=T1+1e-9;t+=0.05){const v=fn(Math.min(t,T1));if(v!==prev){out.push([a,t,prev]);a=t;prev=v}}out.push([a,T1,prev]);return out};
 const serAt=t=>SER[Math.min(SER.length-1,Math.round((t-T0)*4))];
 const rect=(a,b,yy,hh,fill,ex='')=>`<rect x="${f1(X(a))}" y="${yy}" width="${f1(X(b)-X(a))}" height="${hh}" fill="${fill}"${ex}/>`;
 /* 막대 안 글자는 시각선 위에 그리고 바탕색 테두리를 둘러 시각선이 글자를 지나지 않게 함 */
 const tag=(x,yy,s,fill,halo,fw)=>`<text x="${f1(x)}" y="${f1(yy)}" text-anchor="middle" font-size="10.5" font-weight="${fw}" fill="${fill}" stroke="${halo}" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${s}</text>`;
 for(const r of rows){if(r.k==='hd'){y+=sm?6:4;body+=`<text x="0" y="${y+12}" font-size="12.5" font-weight="700" fill="${C.dg}">단말 캐시의 사본</text>`;y+=22;continue}
  const yb=y+lab,yc=yb+bh/2;
  if(sm)body+=`<text x="0" y="${y+11}" font-size="12.5" font-weight="${r.big?700:600}" fill="${C.ink}">${r.n}${r.sub?` <tspan fill="${C.sub}" font-weight="400">${r.sub}</tspan>`:''}</text>`;
  else body+=`<text x="0" y="${yc+4.5}" font-size="13" font-weight="${r.big?700:600}" fill="${C.ink}">${r.n}${r.sub?` <tspan fill="${C.sub}" font-weight="400" font-size="12">${r.sub}</tspan>`:''}</text>`;
  body+=`<rect x="${x0}" y="${yb}" width="${x1-x0}" height="${bh}" fill="#eceeed"/>`;
  if(r.k==='g')for(const [a,b,v] of runs(t=>serAt(t).g.ok)){body+=rect(a,b,yb,bh,v?C.g:C.red);if(!v&&X(b)-X(a)>90)top+=tag((X(a)+X(b))/2,yb+bh-2,'능선에 가림','#fff',C.red,600)}
  if(r.k==='u')for(const [a,b,v] of runs(t=>serAt(t).on)){if(v)body+=rect(a,b,yb,bh,C.uav);else top+=tag((X(a)+X(b))/2,yb+bh-2,'일정상 부재',C.sub,'#eceeed',600)}
  if(r.k==='l')for(const [a,b,v] of runs(t=>serAt(t).link)){body+=rect(a,b,yb-1,bh+2,v?C.g:C.red);if(!v)top+=tag((X(a)+X(b))/2,yb+bh-1.5,'예측 단절','#fff',C.red,700)}
  if(r.k==='c'){const it=r.it;
   for(const [a,b,v] of runs(t=>t<it.get?0:valid(it,t)?1:2)){if(v===1)body+=rect(a,b,yb,bh,C.g,' fill-opacity=".85"');
    if(v===2){body+=`<line x1="${f1(X(a))}" x2="${f1(X(b))}" y1="${yc}" y2="${yc}" stroke="${C.red}" stroke-width="2" stroke-dasharray="3 3"/>`;if(X(b)-X(a)>40)top+=tag((X(a)+X(b))/2,yb-3,'만료',C.red,'#fbe9eb',600)}}
   for(const g of receipts(it))if(g<=T1-0.2)body+=`<line x1="${f1(X(g))}" x2="${f1(X(g))}" y1="${yb}" y2="${yb+bh}" stroke="#fff" stroke-width="1.3"/>`;
   for(const q of REQ.filter(q=>q[1]===it.k)){const x=X(q[0]),done=T>=q[0]-1e-9,ok=served(q);
    top+=done?`<g data-tip="${hm(q[0])} ${it.n} 요청: ${ok?'유효한 사본으로 응답':'사본 만료로 응답 못함'}" style="pointer-events:auto"><circle cx="${f1(x)}" cy="${yc}" r="7" fill="${ok?C.g:C.red}" stroke="#fff" stroke-width="1.5"/>`
     +(ok?`<path d="M${f1(x-3.2)} ${yc}l2.2 2.4 4.2-4.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`:`<path d="M${f1(x-2.8)} ${yc-2.8}l5.6 5.6m0-5.6l-5.6 5.6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>`)+'</g>'
     :`<g data-tip="${hm(q[0])} ${it.n} 요청 예정" style="pointer-events:auto"><circle cx="${f1(x)}" cy="${yc}" r="6" fill="#fff" stroke="${C.sub}" stroke-width="1.4"/></g>`}}
  y=yb+bh+(sm?9:13)}
 const yEnd=y-(sm?4:8),ax0=X(OUT[0]),ax1=X(OUT[1]);
 let o=`<rect x="${f1(ax0)}" y="20" width="${f1(ax1-ax0)}" height="${f1(yEnd-20)}" fill="#fbe9eb"/>`+body;
 for(let t=T0;t<=T1;t+=10)o+=`<line x1="${f1(X(t))}" x2="${f1(X(t))}" y1="${yEnd}" y2="${yEnd+4}" stroke="${C.sub}"/><text x="${f1(clamp(X(t),x0+14,x1-14))}" y="${yEnd+17}" text-anchor="middle" font-size="12" fill="${(t===OUT[0]||t===OUT[1])?C.red:C.sub}" font-weight="${(t===OUT[0]||t===OUT[1])?700:400}">${hm(t)}</text>`;
 const cx=X(T);o+=`<line x1="${f1(cx)}" x2="${f1(cx)}" y1="18" y2="${yEnd}" stroke="${C.ink}" stroke-width="2"/><path d="M${f1(cx-5)} 12h10l-5 7z" fill="${C.ink}"/>`
  +`<text x="${f1(clamp(cx,x0+18,x1-18))}" y="9" text-anchor="middle" font-size="12" font-weight="700" fill="${C.ink}">${hm(T)}</text>`+top;
 const H=yEnd+24;TLH=H;tl.setAttribute('viewBox',`0 0 ${w} ${H}`);tl.style.height=H+'px';tl.innerHTML=o;
 tl.setAttribute('aria-valuenow',String(T-T0));tl.setAttribute('aria-valuetext',hm(T))}

/* ---------- 갱신 ---------- */
function setT(t){T=clamp(Math.round(t*4)/4,T0,T1);drawOv();drawTL();drawProf();stEl.innerHTML=sentence(cur);
 const p=phase(cur);stEl.className='f1-st'+(p===2?' dn':'');for(const b of phs.children)b.setAttribute('aria-pressed',String(+b.dataset.p===p));
 hd.setAttribute('aria-valuenow',String(T-T0));hd.setAttribute('aria-valuetext',hm(T)+', '+['연결','UAV 경유 연결','단절','재연결'][p])}
/* 상태 문장 높이를 가장 긴 문장에 맞춰 고정: 끄는 동안 아래 시간축이 움직이지 않게 함 */
function fitSt(){stEl.style.minHeight='';let m=0;for(const t of [52,59,79.75,84]){stEl.innerHTML=sentence(st(t));m=Math.max(m,stEl.offsetHeight)}stEl.style.minHeight=m+'px'}
function full(){layout();drawTerrain();fitSt();setT(T)}
/* 웹 글꼴이 늦게 도착하면 라벨 폭과 문장 높이를 다시 맞춤 */
if(document.fonts){const again=()=>{if(CW){fitSt();setT(T)}};document.fonts.addEventListener('loadingdone',again);document.fonts.ready.then(again)}

/* 장면 버튼 */
phs.addEventListener('click',e=>{const b=e.target.closest('button');if(b)setT(PH[+b.dataset.p])});
/* 단말 끌기: 손잡이 또는 경로 근처를 누르고 움직이면 가장 가까운 경로 지점으로 */
const nearest=(x,y)=>{let bi=0,bd=1e18;for(let i=0;i<NR;i++){const dx=RS[i][0]-x,dy=RS[i][1]-y,q=dx*dx+dy*dy;if(q<bd){bd=q;bi=i}}return [bi,Math.sqrt(bd)]};
const toT=i=>T0+i/(NR-1)*(T1-T0);
function local(e){const r=box.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
let drag=null;
function startDrag(e,el){drag=el;el.setPointerCapture(e.pointerId);hd.classList.add('on')}
hd.addEventListener('pointerdown',e=>{e.preventDefault();startDrag(e,hd)});
cv.addEventListener('pointerdown',e=>{const [x,y]=local(e),[i,d]=nearest(x,y);if(d<(e.pointerType==='touch'?22:26)){setT(toT(i));startDrag(e,cv)}});
for(const el of [hd,cv]){el.addEventListener('pointermove',e=>{if(drag!==el)return;const [x,y]=local(e);setT(toT(nearest(x,y)[0]))});
 const end=()=>{if(drag===el){drag=null;hd.classList.remove('on')}};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)}
hd.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];if(d){e.preventDefault();setT(T+d)}else if(e.key==='Home'){e.preventDefault();setT(T0)}else if(e.key==='End'){e.preventDefault();setT(T1)}});
/* 시간축 누르기와 끌기 */
const tlT=e=>{const r=tl.getBoundingClientRect(),x=e.clientX-r.left;return T0+(x-TLG.x0)/(TLG.x1-TLG.x0)*(T1-T0)};
let tdrag=false;
tl.addEventListener('pointerdown',e=>{const r=tl.getBoundingClientRect();if(e.clientX-r.left<TLG.x0-12)return;tdrag=true;tl.setPointerCapture(e.pointerId);setT(tlT(e))});
tl.addEventListener('pointermove',e=>{if(tdrag)setT(tlT(e))});
for(const ev of ['pointerup','pointercancel'])tl.addEventListener(ev,()=>{tdrag=false});
tl.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:5,PageDown:-5}[e.key];if(d){e.preventDefault();setT(T+d)}else if(e.key==='Home'){e.preventDefault();setT(T0)}else if(e.key==='End'){e.preventDefault();setT(T1)}});
/* 크기 변화 */
let lw=0,lt=0,lp=0,raf=0;
new ResizeObserver(()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;const a=box.clientWidth,b=tl.clientWidth,c=pf.clientWidth;
 if(a!==lw){lw=a;lt=b;lp=c;full()}else if(b!==lt||c!==lp){lt=b;lp=c;drawTL();drawProf()}})}).observe(document.getElementById('fig1'));
full();
window.VAPR_FIG1={M,setT,get T(){return T},get cur(){return cur},get RS(){return RS},phase:()=>phase(cur),VIS};
}
})();
