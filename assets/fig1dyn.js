/* 그림 1 동적 재생: 원래 그림(fig1_concept.jpg) 위에 움직임만 얹는다. 라이브러리 없음.
   네 장면(연결, 단절 예측, 사전 배치, 단절 중 응답)이 차례로 재생되고 되풀이된다.
   좌표는 원래 그림의 1800×1041 기준이고, 선과 표지 위치는 그림에서 직접 측정했다.
   차량 윤곽은 별도 층에서 transform 애니메이션으로 움직인다(브라우저의 합성 단계에서 처리).
   경로는 3px 간격의 매끄러운 곡선 표를 3차 곡선으로 잇고, 속도는 가속도까지 연속인 곡선이다. */
(function(){
'use strict';
const RT={ds:3,x:[116,118.902,121.803,124.705,127.607,130.51,133.413,136.319,139.228,142.141,145.059,147.983,150.914,153.853,156.801,159.759,162.726,165.702,168.686,171.676,174.671,177.669,180.668,183.668,186.668,189.668,192.667,195.667,198.665,201.662,204.656,207.646,210.632,213.614,216.591,219.563,222.53,225.493,228.452,231.407,234.359,237.309,240.258,243.206,246.155,249.104,252.055,255.009,257.965,260.925,263.888,266.855,269.827,272.805,275.788,278.776,281.768,284.764,287.762,290.762,293.762,296.762,299.761,302.761,305.759,308.756,311.752,314.747,317.741,320.733,323.724,326.714,329.701,332.686,335.668,338.646,341.621,344.591,347.558,350.522,353.484,356.443,359.4,362.355,365.307,368.258,371.208,374.155,377.102,380.048,382.993,385.937,388.881,391.825,394.769,397.713,400.658,403.603,406.55,409.497,412.446,415.396,418.347,421.3,424.255,427.211,430.169,433.128,436.089,439.052,442.017,444.983,447.95,450.919,453.888,456.859,459.831,462.804,465.777,468.75,471.724,474.697,477.67,480.642,483.613,486.582,489.549,492.514,495.476,498.434,501.391,504.344,507.297,510.248,513.2,516.153,519.108,522.065,525.025,527.987,530.953,533.921,536.892,539.865,542.84,545.818,548.798,551.781,554.766,557.754,560.743,563.736,566.73,569.726,572.723,575.722,578.722,581.722,584.722,587.722,590.721,593.72,596.718,599.714,602.709,605.702,608.694,611.683,614.671,617.656,620.64,623.621,626.599,629.574,632.545,635.51,638.468,641.418,644.359,647.289,650.207,653.112,656.003,658.88,661.742,664.588,667.418,670.233,673.03,675.811,678.575,681.323,684.054,686.77,689.471,692.159,694.835,697.501,700.158,702.807,705.448,708.082,710.709,713.328,715.938,718.541,721.136,723.726,726.312,728.898,731.488,734.087,736.699,739.327,741.977,744.65,747.348,750.071,752.819,755.588,758.378,761.184,764.004,766.838,769.683,772.538,775.402,778.276,781.158,784.049,786.948,789.856,792.774,795.7,798.634,801.576,804.524,807.478,810.437,813.402,816.371,819.343,822.318,825.296,828.275,831.257,834.241,837.226,840.212,843.2,846.19,849.181,852.175,855.17,858.168,861.166,864.166,867.165,870.165,873.165,876.164,879.164,882.164,885.164,888.164,891.164,894.164,897.163,900.163,903.162,906.162,909.162,912.162,915.161,918.16,921.158,924.156,927.152,930.146,933.139,936.13,939.12,942.108,945.093,948.075,951.053,954.026,956.994,959.955,962.911,965.862,968.807,971.748,974.684,977.612,980.532,983.44,986.335,989.212,992.069,994.9,997.7,1000.464,1003.186,1005.861,1008.484,1011.057,1013.577,1016.05,1018.479,1020.873,1023.24,1025.59,1027.935,1030.287,1032.656,1035.054,1037.494,1039.981,1042.525,1045.125,1047.783,1050.496,1053.257,1056.061,1058.9,1061.769,1064.663,1067.578,1070.51,1073.456,1076.415,1079.383,1082.359,1085.342,1088.33,1091.322,1094.318,1097.315,1100.314,1103.314,1106.314,1109.313,1112.313,1115.311,1118.309,1121.305,1124.299,1127.292,1130.283,1133.272,1136.259,1139.245,1142.229,1145.213,1148.197,1151.183,1154.169,1157.158,1160.148,1163.14,1166.135,1169.13,1172.127,1175.124,1178.121,1181.118,1184.115,1187.11,1190.104,1193.098,1196.09,1199.083,1202.077,1205.072,1208.069,1211.067,1214.067,1217.067,1220.067,1223.066,1226.065,1229.064,1232.061,1235.056,1238.05,1241.041,1244.03,1247.016,1249.997,1252.974,1255.946,1258.912,1261.873,1264.827,1267.773,1270.711,1273.64,1276.558,1279.464,1282.355,1285.231,1288.09,1290.931,1293.754,1296.563,1299.356,1302.138,1304.908,1307.67,1310.424,1313.173,1315.918,1318.659,1321.398,1324.135,1326.872,1329.608,1332.343,1335.078,1337.812,1340.546,1343.279,1346.011,1348.744,1351.478,1354.215,1356.956,1359.705,1362.462,1365.23,1368.01,1370.804,1373.611,1376.432,1379.267,1382.115,1384.974,1387.844,1390.722,1393.607,1396.497,1399.391,1402.288,1405.189,1408.094,1411.004,1413.921,1416.846,1419.781,1422.726,1425.681,1428.646,1431.62,1434.601,1437.587,1440.578,1443.571,1446.565,1449.561,1452.558,1455.557,1458.556,1461.555,1464.555,1467.555,1470.555,1473.555,1476.555,1479.555,1482.555,1485.554,1488.554,1491.552,1494.548,1497.542,1500.533,1503.519,1506.5,1509.476,1512.444,1515.406,1518.36,1521.306,1524.243,1527.172,1530.091,1533.001,1535.9,1538.79,1541.67,1544.541,1547.402,1550.255,1553.101,1555.939,1558.771,1561.597,1564.418,1567.233,1570.043,1572.848,1575.649,1578.446,1581.242,1584.038,1586.836,1589.638,1592.447,1595.266,1598.094,1600.935,1603.787,1606.651,1609.526,1612.411,1615.304,1618.204,1621.112,1624.027,1626.949,1629.879,1632.816,1635.76,1638.712,1641.67,1644.634,1647.604,1650.579,1653.559,1656.544,1659.532,1662.525,1665.52,1668.517,1671.515,1674.514,1677.514,1680.514,1683.514,1686.514,1689.514,1692.513,1695.513,1698.512,1701.51,1704.509,1707.507,1710.504],y:[606.536,605.774,605.012,604.251,603.49,602.732,601.978,601.232,600.497,599.779,599.083,598.412,597.773,597.173,596.617,596.114,595.67,595.292,594.984,594.746,594.573,594.458,594.389,594.355,594.347,594.362,594.399,594.463,594.561,594.701,594.889,595.127,595.415,595.747,596.119,596.527,596.968,597.438,597.934,598.45,598.983,599.529,600.081,600.637,601.191,601.739,602.277,602.803,603.314,603.806,604.275,604.717,605.124,605.49,605.809,606.075,606.286,606.441,606.545,606.604,606.624,606.611,606.569,606.499,606.401,606.275,606.123,605.947,605.751,605.536,605.304,605.052,604.779,604.481,604.153,603.793,603.401,602.982,602.538,602.076,601.596,601.103,600.596,600.076,599.546,599.006,598.456,597.9,597.337,596.768,596.196,595.621,595.044,594.466,593.889,593.314,592.741,592.172,591.607,591.048,590.496,589.95,589.412,588.883,588.362,587.851,587.35,586.858,586.377,585.907,585.446,584.995,584.554,584.121,583.697,583.281,582.871,582.466,582.065,581.666,581.268,580.869,580.466,580.057,579.64,579.211,578.769,578.31,577.833,577.338,576.826,576.302,575.769,575.232,574.696,574.166,573.647,573.142,572.653,572.182,571.729,571.292,570.873,570.472,570.089,569.725,569.382,569.061,568.762,568.489,568.242,568.024,567.838,567.686,567.568,567.483,567.429,567.401,567.4,567.423,567.473,567.553,567.664,567.808,567.983,568.187,568.416,568.668,568.941,569.235,569.55,569.886,570.245,570.631,571.05,571.505,572.004,572.548,573.142,573.787,574.484,575.233,576.032,576.883,577.783,578.731,579.725,580.764,581.847,582.972,584.138,585.343,586.584,587.859,589.164,590.495,591.851,593.227,594.62,596.029,597.451,598.887,600.337,601.8,603.278,604.77,606.275,607.79,609.31,610.831,612.344,613.844,615.32,616.765,618.172,619.533,620.845,622.104,623.308,624.461,625.566,626.626,627.648,628.633,629.586,630.507,631.398,632.261,633.093,633.896,634.666,635.401,636.101,636.763,637.387,637.976,638.531,639.053,639.545,640.005,640.437,640.844,641.23,641.596,641.943,642.272,642.584,642.882,643.168,643.439,643.691,643.917,644.113,644.274,644.397,644.488,644.554,644.603,644.645,644.686,644.729,644.771,644.806,644.828,644.831,644.815,644.781,644.737,644.688,644.642,644.599,644.557,644.513,644.457,644.383,644.284,644.157,644.001,643.818,643.611,643.383,643.135,642.864,642.568,642.241,641.878,641.477,641.036,640.558,640.045,639.503,638.936,638.343,637.723,637.072,636.382,635.647,634.859,634.011,633.095,632.102,631.025,629.859,628.599,627.241,625.786,624.243,622.615,620.918,619.157,617.349,615.506,613.642,611.771,609.908,608.068,606.266,604.52,602.842,601.252,599.756,598.366,597.086,595.914,594.847,593.879,593.002,592.211,591.501,590.866,590.303,589.806,589.371,588.994,588.674,588.409,588.194,588.027,587.905,587.824,587.783,587.779,587.81,587.875,587.972,588.097,588.249,588.428,588.633,588.865,589.122,589.401,589.696,590.001,590.311,590.618,590.916,591.199,591.463,591.702,591.915,592.102,592.264,592.407,592.537,592.664,592.798,592.947,593.112,593.296,593.495,593.704,593.911,594.106,594.275,594.411,594.509,594.569,594.592,594.581,594.537,594.463,594.358,594.224,594.061,593.867,593.643,593.384,593.089,592.756,592.385,591.976,591.528,591.043,590.518,589.954,589.348,588.698,588.002,587.256,586.457,585.602,584.692,583.729,582.716,581.661,580.568,579.444,578.293,577.121,575.932,574.731,573.519,572.3,571.076,569.849,568.619,567.388,566.156,564.923,563.689,562.453,561.215,559.977,558.739,557.504,556.275,555.058,553.856,552.674,551.517,550.389,549.295,548.238,547.218,546.236,545.293,544.385,543.511,542.665,541.842,541.037,540.246,539.468,538.704,537.954,537.226,536.524,535.857,535.234,534.662,534.146,533.691,533.296,532.959,532.674,532.434,532.229,532.052,531.898,531.766,531.66,531.58,531.526,531.496,531.486,531.489,531.5,531.511,531.513,531.5,531.462,531.394,531.289,531.142,530.952,530.714,530.428,530.094,529.71,529.279,528.802,528.279,527.711,527.101,526.45,525.759,525.028,524.259,523.453,522.613,521.741,520.84,519.913,518.963,517.992,517.002,515.996,514.974,513.938,512.887,511.823,510.748,509.664,508.576,507.488,506.405,505.335,504.282,503.254,502.255,501.29,500.361,499.468,498.61,497.786,496.992,496.226,495.488,494.779,494.1,493.453,492.842,492.267,491.73,491.23,490.769,490.346,489.962,489.617,489.313,489.052,488.835,488.662,488.53,488.436,488.373,488.335,488.319,488.321,488.341,488.377,488.429,488.494,488.571,488.659,488.759,488.869,488.99]};
const SC=[
 {n:'연결',t0:0,t1:5.2,key:3.3,cap:'지금은 연결 상태다. 지상 중계기와 UAV를 거쳐 원격 저장소의 자료를 받는다.'},
 {n:'단절 예측',t0:5.2,t1:12.9,key:9.85,cap:'이동 계획대로라면 10:00–10:20에는 능선이 가시선을 막고 UAV도 없어 통신이 끊긴다.'},
 {n:'사전 배치',t0:12.9,t1:18.5,key:17.95,cap:'그래서 끊기기 전에, 단절 중 필요한 시점까지 유효할 자료를 골라 단말 캐시에 미리 받아 둔다.'},
 {n:'단절 중 응답',t0:18.5,t1:25.3,key:21.9,cap:'단절 구간에서는 캐시에 있는 유효한 사본으로 요청에 응답한다.'}];
const DUR=25.9;
const cl=(v,a,b)=>v<a?a:v>b?b:v,u01=(t,a,b)=>cl((t-a)/(b-a),0,1),lerp=(a,b,f)=>a+(b-a)*f;
const sm=x=>x*x*(3-2*x),sm5=x=>x*x*x*(x*(6*x-15)+10);
const env=(t,a,b,f)=>Math.min(u01(t,a,a+f),1-u01(t,b-f,b));

/* ---------- 경로와 차량 운동 (화면과 무관한 계산) ---------- */
function model(){
 const n=RT.x.length,ds=RT.ds,LEN=(n-1)*ds;
 /* 표의 점 사이는 3차 곡선(Catmull-Rom)으로 잇는다: 위치와 방향이 점마다 꺾이지 않는다 */
 const cr=(A,i,u)=>{const p0=A[i>0?i-1:0],p1=A[i],p2=A[i+1],p3=A[i+2<n?i+2:n-1];
  return p1+.5*u*(p2-p0+u*(2*p0-5*p1+4*p2-p3+u*(3*(p1-p2)+p3-p0)))};
 const at=s=>{const f=cl(s,0,LEN)/ds,i=Math.min(n-2,Math.floor(f)),u=f-i;return[cr(RT.x,i,u),cr(RT.y,i,u)]};
 /* 차체 위치: 앞뒤 바퀴가 놓이는 경로 위 두 점(±HW px)의 가운데. 굴곡이 급한 곳에서도 차체는 완만하게 오르내린다.
    차체 기울기: 앞뒤 WB px 떨어진 두 점을 잇는 선의 기울기(도). 경로가 매끄러우니 두 값 모두 매끄럽다. */
 const HW=40,WB=70,KT=.4,LT=9;
 const mid=s=>{const p=at(s-HW),q=at(s+HW);return[(p[0]+q[0])/2,(p[1]+q[1])/2]};
 const pit=s=>{const p=at(s-WB),q=at(s+WB);return Math.atan2(q[1]-p[1],q[0]-p[0])*180/Math.PI};
 const sx=x=>{let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(RT.x[m]<x)lo=m;else hi=m}
  return(lo+cl((x-RT.x[lo])/((RT.x[hi]-RT.x[lo])||1),0,1))*ds};
 const sub=(a,b)=>{a=cl(a,0,LEN);b=cl(b,0,LEN);if(b-a<.5)return'';const o=[at(a)];
  for(let i=Math.floor(a/ds)+1;i*ds<b;i++)o.push([RT.x[i],RT.y[i]]);o.push(at(b));
  return'M'+o.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join('L')};
 const sJ=sx(427),s0=sx(723),sB=sx(1147),s1=sx(1309),sD=sx(1560);
 const TH0=pit(sJ),PJ=mid(sJ);
 /* 속도는 5차 곡선 경사(R)들의 합이고, 위치는 그 적분을 식으로 구한다.
    그래서 위치, 속도, 가속도, 가속도의 변화율까지 어느 시각에도 끊기지 않는다. I(t,a,b) = R(·,a,b)를 t까지 적분한 값 */
 const I=(t,a,b)=>{if(t<=a)return 0;const w=b-a;if(t>=b)return w*.5+(t-b);const u=(t-a)/w,u2=u*u;return w*u2*u2*(u*(u-3)+2.5)};
 /* 장면 2: 차량 위치에서 출발해 B 부근에서 속도를 줄였다가 다시 달린다. 멈추지 않는다. */
 const A2=5.75,E2=12.05,TB=9.45,SLOW=.36;
 const F1=t=>I(t,5.75,6.75)-I(t,8.05,8.95),F2=t=>I(t,8.05,8.95)-I(t,9.95,10.75),F3=t=>I(t,9.95,10.75)-I(t,11.05,12.05);
 const V1=(sB-sJ)/(F1(TB)+SLOW*F2(TB)),V2=(sD-sJ-V1*(F1(E2)+SLOW*F2(E2)))/F3(E2);
 const S2=t=>sJ+V1*(F1(t)+SLOW*F2(t))+V2*F3(t);
 /* 장면 4: 10:00 표지 앞에서 나타나 단절 구간을 일정한 속도로 지나고, 10:20을 지나 서서히 멈추며 사라진다. */
 const A4=18.7,E4=25,FG=t=>I(t,18.7,19.5)-I(t,23.9,25),VC=(s1+120-(s0-70))/FG(E4);
 const S4=t=>s0-70+VC*FG(t);
 const when=(S,ta,tb,s)=>{let lo=ta,hi=tb;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(S(m)<s)lo=m;else hi=m}return(lo+hi)/2};
 const T20=when(S2,A2,E2,s0),T21=when(S2,A2,E2,s1),T40=when(S4,A4,E4,s0),T41=when(S4,A4,E4,s1);
 const RESP=[.2,.5,.8].map(f=>T40+(T41-T40)*f);
 /* 시각 t의 차량 윤곽: 경로 위 거리 s, 위치, 기울기(도), 불투명도, 단절 구간 안인지. 보이지 않는 동안은 null */
 const car=t=>{let s,o;
  if(t>=5.35&&t<12.35){s=S2(t);o=sm(u01(t,5.35,5.8))*(1-sm(u01(t,11.75,12.3)))}
  else if(t>=18.7&&t<25){s=S4(t);o=sm(u01(t,18.75,19.3))*(1-sm(u01(t,24.3,24.95)))}
  else return null;
  const p=mid(s),d=KT*(pit(s)-TH0);
  return{s,o,x:p[0],y:p[1],a:LT*Math.tanh(d/LT),out:s>s0&&s<s1}};
 return{at,sx,sub,pit,LEN,sJ,s0,sB,s1,sD,PJ,TB,T20,T21,T40,T41,RESP,V1,V2,VC,SLOW,car};
}
const M=model(),{s0,s1,TB,RESP}=M;
SC[3].key=+(RESP[1]+.45).toFixed(2);
if(typeof module!=='undefined'&&module.exports){module.exports=Object.assign(M,{SC,DUR});return}

