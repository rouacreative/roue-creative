'use strict';
/* استوديو الحركة كأداة مستقلة. يعمل على العقل المشترك RasmMotionCore ويصدّر بنفس خط التصدير في أداة الرسم. */
(()=>{
const Core=RasmMotionCore,{TEMPLATES,TYPES,SHAPES,PRESETS,LOOPS,EASE_NAMES,PAL}=Core,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const PKEY='rasm-motion-project-v1';
const RATIOS={'16:9':[1280,720],'9:16':[720,1280],'1:1':[1000,1000],'4:5':[880,1100]};
const BGS={black:['أسود فاخر','radial-gradient(circle at 50% 50%,#3a2c10,#070707 70%)'],night:['ليلي','linear-gradient(135deg,#1b1832,#2d2560)'],white:['أبيض','#ffffff'],paper:['عاجي','#fbf6ea'],purple:['بنفسجي','linear-gradient(135deg,#6544ca,#b07cf0)'],gold:['ذهبي','linear-gradient(135deg,#f9d77b,#ef9a4a)'],mint:['نعناعي','linear-gradient(135deg,#d5f5ea,#8fe0c4)']};
let proj={dur:12,ratio:'16:9',bg:'black'},stopAt=null,retTo=null,catSel='all',query='',where='end',t=0,playing=false,t0wall=0,selected=null,drag=null,tab='templates',busy=false;
const $=(tag,attrs,...kids)=>{const e=document.createElement(tag);for(const k in attrs||{}){if(k==='class')e.className=attrs[k];else if(k.startsWith('on'))e.addEventListener(k.slice(2),attrs[k]);else if(attrs[k]!==false&&attrs[k]!=null)e.setAttribute(k,attrs[k]===true?'':attrs[k])}for(const kid of kids.flat())e.append(kid&&kid.nodeType?kid:document.createTextNode(kid==null?'':kid));return e};
let tplEl,layersEl,propsEl,tlEl,playheadEl,rowsEl,rulerEl,board,ctx;
const T=()=>t;
const D=()=>proj.dur;
function persist(){Core.save();try{localStorage.setItem(PKEY,JSON.stringify(proj))}catch(e){}}
function paintBg(c,W,H,ui){
 const g=(a,b)=>{const x=c.createLinearGradient(0,0,W,H);x.addColorStop(0,a);x.addColorStop(1,b);c.fillStyle=x;c.fillRect(0,0,W,H)};
 switch(proj.bg){case'paper':c.fillStyle='#fbf6ea';c.fillRect(0,0,W,H);break;case'black':{c.fillStyle='#070707';c.fillRect(0,0,W,H);const r=c.createRadialGradient(W*.5,H*.5,0,W*.5,H*.5,Math.max(W,H)*.7);r.addColorStop(0,'rgba(245,184,61,.16)');r.addColorStop(.55,'rgba(245,184,61,.04)');r.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=r;c.fillRect(0,0,W,H);break}case'night':g('#1b1832','#2d2560');break;case'purple':g('#6544ca','#b07cf0');break;case'gold':g('#f9d77b','#ef9a4a');break;case'mint':g('#d5f5ea','#8fe0c4');break;default:c.fillStyle='#fff';c.fillRect(0,0,W,H)}
}
function frame(c,time,W,H,ui){paintBg(c,W,H);Core.draw(c,time,W,H,{ui,selected});}
function refresh(){if(ctx)frame(ctx,t,board.width,board.height,!busy);const c=document.getElementById('mClock');if(c)c.textContent=t.toFixed(1)+' / '+proj.dur.toFixed(1);const sc=document.getElementById('mScrub');if(sc)sc.value=Math.round(t/proj.dur*1000);syncPlayhead()}
function changed(rebuild){persist();if(rebuild)buildPanels();else buildTimeline();refresh()}
function seek(x){t=clamp(x,0,proj.dur);refresh()}
function addLayers(list){for(const L of list)Core.layers.push(L);selected=list[list.length-1].id;const end=Math.max(...list.map(l=>l.t0+l.dur));if(end>proj.dur)proj.dur=Math.ceil(end+.5);changed(true);flash('أُضيف: '+list[0].name)}
function flash(msg){const m=document.getElementById('motionToast');if(!m)return;m.textContent=msg;m.classList.add('on');clearTimeout(flash.t);flash.t=setTimeout(()=>m.classList.remove('on'),1800)}
const thumbs=new Map();
function paintThumb(tp,cv){
 const c=cv.getContext('2d'),W=cv.width,H=cv.height;
 c.fillStyle='#0b0b0b';c.fillRect(0,0,W,H);const g=c.createRadialGradient(W/2,H/2,0,W/2,H/2,W*.7);g.addColorStop(0,'rgba(244,183,73,.16)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
 try{Core.draw(c,tp.pv,W,H,{},tp.make(0))}catch(e){}
}
function thumbOf(tp){
 let cv=thumbs.get(tp.id);
 if(!cv){cv=document.createElement('canvas');cv.width=320;cv.height=180;thumbs.set(tp.id,cv);paintThumb(tp,cv)}
 return cv;
}
function addTpl(tp){
 const end=Core.layers.length?Math.max(...Core.layers.map(l=>l.t0+l.dur)):0.2;
 const at=where==='end'?Math.max(.2,end):T();
 const list=tp.make(at);for(const L of list)Core.layers.push(L);
 selected=list[list.length-1].id;
 const s0=Math.min(...list.map(l=>l.t0)),e0=Math.max(...list.map(l=>l.t0+l.dur));
 if(e0>proj.dur)proj.dur=Math.ceil(e0+.5);
 changed(false);buildLayers();buildProps();flash('أُضيف: '+tp.name);
 t=Math.max(0,s0);retTo=Math.min(s0+tp.pv,proj.dur);stopAt=Math.min(e0+.1,proj.dur);if(!playing){playing=true;t0wall=performance.now()-t*1000;document.getElementById('mPlay').textContent='Ⅱ';requestAnimationFrame(tick)}else t0wall=performance.now()-t*1000;
}
function buildCats(){
 const bar=document.getElementById('mCats');
 bar.replaceChildren(...RasmCats.map(([id,nm])=>$('button',{type:'button',class:id===catSel?'on':'',role:'tab','aria-selected':id===catSel,onclick:()=>{catSel=id;buildCats();buildTemplates()}},nm)));
}
function buildTemplates(){
 const q=query.trim();
 const list=TEMPLATES.filter(tp=>(catSel==='all'||tp.cat===catSel)&&(!q||(tp.name+' '+tp.desc).includes(q)));
 tplEl.replaceChildren(...(list.length?list.map(tp=>{
  const cv=document.createElement('canvas');cv.width=320;cv.height=180;cv.getContext('2d').drawImage(thumbOf(tp),0,0);cv.setAttribute('aria-hidden','true');
  return $('button',{class:'mTpl',type:'button',title:tp.desc,onclick:()=>addTpl(tp)},cv,$('span',{class:'nm'},tp.name),$('small',null,tp.desc))}):[$('p',{class:'mEmpty'},'ما لقيت قالب بالاسم ده. جرّب كلمة تانية أو قسم آخر.')]));
}
function buildProject(){
 const rEl=document.getElementById('mRatios'),bEl=document.getElementById('mBgs');
 rEl.replaceChildren(...Object.entries(RATIOS).map(([k,[w,h]])=>{const m=Math.max(w,h),box=$('i',{style:`width:${Math.round(w/m*28)}px;height:${Math.round(h/m*28)}px`});return $('button',{type:'button',class:k===proj.ratio?'on':'',onclick:()=>{proj.ratio=k;persist();setRatio();buildProject()}},box,k)}));
 bEl.replaceChildren(...Object.entries(BGS).map(([k,[nm,css]])=>$('button',{type:'button',class:k===proj.bg?'on':'',title:nm,'aria-label':nm,style:'background:'+css,onclick:()=>{proj.bg=k;persist();refresh();buildProject()}})));
 document.getElementById('mDur').value=proj.dur;
}
function buildLayers(){
 const rows=Core.layers.map((L,i)=>({L,i})).reverse().map(({L,i})=>$('div',{class:'mRow'+(L.id===selected?' on':''),onclick:()=>{selected=L.id;if(mobile())tab='props';buildPanels();refresh()}},
  $('span',{class:'mType'},TYPES[L.type]||L.type),$('b',null,L.name||L.text||'طبقة'),
  $('button',{type:'button',title:'للأمام',onclick:e=>{e.stopPropagation();if(i<Core.layers.length-1){[Core.layers[i],Core.layers[i+1]]=[Core.layers[i+1],Core.layers[i]];changed(true)}}},'↑'),
  $('button',{type:'button',title:'للخلف',onclick:e=>{e.stopPropagation();if(i>0){[Core.layers[i],Core.layers[i-1]]=[Core.layers[i-1],Core.layers[i]];changed(true)}}},'↓')));
 layersEl.replaceChildren(...(rows.length?rows:[$('p',{class:'mEmpty'},'لا توجد طبقات بعد. اختر قالبًا من «القوالب».')]));
}
const FIELDS={
 common:[['name','text','الاسم'],['t0','n','البداية (ث)',0,600,.1],['dur','n','المدة (ث)',.3,120,.1],['x','pct','أفقي %'],['y','pct','رأسي %'],['rot','n','دوران°',-360,360,1],['opacity','pct','الشفافية %']],
 text:[['text','area','النص'],['size','pct','حجم الخط %',2,40],['w','pct','عرض السطر %',10,100],['color','color','اللون'],['bg','color','خلفية'],['stroke','color','حد'],['shadow','chk','ظل']],
 shape:[['shape','sel','الشكل',SHAPES],['w','pct','العرض %',1,120],['h','pct','الارتفاع %',.5,120],['color','color','اللون'],['radius','n','تدوير',0,.5,.05]],
 art:[['art','sel','الشكل',Object.fromEntries(RasmArt.LIST.map(a=>[a.id,a.name]))],['h','pct','الحجم %',5,120],['color','color','اللون الرئيسي'],['color2','color','اللون الثاني']],
 lower:[['textColor','color','لون النص'],['text','text','الاسم'],['text2','text','الوصف'],['w','pct','العرض %'],['h','pct','الارتفاع %'],['color','color','الشريط'],['color2','color','اللمسة']],
 counter:[['from','n','من',-99999,9999999,1],['to','n','إلى',-99999,99999999,1],['suffix','text','لاحقة'],['text','text','الوصف'],['size','pct','الحجم %',4,40],['color','color','لون الرقم'],['color2','color','لون الوصف'],['arabicDigits','chk','أرقام عربية']],
 bars:[['textColor','color','لون النص'],['w','pct','العرض %'],['h','pct','الارتفاع %'],['color','color','لون أ'],['color2','color','لون ب']],
 ring:[['to','n','النسبة',0,100,1],['text','text','الوصف'],['w','pct','الحجم %',10,80],['color','color','لون الحلقة']],
 burst:[['count','n','العدد',10,140,1],['seed','n','التوزيع',1,999,1]],
 wipe:[['shape','sel','النوع',{curtain:'ستارة',circle:'دائرة',slash:'شريحة'}],['color','color','اللون'],['color2','color','الحد']]
};
function field(L,f){
 const [k,kind,label,a,b,c]=f;let inp;
 const set=v=>{L[k]=v;persist();buildTimeline();refresh()};
 if(kind==='n'){inp=$('input',{type:'number',value:Math.round((+L[k]||0)*100)/100,min:a,max:b,step:c||.1,oninput:e=>set(+e.target.value)})}
 else if(kind==='pct'){inp=$('input',{type:'number',value:Math.round((L[k]||0)*1000)/10,min:a,max:b,step:.5,oninput:e=>set(+e.target.value/100)})}
 else if(kind==='text'){inp=$('input',{type:'text',value:L[k]||'',oninput:e=>set(e.target.value)})}
 else if(kind==='area'){inp=$('textarea',{rows:2,oninput:e=>set(e.target.value)},L[k]||'')}
 else if(kind==='color'){inp=$('input',{type:'color',value:/^#[0-9a-f]{6}$/i.test(L[k]||'')?L[k]:'#F4B749',oninput:e=>set(e.target.value)})}
 else if(kind==='chk'){inp=$('input',{type:'checkbox',checked:!!L[k],onchange:e=>set(e.target.checked)})}
 else if(kind==='sel'){inp=$('select',{onchange:e=>set(e.target.value)},Object.entries(a).map(([v,n])=>$('option',{value:v,selected:L[k]===v},n)))}
 return $('label',{class:'mF'+(kind==='area'?' wide':'')},$('span',null,label),inp);
}
function selectOf(L,key,map,label){return $('label',{class:'mF'},$('span',null,label),$('select',{onchange:e=>{L[key]=e.target.value;persist();refresh();buildTimeline()}},Object.entries(map).map(([v,n])=>$('option',{value:v,selected:L[key]===v},n))))}
function numOf(L,key,label,min,max,step){return $('label',{class:'mF'},$('span',null,label),$('input',{type:'number',min,max,step,value:L[key],oninput:e=>{L[key]=+e.target.value;persist();refresh()}}))}
function buildProps(){
 const L=Core.layers.find(l=>l.id===selected);
 if(!L){propsEl.replaceChildren($('p',{class:'mEmpty'},'اختر طبقة لتعديل خصائصها، أو اسحبها مباشرة على اللوحة.'));return}
 const typeFields=(FIELDS[L.type]||[]).map(f=>field(L,f));
 const bars=L.type==='bars'?$('label',{class:'mF wide'},$('span',null,'البيانات (اسم: قيمة في كل سطر)'),$('textarea',{rows:4,oninput:e=>{L.items=e.target.value.split('\n').map(s=>{const m=s.split(/[:：]/);return{l:(m[0]||'').trim(),v:+(m[1]||0)}}).filter(i=>i.l);persist();refresh()}},(L.items||[]).map(i=>i.l+': '+i.v).join('\n'))):null;
 const motion=L.type==='wipe'?[]:[
  selectOf(L,'inP',PRESETS,'حركة الدخول'),numOf(L,'inD','مدة الدخول',.05,5,.05),
  selectOf(L,'outP',PRESETS,'حركة الخروج'),numOf(L,'outD','مدة الخروج',.05,5,.05),
  selectOf(L,'loop',LOOPS,'حركة مستمرة'),selectOf(L,'ease',EASE_NAMES,'نعومة الحركة')];
 propsEl.replaceChildren(
  $('div',{class:'mActions'},
   $('button',{type:'button',onclick:()=>{const c=JSON.parse(JSON.stringify(L));c.id=Core.nextId();c.name=(L.name||'طبقة')+' نسخة';c.t0+=.5;Core.layers.push(c);selected=c.id;changed(true)}},'تكرار'),
   $('button',{type:'button',class:'danger',onclick:()=>{Core.layers=Core.layers.filter(l=>l.id!==L.id);selected=Core.layers.length?Core.layers[Core.layers.length-1].id:null;changed(true)}},'حذف')),
  $('div',{class:'mForm'},FIELDS.common.map(f=>field(L,f)),typeFields,bars,motion));
}
function buildTimeline(){
 const d=D();rulerEl.replaceChildren();
 const step=d>40?10:d>16?5:d>8?2:1;
 for(let s=0;s<=d;s+=step)rulerEl.append($('i',{style:'left:'+(s/d*100)+'%'},String(s)));
 rowsEl.replaceChildren(...Core.layers.map(L=>{
  const bar=$('div',{class:'mBar'+(L.id===selected?' on':''),style:'left:'+(L.t0/d*100)+'%;width:'+Math.max(1.5,L.dur/d*100)+'%',title:L.name,'data-id':L.id},
   $('span',{class:'hdl l','data-h':'l'}),$('em',null,L.name||L.text||''),$('span',{class:'hdl r','data-h':'r'}));
  return $('div',{class:'mTrack'},bar)}));
 syncPlayhead();
}
function syncPlayhead(){if(playheadEl)playheadEl.style.left=(T()/D()*100)+'%'}
const mobile=()=>getComputedStyle(document.getElementById('mTabs')||document.querySelector('.mTabs')).display!=='none';
function setTab(x){tab=x;document.getElementById('mApp').setAttribute('data-tab',tab);document.querySelectorAll('.mTabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab))}
function buildPanels(){buildProject();buildLayers();buildProps();buildTimeline();setTab(tab)}
function setRatio(){const [w,h]=RATIOS[proj.ratio]||RATIOS['16:9'];board.width=w;board.height=h;board.style.aspectRatio=w+'/'+h;refresh()}
function tick(now){
 if(!playing)return;t=(now-t0wall)/1000;
 if(stopAt!=null&&t>=stopAt){t=retTo!=null?retTo:stopAt;retTo=null;stopAt=null;playing=false;document.getElementById('mPlay').textContent='▶︎'}
 if(t>=proj.dur){t=proj.dur;playing=false;stopAt=null;document.getElementById('mPlay').textContent='▶︎'}
 refresh();if(playing)requestAnimationFrame(tick)
}
function play(){stopAt=null;retTo=null;if(playing){playing=false;document.getElementById('mPlay').textContent='▶︎';return}
 if(t>=proj.dur-.05)t=0;playing=true;t0wall=performance.now()-t*1000;document.getElementById('mPlay').textContent='Ⅱ';requestAnimationFrame(tick)}
async function exportVideo(){
 if(busy)return;playing=false;busy=true;selected=null;
 const btn=document.getElementById('mExport'),bar=document.getElementById('mProg'),lab=document.getElementById('mProgLabel'),box=document.getElementById('mExportBox'),dl=document.getElementById('mDownload'),pv=document.getElementById('mPreview');
 box.hidden=false;dl.hidden=true;pv.hidden=true;btn.disabled=true;lab.textContent='تجهيز التصدير…';bar.value=0;
 const session={cancelled:false,frameCount:0};
 try{
  const res=await RasmOffline.encode({canvas:board,duration:proj.dur,audio:null,render:x=>frame(ctx,x,board.width,board.height,false),session,format:document.getElementById('mFormat').value,
   onProgress:(f,d,n,fin)=>{bar.value=f*100;lab.textContent=fin?'إنهاء الملف…':'جارٍ التصدير · '+d+' / '+n+' إطار'}});
  const url=URL.createObjectURL(res.blob),ext=res.blob.type.includes('mp4')?'mp4':'webm';
  dl.href=url;dl.download='rasm-motion.'+ext;dl.hidden=false;pv.src=url;pv.hidden=false;lab.textContent='اكتمل التصدير · '+ext.toUpperCase()+' · '+(res.blob.size/1048576).toFixed(1)+' MB';
 }catch(e){lab.textContent='تعذر التصدير: '+(e&&e.message||e)}
 busy=false;btn.disabled=false;refresh();
}
function build(){
 board=document.getElementById('mBoard');ctx=board.getContext('2d');
 tplEl=document.getElementById('mTpls');layersEl=document.getElementById('mLayers');propsEl=document.getElementById('mProps');
 rulerEl=$('div',{class:'mRuler'});rowsEl=$('div',{class:'mRows'});playheadEl=$('div',{class:'mHead'});
 tlEl=document.getElementById('mTL');tlEl.append(rulerEl,rowsEl,playheadEl);
 document.querySelectorAll('.mTabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.t));
   const setDur=v=>{proj.dur=clamp(+v||12,1,300);t=Math.min(t,proj.dur);changed(true)};
 document.getElementById('mDur').onchange=e=>setDur(e.target.value);
 document.getElementById('mDurMinus').onclick=()=>setDur(proj.dur-1);document.getElementById('mDurPlus').onclick=()=>setDur(proj.dur+1);
 buildCats();buildTemplates();
 document.getElementById('mSearch').oninput=e=>{query=e.target.value;buildTemplates()};
 document.querySelectorAll('#mWhere button').forEach(b=>b.onclick=()=>{where=b.dataset.w;document.querySelectorAll('#mWhere button').forEach(x=>x.classList.toggle('on',x===b))});
 const sc=document.getElementById('mScrub');sc.oninput=()=>{playing=false;stopAt=null;document.getElementById('mPlay').textContent='▶︎';seek(sc.value/1000*proj.dur)};
 document.getElementById('mExportClose').onclick=()=>{if(!busy)document.getElementById('mExportBox').hidden=true};
 document.fonts&&document.fonts.load('700 24px Rasm').then(()=>{thumbs.forEach((cv,id)=>paintThumb(TEMPLATES.find(x=>x.id===id),cv));buildTemplates()});
 document.getElementById('mPlay').onclick=play;
 document.getElementById('mExport').onclick=exportVideo;
 document.getElementById('mClear').onclick=()=>{if(!document.getElementById('mClear').dataset.arm){document.getElementById('mClear').dataset.arm=1;document.getElementById('mClear').textContent='تأكيد المسح؟';setTimeout(()=>{document.getElementById('mClear').textContent='مسح الكل';delete document.getElementById('mClear').dataset.arm},2500);return}Core.layers=[];selected=null;changed(true);document.getElementById('mClear').textContent='مسح الكل';delete document.getElementById('mClear').dataset.arm};
 document.getElementById('mSave').onclick=()=>{const d=JSON.stringify({rasmMotion:2,project:proj,layers:Core.layers});const a=$('a',{href:URL.createObjectURL(new Blob([d],{type:'application/json'})),download:'rasm-motion.json'});a.click()};
 document.getElementById('mOpen').onclick=()=>{const i=$('input',{type:'file',accept:'.json',onchange:async()=>{try{const j=JSON.parse(await i.files[0].text());if(j.layers){Core.layers=j.layers;if(j.project)proj=Object.assign(proj,j.project);selected=null;persist();setRatio();changed(true)}}catch(e){flash('ملف غير صالح')}}});i.click()};
 // الخط الزمني
 tlEl.addEventListener('pointerdown',e=>{
  const bar=e.target.closest('.mBar');const rect=tlEl.getBoundingClientRect();
  if(!bar){seek((e.clientX-rect.left)/rect.width*D());tlEl.setPointerCapture(e.pointerId);tlEl._seek=true;return}
  const L=Core.layers.find(l=>l.id===bar.dataset.id);selected=L.id;
  tlEl._drag={L,h:e.target.dataset.h||'m',x:e.clientX,t0:L.t0,dur:L.dur,w:rect.width};tlEl.setPointerCapture(e.pointerId);buildPanels();refresh();
 });
 tlEl.addEventListener('pointermove',e=>{
  if(tlEl._seek){const r=tlEl.getBoundingClientRect();seek((e.clientX-r.left)/r.width*D());return}
  const g=tlEl._drag;if(!g)return;const d=(e.clientX-g.x)/g.w*D();
  if(g.h==='m')g.L.t0=Math.max(0,Math.round((g.t0+d)*20)/20);
  else if(g.h==='r')g.L.dur=Math.max(.3,Math.round((g.dur+d)*20)/20);
  else if(g.h==='l'){const nt=Math.max(0,g.t0+d);g.L.dur=Math.max(.3,g.dur-(nt-g.t0));g.L.t0=nt}
  buildTimeline();refresh();
 });
 const end=()=>{if(tlEl._drag){tlEl._drag=null;changed(true)}tlEl._seek=false};
 tlEl.addEventListener('pointerup',end);tlEl.addEventListener('pointercancel',end);
 // السحب على اللوحة
 const pos=e=>{const r=board.getBoundingClientRect();return[(e.clientX-r.left)/r.width*board.width,(e.clientY-r.top)/r.height*board.height]};
 board.addEventListener('pointerdown',e=>{
  const [px,py]=pos(e);const sel=Core.layers.find(l=>l.id===selected);
  if(sel&&sel._box){const b=sel._box;if(Math.abs(px-(b.cx+b.w/2+10))<30&&Math.abs(py-(b.cy+b.h/2+10))<30){drag={L:sel,mode:'scale',px,py,size:sel.size,w:sel.w,h:sel.h};board.setPointerCapture(e.pointerId);e.preventDefault();return}}
  for(let i=Core.layers.length-1;i>=0;i--){const L=Core.layers[i],b=L._box;if(!b||L.type==='wipe')continue;
   if(Math.abs(px-b.cx)<=b.w/2+14&&Math.abs(py-b.cy)<=b.h/2+14){selected=L.id;drag={L,mode:'move',px,py,x:L.x,y:L.y};board.setPointerCapture(e.pointerId);if(mobile())tab='props';buildPanels();refresh();e.preventDefault();return}}
  selected=null;buildPanels();refresh();
 });
 board.addEventListener('pointermove',e=>{
  if(!drag)return;const [px,py]=pos(e),W=board.width,H=board.height;
  if(drag.mode==='move'){drag.L.x=clamp(drag.x+(px-drag.px)/W,-.2,1.2);drag.L.y=clamp(drag.y+(py-drag.py)/H,-.2,1.2)}
  else{const k=clamp(1+((px-drag.px)/W+(py-drag.py)/H)*1.4,.15,6);if(drag.L.type==='text'||drag.L.type==='counter')drag.L.size=drag.size*k;else{drag.L.w=drag.w*k;drag.L.h=drag.h*k}}
  refresh();
 });
 const stopDrag=()=>{if(drag){drag=null;persist();buildProps()}};
 board.addEventListener('pointerup',stopDrag);board.addEventListener('pointercancel',stopDrag);
 document.addEventListener('keydown',e=>{
  if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;
  if((e.key==='Delete'||e.key==='Backspace')&&selected){Core.layers=Core.layers.filter(l=>l.id!==selected);selected=null;changed(true);e.preventDefault()}
  if(e.key===' '){play();e.preventDefault()}
 });
}
function init(){
 try{const p=JSON.parse(localStorage.getItem(PKEY)||'null');if(p)proj=Object.assign(proj,p)}catch(e){}
 Core.load();build();setRatio();buildPanels();
 if(!Core.layers.length){const tp=TEMPLATES.find(x=>x.id==='title');addLayers(tp.make(0.3));t=.3+tp.pv}
 refresh();
}
globalThis.RasmMotionApp=Object.freeze({seek,play,changed,setRatio,addLayers,get selected(){return selected},set selected(v){selected=v},get time(){return t},BGS,RATIOS,get project(){return proj},addTemplate:id=>addLayers(TEMPLATES.find(x=>x.id===id).make(t))});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
