// Admin: public-site content (works, series, packages, team, texts, design, images, links, inbox). Uses globals from index.html.
Object.assign(ERR,{bad_color:"اللون مش مظبوط",bad_font:"الخط ده مش متاح",bad_link:"اللينك مش مظبوط (لازم يبدأ بـ https://)",bad_image:"الصورة مش مقبولة (PNG أو JPG أو WebP أو GIF)",too_big:"الصورة كبيرة قوي",in_use:"الصورة دي مستخدمة. شيلها من مكانها الأول",bad_youtube:"لينك يوتيوب مش مظبوط",bad_title:"العنوان مطلوب",bad_series:"السلسلة مش موجودة",not_empty:"في محتوى موجود بالفعل",bad_kind:"نوع غير معروف"});
let SA=null,SALOADING=false,ADM="team",FV={},FD=null;
const KL={work:"عمل",series:"سلسلة",episode:"حلقة",package:"باقة",member:"عضو",reel:"ريل"};
const imgSrc=v=>!v?"":/^m:/.test(v)?"/api/media/"+v.slice(2):/^yt:/.test(v)?"https://i.ytimg.com/vi/"+v.slice(3)+"/hqdefault.jpg":"/"+v;
async function loadSite(){if(SALOADING)return;SALOADING=true;try{SA=await api("/admin/site")}catch(e){if(e.error!="auth")toast(ERR[e.error]||"مقدرناش نحمّل بيانات الموقع")}SALOADING=false;R()}
async function sact(p,b){try{const r=await api("/admin"+p,b);await loadSite();return r}catch(e){if(e.error!="auth")toast(ERR[e.error]||"حصل خطأ. جرب تاني");return null}}
const itemsOf=(k,sid)=>SA.items.filter(i=>i.kind==k&&(k!="episode"||i.extra.series==sid));
const IMGBOX=(v,s=44)=>`<span style="width:${s}px;height:${s}px;border-radius:8px;background:var(--soft);flex:none;overflow:hidden;display:inline-block">${v?`<img src="${esc(imgSrc(v))}" style="width:100%;height:100%;object-fit:cover" alt="">`:""}</span>`;
const sTog=(k,l,sub,on,fn)=>`<div class="tg"><div>${l}${sub?`<div class="sub">${sub}</div>`:""}</div><button class="sw ${on?"on":""}" onclick="${fn}"></button></div>`;

// ---- generic form modal
function sform(title,fields,init,onSave){FD={title,fields,onSave};FV={...init};renderForm()}
function renderForm(){const {title,fields}=FD;
 const f=fields.map(x=>{const v=FV[x.k]??"",id="sf_"+x.k,ev=`oninput="FV['${x.k}']=this.value"`;let c;
  if(x.t=="area"||x.t=="lines")c=`<textarea id="${id}" rows="${x.t=="lines"?5:3}" ${x.dir?`dir="${x.dir}"`:""} ${ev} placeholder="${esc(x.ph||"")}">${esc(v)}</textarea>`;
  else if(x.t=="sel")c=`<select id="${id}" onchange="FV['${x.k}']=this.value">${x.opts.map(o=>`<option value="${esc(o[0])}" ${o[0]==v?"selected":""}>${esc(o[1])}</option>`).join("")}</select>`;
  else if(x.t=="chk")return sTog(x.k,esc(x.l),"",!!FV[x.k],`FV['${x.k}']=!FV['${x.k}'];renderForm()`);
  else if(x.t=="img")c=`<div style="display:flex;align-items:center;gap:10px">${IMGBOX(v,56)}<button class="btn g" onclick="pickImage('${x.k}')">${v?"تغيير الصورة":"اختيار صورة"}</button>${v?`<button class="btn g" onclick="FV['${x.k}']='';renderForm()">إزالة</button>`:""}</div>`;
  else c=`<input id="${id}" value="${esc(v)}" ${x.dir?`dir="${x.dir}"`:""} ${ev} placeholder="${esc(x.ph||"")}" autocomplete="off">`;
  return `<label class="sub">${esc(x.l)}</label>${c}${x.h?`<div class="sub">${esc(x.h)}</div>`:""}`}).join("");
 document.getElementById("ov").innerHTML=`<div class="modal"><div style="max-height:88vh;overflow:auto"><b style="font-size:16px">${esc(title)}</b>${f}<div class="row" style="margin-top:16px"><button class="btn g" onclick="document.getElementById('ov').innerHTML=''">إلغاء</button><button class="btn" id="sfok">حفظ</button></div></div></div>`;
 document.getElementById("sfok").onclick=async()=>{const r=await FD.onSave({...FV});if(r)document.getElementById("ov").innerHTML=""}}

