/* ================= LIVE WEATHER SCENE =================
   One canvas behind the clock. Each condition below is a list of ingredients:
   cloud = how much sky is covered (0-1), dark = how stormy the colors get (0-1),
   wind = 0-1, rain / snow = number of drops / flakes, fog = 0-1, bolt = seconds between lightning. */
import { HomeDate as Date } from './zone.js';   // dates and times in the home's time zone
import { LAND_COLORS, festivalScenes } from './festivals.js';   // the rest of the holiday scenes
export const COND={
  clear:{n:'Clear',ic:'sun',cloud:0,dark:0,wind:.12},
  partly:{n:'Partly cloudy',ic:'cloud',cloud:.35,dark:0,wind:.2},
  cloudy:{n:'Cloudy',ic:'gray',cloud:.9,dark:.3,wind:.25},
  fog:{n:'Fog',ic:'fog',cloud:.3,dark:.2,wind:.05,fog:1},
  wind:{n:'Windy',ic:'wind',cloud:.5,dark:.12,wind:.62},
  rain:{n:'Rain',ic:'rain',cloud:1,dark:.6,wind:.3,rain:170},
  storm:{n:'Thunderstorm',ic:'storm',cloud:1,dark:.88,wind:.6,rain:300,bolt:4.500},
  snow:{n:'Snow',ic:'snow',cloud:.95,dark:.28,wind:.22,snow:240},
  tornado:{n:'Tornado',ic:'tornado',cloud:1,dark:.95,green:1,wind:.8,rain:120,bolt:5,funnel:1},
  hurricane:{n:'Hurricane',ic:'hurricane',cloud:1,dark:1,wind:1,rain:480,bolt:6,spiral:1}};


/* Natural land colors for each biome: far, middle, near, and the color of its plants.
   To add a biome: add a line here, a name in OPT.scene in wall.js, and a drawing in BIOME below. */
const LAND={
  desert:['#d0805a','#e6b071','#cf8f55','#3e7350'],
  forest:['#86ad98','#4c8566','#2f654b','#1f4a38'],
  prairie:['#a9bd7c','#dcb95c','#c79a3c','#a87a2a'],
  bayou:['#86a58e','#5a8478','#3f6b69','#2c4a3c'],
  polar:['#c4dcea','#7fb4d0','#4f91b5','#f4fafc'],
  jungle:['#79b795','#3f9468','#27754f','#17533a'],
  // Holiday scenes. These only appear on their holiday, while holiday themes are on.
  july4:['#93b89c','#5f9a6b','#3b7f96','#2f5f45'],newyear:['#6476a6','#3a4b7c','#2a568f','#1a2950'],halloween:['#77679a','#54456f','#3b2f57','#1c1429'],
  christmas:['#d5e5ee','#eef5f9','#dfebf2','#1f5a3f'],thanksgiving:['#d0a95f','#c4813c','#a9642c','#7a3d1c'],easter:['#a9d6a4','#86c47c','#6bb066','#3f8a4c'],
  valentine:['#ebbccd','#dc90ac','#c56a8e','#8f3a5e'],patrick:['#95d38f','#57ad62','#388f4c','#1d6a38'],memorial:['#9dbf9a','#6fa56f','#4f8a58','#2d5f3c'],veterans:['#9dbf9a','#6fa56f','#4f8a58','#2d5f3c'],
  juneteenth:['#b3cb98','#7fa860','#5f8f4c','#3a6634'],lunar:['#d09a94','#a85a52','#8c3a34','#5e1f1f'],eid:['#a0c8b8','#5f9d8a','#3f7f70','#1f4f47'],hanukkah:['#afc4e0','#7c9bc6','#5a7db0','#2f4f80'],...LAND_COLORS};

/* Starts the animation on a canvas.
   el = {canvas, wall, clock, flash}. now_() returns {cond, phase, fx, scene, paused}, and if known
   mph (real wind speed), season (what the plants are doing, from season.py), moon (from moon.js)
   and south (true below the equator, where the moon is seen the other way up). */
export function createScene(el,now_){
const cv=el.canvas,cx=cv.getContext('2d'),still=matchMedia('(prefers-reduced-motion:reduce)');
/* Small color and random helpers */
const rgb=h=>{const n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255]};
const mix=(a,b,k)=>{const p=rgb(a),q=rgb(b);return'#'+p.map((v,i)=>Math.round(v+(q[i]-v)*k).toString(16).padStart(2,'0')).join('')};
const lum=h=>{const c=rgb(h);return(c[0]*.3+c[1]*.59+c[2]*.11)/255};
const R=Array.from({length:2600},(_,i)=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x)});   // fixed random numbers
let P={},W=410,air=0,bolt=null,nextBolt=2,puff={};
const H=900;

/* air adds up the wind over time, so anything it moves speeds up and slows down but never goes backward */
const gustAt=t=>P.c.wind*(.86+.14*Math.sin(t*.9)*Math.sin(t*.37));
/* Turns a real wind speed into the 0 to 1 used here: 10 mph moves the leaves, 30 bends trees */
const strength=mph=>{const k=[[0,.03],[5,.1],[10,.18],[20,.4],[30,.6],[45,.8],[75,1]];for(let i=1;i<k.length;i++)if(mph<=k[i][0]){const[a,x]=k[i-1],[b,y]=k[i];return x+(y-x)*(mph-a)/(b-a)}return 1};
const SUMMER={leaf:1,turn:0,young:0,bloom:0,grass:1,cold:.3,bugs:true};   // used when seasons are off
/* Work out the colors once per change, not on every frame */
const palette=()=>{
  const c={...COND[now_().cond]||COND.partly},mph=now_().mph,real=mph==null?c.wind:strength(mph);
  c.wind=c.bolt||c.spiral?Math.max(c.wind,real):c===COND.wind||now_().cond==='wind'?Math.max(.5,real):real;   // storms are never calmer than they look
  const ph=now_().phase,g=getComputedStyle(el.wall),v=n=>g.getPropertyValue(n).trim();
  const sky={day:['#4fb0dc','#d9f1f2'],sunset:['#54417f','#ffa168'],night:['#071224','#2b4768']}[ph];
  const st=ph==='night'?['#05080f','#1b2836']:c.green?['#1d2b28','#8a9a5c']:c.spiral?['#141c26','#66747a']:c.dark>.5?['#26323e','#7d8d96']:['#8d9ba4','#d3dade'];
  const k=c.dark>.5?.7+c.dark*.3:c.dark*2.3;
  const s1=mix(sky[0],st[0],Math.min(1,k)),s2=mix(sky[1],st[1],Math.min(1,k));
  const land=(h,f)=>mix(mix(h,s2,f),ph==='night'?'#0a121c':'#1e2a30',ph==='night'?.45:c.dark*.55);
  P={c,ph,s1,s2,a:land(v('--h1'),.25),b:land(v('--h2'),0),g:v('--gr'),ac:v('--ac'),light:lum(s1)>.52};
  P.sc=now_().scene;P.moon=now_().moon||{lit:1,waxing:true};P.south=!!now_().south;P.y=now_().season||SUMMER;tints.clear();P.n=(LAND[P.sc]||[]).map((h,i)=>land(mix(h,v('--h2'),.14),i?0:.22));      // biome colors, with a hint of the chosen theme
  // Soft cloud pictures, drawn once and reused
  const base=ph==='night'?mix('#3a4a5c','#10161e',c.dark):ph==='sunset'?mix('#ffd0b0','#3a3a48',Math.min(1,c.dark*1.150)):mix('#ffffff',c.green?'#36443c':'#36434e',c.dark);
  const mk=col=>{const o=document.createElement('canvas');o.width=260;o.height=170;const q=o.getContext('2d');
    for(let i=0;i<15;i++){const x=50+R[i]*160,y=92-Math.sin((x-50)/160*3.140)*34+R[i+20]*22,r=26+R[i+40]*26,G=q.createRadialGradient(x-r*.2,y-r*.35,r*.1,x,y,r);G.addColorStop(0,col[0]);G.addColorStop(.6,col[1]);G.addColorStop(1,col[1]+'00');q.fillStyle=G;q.beginPath();q.arc(x,y,r,0,7);q.fill()}return o};
  puff={a:mk([mix(base,'#ffffff',.18),base]),b:mk([base,mix(base,'#0a0f16',c.dark>.5?.32:.07)]),l:mk(['#b3c2c7','#77888f']),f:mk([mix(base,'#ffffff',.6),mix(base,'#ffffff',.42)])};
  el.clock.style.color=P.light?'#07303b':'#fff';el.clock.style.textShadow=P.light?'none':'0 2px 14px rgba(0,0,0,.45)';
};

/* ---- Pieces of the picture ---- */
const ridge=(col,y0,amp,len,ph=0,t=0)=>{cx.fillStyle=col;cx.beginPath();cx.moveTo(0,H);for(let x=0;x<=W+12;x+=12)cx.lineTo(x,y0+Math.sin(x/len+ph+t)*amp+Math.sin(x/len*2.300+ph*2-t*1.400)*amp*.35);cx.lineTo(W,H);cx.fill()};
const ry=(x,y0,amp,len,ph=0)=>y0+Math.sin(x/len+ph)*amp+Math.sin(x/len*2.300+ph*2)*amp*.35;
const clouds=(t,c)=>{
  const w=W/410,n=Math.round(c.cloud*(c.dark>.5?20:9)*Math.max(1,w*.72)),go=t*8+air*170;
  for(let i=0;i<n;i++){const s=(c.dark>.5?1.300:.75)+R[i+60]*.8,wide=W+520,x=(R[i+90]*wide+go*(.5+R[i+120]*.8))%wide-300,y=c.dark>.5?R[i+150]*250-90:150+R[i+150]*190;
    cx.globalAlpha=.92;cx.drawImage(i%3?puff.a:puff.b,x,y,260*s,170*s)}cx.globalAlpha=1};
const spiral=t=>{ // The hurricane's turning cloud bands with a glowing eye
  const ex=W>900?W*.62:W*.62,ey=W>900?300:392,m=W>900?1:.62;
  const G=cx.createRadialGradient(ex,ey,4,ex,ey,330*m);G.addColorStop(0,'#dfe9ea');G.addColorStop(.16,'#93a3a8');G.addColorStop(1,'#93a3a800');cx.fillStyle=G;cx.fillRect(0,0,W,620);
  // Three arms. Each has a pale leading edge with a dark, heavy band behind it.
  for(let k=26;k>1;k--)for(let a=0;a<3;a++)for(const q of[1,0]){const r=(46+k*k*.9+k*9)*m,an=k*.27+a*2.094+(q?.42:0)-t*(.8/(1+k*.06)),z=(.2+k*.034)*m;
    cx.globalAlpha=q?.95:.8;cx.drawImage(q?puff.b:puff.l,ex+Math.cos(an)*r-130*z,ey+Math.sin(an)*r*.4-85*z,260*z,170*z)}
  // The calm, bright eye
  const E=cx.createRadialGradient(ex,ey,2,ex,ey,62*m);E.addColorStop(0,'#f4fbfa');E.addColorStop(.45,'#c9d8da');E.addColorStop(1,'#c9d8da00');cx.save();cx.translate(ex,ey);cx.scale(1.300,.6);cx.translate(-ex,-ey);cx.globalAlpha=1;cx.fillStyle=E;cx.fillRect(ex-70,ey-70,140,140);cx.restore();cx.globalAlpha=1};
