'use strict';
/* محوّل المساعد لأداة رسم الوايت بورد: يضبط إعدادات المشهد المحدد من نص الطلب. */
(()=>{
const el=id=>document.getElementById(id);
const num=s=>Number(String(s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
function fire(id,value,type='change'){const e=el(id);if(!e||e.disabled)return false;e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event(type,{bubbles:true}));return true}
const speeds=()=>[...el('speed').options].map(o=>+o.value).sort((a,b)=>a-b);
const nearest=v=>speeds().reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a);
const snapshot=()=>({scenes:el('sceneSelect')?.options.length||0,selected:(el('sceneSelect')?.selectedIndex??0)+1,settings:{duration:+el('duration').value,speed:+el('speed').value,hold:+el('hold').value,handSize:+el('handSize').value,side:el('side').value==='-1'?'left':'right'}});
function apply(actions){
 const done=[];
 for(const a of actions){
  if(a.a==='select_scene'){const s=el('sceneSelect'),i=Math.round(+a.index)-1;if(s&&i>=0&&i<s.options.length){s.selectedIndex=i;s.dispatchEvent(new Event('change',{bubbles:true}));done.push('مشهد '+(i+1))}}
  else if(a.a==='set_scene'){
   if(a.duration!=null&&isFinite(+a.duration)&&fire('duration',Math.min(180,Math.max(1,+a.duration))))done.push('مدة '+a.duration);
   if(a.speed!=null&&isFinite(+a.speed)&&fire('speed',nearest(+a.speed)))done.push('سرعة');
   if(a.hold!=null&&isFinite(+a.hold)&&fire('hold',Math.min(70,Math.max(0,+a.hold))))done.push('ثبات');
   if(a.handSize!=null&&isFinite(+a.handSize)&&fire('handSize',Math.min(160,Math.max(55,+a.handSize))))done.push('حجم اليد');
   if(a.side&&fire('side',a.side==='left'?'-1':'1'))done.push('اتجاه اليد');
  }else if(a.a==='all_speed'){el('allSpeed')?.click();done.push('السرعة للكل')}
 }
 return done;
}
function localPlan(text,st){
 const t=text.toLowerCase(),acts=[],set={};const cur=st.settings;
 if(!st.scenes&&/ثانية|ثواني|اسرع|أسرع|ابطأ|أبطأ|اليد|ثبات/.test(t))return{reply:'مفيش مشاهد لسه. أضف صورك الأول من «إضافة صور»، وبعدها أظبطلك المدة والسرعة واليد.',actions:[]};
 let m=t.match(/([\d٠-٩]+(?:\.\d+)?)\s*(?:ثانية|ثواني|ث\b|s\b|sec)/);if(m)set.duration=num(m[1]);
 if(/اسرع|أسرع|سرّع|سرع|faster/.test(t)){const l=speeds(),i=l.indexOf(nearest(cur.speed));set.speed=l[Math.min(l.length-1,i+1)]}
 if(/ابطأ|أبطأ|بطّئ|بطء|slower/.test(t)){const l=speeds(),i=l.indexOf(nearest(cur.speed));set.speed=l[Math.max(0,i-1)]}
 if(/(كبر|كبّر|أكبر|اكبر).{0,8}اليد|bigger hand/.test(t))set.handSize=Math.min(160,cur.handSize+20);
 if(/(صغر|صغّر|أصغر|اصغر).{0,8}اليد|smaller hand/.test(t))set.handSize=Math.max(55,cur.handSize-20);
 if(/اليد اليسرى|left hand/.test(t))set.side='left';if(/اليد اليمنى|right hand/.test(t))set.side='right';
 m=t.match(/ثبات.{0,6}([\d٠-٩]+)/);if(m)set.hold=num(m[1]);
 if(Object.keys(set).length)acts.push({a:'set_scene',...set});
 if(/للكل|كل المشاهد|all scenes/.test(t)&&set.speed)acts.push({a:'all_speed'});
 if(acts.length)return{reply:'تمام، ظبطت إعدادات المشهد '+st.selected+'.',actions:acts};
 return{reply:'أقدر أظبط مدة المشهد وسرعة الرسم وحجم اليد واتجاهها. جرّب: «خلي المشهد 8 ثواني» أو «أسرع الرسم» أو «كبّر اليد». لإضافة صور اضغط «إضافة صور» وللتصدير زر «تصدير الفيديو».',actions:[]};
}
RasmBrain.register('draw',{snapshot,apply,localPlan});
RasmBrainUI.mount('draw',{title:'مساعد رسم الوايت بورد',hello:'أهلا! أنا رؤى. قولّي عايز تعدّل إيه في المشهد: المدة أو السرعة أو اليد.',chips:['خلي المشهد 8 ثواني','أسرع الرسم','كبّر اليد','اليد اليسرى']});
})();
