(function(d,w){
if(w.PP27||/^\/(proposal|hq|command-board|cockpit|look|roger)\b/.test(location.pathname))return;
var h=d.documentElement,s=d.currentScript,H=location.hostname,
b=s&&s.dataset.brand||(/chauffeur/.test(H)?'aic':/100x/.test(H)?'ai100x':'ava');
h.setAttribute('data-pp',b);
var p,t=0,M=/call (live|ava|ai c|me|\(?\d)|tap to call|discovery call|face-to-face|talk live|play (the|your)\b.*call/i;
function pulse(){var n=Date.now();if(!p||n-t<3e3)return;t=n;p.style.animation='none';p.offsetWidth;p.style.animation='';p.className='go'}
function scan(){
if(!p){p=d.getElementById('ava-bezel-pulse')||d.createElement('div');p.id='ava-bezel-pulse';d.body.appendChild(p)}
d.querySelectorAll('a,button').forEach(function(e){
if(e.querySelector('pp-g')||e.closest('nav,footer,.pill,.chip,.tab')||!M.test(e.textContent+' '+(e.getAttribute('aria-label')||'')))return;
var c=getComputedStyle(e),g=c.backgroundColor;if(/, 0\)/.test(g)&&c.backgroundImage=='none')return;
if(c.position=='static')e.style.position='relative';
var v=g.match(/\d+/g)||[0];if(v[0]*.3+v[1]*.6+v[2]*.1>140)e.classList.add('pp-light');
e.classList.add('pp-m');e.appendChild(d.createElement('pp-g'))})}
d.addEventListener('click',function(e){e.target.closest('.pp-m,[data-talk]')&&pulse()},true);
d.addEventListener('submit',pulse,true);d.addEventListener('play',pulse,true);
d.addEventListener('visibilitychange',function(){h.classList.toggle('pp-hid',d.hidden)});
w.PP27=scan;
d.readyState=='loading'?d.addEventListener('DOMContentLoaded',scan):scan();
w.addEventListener('load',function(){setTimeout(scan,600)})
})(document,window);
