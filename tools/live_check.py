#!/usr/bin/env python3
"""Builds the interactive live check box for the temp preview pages.
  aic          -> "Test Live Route & Rate Quote"
  ava, ai100x  -> "Test Live Service-Zone & Address Check"
Works with no keys: the presets are built in (same numbers as api/maps-quote.js).
When the relay has keys, typed trips and addresses get real miles and drive time,
and a browser key turns on a vector map; otherwise a plain SVG map is drawn.
Usage: python3 tools/live_check.py aic|ava|ai100x
"""
import sys, json, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import iso_map

CSS = r"""
<style id="lq-css">
.lq{--lq-ink:#0A0A0F;--lq-body:#344054;--lq-soft:#475467;--lq-rule:#E4E4DE;--lq-ok:#067647;--lq-okbg:#ECFDF3;--lq-okline:#ABEFC6;--lq-no:#B42318;--lq-nobg:#FEF3F2;--lq-noline:#FECDCA;padding:0 0 104px;background:var(--lq-paper);color:var(--lq-ink)}
.lq *{box-sizing:border-box}
.lq-wrap{max-width:1200px;margin:0 auto;padding:0 32px}
.lq-box{background:#FFFFFF;border:1px solid var(--lq-rule);display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr)}
.lq-in{padding:32px;border-right:1px solid var(--lq-rule)}
.lq-eye{margin:0;font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--lq-soft)}
.lq h2{margin:10px 0 0;font-size:clamp(26px,2.6vw,34px);line-height:1.12;letter-spacing:-.02em;font-weight:650;text-wrap:balance}
.lq-p{margin:12px 0 0;font-size:16px;line-height:1.5;color:var(--lq-body);max-width:52ch}
.lq-pre{margin:24px 0 0;display:flex;flex-wrap:wrap;gap:8px}
.lq-pre button{min-height:44px;padding:10px 14px;border:1px solid var(--lq-rule);background:#FFFFFF;color:var(--lq-ink);font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.lq-pre button[aria-pressed=true]{background:var(--lq-ink);border-color:var(--lq-ink);color:#FFFFFF}
.lq-pre button:focus-visible,.lq-go:focus-visible,.lq input:focus-visible{outline:2px solid var(--lq-acc);outline-offset:2px}
.lq-or{margin:20px 0 8px;font-size:13px;color:var(--lq-soft)}
.lq label{display:block;margin:12px 0 6px;font-size:14px;font-weight:600}
.lq input{width:100%;min-height:48px;padding:12px 14px;border:1px solid #C9C9C2;background:#FFFFFF;color:var(--lq-ink);font:inherit;font-size:16px;border-radius:0}
.lq-go{margin-top:16px;width:100%;min-height:52px;border:0;background:var(--lq-ink);color:#FFFFFF;font:inherit;font-size:16px;font-weight:600;cursor:pointer}
.lq-help{margin:10px 0 0;font-size:13px;line-height:1.5;color:var(--lq-soft)}
.lq-out{padding:32px;display:grid;gap:16px;align-content:start}
.lq-map{position:relative;border:1px solid var(--lq-rule);background:linear-gradient(180deg,#FDFDFB,#F3F3EF);aspect-ratio:16/10;overflow:hidden}
.lq-map svg,.lq-gmap{display:block;width:100%;height:100%}
.lq-gmap{position:absolute;inset:0}
__ISO_CSS__
.lq-zone{fill:var(--lq-acc);fill-opacity:.08;stroke:var(--lq-acc);stroke-width:2;stroke-dasharray:5 5}
.lq-route{fill:none;stroke:var(--lq-acc);stroke-width:6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1}
.lq-route.go{transition:stroke-dashoffset 1.2s cubic-bezier(.4,0,.2,1);stroke-dashoffset:0}
.lq-under{fill:none;stroke:#FFFFFF;stroke-width:12;stroke-linecap:round;stroke-linejoin:round}
.lq-a{fill:var(--lq-ink)}.lq-b{fill:#FFFFFF;stroke:var(--lq-ink);stroke-width:3}
.lq-tag{position:absolute;z-index:2;transform:translate(-50%,-100%);background:var(--lq-ink);color:#FFFFFF;font-size:12px;font-weight:600;line-height:1;padding:7px 9px;white-space:nowrap;pointer-events:none}
.lq-tag.dn{transform:translate(-50%,0)}
.lq-res{display:grid;gap:0;margin:0}
.lq-res div{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid var(--lq-rule);font-size:15px}
.lq-res dt{color:var(--lq-soft)}.lq-res dd{margin:0;font-weight:600;text-align:right}
.lq-stat{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.lq-pill{display:inline-flex;align-items:center;gap:8px;padding:8px 12px;font-size:14px;font-weight:700;border:1px solid var(--lq-okline);background:var(--lq-okbg);color:var(--lq-ok)}
.lq-pill i{width:8px;height:8px;background:currentColor;display:block}
.lq-pill.no{border-color:var(--lq-noline);background:var(--lq-nobg);color:var(--lq-no)}
.lq-src{font-size:13px;color:var(--lq-soft)}
@media (max-width:900px){.lq-box{grid-template-columns:minmax(0,1fr)}.lq-in{border-right:0;border-bottom:1px solid var(--lq-rule)}}
@media (max-width:640px){.lq{padding:0 0 56px}.lq-wrap{padding:0 20px}.lq-in,.lq-out{padding:20px}.lq-map{aspect-ratio:4/3}}
@media (prefers-reduced-motion:reduce){.lq-route.go{transition:none}}
</style>
"""


