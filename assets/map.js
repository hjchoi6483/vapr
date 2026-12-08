/* VAPR 지도 화면부: QGIS 프로젝트의 표고와 예시 배치를 그리고, 계획 경로를 따라 가시선과 예측 단절을 보여 줌.
   색과 기호는 QGIS 프로젝트의 레이어 설정을 따름. 계산은 geo.js */
(function(){
'use strict';
const D=window.VAPR_MAP,G=window.VAPR_GEO,box=document.getElementById('mapbox');
if(!D||!G||!box)return;
const {P,W,H,PX,X0,Y0,Z,REL,ROUTES,GMASK,UAVBIT}=G;
const $=id=>document.getElementById(id);
const cv=$('mapc'),ctx=cv.getContext('2d'),handle=$('nodeh');
const COL={plan:'#1c568a',alt:'#437d73',off:'#6a727c',area:'#77847b',relay:'#985625',uav:'#774990',label:'#22354a',ok:'#008940',down:'#b3283a'};
const NAME={plan:'계획 경로',altN:'대안 경로(북)',altS:'대안 경로(남)',off:'미계획 이탈'};
const st={k:24,mode:'veh',act:'plan',rel:-1,view:false,dem:true,play:false};
let SP,SA,cw=0,ch=0,dpr=1,font='',cur=null;

/* ---------- 표기 ---------- */
const hm=k=>{const m=Math.floor(k*P.slot/60);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')};
const dur=n=>{const m=n*P.slot/60;if(m>=60){const r=Math.round(m);return Math.floor(r/60)+'시간'+(r%60?' '+r%60+'분':'')}return (Number.isInteger(m)?m:m.toFixed(1))+'분'};
const km=m=>(m/1000).toFixed(1)+' km';
const mb=kb=>kb>=1000?(kb/1000).toFixed(1)+' MB':Math.round(kb)+' KB';

/* ---------- 지형: QGIS의 색상표와 음영기복(여러 방향 조명, 고도 40°)을 격자 해상도로 계산 ---------- */
function mkTerrain(){const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),im=g.createImageData(W,H),o=im.data;
 const R=D.ramp,rad=Math.PI/180,sa=Math.sin(40*rad),ca=Math.cos(40*rad),c225=ca*Math.cos(225*rad),OP=.3;
 const zc=(x,y,z0)=>{x=x<0?0:x>=W?W-1:x;y=y<0?0:y>=H?H-1:y;const v=Z[y*W+x];return v<0?z0:v};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,z=Z[i],j=i*4;if(z<0)continue;
  const a=zc(x-1,y-1,z),b=zc(x,y-1,z),c2=zc(x+1,y-1,z),d=zc(x-1,y,z),f=zc(x+1,y,z),g2=zc(x-1,y+1,z),h=zc(x,y+1,z),k=zc(x+1,y+1,z);
  const dX=((c2+2*f+k)-(a+2*d+g2))/(8*PX),dY=((a+2*b+c2)-(g2+2*h+k))/(8*PX),xx=dX*dX,yy=dY*dY,s=xx+yy;let hs=sa;
  if(s>0){const w225=.5*s-dX*dY;
   hs=(w225*Math.max(0,sa+(dX-dY)*c225)+xx*Math.max(0,sa-dX*ca)+(s-w225)*Math.max(0,sa+(dX+dY)*c225)+yy*Math.max(0,sa-dY*ca))/s/2/(1+s)}
  const m=1-OP+OP*Math.min(1,hs);let q=1;while(q<R.length-1&&R[q][0]<z)q++;
  const A=R[q-1],B=R[q],t=Math.max(0,Math.min(1,(z-A[0])/(B[0]-A[0])));
  o[j]=(A[1]+(B[1]-A[1])*t)*m;o[j+1]=(A[2]+(B[2]-A[2])*t)*m;o[j+2]=(A[3]+(B[3]-A[3])*t)*m;o[j+3]=255}
 g.putImageData(im,0,0);return c}
function mkView(mask,rgb,alpha,skip){const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),im=g.createImageData(W,H),o=im.data;
 for(let i=0;i<W*H;i++)if(mask[i]&&!(skip&&skip[i])){o[i*4]=rgb[0];o[i*4+1]=rgb[1];o[i*4+2]=rgb[2];o[i*4+3]=alpha}
 g.putImageData(im,0,0);return c}
const ter=mkTerrain();let vG=null,vU=null;
let vShare=null;
const views=()=>{if(!vG){const g=G.viewG(),u=G.viewU();vG=mkView(g,[0,137,64],88);vU=mkView(u,[119,73,144],78,g);
 let n=0,a=0,b=0;for(let i=0;i<g.length;i++){if(G.Z[i]<0)continue;n++;if(g[i])a++;else if(u[i])b++}vShare=[a/n*100,b/n*100]}};