// ---- image picker + upload
function pickImage(k){const m=SA.media,B=["desk","drama","falcon","grandma","headphones","hero","kids","product","scifi"].map(n=>"assets/img/"+n+".jpg");
 const cell=v=>`<button onclick="setImg('${esc(k)}','${esc(v)}')" style="border:2px solid ${FV[k]==v?"var(--acc)":"var(--line)"};border-radius:10px;padding:0;background:none;width:76px;height:76px;overflow:hidden">${IMGBOX(v,72)}</button>`;
 document.getElementById("ov2").innerHTML=`<div class="modal" style="z-index:40" onclick="if(event.target==this)this.remove()"><div style="max-height:88vh;overflow:auto"><b style="font-size:16px">اختار صورة</b>
 <div class="row"><span class="sub">ارفع صورة جديدة (PNG أو JPG أو WebP)</span><button class="btn" onclick="document.getElementById('upl').click()">رفع</button></div><input id="upl" type="file" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none" onchange="uploadImg(this.files[0],'${esc(k)}')">
 <h3>صورك المرفوعة (${m.length})</h3><div style="display:flex;gap:8px;flex-wrap:wrap">${m.map(x=>cell("m:"+x.id)).join("")||'<span class="sub">لسه مفيش صور مرفوعة</span>'}</div>
 <h3>صور الموقع الحالية</h3><div style="display:flex;gap:8px;flex-wrap:wrap">${B.map(cell).join("")}</div>
 <div class="row" style="margin-top:14px"><button class="btn g" onclick="document.getElementById('ov2').innerHTML=''">إغلاق</button></div></div></div>`}
function setImg(k,v){FV[k]=v;document.getElementById("ov2").innerHTML="";renderForm()}
function toBlob(cv,t,q){return new Promise(r=>cv.toBlob(r,t,q))}
async function shrink(file){if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type))throw{error:"bad_image"};
 const bm=await createImageBitmap(file);let sc=Math.min(1,1600/Math.max(bm.width,bm.height));const png=file.type=="image/png"||file.type=="image/gif";
 for(let i=0;i<6;i++){const cv=document.createElement("canvas");cv.width=Math.max(1,Math.round(bm.width*sc));cv.height=Math.max(1,Math.round(bm.height*sc));const cx=cv.getContext("2d");if(!png){cx.fillStyle="#fff";cx.fillRect(0,0,cv.width,cv.height)}cx.drawImage(bm,0,0,cv.width,cv.height);
  const b=await toBlob(cv,png?"image/png":"image/jpeg",.86);if(b.size<=1.3e6)return b;sc*=.75}throw{error:"too_big"}}
async function uploadImg(file,k){if(!file)return;try{toast("بنرفع الصورة...");const b=await shrink(file);const b64=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result.split(",")[1]);fr.readAsDataURL(b)});
 const r=await api("/admin/media",{name:file.name.replace(/\.[^.]+$/,""),b64});await loadSite();
 if(k){FV[k]=r.id;document.getElementById("ov2").innerHTML="";if(FD&&document.getElementById("sfok"))renderForm()}toast("اترفعت الصورة")}catch(e){toast(ERR[e.error]||"مقدرناش نرفع الصورة")}}

