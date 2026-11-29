/* Plays only the few clips nearest the hero center; skips video on Data Saver / slow links. */
(function(){var hx=document.querySelector('.hx');if(!hx)return;
var cn=navigator.connection||{};if(cn.saveData||/(^|-)2g$/.test(cn.effectiveType||''))return;
if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
var vids=[].slice.call(hx.querySelectorAll('video')),max=innerWidth<700?3:6,vis=true;
new IntersectionObserver(function(e){vis=e[0].isIntersecting;if(!vis)vids.forEach(stop)}).observe(hx);
function stop(v){if(!v.paused)v.pause();v.classList.remove('on')}
function tick(){if(!vis)return;var r=hx.getBoundingClientRect(),cx=r.left+r.width*(innerWidth>=900?.3:.5),cy=r.top+r.height*(innerWidth>=900?.5:.32);
var a=vids.map(function(v){var b=v.getBoundingClientRect(),d=Math.hypot(b.left+b.width/2-cx,b.top+b.height/2-cy),on=b.bottom>r.top&&b.top<r.bottom&&b.right>0&&b.left<innerWidth;return{v:v,d:on?d:1e9}}).sort(function(x,y){return x.d-y.d});
a.forEach(function(o,i){var v=o.v;if(i<max&&o.d<1e9){if(!v.src)v.src=v.dataset.src;if(v.paused){var p=v.play();if(p&&p.then)p.then(function(){v.classList.add('on')}).catch(function(){})}}else stop(v)})}
setInterval(tick,1500);setTimeout(tick,600)})();