const host=document.getElementById('fig1'),ui=document.getElementById('f1ui');
if(!host||!ui)return;
const stage=host.querySelector('.f1s');if(!stage)return;
const pic=stage.querySelector('img');if(!pic)return;
const NS='http://www.w3.org/2000/svg';
const G='#116e55',R='#af2a46',B='#2a6690',N='#1b2a47',W='#fff';
const mk=(t,a,p)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e};
/* 같은 값은 다시 쓰지 않는다: 프레임마다 바뀐 속성만 화면에 반영된다 */
const mem=new WeakMap();
const A=(e,k,v)=>{let m=mem.get(e);if(!m)mem.set(e,m={});if(m[k]!==v){m[k]=v;e.setAttribute(k,v)}};
const O=(e,o)=>A(e,'opacity',o<.004?'0':o.toFixed(3));
function PL(pts){const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
 const len=L[L.length-1];
 const at=s=>{s=cl(s,0,len);let i=1;while(i<L.length-1&&L[i]<s)i++;const f=(s-L[i-1])/((L[i]-L[i-1])||1),a=pts[i-1],b=pts[i];
  return[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]};
 const sub=(a,b)=>{a=cl(a,0,len);b=cl(b,0,len);if(b-a<.5)return'';const o=[at(a)];for(let i=1;i<L.length-1;i++)if(L[i]>a&&L[i]<b)o.push(pts[i]);o.push(at(b));
  return'M'+o.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join('L')};
 return{len,at,sub}}