const palm=(x,y,h,w,t,col)=>{const b=(w*w*1.050+Math.sin((t*1+air*5)+x)*(.03+w*.09))*h,tx=x+b,ty=y-h+Math.abs(b)*.42;
  cx.strokeStyle=col;cx.lineCap='round';cx.lineWidth=h*.055;cx.beginPath();cx.moveTo(x,y+12);cx.quadraticCurveTo(x+b*.15,y-h*.62,tx,ty);cx.stroke();
  cx.lineWidth=h*.045;for(let i=0;i<9;i++){let a=-3.050+i*.365+Math.sin((t*2+air*9)+i)*.06*(1+w*2);a=a*(1-w*.78)+(.02+(i-4)*.1)*w*.78;const L=h*(.44+R[i]*.12);cx.beginPath();cx.moveTo(tx,ty);cx.quadraticCurveTo(tx+Math.cos(a)*L*.6,ty+Math.sin(a)*L*.6-6,tx+Math.cos(a)*L,ty+Math.sin(a)*L+h*.2*(1-w));cx.stroke()}};
/* How far the top of an evergreen leans in the wind. It bends in a curve, so a point k of the way up (0 to 1) moves by lean*k*k.
   Anything that hangs on the tree must move the same way, or it is left behind in the air. */
const pineLean=(x,h,w,t)=>(w*w*.5+Math.sin((t*1+air*6)+x)*(.015+w*.05))*h;
const pine=(x,y,h,w,t,col)=>{const b=pineLean(x,h,w,t);cx.fillStyle=col;cx.beginPath();cx.moveTo(x-h*.04,y-h*.13);cx.lineTo(x-h*.04,y+10);cx.lineTo(x+h*.04,y+10);cx.lineTo(x+h*.04,y-h*.13);for(const[k,q]of[[.18,.27],[.45,.2],[.7,.13]]){cx.lineTo(x+h*q+b*k*k,y-h*(k-.03));cx.lineTo(x+h*q*.45+b*(k+.2)**2,y-h*(k+.2))}cx.lineTo(x+b,y-h);for(const[k,q]of[[.7,.13],[.45,.2],[.18,.27]]){cx.lineTo(x-h*q*.45+b*(k+.2)**2,y-h*(k+.2));cx.lineTo(x-h*q+b*k*k,y-h*(k-.03))}cx.fill()};
/* ---- Plants, buildings and creatures for the biomes. w is the wind, 0 to 1 ---- */
const shade=(h,k)=>mix(h,'#08181a',k), snowy=(h,k)=>COND[now_().cond]?.snow?mix(h,'#ffffff',k):h;
const dot=(x,y,a,b=a)=>{cx.moveTo(x+a,y);cx.ellipse(x,y,a,b,0,0,7)};
const cactus=(x,y,h,w,t,col)=>{const b=(w*w*.12+Math.sin((t*1+air*5)+x)*w*.03)*h;cx.strokeStyle=col;cx.lineCap='round';cx.lineJoin='round';
  cx.lineWidth=h*.17;cx.beginPath();cx.moveTo(x,y+12);cx.quadraticCurveTo(x,y-h*.5,x+b,y-h);cx.stroke();
  cx.lineWidth=h*.115;cx.beginPath();cx.moveTo(x,y-h*.34);cx.lineTo(x-h*.2,y-h*.36);cx.quadraticCurveTo(x-h*.27,y-h*.38,x-h*.26+b*.6,y-h*.72);cx.moveTo(x,y-h*.48);cx.lineTo(x+h*.17,y-h*.5);cx.quadraticCurveTo(x+h*.25,y-h*.52,x+h*.25+b*.8,y-h*.84);cx.stroke()};
const oak=(x,y,h,w,t,col,trunk)=>{const b=(w*w*.35+Math.sin((t*1+air*6)+x)*(.015+w*.05))*h;cx.strokeStyle=trunk;cx.lineCap='round';cx.lineWidth=h*.09;cx.beginPath();cx.moveTo(x,y+10);cx.quadraticCurveTo(x,y-h*.3,x+b*.6,y-h*.55);cx.stroke();
  cx.fillStyle=col;cx.beginPath();for(const[a,q,r]of[[-.2,.52,.2],[.2,.54,.2],[-.1,.74,.21],[.13,.75,.19],[0,.6,.24]])dot(x+a*h+b*q*1.300,y-q*h,r*h*(1+w*.12),r*h*(1-w*.12));cx.fill()};
/* A leafy tree that follows the season: bare, in blossom, freshly green, green, or in autumn color.
   i makes each tree a little earlier or later than its neighbors. */
const tints=new Map(),tint=(a,b,k)=>{const q=a+b+(k*20|0);let v=tints.get(q);if(!v)tints.set(q,v=mix(a,b,(k*20|0)/20));return v};
const AUTUMN=['#d9982b','#cf5f28','#b23a2c','#c98a2a','#a8562a'];
const early=(v,i,s)=>Math.max(0,Math.min(1,v>0&&v<1?v+(R[i%900+40]-.5)*s:v));
const branches=(x,y,h,b,col)=>{cx.strokeStyle=col;cx.lineCap='round';cx.lineWidth=h*.028;cx.beginPath();for(const[q,dx,dy]of[[.36,-.25,.2],[.4,.24,.2],[.5,-.17,.27],[.54,.18,.27],[.55,0,.36]]){const px=x+b*q,py=y-h*q;cx.moveTo(px,py);cx.quadraticCurveTo(px+dx*h*.55,py-dy*h*.4,px+dx*h+b*.5,py-dy*h);cx.moveTo(px+dx*h*.5,py-dy*h*.42);cx.lineTo(px+dx*h*.62+b*.4,py-dy*h*1.150)}cx.stroke()};
const tree=(x,y,h,w,t,green,trunk,i)=>{
  const s=P.y,lf=early(s.leaf,i,.35),tn=early(s.turn,i+7,.5),pink=s.bloom>.05&&P.sc!=='peaks'&&R[i%900+3]>.5,b=(w*w*.35+Math.sin((t*1+air*6)+x)*(.015+w*.05))*h;
  cx.strokeStyle=trunk;cx.lineCap='round';cx.lineWidth=h*.075;cx.beginPath();cx.moveTo(x,y+10);cx.quadraticCurveTo(x,y-h*.3,x+b*.6,y-h*.55);cx.stroke();
  if(lf<.8)branches(x,y,h,b,trunk);
  const z=pink?Math.max(lf,s.bloom*.85):lf;if(z<.06)return;
  let col=tint(green,'#a4cf52',s.young*.5);col=tint(col,paintIn(AUTUMN[i%5],P.c),tn);if(pink)col=tint(col,paintIn(i%2?'#f3a6c4':'#fbe6ee',P.c),s.bloom);
  const r0=.45+.55*Math.sqrt(z);cx.fillStyle=snowy(col,.3);cx.globalAlpha=z<.5?.85:1;cx.beginPath();for(const[a,q,r]of[[-.2,.52,.2],[.2,.54,.2],[-.1,.74,.21],[.13,.75,.19],[0,.6,.24]])dot(x+a*h+b*q*1.300,y-q*h,r*h*r0*(1+w*.12),r*h*r0*(1-w*.12));cx.fill();cx.globalAlpha=1};
/* Leaves drift down only while the trees are really dropping them */
const leaffall=(t,big,w,c)=>{const s=P.y,k=s.turn>.4?Math.min(1,s.leaf*(1-s.leaf)*5+(s.turn>.8&&s.leaf>.1?.3:0)):0;if(k>.05&&!c.snow)falling(t,Math.round((big?34:12)*k),w,AUTUMN.map(q=>paintIn(q,c)),()=>cx.ellipse(0,0,7,4,0,0,7))};
/* Grass is tan while it is dormant */
const dormant=(col,k=.6)=>tint(col,paintIn('#b7a06c',P.c),(1-P.y.grass)*k);
const cypress=(x,y,h,w,t,col,leaf,moss)=>{const full=P.y.leaf;leaf=tint(tint(leaf,'#8fbf58',P.y.young*.4),paintIn('#b5622a',P.c),P.y.turn);const b=(w*w*.3+Math.sin((t*1+air*4)+x)*(.008+w*.03))*h;cx.fillStyle=col;cx.beginPath();cx.moveTo(x-h*.13,y+8);cx.quadraticCurveTo(x-h*.035,y-h*.08,x-h*.028+b*.5,y-h*.5);cx.lineTo(x+b,y-h*.93);cx.lineTo(x+h*.028+b*.5,y-h*.5);cx.quadraticCurveTo(x+h*.035,y-h*.08,x+h*.13,y+8);cx.fill();
  const pads=[[-.17,.6,.19],[.18,.68,.18],[-.1,.8,.18],[.08,.92,.17]];
  cx.strokeStyle=moss;cx.lineWidth=h*.016;cx.beginPath();for(const[a,q,r]of pads)for(let i=-2;i<3;i++){const mx=x+a*h+b*q+i*r*h*.36,my=y-q*h,L=h*(.12+R[(i+3)*7+(q*10|0)]*.13),s=(Math.sin((t*1.200+air*5)+i+x)*(.12+w*.3)+w*w*1.400)*L;cx.moveTo(mx,my);cx.quadraticCurveTo(mx+s*.3,my+L*.6,mx+s,my+L*(1-w*.45))}cx.stroke();
  // Bald cypress drops its needles in winter. The moss stays.
  if(full<.8){cx.strokeStyle=col;cx.lineWidth=h*.022;cx.beginPath();for(const[a,q,r]of pads)for(const k of[-1,0,1]){cx.moveTo(x+b*q*.8,y-q*h+h*.07);cx.lineTo(x+(a+k*r*.7)*h+b*q,y-q*h-h*.02*(k?0:2))}cx.stroke()}
  if(full>.06){const k=.4+.6*Math.sqrt(full);cx.fillStyle=leaf;cx.beginPath();for(const[a,q,r]of pads)dot(x+a*h+b*q,y-q*h,r*h*k,r*h*.34*k);cx.fill()}};
const fern=(x,y,h,w,t,col,n=7)=>{cx.fillStyle=col;for(let i=0;i<n;i++){const a=-Math.PI/2+(i-(n-1)/2)*.36+Math.sin((t*1.200+air*7)+i+x)*(.04+w*.1)+w*w*.7,L=h*(.8+R[i+(Math.abs(x)|0)%90]*.3),ex=x+Math.cos(a)*L,ey=y+Math.sin(a)*L+Math.abs(Math.cos(a))*L*.35,px=-Math.sin(a)*L*.13,py=Math.cos(a)*L*.13,mx=x+Math.cos(a)*L*.55,my=y+Math.sin(a)*L*.62;cx.beginPath();cx.moveTo(x,y+8);cx.quadraticCurveTo(mx+px,my+py,ex,ey);cx.quadraticCurveTo(mx-px,my-py,x,y+8);cx.fill()}};
const grass=(y0,amp,len,ph,h,step,w,t,col)=>{cx.strokeStyle=col;cx.lineWidth=3;cx.lineCap='round';cx.beginPath();for(let i=0,x=-10;x<W+10;i++,x+=step){const y=ry(x,y0,amp,len,ph)+4,L=h*(.7+R[i%2000]*.5),s=(Math.sin((t*1.500+air*5)-x*.018)*(.1+w*.22)+w*.75)*L;cx.moveTo(x,y);cx.quadraticCurveTo(x+s*.25,y-L*.6,x+s,y-L*(1-w*.3))}cx.stroke()};
const fireflies=(t,c,n)=>{if(!P.y.bugs&&P.sc!=='jungle'||P.ph!=='night'||c.cloud>.9||c.wind>.5||c.snow)return;cx.fillStyle='#ffe98a';for(let i=0;i<n;i++){const k=Math.sin(t*(.7+R[i])+i*2);if(k<0)continue;const x=R[i+610]*W+Math.sin(t*.4+i)*26,y=490+R[i+640]*140+Math.cos(t*.5+i)*14;cx.globalAlpha=k*.25;cx.beginPath();dot(x,y,9);cx.fill();cx.globalAlpha=k;cx.beginPath();dot(x,y,2.600);cx.fill()}cx.globalAlpha=1};
const shine=(y,n,t,a=.25)=>{cx.strokeStyle=`rgba(255,255,255,${a})`;cx.lineWidth=4;cx.lineCap='round';cx.beginPath();for(let j=0;j<n;j++){const x=(R[(y|0)%500+j]*W+t*7)%(W+90)-60;cx.moveTo(x,y+R[j]*8);cx.lineTo(x+40+R[j+3]*50,y+R[j]*8)}cx.stroke()};
const aurora=(t,c)=>{if(P.ph!=='night'||c.cloud>.8)return;for(let k=0;k<3;k++){const col=['#5ff0b0','#58d5e8','#a07af0'][k];cx.globalAlpha=.2;for(let x=-20;x<W+20;x+=16){const y=250+k*44+Math.sin(x*.006+t*.22+k*2)*46+Math.sin(x*.017-t*.3)*14,h=110+Math.sin(x*.03+t*.8+k)*46,G=cx.createLinearGradient(0,y-h,0,y);G.addColorStop(0,col+'00');G.addColorStop(1,col);cx.fillStyle=G;cx.fillRect(x,y-h,16.500,h)}}cx.globalAlpha=1};