/* ---------- 좌표 ---------- */
const mx=x=>(x-X0)/(W*PX)*cw,my=y=>(Y0-y)/(H*PX)*ch;
const ux=px=>X0+px/cw*W*PX,uy=py=>Y0-py/ch*H*PX;

/* ---------- 계획의 예상 요청 범위 ---------- */
/* 계획용 수요 모형(논문 부록): 지도 타일·영상·정보 보고·센서 자료 요청의 중심은 계획 위치(확률 0.6, 반경 1.5 km),
   그 17.5분 앞 지점(0.3, 1.5 km), 목표(0.1, 2 km). 대상 단절을 5분 간격으로 표본화한 원들의 합집합을 그림.
   대상 단절은 지금 들어와 있는 10분 이상 예측 단절, 없으면 계획이 겨냥하는 다음 단절 */
const DEM={here:'rgba(244,176,0,.6)',far:'rgba(244,176,0,.3)',edge:'rgba(120,80,0,.85)'};
let demC=null,demKey='';
const demTarget=k=>k>=SP.K?null:(SP.out.find(o=>o.long&&o.a<=k&&k<o.b)||G.target(SP,k));
function demDiscs(g){const here=[],far=[],goal=D.planned[D.planned.length-1];
 for(let t=g.a*P.slot;t<g.b*P.slot;t+=P.sample){here.push(G.at(SP.rt,t*SP.v).concat(P.rHere));far.push(G.at(SP.rt,(t+P.ahead)*SP.v).concat(P.rHere))}
 far.push([goal[0],goal[1],P.rGoal]);return {here,far}}
function demLayer(g){const key=[g.a,g.b,st.mode,cv.width,cv.height].join();if(key===demKey)return demC;demKey=key;
 const mk=()=>{const c=document.createElement('canvas');c.width=cv.width;c.height=cv.height;const q=c.getContext('2d');q.setTransform(dpr,0,0,dpr,0,0);return [c,q]};
 const fill=(q,list,d)=>{q.beginPath();for(const [x,y,r] of list){const X=mx(x),Y=my(y),rr=Math.max(0,r/(W*PX)*cw-d);q.moveTo(X+rr,Y);q.arc(X,Y,rr,0,7)}q.fill()};
 const {here,far}=demDiscs(g),all=here.concat(far),[c,q]=mk(),[e,p]=mk();
 q.fillStyle=DEM.far;fill(q,all,0);
 q.globalCompositeOperation='destination-out';q.fillStyle='#000';fill(q,here,0);
 q.globalCompositeOperation='source-over';q.fillStyle=DEM.here;fill(q,here,0);
 p.fillStyle=DEM.edge;fill(p,all,0);p.globalCompositeOperation='destination-out';p.fillStyle='#000';fill(p,all,1.3);
 q.setTransform(1,0,0,1,0,0);q.drawImage(e,0,0);
 return demC=c}

/* ---------- 현재 상태 계산 ---------- */
function now(){const k=st.k,sA=Math.min(SA.rt.len,k*P.slot*SA.v),p=G.at(SA.rt,sA),z=G.elev(p[0],p[1]),look=G.look(p[0],p[1]),on=G.uavOn(k*P.slot);
 const up=look.map((o,i)=>o.ok&&(!REL[i].uav||on));
 let serve=up.findIndex(v=>v),sel=st.rel;
 if(sel<0){sel=serve;if(sel<0){let best=1e18;look.forEach((o,i)=>{if(REL[i].uav&&!on)return;const sc=(o.inRange?0:1e6)+Math.max(0,o.worst);if(sc<best){best=sc;sel=i}})}}
 const sP=Math.min(SP.rt.len,k*P.slot*SP.v),pp=G.at(SP.rt,sP);
 return cur={k,p,z,s:sA,look,on,up,serve,sel,pp,arrived:k*P.slot>=SA.travel,predicted:k<SP.K?SP.link[k]:-1}}

/* ---------- 지도 그리기 ---------- */
function line(pts,color,width,dash){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(mx(p[0]),my(p[1])):ctx.moveTo(mx(p[0]),my(p[1])));
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash||[]);ctx.lineJoin='round';ctx.lineCap=dash?'butt':'round';ctx.stroke();ctx.setLineDash([])}
function sub(rt,s0,s1){const a=G.at(rt,s0);ctx.moveTo(mx(a[0]),my(a[1]));
 for(let i=1;i<rt.cum.length-1;i++)if(rt.cum[i]>s0&&rt.cum[i]<s1)ctx.lineTo(mx(rt.pts[i][0]),my(rt.pts[i][1]));
 const b=G.at(rt,s1);ctx.lineTo(mx(b[0]),my(b[1]))}