/* ---------- 측정한 위치 ---------- */
const ROOF=[416.4,534.7],DOOR=[438,588.7],TOW=[323,219],UAV=[580.5,205],CBX=[457.5,694],REPO=[[82,124],[82,247],[322,247]];
const pR=PL([...REPO,TOW,ROOF]),pU=PL([UAV,ROOF]),pRC=PL([...REPO,TOW,ROOF,DOOR,CBX]),pUC=PL([UAV,ROOF,DOOR,CBX]);
const pLos=PL([TOW,[736.5,405]]),pSt=PL([[573,910],[1050,940]]);
const HB={con:[177.5,642.5,340,689,G],t0:[676.5,645,769,688,R],out:[802.5,676,1099,728.5,R],t1:[1264,615,1356.5,658,R],
 rec:[1432,565,1630,611.5,G],los:[755,301,1041.5,351,R],cac:[345.5,697,673.5,764.5,B]};

/* ---------- 겹쳐 그리는 층 ---------- */
const svg=mk('svg',{class:'f1o',viewBox:'0 0 1800 1041','aria-hidden':'true',focusable:'false'});
const GLEN=s1-s0;
const glow=mk('path',{d:M.sub(s0,s1),fill:'none',stroke:R,'stroke-linecap':'butt','stroke-linejoin':'round',opacity:0},svg);
const veil=mk('rect',{x:490,y:124,width:190,height:77,fill:W,opacity:0},svg);
const und=mk('path',{d:'M409,110H760',fill:'none',stroke:R,'stroke-linecap':'round',opacity:0},svg);
const gH=mk('g',{},svg),H={};
for(const k in HB){const[x0,y0,x1,y1,c]=HB[k],g=mk('g',{opacity:0},gH);
 H[k]={g,a:mk('rect',{x:x0-5,y:y0-5,width:x1-x0+10,height:y1-y0+10,rx:15,fill:'none',stroke:c,opacity:.28},g),
  b:mk('rect',{x:x0-1,y:y0-1,width:x1-x0+2,height:y1-y0+2,rx:11,fill:'none',stroke:c},g)}}