// ---- items
const FIELDS={
 work:[{k:"title",l:"عنوان العمل"},{k:"sub",l:"سطر تحت العنوان (مثلا: فيديو إعلاني · ٣٠ ثانية)"},{k:"cat",l:"الشارة على الصورة (مثلا: إعلان)"},{k:"filter",l:"التصنيف",t:"sel",opts:null},{k:"image",l:"الصورة (لو سيبتها فاضية بناخد صورة الفيديو من يوتيوب)",t:"img"},{k:"yt",l:"لينك فيديو يوتيوب",dir:"ltr",ph:"https://youtu.be/...",h:"سيبه فاضي لو الفيديو لسه مجهزش"},{k:"desc",l:"وصف العمل (بيظهر في صفحة العمل)",t:"area"},{k:"client",l:"العميل (اختياري)"},{k:"year",l:"السنة (اختياري)"},{k:"services",l:"الخدمات (مثلا: سيناريو · توليد فيديو · مونتاج)"},{k:"published",l:"ظاهر في الموقع",t:"chk"}],
 reel:[{k:"title",l:"عنوان الريل"},{k:"sub",l:"وصف قصير (اختياري)"},{k:"filter",l:"التصنيف",t:"sel",opts:null},{k:"image",l:"صورة الغلاف (لو سيبتها فاضية بناخد صورة الريل من يوتيوب)",t:"img"},{k:"yt",l:"لينك الريل (يوتيوب Shorts)",dir:"ltr",ph:"https://youtube.com/shorts/...",h:"بيتشغل جوه الموقع بدون ما الزائر يروح يوتيوب."},{k:"published",l:"ظاهر في الموقع",t:"chk"}],
 series:[{k:"title",l:"اسم السلسلة"},{k:"sub",l:"وصف قصير (مثلا: الموسم الأول · ١٢ حلقة)"},{k:"cat",l:"الشارة على الصورة (مثلا: أطفال)"},{k:"image",l:"الصورة",t:"img"},{k:"yt",l:"لينك إعلان/تريلر السلسلة (اختياري)",dir:"ltr",ph:"https://youtu.be/..."},{k:"published",l:"ظاهرة في الموقع",t:"chk"}],
 episode:[{k:"title",l:"اسم الحلقة"},{k:"sub",l:"المدة أو وصف (مثلا: ٥ دقائق)"},{k:"image",l:"الصورة",t:"img"},{k:"yt",l:"لينك الحلقة على يوتيوب",dir:"ltr",ph:"https://youtu.be/..."},{k:"published",l:"ظاهرة في الموقع",t:"chk"}],
 package:[{k:"title",l:"اسم الباقة"},{k:"line",l:"التبويب (خط الخدمة)",t:"sel",opts:null},{k:"sub",l:"وصف الباقة"},{k:"price",l:"السعر",ph:"مثلا: ٥٠٠٠ جنيه، أو: يُحدَّد بالاتفاق"},{k:"unit",l:"تحت السعر (مثلا: اشتراك شهري)"},{k:"features",l:"المميزات (كل ميزة في سطر)",t:"lines"},{k:"featured",l:"باقة مميزة (الأكثر طلبًا)",t:"chk"},{k:"badge",l:"نص الشارة للباقة المميزة",ph:"الأكثر طلبًا"},{k:"published",l:"ظاهرة في الموقع",t:"chk"}],
 member:[{k:"title",l:"الاسم"},{k:"role",l:"الدور"},{k:"sub",l:"نبذة قصيرة",t:"area"},{k:"image",l:"الصورة (اختياري)",t:"img"},{k:"published",l:"ظاهر في الموقع",t:"chk"}]};
function editItem(kind,id,sid){const old=id?SA.items.find(i=>i.id==id):null,x=old?.extra||{};
 const fs=FIELDS[kind].map(f=>f.k=="filter"?{...f,opts:[...SA.cats.map(c=>[c.id,c.name]),["","بدون تصنيف"]]}:f.k=="line"?{...f,opts:[...(SA.site.package_lines||[]).map(l=>[l.id,l.name]),["","بدون تبويب (باقات أخرى)"]]}:f);
 const init=old?{line:x.line||"",title:old.title,sub:old.sub,cat:old.cat,image:old.image,yt:old.yt?"https://youtu.be/"+old.yt:"",published:old.published,filter:x.filter||"",desc:x.desc||"",client:x.client||"",year:x.year||"",services:x.services||"",price:x.price||"",unit:x.unit||"",badge:x.badge||"",featured:!!x.featured,features:(x.features||[]).join("\n"),role:x.role||""}:{published:true,filter:(SA.cats[0]||{}).id||"",badge:"الأكثر طلبًا",line:((SA.site.package_lines||[])[0]||{}).id||""};
 sform((old?"تعديل ":"إضافة ")+KL[kind],fs,init,async v=>{if(!v.title?.trim()){toast(ERR.bad_title);return false}return await sact("/item",{id:old?.id,kind,series:sid,...v})})}