/* ---- One drawing per biome. n = its colors, w = wind now, big = full screen ---- */
/* Wildflowers scattered through green summer grass */
const wildflowers=(g,big,L,w,t,c)=>{const cols=['#ffd24a','#c98be0','#ffffff','#ff9a5a'];for(let i=0;i<(big?54:16);i++){const x=(i+R[i+88])/(big?54:16)*W,b=Math.sin((t*1.500+air*5)-x*.018)*(2+w*10)+w*16;cx.fillStyle=paintIn(cols[i%4],c);cx.beginPath();dot(x+b,ry(x,598,12,L*.8,3.100)-30-R[i+91]*16,4.500*g);cx.fill()}};
const BIOME={
  desert(t,c,n,w,big){
    cx.fillStyle=snowy(n[0],.45);for(const[x,q,h]of big?[[.12,190,150],[.4,130,100],[.6,230,175],[.9,170,120]]:[[.14,90,95],[.78,110,140]]){const X=x*W;cx.beginPath();cx.moveTo(X-q*.8,H);cx.lineTo(X-q*.8,540);cx.lineTo(X-q*.56,540-h*.55);cx.lineTo(X-q*.44,540-h*.6);cx.lineTo(X-q*.4,540-h);cx.lineTo(X+q*.36,540-h*1.040);cx.lineTo(X+q*.44,540-h*.58);cx.lineTo(X+q*.6,540-h*.5);cx.lineTo(X+q*.85,540);cx.lineTo(X+q*.85,H);cx.fill()}
    cx.globalAlpha=.3;cx.strokeStyle=shade(n[0],.4);cx.lineWidth=5;cx.beginPath();for(const[x,q,h]of big?[[.12,190,150],[.4,130,100],[.6,230,175],[.9,170,120]]:[[.14,90,95],[.78,110,140]])for(const k of[.8,.45]){cx.moveTo(x*W-q*(k>.5?.38:.6),540-h*k);cx.lineTo(x*W+q*(k>.5?.38:.6),540-h*k)}cx.stroke();cx.globalAlpha=1;
    ridge(snowy(n[1],.6),528,20,big?210:92,.4);
    for(const[x,h]of big?[[.24,74],[.5,60],[.74,82]]:[[.5,58]])cactus(x*W,ry(x*W,528,20,big?210:92,.4)+6,h,w,t,shade(n[3],.05));
    ridge(snowy(n[2],.55),590,18,big?260:110,2.500);
    if(w>.45)for(let i=0;i<(big?5:2);i++){const z=W+240,x=(R[i+70]*z+(t*90+air*330)*(.7+R[i]*.5))%z-120,y=ry(x,590,18,big?260:110,2.500)-18-Math.abs(Math.sin(t*3+i*2))*26*w;cx.save();cx.translate(x,y);cx.rotate((t*2+air*5)+i);cx.strokeStyle=shade(n[2],.5);cx.lineWidth=2.500;for(let k=0;k<5;k++){cx.beginPath();cx.ellipse(0,0,19,6+k*3,k*.7,0,7);cx.stroke()}cx.restore()}
    if(w>.5&&!c.rain&&!c.snow){cx.globalAlpha=.16;for(let i=0;i<(big?9:4);i++){const z=W+500;cx.drawImage(puff.f,(R[i+33]*z+air*260)%z-420,470+R[i]*70,420,130)}cx.globalAlpha=1}},
  forest(t,c,n,w,big){
    ridge(snowy(n[0],.6),470,24,big?230:100,1.200);
    for(const[y0,ph,k,h,q]of[[500,.3,big?44:14,74,1],[548,1.700,big?34:10,104,2],[600,2.900,big?24:7,132,3]]){const len=big?240:104,col=snowy(n[q],q<3?.34:.16);
      for(let i=0;i<k;i++){const x=(i+.2+R[i+q*40]*.7)/k*W,y=ry(x,y0+14,16,len,ph),z=h*(.75+R[i+q*60]*.5);R[i+q*80]>(q>1?.5:.72)?tree(x,y,z*.92,w,t,tint(n[q],'#8fae4a',.32),shade(n[q],.55),i+q*50):pine(x,y,z,w,t,col)}
      ridge(col,y0,16,len,ph)}
    leaffall(t,big,w,c);fireflies(t,c,big?40:12)},
  prairie(t,c,n,w,big){
    // Prairie grass: tan in winter, green from spring, gold in autumn
    const y=P.y,g=y.grass*(1-y.turn),old=[1,2,3].map(i=>tint(paintIn(['#cdb98c','#b9a272','#94805a'][i-1],c),n[i],y.grass)),now=['#93bd66','#74a550','#558a45'].map((k,i)=>tint(old[i],paintIn(k,c),g)),tall=.5+.5*Math.max(y.grass,y.turn);n=[tint(n[0],paintIn('#bfae84',c),(1-y.grass)*.6),...now];
    ridge(snowy(n[0],.6),496,12,big?300:130,.5);const L=big?330:140;
    const bx=big?W*.76:W*.74,by=ry(bx,540,10,L,1.500)+4,mx=big?W*.3:W*.3,my=ry(mx,540,10,L,1.500)+4,dim=c.dark*.6+(P.ph==='night'?.4:0);
    const near=(x,y,k)=>{cx.save();cx.translate(x,y);cx.scale(k,k);cx.translate(-x,-y)};
    // Barn and silo
    near(bx,by,big?1.500:1);
    cx.fillStyle=mix('#d8dde0','#3a444a',dim);cx.fillRect(bx+44,by-92,30,96);cx.beginPath();cx.arc(bx+59,by-92,15,Math.PI,0);cx.fill();
    cx.fillStyle=mix('#b8433a','#2a1a1c',dim);cx.beginPath();cx.moveTo(bx-46,by+4);cx.lineTo(bx-46,by-46);cx.lineTo(bx-32,by-72);cx.lineTo(bx,by-88);cx.lineTo(bx+32,by-72);cx.lineTo(bx+46,by-46);cx.lineTo(bx+46,by+4);cx.fill();
    cx.strokeStyle=mix('#ffffff','#59646a',dim);cx.lineWidth=3.500;cx.strokeRect(bx-17,by-34,34,36);cx.beginPath();cx.moveTo(bx-17,by-34);cx.lineTo(bx+17,by+2);cx.moveTo(bx+17,by-34);cx.lineTo(bx-17,by+2);cx.stroke();cx.fillStyle=P.ph!=='day'||c.dark>.5?'#ffd46e':shade(n[2],.6);cx.fillRect(bx-8,by-64,16,14);
    if(c.snow){cx.strokeStyle='#fff';cx.lineWidth=7;cx.lineJoin='round';cx.beginPath();cx.moveTo(bx-47,by-48);cx.lineTo(bx-32,by-74);cx.lineTo(bx,by-90);cx.lineTo(bx+32,by-74);cx.lineTo(bx+47,by-48);cx.stroke()}
    cx.restore();
    // Farm windmill, turning with the wind
    near(mx,my,big?1.500:1);
    cx.strokeStyle=mix('#5d686d','#20282c',dim);cx.lineWidth=3.500;cx.beginPath();cx.moveTo(mx-22,my+4);cx.lineTo(mx,my-122);cx.lineTo(mx+22,my+4);cx.moveTo(mx-16,my-30);cx.lineTo(mx+16,my-30);cx.moveTo(mx-11,my-62);cx.lineTo(mx+11,my-62);cx.moveTo(mx-16,my-30);cx.lineTo(mx+11,my-62);cx.moveTo(mx,my-122);cx.lineTo(mx+42,my-124);cx.stroke();cx.fillStyle=P.ac;cx.fillRect(mx+34,my-138,22,26);
    cx.save();cx.translate(mx,my-122);cx.rotate((t*.35+air*7));cx.fillStyle=mix('#eef3f4','#4a555b',dim);for(let i=0;i<12;i++){cx.rotate(.5236);cx.beginPath();cx.moveTo(-2,-7);cx.lineTo(-7,-34);cx.lineTo(5,-34);cx.fill()}cx.restore();cx.restore();
    grass(546,10,L,1.500,26*tall,9,w,t,snowy(n[2],.4));ridge(snowy(n[1],.6),546,10,L,1.500);
    grass(598,12,L*.8,3.100,40*tall,8,w,t,snowy(n[3],.45));if(g>.6&&!c.snow)wildflowers(g,big,L,w,t,c);ridge(snowy(n[2],.55),598,12,L*.8,3.100)},
  bayou(t,c,n,w,big){
    for(let i=0;i<(big?26:9);i++)(i%3?tree:oak)((i+R[i])/(big?26:9)*W,ry((i+R[i])/(big?26:9)*W,484,10,140,.8),86+R[i+5]*44,w,t,i%3?n[0]:snowy(n[0],.5),shade(n[0],.4),i);   // every third one is a live oak, green all year
    ridge(snowy(n[0],.5),484,10,140,.8);
    const A=3+w*w*20;ridge(n[1],512,A,big?150:80,.4,-(t*.4+air*2));shine(530,big?9:3,t);
    for(const[x,y,h]of big?[[.08,560,230],[.2,540,170],[.44,556,210],[.62,540,160],[.72,562,250],[.92,548,200]]:[[.2,556,190],[.8,548,216]]){cx.fillStyle='rgba(6,24,24,.2)';cx.beginPath();dot(x*W,y+10,h*.3,9);cx.fill();cypress(x*W,y,h,w,t,shade(n[3],.18),snowy(n[3],.5),snowy(mix(n[0],n[3],.35),.4))}
    ridge(n[2],584,A,big?170:90,2,-(t*.5+air*2.300));shine(604,big?10:3,t,.2);
    if(w<.6&&!c.snow&&P.y.grass>.7&&P.y.turn<.6){for(let i=0;i<(big?16:5);i++){const x=(i+.3+R[i+22]*.5)/(big?16:5)*W,y=606+R[i+12]*22+Math.sin(t+i)*2;cx.fillStyle=mix(n[1],'#7fb35a',.6);cx.beginPath();cx.moveTo(x,y);cx.ellipse(x,y,20,6.500,0,.35,6.100);cx.fill();if(i%3===0){cx.fillStyle=mix('#ffd3e0',n[2],c.dark*.6);cx.beginPath();dot(x-4,y-6,6,4);dot(x+2,y-7,5,5);cx.fill()}}}
    leaffall(t,big,w,c);fireflies(t,c,big?50:16)},
  polar(t,c,n,w,big){
    aurora(t,c);
    const dim=k=>mix(k,P.ph==='night'?'#1b3550':'#46545c',P.ph==='night'?.45:c.dark*.55);
    cx.fillStyle=dim('#dcebf3');cx.beginPath();cx.moveTo(0,H);const st=big?90:52;for(let i=0;i*st<=W+st;i++)cx.lineTo(i*st,(i%2?452:486)-R[i+15]*34);cx.lineTo(W,H);cx.fill();
    const A=4+w*w*34,sea=t*.5+air*2;ridge(n[1],510,A,big?130:78,.7,-sea);shine(528,big?9:3,t);
    // Icebergs, pale on the lit side and blue in the shade
    for(const[x,y,z]of big?[[.16,556,1.500],[.5,540,1.100],[.8,566,1.800]]:[[.28,548,1],[.82,560,1.120]]){const X=x*W+Math.sin(t*.06+x*9)*14,Y=y+Math.sin(sea+x*7)*A*.4;cx.save();cx.translate(X,Y);cx.rotate(Math.sin(sea*.8+x)*(.008+w*.05));cx.scale(z,z);cx.fillStyle=dim('#f3fafd');cx.fill(new Path2D('M-70 6L-52-34L-30-44L-14-88L8-104L20-70L40-58L66 6z'));cx.fillStyle=dim('#a9d2e6');cx.fill(new Path2D('M8-104L20-70L40-58L66 6L14 6L2-40z'));cx.fillStyle='rgba(255,255,255,.22)';cx.fillRect(-74,6,146,7);cx.restore()}
    ridge(n[2],586,A,big?160:86,2.300,-sea*1.200);shine(600,big?9:3,t,.22);
    // Penguins on a drifting piece of ice
    const fx=(big?W*.36:W*.52)+Math.sin(t*.08)*16,fy=606+Math.sin(sea+2)*A*.35;cx.save();cx.translate(fx,fy);cx.rotate(Math.sin(sea)*(.012+w*.07));if(big)cx.scale(1.400,1.400);cx.fillStyle=dim('#a9d2e6');cx.beginPath();dot(0,10,82,15);cx.fill();cx.fillStyle=dim('#f6fbfd');cx.beginPath();dot(0,3,82,14);cx.fill();
    for(const[x,z,p]of[[-34,1,0],[0,1.150,2],[30,.72,4]]){cx.save();cx.translate(x,2);cx.rotate(Math.sin(t*2.200+p)*.07-w*w*.25);cx.scale(z,z);cx.fillStyle='#1c2a35';cx.beginPath();dot(0,-22,12,21);dot(0,-45,9);cx.fill();cx.fillStyle='#fff';cx.beginPath();dot(2,-19,7.500,16);cx.fill();cx.fillStyle='#ffae3d';cx.beginPath();cx.moveTo(7,-48);cx.lineTo(17,-44);cx.lineTo(7,-42);cx.fill();cx.fillRect(-8,-2,7,4);cx.fillRect(2,-2,7,4);cx.fillStyle='#fff';cx.beginPath();dot(4,-48,1.800);cx.fill();cx.restore()}cx.restore()},
  jungle(t,c,n,w,big){
    for(let i=0;i<(big?22:8);i++){const x=(i+R[i+4])/(big?22:8)*W;oak(x,ry(x,480,20,150,.3),100+R[i+9]*50,w,t,snowy(n[0],.5),shade(n[0],.35))}ridge(snowy(n[0],.5),480,20,150,.3);
    // Waterfall between two cliffs
    const x=big?W*.6:W*.62,q=big?64:34,top=big?356:408;cx.fillStyle=shade(mix(n[1],'#6b6a5c',.5),.18);cx.beginPath();cx.moveTo(x-q*3.200,H);cx.lineTo(x-q*2.700,top+70);cx.lineTo(x-q*1.900,top+6);cx.lineTo(x-q*.8,top-6);cx.lineTo(x+q*.9,top-2);cx.lineTo(x+q*2,top+14);cx.lineTo(x+q*2.700,top+84);cx.lineTo(x+q*3.200,H);cx.fill();
    cx.fillStyle=mix('#e6f6fa',n[1],.12+c.dark*.35);cx.beginPath();cx.moveTo(x-q*.6,top-4);cx.lineTo(x+q*.6,top-2);cx.lineTo(x+q*.72,610);cx.lineTo(x-q*.72,610);cx.fill();
    cx.strokeStyle=mix('#9fd3e0',n[1],c.dark*.4);cx.lineWidth=big?5:3.500;cx.lineCap='round';cx.beginPath();for(let i=0;i<(big?16:9);i++){const X=x+(R[i+130]-.5)*q*1.150,y=top+((R[i+160]*210+t*190*(.8+R[i]*.4))%200);cx.moveTo(X,y);cx.lineTo(X,Math.min(604,y+30))}cx.stroke();
    cx.fillStyle=snowy(n[1],.4);cx.beginPath();for(let i=0;i<7;i++)dot(x-q*2.700+i*q*.3,top+24-i*6,q*.42,q*.3);for(let i=0;i<7;i++)dot(x+q*.95+i*q*.3,top+6+i*9,q*.42,q*.3);cx.fill();
    for(let i=0;i<5;i++){cx.globalAlpha=.4;cx.drawImage(puff.f,x-q*1.900+i*q*.6+Math.sin(t*.9+i)*8,548,q*1.700,56)}cx.globalAlpha=1;
    for(const[a,h]of big?[[.1,230],[.3,200],[.42,170],[.82,220],[.94,190]]:[[.16,176],[.93,150]])palm(a*W,594,h,w,t,shade(n[2],.12));
    const len=big?230:100;for(let i=0;i<(big?26:8);i++){const X=(i+R[i+31]*.7)/(big?26:8)*W;fern(X,ry(X,592,12,len,1.100)+6,56+R[i+44]*28,w,t,snowy(i%2?n[2]:mix(n[1],n[2],.4),.3))}ridge(snowy(n[2],.3),592,12,len,1.100);
    fireflies(t,c,big?30:10)},
};
/* ---- Things that dress up the holiday scenes ---- */
const lit=c=>P.ph!=='day'||c.dark>.5;
const paintIn=(k,c)=>mix(k,'#0c1822',P.ph==='night'?.38:c.dark*.45);            // darkens an object at night or under heavy cloud
const line=(col,w)=>{cx.strokeStyle=col;cx.lineWidth=w;cx.lineCap='round';cx.lineJoin='round'};
/* Each rocket climbs, bursts and fades, then the next one starts somewhere else.
   They stop for thunderstorms and worse, so severe weather is never mistaken for a show. */