/* 캐시 아이콘 채움과 완료 표시 */
const gT=mk('g',{},svg),tier=[];
[[737.5,746.5],[728,737.5],[718.5,728]].forEach(([ya,yb])=>tier.push(mk('path',{d:`M362.8,${ya}A18.8,7.4 0 0 0 400.2,${ya}V${yb}A18.8,7.4 0 0 1 362.8,${yb}Z`,fill:B,opacity:0},gT)));
const badge=mk('g',{opacity:0},svg);mk('circle',{r:15,fill:G,stroke:W,'stroke-width':3},badge);
mk('path',{d:'M-7,0.5L-2.2,5.2L7,-5',fill:'none',stroke:W,'stroke-width':3.6,'stroke-linecap':'round','stroke-linejoin':'round'},badge);
/* 가시선 시도 표시 */
const xm=[],probe=[];
[[736.5,405,13],[1050,940,9]].forEach(([x,y,r])=>{const g=mk('g',{opacity:0},svg);
 mk('path',{d:`M${-r},${-r}L${r},${r}M${-r},${r}L${r},${-r}`,stroke:W,'stroke-width':r*.95,'stroke-linecap':'round'},g);
 mk('path',{d:`M${-r},${-r}L${r},${r}M${-r},${r}L${r},${-r}`,stroke:R,'stroke-width':r*.55,'stroke-linecap':'round'},g);xm.push({g,x,y})});
