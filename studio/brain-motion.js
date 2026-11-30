'use strict';
/* محوّل المساعد لاستوديو الحركة: يبني ويعدّل الطبقات من طلب نصي (سحابي عبر /api/brain أو محلي بدون إنترنت). */
(()=>{
const Core=RasmMotionCore,App=RasmMotionApp,{TEMPLATES,PRESETS,LOOPS}=Core;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),isNum=v=>v!==''&&v!=null&&isFinite(+v);
const HEX=/^#[0-9a-f]{6}$/i,str=v=>String(v).slice(0,200);
const COLORS={'ذهبي':'#e8b43c','بنفسجي':'#6544ca','أحمر':'#e5484d','أزرق':'#2f6fed','أخضر':'#1fa971','أسود':'#1c1b2e','أبيض':'#ffffff','وردي':'#e86fa0'};
function snapshot(){
 const p=App.project;
 return{project:{dur:p.dur,ratio:p.ratio,bg:p.bg},time:+App.time.toFixed(2),selected:App.selected,
  layers:Core.layers.slice(0,40).map((l,i)=>({i:i+1,id:l.id,name:l.name,type:l.type,t0:+l.t0.toFixed(2),dur:+l.dur.toFixed(2),text:str(l.text||'')})),
  templates:TEMPLATES.map(t=>t.id)};
}
function find(target){
 const L=Core.layers;if(!L.length)return null;
 if(target==null||target==='last')return L[L.length-1];
 if(target==='selected')return L.find(l=>l.id===App.selected)||L[L.length-1];
 if(isNum(target)&&L[+target-1])return L[+target-1];
 return L.find(l=>l.id===target||l.name===target)||null;
}
const END=cur=>Core.layers.reduce((m,l)=>Math.max(m,l.t0+l.dur),cur);
function setProps(L,pr){
 const n=(k,a,b)=>{if(isNum(pr[k]))L[k]=clamp(+pr[k],a,b)};
 for(const k of['text','text2','suffix','name'])if(pr[k]!=null)L[k]=str(pr[k]);
 for(const k of['color','color2'])if(HEX.test(pr[k]||''))L[k]=pr[k];
 n('size',.02,.4);n('t0',0,600);n('dur',.2,120);n('x',0,1);n('y',0,1);n('w',.02,1.5);n('h',.005,1.5);n('rot',-360,360);n('opacity',0,1);n('to',-1e9,1e9);n('from',-1e9,1e9);
 if(pr.inP in PRESETS)L.inP=pr.inP;
 if(pr.outP in PRESETS)L.outP=pr.outP;
 if(LOOPS&&pr.loop in LOOPS)L.loop=pr.loop;
}
function addTemplate(a,cursor){
 const tp=TEMPLATES.find(x=>x.id===a.id);if(!tp)return null;
 const at=isNum(a.at)?clamp(+a.at,0,600):cursor;
 const list=tp.make(at),main=list.find(l=>['text','lower','counter','ring'].includes(l.type)||l.text);
 if(main){
  if(a.text!=null)main.text=str(a.text);
  if(a.text2!=null&&main.type==='lower')main.text2=str(a.text2);
  if(isNum(a.value)&&(main.type==='counter'||main.type==='ring'))main.to=main.type==='ring'?clamp(+a.value,0,100):clamp(+a.value,-1e9,1e9);
  if(a.suffix!=null&&main.type==='counter')main.suffix=str(a.suffix).slice(0,6);
  if(HEX.test(a.color||''))main.color=a.color;
 }
 if(a.id==='title'&&a.text2!=null&&list[2])list[2].text=str(a.text2);
 if(a.id==='bars'&&Array.isArray(a.items)){const it=a.items.slice(0,8).filter(x=>x&&isNum(x.v)).map(x=>({l:str(x.l||'').slice(0,20),v:clamp(+x.v,0,1e6)}));if(it.length)list[0].items=it}
 if(a.id==='bars'&&a.text!=null&&list[1])list[1].text=str(a.text);
 for(const L of list)Core.layers.push(L);
 App.selected=list[list.length-1].id;
 return list;
}
function apply(actions){
 const done=[],p=App.project;let cursor=0.3,added=false,firstT=null;
 for(const a of actions.slice(0,12)){
  if(!a||typeof a.a!=='string')continue;
  if(a.a==='add_template'){const l=addTemplate(a,isNum(a.at)?+a.at:Math.max(.3,END(0)-.2));if(l){done.push(l[0].name);added=true;if(firstT==null)firstT=Math.min(...l.map(x=>x.t0))}}
  else if(a.a==='update_layer'){const L=find(a.target);if(L&&a.props&&typeof a.props==='object'){setProps(L,a.props);done.push('تعديل '+(L.name||L.type))}}
  else if(a.a==='delete_layer'){const L=find(a.target);if(L){Core.layers.splice(Core.layers.indexOf(L),1);App.selected=null;done.push('حذف '+(L.name||L.type))}}
  else if(a.a==='set_project'){
   if(isNum(a.dur))p.dur=clamp(+a.dur,2,120);
   if(a.ratio in App.RATIOS){p.ratio=a.ratio;App.setRatio();const s=document.getElementById('mRatio');if(s)s.value=p.ratio}
   if(a.bg in App.BGS)p.bg=a.bg;
   done.push('إعدادات المشروع');
  }else if(a.a==='clear'){Core.layers.length=0;App.selected=null;done.push('مسح الكل')}
 }
 const end=END(0);if(end>p.dur)p.dur=Math.min(120,Math.ceil(end+.5));
 App.changed(true);
 const bgs=document.getElementById('mBg');if(bgs)bgs.value=p.bg;
 if(added)App.seek((firstT||0)+.9);
 return done;
}
const A2E=d=>Number(String(d).replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x)));
function localPlan(text){
 const raw=text.trim(),t=raw.toLowerCase(),acts=[];
 const quotes=[...raw.matchAll(/["«“'](.+?)["»”']/g)].map(m=>m[1]);let qi=0;
 const num=A2E((t.match(/[\d٠-٩]+(?:\.\d+)?/g)||[]).filter(x=>!/^\d+:\d+$/.test(x))[0]||'');
 let at=null;
 const items=[
  [/عداد|عدّاد|counter/,'counter'],[/عنوان|title/,'title'],[/مخطط|اعمدة|أعمدة|chart|bars/,'bars'],[/حلقة|نسبة|ring/,'ring'],
  [/شريط|lower/,'lower'],[/ماركر|إبراز|ابراز|highlight/,'hl'],[/احتفال|قصاصات|confetti/,'burst'],[/سهم|arrow/,'arrow'],
  [/ستيكر|إيموجي|sticker/,'sticker'],[/انتقال|transition|wipe/,'wipe'],
  [/روبو|robot/,'ch_robot'],[/ميمو/,'ch_blob'],[/قطة|قطوطة|cat/,'ch_cat'],[/بومة|owl/,'ch_owl'],[/شبح|ghost/,'ch_ghost'],[/فضائي|alien/,'ch_alien'],
  [/صاروخ|rocket/,'st_rocket'],[/لمبة|bulb/,'st_bulb'],[/قلب|heart/,'st_heart'],[/كأس|trophy/,'st_trophy'],[/تاج|crown/,'st_crown'],[/نار|fire/,'st_fire'],[/هدية|gift/,'st_gift'],[/كاميرا|camera/,'st_camera'],[/جرس|bell/,'st_bell'],[/برق|bolt/,'st_bolt'],
  [/ريلز|reel/,'s_reel'],[/عرض خاص|sale/,'s_sale'],[/تابعنا|follow/,'s_follow'],[/عد تنازلي|countdown/,'c_count'],[/اقتباس|quote/,'t_quote']];
 const found=items.map(([re,id])=>({id,i:t.search(re)})).filter(x=>x.i>=0).sort((a,b)=>a.i-b.i);
 if(/امسح الكل|احذف الكل|clear all/.test(t))acts.push({a:'clear'});
 let m=t.match(/([\d٠-٩]+)\s*(?:ثانية|ثواني|ث\b|sec|s\b)/);
 const proj={};if(m)proj.dur=A2E(m[1]);
 if(/عمودي|9:16|ريلز|reel|story/.test(t))proj.ratio='9:16';else if(/مربع|1:1/.test(t))proj.ratio='1:1';else if(/4:5/.test(t))proj.ratio='4:5';else if(/افقي|أفقي|16:9/.test(t))proj.ratio='16:9';
 if(/اسود|أسود|فاخر|black/.test(t))proj.bg='black';else if(/ليلي|داكن|night|dark/.test(t))proj.bg='night';else if(/بنفسجي|purple/.test(t))proj.bg='purple';else if(/ذهبي|gold/.test(t))proj.bg='gold';else if(/نعناع|mint/.test(t))proj.bg='mint';else if(/ورق|paper/.test(t))proj.bg='paper';
 if(Object.keys(proj).length)acts.push({a:'set_project',...proj});
 let used=false;
 for(const f of found){
  const o={a:'add_template',id:f.id};
  if(f.id==='counter'&&num!=='')o.value=+num;
  if(f.id==='ring'&&num!=='')o.value=+num;
  if(['title','lower','counter','ring','hl','sticker'].includes(f.id)&&quotes[qi]!=null)o.text=quotes[qi++];
  acts.push(o);used=true;
 }
 if(!acts.length)return{reply:'جرّب تطلب مثلًا: «اعمل عنوان وعدّاد 5000 وانتقال» أو «خلفية ليلية ومدة 15 ثانية» أو «احذف آخر طبقة». (الوضع المحلي بدون إنترنت فاهم الأوامر البسيطة.)',actions:[]};
 const names=Object.fromEntries(TEMPLATES.map(x=>[x.id,x.name]));
 return{reply:used?'تمام، ضفت '+found.map(f=>names[f.id]).join(' و')+' ورتّبتهم ورا بعض على التايم لاين.':'تمام، عدّلت المشروع.',actions:acts};
}
RasmBrain.register('motion',{snapshot,apply,localPlan});
const ui=RasmBrainUI.mount('motion',{title:'مساعد الموشن',hello:'أهلا! أنا رؤى. اكتبلي اللي عايزه وأنا أبني الطبقات: «اعمل عنوان بعداد وانتقال».',chips:['اعمل عنوان وعداد 5000 وانتقال','خلفية ليلية فيديو عمودي','ضيف احتفال','امسح الكل']});
const fab=document.querySelector('.brainFab'),st=document.querySelector('.stage');if(fab&&st)st.append(fab);
})();