const delItem=(id,k)=>{if(confirm(k=="series"?"تحذف السلسلة بكل حلقاتها؟":"تحذف العنصر ده من الموقع؟"))sact("/item/delete",{id})};
function itemRow(i,nested){const sub=i.kind=="package"?`${esc(i.extra.price||"")} ${esc(i.extra.unit||"")}`:esc(i.sub||i.extra?.role||"");
 return `<div class="t ${i.published?"":"d"}" ${nested?'style="margin-right:14px;background:var(--bg)"':""}><div style="display:flex;gap:10px;align-items:center">${i.kind=="package"?"":IMGBOX(i.image||(i.yt?"yt:"+i.yt:""))}<div style="flex:1;min-width:0"><b style="margin:0;font-size:14px">${esc(i.title)}${i.published?"":" · مخفي"}</b><div class="sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sub}${i.yt?" · ▶":(["work","episode"].includes(i.kind)?" · بدون فيديو":"")}</div></div>
 <span style="display:flex;gap:4px"><button class="btn g" onclick="sact('/item/move',{id:'${esc(i.id)}',dir:-1})">▲</button><button class="btn g" onclick="sact('/item/move',{id:'${esc(i.id)}',dir:1})">▼</button></span></div>
 <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn g" onclick="editItem('${i.kind}','${esc(i.id)}','${esc(i.extra?.series||"")}')">تعديل</button>${i.kind=="series"?`<button class="btn g" onclick="editItem('episode',null,'${esc(i.id)}')">+ حلقة</button>`:""}<button class="btn r" onclick="delItem('${esc(i.id)}','${i.kind}')">حذف</button></div>
 ${i.kind=="series"?itemsOf("episode",i.id).map(e=>itemRow(e,true)).join(""):""}</div>`}
function listSec(kind,addLabel,note){const l=itemsOf(kind),m=SA.site.managed[kind];
 return (!m&&!l.length?`<div class="t" style="background:var(--soft)"><div class="sub" style="font-size:13px;line-height:1.8">الموقع دلوقتي بيعرض المحتوى التجريبي الثابت. اضغط الزرار عشان تستورده هنا وتعدّل عليه، أو ضيف جديد من الأول.</div><button class="btn w" style="margin-top:8px" onclick="sact('/site/seed',{kind:'${kind}'})">استيراد المحتوى الحالي للتعديل</button></div>`:"")+l.map(i=>itemRow(i)).join("")+(m&&!l.length?`<div class="empty">مفيش حاجة هنا. الموقع بيعرض "قريبًا".</div>`:"")+`<button class="btn w" onclick="editItem('${kind}')">${addLabel}</button>${note?`<p class="sub">${note}</p>`:""}`}

// ---- packages: service lines (tabs on the Packages page) + packages inside each
const LF=[{k:"name",l:"اسم التبويب (قصير)",ph:"مثلا: إعلانات AI"},{k:"title",l:"عنوان القسم في الصفحة"},{k:"intro",l:"فقرة تعريفية تحت العنوان",t:"area"},{k:"chips_t",l:"عنوان قائمة الحاجات (اختياري)",ph:"مثلا: أنواع المحتوى اللي بنقدمه"},{k:"chips",l:"القائمة (كل عنصر في سطر، اختياري)",t:"lines"},{k:"steps",l:"مراحل التنفيذ (كل مرحلة في سطر، اختياري)",t:"lines"},{k:"notes",l:"ملاحظات مهمة (كل ملاحظة في سطر، اختياري)",t:"lines"}];
const saveLines=async l=>{if(await sact("/site/save",{package_lines:l}))toast("اتحفظت التبويبات")};
function editLine(i){const L=(SA.site.package_lines||[]).map(x=>({...x})),old=i==null?null:L[i];
 const init=old?{name:old.name,title:old.title,intro:old.intro,chips_t:old.chips_t,chips:(old.chips||[]).join("\n"),steps:(old.steps||[]).join("\n"),notes:(old.notes||[]).join("\n")}:{};
 sform(old?"تعديل تبويب":"تبويب جديد",LF,init,async v=>{if(!v.name?.trim()){toast(ERR.bad_input);return false}
  const n={...(old||{}),name:v.name.trim(),title:(v.title||"").trim(),intro:(v.intro||"").trim(),chips_t:(v.chips_t||"").trim(),chips:v.chips||"",steps:v.steps||"",notes:v.notes||""};
  if(old)L[i]=n;else L.push(n);await saveLines(L);return true})}
