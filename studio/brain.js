'use strict';
/* العقل المشترك: مساعد ذكي واحد تستخدمه الأداتان. كل أداة تسجّل "محوّل" يصف حالتها وينفّذ أوامرها. */
(()=>{
const tools={};
/* عنوان نقطة الذكاء: يُضبط من <meta name="rasm-brain-endpoint"> أو RASM_BRAIN_ENDPOINT. على منصة ROUA هو /api/brain في الـWorker (نفس نموذج رؤى). */
const endpoint=()=>globalThis.RASM_BRAIN_ENDPOINT||document.querySelector('meta[name=rasm-brain-endpoint]')?.content||'/api/brain';
const register=(name,adapter)=>{tools[name]=adapter};
async function ask(tool,text,history=[]){
 const a=tools[tool];if(!a)throw Error('أداة غير مسجلة');
 const state=a.snapshot();let out,mode='cloud';
 try{
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000);
  const r=await fetch(endpoint(),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,text,state,history:history.slice(-6)}),signal:ctl.signal});
  clearTimeout(timer);
  if(!r.ok)throw Error('http '+r.status);
  out=await r.json();if(!out||typeof out.reply!=='string'||!Array.isArray(out.actions))throw Error('bad shape');
 }catch(e){mode='local';out=a.localPlan(text,state)}
 const applied=out.actions.length?a.apply(out.actions):[];
 return{reply:out.reply,mode,applied};
}
globalThis.RasmBrain=Object.freeze({register,ask,tools});
})();
