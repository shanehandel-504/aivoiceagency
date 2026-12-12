#!/usr/bin/env python3
"""Builds the motion block (route map card, tools strip with call-flow, booked
summary card) for the three temp preview pages. Pure HTML, CSS, SVG and a small
vanilla script. One template, three word sets.

Usage: python3 tools/motion_block.py ava|ai100x|aic  -> prints the snippet.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import iso_map

CSS = r"""
<style id="mx-css">
.mx{--mx-ink:#0A0A0F;--mx-body:#344054;--mx-soft:#475467;--mx-rule:#E4E4DE;--mx-card:#FFFFFF;--mx-ok:#067647;--mx-okbg:#ECFDF3;--mx-okline:#ABEFC6;padding:104px 0;background:var(--mx-paper);color:var(--mx-ink);font-family:inherit}
.mx *{box-sizing:border-box}
.mx-wrap{max-width:1200px;margin:0 auto;padding:0 32px}
.mx-eye{margin:0;font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--mx-soft)}
.mx h2{margin:14px 0 0;font-size:clamp(30px,4vw,48px);line-height:1.08;letter-spacing:-.02em;font-weight:650;text-wrap:balance;max-width:22ch}
.mx-lede{margin:18px 0 0;font-size:18px;line-height:1.55;color:var(--mx-body);max-width:60ch}
.mx-grid{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:24px;margin-top:48px;align-items:start}
.mx-card{background:var(--mx-card);border:1px solid var(--mx-rule);padding:24px}
.mx-cap{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 0 16px;font-size:14px;font-weight:600;color:var(--mx-ink)}
.mx-cap span{font-weight:400;color:var(--mx-soft)}
.mx-map{position:relative;border:1px solid var(--mx-rule);background:linear-gradient(180deg,#FDFDFB,#F3F3EF);aspect-ratio:16/10;overflow:hidden}
.mx-map svg{display:block;width:100%;height:100%}
__ISO_CSS__
.mx-zone{fill:var(--mx-acc);fill-opacity:.08;stroke:var(--mx-acc);stroke-width:2;stroke-dasharray:5 5;opacity:0;transition:opacity .4s}
.mx-route{fill:none;stroke:var(--mx-acc);stroke-width:6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.6s cubic-bezier(.4,0,.2,1)}
.mx-route-under{fill:none;stroke:#FFFFFF;stroke-width:12;stroke-linecap:round;stroke-linejoin:round}
.mx-pin-a{fill:var(--mx-ink)}
.mx-pin-b{fill:#FFFFFF;stroke:var(--mx-ink);stroke-width:3}
.mx-pin-b2{fill:var(--mx-acc);opacity:0;transition:opacity .3s}
.mx-tag{position:absolute;z-index:2;transform:translate(-50%,-100%);background:var(--mx-ink);color:#FFFFFF;font-size:12px;font-weight:600;line-height:1;padding:7px 9px;white-space:nowrap}
.mx-dist{position:absolute;z-index:2;transform:translate(-50%,-50%);background:#FFFFFF;border:1px solid var(--mx-ink);color:var(--mx-ink);font-size:12px;font-weight:600;line-height:1;padding:6px 8px;white-space:nowrap;opacity:0;transition:opacity .3s}
.mx-chk{list-style:none;margin:16px 0 0;padding:0;display:grid;gap:8px}
.mx-chk li{display:flex;align-items:center;gap:12px;font-size:15px;line-height:1.35;color:var(--mx-body);opacity:0;transform:translateY(4px);transition:opacity .3s,transform .3s}
.mx-chk li b{color:var(--mx-ink);font-weight:600}
.mx-dot{flex:0 0 22px;width:22px;height:22px;border:1px solid var(--mx-ink);display:grid;place-items:center;background:#FFFFFF}
.mx-dot svg{width:12px;height:12px;fill:none;stroke:var(--mx-ink);stroke-width:2.2}
.mx-chk li.win .mx-dot{background:var(--mx-ok);border-color:var(--mx-ok)}
.mx-chk li.win .mx-dot svg{stroke:#FFFFFF}
.mx-chk li.win b{color:var(--mx-ok)}
.mx-tools{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin:0}
.mx-tool{border:1px solid var(--mx-rule);background:#FFFFFF;padding:12px 4px 10px;display:grid;justify-items:center;gap:8px;font-size:12px;font-weight:600;color:var(--mx-soft);transition:border-color .25s,background-color .25s,color .25s}
.mx-tool svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.mx-tool.lit{border-color:var(--mx-ink);background:var(--mx-ink);color:#FFFFFF}
.mx-note{margin:10px 0 0;font-size:13px;color:var(--mx-soft)}
.mx-flow{margin:20px 0 0;padding:0;list-style:none;position:relative}
.mx-node{position:relative;z-index:1;display:flex;align-items:center;gap:12px;min-height:44px;padding:10px 12px;border:1px solid var(--mx-rule);background:#FFFFFF;font-size:15px;font-weight:600;color:var(--mx-ink)}
.mx-node .mx-nt{font-weight:400;color:var(--mx-soft);margin-left:auto;font-size:13px;text-align:right}
.mx-node svg{flex:0 0 20px;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.mx-node.lit{border-color:var(--mx-ink)}
.mx-node.lit .mx-nt{color:var(--mx-ok);font-weight:600}
.mx-wire{display:block;width:100%;height:28px;overflow:visible}
.mx-drop{height:40px}
.mx-wire path{fill:none;stroke:#C9C9C2;stroke-width:1.4;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset .45s ease}
.mx-wire.lit path{stroke:var(--mx-ink);stroke-dashoffset:0}
.mx-acts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.mx-act{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:8px;background:#FFFFFF;border:1px solid var(--mx-rule);color:var(--mx-ink);font-size:13px;font-weight:600;text-align:center;line-height:1.2;transition:background-color .3s,color .3s,border-color .3s}
.mx-act.lit{background:var(--mx-ink);border-color:var(--mx-ink);color:#FFFFFF}
.mx-act svg{flex:0 0 16px;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.mx-sum{margin-top:24px}
.mx-sumhead{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--mx-rule)}
.mx-sumhead h3{margin:0;font-size:18px;font-weight:650}
.mx-sumhead p{margin:2px 0 0;font-size:13px;color:var(--mx-soft)}
.mx-pill{display:inline-flex;align-items:center;gap:8px;padding:7px 12px;background:var(--mx-okbg);border:1px solid var(--mx-okline);color:var(--mx-ok);font-size:13px;font-weight:700;white-space:nowrap;opacity:0;transition:opacity .35s}
.mx-pill i{width:8px;height:8px;background:var(--mx-ok);display:block}
.mx-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;padding-top:16px}
.mx-cols h4{margin:0 0 10px;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--mx-soft)}
.mx-dl{margin:0;display:grid;gap:8px}
.mx-dl div{display:flex;justify-content:space-between;gap:12px;font-size:14px;line-height:1.35;border-bottom:1px dashed var(--mx-rule);padding-bottom:8px}
.mx-dl dt{color:var(--mx-soft)}
.mx-dl dd{margin:0;color:var(--mx-ink);font-weight:600;text-align:right}
.mx-tx{margin:0;font-size:14px;line-height:1.5;color:var(--mx-body)}
.mx-tx b{display:block;color:var(--mx-ink);font-weight:650;margin-bottom:4px}
.mx-cols>div{opacity:0;transition:opacity .35s}
.mx.on .mx-cols>div.in,.mx.on .mx-pill.in{opacity:1}
.mx-foot{margin:16px 0 0;font-size:13px;color:var(--mx-soft);max-width:70ch}
.mx .in{opacity:1!important;transform:none!important}
.mx-route.in{stroke-dashoffset:0}
.mx-zone.in,.mx-pin-b2.in,.mx-dist.in{opacity:1}
@media (max-width:960px){.mx-grid{grid-template-columns:minmax(0,1fr)}.mx-cols{grid-template-columns:minmax(0,1fr)}}
@media (max-width:640px){.mx{padding:56px 0}.mx-wrap{padding:0 20px}.mx-card{padding:16px}.mx-tools{grid-template-columns:repeat(3,minmax(0,1fr))}.mx-acts{grid-template-columns:minmax(0,1fr)}.mx-drop path:not(:nth-child(2)){display:none}.mx-node{flex-wrap:wrap;row-gap:2px}.mx-node .mx-nt{flex-basis:100%;margin-left:32px;text-align:left}.mx-cap{display:block}.mx-cap span{display:block;margin-top:2px}.mx-map{aspect-ratio:4/3}.mx-act{justify-content:flex-start;padding:8px 12px}.mx h2{font-size:30px}.mx-lede{font-size:17px}}
@media (prefers-reduced-motion:reduce){.mx *{transition:none!important}}
</style>
"""

ICON = {
 'map': '<svg viewBox="0 0 24 24"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
 'cal': '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/></svg>',
 'mail': '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>',
 'file': '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>',
 'sms': '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/></svg>',
 'crm': '<svg viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><path d="M15.5 6h5M15.5 10h5M17 14h3.5"/></svg>',
 'phone': '<svg viewBox="0 0 24 24"><path d="M6 3.5h3.5l1.7 4.5-2.3 1.4a12 12 0 0 0 5.7 5.7l1.4-2.3 4.5 1.7V18a2 2 0 0 1-2 2A15 15 0 0 1 4 5.5a2 2 0 0 1 2-2z"/></svg>',
 'rules': '<svg viewBox="0 0 24 24"><path d="M6 3h12v18H6z"/><path d="m9 8 1.5 1.5L14 6M9 15l1.5 1.5L14 13"/></svg>',
 'money': '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12"/><circle cx="12" cy="12" r="2.6"/></svg>',
}
TICK = '<svg viewBox="0 0 12 12"><path d="m2.5 6.2 2.3 2.3 4.7-4.8"/></svg>'

TOOLS = [('map', 'Maps'), ('cal', 'Calendar'), ('mail', 'Email'), ('file', 'Files'), ('sms', 'Text'), ('crm', 'CRM')]


SITES = {
 'ava': dict(paper='#F6F6F3', acc='#0090C8',
   eye='How AVA checks a job',
   h2='AVA checks the address before it books the job.',
   lede='Watch one call. AVA checks where the caller is, checks your service area, checks your calendar, then books the visit. Built for HVAC, plumbing, electrical and every field trade.',
   mapcap=('Service-zone check', 'Scottsdale / Service Area'),
   a=(140, 172, 'Shop'), b=(240, 30, 'Caller · Scottsdale, AZ'), zone=True, dist='11 mi', mid=(190, 105),
   route='M140 172V105H240V30',
   checks=[('Caller address verified', ''), ('11 mi from Shop', ' · Inside Service Zone'), ('Tech slot booked', ' · Today, 2 to 4 PM')],
   flow=[('phone', 'Call comes in', 'Night, overflow or weekend'), ('map', 'Checks the address', 'Inside your area'),
         ('cal', 'Checks open slots', 'Today, 2 to 4 PM'), ('rules', 'Checks your rules', 'Your prices and hours')],
   lit=['map', 'cal', 'file', 'sms', 'crm', 'mail'],
   acts=[('cal', 'Book the visit'), ('sms', 'Text the customer'), ('crm', 'Update your CRM')],
   sumh='Call summary', sump='No-heat call · After hours',
   data=[('Caller', 'New customer'), ('Need', 'No heat'), ('Address', 'Verified'), ('Distance', '11 mi'), ('Visit', 'Today, 2 to 4 PM')],
   rules=[('Inside service area', 'Yes'), ('Tech free', 'Yes'), ('After-hours rate told', 'Yes')],
 ),
 'ai100x': None,  # filled below from ava with its own canvas and accent
 'aic': dict(paper='#F5F3EE', acc='#2F6FE4',
   eye='How AI Chauffeur quotes a trip',
   h2='AI Chauffeur maps the trip and quotes it on the call.',
   lede='Watch one call. AI Chauffeur maps the pickup and drop-off, checks your rate sheet, quotes the trip and books it while the caller is still on the phone.',
   mapcap=('Trip check', 'PHX Sky Harbor to Scottsdale, AZ'),
   a=(160, 210, 'PHX Sky Harbor Airport'), b=(280, 30, 'Scottsdale, AZ'), zone=False, dist='22 mi · 26 min', mid=(220, 150),
   route='M160 210V150H280V30',
   checks=[('Pickup and drop-off mapped', ''), ('22 mi · 26 min', ' · Your rate sheet checked'), ('$148 Quote · Booked', '')],
   flow=[('phone', 'Call comes in', 'Night, overflow or weekend'), ('map', 'Maps the trip', '22 mi · 26 min'),
         ('money', 'Checks your rate sheet', 'Sedan, airport run'), ('cal', 'Checks open cars', 'Car free')],
   lit=['map', 'file', 'cal', 'sms', 'crm', 'mail'],
   acts=[('cal', 'Book the trip'), ('sms', 'Text the passenger'), ('crm', 'Update your software')],
   sumh='Call summary', sump='Airport pickup · Phoenix',
   data=[('Pickup', 'PHX Sky Harbor Airport'), ('Drop-off', 'Scottsdale, AZ'), ('Trip', '22 mi · 26 min'), ('Vehicle', 'Sedan'), ('Quote', '$148')],
   rules=[('Rate sheet checked', 'Yes'), ('Car free', 'Yes'), ('Inside your area', 'Yes')],
 ),
}
SITES['ai100x'] = dict(SITES['ava'], paper='#F3F5F9', acc='#3350E0')

NAME = {'ava': 'AVA', 'ai100x': 'AVA', 'aic': 'AI Chauffeur'}


def pct(u, v, lift=0):
    x, y = iso_map.project(u, v)
    return 'left:%.2f%%;top:%.2f%%' % (x / 4.0, (y - lift) / 2.5)


def build(site):
    s = SITES[site]
    ax, ay, al = s['a']
    bx, by, bl = s['b']
    tl = [(k, 'Software' if (site == 'aic' and k == 'crm') else t) for k, t in TOOLS]
    tools = ''.join('<div class="mx-tool" data-tool="%s">%s<span>%s</span></div>' % (k, ICON[k], t) for k, t in tl)
    checks = ''.join('<li%s><span class="mx-dot">%s</span><span><b>%s</b>%s</span></li>' % (
        ' class="win"' if i == len(s['checks']) - 1 else '', TICK, a, b) for i, (a, b) in enumerate(s['checks']))
    wire = '<svg class="mx-wire" viewBox="0 0 300 28" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" vector-effect="non-scaling-stroke" d="M150 0V28"/></svg>'
    flow = ''
    for i, (ic, t, n) in enumerate(s['flow']):
        if i:
            flow += '<li aria-hidden="true">%s</li>' % wire
        flow += '<li class="mx-node">%s<span>%s</span><span class="mx-nt">%s</span></li>' % (ICON[ic], t, n)
    drop = '<svg class="mx-wire mx-drop" viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" vector-effect="non-scaling-stroke" d="M150 0C150 26 50 14 50 40"/><path pathLength="1" vector-effect="non-scaling-stroke" d="M150 0V40"/><path pathLength="1" vector-effect="non-scaling-stroke" d="M150 0C150 26 250 14 250 40"/></svg>'
    acts = ''.join('<div class="mx-act">%s<span>%s</span></div>' % (ICON[k], t) for k, t in s['acts'])
    data = ''.join('<div><dt>%s</dt><dd>%s</dd></div>' % kv for kv in s['data'])
    rules = ''.join('<div><dt>%s</dt><dd>%s</dd></div>' % kv for kv in s['rules'])
    zone = '<circle class="mx-zone" cx="%d" cy="%d" r="125" data-mx="1"/>' % (ax, ay) if s['zone'] else ''
    # distance chip sits on the middle leg of the route
    dx, dy = s['mid']
    city = iso_map.buildings('mx', avoid=[(ax, ay), (bx, by), (dx, dy)])
    nm = NAME[site]
    html = f"""
<section class="mx" id="motion" data-lit="{','.join(s['lit'])}" style="--mx-paper:{s['paper']};--mx-acc:{s['acc']}" aria-labelledby="mx-h">
<div class="mx-wrap">
<p class="mx-eye">{s['eye']}</p>
<h2 id="mx-h">{s['h2']}</h2>
<p class="mx-lede">{s['lede']}</p>
<div class="mx-grid">
<div class="mx-card">
<p class="mx-cap">{s['mapcap'][0]} <span>{s['mapcap'][1]}</span></p>
<div class="mx-map" role="img" aria-label="Street map. A line runs from {al} to {bl}. {s['checks'][1][0]}.">
<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{iso_map.ground('mx')}<g transform="{iso_map.MATRIX}">{zone}</g>{city}<g transform="{iso_map.MATRIX}" data-mx-g>
<path class="mx-route-under" d="{s['route']}"/>
<path class="mx-route" pathLength="1" d="{s['route']}" data-mx="1"/>
<rect class="mx-pin-a" x="{ax-8}" y="{ay-8}" width="16" height="16"/>
<circle class="mx-pin-b" cx="{bx}" cy="{by}" r="9"/>
<circle class="mx-pin-b2" cx="{bx}" cy="{by}" r="4" data-mx="2"/>
</g></svg>
<span class="mx-tag" data-iso="{ax},{ay},16" style="{pct(ax, ay, 16)}">{al}</span>
<span class="mx-tag" data-iso="{bx},{by},16" style="{pct(bx, by, 16)}">{bl}</span>
<span class="mx-dist" data-iso="{dx},{dy},0" style="{pct(dx, dy)}" data-mx="2">{s['dist']}</span>
</div>
<ul class="mx-chk">{checks}</ul>
</div>
<div class="mx-card">
<p class="mx-cap">Works with the tools you already use <span>Lights up as {nm} checks</span></p>
<div class="mx-tools">{tools}</div>
<p class="mx-note">Plain icons. Your own apps connect when we build your AI phone agent.</p>
<ol class="mx-flow">{flow}<li aria-hidden="true">{drop}</li><li class="mx-acts">{acts}</li></ol>
</div>
</div>
<div class="mx-card mx-sum">
<div class="mx-sumhead"><div><h3>{s['sumh']}</h3><p>{s['sump']}</p></div><span class="mx-pill"><i></i>Booked · Success</span></div>
<div class="mx-cols">
<div><h4>Caller details</h4><dl class="mx-dl">{data}</dl></div>
<div><h4>Rules checked</h4><dl class="mx-dl">{rules}</dl></div>
<div><h4>If the caller asks for a person</h4><p class="mx-tx"><b>Level 2 · Live Transfer With a 10-Second Heads-Up</b>Short hold. Your team gets a 10-second heads-up on who is calling and why. If nobody answers, {nm} comes back to the caller.</p></div>
</div>
</div>
<p class="mx-foot">An illustration of one call. Your rules, area and prices are set when we build your AI phone agent.</p>
</div>
<noscript><style>.mx .mx-chk li,.mx .mx-cols>div,.mx .mx-pill,.mx .mx-dist,.mx .mx-zone,.mx .mx-pin-b2,.mx .mx-act{{opacity:1;transform:none}}.mx .mx-route{{stroke-dashoffset:0}}</style></noscript>
</section>
"""
    return CSS.replace('__ISO_CSS__', iso_map.css('mx')) + html + JS.replace('__PLACE__', iso_map.PLACE_JS)


JS = r"""
<script>
(function(){
  var r=document.getElementById('motion');if(!r)return;
  var rm=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  var q=function(s){return [].slice.call(r.querySelectorAll(s))};
  var chk=q('.mx-chk li'),nodes=q('.mx-node'),wires=q('.mx-flow .mx-wire'),acts=q('.mx-act'),tools=q('.mx-tool'),cols=q('.mx-cols>div');
  var route=r.querySelector('.mx-route'),zone=r.querySelector('.mx-zone'),pin=r.querySelector('.mx-pin-b2'),dist=r.querySelector('.mx-dist'),pill=r.querySelector('.mx-pill');
  var lit=(r.getAttribute('data-lit')||'map,cal,file,sms,crm,mail').split(',');
  var T=[],run=false;
  __PLACE__
  var mbox=r.querySelector('.mx-map'),mg=r.querySelector('[data-mx-g]'),isoEls=q('[data-iso]');
  function lay(){isoEls.forEach(function(e){var a=e.getAttribute('data-iso').split(',');isoPlace(mbox,mg,e,+a[0],+a[1],+a[2])})}
  lay();addEventListener('resize',lay);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(lay);
  function on(e){if(e)e.classList.add('in')}
  function tool(k){tools.forEach(function(t){t.classList.toggle('lit',t.getAttribute('data-tool')===k)})}
  function reset(){T.forEach(clearTimeout);T=[];
    [route,zone,pin,dist,pill].concat(chk,cols).forEach(function(e){if(e)e.classList.remove('in')});
    nodes.concat(wires,acts).forEach(function(e){e.classList.remove('lit')});tool('')}
  function all(){[route,zone,pin,dist,pill].concat(chk,cols).forEach(on);nodes.concat(wires,acts).forEach(function(e){e.classList.add('lit')})}
  function at(ms,f){T.push(setTimeout(f,ms))}
  function play(){reset();r.classList.add('on');
    at(100,function(){nodes[0]&&nodes[0].classList.add('lit')});
    at(500,function(){on(zone);on(route);tool(lit[0]);wires[0]&&wires[0].classList.add('lit');nodes[1]&&nodes[1].classList.add('lit')});
    at(1300,function(){on(chk[0])});
    at(2100,function(){on(pin);on(dist);on(chk[1]);tool(lit[1]);wires[1]&&wires[1].classList.add('lit');nodes[2]&&nodes[2].classList.add('lit')});
    at(3000,function(){tool(lit[2]);wires[2]&&wires[2].classList.add('lit');nodes[3]&&nodes[3].classList.add('lit')});
    at(3800,function(){wires[3]&&wires[3].classList.add('lit');acts.forEach(function(a,i){at(i*250,function(){a.classList.add('lit');tool(lit[3+i])})})});
    at(4800,function(){on(chk[2]);on(cols[0])});
    at(5300,function(){on(cols[1])});
    at(5800,function(){on(cols[2]);on(pill);tool('')});
    at(12000,function(){if(run)play()});
  }
  if(rm||!('IntersectionObserver' in window)){r.classList.add('on');all();return}
  new IntersectionObserver(function(es){es.forEach(function(e){
    if(e.isIntersecting&&!run){run=true;play()}else if(!e.isIntersecting&&run){run=false;T.forEach(clearTimeout);T=[];all()}
  })},{threshold:.25}).observe(r);
})();
</script>
"""

if __name__ == '__main__':
    sys.stdout.write(build(sys.argv[1]))