const fireworks=(t,c,cols,n)=>{
  if(c.bolt||c.funnel||c.spiral||c.wind>.75)return;const big=W>900;if(now_().fx==='calm')n=Math.ceil(n/2);
  for(let i=0;i<n;i++){const q=t/(3.200+R[i+11]*1.800)+R[i+50]*3,k=Math.floor(q),f=q-k,s=(k*37+i*211)%1900,x=(big?.36+R[s]*.6:.14+R[s]*.72)*W,y=big?120+R[s+3]*250:236+R[s+3]*150;
    if(f<.26){const a=f/.26,Y=610+(y-610)*(1-(1-a)**2);cx.globalAlpha=.9;line('#fff0c0',3);cx.beginPath();cx.moveTo(x,Y+30*(1-a)+6);cx.lineTo(x,Y);cx.stroke();continue}
    const a=(f-.26)/.74,r=(big?165:92)*(.7+R[s+5]*.5)*(1-(1-a)**3),drop=a*a*(big?50:28),fade=(1-a)**1.200;
    if(a<.3){const g=cx.createRadialGradient(x,y,0,x,y,r*1.500+20);cx.globalAlpha=(1-a/.3)*.6;g.addColorStop(0,'#fff6d8');g.addColorStop(1,'#fff6d800');cx.fillStyle=g;cx.fillRect(x-r*2-20,y-r*2-20,r*4+40,r*4+40)}
    for(const[z,m,off]of[[1,26,0],[.58,16,1]]){const col=cols[(k+i+off)%cols.length];cx.globalAlpha=fade;line(col,big?5:3.600);cx.beginPath();for(let j=0;j<m;j++){const u=j/m*6.283+k,cu=Math.cos(u)*r*z,su=Math.sin(u)*r*z,d=.7+a*.12;cx.moveTo(x+cu*d,y+su*d+drop*.7);cx.lineTo(x+cu,y+su+drop)}cx.stroke();cx.fillStyle='#fff';cx.beginPath();for(let j=0;j<m;j++)if((j+(t*9|0))%3===0){const u=j/m*6.283+k;dot(x+Math.cos(u)*r*z,y+Math.sin(u)*r*z+drop,big?3:2.200)}cx.fill()}
  }cx.globalAlpha=1};
/* The flag, waving with the real wind. down lowers it to half-staff */
const usflag=(x,y,h,w,t,c,down=0)=>{line(paintIn('#c9d2d6',c),h*.028);cx.beginPath();cx.moveTo(x,y+8);cx.lineTo(x,y-h);cx.stroke();cx.fillStyle='#e6c15a';cx.beginPath();dot(x,y-h,h*.026);cx.fill();
  const F=h*.31,L=h*.52,n=14,top=y-h*(.98-down*.42),sw=L/n,wv=.03+w*.09,red=paintIn('#c8313c',c),wh=paintIn('#ffffff',c),bl=paintIn('#233e7d',c);
  for(let i=0;i<n;i++){const X=x+2+i*sw,Y=top+Math.sin(i*.6-(t*1.500+air*12)+x)*F*wv*(i/3)+(1-Math.min(1,.2+w*2.600))*i*F*.06;cx.fillStyle=wh;cx.fillRect(X,Y,sw+.7,F);cx.fillStyle=red;for(let j=0;j<7;j++)cx.fillRect(X,Y+j*F/6.500,sw+.7,F/13);if(i<6){cx.fillStyle=bl;cx.fillRect(X,Y,sw+.7,F*7/13);if(h>70){cx.fillStyle=wh;for(let j=0;j<3;j++)cx.fillRect(X+sw*.35,Y+F*(.08+j*.16),sw*.3,sw*.3)}}}};