function moveLine(i,d){const L=(SA.site.package_lines||[]).map(x=>({...x})),j=i+d;if(j<0||j>=L.length)return;[L[i],L[j]]=[L[j],L[i]];saveLines(L)}
function delLine(i){const L=(SA.site.package_lines||[]).map(x=>({...x}));if(L.length<2)return toast("لازم يفضل تبويب واحد على الأقل");const x=L[i],n=SA.items.filter(m=>m.kind=="package"&&m.extra.line==x.id).length;
 if(confirm("تحذف تبويب «"+x.name+"»؟"+(n?" "+n+" باقة هتتنقل لـ«باقات أخرى» (تقدر تغيّر تبويبها).":""))){L.splice(i,1);saveLines(L)}}
function pkgSec(){const L=SA.site.package_lines||[],all=itemsOf("package");
 const head=`<p class="sub">صفحة الباقات بتتقسم لتبويبات (خطوط خدمة). كل تبويب ليه عنوان وفقرة وملاحظات، وجواه باقات بأسعارها ومميزاتها. اللي بتغيّره هنا بيظهر في الصفحة على طول.</p>`;
 const lines=L.map((l,i)=>{const mine=all.filter(p=>p.extra.line==l.id);
  return `<div class="t" style="border-inline-start:3px solid #F4B749"><div class="row" style="margin:0"><b style="margin:0;font-size:15px">${esc(l.name)} <span class="sub">(${mine.length})</span></b><span style="display:flex;gap:4px"><button class="btn g" onclick="moveLine(${i},-1)">▲</button><button class="btn g" onclick="moveLine(${i},1)">▼</button></span></div>
  <div class="sub" style="margin:4px 0 8px">${esc(l.title||"")}</div>
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><button class="btn g" onclick="editLine(${i})">تعديل التبويب (العنوان والملاحظات)</button><button class="btn g" onclick="editItem('package',null,'');setTimeout(()=>{FV.line='${esc(l.id)}';renderForm()},0)">+ باقة هنا</button><button class="btn r" onclick="delLine(${i})">حذف التبويب</button></div>
  ${mine.map(i=>itemRow(i)).join("")||'<div class="empty">مفيش باقات في التبويب ده.</div>'}</div>`}).join("");
 const orphan=all.filter(p=>!L.some(l=>l.id==p.extra.line));
 return head+lines+(orphan.length?`<div class="t"><b style="font-size:15px">باقات أخرى (من غير تبويب) <span class="sub">(${orphan.length})</span></b>${orphan.map(i=>itemRow(i)).join("")}</div>`:"")+`<button class="btn w" onclick="editLine()">+ تبويب جديد</button>`}

// ---- categories
function catsSec(){const c=SA.cats;
 return `<p class="sub">التصنيفات بتظهر كتبويبات في صفحة الأعمال، وبتختارها لكل عمل. التبويب اللي مفيهوش حاجة بيتخفى لوحده.</p>`+c.map((x,i)=>`<div class="t"><input value="${esc(x.name)}" maxlength="30" onchange="renameCat(${i},this.value)"><div style="display:flex;gap:6px;margin-top:8px"><button class="btn g" onclick="moveCat(${i},-1)">▲</button><button class="btn g" onclick="moveCat(${i},1)">▼</button><button class="btn r" onclick="delCat(${i})">حذف</button></div></div>`).join("")+`<button class="btn w" onclick="addCat()">+ تصنيف جديد</button>`}
const saveCats=async l=>{if(await sact("/site/save",{categories:l}))toast("اتحفظت التصنيفات")};
function addCat(){ask("تصنيف جديد",[{l:"الاسم (مثلا: وثائقي)"}],v=>{if(v[0]?.trim())saveCats([...SA.cats,{name:v[0].trim()}])})}
function renameCat(i,v){if(!v.trim())return toast(ERR.bad_input);const l=SA.cats.map(x=>({...x}));l[i].name=v.trim();saveCats(l)}
function moveCat(i,d){const l=SA.cats.map(x=>({...x})),j=i+d;if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];saveCats(l)}
function delCat(i){if(SA.cats.length<2)return toast("لازم يفضل تصنيف واحد على الأقل");const x=SA.cats[i],n=SA.items.filter(m=>(m.kind=="work"||m.kind=="reel")&&m.extra.filter==x.id).length;if(confirm("تحذف تصنيف «"+x.name+"»؟"+(n?" "+n+" عنصر هيبقوا من غير تصنيف.":"")))saveCats(SA.cats.filter((_,k)=>k!=i).map(y=>({...y})))}

