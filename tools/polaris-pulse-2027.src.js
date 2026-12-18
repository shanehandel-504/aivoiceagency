/* polaris-pulse-2027 · readable source (Dec 17 2026 9:40 PM brief). Build: npx -y terser@5 tools/polaris-pulse-2027.src.js -c passes=3 -m --toplevel
   10-s bezel pulse + glaze on money buttons, top laser filament + ember (CSS), 3-bar equalizer + emerald dot on Talk Live / Call Live,
   press-in + glaze flash + instant bezel pulse, real haptics: navigator.vibrate(18) on Android, iOS 18+ hidden switch click on iPhone. */
(function(d,w){
if(w.PP27||/^\/(proposal|hq|command-board|cockpit|look|roger)\b/.test(location.pathname))return;
var h=d.documentElement,s=d.currentScript,H=location.hostname,
b=s&&s.dataset.brand||(/chauffeur/.test(H)?'aic':/100x/.test(H)?'ai100x':'ava');
h.setAttribute('data-pp',b);
var p,L,t=0,M=/call (live|ava|ai c|me|\(?\d)|tap to call|discovery call|face-to-face|talk live|play (the|your)\b.*call/i,
Q=/(talk|call)\b.{0,24}\blive\b/i,X=/\b(call|talk|book|play)\b|face-to-face/i;
function txt(e){return e.textContent+' '+(e.getAttribute('aria-label')||'')}
function pulse(f){var n=Date.now();if(!p||!f&&n-t<3e3)return;t=n;p.style.animation='none';p.offsetWidth;p.style.animation='';p.className='go'}
function money(e){e=e.target.closest&&e.target.closest('a,button');return e&&!e.closest('nav,footer')&&X.test(txt(e))?e:0}
function scan(){
if(!p){p=d.getElementById('ava-bezel-pulse')||d.createElement('div');p.id='ava-bezel-pulse';d.body.appendChild(p)}
if(!L){L=d.createElement('label');L.id='ava-ios-haptic-lbl';L.setAttribute('aria-hidden','true');L.style.cssText='position:fixed;left:-9999px;top:-9999px;opacity:0;pointer-events:none;';L.innerHTML='<input type="checkbox" switch tabindex="-1">';d.body.appendChild(L)}
d.querySelectorAll('a,button').forEach(function(e){
if(e.querySelector('pp-g')||e.closest('nav,footer,.pill,.chip,.tab')||!M.test(txt(e)))return;
var c=getComputedStyle(e),g=c.backgroundColor;if(/, 0\)/.test(g)&&c.backgroundImage=='none')return;
if(c.position=='static')e.style.position='relative';
var v=g.match(/\d+/g)||[0];if(v[0]*.3+v[1]*.6+v[2]*.1>140)e.classList.add('pp-light');
if(Q.test(txt(e))){var q=d.createElement('pp-eq');q.setAttribute('aria-hidden','true');q.innerHTML='<b></b><i></i><i></i><i></i>';e.insertBefore(q,e.firstChild)}
e.classList.add('pp-m');e.appendChild(d.createElement('pp-g'))})}
d.addEventListener('pointerdown',function(e){var m=money(e);if(!m)return;m.classList.add('pp-press','pp-f');pulse(1);
setTimeout(function(){m.classList.remove('pp-press')},90);setTimeout(function(){m.classList.remove('pp-f')},700)},true);
d.addEventListener('click',function(e){var m=money(e);if(!m)return;pulse();
try{if(!(navigator.vibrate&&navigator.vibrate(18))&&L){var a=d.activeElement;L.click();a&&a.focus&&a.focus({preventScroll:true})}}catch(x){}},true);
d.addEventListener('submit',function(){pulse()},true);d.addEventListener('play',function(){pulse()},true);
d.addEventListener('visibilitychange',function(){h.classList.toggle('pp-hid',d.hidden)});
w.PP27=scan;d.readyState=='loading'?d.addEventListener('DOMContentLoaded',scan):scan();
w.addEventListener('load',function(){setTimeout(scan,600)})})(document,window);
