'use strict';
/* مكتبة القوالب مصنّفة، بهوية رؤى (أسود وذهبي). كل قالب make(t) يرجع طبقات تبدأ عند الزمن t. */
(()=>{
const Core=RasmMotionCore,{mk,PAL,TEMPLATES}=Core;
const G=PAL.gold,W='#ffffff',K='#0b0b0b',CR='#FBF7EE';
const CATS=[['all','الكل'],['titles','عناوين'],['lower','شرائح الأسماء'],['data','أرقام ومخططات'],['trans','انتقالات'],['social','سوشيال وإعلانات'],['shapes','أشكال وخطوط'],['fx','تأثيرات'],['chars','شخصيات'],['stickers','ستيكرز']];
TEMPLATES.length=0;
const add=(id,cat,name,desc,icon,make,opt={})=>TEMPLATES.push(Object.assign({id,cat,name,desc,icon,make},opt));
const txt=(o)=>mk(Object.assign({type:'text',color:W,weight:800,w:.86,inP:'fade',inD:.5,outP:'fade',outD:.35},o));
const rule=(t,y,w,d,o)=>mk(Object.assign({name:'خط',type:'shape',shape:'line',t0:t,dur:d,x:.5,y,w,h:.012,color:G,inP:'wipe',inD:.6,outP:'fade',outD:.3,ease:'smooth'},o));
const art=(id,t,o)=>mk(Object.assign({name:'',type:'art',art:id,t0:t,dur:3.4,x:.5,y:.5,h:.5,w:.3,color:null,color2:null,inP:'pop',inD:.55,outP:'zoom',outD:.35,loop:'float',ease:'out'},o));

/* ---------- عناوين ---------- */
add('title','titles','عنوان سينمائي','كلمات تتفرقع مع خط ذهبي','✦',t=>[
 txt({name:'العنوان',text:'قصة تستحق أن تُرسم',t0:t,dur:4,y:.44,size:.105,inP:'words',inD:1.5,shadow:true}),
 rule(t+.5,.64,.34,3.5),txt({name:'سطر فرعي',text:'رُؤَى · شريكك في الأعمال',t0:t+1.1,dur:2.9,y:.73,size:.045,weight:600,color:G,inP:'up',inD:.6})]);
add('t_big','titles','كلمة ضخمة','كلمة واحدة بحجم كبير','Aa',t=>[
 txt({name:'كلمة',text:'انطلاق',t0:t,dur:3,y:.48,size:.3,weight:900,color:G,inP:'zoom',inD:.8,loop:'pulse',shadow:true}),
 txt({name:'تحتها',text:'ابدأ من هنا',t0:t+.8,dur:2.2,y:.78,size:.06,weight:600,inP:'up',inD:.5})]);
add('t_type','titles','عنوان بالكتابة','يُكتب حرفًا حرفًا','⌨',t=>[
 txt({name:'مكتوب',text:'فكرتك تبدأ بكلمة',t0:t,dur:4,y:.46,size:.1,inP:'type',inD:1.8,outP:'fade'}),
 mk({name:'مؤشر',type:'shape',shape:'line',t0:t+1.8,dur:2.2,x:.5,y:.62,w:.05,h:.012,color:G,inP:'fade',inD:.2,loop:'pulse'})]);
add('t_stack','titles','عنوان من سطرين','سطر أبيض وسطر ذهبي','☰',t=>[
 txt({name:'سطر 1',text:'نصنع التكنولوجيا',t0:t,dur:3.4,y:.38,size:.12,weight:900,inP:'right',inD:.5}),
 txt({name:'سطر 2',text:'التي تصنع الفارق',t0:t+.4,dur:3,y:.56,size:.12,weight:900,color:G,inP:'left',inD:.5,shadow:true}),
 rule(t+.9,.72,.4,2.5)]);
add('t_band','titles','عنوان على شريط','نص أسود على شريط ذهبي','▬',t=>[
 mk({name:'شريط',type:'shape',shape:'rect',t0:t,dur:3.4,x:.5,y:.5,w:1.1,h:.22,color:G,inP:'wipe',inD:.4,outP:'wipe',outD:.3}),
 txt({name:'نص',text:'عرض الليلة',t0:t+.2,dur:3,y:.5,size:.13,weight:900,color:K,inP:'pop',inD:.4})]);
add('hl','titles','إبراز بالقلم','ماركر عريض خلف النص','▭',t=>[
 mk({name:'ماركر',type:'shape',shape:'rect',radius:.3,t0:t,dur:3.5,x:.5,y:.5,w:.62,h:.13,color:G,opacity:.9,rot:-2,inP:'wipe',inD:.8,outP:'fade',outD:.4,ease:'smooth'}),
 txt({name:'النص',text:'هنا الفكرة كلها',t0:t+.2,dur:3.3,y:.5,w:.7,size:.085,color:K,inP:'fade'})]);
add('t_kicker','titles','عنوان مع تصنيف','كبسولة صغيرة فوق العنوان','◖',t=>[
 txt({name:'تصنيف',text:'جديد',t0:t,dur:3.6,y:.3,w:.4,size:.04,weight:800,color:K,bg:G,inP:'down',inD:.4}),
 txt({name:'العنوان',text:'عنوان قوي بسطرين',t0:t+.25,dur:3.3,y:.5,size:.1,weight:900,inP:'words',inD:1}),
 txt({name:'وصف',text:'سطر قصير يشرح الفكرة',t0:t+1,dur:2.6,y:.72,size:.045,weight:500,color:CR,inP:'up'})]);
add('t_quote','titles','اقتباس','علامة اقتباس ونص','❝',t=>[
 txt({name:'علامة',text:'”',t0:t,dur:4,x:.5,y:.26,w:.3,size:.5,weight:900,color:G,inP:'zoom',inD:.7,opacity:.9}),
 txt({name:'الاقتباس',text:'الجودة قبل التسليم',t0:t+.4,dur:3.5,y:.58,size:.085,weight:800,inP:'words',inD:1}),
 txt({name:'القائل',text:'— اسم القائل',t0:t+1.4,dur:2.5,y:.78,size:.04,weight:600,color:G,inP:'up'})]);
add('t_split','titles','عنوان منقسم','كلمتان تتقابلان','⇄',t=>[
 txt({name:'يمين',text:'فكرة',t0:t,dur:3.2,x:.72,y:.5,w:.45,size:.16,weight:900,inP:'right',inD:.5}),
 txt({name:'يسار',text:'وتنفيذ',t0:t+.15,dur:3,x:.28,y:.5,w:.45,size:.16,weight:900,color:G,inP:'left',inD:.5}),
 mk({name:'فاصل',type:'shape',shape:'line',t0:t+.5,dur:2.6,x:.5,y:.5,w:.012,h:.34,color:W,inP:'wipe',inD:.5})]);

/* ---------- شرائح الأسماء ---------- */
add('lower','lower','شريط الاسم','شريط سفلي ينزلق مع اسم ووصف','▭',t=>[
 mk({name:'شريط الاسم',type:'lower',t0:t,dur:4,x:.5,y:.84,w:.62,h:.17,color:'#1b1810',color2:G,textColor:W,text:'عبدالله نوبي',text2:'مؤسس · رُؤَى',inP:'left',inD:.7,outP:'right',outD:.5,ease:'smooth'})]);
add('l_gold','lower','شريط ذهبي','شريط ذهبي بنص أسود','▰',t=>[
 mk({name:'شريط ذهبي',type:'lower',t0:t,dur:4,x:.5,y:.84,w:.62,h:.17,color:G,color2:K,textColor:K,text:'اسم الضيف',text2:'المسمى الوظيفي',inP:'right',inD:.6,outP:'fade',outD:.4,ease:'smooth'})]);
add('l_line','lower','خط واسم','اسم بسيط فوق خط ذهبي','—',t=>[
 txt({name:'الاسم',text:'اسم المتحدث',t0:t,dur:3.6,x:.7,y:.8,w:.5,size:.065,weight:800,inP:'up',inD:.5}),
 rule(t+.15,.855,.4,3.4,{x:.7}),txt({name:'الوصف',text:'وصف قصير',t0:t+.3,dur:3.3,x:.7,y:.9,w:.5,size:.04,weight:500,color:G,inP:'up'})]);
add('l_pill','lower','كبسولة','نص داخل كبسولة','◖◗',t=>[
 txt({name:'كبسولة',text:'الموقع · القاهرة',t0:t,dur:3.4,y:.88,w:.6,size:.05,weight:700,color:K,bg:W,inP:'pop',inD:.4})]);
add('l_sub','lower','ترجمة','ترجمة سفلية على خلفية','CC',t=>[
 txt({name:'ترجمة',text:'اكتب الجملة هنا ليقرأها المشاهد',t0:t,dur:3.6,y:.88,w:.8,size:.05,weight:600,color:W,bg:'rgba(0,0,0,.72)',inP:'fade',inD:.25,outD:.25})]);
add('l_tag','lower','وسم تعريف','شارة ذهبية صغيرة بالزاوية','⌖',t=>[
 txt({name:'شارة',text:'رُؤَى',t0:t,dur:4,x:.88,y:.1,w:.2,size:.055,weight:900,color:K,bg:G,inP:'pop',inD:.4,loop:'pulse'})]);

/* ---------- أرقام ومخططات ---------- */
add('counter','data','عدّاد','رقم يعدّ تصاعديًا مع وصف','١٢٣',t=>[
 mk({name:'عدّاد',type:'counter',t0:t,dur:4,y:.46,from:0,to:12500,suffix:'+',text:'اكتب وصف الرقم',size:.2,color:G,color2:W,inP:'pop',inD:.6,countDur:2,shadow:true,ease:'out'})]);
add('c_pct','data','نسبة كبيرة','عدّاد بنسبة مئوية','%',t=>[
 mk({name:'نسبة',type:'counter',t0:t,dur:4,y:.46,from:0,to:90,suffix:'%',text:'نسبة الإنجاز',size:.24,color:W,color2:G,inP:'zoom',inD:.6,countDur:2.2,shadow:true})]);
add('c_count','data','عد تنازلي','٥ إلى ٠','٥',t=>[
 mk({name:'عد تنازلي',type:'counter',t0:t,dur:5,y:.5,from:5,to:0,text:'استعد',size:.4,arabicDigits:true,color:G,color2:W,inP:'fade',inD:.3,countDur:4.6,ease:'linear',loop:'pulse'})]);
add('bars','data','مخطط أعمدة','أعمدة تنمو واحدًا بعد الآخر','▮▮',t=>[
 mk({name:'مخطط',type:'bars',t0:t,dur:5,y:.54,w:.62,h:.5,color:G,color2:W,textColor:W,items:[{l:'يناير',v:20},{l:'فبراير',v:38},{l:'مارس',v:55},{l:'أبريل',v:92}],inP:'fade',inD:.4,outP:'fade',outD:.5}),
 txt({name:'عنوان المخطط',text:'النمو الشهري',t0:t,dur:5,y:.12,w:.7,size:.07,inP:'down',inD:.6})]);
add('c_bars5','data','مخطط خمس أعمدة','خمسة عناصر ذهبية','▮▮▮',t=>[
 mk({name:'مخطط',type:'bars',t0:t,dur:5,y:.56,w:.8,h:.5,color:G,color2:CR,textColor:W,items:[{l:'أ',v:30},{l:'ب',v:55},{l:'ج',v:40},{l:'د',v:80},{l:'هـ',v:65}],inP:'fade',inD:.4,outP:'fade',outD:.5}),
 txt({name:'عنوان',text:'عنوان المخطط',t0:t,dur:5,y:.12,w:.7,size:.065,color:G,inP:'down',inD:.5})]);
add('ring','data','حلقة نسبة','دائرة تمتلئ حتى النسبة','◔',t=>[
 mk({name:'حلقة',type:'ring',t0:t,dur:4,y:.46,w:.34,h:.34,to:87,color:G,color2:W,textColor:W,text:'نسبة الرضا',inP:'zoom',inD:.7,countDur:2})]);
add('c_trio','data','ثلاثة أرقام','ثلاثة عدّادات جنبًا لجنب','⁝⁝⁝',t=>[0,1,2].map(i=>mk({name:'رقم '+(i+1),type:'counter',t0:t+i*.2,dur:4,x:[.2,.5,.8][i],y:.5,from:0,to:[100,250,40][i],suffix:'+',text:['عنصر','عنصر','عنصر'][i],size:.12,color:G,color2:W,inP:'up',inD:.5,countDur:1.8})));
add('c_steps','data','خطوات مرقّمة','ثلاث خطوات تظهر تباعًا','①②',t=>[
 ...[0,1,2].map(i=>txt({name:'رقم '+(i+1),text:'٠'+'١٢٣'[i],t0:t+i*.6,dur:3.2-i*.4,x:[.8,.5,.2][i],y:.4,w:.3,size:.16,weight:900,color:G,inP:'pop',inD:.4})),
 ...['نفهمك','نصمّم','نبني'].map((s,i)=>txt({name:'خطوة '+(i+1),text:s,t0:t+i*.6+.2,dur:3-i*.4,x:[.8,.5,.2][i],y:.6,w:.3,size:.06,inP:'up',inD:.4}))]);
add('c_prog','data','شريط تقدّم','يمتلئ من اليمين','▭▭',t=>[
 mk({name:'خلفية الشريط',type:'shape',shape:'line',t0:t,dur:4,x:.5,y:.5,w:.7,h:.04,color:'#2a2418',inP:'fade',inD:.2}),
 mk({name:'التقدّم',type:'shape',shape:'line',t0:t+.2,dur:3.8,x:.5,y:.5,w:.7,h:.04,color:G,inP:'wipe',inD:2,ease:'smooth'}),
 txt({name:'وصف',text:'جارٍ التحميل',t0:t,dur:4,y:.4,w:.6,size:.05,weight:700,inP:'fade'})]);

/* ---------- انتقالات ---------- */
const tr=(id,name,desc,icon,shape,c1,c2)=>add(id,'trans',name,desc,icon,t=>[mk({name:'انتقال',type:'wipe',shape,t0:Math.max(0,t-.6),dur:1.2,color:c1,color2:c2,inP:'none',outP:'none'})],{pv:.28});
tr('wipe','ستارة ذهبية','ستارة تغطي ثم تكشف','◐','curtain',G,K);
tr('tr_circle','دائرة','دائرة تتسع وتنكمش','◉','circle',G,K);
tr('tr_slash','شريحة مائلة','مسح مائل سريع','◢','slash',G,K);
tr('tr_black','ستارة سوداء','انتقال داكن هادئ','■','curtain','#000000',G);
tr('tr_white','ستارة عاجية','انتقال فاتح','□','slash',CR,G);
tr('tr_ring','حلقة سوداء','دائرة بحد ذهبي','◎','circle','#000000',G);
add('tr_flash','trans','وميض','وميض أبيض سريع','⚡',t=>[mk({name:'وميض',type:'shape',shape:'rect',t0:Math.max(0,t-.15),dur:.45,x:.5,y:.5,w:1.2,h:1.2,color:'#ffffff',inP:'fade',inD:.12,outP:'fade',outD:.3})],{pv:.12});

/* ---------- سوشيال وإعلانات ---------- */
add('s_reel','social','غلاف ريلز','تصنيف وعنوان وحساب','▶',t=>[
 txt({name:'تصنيف',text:'ريلز جديد',t0:t,dur:4,y:.22,w:.4,size:.038,color:K,bg:G,inP:'down',inD:.4}),
 txt({name:'العنوان',text:'اكتب عنوانك هنا',t0:t+.2,dur:3.8,y:.46,w:.85,size:.085,weight:900,inP:'words',inD:1.1}),
 rule(t+.6,.62,.3,3.4),txt({name:'الحساب',text:'@اسمك',t0:t+.9,dur:3.1,y:.86,w:.5,size:.04,weight:600,color:G,inP:'up'})]);
add('s_sale','social','عرض خاص','نجمة مدوّرة مع نص','٪',t=>[
 mk({name:'نجمة',type:'shape',shape:'spike',t0:t,dur:3.6,x:.5,y:.5,w:.46,h:.46,color:G,inP:'pop',inD:.5,loop:'spin'}),
 txt({name:'عرض',text:'عرض',t0:t+.2,dur:3.4,y:.45,w:.3,size:.12,weight:900,color:K,inP:'zoom',inD:.4}),
 txt({name:'خاص',text:'خاص',t0:t+.35,dur:3.25,y:.58,w:.3,size:.09,weight:900,color:K,inP:'up',inD:.4})]);
add('s_new','social','شارة جديد','كبسولة مائلة مع احتفال','★',t=>[
 txt({name:'جديد',text:'جديد',t0:t,dur:3.2,y:.5,w:.5,size:.14,weight:900,color:K,bg:G,rot:-6,inP:'drop',inD:.7,loop:'wiggle'}),
 mk({name:'قصاصات',type:'burst',mono:true,color:G,color2:W,count:50,t0:t+.5,dur:1.6,x:.5,y:.5,seed:11,inP:'none',outP:'none'})]);
add('s_follow','social','تابعنا','نص وسهم وحساب','➜',t=>[
 txt({name:'تابعنا',text:'تابعنا',t0:t,dur:3.6,y:.4,size:.14,weight:900,inP:'right',inD:.5}),
 mk({name:'سهم',type:'shape',shape:'arrow',t0:t+.4,dur:3.2,x:.5,y:.6,w:.26,h:.1,color:G,rot:90,inP:'wipe',inD:.5,loop:'float'}),
 txt({name:'حساب',text:'@اسمك',t0:t+.7,dur:2.9,y:.82,size:.055,weight:700,color:G,inP:'up'})]);
add('s_cta','social','دعوة للتواصل','زر ذهبي ونص صغير','☎',t=>[
 txt({name:'زر',text:'تواصل معنا',t0:t,dur:3.6,y:.5,w:.6,size:.09,weight:900,color:K,bg:G,inP:'pop',inD:.5,loop:'pulse'}),
 txt({name:'نص صغير',text:'الرابط في الوصف',t0:t+.5,dur:3.1,y:.68,size:.04,color:CR,inP:'up'})]);
add('s_prod','social','إعلان منتج','اسم ووصف وزر طلب','🛍',t=>[
 txt({name:'اسم',text:'اسم المنتج',t0:t,dur:4,y:.34,size:.12,weight:900,inP:'zoom',inD:.6}),
 rule(t+.4,.5,.3,3.5),txt({name:'وصف',text:'وصف قصير ومميز للمنتج',t0:t+.6,dur:3.4,y:.6,size:.05,weight:500,color:CR,inP:'up'}),
 txt({name:'زر',text:'اطلب الآن',t0:t+1.1,dur:2.9,y:.8,w:.4,size:.06,weight:900,color:K,bg:G,inP:'pop',inD:.4})]);
add('s_story','social','نص ستوري','نص أبيض مائل على كبسولة','Aa',t=>[
 txt({name:'ستوري',text:'اكتب هنا',t0:t,dur:3.4,y:.5,w:.6,size:.09,weight:900,color:K,bg:W,rot:-3,inP:'pop',inD:.45,loop:'wiggle'})]);
add('s_outro','social','ختام','سؤال ودعوة','؟',t=>[
 txt({name:'سؤال',text:'عندك فكرة؟',t0:t,dur:4,y:.36,size:.15,weight:900,inP:'words',inD:.8}),
 rule(t+.8,.52,.4,3.2),txt({name:'جواب',text:'خلّينا نحوّلها لواقع',t0:t+1,dur:3,y:.64,size:.09,weight:800,color:G,inP:'up'})]);

/* ---------- أشكال وخطوط ---------- */
add('arrow','shapes','سهم يشير','سهم يُمسح ثم ينبض','➜',t=>[mk({name:'سهم',type:'shape',shape:'arrow',t0:t,dur:3.5,x:.5,y:.55,w:.3,h:.12,color:G,rot:12,inP:'wipe',inD:.6,loop:'float',ease:'back'})]);
add('sh_circle','shapes','دائرة نابضة','دائرة ذهبية تنبض','●',t=>[mk({name:'دائرة',type:'shape',shape:'circle',t0:t,dur:3.4,x:.5,y:.5,w:.22,h:.22*16/9,color:G,inP:'pop',inD:.5,loop:'pulse'})]);
add('sh_star','shapes','نجمة دوّارة','نجمة تدور','★',t=>[mk({name:'نجمة',type:'shape',shape:'star',t0:t,dur:3.4,x:.5,y:.5,w:.2,h:.36,color:G,inP:'spin',inD:.7,loop:'spin'})]);
add('sh_line','shapes','خط يُمسح','خط ذهبي طويل','─',t=>[rule(t,.5,.6,3.4,{h:.014,inD:.8})]);
add('sh_under','shapes','تسطير','خط مزدوج تحت النص','═',t=>[rule(t,.5,.5,3.2,{h:.01}),rule(t+.2,.54,.34,3,{h:.01,color:W})]);
add('sh_frame','shapes','إطار','إطار ذهبي بدون تعبئة','▢',t=>[mk({name:'إطار',type:'shape',shape:'rect',radius:.04,stroke:true,strokeW:8,t0:t,dur:3.6,x:.5,y:.5,w:.84,h:.8,color:'rgba(0,0,0,0)',color2:G,inP:'zoom',inD:.6,outP:'fade'})]);
add('sh_dots','shapes','ثلاث نقاط','نقاط تظهر تباعًا','•••',t=>[0,1,2].map(i=>mk({name:'نقطة '+(i+1),type:'shape',shape:'circle',t0:t+i*.2,dur:3.2-i*.2,x:.42+i*.08,y:.5,w:.04,h:.07,color:i===1?W:G,inP:'pop',inD:.4,loop:'float'})));
add('sh_tri','shapes','مثلث','مثلث يهبط','▲',t=>[mk({name:'مثلث',type:'shape',shape:'tri',t0:t,dur:3.4,x:.5,y:.5,w:.16,h:.28,color:G,inP:'drop',inD:.8,loop:'wiggle'})]);

/* ---------- تأثيرات ---------- */
add('burst','fx','قصاصات ذهبية','قصاصات تنفجر من المنتصف','✺',t=>[
 mk({name:'قصاصات',type:'burst',mono:true,color:G,color2:W,count:60,t0:t,dur:2,x:.5,y:.5,seed:Math.floor(Math.random()*90)+3,inP:'none',outP:'none'})],{pv:.6});
add('fx_color','fx','قصاصات ملوّنة','قصاصات متعدّدة الألوان','🎉',t=>[
 mk({name:'قصاصات',type:'burst',count:60,t0:t,dur:2,x:.5,y:.5,seed:Math.floor(Math.random()*90)+3,inP:'none',outP:'none'})],{pv:.6});
add('fx_star','fx','نجمة احتفال','نجمة تنفجر وتدور','✹',t=>[
 mk({name:'نجمة',type:'shape',shape:'spike',t0:t,dur:2.6,x:.5,y:.5,w:.2,h:.36,color:G,inP:'pop',inD:.55,outP:'zoom',outD:.4,loop:'spin'}),
 mk({name:'قصاصات',type:'burst',mono:true,color:G,color2:W,count:40,t0:t,dur:1.6,x:.5,y:.5,seed:5,inP:'none',outP:'none'})],{pv:.5});
add('fx_sparks','fx','نجوم متلألئة','نجوم صغيرة تظهر وتختفي','✧',t=>[[.2,.3,.07],[.78,.25,.05],[.3,.72,.05],[.7,.7,.08],[.5,.5,.04]].map(([x,y,s],i)=>mk({name:'نجمة '+(i+1),type:'shape',shape:'star',t0:t+i*.2,dur:2.6,x,y,w:s*.6,h:s*1.07,color:i%2?W:G,inP:'pop',inD:.4,outP:'zoom',loop:'spin'})));
add('fx_waves','fx','موجات','دوائر تتّسع','◎',t=>[0,1,2].map(i=>mk({name:'موجة '+(i+1),type:'shape',shape:'circle',stroke:true,strokeW:6,t0:t+i*.35,dur:1.6,x:.5,y:.5,w:.3,h:.53,color:'rgba(0,0,0,0)',color2:G,inP:'zoom',inD:1.4,outP:'fade',outD:1,opacity:.9})),{pv:1});
add('fx_flash','fx','برق','برق ذهبي ينبض','⚡',t=>[art('bolt',t,{h:.6,loop:'pulse',dur:2.6})]);

/* ---------- شخصيات ---------- */
const chr=(id,name,hello,y)=>add('ch_'+id,'chars',name,'شخصية متحرّكة مع فقاعة كلام','🙂',t=>[
 art(id,t,{name,x:.5,y:y||.56,h:.56,inP:'drop',inD:.8,loop:'float'}),
 txt({name:'فقاعة',text:hello,t0:t+.8,dur:2.6,x:.5,y:.15,w:.6,size:.055,weight:800,color:K,bg:W,inP:'pop',inD:.35})],{art:id});
chr('robot','روبو','أهلاً بيك!');chr('blob','ميمو','يلّا نبدأ!');chr('cat','قطوطة','مياو! عندي فكرة');chr('owl','بومة','تعلّم حاجة جديدة');chr('ghost','شبح لطيف','بووو!');chr('alien','فضائي','وصلنا من بعيد');
add('ch_duo','chars','روبو وميمو','شخصيتان تتحاوران','👥',t=>[
 art('robot',t,{name:'روبو',x:.28,y:.58,h:.46,inP:'left',inD:.6}),art('blob',t+.3,{name:'ميمو',x:.72,y:.58,h:.46,inP:'right',inD:.6}),
 txt({name:'سؤال',text:'جاهز؟',t0:t+.9,dur:2.4,x:.28,y:.2,w:.3,size:.05,color:K,bg:W,inP:'pop',inD:.3}),
 txt({name:'رد',text:'جاهز!',t0:t+1.6,dur:1.8,x:.72,y:.2,w:.3,size:.05,color:K,bg:G,inP:'pop',inD:.3})],{art:'robot'});

/* ---------- ستيكرز ---------- */
const STK={rocket:['wiggle'],bulb:['pulse'],heart:['float'],star:['wiggle'],trophy:['float'],megaphone:['wiggle'],camera:['float'],clap:['float'],crown:['float'],gem:['float'],fire:['pulse'],check:['float'],bell:['float'],pin:['float'],play:['float'],chat:['float'],bolt:['pulse'],gift:['wiggle'],balloon:['float'],coin:['float']};
for(const a of RasmArt.LIST.filter(a=>a.cat==='stickers'))
 add('st_'+a.id,'stickers',a.name,'ستيكر مرسوم متحرّك','★',t=>[art(a.id,t,{name:a.name,h:.46,dur:3.2,loop:(STK[a.id]||['float'])[0]})],{art:a.id});
add('sticker','stickers','إيموجي','إيموجي يقفز ويهتز','😀',t=>[txt({name:'إيموجي',text:'🎉',t0:t,dur:3,x:.82,y:.2,w:.2,size:.2,inP:'pop',inD:.6,outP:'zoom',loop:'wiggle'})]);

/* وقت المعاينة: حين تكتمل أغلب الطبقات */
for(const tp of TEMPLATES){
 if(tp.pv==null){const ls=tp.make(0);let e=0,m=9;for(const l of ls){e=Math.max(e,l.t0+Math.max(l.inD||0,l.countDur||0)+.2);m=Math.min(m,l.t0+l.dur-.1)}tp.pv=Math.max(.3,Math.min(e,m,2.6))}
 else if(tp.id.startsWith('tr')||tp.id==='wipe'){const l=tp.make(0)[0];tp.pv=l.t0+tp.pv*l.dur}
}
globalThis.RasmCats=CATS;
})();