/* 이동 구간에서 연결이 끊기는 부분만 덧그림 */
function downParts(S,width,dash){const kT=Math.ceil(S.travel/P.slot);ctx.beginPath();
 for(let k=0,a=-1;k<=kT;k++){const dn=k<kT&&!S.link[k];if(dn){if(a<0)a=k}else if(a>=0){sub(S.rt,a*P.slot*S.v,Math.min(S.rt.len,k*P.slot*S.v));a=-1}}
 ctx.strokeStyle=COL.down;ctx.lineWidth=width;ctx.setLineDash(dash||[]);ctx.lineCap=dash?'butt':'round';ctx.lineJoin='round';ctx.stroke();ctx.setLineDash([])}
function text(t,x,y,align,color){ctx.font=font;ctx.textAlign=align||'left';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=3.5;
 ctx.strokeStyle='rgba(255,255,255,.94)';ctx.strokeText(t,x,y);ctx.fillStyle=color||COL.label;ctx.fillText(t,x,y)}
function shape(kind,x,y,r,fill,stroke,lw){ctx.beginPath();
 if(kind==='tri'){ctx.moveTo(x,y-r);ctx.lineTo(x+r*.95,y+r*.75);ctx.lineTo(x-r*.95,y+r*.75);ctx.closePath()}
 else if(kind==='hex'){for(let i=0;i<6;i++){const a=Math.PI/6+i*Math.PI/3;ctx[i?'lineTo':'moveTo'](x+r*Math.cos(a),y+r*Math.sin(a))}ctx.closePath()}
 else if(kind==='sq')ctx.rect(x-r,y-r,2*r,2*r);
 else if(kind==='dia'){ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath()}
 else ctx.arc(x,y,r,0,7);
 ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke||'#fff';ctx.lineWidth=lw||1.5;ctx.lineJoin='round';ctx.stroke()}

