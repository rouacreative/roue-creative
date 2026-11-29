/* Showreel hero: plays ROUA's own works one by one. Each film opens from the center. Only the current and next clip load. */
(function(){var hx=document.querySelector('.hx');if(!hx)return;
var S=[].slice.call(hx.querySelectorAll('.rl-data i')).map(function(i){return i.dataset}),V=hx.querySelectorAll('.rl-v'),
BG=hx.querySelectorAll('.rl-bg img'),bars=[].slice.call(hx.querySelectorAll('.rl-bars u')),em=hx.querySelector('.rl-ttl em'),st=hx.querySelector('.rl-ttl strong'),tt=hx.querySelector('.rl-ttl'),
poster=hx.querySelector('.rl-poster'),cn=navigator.connection||{},D=4800,cur=-1,front=0,vis=true,timer;
function label(i){em.textContent=S[i].c;st.textContent=S[i].t;tt.classList.remove('sw');void tt.offsetWidth;tt.classList.add('sw');
 bars.forEach(function(b,k){b.className=k<i?'done':k==i?'cur':'';b.style.setProperty('--d',D+'ms')});
 var a=BG[i%2],o=BG[(i+1)%2];a.src=S[i].p;a.style.opacity=1;o.style.opacity=0}
if(cn.saveData||/(^|-)2g$/.test(cn.effectiveType||'')||matchMedia('(prefers-reduced-motion:reduce)').matches){label(0);bars[0].className='done';return}
function load(v,i){if(v.dataset.i!=i){v.dataset.i=i;v.src=S[i].v;v.load()}}
function show(i){var v=V[front===0?1:0],old=V[front];load(v,i);v.currentTime=0;
 var go=function(){v.play().catch(function(){});v.style.zIndex=3;old.style.zIndex=2;
  if(v.animate){v.animate([{clipPath:'inset(50% 50% 50% 50% round 12px)',transform:'scale(1.5)'},{clipPath:'inset(0% 0% 0% 0% round 0px)',transform:'scale(1)'}],{duration:900,easing:'cubic-bezier(.65,0,.35,1)',fill:'forwards'}).onfinish=function(){v.style.clipPath='inset(0)';if(poster)poster.remove();poster=null;if(old!==v){old.pause()}}}else{v.style.clipPath='inset(0)'}
  front=front===0?1:0;cur=i;label(i);
  var nx=(i+1)%S.length,nv=V[front===0?1:0];setTimeout(function(){if(nv.dataset.i!=nx){load(nv,nx)}},1500)};
 if(v.readyState>=3)go();else{var done=false,f=function(){if(done)return;done=true;go()};v.addEventListener('canplay',f,{once:true});setTimeout(f,2500)}}
var busy=false;function next(){if(!vis||busy)return;busy=true;show((cur+1)%S.length);setTimeout(function(){busy=false},1200)}
new IntersectionObserver(function(e){vis=e[0].isIntersecting;}).observe(hx);
next();timer=setInterval(next,D+700)})();