/* 움직이는 자료, 고리, 응답 표시 */
const gP=mk('g',{},svg),pk=[];for(let i=0;i<22;i++){const g=mk('g',{opacity:0},gP),tl=mk('path',{fill:'none',stroke:W,'stroke-linecap':'round','stroke-linejoin':'round',opacity:.82},g),h=mk('g',{},g);
 pk.push({g,tl,h,a:mk('circle',{fill:W,opacity:.5},h),b:mk('circle',{fill:W},h)})}
const gR=mk('g',{},svg),rg=[];for(let i=0;i<16;i++)rg.push(mk('circle',{fill:'none',opacity:0},gR));
for(let i=0;i<2;i++)probe.push(mk('circle',{fill:W,stroke:R,opacity:0},svg));
stage.appendChild(svg);

/* ---------- 예상 위치를 나타내는 차량 윤곽: 별도 층 ---------- */
/* 차량 윤곽, 그 위의 캐시 표지, 거기서 떠오르는 응답 표시는 한 층에 있고 층 전체가 transform으로 움직인다.
   그림 좌표 (338,500)의 162×112 영역을 두 배 크기 상자에 그리고 scale(.5)로 되돌린다:
   층이 두 배 해상도로 그려져, 화소 사이 위치로 움직이거나 기울어도 윤곽이 뭉개졌다 선명해졌다 하지 않는다.
   층의 원래 자리는 그림 속 차량 위치이고, 이동량은 경로 위 그 지점(M.PJ)에서 잰다. 회전 중심은 두 바퀴 사이 (427,590). */
const AX=M.PJ[0],AY=M.PJ[1];
const car=document.createElement('div');car.className='f1car';car.setAttribute('aria-hidden','true');
const cs=mk('svg',{viewBox:'338 500 162 112',focusable:'false'},car);
const BODY='M363.8,544L375.6,539.6L381,536.5L410,535L427.5,542.8L450,553.4L465,555.9L477.5,558.4L483.8,561.5L485.6,572L482,580L478,584L452.5,589L400,592L371,594L351.3,586.5L348.8,579L352.5,561.5L355,552.8L358.8,546.5Z';
mk('path',{d:BODY,fill:'none',stroke:W,'stroke-width':9,'stroke-linejoin':'round',opacity:.95},cs);
const cTint=[mk('path',{d:BODY,fill:W,'fill-opacity':.8,stroke:G,'stroke-width':3.4,'stroke-linejoin':'round','stroke-dasharray':'8 5'},cs),
 mk('path',{d:'M366,549L371,545.5L424,544.5L446,555L446,560L364,563Z',fill:G,'fill-opacity':.32},cs),
 mk('circle',{cx:386.9,cy:590.9,r:11.5,fill:G,stroke:W,'stroke-width':2.5},cs),
 mk('circle',{cx:466.3,cy:585.3,r:11,fill:G,stroke:W,'stroke-width':2.5},cs)];
