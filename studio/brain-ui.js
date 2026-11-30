'use strict';
/* واجهة المساعد المشتركة: زر عائم ولوحة محادثة. تعمل في أي أداة سجّلت محوّلها في RasmBrain. */
(()=>{
const mount=(tool,{title,chips,hello})=>{
 const $=(t,a,...k)=>{const e=document.createElement(t);for(const x in a||{}){if(x==='class')e.className=a[x];else if(x.startsWith('on'))e.addEventListener(x.slice(2),a[x]);else e.setAttribute(x,a[x])}e.append(...k.flat().filter(v=>v!=null));return e};
 const log=$('div',{class:'bLog',role:'log','aria-live':'polite'});
 const input=$('input',{type:'text',placeholder:'اكتب طلبك هنا…',dir:'auto','aria-label':'طلب للمساعد'});
 const badge=$('small',{class:'bMode'},'');
 const history=[];
 const say=(who,text)=>{log.append($('div',{class:'bMsg '+who},text));log.scrollTop=log.scrollHeight};
 async function send(text){
  text=(text||input.value).trim();if(!text)return;input.value='';say('me',text);history.push({r:'user',t:text});
  const wait=$('div',{class:'bMsg bot'},'…');log.append(wait);
  try{const r=await RasmBrain.ask(tool,text,history);wait.remove();say('bot',r.reply);history.push({r:'assistant',t:r.reply});
   badge.textContent=r.mode==='cloud'?'ذكاء سحابي':'وضع تجريبي محلي (بدون مفتاح)'}
  catch(e){wait.remove();say('bot','تعذر التنفيذ: '+(e.message||e))}
 }
 const panel=$('aside',{class:'brainPanel',hidden:'',dir:'rtl','aria-label':'المساعد الذكي'},
  $('div',{class:'bHead'},$('b',null,'✨ '+title),badge,$('button',{type:'button',onclick:()=>toggle(false),'aria-label':'إغلاق'},'✕')),
  log,$('div',{class:'bChips'},chips.map(c=>$('button',{type:'button',onclick:()=>send(c)},c))),
  $('form',{class:'bForm',onsubmit:e=>{e.preventDefault();send()}},input,$('button',{type:'submit',class:'bGo'},'إرسال')));
 const fab=$('button',{type:'button',class:'brainFab',onclick:()=>toggle(),'aria-label':'فتح المساعد الذكي'},'✨ المساعد');
 function toggle(v){const open=v==null?panel.hidden:v;panel.hidden=!open;fab.hidden=open;if(open)input.focus()}
 document.body.append(fab,panel);say('bot',hello);
 return{toggle,send};
};
globalThis.RasmBrainUI=Object.freeze({mount});
})();