function draw(){const c=cur||now(),u=Math.max(.8,Math.min(1.25,cw/560)),dev=st.act!=='plan';
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.drawImage(ter,0,0,cw,ch);
 if(st.view){views();ctx.drawImage(vG,0,0,cw,ch);if(c.on)ctx.drawImage(vU,0,0,cw,ch)}
 if(st.dem){const g=demTarget(c.k);if(g)ctx.drawImage(demLayer(g),0,0,cw,ch)}
 line(D.area,COL.area,1);
 line(D.off,COL.off,(st.act==='off'?2.6:1.7)*u,[2*u,3.2*u]);
 line(D.alts[0],COL.alt,(st.act==='altN'?2.8:2)*u,[7*u,4*u]);line(D.alts[1],COL.alt,(st.act==='altS'?2.8:2)*u,[7*u,4*u]);
 if(dev)downParts(SA,(st.act==='off'?2.6:2.8)*u,st.act==='off'?[2*u,3.2*u]:[7*u,4*u]);
 line(D.planned,'#fff',5.2*u);line(D.planned,COL.plan,3.2*u);downParts(SP,3.2*u);
 for(let i=1;i<D.planned.length-1;i++)shape('dot',mx(D.planned[i][0]),my(D.planned[i][1]),3.3*u,'#fff',COL.plan,1.5*u);
 const s0=D.planned[0],g0=D.planned[D.planned.length-1];
 shape('dot',mx(s0[0]),my(s0[1]),6*u,'#fff',COL.plan,2.2*u);shape('dia',mx(g0[0]),my(g0[1]),7.5*u,COL.plan,'#fff',1.5*u);
 /* 가시선 */
 const nx=mx(c.p[0]),ny=my(c.p[1]);
 c.look.forEach((o,i)=>{const r=REL[i];if(!o.inRange||(r.uav&&!c.on))return;const x=mx(r.x),y=my(r.y);
  if(c.up[i]){ctx.beginPath();ctx.moveTo(nx,ny);ctx.lineTo(x,y);ctx.strokeStyle='#fff';ctx.lineWidth=4.4*u;ctx.lineCap='round';ctx.stroke();
   ctx.strokeStyle=COL.ok;ctx.lineWidth=2.4*u;ctx.stroke()}
  else{ctx.beginPath();ctx.moveTo(nx,ny);ctx.lineTo(x,y);ctx.strokeStyle='rgba(179,40,58,.78)';ctx.lineWidth=1.5*u;ctx.setLineDash([4*u,4*u]);ctx.lineCap='butt';ctx.stroke();ctx.setLineDash([]);
   if(i===c.sel){const bx=nx+(x-nx)*o.wt,by=ny+(y-ny)*o.wt,q=4*u;ctx.beginPath();ctx.moveTo(bx-q,by-q);ctx.lineTo(bx+q,by+q);ctx.moveTo(bx+q,by-q);ctx.lineTo(bx-q,by+q);
    ctx.strokeStyle='#fff';ctx.lineWidth=4*u;ctx.lineCap='round';ctx.stroke();ctx.strokeStyle=COL.down;ctx.lineWidth=2*u;ctx.stroke()}}});
 /* 중계기 */
 REL.forEach((r,i)=>{const x=mx(r.x),y=my(r.y),selq=i===c.sel;
  if(selq){ctx.beginPath();ctx.arc(x,y,13*u,0,7);ctx.strokeStyle='rgba(34,53,74,.55)';ctx.lineWidth=1.5;ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([])}
  if(r.uav){const away=!c.on;shape('hex',x,y,8*u,away?'#fff':COL.uav,away?COL.uav:'#fff',away?2*u:1.5*u);text(away?'UAV 이탈':'UAV',x+11*u,y-9*u)}
  else{shape('tri',x,y+1,8.6*u,COL.relay,'#fff',1.5*u);text(r.id,x+10*u,y-9*u)}});
 text('출발',mx(s0[0]),my(s0[1])+16*u,'center');text('목표',mx(g0[0])-11*u,my(g0[1])-13*u,'right');
 /* 계획상 위치(이탈 시)와 단말 */
 if(dev){const px=mx(c.pp[0]),py=my(c.pp[1]);ctx.beginPath();ctx.rect(px-5.5*u,py-5.5*u,11*u,11*u);ctx.fillStyle='rgba(255,255,255,.75)';ctx.fill();ctx.strokeStyle=COL.plan;ctx.lineWidth=1.6*u;ctx.setLineDash([3,2]);ctx.stroke();ctx.setLineDash([])}
 const live=c.serve>=0;ctx.beginPath();ctx.arc(nx,ny,14*u,0,7);ctx.fillStyle=live?'rgba(0,137,64,.22)':'rgba(179,40,58,.2)';ctx.fill();ctx.strokeStyle=live?COL.ok:COL.down;ctx.lineWidth=2*u;ctx.stroke();
 shape('sq',nx,ny,6.6*u,COL.plan,'#fff',1.6*u);
 text('이동 단말',nx+(nx>cw-90?-14*u:14*u),ny+17*u,nx>cw-90?'right':'left');
 /* 축척과 방위 */
 const bw=5000/(W*PX)*cw,bx=cw-2*bw-44,by=ch-14;ctx.fillStyle='rgba(255,255,255,.82)';ctx.fillRect(bx-7,by-22,2*bw+42,32);
 ctx.fillStyle=COL.label;ctx.fillRect(bx,by-4,bw,5);ctx.fillStyle='#fff';ctx.fillRect(bx+bw,by-4,bw,5);ctx.strokeStyle=COL.label;ctx.lineWidth=1;ctx.strokeRect(bx+.5,by-3.5,2*bw-1,4);
 ctx.font=font.replace(/\d+px/,'11px');ctx.fillStyle=COL.label;ctx.textBaseline='alphabetic';ctx.textAlign='center';ctx.fillText('0',bx,by-8);ctx.fillText('5',bx+bw,by-8);ctx.textAlign='left';ctx.fillText('10 km',bx+2*bw-6,by-8);
 const ax=24,ay=30;ctx.fillStyle='rgba(255,255,255,.82)';ctx.beginPath();ctx.arc(ax,ay-4,17,0,7);ctx.fill();
 ctx.beginPath();ctx.moveTo(ax,ay-18);ctx.lineTo(ax+6,ay-1);ctx.lineTo(ax,ay-5);ctx.lineTo(ax-6,ay-1);ctx.closePath();ctx.fillStyle=COL.label;ctx.fill();
 ctx.font=font.replace(/\d+px/,'10.5px');ctx.textAlign='center';ctx.fillText('N',ax,ay+9);
 handle.style.left=nx+'px';handle.style.top=ny+'px'}

