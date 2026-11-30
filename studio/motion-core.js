'use strict';
/* العقل المشترك لاستوديو الحركة: محرك الطبقات والحركة والقوالب. بلا واجهة، يعمل في أي لوحة رسم. */
(()=>{
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t;
/* هوية رؤى: أسود وذهبي. الأسماء القديمة (purple, ink) بقيت للتوافق مع المشاريع المحفوظة وصارت ذهبي وأبيض. */
const PAL={purple:'#F4B749',gold:'#F4B749',ink:'#ffffff',black:'#0b0b0b',pale:'#FBF7EE',rose:'#ef5b7b',mint:'#2fbf9b',sky:'#3a9cf0',white:'#ffffff'};
const CONF=['#F4B749','#ffffff','#FEF6B5','#AE6E1E','#ef5b7b','#2fbf9b'];
const EASE={
 linear:t=>t,
 smooth:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,
 out:t=>1-Math.pow(1-t,3),
 back:t=>{const c=1.70158+1,u=t-1;return 1+c*u*u*u+1.70158*u*u},
 elastic:t=>t===0||t===1?t:Math.pow(2,-9*t)*Math.sin((t*10-.75)*(TAU/3))+1,
 bounce:t=>{const n=7.5625,d=2.75;if(t<1/d)return n*t*t;if(t<2/d)return n*(t-=1.5/d)*t+.75;if(t<2.5/d)return n*(t-=2.25/d)*t+.9375;return n*(t-=2.625/d)*t+.984375}
};
const EASE_NAMES={smooth:'ناعم',out:'تباطؤ',back:'ارتداد',elastic:'مطاطي',bounce:'قفز',linear:'خطي'};
const PRESETS={none:'بدون',fade:'ظهور تدريجي',up:'صعود',down:'هبوط',left:'من اليسار',right:'من اليمين',pop:'فرقعة',zoom:'تقريب',spin:'دوران',wipe:'مسح',stretch:'تمدد',drop:'سقوط',type:'كتابة حرف حرف',words:'كلمة كلمة'};
const LOOPS={none:'بدون',float:'طفو',pulse:'نبض',wiggle:'اهتزاز',spin:'دوران مستمر'};
const TYPES={text:'نص',shape:'شكل',lower:'شريط سفلي',counter:'عدّاد',bars:'أعمدة بيانية',ring:'حلقة نسبة',burst:'احتفال',wipe:'انتقال',art:'شخصية / ستيكر'};
const SHAPES={rect:'مستطيل',circle:'دائرة',star:'نجمة',spike:'انفجار',tri:'مثلث',arrow:'سهم',line:'خط'};
let layers=[],uid=1;
const STORE='rasm-motion-v1';
function save(){try{localStorage.setItem(STORE,JSON.stringify({uid,layers}))}catch(e){}}
function load(){try{const d=JSON.parse(localStorage.getItem(STORE)||'null');if(d&&Array.isArray(d.layers)){layers=d.layers;uid=d.uid||layers.length+1}}catch(e){}}
function seeded(n){let s=(n*9301+49297)%233280;return()=>{s=(s*9301+49297)%233280;return s/233280}}

/* ---------- الحركة ---------- */
function anim(name,p,out){
 const s={a:1,dx:0,dy:0,sx:1,sy:1,r:0,clip:1,tp:1},sg=out?-1:1,q=clamp(p);
 switch(name){
  case'fade':s.a=q;break;
  case'up':s.a=q;s.dy=sg*(1-EASE.out(q))*.14;break;
  case'down':s.a=q;s.dy=-sg*(1-EASE.out(q))*.14;break;
  case'left':s.a=q;s.dx=-sg*(1-EASE.out(q))*.22;break;
  case'right':s.a=q;s.dx=sg*(1-EASE.out(q))*.22;break;
  case'pop':{const e=out?EASE.out(q):EASE.back(q);s.sx=s.sy=Math.max(.001,e);s.a=clamp(q*3);break}
  case'zoom':s.a=q;s.sx=s.sy=lerp(out?.6:1.7,1,EASE.out(q));break;
  case'spin':s.a=q;s.r=sg*(1-EASE.out(q))*-200;s.sx=s.sy=Math.max(.001,EASE.out(q));break;
  case'wipe':s.clip=EASE.smooth(q);break;
  case'stretch':s.sx=Math.max(.001,EASE.out(q));s.a=clamp(q*4);break;
  case'drop':s.a=clamp(q*4);s.dy=-(1-(out?EASE.out(q):EASE.bounce(q)))*.55*sg;break;
  case'type':case'words':s.tp=q;break;
 }
 return s;
}
function state(L,lt){
 const inD=Math.max(.01,L.inD||0),outD=Math.max(.01,L.outD||0);
 const ease=EASE[L.ease]||EASE.out;
 const pi=L.inP&&L.inP!=='none'?clamp(lt/inD):1,po=L.outP&&L.outP!=='none'?clamp((L.dur-lt)/outD):1;
 const a=anim(L.inP,L.inP==='pop'||L.inP==='drop'||L.inP==='type'||L.inP==='words'?pi:ease(pi),false);
 const b=anim(L.outP,ease(po),true);
 const s={a:a.a*b.a,dx:a.dx+b.dx,dy:a.dy+b.dy,sx:a.sx*b.sx,sy:a.sy*b.sy,r:a.r+b.r,clip:Math.min(a.clip,b.clip),tp:Math.min(a.tp,b.tp),clipDir:'in'};
 if(L.inP==='wipe'&&po<1||L.outP==='wipe'&&po<1&&L.inP!=='wipe')s.clipOut=true;
 if(L.loop==='float')s.dy+=Math.sin(lt*2.2)*.012;
 if(L.loop==='pulse'){const k=1+.045*Math.sin(lt*5.5);s.sx*=k;s.sy*=k}
 if(L.loop==='wiggle')s.r+=3.2*Math.sin(lt*9);
 if(L.loop==='spin')s.r+=lt*90;
 return s;
}

/* ---------- رسم الأنواع ---------- */
const FONT='Rasm,"Noto Sans Arabic",Tahoma,sans-serif';
function fontOf(L,H,scale=1){return(L.weight||700)+' '+Math.round((L.size||.08)*H*scale)+'px '+FONT}
function wrapWords(c,words,maxW,space){
 const lines=[];let cur=[],w=0;
 for(const word of words){const ww=c.measureText(word).width;
  if(cur.length&&w+space+ww>maxW){lines.push({words:cur,w});cur=[];w=0}
  w+=(cur.length?space:0)+ww;cur.push(word)}
 if(cur.length)lines.push({words:cur,w});return lines;
}
function drawTextBlock(c,L,W,H,s,text,fontScale,fill,anchorY=0){
 const px=(L.size||.08)*H*fontScale,rtl=L.rtl!==false;c.font=fontOf(L,H,fontScale);c.direction=rtl?'rtl':'ltr';c.textBaseline='middle';c.textAlign=rtl?'right':'left';
 const words=String(text||'').split(/\s+/).filter(Boolean),space=c.measureText(' ').width||px*.28,maxW=Math.max(px*2,(L.w||.8)*W);
 const lines=wrapWords(c,words,maxW,space),lh=px*1.38,total=lines.length*lh;
 let flat=0;const count=words.length,chars=words.join(' ').length;let shownChars=Math.round(chars*s.tp);
 const mode=L.inP==='type'?'type':L.inP==='words'?'words':null,outMode=L.outP==='type'||L.outP==='words';
 const useMode=(s.tp<1)?(mode||(outMode?L.outP:null)):null;
 if(L.bg){let mw=0;for(const ln of lines)mw=Math.max(mw,ln.w);const pad=px*.5;c.save();c.fillStyle=L.bg;c.beginPath();c.roundRect(-mw/2-pad,anchorY-total/2-pad*.45,mw+pad*2,total+pad*.9,px*.6);c.fill();c.restore()}
 if(L.shadow){c.shadowColor='rgba(0,0,0,.35)';c.shadowBlur=px*.25;c.shadowOffsetY=px*.08}
 let y=anchorY-total/2+lh/2;
 for(const ln of lines){
  let x=rtl?ln.w/2:-ln.w/2;
  for(const word of ln.words){
   const ww=c.measureText(word).width;let t=1,txt=word;
   if(useMode==='words'){const k=clamp(s.tp*(count+1.2)-flat,0,1.2);t=clamp(k);}
   if(useMode==='type'){const left=shownChars;txt=word.slice(0,Math.max(0,Math.min(word.length,left)));shownChars-=word.length+1}
   if(txt||useMode!=='type'){
    c.save();c.translate(rtl?x-ww/2:x+ww/2,y);
    if(useMode==='words'){const e=EASE.back(t);c.globalAlpha*=clamp(t*2.5);c.translate(0,(1-e)*px*.5);c.scale(.75+.25*e,.75+.25*e)}
    c.textAlign='center';
    if(useMode==='type'){c.textAlign=rtl?'right':'left';c.translate(rtl?ww/2:-ww/2,0)}
    if(L.stroke){c.lineJoin='round';c.lineWidth=px*.16;c.strokeStyle=L.stroke;c.strokeText(txt,0,0)}
    c.fillStyle=fill;c.fillText(txt,0,0);c.restore();
   }
   x+=(rtl?-1:1)*(ww+space);flat++;
  }
  y+=lh;
 }
 c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;
 let mw=0;for(const ln of lines)mw=Math.max(mw,ln.w);
 return{w:mw,h:total};
}
function star(c,r,n,inner){c.beginPath();for(let i=0;i<n*2;i++){const rad=i%2?r*inner:r,a=i*Math.PI/n-Math.PI/2;c[i?'lineTo':'moveTo'](Math.cos(a)*rad,Math.sin(a)*rad)}c.closePath()}
function drawShape(c,L,W,H,lt){
 const w=L.w*W,h=L.h*H;c.fillStyle=L.color;c.strokeStyle=L.color2||'#000';c.lineWidth=(L.stroke?+L.strokeW||6:0);
 switch(L.shape){
  case'circle':c.beginPath();c.ellipse(0,0,w/2,h/2,0,0,TAU);break;
  case'star':star(c,Math.min(w,h)/2,5,.45);break;
  case'spike':star(c,Math.min(w,h)/2,14,.72);break;
  case'tri':c.beginPath();c.moveTo(0,-h/2);c.lineTo(w/2,h/2);c.lineTo(-w/2,h/2);c.closePath();break;
  case'line':c.beginPath();c.roundRect(-w/2,-h/2,w,h,h/2);break;
  case'arrow':{const hd=Math.min(h*1.6,w*.4),sh=h*.34;c.beginPath();c.moveTo(-w/2,-sh/2);c.lineTo(w/2-hd,-sh/2);c.lineTo(w/2-hd,-h/2);c.lineTo(w/2,0);c.lineTo(w/2-hd,h/2);c.lineTo(w/2-hd,sh/2);c.lineTo(-w/2,sh/2);c.closePath();break}
  default:c.beginPath();c.roundRect(-w/2,-h/2,w,h,(L.radius||0)*Math.min(w,h))
 }
 c.fill();if(c.lineWidth)c.stroke();
}
const num=(v,L)=>{const d=L.decimals||0,s=(+v).toFixed(d);return L.arabicDigits?s.replace(/\d/g,x=>'٠١٢٣٤٥٦٧٨٩'[x]):s};
function drawBody(c,L,W,H,lt,s){
 const box={w:(L.w||.3)*W,h:(L.h||.1)*H};
 switch(L.type){
  case'text':{const m=drawTextBlock(c,L,W,H,s,L.text,1,L.color);box.w=m.w+(L.bg?(L.size||.08)*H:0);box.h=m.h;break}
  case'shape':drawShape(c,L,W,H,lt);break;
  case'art':{const r=(L.h||.4)*H/2;if(globalThis.RasmArt)RasmArt.draw(c,L.art,r,lt,L.color,L.color2);box.w=box.h=r*2;break}
  case'lower':{
   const w=L.w*W,h=L.h*H,rtl=L.rtl!==false;
   c.fillStyle=L.color;c.beginPath();c.roundRect(-w/2,-h/2,w,h,h*.14);c.fill();
   c.fillStyle=L.color2;c.beginPath();c.roundRect(rtl?w/2-h*.1:-w/2,-h/2,h*.1,h,h*.05);c.fill();
   c.direction=rtl?'rtl':'ltr';c.textAlign=rtl?'right':'left';c.textBaseline='middle';
   const tx=rtl?w/2-h*.3:-w/2+h*.3;
   c.fillStyle=L.textColor||'#fff';c.font=(L.weight||800)+' '+Math.round(h*.42)+'px '+FONT;c.fillText(L.text,tx,-h*.15);
   c.fillStyle=L.color2;c.font='600 '+Math.round(h*.27)+'px '+FONT;c.fillText(L.text2||'',tx,h*.24);break}
  case'counter':{
   const k=EASE.out(clamp(lt/Math.max(.2,L.countDur||1.6))),v=lerp(+L.from||0,+L.to||0,k);
   c.direction='ltr';c.textAlign='center';c.textBaseline='middle';
   const px=(L.size||.14)*H;c.font=(L.weight||800)+' '+Math.round(px)+'px '+FONT;
   if(L.shadow){c.shadowColor='rgba(0,0,0,.3)';c.shadowBlur=px*.2;c.shadowOffsetY=px*.05}
   c.fillStyle=L.color;c.fillText(num(v,L)+(L.suffix||''),0,0);c.shadowColor='transparent';
   c.fillStyle=L.color2;c.font='700 '+Math.round(px*.3)+'px '+FONT;c.direction='rtl';c.fillText(L.text||'',0,px*.72);
   box.w=px*3;box.h=px*1.6;break}
  case'bars':{
   const items=L.items||[],n=items.length||1,w=L.w*W,h=L.h*H,gap=w/n*.22,bw=w/n-gap,max=Math.max(1,...items.map(i=>+i.v||0));
   c.strokeStyle='rgba(120,120,150,.45)';c.lineWidth=3;c.beginPath();c.moveTo(-w/2-10,h/2);c.lineTo(w/2+10,h/2);c.stroke();
   items.forEach((it,i)=>{
    const k=EASE.back(clamp((lt-.15-i*.18)/.7)),bh=(+it.v||0)/max*(h*.86)*Math.max(0,k);
    const x=-w/2+gap/2+(w/n)*(items.length-1-i);
    c.fillStyle=i%2?L.color2:L.color;
    c.beginPath();c.roundRect(x,h/2-bh,bw,bh,Math.min(14,bw*.2));c.fill();
    c.direction='rtl';c.textAlign='center';c.textBaseline='middle';c.fillStyle=L.textColor||PAL.ink;
    c.font='700 '+Math.round(H*.036)+'px '+FONT;c.fillText(it.l,x+bw/2,h/2+H*.04);
    c.font='800 '+Math.round(H*.04)+'px '+FONT;c.direction='ltr';c.fillText(num(it.v*clamp(k),L),x+bw/2,h/2-bh-H*.033)});
   break}
  case'ring':{
   const r=Math.min(L.w*W,L.h*H)/2,k=EASE.out(clamp(lt/Math.max(.2,L.countDur||1.6))),lw=r*.2;
   c.lineWidth=lw;c.lineCap='round';c.strokeStyle='rgba(120,120,150,.25)';c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
   c.strokeStyle=L.color;c.beginPath();c.arc(0,0,r,-Math.PI/2,-Math.PI/2+TAU*(+L.to||0)/100*k);c.stroke();
   c.fillStyle=L.color2;c.direction='ltr';c.textAlign='center';c.textBaseline='middle';c.font='800 '+Math.round(r*.62)+'px '+FONT;
   c.fillText(num((+L.to||0)*k,L)+'%',0,0);
   if(L.text){c.fillStyle=L.textColor||PAL.ink;c.direction='rtl';c.font='700 '+Math.round(r*.26)+'px '+FONT;c.fillText(L.text,0,r*1.42)}
   box.w=box.h=r*2;break}
  case'burst':{
   const rnd=seeded(L.seed||7),n=L.count||46,life=Math.max(.5,Math.min(L.dur,1.8));
   for(let i=0;i<n;i++){
    const ang=rnd()*TAU,sp=(.25+rnd()*.75)*W*.55,sz=(.6+rnd()*.9)*H*.016,rot=rnd()*TAU,spin=(rnd()-.5)*12,col=L.mono?(rnd()<.6?L.color:L.color2):CONF[Math.floor(rnd()*CONF.length)],kind=rnd()<.5;
    const t=lt/life;if(t>1)continue;
    const x=Math.cos(ang)*sp*EASE.out(t),y=Math.sin(ang)*sp*EASE.out(t)+H*.45*t*t;
    c.save();c.globalAlpha*=1-clamp((t-.65)/.35);c.translate(x,y);c.rotate(rot+spin*t);c.fillStyle=col;
    if(kind)c.fillRect(-sz,-sz*.5,sz*2,sz);else{c.beginPath();c.arc(0,0,sz*.7,0,TAU);c.fill()}c.restore()}
   box.w=box.h=H*.2;break}
 }
 return box;
}
function drawTransition(c,L,W,H,lt){
 const p=clamp(lt/L.dur),cover=p<.5?EASE.smooth(p*2):1,reveal=p>.5?EASE.smooth((p-.5)*2):0;
 c.fillStyle=L.color;const sty=L.shape||'curtain';
 if(sty==='circle'){const R=Math.hypot(W,H)*.75;c.beginPath();c.arc(W/2,H/2,R*(p<.5?cover:1-reveal),0,TAU);c.fill();if(L.color2){c.fillStyle=L.color2;c.beginPath();c.arc(W/2,H/2,R*(p<.5?cover:1-reveal)*.82,0,TAU);c.fill()}}
 else if(sty==='slash'){const a=p<.5?cover:1-reveal,off=H*.35;c.save();c.beginPath();c.moveTo(W+off,0);c.lineTo(W-(W+off*2)*a,0);c.lineTo(W-(W+off*2)*a-off,H);c.lineTo(W+off,H);c.closePath();c.fill();c.restore()}
 else{const a=p<.5?cover:1-reveal;c.fillRect(0,0,W,H/2*a);c.fillRect(0,H-H/2*a,W,H/2*a);if(L.color2){c.fillStyle=L.color2;c.fillRect(0,H/2*a-6,W,6);c.fillRect(0,H-H/2*a,W,6)}}
}
function drawLayer(c,L,t,W,H,ui){
 const lt=t-L.t0;if(lt<0||lt>L.dur)return;
 if(L.type==='wipe'){c.save();drawTransition(c,L,W,H,lt);c.restore();L._box={cx:W/2,cy:H/2,w:W,h:H,rot:0};return}
 const s=state(L,lt);if(s.a<=0.001)return;
 c.save();c.globalAlpha=clamp(s.a*(L.opacity==null?1:L.opacity));
 const cx=L.x*W+s.dx*W,cy=L.y*H+s.dy*H;
 c.translate(cx,cy);c.rotate(((L.rot||0)+s.r)*Math.PI/180);c.scale(s.sx,s.sy);
 const w0=(L.w||.3)*W,h0=(L.h||.1)*H;
 if(s.clip<1){const w=w0*1.2+H*.4,h=h0*1.4+H*.4,rtl=L.rtl!==false;const cw=(w*s.clip);c.beginPath();
  if(L.type==='text'||L.type==='lower'||L.type==='shape'){const dir=s.clipOut?!rtl:rtl;c.rect(dir?w/2-cw:-w/2,-h/2-H*.2,cw,h+H*.4)}else c.rect(-w/2,-h/2,cw,h);c.clip()}
 const box=drawBody(c,L,W,H,lt,s);c.restore();
 L._box={cx,cy,w:box.w*s.sx,h:box.h*s.sy,rot:(L.rot||0)+s.r};
}
function draw(c,t,W,H,opt,list){
 const layers_=list||layers;
 if(!layers_.length)return;
 for(const L of layers_){L._box=null;drawLayer(c,L,t,W,H,opt&&opt.ui)}
 if(opt&&opt.ui&&opt.selected){
  const L=layers_.find(l=>l.id===opt.selected);
  if(L&&L._box){const b=L._box;c.save();c.translate(b.cx,b.cy);c.rotate(b.rot*Math.PI/180);
   c.strokeStyle='#F4B749';c.lineWidth=3;c.setLineDash([10,7]);c.strokeRect(-b.w/2-10,-b.h/2-10,b.w+20,b.h+20);c.setLineDash([]);
   c.fillStyle='#0b0b0b';c.strokeStyle='#F4B749';c.beginPath();c.rect(b.w/2+2,b.h/2+2,16,16);c.fill();c.stroke();c.restore()}
 }
}

/* ---------- القوالب ---------- */
const mk=(o)=>Object.assign({id:'m'+(uid++),type:'text',name:'',t0:0,dur:3,x:.5,y:.5,w:.5,h:.1,rot:0,color:PAL.ink,color2:PAL.gold,text:'',size:.08,weight:800,opacity:1,inP:'fade',inD:.6,outP:'fade',outD:.4,loop:'none',ease:'out',rtl:true},o);
const TEMPLATES=[
 {id:'title',icon:'✦',name:'عنوان سينمائي',desc:'كلمات تتفرقع مع خط ذهبي يُمسح',make:t=>[
  mk({name:'العنوان',text:'قصة تستحق أن تُرسم',t0:t,dur:4,y:.44,w:.82,size:.105,color:PAL.ink,inP:'words',inD:1.5,outP:'fade',shadow:true}),
  mk({name:'خط ذهبي',type:'shape',shape:'line',t0:t+.5,dur:3.5,x:.5,y:.64,w:.34,h:.014,color:PAL.gold,inP:'wipe',inD:.7,ease:'smooth'}),
  mk({name:'شعار فرعي',text:'رَسم · استوديو الوايت بورد',t0:t+1.1,dur:2.9,y:.73,w:.8,size:.045,weight:600,color:PAL.purple,inP:'up',inD:.6})]},
 {id:'lower',icon:'▭',name:'شريط الاسم',desc:'شريط سفلي ينزلق مع اسم ووصف',make:t=>[
  mk({name:'شريط الاسم',type:'lower',t0:t,dur:4,x:.5,y:.84,w:.62,h:.17,color:PAL.ink,color2:PAL.gold,text:'عبدالله نوبي',text2:'مؤسس · رَسم',inP:'left',inD:.7,outP:'right',outD:.5,ease:'smooth'})]},
 {id:'counter',icon:'١٢٣',name:'عدّاد',desc:'رقم يعدّ تصاعديًا مع وصف',make:t=>[
  mk({name:'عدّاد',type:'counter',t0:t,dur:4,y:.46,from:0,to:12500,suffix:'+',arabicDigits:false,text:'مشاهدة في أول أسبوع',size:.2,color:PAL.purple,color2:PAL.ink,inP:'pop',inD:.6,countDur:2,shadow:true,ease:'out',loop:'none'})]},
 {id:'bars',icon:'▮▮',name:'مخطط أعمدة',desc:'أعمدة تنمو واحدًا بعد الآخر',make:t=>[
  mk({name:'مخطط',type:'bars',t0:t,dur:5,y:.5,w:.62,h:.52,color:PAL.purple,color2:PAL.gold,items:[{l:'يناير',v:20},{l:'فبراير',v:38},{l:'مارس',v:55},{l:'أبريل',v:92}],inP:'fade',inD:.4,outP:'fade',outD:.5}),
  mk({name:'عنوان المخطط',text:'النمو الشهري',t0:t,dur:5,y:.12,w:.7,size:.07,color:PAL.ink,inP:'down',inD:.6})]},
 {id:'ring',icon:'◔',name:'حلقة نسبة',desc:'دائرة تمتلئ حتى النسبة',make:t=>[
  mk({name:'حلقة',type:'ring',t0:t,dur:4,y:.46,w:.34,h:.34,to:87,color:PAL.mint,color2:PAL.ink,text:'نسبة الرضا',inP:'zoom',inD:.7,countDur:2})]},
 {id:'hl',icon:'▬',name:'إبراز بالقلم',desc:'ماركر عريض يُمسح خلف الكلام',make:t=>[
  mk({name:'ماركر',type:'shape',shape:'rect',radius:.3,t0:t,dur:3.5,x:.5,y:.5,w:.62,h:.13,color:PAL.gold,opacity:.6,rot:-2,inP:'wipe',inD:.8,outP:'fade',outD:.4,ease:'smooth'}),
  mk({name:'النص',text:'هنا الفكرة كلها',t0:t+.2,dur:3.3,y:.5,w:.7,size:.085,color:PAL.ink,inP:'fade',inD:.5})]},
 {id:'burst',icon:'✺',name:'احتفال',desc:'قصاصات ملوّنة تنفجر من المنتصف',make:t=>[
  mk({name:'قصاصات',type:'burst',t0:t,dur:2,x:.5,y:.5,seed:Math.floor(Math.random()*90)+3,inP:'none',outP:'none'}),
  mk({name:'نجمة',type:'shape',shape:'spike',t0:t,dur:2.6,x:.5,y:.5,w:.2,h:.2,color:PAL.gold,inP:'pop',inD:.55,outP:'zoom',outD:.4,loop:'spin'})]},
 {id:'arrow',icon:'➜',name:'سهم يشير',desc:'سهم يُمسح ثم ينبض',make:t=>[
  mk({name:'سهم',type:'shape',shape:'arrow',t0:t,dur:3.5,x:.5,y:.55,w:.3,h:.12,color:PAL.rose,rot:12,inP:'wipe',inD:.6,outP:'fade',outD:.4,loop:'float',ease:'back'})]},
 {id:'sticker',icon:'😀',name:'ستيكر',desc:'إيموجي يقفز ويهتز',make:t=>[
  mk({name:'ستيكر',text:'🎉',t0:t,dur:3,x:.82,y:.2,w:.2,size:.2,inP:'pop',inD:.6,outP:'zoom',outD:.4,loop:'wiggle'})]},
 {id:'wipe',icon:'◐',name:'انتقال بين المشاهد',desc:'ستارة أو دائرة تغطي ثم تكشف',make:t=>[
  mk({name:'انتقال',type:'wipe',shape:'curtain',t0:Math.max(0,t-.6),dur:1.2,color:PAL.purple,color2:PAL.gold,inP:'none',outP:'none'})]}
];

globalThis.RasmMotionCore=Object.freeze({draw,mk,save,load,TEMPLATES,TYPES,SHAPES,PRESETS,LOOPS,EASE_NAMES,EASE,PAL,STORE,get layers(){return layers},set layers(v){layers=v},nextId(){return 'm'+(uid++)}});
})();