TRIP = dict(mode='trip', eye='Try it', h2='Test Live Route & Rate Quote',
  p='Pick a trip or type your own airport and drop-off. You get the miles, the drive time and a quote from a demo rate sheet, the same check AI Chauffeur runs on a call.',
  presets=[('scottsdale', 'PHX to Scottsdale', {'from': 'PHX Sky Harbor Airport', 'to': 'Scottsdale, AZ', 'miles': 22, 'minutes': 26}),
           ('tempe', 'PHX to Tempe', {'from': 'PHX Sky Harbor Airport', 'to': 'Tempe, AZ', 'miles': 7, 'minutes': 13}),
           ('mesa', 'PHX to Mesa', {'from': 'PHX Sky Harbor Airport', 'to': 'Mesa, AZ', 'miles': 18, 'minutes': 22}),
           ('glendale', 'PHX to Glendale', {'from': 'PHX Sky Harbor Airport', 'to': 'Glendale, AZ', 'miles': 20, 'minutes': 24})],
  fields=[('lq-from', 'Pickup', 'Airport or address', 'PHX Sky Harbor Airport'), ('lq-to', 'Drop-off', 'City or address', 'Scottsdale, AZ')],
  go='Map it and quote it',
  help='Demo rate sheet: Sedan, $60 base plus $4 a mile, $95 minimum. Your own rates go in when we build your AI phone agent.')

ZONE = dict(mode='zone', eye='Try it', h2='Test Live Service-Zone & Address Check',
  p='Pick a caller or type a city or address. You see the address check, the drive from the shop and whether the job is inside the service area, the same check {nm} runs before it books.',
  presets=[('brookfield', 'Brookfield, WI', {'addr': 'Brookfield, WI', 'miles': 15, 'minutes': 21}),
           ('waukesha', 'Waukesha, WI', {'addr': 'Waukesha, WI', 'miles': 19, 'minutes': 25}),
           ('racine', 'Racine, WI', {'addr': 'Racine, WI', 'miles': 29, 'minutes': 35}),
           ('madison', 'Madison, WI', {'addr': 'Madison, WI', 'miles': 79, 'minutes': 80})],
  fields=[('lq-addr', 'Caller address', 'City or street address', 'Brookfield, WI')],
  go='Check the address',
  help='Example shop: Milwaukee, WI, with a 25-mile service area. Built for HVAC, plumbing, electrical and every field trade. Your own area goes in when we build your AI phone agent.')

SITE = {
  'aic': dict(TRIP, paper='#F5F3EE', acc='#2F6FE4', api='https://aivoiceagency.ai/api/maps-quote', nm='AI Chauffeur'),
  'ava': dict(ZONE, paper='#F6F6F3', acc='#0090C8', api='/api/maps-quote', nm='AVA'),
  'ai100x': dict(ZONE, paper='#F3F5F9', acc='#3350E0', api='https://aivoiceagency.ai/api/maps-quote', nm='AVA'),
}