const gCb=mk('g',{transform:'translate(474,522)',opacity:0},cs);
mk('circle',{r:15,fill:W,stroke:N,'stroke-width':2.6},gCb);
mk('path',{d:'M-7,-4.5A7,3 0 0 0 7,-4.5A7,3 0 0 0 -7,-4.5V5A7,3 0 0 0 7,5V-4.5M-7,0.3A7,3 0 0 0 7,0.3',fill:'none',stroke:N,'stroke-width':2,'stroke-linejoin':'round'},gCb);
const okr=mk('circle',{cx:474,cy:522,fill:'none',stroke:B,opacity:0},cs);
const ok=[];for(let i=0;i<3;i++){const g=mk('g',{opacity:0},cs);mk('circle',{r:15,fill:G,stroke:W,'stroke-width':3},g);
 mk('path',{d:'M-7,0.5L-2.2,5.2L7,-5',fill:'none',stroke:W,'stroke-width':3.6,'stroke-linecap':'round','stroke-linejoin':'round'},g);ok.push(g)}
stage.appendChild(car);
/* 이동량은 화면 px로 쓴다. % 이동은 상자 크기에 기대므로 브라우저에 따라 합성 단계로 넘어가지 않을 수 있다. q = 화면 px / 그림 px */
const tf=(c,q)=>`translate(${((c.x-AX)*q).toFixed(3)}px,${((c.y-AY)*q).toFixed(3)}px) rotate(${c.a.toFixed(3)}deg) scale(.5)`;
/* 한 바퀴 전체의 표본. 보이는 동안은 1/60초 간격으로 찍고, 그 사이는 브라우저가 화면 주사율에 맞춰 이어 준다. */
const SMP=[];{const spans=[[5.35,12.35],[18.7,25]];
 SMP.push([0,M.car(spans[0][0]+1e-6),0]);
 spans.forEach(([a,b],j)=>{const m=Math.round((b-a)*60);let c;
  for(let i=0;i<=m;i++){const t=a+(b-a)*i/m;c=M.car(cl(t,a+1e-6,b-1e-6));SMP.push([t,c,c.o])}
  if(!j){SMP.push([b+.02,c,0]);SMP.push([spans[1][0]-.02,M.car(spans[1][0]+1e-6),0])}else SMP.push([DUR,c,0])})}
let anim=null,KQ=0;
/* 그림 크기가 바뀌면 그 크기에 맞는 키프레임으로 애니메이션을 새로 건다. 재생 시각과 재생 상태는 그대로 잇는다. */
function mount(q){KQ=q;if(!car.animate)return;
 const kf=SMP.map(([t,c,o])=>({offset:+(t/DUR).toFixed(6),transform:tf(c,q),opacity:+o.toFixed(3)}));
 try{const t=anim?anim.currentTime:T*1000,run=!!anim&&anim.playState==='running';if(anim)anim.cancel();
  anim=car.animate(kf,{duration:DUR*1000,iterations:Infinity});anim.currentTime=t||0;if(!run)anim.pause()}
 catch(e){try{if(anim)anim.cancel()}catch(_){}anim=null}}
const mix=(m)=>'rgb('+Math.round(17+158*m)+','+Math.round(110-68*m)+','+Math.round(85-15*m)+')';

/* ---------- 한 시점 그리기 (차량 윤곽 층을 뺀 나머지) ---------- */
let U=1,np=0,nr=0;
function ring(x,y,p,c,r0,r1){if(p<=0||p>=1||nr>=rg.length)return;const e=rg[nr++];A(e,'cx',x.toFixed(1));A(e,'cy',y.toFixed(1));A(e,'r',(lerp(r0,r1,sm(p))*U).toFixed(1));
 A(e,'stroke',c);A(e,'stroke-width',(3.2*U*(1-.5*p)).toFixed(2));O(e,.95*(1-p))}
function stream(p,c,ta,tb,per,v,t,end){for(let e=ta;e<=tb+1e-6;e+=per){const s=(t-e)*v;
  if(s>=0&&s<=p.len&&np<pk.length){const q=p.at(s),k=pk[np++];A(k.h,'transform',`translate(${q[0].toFixed(2)},${q[1].toFixed(2)})`);
   A(k.tl,'d',p.sub(s-46*U,s));A(k.tl,'stroke-width',Math.min(4.6*U,7.5).toFixed(1));A(k.tl,'stroke',c===G?'#c9f2de':'#d3e9f8');
   A(k.a,'r',(12*U).toFixed(1));A(k.b,'r',(6.2*U).toFixed(1));A(k.b,'stroke',c);A(k.b,'stroke-width',(3*U).toFixed(1));
   O(k.g,Math.min(1,s/24,(p.len-s)/14+.25))}
  ring(end[0],end[1],(t-e-p.len/v)/.6,c,8,24)}}