/* ---------- 상태 글 ---------- */
function status(){const c=cur,k=c.k;
 $('m-time').textContent=`출발 후 ${hm(k)} · ${c.arrived?'목표 지점 체류':'이동 '+km(c.s)} · 표고 ${Math.round(c.z)} m`;
 let s;if(c.serve>=0)s=`<b class="ok">연결</b> ${REL[c.serve].uav?'UAV 중계기 경유':'지상 중계기 '+REL[c.serve].id+' 가시선'}`;
 else{const g=c.look.slice(0,-1),near=g.some(o=>o.inRange),u=c.look[c.look.length-1];
  s=`<b class="dn">단절</b> 지상 중계기 ${near?'능선에 가림':'통달 거리 밖'}, UAV ${!c.on?'이탈 중':!u.inRange?'통달 거리 밖':'능선에 가림'}`}
 if(st.act!=='plan'&&c.predicted>=0&&c.predicted!==(c.serve>=0?1:0))s+=` <span class="warn">예측과 다름</span>`;
 $('m-link').innerHTML=s;
 let t;if(k>=SP.K)t='계획 종료 이후';
 else if(!SP.link[k]){const o=SP.out.find(q=>q.a<=k&&k<q.b);t=o.long?`예측 단절 구간 ${hm(o.a)}–${hm(o.b)} 안. 캐시의 유효한 자료로만 응답`:`10분 미만의 예측 단절 ${hm(o.a)}–${hm(o.b)}. 사전 배치 대상 아님`}
 else{const g=G.target(SP,k);t=g?`${hm(g.a)} 시작, ${dur(g.b-g.a)} 지속 (${dur(g.a-k)} 뒤). 그 전 예측 연결 슬롯 ${g.up}개, 전송 예산 ${mb(g.up*210)}(56 kbps)·${mb(g.up*1920)}(512 kbps)`:'60분 안에 시작하는 10분 이상 예측 단절 없음'}
 $('m-next').textContent=t;
 if(st.dem){const g=demTarget(k),e=$('dtg');if(e)e.textContent=g?`표시 대상: ${hm(g.a)}–${hm(g.b)} 예측 단절`:'지금은 계획 대상인 예측 단절이 없어 표시할 범위 없음'}
 $('mtv').textContent=`${hm(k)} / ${hm(SA.K)}`;const sl=$('mt');sl.value=k;sl.setAttribute('aria-valuetext','출발 후 '+hm(k))}

/* ---------- 단면 ---------- */
const prof=$('prof');
function profile(){const c=cur,i=c.sel,r=REL[i],o=c.look[i],Wd=prof.clientWidth||320,Hh=prof.clientHeight||170,pl=40,pr=14,pt=22,pb=24;
 const n=Math.max(2,o.n),ah=c.z+P.hNode,bh=r.h,zs=[];let lo=Math.min(ah,bh),hi=Math.max(ah,bh);
 for(let j=0;j<=n;j++){const t=j/n,z=G.elev(c.p[0]+(r.x-c.p[0])*t,c.p[1]+(r.y-c.p[1])*t);zs.push(z);if(z===z){lo=Math.min(lo,z);hi=Math.max(hi,z)}}
 lo=Math.floor((lo-40)/100)*100;hi=Math.ceil((hi+60)/100)*100;
 const X=t=>pl+t*(Wd-pl-pr),Y=z=>pt+(hi-z)/(hi-lo)*(Hh-pt-pb),f=v=>v.toFixed(1);
 let tp='',sl='';zs.forEach((z,j)=>{tp+=`L${f(X(j/n))} ${f(Y(z===z?z:lo))}`});
 for(let j=0;j<=n;j++){const t=j/n,d1=o.d*t;sl+=(j?'L':'M')+f(X(t))+' '+f(Y(ah+(bh-ah)*t-d1*(o.d-d1)/(2*P.RE)))}
 const live=c.up[i],away=r.uav&&!c.on,cls=live?'p-ok':'p-dn';
 let s=`<line x1="${pl}" x2="${Wd-pr}" y1="${Y(lo)}" y2="${Y(lo)}" class="p-ax"/>`;
 for(const z of [lo,(lo+hi)/2,hi])s+=`<line x1="${pl}" x2="${Wd-pr}" y1="${f(Y(z))}" y2="${f(Y(z))}" class="p-gr"/><text x="${pl-6}" y="${f(Y(z)+4)}" text-anchor="end" class="p-t">${Math.round(z)}</text>`;
 s+=`<path d="M${pl} ${Y(lo)}${tp}L${Wd-pr} ${Y(lo)}Z" class="p-ter"/><path d="${sl}" class="p-los ${cls}"/>`;
 if(!o.clear){const zx=X(o.wt),d1=o.d*o.wt,zl=ah+(bh-ah)*o.wt-d1*(o.d-d1)/(2*P.RE);
  s+=`<line x1="${f(zx)}" x2="${f(zx)}" y1="${f(Y(zl))}" y2="${f(Y(zl+o.worst))}" class="p-ex"/><circle cx="${f(zx)}" cy="${f(Y(zl+o.worst))}" r="3.5" class="p-exd"/>`}
 s+=`<rect x="${X(0)-4.5}" y="${Y(ah)-4.5}" width="9" height="9" class="p-node"/>`
  +(r.uav?`<path d="M${X(1)-5} ${Y(bh)-3}l5-3 5 3v6l-5 3-5-3z" class="p-uav"/>`:`<path d="M${X(1)} ${Y(bh)-6}l5.5 10h-11z" class="p-rel"/>`)
  +`<text x="${pl}" y="${Hh-6}" class="p-t">단말 ${Math.round(c.z)} m</text><text x="${Wd-pr}" y="${Hh-6}" text-anchor="end" class="p-t">${r.uav?'UAV 해발 1,500 m':r.id+' '+Math.round(r.ground)+' m + 안테나 15 m'}</text>`
  +`<text x="${Wd-pr}" y="12" text-anchor="end" class="p-t">거리 ${km(o.d)}</text><text x="${pl-6}" y="12" text-anchor="end" class="p-t">m</text>`;
 prof.innerHTML=s;
 $('profnote').innerHTML=`<b>단말–${r.id}</b> `+(away?'UAV 이탈 중 (일정상 부재)':!o.inRange?`통달 거리 밖 (${km(o.d)}, 한도 ${r.rng/1000} km)`:o.clear?'가시선 확보':`능선에 가림. 지형이 가시선보다 최대 ${Math.round(o.worst)} m 높음 (허용 20 m)`);
 setR(st.rel)}