// ---- texts / design / links / launch
function textsSec(){const g={};for(const [k,[gr,l,d]] of Object.entries(SA.registry))(g[gr]=g[gr]||[]).push([k,l,d]);const T=SA.site.texts;
 return `<p class="sub">سيب الخانة زي ما هي لو مش عايز تغيّرها. للسطر الجديد استخدم Enter.</p>`+Object.entries(g).map(([gr,fs])=>`<h3>${esc(gr)}</h3>`+fs.map(([k,l,d])=>`<label class="sub">${esc(l)}</label><textarea data-tk="${esc(k)}" rows="${d.length>70||d.includes("\n")?3:1}" style="font:inherit;font-size:16px;width:100%;border:1px solid var(--line);border-radius:10px;padding:9px">${esc(T[k]??d)}</textarea>`).join("")).join("")+`<div class="row" style="margin-top:12px"><button class="btn g" onclick="if(confirm('ترجع كل النصوص للأصل؟'))sact('/site/save',{texts:{}})">رجوع للأصل</button><button class="btn" onclick="saveTexts()">حفظ النصوص</button></div>`}
async function saveTexts(){const t={};document.querySelectorAll("[data-tk]").forEach(x=>t[x.dataset.tk]=x.value);if(await sact("/site/save",{texts:t}))toast("اتحفظت النصوص")}
const PRESETS={"الأصلي":{bg:"#f6f2ef",ink:"#4d3533",accent:"#73a89a",dark:"#1e3234",card:"#ffffff"},"أزرق هادي":{bg:"#f2f6fa",ink:"#1f2a44",accent:"#3b82a0",dark:"#14213d",card:"#ffffff"},"دافئ":{bg:"#fbf3e9",ink:"#4a2c1a",accent:"#d1783a",dark:"#2b1d14",card:"#ffffff"},"ليلي":{bg:"#161b22",ink:"#e6edf3",accent:"#58a6a0",dark:"#0d1117",card:"#21262d"}};
function designSec(){const t={...SA.theme_default,...SA.site.theme},C=[["bg","لون الخلفية"],["ink","لون النص"],["accent","اللون المميز (الأزرار)"],["dark","لون الأقسام الداكنة"],["card","لون البطاقات"]];
 return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">${Object.keys(PRESETS).map(n=>`<button class="btn g" onclick="applyPreset('${esc(n)}')">${esc(n)}</button>`).join("")}</div>`+
 C.map(([k,l])=>`<div class="tg"><span>${l}</span><input type="color" data-tc="${k}" value="${esc(t[k])}" style="width:56px;height:38px;padding:2px"></div>`).join("")+
 `<label class="sub">الخط</label><select id="fontsel">${Object.entries(SA.fonts).map(([k,v])=>`<option value="${esc(k)}" ${k==(t.font||"")?"selected":""}>${esc(v)}</option>`).join("")}</select>
 <label class="sub">الشعار</label><div style="display:flex;align-items:center;gap:10px">${IMGBOX(SA.site.images.logo||"assets/img/logo-mark.png",56)}<button class="btn g" onclick="pickLogo()">تغيير الشعار</button>${SA.site.images.logo?`<button class="btn g" onclick="sact('/site/save',{images:{}})">الشعار الأصلي</button>`:""}</div>
 <div class="row" style="margin-top:14px"><span class="sub">بيتطبق على الموقع والمنصة دي</span><button class="btn" onclick="saveDesign()">حفظ التصميم</button></div>`}
function applyPreset(n){document.querySelectorAll("[data-tc]").forEach(x=>x.value=PRESETS[n][x.dataset.tc])}
async function saveDesign(){const t={};document.querySelectorAll("[data-tc]").forEach(x=>t[x.dataset.tc]=x.value);t.font=document.getElementById("fontsel").value;
 if(await sact("/site/save",{theme:t})){try{localStorage.removeItem("zw_site_v1")}catch(_){}window.zwApplyTheme&&window.zwApplyTheme({theme:t});toast("اتحفظ التصميم")}}