function hl(k,o,t){const h=H[k];O(h.g,o*(.72+.28*Math.sin(t*5.2)));A(h.a,'stroke-width',(11*U).toFixed(1));A(h.b,'stroke-width',(3.6*U).toFixed(1))}
function render(t){
 np=0;nr=0;
 const c=M.car(t);let gl=0,glE=s0,ab=0;
 const hv={con:0,t0:0,out:0,t1:0,rec:0,los:0,cac:0};
 /* 1 연결 */
 stream(pR,G,.3,2.7,.6,300,t,ROOF);stream(pU,B,.7,3.7,.6,300,t,ROOF);
 hv.con=env(t,.5,5,.4);
 /* 2 단절 예측 */
 if(t>=5.2&&t<12.9){
  if(c){glE=cl(c.s,s0,s1);hv.out=u01(c.s,s0,s0+60);hv.rec=u01(c.s,s1+20,s1+70)*(1-u01(t,12.05,12.45));
   hv.t0=cl(1-Math.abs(c.s-(s0+45))/120,0,1);hv.t1=cl(1-Math.abs(c.s-(s1+45))/120,0,1)}else if(t>=12.3){glE=s1;hv.out=1}
  gl=.3*(1-.45*u01(t,12.4,12.9));hv.out*=1-u01(t,12.45,12.85);
  const pp=u01(t,TB-.5,TB+.05);
  [[pLos,0],[pSt,1]].forEach(([p,i])=>{const q=p.at(p.len*sm5(pp)),e=probe[i];A(e,'cx',q[0].toFixed(1));A(e,'cy',q[1].toFixed(1));
   A(e,'r',((i?5:6.5)*U).toFixed(1));A(e,'stroke-width',((i?2.4:3)*U).toFixed(1));O(e,env(t,TB-.55,TB+.15,.08))});
  xm.forEach((m,i)=>{const p=u01(t,TB+.05,TB+.9);A(m.g,'transform',`translate(${m.x},${m.y}) scale(${((1+.5*Math.sin(Math.PI*u01(p,0,.5)))*Math.min(U,1.3)).toFixed(3)})`);O(m.g,env(t,TB+.02,TB+1.3,.12));
   ring(m.x,m.y,(t-TB-.05)/.75,R,i?8:11,i?24:36);ring(m.x,m.y,(t-TB-.35)/.75,R,i?8:11,i?24:36)});
  ring(1147,590.5,(t-TB+.25)/.7,R,13,34);
  hv.los=env(t,TB,TB+1.6,.3);
 }else{probe.forEach(e=>O(e,0));xm.forEach(m=>O(m.g,0))}
 /* 3 사전 배치 */
 if(t>=12.9&&t<18.5){gl=.3*(.55-.2*u01(t,12.9,13.5));glE=s1;
  stream(pRC,G,13.1,15.5,.4,420,t,CBX);stream(pUC,B,13.3,16.1,.4,420,t,CBX);
  hv.cac=env(t,14.3,18.4,.4);hv.t0=.75*env(t,13.2,17.7,.5)}
 /* 4 단절 중 응답 */
 if(t>=18.5&&t<25.3){
  gl=.3*(.35+.65*u01(t,18.5,19))*(1-u01(t,24.2,25));glE=s1;
  if(c){hv.out=.85*sm(u01(c.s,s0-30,s0+30))*(1-sm(u01(c.s,s1-10,s1+50)));hv.rec=sm(u01(c.s,s1,s1+40))*(1-u01(t,24.5,25));
   hv.t0=cl(1-Math.abs(c.s-s0)/90,0,1);hv.t1=cl(1-Math.abs(c.s-(s1+10))/90,0,1);
   ring(1309,576.5,(c.s-s1)/95,G,12,34)}
 }
 /* 응답 표시: 차량 윤곽 층 안에서 캐시 표지 위로 떠오른다(차와 한 몸으로 움직이고, 화면에서는 똑바로 선다) */
 let rp=0;
 RESP.forEach((tr,i)=>{const p=(t-tr)/1.25,e=ok[i];
  if(c&&p>0&&p<1){const a=c.a*Math.PI/180,h=(34+30*sm(u01(p,0,.6)))*Math.min(U,1.8),sc=(p<.16?sm(p/.16)*1.18:1.18-.18*u01(p,.16,.3))*U;
   A(e,'transform',`translate(${(474-h*Math.sin(a)).toFixed(2)},${(522-h*Math.cos(a)).toFixed(2)}) rotate(${(-c.a).toFixed(2)}) scale(${sc.toFixed(3)})`);O(e,1-u01(p,.72,1));
   hv.cac=Math.max(hv.cac,1-u01(p,.1,.8));if(p<.5)rp=p/.5}else O(e,0)});
 if(rp>0){A(okr,'r',(lerp(15,32,sm(rp))*U).toFixed(1));A(okr,'stroke-width',(3.2*U*(1-.5*rp)).toFixed(2));O(okr,.95*(1-rp))}else O(okr,0);
 /* 차량 윤곽의 색(구간 경계에서 초록과 빨강 사이를 잇는다)과 캐시 표지: 값이 바뀐 프레임에만 다시 그려진다 */
 if(c){const col=mix(sm(u01(c.s,s0-16,s0+16))*(1-sm(u01(c.s,s1-16,s1+16))));
  A(cTint[0],'stroke',col);A(cTint[1],'fill',col);A(cTint[2],'fill',col);A(cTint[3],'fill',col);
  O(gCb,t>=18.5?1-sm(u01(c.s,s1+20,s1+60)):0)}
 if(!anim){if(c){car.style.transform=tf(c,KQ);car.style.opacity=c.o.toFixed(3)}else car.style.opacity='0'}
 /* UAV 부재: 예상 위치가 단절 구간 안에 있는 동안 */
 if(c)ab=c.o*sm(u01(c.s,s0-40,s0+15))*(1-sm(u01(c.s,s1-15,s1+40)));
 O(veil,.8*ab);O(und,ab);A(und,'stroke-width',(3.6*U).toFixed(1));A(und,'stroke-dasharray',`${(351*Math.min(1,ab*1.6)).toFixed(0)} 400`);
 for(const k in hv)hl(k,hv[k],t);
 /* 단절 구간 강조: 차량 윤곽이 지나간 데까지 */
 if(gl>.004&&glE-s0>1){A(glow,'stroke-dasharray',`${(glE-s0).toFixed(1)} ${(GLEN+50).toFixed(0)}`);A(glow,'stroke-width',(27*Math.min(U,1.7)).toFixed(1));O(glow,gl)}else O(glow,0);
 /* 캐시 채움 */
 const fo=1-u01(t,25,25.6);
 [14.75,15.85,16.95].forEach((tf2,i)=>O(tier[i],t<12.9?0:.72*u01(t,tf2,tf2+.35)*fo));
 const bp=u01(t,17.55,17.9),bs=(bp<.6?sm(bp/.6)*1.2:1.2-.2*u01(bp,.6,1))*(1+.18*Math.max(0,...RESP.map(tr=>{const p=(t-tr)/.5;return p>0&&p<1?Math.sin(Math.PI*p):0})))*Math.min(U,1.8);
 A(badge,'transform',`translate(664,700) scale(${Math.max(.01,bs).toFixed(3)})`);O(badge,t<17.55?0:fo);
 while(np<pk.length)O(pk[np++].g,0);while(nr<rg.length)O(rg[nr++],0);
}