/* A string of pennants or lanterns between two points */
const strung=(x1,y1,x2,y2,sag,n,draw,c)=>{line(paintIn('#5a4a42',c),2.500);cx.beginPath();cx.moveTo(x1,y1);cx.quadraticCurveTo((x1+x2)/2,(y1+y2)/2+sag*2,x2,y2);cx.stroke();for(let i=1;i<n;i++){const k=i/n,m=1-k;draw(m*m*x1+2*m*k*(x1+x2)/2+k*k*x2,m*m*y1+2*m*k*((y1+y2)/2+sag*2)+k*k*y2,i)}};
const pennant=(cols,s,w,t,c)=>(x,y,i)=>{const b=Math.sin((t*1.500+air*6)+i)*s*(.1+w*.5);cx.fillStyle=paintIn(cols[i%cols.length],c);cx.beginPath();cx.moveTo(x-s*.5,y);cx.lineTo(x+s*.5,y);cx.lineTo(x+b,y+s*1.150);cx.fill()};
const glow=(x,y,r,col,a=.5)=>{const g=cx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');cx.globalAlpha=a;cx.fillStyle=g;cx.fillRect(x-r,y-r,r*2,r*2);cx.globalAlpha=1};
const lantern=(cols,s,w,t,c)=>(x,y,i)=>{const col=cols[i%cols.length];cx.save();cx.translate(x,y);cx.rotate(Math.sin((t*1.200+air*4)+i)*(.05+w*.3));if(lit(c))glow(0,s*.9,s*2.200,col,.5);cx.fillStyle=lit(c)?col:paintIn(col,c);cx.beginPath();dot(0,s*.9,s*.72,s*.6);cx.fill();cx.fillStyle='#e6b84a';cx.fillRect(-s*.32,s*.24,s*.64,s*.14);cx.fillRect(-s*.32,s*1.420,s*.64,s*.14);cx.fillRect(-1.200,s*1.500,2.400,s*.6);cx.restore()};
const heart=(x,y,s)=>{cx.moveTo(x,y+s);cx.bezierCurveTo(x-s*1.700,y-s*.1,x-s*.8,y-s*1.250,x,y-s*.35);cx.bezierCurveTo(x+s*.8,y-s*1.250,x+s*1.700,y-s*.1,x,y+s)};
const pumpkin=(x,y,r,face,t,c)=>{if(face&&lit(c))glow(x,y-r*.7,r*2.600,'#ffb347',.45);const o=paintIn('#f08a24',c),d=paintIn('#cf6a12',c);cx.fillStyle=d;cx.beginPath();dot(x-r*.55,y-r*.72,r*.55,r*.72);dot(x+r*.55,y-r*.72,r*.55,r*.72);cx.fill();cx.fillStyle=o;cx.beginPath();dot(x,y-r*.74,r*.62,r*.78);cx.fill();line(paintIn('#5d7a34',c),r*.2);cx.beginPath();cx.moveTo(x,y-r*1.450);cx.lineTo(x+r*.12,y-r*1.800);cx.stroke();
  if(face){cx.fillStyle=lit(c)?`rgba(255,226,120,${.82+.18*Math.sin(t*7+x)})`:'#3a1c0a';cx.beginPath();for(const k of[-1,1]){cx.moveTo(x+k*r*.4,y-r*1.120);cx.lineTo(x+k*r*.6,y-r*.78);cx.lineTo(x+k*r*.18,y-r*.78)}cx.moveTo(x-r*.62,y-r*.56);cx.lineTo(x-r*.3,y-r*.42);cx.lineTo(x-r*.15,y-r*.52);cx.lineTo(x,y-r*.42);cx.lineTo(x+r*.15,y-r*.52);cx.lineTo(x+r*.3,y-r*.42);cx.lineTo(x+r*.62,y-r*.56);cx.quadraticCurveTo(x,y+r*.02,x-r*.62,y-r*.56);cx.fill()}};
const bulbs=['#ff5a4f','#ffd24a','#5fe08a','#5ab8ff'];
/* The decorated tree. b is the tree's own lean, so its lights and star bend with it */
const xmas=(x,y,h,w,t,c)=>{pine(x,y,h,w,t,snowy(paintIn('#1f6b47',c),.2));const b=pineLean(x,h,w,t);for(let r=0;r<5;r++){const q=.16+r*.17,wd=h*.3*(1-q);for(let i=0;i<=5-r;i++){const X=x+(i/(5-r||1)-.5)*2*wd*.8+b*q*q,Y=y-h*q+Math.sin(i*2)*3,on=Math.sin(t*2.200+i*1.700+r*2.300)>-.35;cx.fillStyle=bulbs[(i+r)%4];cx.globalAlpha=on?1:.35;if(on&&lit(c)){cx.globalAlpha=.3;cx.beginPath();dot(X,Y,h*.045);cx.fill();cx.globalAlpha=1}cx.beginPath();dot(X,Y,h*.017+1);cx.fill()}}cx.globalAlpha=1;if(lit(c))glow(x+b,y-h,h*.2,'#ffe27a',.6);cx.fillStyle='#ffd84a';cx.beginPath();for(let i=0;i<10;i++){const a=i*.6283-1.571,r=h*(i%2?.022:.055);cx.lineTo(x+b+Math.cos(a)*r,y-h+Math.sin(a)*r)}cx.fill()};
const cottage=(x,y,s,col,t,c,lights)=>{cx.fillStyle=paintIn(col,c);cx.fillRect(x-s*.5,y-s*.5,s,s*.6);cx.fillStyle=paintIn('#6b3b2f',c);cx.fillRect(x+s*.2,y-s*1.050,s*.14,s*.3);cx.fillStyle='#f6fafc';cx.beginPath();cx.moveTo(x-s*.66,y-s*.46);cx.lineTo(x,y-s*1.020);cx.lineTo(x+s*.66,y-s*.46);cx.fill();cx.fillStyle=lit(c)?'#ffd46e':'#4b6474';cx.fillRect(x-s*.34,y-s*.32,s*.2,s*.2);cx.fillRect(x+s*.14,y-s*.32,s*.2,s*.2);cx.fillStyle=paintIn('#7a2f2a',c);cx.fillRect(x-s*.09,y-s*.26,s*.17,s*.36);
  if(lights)for(let i=0;i<=12;i++){const k=i/12,X=x+(k-.5)*s*1.320,Y=y-s*.44-(1-Math.abs(k-.5)*2)*s*.56;cx.fillStyle=bulbs[i%4];cx.globalAlpha=Math.sin(t*2+i*1.900)>-.4?1:.35;cx.beginPath();dot(X,Y+3,s*.028+1);cx.fill()}cx.globalAlpha=1};
const egg=(x,y,r,a,b,c)=>{cx.save();cx.translate(x,y-r);cx.rotate((x%7-3)*.06);cx.fillStyle=paintIn(a,c);cx.beginPath();cx.ellipse(0,0,r*.76,r,0,0,7);cx.fill();cx.clip();line(paintIn(b,c),r*.2);cx.beginPath();for(const q of[-.35,.3]){cx.moveTo(-r,q*r);for(let i=1;i<7;i++)cx.lineTo(-r+i*r/3,q*r+(i%2?-r*.16:r*.08))}cx.stroke();cx.restore()};
const bunny=(x,y,s,t,p,c,col='#fffaf5')=>{const j=Math.max(0,Math.sin(t*2.400+p)),Y=y-j*s*.5;cx.fillStyle=paintIn(col,c);cx.beginPath();dot(x,Y-s*.34,s*.42,s*.34);dot(x+s*.38,Y-s*.72,s*.25);dot(x-s*.42,Y-s*.34,s*.13);cx.fill();cx.beginPath();cx.ellipse(x+s*.3,Y-s*1.150,s*.085,s*.32,-.12-j*.3,0,7);cx.ellipse(x+s*.48,Y-s*1.130,s*.085,s*.32,.16-j*.3,0,7);cx.fill();cx.fillStyle='#3b2a2a';cx.beginPath();dot(x+s*.47,Y-s*.76,s*.035);cx.fill();cx.fillStyle='#f29bb0';cx.beginPath();dot(x+s*.62,Y-s*.69,s*.04);cx.fill()};
const tulips=(n,y0,amp,len,ph,cols,w,t,c)=>{for(let i=0;i<n;i++){const x=(i+R[i+88])/n*W,y=ry(x,y0,amp,len,ph)+6,h=16+R[i+90]*12,b=Math.sin((t*1.200+air*6)+i)*(1.500+w*9)+w*w*12;line(paintIn('#3f8a4c',c),2.600);cx.beginPath();cx.moveTo(x,y);cx.quadraticCurveTo(x,y-h*.6,x+b,y-h);cx.stroke();cx.fillStyle=paintIn(cols[i%cols.length],c);cx.beginPath();cx.moveTo(x+b-6,y-h-9);cx.lineTo(x+b-2.500,y-h-5);cx.lineTo(x+b,y-h-11);cx.lineTo(x+b+2.500,y-h-5);cx.lineTo(x+b+6,y-h-9);cx.quadraticCurveTo(x+b+7,y-h+3,x+b,y-h+3);cx.quadraticCurveTo(x+b-7,y-h+3,x+b-6,y-h-9);cx.fill()}};
const falling=(t,n,w,cols,shape)=>{for(let i=0;i<n;i++){const z=W+160,x=(R[i+140]*z+Math.sin(t*.9+i)*30+(t*10+air*260))%z-80,y=260+(R[i+170]*380+t*(22+R[i]*18))%380;cx.save();cx.translate(x,y);cx.rotate(Math.sin(t*1.300+i)*1.200);cx.fillStyle=cols[i%cols.length];cx.beginPath();shape(i);cx.fill();cx.restore()}};
const banner=(t,c,w,big,cols,draw,s)=>{const n=big?4:1,y=big?470:462;for(let i=0;i<n;i++){const a=big?i/n*W:-10,b=big?(i+1)/n*W:W+10;strung(a,y,b,y,big?30:26,big?11:9,draw(cols,s,w,t,c),c)}if(big)for(let i=1;i<n;i++){line(paintIn('#6d5a4c',c),7);cx.beginPath();cx.moveTo(i/n*W,y-8);cx.lineTo(i/n*W,600);cx.stroke()}};
const hillside=(n,big)=>{ridge(snowy(n[0],.6),484,22,big?230:96,.5);ridge(snowy(n[1],.6),544,20,big?260:110,2.100)};
const front=(n,big)=>ridge(snowy(n[2],.55),600,14,big?250:104,3.400);
const RWB=['#d63a45','#ffffff','#2f56a8'];

/* ---- One drawing per holiday ---- */
Object.assign(BIOME,{
  // Fireworks over a lake, with flags on the shore
  july4(t,c,n,w,big){fireworks(t,c,['#ff4d57','#ffffff','#5a8cff','#ffd24a'],big?11:5);hillside(n,big);for(let i=0;i<(big?18:6);i++){const x=(i+R[i+4])/(big?18:6)*W;oak(x,ry(x,544,20,big?260:110,2.100)+4,52+R[i+9]*26,w,t,snowy(n[3],.4),shade(n[3],.5))}
    ridge(n[2],566,3+w*w*18,big?150:80,.9,-(t*.5+air*2));shine(584,big?9:3,t);front([0,0,mix(n[1],'#2f6b3a',.4)],big);for(const x of big?[.07,.3,.55,.82]:[.2,.74])usflag(x*W,ry(x*W,600,14,big?250:104,3.400)+4,big?150:112,w,t,c)},
  // A city across the water, counting down to midnight
  newyear(t,c,n,w,big){fireworks(t,c,['#ffd24a','#ff6fa8','#7fe0ff','#ffffff','#b48cff'],big?12:5);
    for(const[y0,k,q]of[[0,big?26:9,0],[1,big?20:7,1]])for(let i=0;i<k;i++){const bw=W/k*1.080,x=i/k*W-4,h=((y0?90:150)+R[i+y0*40]*(y0?110:150))*(big?1:.72)*(c.funnel?.36:1);   // stays low when there is a tornado to see
      cx.fillStyle=n[q];cx.fillRect(x,560-h,bw,h+20);if(R[i+77]>.72)cx.fillRect(x+bw*.46,560-h-34,4,36);if(y0||lit(c)){cx.fillStyle=lit(c)?'#ffdf8a':mix(n[q],'#ffffff',.3);const a=Math.floor(bw/13),b=Math.floor(h/18);for(let u=1;u<a;u++)for(let v=1;v<b;v++)if(R[(i*53+u*17+v*29+y0*400)%2500]>.52)cx.fillRect(x+u*13-3,560-h+v*18-5,6,8)}}
    ridge(n[2],560,3+w*w*18,big?150:80,.4,-(t*.4+air*2));if(lit(c)){cx.globalAlpha=.3;cx.fillStyle='#ffdf8a';for(let i=0;i<(big?40:12);i++)cx.fillRect(R[i+230]*W,572+R[i+260]*50,3,14+R[i]*22);cx.globalAlpha=1}shine(590,big?9:3,t)},
  // A haunted house, jack-o'-lanterns and bats
  halloween(t,c,n,w,big){ridge(snowy(n[0],.4),484,24,big?230:96,.5);const X=big?W*.7:W*.66,Y=ry(X,544,22,big?260:110,2.100)+6,s=big?1.350:.92;ridge(snowy(n[1],.4),544,22,big?260:110,2.100);
    cx.save();cx.translate(X,Y);cx.scale(s,s);cx.fillStyle=shade(n[3],.1);cx.beginPath();for(const[a,b]of[[-62,8],[-62,-70],[-74,-68],[-44,-118],[-16,-72],[-16,-112],[-26,-112],[6,-172],[38,-112],[28,-112],[28,-64],[70,-64],[62,-52],[62,8]])cx.lineTo(a,b);cx.fill();cx.fillStyle=`rgba(255,190,70,${.75+.25*Math.sin(t*5)*Math.sin(t*2.300)})`;for(const[a,b]of[[-50,-52],[-32,-52],[0,-98],[0,-50],[40,-44]]){cx.beginPath();cx.moveTo(a,b+20);cx.lineTo(a,b+6);cx.arc(a+6,b+6,6,Math.PI,0);cx.lineTo(a+12,b+20);cx.fill()}cx.restore();
    for(const[x,h]of big?[[.1,190],[.36,150],[.93,200]]:[[.14,150]]){const y=ry(x*W,600,14,big?250:104,3.400)+8,b=Math.sin((t*1+air*4)+x)*(2+w*14);line(shade(n[3],.2),h*.07);cx.beginPath();cx.moveTo(x*W,y);cx.quadraticCurveTo(x*W+h*.1,y-h*.4,x*W+b,y-h*.7);cx.stroke();cx.lineWidth=h*.03;cx.beginPath();for(const[q,dx,dy]of[[.4,-.34,-.24],[.5,.36,-.2],[.62,-.26,-.3],[.7,.2,-.26],[.7,-.06,-.3]]){const px=x*W+h*.04+b*q,py=y-h*q;cx.moveTo(px,py);cx.quadraticCurveTo(px+dx*h*.6,py,px+dx*h+b*.6,py+dy*h)}cx.stroke()}
    front(n,big);for(const[x,r]of big?[[.2,30],[.27,20],[.48,34],[.56,22],[.84,30]]:[[.34,24],[.52,17],[.88,20]])pumpkin(x*W,ry(x*W,600,14,big?250:104,3.400)+16,r,1,t,c);
    if(w<.7&&!c.rain){cx.fillStyle=shade(n[3],.3);for(let i=0;i<(big?9:4);i++){const z=W+120,x=(R[i+61]*z+t*(24+R[i]*30))%z-60,y=250+R[i+66]*150+Math.sin(t*1.300+i*2)*22,f=Math.sin(t*9+i)*8,k=.8+R[i]*.7;cx.beginPath();cx.moveTo(x,y+4*k);cx.quadraticCurveTo(x-9*k,y-4*k-f*.5,x-24*k,y-f*k);cx.quadraticCurveTo(x-14*k,y+2*k,x-9*k,y+8*k);cx.lineTo(x,y+11*k);cx.lineTo(x+9*k,y+8*k);cx.quadraticCurveTo(x+14*k,y+2*k,x+24*k,y-f*k);cx.quadraticCurveTo(x+9*k,y-4*k-f*.5,x,y+4*k);cx.fill()}}},
  // A snowy village with lights
  christmas(t,c,n,w,big){ridge(paintIn(n[0],c),478,24,big?230:96,.5);for(let i=0;i<(big?22:8);i++){const x=(i+R[i+5])/(big?22:8)*W;pine(x,ry(x,490,22,big?230:96,.5)+6,60+R[i+8]*34,w,t,paintIn('#4d8a77',c))}
    ridge(paintIn(n[1],c),544,20,big?260:110,2.100);const cols=['#b8433a','#3f7f86','#c98a3a','#8a4a6a'];(big?[.1,.24,.62,.77,.92]:[.2,.86]).forEach((x,i)=>cottage(x*W,ry(x*W,556,18,big?260:110,2.100)+10,big?84:66,cols[i%4],t,c,1));xmas(W*(big?.44:.53),ry(W*(big?.44:.53),590,14,big?250:104,3.400)+10,big?235:178,w,t,c);ridge(paintIn(n[2],c),604,13,big?250:104,3.400)},
  // Autumn trees, falling leaves, pumpkins and a turkey
  thanksgiving(t,c,n,w,big){hillside(n,big);const f=['#d8692c','#e9a22f','#b93f2a','#c98a2a'];for(let i=0;i<(big?15:5);i++){const x=(i+.2+R[i+3]*.6)/(big?15:5)*W;oak(x,ry(x,552,20,big?260:110,2.100)+4,112+R[i+6]*44,w,t,snowy(paintIn(f[i%4],c),.4),paintIn('#5a3a26',c))}front(n,big);
    for(const[x,r]of big?[[.12,30],[.17,20],[.7,32],[.76,22]]:[[.2,24],[.34,16]])pumpkin(x*W,ry(x*W,600,14,big?250:104,3.400)+16,r,0,t,c);
    const X=W*(big?.46:.7)+Math.sin(t*.35)*14,Y=ry(X,600,14,big?250:104,3.400)+12,s=big?1.500:1.050,b=Math.sin(t*3)*1.500;cx.save();cx.translate(X,Y);cx.scale(s,s);for(let i=0;i<9;i++){const a=-Math.PI+.25+i*(Math.PI-.5)/8;cx.fillStyle=paintIn(['#b93f2a','#e9a22f','#8a3f22'][i%3],c);cx.beginPath();cx.ellipse(Math.cos(a)*25,-26+Math.sin(a)*25,17,8,a,0,7);cx.fill()}line(paintIn('#e09a2a',c),3);cx.beginPath();cx.moveTo(-6,-6);cx.lineTo(-6,4);cx.moveTo(6,-6);cx.lineTo(6,4);cx.stroke();cx.fillStyle=paintIn('#6b3d22',c);cx.beginPath();dot(0,-20,19,17);cx.fill();cx.fillStyle=paintIn('#84502e',c);cx.beginPath();dot(b,-42,9.500,11);cx.fill();cx.fillStyle='#fff';cx.beginPath();dot(b-3.500,-45,2.600);dot(b+3.500,-45,2.600);cx.fill();cx.fillStyle='#22150e';cx.beginPath();dot(b-3.300,-45,1.200);dot(b+3.300,-45,1.200);cx.fill();cx.fillStyle='#f0a92e';cx.beginPath();cx.moveTo(b-4,-41);cx.lineTo(b+4,-41);cx.lineTo(b,-34);cx.fill();cx.fillStyle='#d6382f';cx.beginPath();dot(b+4,-34,2.400,5);cx.fill();cx.restore();
    if(!c.snow)falling(t,big?34:12,w,f.map(k=>paintIn(k,c)),()=>cx.ellipse(0,0,8,4.500,0,0,7))},
  // A spring meadow with eggs and rabbits
  easter(t,c,n,w,big){hillside(n,big);for(let i=0;i<(big?9:3);i++){const x=(i+.3+R[i+2]*.4)/(big?9:3)*W;oak(x,ry(x,548,20,big?260:110,2.100)+4,104+R[i]*34,w,t,snowy(paintIn(i%2?'#f6bfd2':'#fbe3ec',c),.4),paintIn('#7a5a4a',c))}
    tulips(big?70:20,602,14,big?250:104,3.400,['#ff8fb0','#ffd24a','#b48cff','#ffffff'],w,t,c);front(n,big);const e=[['#ffd166','#ff7fa5'],['#9ad7ff','#ffffff'],['#c9a5ff','#ffd166'],['#ff9ab8','#ffffff'],['#a8e6a1','#6a4c93']];(big?[.08,.13,.31,.36,.55,.72,.78,.95]:[.12,.24,.62,.92]).forEach((x,i)=>egg(x*W,ry(x*W,600,14,big?250:104,3.400)+20,big?24:19,...e[i%5],c));for(const[x,p]of big?[[.22,0],[.45,2],[.87,4]]:[[.42,0],[.78,2.500]])bunny(x*W,ry(x*W,600,14,big?250:104,3.400)+12,big?46:36,t,p,c)},
  // Blossom trees and heart balloons
  valentine(t,c,n,w,big){hillside(n,big);for(let i=0;i<(big?11:4);i++){const x=(i+.25+R[i+2]*.5)/(big?11:4)*W;oak(x,ry(x,550,20,big?260:110,2.100)+4,116+R[i]*40,w,t,snowy(paintIn(['#f7a8c0','#f28bab','#fbc9d8'][i%3],c),.4),paintIn('#6a3f4a',c))}
    if(w<.7)for(let i=0;i<(big?14:5);i++){const s=(big?20:15)+R[i+20]*12,x=(R[i+25]*(W+80)+Math.sin(t*.5+i)*18+air*60)%(W+80)-40,y=640-(R[i+30]*400+t*(16+R[i]*12))%400;line(paintIn('#8f3a5e',c),1.500);cx.beginPath();cx.moveTo(x,y+s);cx.quadraticCurveTo(x+Math.sin(t+i)*6,y+s*2,x,y+s*3);cx.stroke();cx.fillStyle=paintIn(['#e8395f','#ff7f9f','#c21f4a'][i%3],c);cx.beginPath();heart(x,y,s);cx.fill();cx.fillStyle='rgba(255,255,255,.4)';cx.beginPath();dot(x-s*.42,y-s*.4,s*.16);cx.fill()}
    front(n,big);if(!c.snow)falling(t,big?26:9,w,['#ffd3e0','#f9a9c2'].map(k=>paintIn(k,c)),()=>cx.ellipse(0,0,5.500,3.500,0,0,7))},
  // A rainbow, a pot of gold and clover
  patrick(t,c,n,w,big){if(P.ph!=='night'){const X=big?W*.52:W*.42,r=big?360:210;['#e8483f','#f59a2f','#f7dc4a','#4fbf62','#4a8fe0','#8a5fd0'].forEach((k,i)=>{cx.globalAlpha=.55*(1-c.dark*.6);cx.strokeStyle=k;cx.lineWidth=big?15:10;cx.beginPath();cx.arc(X,556,r-i*(big?15:10),Math.PI,0);cx.stroke()});cx.globalAlpha=1}
    hillside(n,big);for(let i=0;i<(big?12:4);i++){const x=(i+R[i+4])/(big?12:4)*W;oak(x,ry(x,544,20,big?260:110,2.100)+4,60+R[i]*26,w,t,snowy(n[3],.4),shade(n[3],.5))}
    const clover=(x,y,s,m)=>{line(paintIn('#1d6a38',c),s*.18);cx.beginPath();cx.moveTo(x,y);cx.quadraticCurveTo(x+s*.2,y-s*.6,x+Math.sin((t*1+air*5)+x)*s*(.05+w*.3),y-s*1.300);cx.stroke();const X=x+Math.sin((t*1+air*5)+x)*s*(.05+w*.3),Y=y-s*1.500;cx.fillStyle=paintIn(m===4?'#5fd07a':'#2fa552',c);cx.beginPath();for(let i=0;i<m;i++){const a=i/m*6.283-1.571;dot(X+Math.cos(a)*s*.42,Y+Math.sin(a)*s*.42,s*.36)}cx.fill()};
    for(let i=0;i<(big?44:14);i++){const x=(i+R[i+12])/(big?44:14)*W;clover(x,ry(x,600,14,big?250:104,3.400)+8,12+R[i+19]*9,i%9===4?4:3)}front(n,big);
    const X=W*(big?.76:.76),Y=ry(X,600,14,big?250:104,3.400)+16,s=big?1.500:1.050;cx.save();cx.translate(X,Y);cx.scale(s,s);cx.fillStyle=paintIn('#ffd24a',c);cx.beginPath();for(let i=0;i<9;i++)dot(-26+i*6.500,-44-Math.sin(i/8*3.140)*13,7,6);cx.fill();cx.fillStyle='#fff';for(let i=0;i<4;i++){const a=Math.max(0,Math.sin(t*2+i*1.700));cx.globalAlpha=a;cx.beginPath();dot(-20+i*13,-52-i%2*6,2.400);cx.fill()}cx.globalAlpha=1;cx.fillStyle=paintIn('#26302c',c);cx.beginPath();cx.ellipse(0,-20,34,26,0,0,7);cx.fill();cx.fillRect(-36,-44,72,9);cx.restore()},
  // Rows of small flags and one tall one. On Memorial Day it flies at half-staff until noon, as is the custom
  memorial(t,c,n,w,big){hillside(n,big);for(let i=0;i<(big?16:5);i++){const x=(i+R[i+4])/(big?16:5)*W;oak(x,ry(x,546,20,big?260:110,2.100)+4,74+R[i]*30,w,t,snowy(n[3],.4),shade(n[3],.5))}const half=now_().scene==='memorial'&&new Date().getHours()<12;for(const x of big?[.62]:[.4])usflag(x*W,602,big?300:232,w,t,c,half?1:0);front(n,big);for(let r=0;r<2;r++)for(let i=0;i<(big?20:6);i++){const x=(i+.35+r*.4)/(big?20:6)*W;usflag(x,ry(x,600,14,big?250:104,3.400)+14+r*20,34+r*7,w,t,c)}},
  veterans(...a){BIOME.memorial(...a)},
  // A park party with pennants, lanterns and a sunrise-colored field
  juneteenth(t,c,n,w,big){hillside(n,big);for(let i=0;i<(big?14:5);i++){const x=(i+R[i+4])/(big?14:5)*W;oak(x,ry(x,546,20,big?260:110,2.100)+4,90+R[i]*36,w,t,snowy(n[3],.4),shade(n[3],.5))}banner(t,c,w,big,['#d63a45','#ffffff','#2f56a8'],pennant,big?26:24);tulips(big?60:18,602,14,big?250:104,3.400,['#e0424c','#ffffff','#ffc94d'],w,t,c);front(n,big)},
  // Red lanterns and fireworks
  lunar(t,c,n,w,big){fireworks(t,c,['#ffd24a','#ff5a4f','#ffb03b'],big?6:3);hillside(n,big);for(let i=0;i<(big?10:4);i++){const x=(i+.2+R[i+2]*.6)/(big?10:4)*W;oak(x,ry(x,550,20,big?260:110,2.100)+4,106+R[i]*36,w,t,snowy(paintIn(i%2?'#f3a9b4':'#e9808f',c),.4),paintIn('#4a2620',c))}banner(t,c,w,big,['#e0322c'],lantern,big?25:22);front(n,big);if(!c.snow)falling(t,big?20:7,w,['#ffd0d6','#f7a5b0'].map(k=>paintIn(k,c)),()=>cx.ellipse(0,0,5,3.200,0,0,7))},
  // Domes, a crescent and glowing lanterns
  eid(t,c,n,w,big){ridge(snowy(n[0],.5),492,14,big?230:96,.5);const dome=(x,y,s,col)=>{cx.fillStyle=col;cx.fillRect(x-s*.5,y-s*.5,s,s*.6);cx.beginPath();cx.moveTo(x-s*.46,y-s*.48);cx.bezierCurveTo(x-s*.62,y-s*.95,x-s*.1,y-s*1.020,x,y-s*1.280);cx.bezierCurveTo(x+s*.1,y-s*1.020,x+s*.62,y-s*.95,x+s*.46,y-s*.48);cx.fill();cx.fillStyle=lit(c)?'#ffd98a':mix(col,'#ffffff',.35);for(const k of[-.28,0,.28]){cx.beginPath();cx.moveTo(x+k*s-s*.07,y+s*.02);cx.lineTo(x+k*s-s*.07,y-s*.2);cx.quadraticCurveTo(x+k*s,y-s*.38,x+k*s+s*.07,y-s*.2);cx.lineTo(x+k*s+s*.07,y+s*.02);cx.fill()}},tower=(x,y,h,col)=>{cx.fillStyle=col;cx.fillRect(x-7,y-h,14,h+10);cx.fillRect(x-11,y-h*.72,22,6);cx.beginPath();cx.moveTo(x-9,y-h);cx.quadraticCurveTo(x-5,y-h-18,x,y-h-32);cx.quadraticCurveTo(x+5,y-h-18,x+9,y-h);cx.fill()};
    const a=paintIn(n[1],c),b=paintIn(n[2],c);for(const[x,s]of big?[[.2,130],[.5,190],[.78,140]]:[[.62,130]]){tower(x*W-s*.8,566,s*1.500,a);tower(x*W+s*.8,566,s*1.500,a);dome(x*W,566,s,b)}ridge(snowy(n[1],.5),570,14,big?260:110,2.100);banner(t,c,w,big,['#e9c46a','#5fd0b8','#f0a35a'],lantern,big?23:20);front(n,big)},
  // A menorah on the hill, with one more candle lit each night
  hanukkah(t,c,n,w,big){hillside(n,big);for(let i=0;i<(big?14:5);i++){const x=(i+R[i+4])/(big?14:5)*W;pine(x,ry(x,546,20,big?260:110,2.100)+4,70+R[i]*30,w,t,snowy(n[3],.4))}front(n,big);const X=W*.5,Y=ry(X,600,14,big?250:104,3.400)+10,s=big?1.700:1.150,gold=paintIn('#e2bd5a',c),k=now_().candles||1;cx.save();cx.translate(X,Y);cx.scale(s,s);line(gold,6);cx.beginPath();cx.moveTo(-24,0);cx.lineTo(24,0);cx.moveTo(0,0);cx.lineTo(0,-112);cx.stroke();cx.lineWidth=5;for(let i=1;i<5;i++){cx.beginPath();cx.arc(0,-92,i*22,0,Math.PI);cx.stroke()}
    for(let i=-4;i<5;i++){const x=i*22,y=i?-92:-112,on=!i||4-i<k;cx.fillStyle=gold;cx.fillRect(x-7,y-3,14,5);cx.fillStyle=paintIn('#f7fbff',c);cx.fillRect(x-3.500,y-25,7,23);if(on){if(lit(c))glow(x,y-34,26,'#ffcf6a',.6);const f=Math.sin(t*8+i*2)*1.200+w*4*Math.sin(t*5);cx.fillStyle='#ffb52e';cx.beginPath();cx.moveTo(x-4,y-28);cx.quadraticCurveTo(x-5,y-36,x+f,y-45);cx.quadraticCurveTo(x+5,y-36,x+4,y-28);cx.quadraticCurveTo(x,y-24,x-4,y-28);cx.fill()}}cx.restore()},
});
const star5=(x,y,r,col)=>{cx.fillStyle=col;cx.beginPath();for(let i=0;i<10;i++){const a=i*.6283-1.571,q=r*(i%2?.42:1);cx.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}cx.fill()};
/* The scenes in festivals.js draw with the same brushes. W and air change all the time, so they are looked up when needed. */
Object.assign(BIOME,festivalScenes({cx,R,mix,ridge,ry,dot,line,glow,shade,snowy,paintIn,lit,strung,pennant,lantern,banner,falling,hillside,front,tulips,oak,pine,pineLean,palm,grass,usflag,shine,bunny,star5,get W(){return W},get air(){return air}}));
/* Plants on the near ground, in front of everything: [across, height] beside the calendar, then full screen */
const NEAR={shore:[[[.15,185]],[[.1,210],[.47,250],[.56,180],[.93,240]]],desert:[[[.15,132],[.88,84]],[[.08,190],[.33,120],[.66,150],[.94,210]]],jungle:[[[.06,120],[.94,130]],[[.04,190],[.28,130],[.52,120],[.74,140],[.97,200]]],bayou:[[[.04,74],[.97,84]],[[.03,110],[.34,80],[.56,84],[.98,120]]]};
const funnel=t=>{const n=54,fx=W>900?W*.6:W*.64,y0=235,y1=585;
  for(let i=0;i<n;i++){const k=i/n,r=(9+(1-k)**2.200*(W>900?190:120)),x=fx+Math.sin(k*3.200+t*.7)*34*k+Math.sin(t*2.100+k*9)*7;cx.fillStyle=mix('#2a332f','#78826a',.5+.5*Math.sin(t*9-k*30))+(k>.9?'99':'dd');cx.beginPath();cx.ellipse(x,y0+k*(y1-y0),r,r*.24+5,0,0,7);cx.fill()}
  for(let i=0;i<6;i++)cx.drawImage(i%2?puff.a:puff.b,fx-330+i*85+Math.sin(t*.5+i)*18,118+R[i]*46,250,150);
  const bx=fx+Math.sin(3.200+t*.7)*34;for(let i=0;i<34;i++){const a=t*(3+R[i]*3)+i,r=20+R[i+9]*85;cx.globalAlpha=.55;cx.fillStyle=i%2?'#5e6250':'#3a3f35';cx.beginPath();cx.arc(bx+Math.cos(a)*r,y1-6+Math.sin(a)*13-R[i+30]*46,5+R[i+50]*15,0,7);cx.fill()}cx.globalAlpha=1};
const makeBolt=()=>{const b=[],go=(x,y,e,w)=>{const p=[[x,y]];while(y<e){y+=16+Math.random()*26;x+=(Math.random()-.5)*50;p.push([x,y]);if(w>3&&Math.random()<.24)go(x,y,y+90+Math.random()*90,w*.45)}b.push([p,w])};go(W*(.35+Math.random()*.5),180,560,5);return b};

/* The moon as it really looks tonight: a dark disc, with only the sunlit part bright.
   North of the equator a growing moon is lit on the right. South of it, on the left. */
const moon=(x,y,r)=>{const{lit,waxing}=P.moon,side=waxing!==P.south?1:-1;
  if(lit>.03){const G=cx.createRadialGradient(x,y,r*.8,x,y,r*3.400);G.addColorStop(0,'#dce6f2');G.addColorStop(1,'#dce6f200');cx.globalAlpha=.08+.45*lit;cx.fillStyle=G;cx.fillRect(x-r*4,y-r*4,r*8,r*8);cx.globalAlpha=1}   // a fuller moon glows more
  cx.save();cx.translate(x,y);
  cx.fillStyle=mix(mix(P.s1,P.s2,y/560),'#8fa3bb',.1);cx.beginPath();cx.arc(0,0,r,0,7);cx.fill();       // the part in shadow, faintly visible
  // The lit part: half a circle on the bright side, closed by the curved edge of the shadow
  cx.scale(side,1);cx.beginPath();cx.arc(0,0,r,-Math.PI/2,Math.PI/2);cx.ellipse(0,0,Math.abs(1-2*lit)*r,r,0,Math.PI/2,-Math.PI/2,lit<.5);cx.closePath();cx.scale(side,1);
  cx.fillStyle='#dce6f2';cx.fill();cx.clip();
  if(P.south)cx.rotate(Math.PI);cx.fillStyle='#b9c6d6';for(const[a,b,z]of[[-.3,-.2,.2],[.25,.3,.26],[.35,-.35,.13]]){cx.beginPath();cx.arc(a*r,b*r,z*r,0,7);cx.fill()}
  cx.restore()};

/* ---- One frame ---- */
const paint=t=>{
  const{c,ph}=P,calm=now_().fx==='calm',gust=gustAt(t),big=W>900;
  // Sky
  let G=cx.createLinearGradient(0,0,0,560);G.addColorStop(0,P.s1);G.addColorStop(1,P.s2);cx.fillStyle=G;cx.fillRect(0,0,W,H);
  // Stars, then sun or moon
  if(ph==='night'&&c.cloud<.8)for(let i=0;i<(big?170:60);i++){cx.globalAlpha=.35+.6*Math.abs(Math.sin(t*(.4+R[i])+i));cx.fillStyle='#fff';cx.fillRect(R[i+200]*W,R[i+420]*440,2+R[i]*2,2+R[i]*2)}cx.globalAlpha=1;
  if(c.dark<.5){const sx=big?W*.68:W*.33,sy=ph==='sunset'?430:big?300:345,r=big?78:50;
    if(ph==='night')moon(sx,sy,r);
    else{cx.save();cx.translate(sx,sy);cx.rotate(t*.03);cx.fillStyle=ph==='sunset'?'#ffe0a0':'#fffbe2';cx.globalAlpha=.13*(1-c.dark*2)*(c.fog?.3:1);for(let i=0;i<12;i++){cx.rotate(.5236);cx.beginPath();cx.moveTo(-r*.3,0);cx.lineTo(-r*1.600,-r*9);cx.lineTo(r*1.600,-r*9);cx.lineTo(r*.3,0);cx.fill()}cx.restore();
    G=cx.createRadialGradient(sx,sy,r*.8,sx,sy,r*3.400);const q=ph==='sunset'?'#ffd98a':'#fff7cf';G.addColorStop(0,q+'88');G.addColorStop(1,q+'00');cx.fillStyle=G;cx.fillRect(sx-r*4,sy-r*4,r*8,r*8);cx.fillStyle=q;cx.beginPath();cx.arc(sx,sy,r,0,7);cx.fill()}}
  if(c.spiral)spiral(t);else clouds(t,c);
  // Lightning sits between the clouds and the land
  let flash=0;if(c.bolt&&!calm){if(t>nextBolt){bolt={t,b:makeBolt()};nextBolt=t+c.bolt*(.7+Math.random()*.8)}if(bolt){const k=(t-bolt.t)/.55;if(k<1){flash=(1-k)**2;cx.fillStyle=`rgba(214,228,255,${flash*.42})`;cx.fillRect(0,0,W,H);cx.lineJoin='round';for(const[p,w]of bolt.b)for(const[lw,col]of[[w*4,`rgba(170,200,255,${flash*.35})`],[w,`rgba(255,255,255,${Math.min(1,flash*1.600)})`]]){cx.lineWidth=lw;cx.strokeStyle=col;cx.beginPath();p.forEach((q,i)=>i?cx.lineTo(...q):cx.moveTo(...q));cx.stroke()}}}}
  el.flash.style.opacity=flash*.22;
  if(c.funnel)funnel(t);
  // Land or sea
  const sn=!!c.snow,sc=P.sc;
  if(sc==='shore'){
    if(c.wind<.75)ridge(sn?mix(P.a,'#ffffff',.6):P.a,470,16,big?210:74,.6);
    const A=6+gust*gust*46,sea=t*.7+air*2.300;
    for(let i=0;i<4;i++){const y=506+i*36,L=(big?120:74)+i*18,p=i*1.900,tt=-sea*(1+i*.12);ridge(mix(P.b,i%2?'#ffffff':P.g,i%2?.07:i*.13),y,A*(.6+i*.2),L,p,tt);
      if(gust>.4){cx.strokeStyle=`rgba(255,255,255,${.25+gust*.5})`;cx.lineWidth=2+gust*6;cx.lineCap='round';cx.beginPath();for(let x=0;x<=W;x+=12){const yy=y+Math.sin(x/L+p+tt)*A*(.6+i*.2)+Math.sin(x/L*2.300+p*2-tt*1.400)*A*(.6+i*.2)*.35;yy<y-A*.22?cx.lineTo(x,yy):cx.moveTo(x,yy)}cx.stroke()}
      else{cx.strokeStyle='rgba(255,255,255,.28)';cx.lineWidth=4;cx.lineCap='round';cx.beginPath();for(let j=0;j<(big?7:2);j++){const x=(R[i*9+j]*W+t*9)%(W+90)-60;cx.moveTo(x,y+14);cx.lineTo(x+60+R[j]*40,y+14)}cx.stroke()}
      if(i===1&&c.wind<.75){const bx=big?W*.8:W*.72,yy=y+Math.sin(bx/L+p+tt)*A*.8;cx.save();cx.translate(bx,yy);cx.rotate(Math.sin(sea*1.200)*(.03+gust*.4)+gust*.12);cx.scale(1.050,1.050);cx.fillStyle=mix('#ffffff','#5c6a70',c.dark);cx.fill(new Path2D('M-36 0h74l-14 20h-46zM-2-92v86h-40z'));cx.fillStyle=P.ac;cx.fill(new Path2D('M5-76v70h30z'));cx.restore()}
      if(gust>.7&&!calm)for(let j=0;j<(big?26:9);j++){const a=(t*1.500+R[j+i*20])%1,x=R[j+i*30+300]*W+a*70;cx.globalAlpha=(1-a)*.6;cx.fillStyle='#fff';cx.beginPath();cx.arc(x,y-A*.6-a*70*R[j+9]+a*a*40,3+R[j]*6,0,7);cx.fill()}cx.globalAlpha=1}
  }else if(sc==='hills'){
    ridge(sn?mix(P.a,'#ffffff',.62):dormant(P.a,.45),478,26,big?190:88,.4);const hx=big?W*.78:W*.78,hy=ry(hx,540,24,big?230:96,2.200);
    ridge(sn?mix(P.b,'#ffffff',.55):dormant(P.b,.5),540,24,big?230:96,2.200);
    cx.fillStyle=mix('#ffffff','#4b565c',c.dark*.8+(ph==='night'?.35:0));cx.fillRect(hx-44,hy-52,88,66);cx.fillStyle=sn?'#fff':P.ac;cx.beginPath();cx.moveTo(hx-56,hy-50);cx.lineTo(hx,hy-94);cx.lineTo(hx+56,hy-50);cx.fill();
    cx.fillStyle=ph!=='day'||c.dark>.5?`rgba(255,212,110,${c.wind>.75&&Math.sin(t*17)*Math.sin(t*5)>.55?.25:1})`:mix(P.b,'#0a1a20',.6);cx.fillRect(hx-30,hy-36,20,20);cx.fillRect(hx+10,hy-36,20,20);
    for(const x of big?[.42,.47,.55,.66,.9,.95]:[.1,.24,.54])pine(x*W,ry(x*W,560,24,big?230:96,2.200),92+R[x*100|0]*44,gust,t,mix(P.b,'#08181a',.55));
    (big?[.05,.12,.2,.29,.35,.6,.7,.86]:[.17,.37,.46]).forEach((x,i)=>tree(x*W,ry(x*W,560,24,big?230:96,2.200)+4,104+R[i+12]*34,gust,t,mix(P.b,'#2f7a4a',.45),mix(P.b,'#1a1412',.7),i+4));leaffall(t,big,gust,c);
  }else if(BIOME[sc])BIOME[sc](t,c,P.n,gust,big);
  else{
    const m=[[-60,560],[W*.16,390],[W*.3,470],[W*.55,300],[W*.76,450],[W*.9,370],[W+80,560]];cx.fillStyle=P.a;cx.beginPath();m.forEach((p,i)=>i?cx.lineTo(...p):cx.moveTo(...p));cx.lineTo(W,H);cx.lineTo(0,H);cx.fill();
    cx.fillStyle=mix('#ffffff',P.s2,c.dark*.5);for(const i of[1,3,5]){const a=m[i-1],b=m[i],d=m[i+1],f=sn?.62:.16+P.y.cold*.4,x1=b[0]+(a[0]-b[0])*f,y1=b[1]+(a[1]-b[1])*f,x2=b[0]+(d[0]-b[0])*f,y2=b[1]+(d[1]-b[1])*f,w=x2-x1;cx.beginPath();cx.moveTo(b[0],b[1]);cx.lineTo(x2,y2);cx.lineTo(x1+w*.72,y2-22);cx.lineTo(x1+w*.5,Math.max(y1,y2)+6);cx.lineTo(x1+w*.3,y1-20);cx.lineTo(x1,y1);cx.fill()}
    ridge(sn?mix(P.b,'#ffffff',.5):P.b,566,18,big?200:90,1);
    for(let i=0;i<(big?26:8);i++){const x=(i+.5+R[i]*.5)/(big?26:8)*W;i%4===2?tree(x,ry(x,580,18,big?200:90,1)+3,66+R[i+7]*40,gust,t,mix(P.b,'#5f9a4a',.4),mix(P.b,'#e8e4da',.4),i*5):pine(x,ry(x,580,18,big?200:90,1),64+R[i+7]*56,gust,t,mix(P.b,P.g,.65))}leaffall(t,big,gust,c);
  }
  // Rolling fog
  if(c.fog)for(let i=0;i<5;i++){const y=360+i*62,o=Math.sin(t*.13+i*2)*70;G=cx.createLinearGradient(0,y-80,0,y+90);const f=mix(P.s2,'#ffffff',.35);G.addColorStop(0,f+'00');G.addColorStop(.5,f+'b8');G.addColorStop(1,f+'00');cx.fillStyle=G;cx.fillRect(0,y-80,W,170);cx.globalAlpha=.5;for(let j=0;j<(big?7:3);j++)cx.drawImage(puff.f,j*250-120+o,y-70,420,140);cx.globalAlpha=1}
  // Near ground carries the weather numbers, with plants in front
  for(const[x,h]of(NEAR[sc]||[[],[]])[+big])(sc==='shore'?palm:sc==='desert'?cactus:fern)(x*W,ry(x*W,652,17,big?230:92,.9),h,gust,t,mix(P.g,'#04141a',.5));
  if(sn)ridge('#f4f8fa',642,17,big?230:92,.9);ridge(P.g,sn?664:652,17,big?230:92,.9);
  // Rain and snow stop at the near ground, so the temperatures stay readable
  cx.save();cx.beginPath();cx.rect(0,0,W,650);cx.clip();
  // Rain: more wind means flatter, faster streaks
  if(c.rain){const n=Math.round(c.rain*(big?2.600:1)*(calm?.5:1)),sl=.08+gust*gust*1.900,v=(780+c.wind*650)*(calm?.6:1),L=20+c.wind*34;
    for(let q=0;q<2;q++){cx.strokeStyle=q?'rgba(225,238,245,.5)':'rgba(200,220,232,.26)';cx.lineWidth=q?2.200:1.400;cx.beginPath();const z=W+H*sl;for(let i=q;i<n;i+=2){const y=(R[i%2600]*H+t*v*(.8+R[(i+500)%2600]*.4))%(H+60)-40,x=(R[(i+1100)%2600]*z+y*sl)%z-H*sl*.5;cx.moveTo(x,y);cx.lineTo(x-L*sl,y-L)}cx.stroke()}}
  if(c.snow){cx.fillStyle='#fff';for(let i=0;i<c.snow*(big?2.600:1);i++){const r=1.500+R[i]*4.500,y=(R[i+700]*H+t*(28+r*15))%(H+20)-10,x=(R[i+1500]*W+Math.sin(t*.8+i)*22+t*12+air*60)%(W+20)-10;cx.globalAlpha=.5+R[i]*.5;cx.beginPath();cx.arc(x,y,r,0,7);cx.fill()}cx.globalAlpha=1}
  cx.restore();
  // Leaves and debris in strong wind
  if(c.wind>.55){for(let i=0;i<(c.wind>.75?22:9)*(big?2:1);i++){const z=W+200,x=(R[i+40]*z+air*(260+R[i]*380))%z-100,y=230+R[i+80]*400+Math.sin(t*3+i)*30;cx.save();cx.translate(x,y);cx.rotate(t*(5+R[i]*7)+i);cx.fillStyle=i%3?'#2a2f27':'#6f5a3a';cx.fillRect(-7,-2.500,14,5+(i%5===0&&c.wind>.75?6:0));cx.restore()}}
  // Dark edges make severe weather close in
  if(c.dark>.8){G=cx.createRadialGradient(W*.55,430,W*.3,W*.55,430,Math.max(W*.8,640));G.addColorStop(0,'rgba(0,0,0,0)');G.addColorStop(1,'rgba(3,7,12,.5)');cx.fillStyle=G;cx.fillRect(0,0,W,H)}
};
/* Run at about 30 frames a second, and only while the page is visible */
/* If the screen takes long to show each frame, leave twice that time free between frames, so taps stay quick */
let last=0,clk=6,drew=0,cost=16;let raf=0;const loop=n=>{raf=requestAnimationFrame(loop);if(drew){cost+=(Math.min(200,n-drew)-cost)*.1;drew=0}if(!P.c||n-last<(cost<40?31:Math.min(250,cost*2))||document.hidden||now_().paused)return;const dt=Math.min(.3,(n-last)/1000)*(now_().fx==='calm'?.45:1);clk+=dt;air+=dt*gustAt(clk);last=drew=n;if(!still.matches)paint(clk)};

return{
  refresh(){palette();paint(clk)},                                             // call after any change in weather, time of day or look
  size(w){cv.width=W=w;bolt=null;nextBolt=clk+.6;if(P.c)paint(clk)},                  // 410 beside the calendar, 1600 full screen
  start(){if(!raf)raf=requestAnimationFrame(loop)},
  stop(){cancelAnimationFrame(raf);raf=0}};
}