function pickLogo(){FD=null;FV={logo:SA.site.images.logo||""};pickImage("logo");const o=document.getElementById("ov2");o.querySelectorAll("button[onclick^=setImg]").forEach(b=>b.setAttribute("onclick",b.getAttribute("onclick").replace("setImg(","setLogo(")))}
async function setLogo(k,v){document.getElementById("ov2").innerHTML="";await sact("/site/save",{images:{logo:v}})}
const LK=[["whatsapp","واتساب","رقم مع كود الدولة، مثلا 201001234567","ltr"],["phone","رقم الاتصال","رقم مع كود الدولة، مثلا +201001234567","ltr"],["email","البريد الإلكتروني","","ltr"],["youtube","يوتيوب","https://youtube.com/@...","ltr"],["facebook","فيسبوك","https://facebook.com/...","ltr"],["instagram","إنستغرام","https://instagram.com/...","ltr"],["tiktok","تيك توك","https://tiktok.com/@...","ltr"],["linkedin","لينكدإن","https://linkedin.com/...","ltr"]];
let BF=null;
function botSec(){if(!BF)BF=(SA.bot_faq||[]).map(x=>({...x}));
 return `<div class="sub" style="line-height:1.8;margin-bottom:8px">ردود جاهزة بتتبعت فورًا بدون ما رؤى تستهلك رصيد الذكاء الاصطناعي. اكتب الكلمات اللي العميل ممكن يقولها (بينهم فاصلة) والرد. ردودك ليها الأولوية على الردود الجاهزة الأساسية (الخدمات، الباقات، الطلب، التواصل، المواعيد، المدة).</div>`+
 BF.map((x,i)=>`<div class="t" style="margin-bottom:8px"><label class="sub">الكلمات (مثال: ضمان، استرجاع، refund)</label><input value="${esc(x.k)}" oninput="BF[${i}].k=this.value" maxlength="300"><label class="sub">الرد</label><textarea rows="4" oninput="BF[${i}].a=this.value" maxlength="1500" style="width:100%">${esc(x.a)}</textarea><button class="btn r" onclick="BF.splice(${i},1);R()">حذف</button></div>`).join("")+
 `<div class="row"><button class="btn g" onclick="BF.push({k:'',a:''});R()">+ رد جديد</button><button class="btn" onclick="saveBot()">حفظ الردود</button></div>`}