JS = r"""
<script>
(function(){
  var r=document.getElementById('livecheck');if(!r)return;
  var C=JSON.parse(r.querySelector('script[type="application/json"]').textContent);
  var rm=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  var $=function(s){return r.querySelector(s)},pre=[].slice.call(r.querySelectorAll('.lq-pre button'));
  var svg=$('.lq-map svg'),layer=$('[data-lq-layer]'),tags=$('[data-lq-tags]'),res=$('[data-lq-res]'),stat=$('[data-lq-stat]'),src=$('[data-lq-src]');
  var cfg={live:false},gmap=null,gline=null,gready=null,RATE={base:60,perMile:4,min:95,vehicle:'Sedan'},RAD=25;
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function mins(m){return m>=60?Math.floor(m/60)+' hr '+(m%60?m%60+' min':''):m+' min'}
  function quote(mi){return Math.max(RATE.min,Math.round(RATE.base+RATE.perMile*mi))}
  function decode(s){var p=[],i=0,la=0,ln=0;while(i<s.length){var b,sh=0,v=0;do{b=s.charCodeAt(i++)-63;v|=(b&31)<<sh;sh+=5}while(b>=32);la+=v&1?~(v>>1):v>>1;sh=0;v=0;do{b=s.charCodeAt(i++)-63;v|=(b&31)<<sh;sh+=5}while(b>=32);ln+=v&1?~(v>>1):v>>1;p.push([la/1e5,ln/1e5])}return p}
  __PLACE__
  var mbox=$('.lq-map');
  function tag(x,y,t,dn){var e=document.createElement('span');e.className='lq-tag'+(dn?' dn':'');e.textContent=t;e._iso=[x,y,dn?-14:16];tags.appendChild(e);isoPlace(mbox,layer,e,x,y,e._iso[2])}
  function relay(){[].forEach.call(tags.children,function(e){if(e._iso)isoPlace(mbox,layer,e,e._iso[0],e._iso[1],e._iso[2])})}
  addEventListener('resize',relay);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(relay);
  function draw(d){ /* SVG map: real line when the relay sent one, a simple stand-in line otherwise */
    layer.innerHTML='';tags.innerHTML='';var a,b,path,zone='';
    if(d.polyline){var pts=decode(d.polyline),la0=pts[0][0],k=Math.cos(la0*Math.PI/180),xy=pts.map(function(p){return[(p[1]-pts[0][1])*69*k,-(p[0]-la0)*69]});
      var sc;if(C.mode==='zone'){sc=90/RAD;a=[200,125]}else{var xs=xy.map(function(p){return p[0]}),ys=xy.map(function(p){return p[1]});
        var w=Math.max(1,Math.max.apply(0,xs)-Math.min.apply(0,xs)),h=Math.max(1,Math.max.apply(0,ys)-Math.min.apply(0,ys));sc=Math.min(300/w,160/h);
        a=[200-(Math.min.apply(0,xs)+Math.max.apply(0,xs))/2*sc,140-(Math.min.apply(0,ys)+Math.max.apply(0,ys))/2*sc]}
      var q=xy.map(function(p){return[a[0]+p[0]*sc,a[1]+p[1]*sc]});b=q[q.length-1];
      path='M'+q.map(function(p){return p[0].toFixed(1)+' '+p[1].toFixed(1)}).join('L')}
    else{if(C.mode==='zone'){a=[200,125];var s=Math.min(d.miles,RAD*2.3)*90/RAD,ang={'Brookfield, WI':200,'Waukesha, WI':195,'Racine, WI':120,'Madison, WI':185}[d.addr]||210,rad=ang*Math.PI/180;
        b=[a[0]+Math.cos(rad)*s,a[1]-Math.sin(rad)*s*.6];b=[Math.max(24,Math.min(376,b[0])),Math.max(30,Math.min(232,b[1]))]}
      else{a=[160,210];var f=Math.min(1,d.miles/24);b=[160+130*f,210-195*f]}
      path='M'+a[0]+' '+a[1]+'H'+((a[0]+b[0])/2).toFixed(1)+'V'+b[1].toFixed(1)+'H'+b[0].toFixed(1)}
    if(C.mode==='zone')zone='<circle class="lq-zone" cx="'+a[0]+'" cy="'+a[1]+'" r="90"/>';
    layer.innerHTML=zone+'<path class="lq-under" d="'+path+'"/><path class="lq-route" pathLength="1" d="'+path+'"/><rect class="lq-a" x="'+(a[0]-7)+'" y="'+(a[1]-7)+'" width="14" height="14"/><circle class="lq-b" cx="'+b[0]+'" cy="'+b[1]+'" r="8"/>';
    tag(a[0],a[1],C.mode==='zone'?'Shop':d.from,C.mode==='zone');tag(b[0],b[1],C.mode==='zone'?d.addr:d.to);
    var rt=layer.querySelector('.lq-route');if(rm)rt.style.strokeDashoffset=0;else requestAnimationFrame(function(){requestAnimationFrame(function(){rt.classList.add('go')})});
    if(d.polyline&&cfg.browserKey)gdraw(d.polyline)}
  function gload(){if(gready)return gready;gready=new Promise(function(ok,no){window.__lqMap=ok;var s=document.createElement('script');
    s.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(cfg.browserKey)+'&v=weekly&callback=__lqMap';s.async=true;s.onerror=no;document.head.appendChild(s)});return gready}
  function gdraw(pl){gload().then(function(){var g=google.maps,pts=decode(pl).map(function(p){return{lat:p[0],lng:p[1]}});
    if(!gmap){var el=document.createElement('div');el.className='lq-gmap';$('.lq-map').appendChild(el);
      gmap=new g.Map(el,{mapId:cfg.mapId,disableDefaultUI:true,gestureHandling:'cooperative',tilt:45,heading:0})}
    if(gline)gline.setMap(null);gline=new g.Polyline({path:pts,strokeColor:C.acc,strokeWeight:5,map:gmap});
    var bd=new g.LatLngBounds();pts.forEach(function(p){bd.extend(p)});gmap.fitBounds(bd,40);tags.innerHTML=''}).catch(function(){})}
  function show(d){
    var rows;
    if(C.mode==='trip'){var tot=d.quote?d.quote.total:quote(d.miles);
      rows=[['Pickup',d.from],['Drop-off',d.to],['Trip',d.miles+' mi · '+mins(d.minutes)],['Vehicle',RATE.vehicle],['Rate sheet','$'+RATE.base+' base + $'+RATE.perMile+' a mile'],['Quote','$'+tot]];
      stat.innerHTML='<span class="lq-pill"><i></i>$'+tot+' Quote · Booked</span>'}
    else{if(d.verified===false){rows=[['Address',d.formatted||d.addr],['Address check','Could not verify']];
        stat.innerHTML='<span class="lq-pill no"><i></i>Address not verified</span>';res.innerHTML=rows.map(function(x){return'<div><dt>'+esc(x[0])+'</dt><dd>'+esc(x[1])+'</dd></div>'}).join('');src.textContent='The caller would be asked to spell the address.';return}
      rows=[['Caller address',d.formatted||d.addr],['Address check','Verified'],['From the shop',d.miles+' mi · '+mins(d.minutes)],['Service area','25 mi'],['Result',d.inside?'Inside your area':'Outside your area']];
      stat.innerHTML=d.inside?'<span class="lq-pill"><i></i>Inside Service Zone · Tech Slot Booked</span>':'<span class="lq-pill no"><i></i>Outside Service Zone · Owner Gets a Text</span>'}
    res.innerHTML=rows.map(function(x){return'<div><dt>'+esc(x[0])+'</dt><dd>'+esc(x[1])+'</dd></div>'}).join('');
    src.textContent=d.live?'Live lookup: real miles and drive time.':'Preset numbers, rounded. Typed trips get a live lookup.';
    draw(d)}
  function preset(id){var p=C.presets[id];if(!p)return;pre.forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-id')===id?'true':'false')});
    var d=C.mode==='trip'?{from:p.from,to:p.to,miles:p.miles,minutes:p.minutes,live:false}:{addr:p.addr,formatted:p.addr,verified:true,miles:p.miles,minutes:p.minutes,inside:p.miles<=RAD,live:false};
    var f=r.querySelectorAll('input');if(C.mode==='trip'){f[0].value=p.from;f[1].value=p.to}else f[0].value=p.addr;show(d)}
  pre.forEach(function(b){b.addEventListener('click',function(){preset(b.getAttribute('data-id'))})});
  fetch(C.api+'?config=1').then(function(x){return x.json()}).then(function(j){cfg=j||cfg;if(j&&j.rate)RATE=j.rate}).catch(function(){});
  r.querySelector('form').addEventListener('submit',function(e){e.preventDefault();
    var f=r.querySelectorAll('input'),qs=C.mode==='trip'?'mode=trip&from='+encodeURIComponent(f[0].value)+'&to='+encodeURIComponent(f[1].value):'mode=zone&addr='+encodeURIComponent(f[0].value);
    var hit=null;Object.keys(C.presets).forEach(function(k){var p=C.presets[k];if(C.mode==='trip'?(p.from===f[0].value.trim()&&p.to===f[1].value.trim()):p.addr===f[0].value.trim())hit=k});
    if(hit){preset(hit);return}
    pre.forEach(function(b){b.setAttribute('aria-pressed','false')});src.textContent='Checking…';
    if(!cfg.live){src.textContent='Live lookup is not switched on yet. Pick one of the trips above for now.'.replace('trips',C.mode==='trip'?'trips':'callers');return}
    fetch(C.api+'?'+qs).then(function(x){return x.json()}).then(function(d){
      if(d&&d.ok){show(d)}else{src.textContent=d&&d.reason==='rate'?'That is a lot of checks for one hour. Try again later.':'We could not look that one up. Try a fuller address.'}
    }).catch(function(){src.textContent='We could not look that one up. Try again in a moment.'})});
  preset(Object.keys(C.presets)[0]);
})();
</script>
"""