/* ---------- 시간축 ---------- */
const tl=$('mtl'),tsvg=tl.querySelector('svg');let TG={x0:0,x1:1,K:1,yP:0,rh:18,top:0,bot:0};
function timeline(){const Wd=tl.clientWidth||600,sm=Wd<560,dev=st.act!=='plan',x0=sm?6:92,x1=Wd-(sm?6:14),K=Math.max(SP.K,SA.K),rh=18,gap=sm?22:12;
 const X=k=>x0+k/K*(x1-x0),f=v=>v.toFixed(1);let y=sm?20:10,s='',L='';
 const lab=(t,yy)=>{L+=sm?`<text x="${x0}" y="${yy-5}" class="tl-l tl-h">${t}</text>`:`<text x="${x0-10}" y="${yy+rh/2+4.5}" text-anchor="end" class="tl-l">${t}</text>`;return ''};
 s+=lab('UAV 체공',y)+`<rect x="${x0}" y="${y+6}" width="${x1-x0}" height="6" class="tl-bg"/>`;
 for(let t=0;t<K*P.slot;t+=P.uavOn+P.uavOff){const a=t/P.slot,b=Math.min(K,(t+P.uavOn)/P.slot);s+=`<rect x="${f(X(a))}" y="${y+6}" width="${f(X(b)-X(a))}" height="6" class="tl-u"/>`}
 const top=y;y+=rh+gap;
 const row=(S,t,yy)=>{let r=lab(t,yy)+`<rect x="${x0}" y="${yy+6}" width="${f(X(S.K)-x0)}" height="6" class="tl-up"/>`;
  for(const o of S.out)r+=`<rect x="${f(X(o.a))}" y="${yy}" width="${f(Math.max(1,X(o.b)-X(o.a)))}" height="${rh}" class="${o.long?'tl-dl':'tl-ds'}"/>`;
  const ar=X(S.travel/P.slot);return r+`<line x1="${f(ar)}" x2="${f(ar)}" y1="${yy-3}" y2="${yy+rh+3}" class="tl-ar"/>`};
 const yP=y;s+=row(SP,dev?'예측 (계획 경로)':'예측 연결',y);y+=rh+gap;
 if(dev){s+=row(SA,'실제 ('+NAME[st.act].replace(' 경로','')+')',y);y+=rh+gap}
 const bot=y-gap,stepMin=K*P.slot/60>420?120:sm?60:30;y=bot+16;
 for(let m=0;m<=K*P.slot/60;m+=stepMin){const x=X(m*60/P.slot);s+=`<line x1="${f(x)}" x2="${f(x)}" y1="${bot+2}" y2="${bot+6}" class="tl-tk"/><text x="${f(x)}" y="${y+3}" text-anchor="${m?'middle':'start'}" class="tl-t">${Math.floor(m/60)}:${String(m%60).padStart(2,'0')}</text>`}
 s+=`<text x="${x1}" y="${y+18}" text-anchor="end" class="tl-t">출발 후 시간</text>`;
 s+=`<rect id="tl-win" y="${yP-2.5}" height="${rh+5}" class="tl-win"/><circle id="tl-tg" r="3.6" cy="${yP+rh/2}" class="tl-tg"/><line id="tl-cur" y1="${top-(sm?16:4)}" y2="${bot+2}" class="tl-cur"/><path id="tl-cap" class="tl-cap"/>`+L;
 tsvg.innerHTML=s;tl.style.height=(y+24)+'px';TG={x0,x1,K,yP,rh,top,bot};cursor()}