async function saveBot(){const r=await sact("/bot-faq",{faq:BF.filter(x=>x.k.trim()&&x.a.trim())});if(r){BF=null;toast("اتحفظت الردود الجاهزة")}}
function linksSec(){const L=SA.site.links;return LK.map(([k,l,ph,d])=>`<label class="sub">${l}</label><input data-lk="${k}" dir="${d}" value="${esc(L[k]||"")}" placeholder="${esc(ph)}" autocomplete="off">`).join("")+`<div class="row" style="margin-top:12px"><span class="sub">الروابط الفاضية بتتخفى من الموقع بعد الإطلاق</span><button class="btn" onclick="saveLinks()">حفظ</button></div>`}
async function saveLinks(){const l={};document.querySelectorAll("[data-lk]").forEach(x=>l[x.dataset.lk]=x.value.trim());if(await sact("/site/save",{links:l}))toast("اتحفظت الروابط")}
function mediaSec(){const m=SA.media;return `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px">${m.map(x=>`<div class="t" style="margin:0;padding:6px;text-align:center">${IMGBOX("m:"+x.id,80)}<div class="sub" style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${esc(x.name)}</div><div class="sub">${Math.round(x.size/1024)} ك.ب</div><button class="btn r" style="padding:4px 8px;min-height:30px;font-size:12px" onclick="delMedia('${esc(x.id)}')">حذف</button></div>`).join("")||'<div class="empty" style="grid-column:1/-1">لسه مفيش صور مرفوعة</div>'}</div><input id="upl" type="file" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none" onchange="uploadImg(this.files[0])"><button class="btn w" style="margin-top:10px" onclick="document.getElementById('upl').click()">+ رفع صورة</button><p class="sub">الصور بتتصغّر تلقائي لحد 1600 بكسل. اختيار الصورة لعمل أو سلسلة بيتم من شاشة تعديله.</p>`}
const delMedia=id=>{if(confirm("تحذف الصورة؟"))sact("/media/delete",{id})};
function inboxSec(){const L={name:"الاسم",company:"الجهة",phone:"الهاتف",email:"الإيميل",service:"الخدمة",budget:"الميزانية",details:"التفاصيل"};
 return SA.inbox.map(x=>{const d=x.data;return `<div class="t ${x.handled?"d":""}"><div class="row" style="margin:0"><b style="margin:0;font-size:14px">${x.kind=="request"?esc(d.name||"طلب"):"اشتراك"}${x.handled?" · تم":""}</b><span class="sub">${esc(x.created_at.slice(0,16).replace("T"," "))}</span></div>
 ${Object.entries(d).map(([k,v])=>`<div class="sub" style="font-size:13px;line-height:1.7"><b style="display:inline;font-size:12px">${esc(L[k]||k)}:</b> <span ${k=="phone"||k=="email"?'dir="ltr"':""}>${esc(v)}</span></div>`).join("")}
 <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">${d.phone?`<a class="btn g" style="text-decoration:none" href="tel:${esc(d.phone.replace(/[^+\d]/g,""))}">اتصل</a>`:""}<button class="btn g" onclick="sact('/inbox/handled',{id:'${esc(x.id)}',handled:${!x.handled}})">${x.handled?"رجّعه جديد":"تم التواصل"}</button><button class="btn r" onclick="if(confirm('تحذف؟'))sact('/inbox/delete',{id:'${esc(x.id)}'})">حذف</button></div></div>`}).join("")||'<div class="empty">مفيش طلبات لسه. الطلبات بتوصل من صفحة "اطلب خدمتك" ونموذج الاشتراك.</div>'}
function launchSec(){return sTog("hide_demo","إخفاء ملاحظات النسخة التجريبية","الشريط العلوي والملاحظات وسطر الفوتر",SA.site.hide_demo,`sact('/site/save',{hide_demo:${!SA.site.hide_demo}})`)+`<div class="row"><span class="sub">افتح الموقع وشوف التعديلات</span><a class="btn g" style="text-decoration:none" href="/" target="_blank">فتح الموقع</a></div>`}

function siteV(){if(!SA){if(!SALOADING)loadSite();return `<div class="empty">جاري التحميل...</div>`}
 const sec=(k,t,b)=>`<div class="stg"><button class="sh" onclick="tog('s:${k}')"><span class="chev">${OPEN["s:"+k]?"▾":"▸"}</span><span class="sn">${t}</span></button>${OPEN["s:"+k]?`<div class="sb">${b}</div>`:""}</div>`;
 const n=SA.inbox.filter(x=>!x.handled).length,c=k=>SA.items.filter(i=>i.kind==k).length;
 return `<div class="acc">${sec("in","📬 الطلبات والاشتراكات"+(n?` (${n} جديد)`:""),inboxSec())}${sec("work","🎬 الأعمال والمعرض ("+c("work")+")",listSec("work","+ عمل جديد","القسم بيحدد التبويب في صفحة الأعمال."))}${sec("cats","🏷️ التصنيفات ("+SA.cats.length+")",catsSec())}${sec("series","📺 السلاسل والحلقات ("+c("series")+")",listSec("series","+ سلسلة جديدة","كل سلسلة ليها حلقات، والزائر بيشوفها في صفحة المشاهدة."))}${sec("pkg","💼 الباقات ("+c("package")+")",pkgSec())}${sec("bot","🤖 ردود رؤى الجاهزة ("+(SA.bot_faq||[]).length+")",botSec())}${sec("mem","👥 فريق الشركة في الموقع ("+c("member")+")",listSec("member","+ عضو جديد","ده الفريق اللي بيظهر في صفحة الفريق في الموقع، مش مستخدمين المنصة."))}${sec("txt","✏️ النصوص",textsSec())}${sec("des","🎨 التصميم والشعار",designSec())}${sec("med","🖼️ مكتبة الصور ("+SA.media.length+")",mediaSec())}${sec("lnk","🔗 التواصل والسوشيال",linksSec())}${sec("lch","🚀 الإطلاق",launchSec())}</div>`}
