'use strict';
/* شخصيات وستيكرز أصلية مرسومة بالكود (لا صور ولا شخصيات محمية). كل رسمة داخل مربع من -1 إلى 1 وتتحرك بالزمن t. */
(()=>{
const TAU=Math.PI*2,INK='#15120c',WHITE='#ffffff';
const circ=(c,x,y,r,f)=>{c.beginPath();c.arc(x,y,r,0,TAU);if(f){c.fillStyle=f;c.fill()}};
const ell=(c,x,y,rx,ry,f,rot=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,rot,0,TAU);if(f){c.fillStyle=f;c.fill()}};
const rr=(c,x,y,w,h,r,f)=>{c.beginPath();c.roundRect(x,y,w,h,r);if(f){c.fillStyle=f;c.fill()}};
const poly=(c,pts,f)=>{c.beginPath();pts.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.closePath();if(f){c.fillStyle=f;c.fill()}};
const line=(c,pts,w,col,cap='round')=>{c.beginPath();pts.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.lineWidth=w;c.strokeStyle=col;c.lineCap=cap;c.lineJoin='round';c.stroke()};
const blink=t=>((t%3.4)<.13);
function eye(c,x,y,r,t,look=0){ if(blink(t)){line(c,[[x-r,y],[x+r,y]],r*.35,INK);return}
 circ(c,x,y,r,WHITE);circ(c,x+Math.sin(t*1.3)*r*.22+look*r*.2,y+Math.cos(t*1.7)*r*.1,r*.52,INK);circ(c,x+r*.18,y-r*.22,r*.17,WHITE)}
function smile(c,x,y,w,t,open=true){const o=open?(.5+.5*Math.sin(t*5))*.16:0;c.beginPath();c.moveTo(x-w,y);c.quadraticCurveTo(x,y+w*(.9+o*2),x+w,y);c.quadraticCurveTo(x,y+w*.25,x-w,y);c.fillStyle=INK;c.fill()}
const shade=(col,k)=>{const m=/^#([0-9a-f]{6})$/i.exec(col||'');if(!m)return col;const n=parseInt(m[1],16);let r=n>>16,g=(n>>8)&255,b=n&255;const f=v=>Math.max(0,Math.min(255,Math.round(k>0?v+(255-v)*k:v*(1+k))));return'#'+[f(r),f(g),f(b)].map(v=>v.toString(16).padStart(2,'0')).join('')};

const ART={
 /* ---------- شخصيات ---------- */
 robot(c,t,A,B){
  const w=Math.sin(t*4)*.35;
  line(c,[[0,-.62],[0,-.88]],.07,INK);circ(c,0,-.92,.1+.02*Math.sin(t*6),B);
  rr(c,-.5,.5,1,.52,.2,shade(A,-.12));
  c.save();c.translate(.62,.62);c.rotate(-.5+w);rr(c,-.08,-.05,.16,.5,.08,A);c.restore();
  c.save();c.translate(-.62,.62);c.rotate(.5-w);rr(c,-.08,-.05,.16,.5,.08,A);c.restore();
  rr(c,-.74,-.62,1.48,1.2,.3,A);rr(c,-.84,-.2,.14,.4,.07,shade(A,-.2));rr(c,.7,-.2,.14,.4,.07,shade(A,-.2));
  rr(c,-.58,-.44,1.16,.72,.2,INK);
  for(const x of[-.27,.27]){ if(blink(t))line(c,[[x-.12,-.08],[x+.12,-.08]],.05,B);else{circ(c,x,-.08,.14,B);circ(c,x+.04,-.13,.04,WHITE)}}
  line(c,[[-.18,.16],[-.06,.2],[.06,.16],[.18,.2]],.045,B);
  rr(c,-.16,.7,.32,.18,.06,B);
 },
 blob(c,t,A,B){
  const sq=1+.04*Math.sin(t*4);c.save();c.translate(0,.95);c.scale(1/sq,sq);c.translate(0,-.95);
  c.beginPath();c.moveTo(-.8,.2);c.bezierCurveTo(-.9,-.7,-.3,-.95,0,-.95);c.bezierCurveTo(.3,-.95,.9,-.7,.8,.2);c.bezierCurveTo(.78,.75,.5,.95,0,.95);c.bezierCurveTo(-.5,.95,-.78,.75,-.8,.2);c.fillStyle=A;c.fill();
  ell(c,0,.55,.45,.32,shade(A,.35));
  eye(c,-.28,-.22,.2,t);eye(c,.28,-.22,.2,t);
  ell(c,-.5,.05,.1,.06,'rgba(255,120,120,.45)');ell(c,.5,.05,.1,.06,'rgba(255,120,120,.45)');
  smile(c,0,.12,.26,t);
  c.save();c.translate(.78,.1);c.rotate(Math.sin(t*5)*.4);ell(c,.1,.1,.1,.2,A);c.restore();
  ell(c,-.9,.12,.1,.2,A,.3);c.restore();
  ell(c,-.35,1.0,.22,.1,shade(A,-.2));ell(c,.35,1.0,.22,.1,shade(A,-.2));
 },
 cat(c,t,A,B){
  const ear=Math.sin(t*3)*.03;
  poly(c,[[-.78,-.15],[-.72,-.95-ear],[-.2,-.62]],A);poly(c,[[.78,-.15],[.72,-.95+ear],[.2,-.62]],A);
  poly(c,[[-.66,-.3],[-.64,-.75],[-.34,-.58]],B);poly(c,[[.66,-.3],[.64,-.75],[.34,-.58]],B);
  ell(c,0,.1,.88,.75,A);
  eye(c,-.34,-.05,.2,t);eye(c,.34,-.05,.2,t);
  poly(c,[[-.09,.14],[.09,.14],[0,.25]],'#e86fa0');
  line(c,[[0,.25],[0,.34]],.035,INK);c.beginPath();c.moveTo(0,.34);c.quadraticCurveTo(-.12,.46,-.24,.36);c.moveTo(0,.34);c.quadraticCurveTo(.12,.46,.24,.36);c.lineWidth=.04;c.strokeStyle=INK;c.lineCap='round';c.stroke();
  const wv=Math.sin(t*4)*.04;
  for(const s of[-1,1]){line(c,[[s*.5,.22],[s*1.05,.1+wv]],.03,INK);line(c,[[s*.5,.3],[s*1.05,.34-wv]],.03,INK)}
 },
 owl(c,t,A,B){
  const fl=Math.sin(t*5)*.12;
  poly(c,[[-.6,-.75],[-.45,-1],[-.25,-.8]],shade(A,-.15));poly(c,[[.6,-.75],[.45,-1],[.25,-.8]],shade(A,-.15));
  ell(c,0,.1,.82,.88,A);ell(c,0,.42,.5,.45,shade(A,.4));
  c.save();c.translate(-.8,.15);c.rotate(fl);ell(c,0,.2,.16,.42,shade(A,-.2));c.restore();
  c.save();c.translate(.8,.15);c.rotate(-fl);ell(c,0,.2,.16,.42,shade(A,-.2));c.restore();
  circ(c,-.33,-.15,.3,B);circ(c,.33,-.15,.3,B);eye(c,-.33,-.15,.2,t);eye(c,.33,-.15,.2,t);
  poly(c,[[-.1,.05],[.1,.05],[0,.28]],'#f4b749');
  for(let i=0;i<3;i++)for(const x of[-.2,.2])c.beginPath(),c.arc(x,.45+i*.14,.07,0,Math.PI),c.lineWidth=.03,c.strokeStyle=shade(A,-.1),c.stroke();
  poly(c,[[-.25,.95],[-.1,.95],[-.17,1.02]],'#f4b749');poly(c,[[.25,.95],[.1,.95],[.17,1.02]],'#f4b749');
 },
 ghost(c,t,A,B){
  c.beginPath();c.moveTo(-.75,.85);c.lineTo(-.75,-.1);c.bezierCurveTo(-.75,-.95,.75,-.95,.75,-.1);c.lineTo(.75,.85);
  const n=4,w=1.5/n;for(let i=0;i<n;i++){const x0=.75-i*w;c.quadraticCurveTo(x0-w/2,.85+(i%2?-.2:.2)+Math.sin(t*5+i)*.05,x0-w,.85)}
  c.closePath();c.fillStyle=A;c.fill();
  ell(c,-.28,-.15,.14,.2,INK);ell(c,.28,-.15,.14,.2,INK);circ(c,-.24,-.22,.04,WHITE);circ(c,.32,-.22,.04,WHITE);
  ell(c,0,.25,.1,.12+.04*Math.sin(t*4),INK);ell(c,-.5,.08,.1,.06,'rgba(255,120,150,.4)');ell(c,.5,.08,.1,.06,'rgba(255,120,150,.4)');
 },
 alien(c,t,A,B){
  line(c,[[-.35,-.7],[-.55+Math.sin(t*4)*.08,-1]],.05,A);line(c,[[.35,-.7],[.55-Math.sin(t*4)*.08,-1]],.05,A);circ(c,-.55+Math.sin(t*4)*.08,-1,.08,B);circ(c,.55-Math.sin(t*4)*.08,-1,.08,B);
  c.beginPath();c.moveTo(0,-.8);c.bezierCurveTo(.95,-.8,.95,.2,.25,.9);c.quadraticCurveTo(0,1.02,-.25,.9);c.bezierCurveTo(-.95,.2,-.95,-.8,0,-.8);c.fillStyle=A;c.fill();
  c.save();c.translate(-.38,-.1);c.rotate(.45);ell(c,0,0,.2,.32,INK);ell(c,-.05,-.1,.05,.08,WHITE);c.restore();
  c.save();c.translate(.38,-.1);c.rotate(-.45);ell(c,0,0,.2,.32,INK);ell(c,.05,-.1,.05,.08,WHITE);c.restore();
  c.beginPath();c.arc(0,.4,.14,.2,Math.PI-.2);c.lineWidth=.04;c.strokeStyle=INK;c.lineCap='round';c.stroke();
 },
 /* ---------- ستيكرز ---------- */
 rocket(c,t,A,B){
  c.save();c.rotate(Math.PI/4*.0);
  const f=.75+.25*Math.sin(t*22);
  c.beginPath();c.moveTo(-.2,.55);c.quadraticCurveTo(0,.55+.9*f,.2,.55);c.quadraticCurveTo(0,.7,-.2,.55);c.fillStyle='#ff8a2b';c.fill();
  c.beginPath();c.moveTo(-.12,.55);c.quadraticCurveTo(0,.55+.5*f,.12,.55);c.fillStyle='#ffd45a';c.fill();
  poly(c,[[-.38,.2],[-.75,.7],[-.3,.58]],B);poly(c,[[.38,.2],[.75,.7],[.3,.58]],B);
  c.beginPath();c.moveTo(0,-1);c.bezierCurveTo(.62,-.55,.5,.2,.38,.62);c.lineTo(-.38,.62);c.bezierCurveTo(-.5,.2,-.62,-.55,0,-1);c.fillStyle=A;c.fill();
  c.beginPath();c.moveTo(0,-1);c.bezierCurveTo(.2,-.8,.3,-.6,.32,-.45);c.lineTo(-.32,-.45);c.bezierCurveTo(-.3,-.6,-.2,-.8,0,-1);c.fillStyle=B;c.fill();
  circ(c,0,-.1,.2,INK);circ(c,0,-.1,.14,'#7fd4ff');circ(c,-.05,-.15,.04,WHITE);
  rr(c,-.4,.55,.8,.1,.05,shade(A,-.25));c.restore();
 },
 bulb(c,t,A,B){
  const g=.5+.5*Math.sin(t*3);
  for(let i=0;i<8;i++){const a=i*TAU/8-Math.PI/2+.2,r1=.85,r2=.98+.1*g;line(c,[[Math.cos(a)*r1,-.2+Math.sin(a)*r1],[Math.cos(a)*r2,-.2+Math.sin(a)*r2]],.06,A)}
  c.beginPath();c.arc(0,-.2,.58,Math.PI*.75,Math.PI*.25);c.lineTo(.2,.52);c.lineTo(-.2,.52);c.closePath();c.fillStyle=shade(A,.2+.15*g);c.fill();
  c.beginPath();c.arc(-.2,-.35,.2,Math.PI*1.1,Math.PI*1.7);c.lineWidth=.06;c.strokeStyle='rgba(255,255,255,.7)';c.lineCap='round';c.stroke();
  line(c,[[-.14,-.1],[0,.25],[.14,-.1]],.035,'rgba(120,80,0,.6)');
  rr(c,-.22,.52,.44,.14,.05,B);rr(c,-.2,.68,.4,.12,.05,shade(B,-.2));rr(c,-.1,.8,.2,.1,.05,shade(B,-.35));
 },
 heart(c,t,A,B){
  const k=1+.08*Math.pow(Math.max(0,Math.sin(t*5)),3);c.save();c.scale(k,k);
  c.beginPath();c.moveTo(0,.85);c.bezierCurveTo(-1.2,.1,-.85,-.85,0,-.38);c.bezierCurveTo(.85,-.85,1.2,.1,0,.85);c.fillStyle=A;c.fill();
  c.beginPath();c.arc(-.42,-.3,.2,Math.PI*1.05,Math.PI*1.6);c.lineWidth=.07;c.strokeStyle='rgba(255,255,255,.65)';c.lineCap='round';c.stroke();c.restore();
 },
 star(c,t,A,B){
  c.save();c.rotate(Math.sin(t*3)*.12);c.beginPath();for(let i=0;i<10;i++){const r=i%2?.5:1,a=i*Math.PI/5-Math.PI/2;c[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r+.05)}c.closePath();c.fillStyle=A;c.lineJoin='round';c.fill();c.lineWidth=.1;c.strokeStyle=A;c.stroke();
  eye(c,-.17,.12,.1,t);eye(c,.17,.12,.1,t);c.beginPath();c.arc(0,.2,.12,.2,Math.PI-.2);c.lineWidth=.035;c.strokeStyle=INK;c.stroke();c.restore();
 },
 trophy(c,t,A,B){
  for(const s of[-1,1]){c.beginPath();c.arc(s*.62,-.28,.22,s>0?-Math.PI/2:Math.PI/2,s>0?Math.PI/2:-Math.PI/2,s<0);c.lineWidth=.08;c.strokeStyle=A;c.stroke()}
  c.beginPath();c.moveTo(-.55,-.7);c.lineTo(.55,-.7);c.quadraticCurveTo(.55,.2,0,.3);c.quadraticCurveTo(-.55,.2,-.55,-.7);c.fillStyle=A;c.fill();
  rr(c,-.08,.3,.16,.28,.03,shade(A,-.15));rr(c,-.34,.56,.68,.18,.06,B);rr(c,-.44,.72,.88,.16,.05,shade(B,-.25));
  const sh=(t*.8)%2;if(sh<1){c.save();c.globalAlpha=.7*Math.sin(sh*Math.PI);c.fillStyle='#fff';c.translate(-.55+sh*1.1,-.2);c.rotate(.5);c.fillRect(-.04,-.5,.1,.9);c.restore()}
  poly(c,Array.from({length:10},(_,i)=>{const r=i%2?.07:.17,a=i*Math.PI/5-Math.PI/2;return[Math.cos(a)*r,Math.sin(a)*r-.3]}),B);
 },
 megaphone(c,t,A,B){
  c.save();c.translate(-.1,.05);c.rotate(-.2);
  poly(c,[[-.6,-.2],[.4,-.7],[.4,.7],[-.6,.2]],A);rr(c,-.8,-.22,.3,.44,.08,B);rr(c,.32,-.78,.16,1.56,.07,shade(A,-.2));
  rr(c,-.55,.2,.2,.5,.07,shade(B,-.2));c.restore();
  for(let i=0;i<3;i++){const p=((t*1.2+i/3)%1);c.beginPath();c.arc(.5,0,.35+p*.5,-.7,.7);c.lineWidth=.07;c.strokeStyle=A;c.globalAlpha=1-p;c.lineCap='round';c.stroke();c.globalAlpha=1}
 },
 camera(c,t,A,B){
  rr(c,-.9,-.5,1.8,1.2,.2,A);rr(c,-.45,-.7,.7,.28,.08,shade(A,-.2));circ(c,0,.1,.5,INK);circ(c,0,.1,.38,B);circ(c,0,.1,.22,INK);circ(c,-.08,.02,.07,WHITE);
  rr(c,.55,-.38,.22,.14,.04,WHITE);const f=(t%2)<.12;if(f){circ(c,.66,-.31,.3,'rgba(255,255,255,.5)')}
 },
 clap(c,t,A,B){
  rr(c,-.85,-.15,1.7,1,.1,INK);rr(c,-.8,-.1,1.6,.9,.08,shade(A,-.55));
  for(let i=0;i<4;i++)poly(c,[[-.65+i*.4,.1],[-.35+i*.4,.1],[-.5+i*.4,.35],[-.8+i*.4,.35]],A);
  const o=Math.max(0,Math.sin(t*3))*.5;
  c.save();c.translate(-.85,-.15);c.rotate(-.1-o);rr(c,0,-.38,1.7,.36,.08,INK);
  for(let i=0;i<5;i++)poly(c,[[.1+i*.33,-.34],[.3+i*.33,-.34],[.18+i*.33,-.06],[-.02+i*.33,-.06]],i%2?WHITE:A);c.restore();
 },
 crown(c,t,A,B){
  poly(c,[[-.85,.55],[-.95,-.5],[-.4,-.05],[0,-.75],[.4,-.05],[.95,-.5],[.85,.55]],A);rr(c,-.88,.45,1.76,.3,.08,shade(A,-.2));
  for(const [x,y] of[[-.95,-.55],[0,-.82],[.95,-.55]])circ(c,x,y,.1,B);
  circ(c,-.4,.6,.08,B);circ(c,0,.6,.1,'#e5484d');circ(c,.4,.6,.08,B);
  const sh=(t*.9)%2;if(sh<1){c.save();c.globalAlpha=.6*Math.sin(sh*Math.PI);c.fillStyle='#fff';c.translate(-.8+sh*1.6,0);c.rotate(.5);c.fillRect(-.04,-.8,.1,1.6);c.restore()}
 },
 gem(c,t,A,B){
  const top=[[-.55,-.55],[.55,-.55],[.95,-.1],[0,.95],[-.95,-.1]];poly(c,top,A);
  poly(c,[[-.55,-.55],[-.25,-.1],[-.95,-.1]],shade(A,.3));poly(c,[[.55,-.55],[.95,-.1],[.25,-.1]],shade(A,-.15));poly(c,[[-.55,-.55],[.55,-.55],[.25,-.1],[-.25,-.1]],shade(A,.45));poly(c,[[-.25,-.1],[.25,-.1],[0,.95]],shade(A,-.05));
  const s=.5+.5*Math.sin(t*4);poly(c,[[.55,-.8],[.6,-.65],[.75,-.6],[.6,-.55],[.55,-.4],[.5,-.55],[.35,-.6],[.5,-.65]].map(([x,y])=>[x,y]),'rgba(255,255,255,'+(.4+.6*s)+')');
 },
 fire(c,t,A,B){
  const f=Math.sin(t*9)*.06,g=Math.sin(t*13+1)*.05;
  c.beginPath();c.moveTo(0,-1+f);c.bezierCurveTo(.2,-.5,.8,-.35,.75,.25);c.bezierCurveTo(.72,.8,.35,.98,0,.98);c.bezierCurveTo(-.35,.98,-.78,.8,-.75,.25);c.bezierCurveTo(-.72,-.1,-.45,-.3,-.35,-.6+g);c.bezierCurveTo(-.15,-.45,-.1,-.7,0,-1+f);c.fillStyle='#ff6a2b';c.fill();
  c.beginPath();c.moveTo(0,-.35+g);c.bezierCurveTo(.15,-.1,.5,.05,.45,.45);c.bezierCurveTo(.42,.8,.2,.9,0,.9);c.bezierCurveTo(-.2,.9,-.45,.8,-.45,.45);c.bezierCurveTo(-.45,.1,-.15,-.1,0,-.35+g);c.fillStyle=A;c.fill();
  c.beginPath();c.moveTo(0,.2);c.bezierCurveTo(.1,.35,.25,.4,.22,.65);c.bezierCurveTo(.2,.82,.1,.86,0,.86);c.bezierCurveTo(-.1,.86,-.22,.82,-.22,.65);c.bezierCurveTo(-.22,.4,-.1,.35,0,.2);c.fillStyle='#fff3b0';c.fill();
 },
 check(c,t,A,B){
  const p=Math.min(1,(t%3)/.5),pop=1+.1*Math.max(0,Math.sin(Math.min(1,(t%3)/.5)*Math.PI));c.save();c.scale(pop,pop);circ(c,0,0,.9,A);circ(c,0,0,.9,null);c.lineWidth=.06;c.strokeStyle=shade(A,.4);c.stroke();
  c.beginPath();const pts=[[-.4,.02],[-.1,.32],[.45,-.3]];const seg=[.35,.65];c.moveTo(...pts[0]);
  const l1=Math.min(1,p*2),l2=Math.max(0,p*2-1);c.lineTo(pts[0][0]+(pts[1][0]-pts[0][0])*l1,pts[0][1]+(pts[1][1]-pts[0][1])*l1);if(l2>0)c.lineTo(pts[1][0]+(pts[2][0]-pts[1][0])*l2,pts[1][1]+(pts[2][1]-pts[1][1])*l2);
  c.lineWidth=.2;c.strokeStyle=B;c.lineCap='round';c.lineJoin='round';c.stroke();c.restore();
 },
 bell(c,t,A,B){
  c.save();c.translate(0,-.8);c.rotate(Math.sin(t*7)*.25*Math.exp(-((t%2.4))*.9)+Math.sin(t*7)*.04);c.translate(0,.8);
  c.beginPath();c.moveTo(-.8,.5);c.quadraticCurveTo(-.6,.4,-.55,-.1);c.bezierCurveTo(-.5,-.75,.5,-.75,.55,-.1);c.quadraticCurveTo(.6,.4,.8,.5);c.closePath();c.fillStyle=A;c.fill();
  rr(c,-.85,.45,1.7,.16,.08,shade(A,-.2));circ(c,0,-.82,.1,shade(A,-.2));ell(c,-.28,-.1,.07,.3,'rgba(255,255,255,.45)',.2);
  circ(c,0,.72+Math.sin(t*7)*.04,.14,B);c.restore();
 },
 pin(c,t,A,B){
  const b=Math.abs(Math.sin(t*3))*.15;c.save();c.translate(0,-b);
  c.beginPath();c.moveTo(0,.95);c.bezierCurveTo(-.2,.6,-.75,.2,-.75,-.3);c.arc(0,-.3,.75,Math.PI,0);c.bezierCurveTo(.75,.2,.2,.6,0,.95);c.fillStyle=A;c.fill();circ(c,0,-.3,.3,B);c.restore();
  ell(c,0,.98,.3-b*.4,.07,'rgba(0,0,0,.35)');
 },
 play(c,t,A,B){
  const k=1+.05*Math.sin(t*4);c.save();c.scale(k,k);circ(c,0,0,.92,A);poly(c,[[-.28,-.45],[-.28,.45],[.5,0]],B);c.restore();
  const p=(t*.8)%1;circ(c,0,0,.92+p*.1,null);c.lineWidth=.05;c.strokeStyle=A;c.globalAlpha=1-p;c.stroke();c.globalAlpha=1;
 },
 chat(c,t,A,B){
  rr(c,-.9,-.7,1.8,1.2,.35,A);poly(c,[[-.45,.45],[-.2,.45],[-.5,.9]],A);
  for(let i=0;i<3;i++)circ(c,-.35+i*.35,-.1-Math.max(0,Math.sin(t*6-i*.8))*.12,.11,B);
 },
 bolt(c,t,A,B){
  const f=.6+.4*Math.abs(Math.sin(t*6));c.shadowColor=A;c.shadowBlur=.3*f*40;
  poly(c,[[.2,-1],[-.65,.1],[-.1,.1],[-.3,1],[.65,-.15],[.1,-.15]],A);c.shadowBlur=0;
  poly(c,[[.15,-.7],[-.35,.0],[.05,.0]],'rgba(255,255,255,.5)');
 },
 gift(c,t,A,B){
  const j=Math.max(0,Math.sin(t*5))*.06;
  rr(c,-.75,-.1,1.5,.95,.1,A);rr(c,-.82,-.4-j,1.64,.38,.1,shade(A,.12));rr(c,-.12,-.4-j,.24,1.25+j,.03,B);
  c.beginPath();c.ellipse(-.25,-.55-j,.28,.2,-.5,0,TAU);c.ellipse(.25,-.55-j,.28,.2,.5,0,TAU);c.lineWidth=.1;c.strokeStyle=B;c.stroke();circ(c,0,-.45-j,.09,B);
 },
 balloon(c,t,A,B){
  const sw=Math.sin(t*2)*.06;c.save();c.rotate(sw);
  line(c,[[0,.65],[.08,.85],[-.08,1.0]],.025,'rgba(255,255,255,.7)');
  c.beginPath();c.moveTo(0,.62);c.bezierCurveTo(-1.05,.2,-.85,-.95,0,-.95);c.bezierCurveTo(.85,-.95,1.05,.2,0,.62);c.fillStyle=A;c.fill();
  poly(c,[[0,.62],[-.1,.78],[.1,.78]],shade(A,-.2));ell(c,-.3,-.4,.12,.22,'rgba(255,255,255,.5)',.5);c.restore();
 },
 coin(c,t,A,B){
  const x=Math.abs(Math.cos(t*2.4)),w=Math.max(.06,x);c.save();c.scale(w,1);circ(c,0,0,.9,A);circ(c,0,0,.9,null);c.lineWidth=.08;c.strokeStyle=shade(A,-.25);c.stroke();circ(c,0,0,.62,null);c.lineWidth=.04;c.strokeStyle=shade(A,-.3);c.stroke();
  poly(c,Array.from({length:10},(_,i)=>{const r=i%2?.12:.3,a=i*Math.PI/5-Math.PI/2;return[Math.cos(a)*r,Math.sin(a)*r]}),shade(A,-.3));c.restore();
 }
};
const LIST=[
 ['robot','روبو','chars'],['blob','ميمو','chars'],['cat','قطوطة','chars'],['owl','بومة','chars'],['ghost','شبح لطيف','chars'],['alien','فضائي','chars'],
 ['rocket','صاروخ','stickers'],['bulb','فكرة','stickers'],['heart','قلب','stickers'],['star','نجمة مبتسمة','stickers'],['trophy','كأس','stickers'],['megaphone','مكبّر صوت','stickers'],
 ['camera','كاميرا','stickers'],['clap','كلاكيت','stickers'],['crown','تاج','stickers'],['gem','جوهرة','stickers'],['fire','نار','stickers'],['check','تم','stickers'],
 ['bell','جرس','stickers'],['pin','موقع','stickers'],['play','تشغيل','stickers'],['chat','رسالة','stickers'],['bolt','برق','stickers'],['gift','هدية','stickers'],['balloon','بالون','stickers'],['coin','عملة','stickers']
].map(([id,name,cat])=>({id,name,cat}));
const DEFAULT_COL={robot:['#f4b749','#ffe08a'],blob:['#f4b749'],cat:['#ffffff','#f4b749'],owl:['#c98a2b','#ffe08a'],ghost:['#ffffff'],alien:['#7fe0b0','#f4b749']};
function draw(c,id,r,t,colA,colB){
 const f=ART[id];if(!f)return;
 const d=DEFAULT_COL[id]||[];
 c.save();c.scale(r,r);c.lineCap='round';c.lineJoin='round';
 f(c,t,colA||d[0]||'#f4b749',colB||d[1]||'#ffffff');c.restore();
}
globalThis.RasmArt=Object.freeze({draw,LIST,has:id=>!!ART[id]});
})();