function cursor(){const {x0,x1,K,yP,top}=TG,X=k=>x0+k/K*(x1-x0),k=st.k,x=X(k),e=id=>tsvg.querySelector('#'+id);
 const c=e('tl-cur');if(!c)return;c.setAttribute('x1',x);c.setAttribute('x2',x);e('tl-cap').setAttribute('d',`M${x-5} ${+c.getAttribute('y1')-5}h10l-5 7z`);
 const w=e('tl-win'),kw=Math.min(SP.K,k+P.H/P.slot);if(k<SP.K){w.setAttribute('x',x);w.setAttribute('width',Math.max(0,X(kw)-x));w.style.display=''}else w.style.display='none';
 const g=k<SP.K&&SP.link[k]?G.target(SP,k):null,t=e('tl-tg');
 if(g){t.setAttribute('cx',Math.min(X(g.a)+8,(X(g.a)+X(g.b))/2));t.style.display=''}else t.style.display='none'}
function summary(){const down=SP.link.reduce((a,v)=>a+1-v,0),lg=SP.out.filter(o=>o.long).length;
 let s=`예측(계획 경로, ${st.mode==='veh'?'차량 15 km/h':'도보 4 km/h'}): 임무 ${dur(SP.K)} 가운데 단절 ${dur(down)}(${Math.round(down/SP.K*100)}%), 단절 ${SP.out.length}회 중 10분 이상 ${lg}회`;
 if(st.act!=='plan'){const n=Math.min(SP.K,SA.K);let d=0;for(let k=0;k<n;k++)if(SP.link[k]!==SA.link[k])d++;
  s+=`. ${NAME[st.act]}로 이동하면 예측과 실제 상태가 다른 시간 ${dur(d)}(${Math.round(d/n*100)}%)`}
 $('msum').textContent=s}

/* ---------- 갱신 ---------- */
function tick(){now();draw();status();profile();cursor()}
function refresh(){SP=G.series('plan',st.mode);SA=G.series(st.act,st.mode);st.k=Math.max(0,Math.min(SA.K-1,st.k));$('mt').max=SA.K-1;timeline();summary();tick()}
function setK(k){k=Math.max(0,Math.min(SA.K-1,Math.round(k)));if(k!==st.k){st.k=k;tick()}}
function resize(force){const w=box.clientWidth,h=box.clientHeight,d=Math.min(3,window.devicePixelRatio||1);if(!w||!h)return;
 if(w===cw&&h===ch&&d===dpr&&force!==true)return;cw=w;ch=h;dpr=d;cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr);
 font=`600 ${cw<420?12:13}px ${getComputedStyle(document.body).fontFamily}`;if(SP)tick()}

/* ---------- 조작 ---------- */
const seg=(id,key,fn)=>{const el=$(id);el.addEventListener('click',e=>{const b=e.target.closest('button');if(b)fn(b.dataset[key])});
 return v=>{for(const b of el.children)b.setAttribute('aria-pressed',String(b.dataset[key]==String(v)))}};
const setM=seg('mmode','m',v=>{const fr=st.k/SA.K;st.mode=v;setM(v);SA=G.series(st.act,v);st.k=Math.round(fr*SA.K);refresh()});
const setA=seg('mact','a',v=>{st.act=v;setA(v);refresh()});
const setR=seg('mrel','r',v=>{st.rel=+v;tick()});
const vleg=$('vleg'),dleg=$('dleg');
function setView(v){st.view=v;vleg.hidden=!v;
 if(v){views();if(!vleg.firstChild)vleg.innerHTML=`<span><i style="background:rgba(0,137,64,.5)"></i>지상 중계기가 보이는 곳 (지역의 ${vShare[0].toFixed(1)}%)</span><span><i style="background:rgba(119,73,144,.48)"></i>UAV만 보이는 곳 (${vShare[1].toFixed(1)}%, 체공 중에만 표시)</span>`}
 if(SP)draw()}