def build(site):
    s = SITE[site]
    p = s['p'].replace('{nm}', s['nm'])
    pres = ''.join('<button type="button" data-id="%s" aria-pressed="false">%s</button>' % (k, t) for k, t, _ in s['presets'])
    fields = ''.join('<label for="%s">%s</label><input id="%s" name="%s" type="text" autocomplete="off" placeholder="%s" value="%s" maxlength="120">' % (i, l, i, i, ph, v) for i, l, ph, v in s['fields'])
    cfg = json.dumps({'mode': s['mode'], 'api': s['api'], 'acc': s['acc'], 'presets': {k: v for k, _, v in s['presets']}})
    html = f"""
<section class="lq" id="livecheck" style="--lq-paper:{s['paper']};--lq-acc:{s['acc']}" aria-labelledby="lq-h">
<div class="lq-wrap"><div class="lq-box">
<div class="lq-in">
<p class="lq-eye">{s['eye']}</p>
<h2 id="lq-h">{s['h2']}</h2>
<p class="lq-p">{p}</p>
<div class="lq-pre" role="group" aria-label="Pick one">{pres}</div>
<form novalidate>
<p class="lq-or">Or type your own</p>
{fields}
<button class="lq-go" type="submit">{s['go']}</button>
</form>
<p class="lq-help">{s['help']}</p>
</div>
<div class="lq-out" aria-live="polite">
<div class="lq-map"><svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{iso_map.ground("lq")}{iso_map.buildings("lq", seed=11, avoid=[(200, 125), (160, 210), (290, 15)])}<g transform="{iso_map.MATRIX}" data-lq-layer></g></svg><div data-lq-tags></div></div>
<div class="lq-stat" data-lq-stat></div>
<dl class="lq-res" data-lq-res></dl>
<p class="lq-src" data-lq-src></p>
</div>
</div></div>
<script type="application/json">{cfg}</script>
</section>
"""
    return CSS.replace('__ISO_CSS__', iso_map.css('lq')) + html + JS.replace('__PLACE__', iso_map.PLACE_JS)


if __name__ == '__main__':
    sys.stdout.write(build(sys.argv[1]))