/* ---------- 조작 막대와 장면 설명 ---------- */
const bar=document.createElement('div');bar.className='f1bar';
const pp=document.createElement('button');pp.type='button';pp.className='plain f1pp';
const steps=document.createElement('ol');steps.className='f1steps';
const cap=document.createElement('p');cap.className='f1cap';cap.setAttribute('aria-hidden','true');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let T=0,playing=false,want=!still,seen=false,last=0,cur=-1,loaded=false;
/* 시계: 차량 윤곽의 애니메이션 시각을 기준으로 삼아 나머지를 맞춘다 */
const now=()=>anim?(((anim.currentTime||0)/1000)%DUR+DUR)%DUR:T;
const seek=t=>{T=((t%DUR)+DUR)%DUR;if(anim)anim.currentTime=T*1000;draw()};
const chips=SC.map((s,i)=>{const li=document.createElement('li'),b=document.createElement('button');b.type='button';
 b.innerHTML=`<b>${i+1}</b><span>${s.n}</span><i></i>`;b.setAttribute('aria-label',`장면 ${i+1} ${s.n}: ${s.cap}`);
 b.addEventListener('click',()=>{seek(playing?s.t0+.001:s.key);last=performance.now()});li.appendChild(b);steps.appendChild(li);return{li,b,bar:b.querySelector('i')}});
bar.appendChild(pp);bar.appendChild(steps);ui.appendChild(bar);ui.appendChild(cap);
function draw(){render(T);let i=SC.findIndex(s=>T>=s.t0&&T<s.t1);if(i<0)i=SC.length-1;
 if(i!==cur){cur=i;cap.textContent=SC[i].cap;chips.forEach((c,j)=>{c.li.classList.toggle('on',j===i);if(j===i)c.b.setAttribute('aria-current','true');else c.b.removeAttribute('aria-current')})}
 chips.forEach((c,j)=>{const w=(j===i?u01(T,SC[i].t0,SC[i].t1):0).toFixed(3);if(c.w!==w){c.w=w;c.bar.style.transform='scaleX('+w+')'}})}
function tick(t){if(!playing)return;if(anim)T=now();else{T=(T+Math.min(.1,(t-last)/1000))%DUR;last=t}draw();requestAnimationFrame(tick)}
function sync(){const run=want&&seen&&loaded&&!document.hidden;svg.style.display=car.style.display=loaded?'':'none';ui.hidden=!loaded;
 if(run&&!playing){playing=true;last=performance.now();if(anim){anim.currentTime=T*1000;anim.play()}requestAnimationFrame(tick)}
 else if(!run&&playing){playing=false;if(anim){T=now();anim.pause()}}
 pp.innerHTML=want?'<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 3.5h3.4v13H5zM11.6 3.5H15v13h-3.4z" fill="currentColor"/></svg>':'<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5.5 3.2v13.6L16.5 10z" fill="currentColor"/></svg>';
 pp.setAttribute('aria-label',want?'그림 재생 멈춤':'그림 재생')}
pp.addEventListener('click',()=>{want=!want;sync()});
document.addEventListener('visibilitychange',sync);
if('IntersectionObserver'in window)new IntersectionObserver(e=>{seen=e[e.length-1].isIntersecting;sync()},{threshold:.5}).observe(stage);else seen=true;
const fit=()=>{const w=stage.getBoundingClientRect().width||stage.clientWidth||1120;U=cl(1800/w/1.6,1,2.3);
 const q=w/1800;if(Math.abs(q-KQ)>1e-6)mount(q);if(!playing)draw()};
if('ResizeObserver'in window)new ResizeObserver(fit).observe(stage);else addEventListener('resize',fit);
/* 바탕 그림이 뜬 뒤에만 움직임과 조작 막대를 보인다. 그림을 못 불러오면 아무것도 얹지 않는다. */
const got=()=>{loaded=pic.naturalWidth>0;fit();sync()};
pic.addEventListener('load',got);pic.addEventListener('error',got);
loaded=pic.complete&&pic.naturalWidth>0;
if(still)seek(SC[0].key);
fit();draw();sync();
window.VAPR_FIG1D={SC,DUR,M,seek,play:()=>{want=true;sync()},pause:()=>{want=false;sync()},get T(){return playing?now():T},get playing(){return playing},get loaded(){return loaded},get anim(){return anim}};
})();