function setDem(v){st.dem=v;dleg.hidden=!v;
 if(v&&!dleg.firstChild)dleg.innerHTML=`<span><i style="background:${DEM.here}"></i>단절 중 계획 위치 주변 1.5 km (지도·영상·정보·센서 요청의 60%)</span><span><i style="background:${DEM.far}"></i>그 17.5분 앞 지점 주변 1.5 km (30%)와 목표 주변 2 km (10%)</span><span id="dtg"></span>`;
 if(SP){draw();status()}}
$('mview').addEventListener('change',e=>setView(e.target.checked));
$('mdem').addEventListener('change',e=>setDem(e.target.checked));
$('mt').addEventListener('input',e=>{stop();setK(+e.target.value)});
let raf=0,last=0,acc=0;const pb=$('mplay');
function stop(){if(!st.play)return;st.play=false;cancelAnimationFrame(raf);pb.textContent='재생';pb.setAttribute('aria-pressed','false')}
function frame(t){if(!st.play)return;const dt=Math.min(.1,(t-last)/1000);last=t;acc+=dt*SA.K/26;const n=Math.floor(acc);
 if(n){acc-=n;if(st.k+n>=SA.K-1){setK(SA.K-1);stop();return}setK(st.k+n)}raf=requestAnimationFrame(frame)}
pb.addEventListener('click',()=>{if(st.play){stop();return}if(st.k>=SA.K-1)setK(0);st.play=true;acc=0;last=performance.now();pb.textContent='멈춤';pb.setAttribute('aria-pressed','true');raf=requestAnimationFrame(frame)});
/* 단말 끌기: 누른 지점에서 가장 가까운 경로 위 위치로 이동 */
let dragN=false;
const toK=e=>{const r=box.getBoundingClientRect(),s=G.nearest(SA.rt,ux(e.clientX-r.left),uy(e.clientY-r.top));return s/(P.slot*SA.v)};
handle.addEventListener('pointerdown',e=>{dragN=true;stop();handle.classList.add('on');try{handle.setPointerCapture(e.pointerId)}catch(err){}e.preventDefault()});
handle.addEventListener('pointermove',e=>{if(dragN)setK(toK(e))});
const endN=()=>{dragN=false;handle.classList.remove('on')};handle.addEventListener('pointerup',endN);handle.addEventListener('pointercancel',endN);
handle.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
handle.addEventListener('keydown',e=>{const d=e.key==='ArrowRight'||e.key==='ArrowUp'?2:e.key==='ArrowLeft'||e.key==='ArrowDown'?-2:0;if(d){e.preventDefault();stop();setK(st.k+d)}});
/* 지도: 중계기를 누르면 단면 대상 선택, 마우스를 올리면 표고 표시 */
const hov=$('mhover');
cv.addEventListener('click',e=>{const r=box.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let hit=-1;
 REL.forEach((q,i)=>{if(Math.hypot(mx(q.x)-x,my(q.y)-y)<22)hit=i});if(hit>=0){st.rel=st.rel===hit?-1:hit;tick()}});
cv.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const r=box.getBoundingClientRect(),z=G.elev(ux(e.clientX-r.left),uy(e.clientY-r.top));
 hov.textContent=z===z?`표고 ${Math.round(z)} m`:'';hov.style.display=z===z?'block':'none'});
cv.addEventListener('pointerleave',()=>{hov.style.display='none'});
/* 시간축을 누르거나 끌어서 이동 */
let dragT=false;const tk=e=>{const r=tsvg.getBoundingClientRect();return (e.clientX-r.left-TG.x0)/(TG.x1-TG.x0)*TG.K};
tsvg.addEventListener('pointerdown',e=>{dragT=true;stop();try{tsvg.setPointerCapture(e.pointerId)}catch(err){}setK(tk(e))});
tsvg.addEventListener('pointermove',e=>{if(dragT)setK(tk(e))});
const endT=()=>{dragT=false};tsvg.addEventListener('pointerup',endT);tsvg.addEventListener('pointercancel',endT);

new ResizeObserver(()=>resize()).observe(box);let tw=0;new ResizeObserver(()=>{const w=tl.clientWidth;if(w!==tw){tw=w;if(SP){timeline();profile()}}}).observe(tl);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(SP){resize(true);timeline()}});
resize();setM(st.mode);setA(st.act);setDem($('mdem').checked);refresh();if($('mview').checked)setView(true);
window.VAPR_MAPUI={st,setK,demTarget,demDiscs,get cur(){return cur},get SP(){return SP},get SA(){return SA}};
})();
