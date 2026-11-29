(function(){var c=document.querySelector('.hx-dust');if(!c||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
var x=c.getContext('2d'),W,H,P=[],n=window.innerWidth<700?34:60;
function size(){var d=Math.min(window.devicePixelRatio||1,2);W=c.clientWidth;H=c.clientHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0)}
function mk(r){return{x:Math.random()*W,y:r?Math.random()*H:H+10,s:Math.random()*1.8+.4,v:Math.random()*.35+.1,a:Math.random()*.7+.2,p:Math.random()*6.28}}
size();for(var i=0;i<n;i++)P.push(mk(true));addEventListener('resize',size);
var on=true;new IntersectionObserver(function(e){on=e[0].isIntersecting}).observe(c);
(function t(){requestAnimationFrame(t);if(!on)return;x.clearRect(0,0,W,H);
for(var i=0;i<P.length;i++){var p=P[i];p.y-=p.v;p.p+=.02;p.x+=Math.sin(p.p)*.25;if(p.y<-10)P[i]=mk(false);
x.beginPath();x.fillStyle='rgba(254,226,140,'+(p.a*(.6+.4*Math.sin(p.p*2)))+')';x.shadowColor='rgba(244,183,73,.9)';x.shadowBlur=8;x.arc(p.x,p.y,p.s,0,6.283);x.fill()}})()})();
