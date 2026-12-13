#!/usr/bin/env python3
"""Builds the Side-Door SEO wave 1 temp pages under /preview-seo/ (noindex, nofollow).
  /preview-seo/service-area-checker/
  /preview-seo/missed-call-csr-calculator/
  /preview-seo/replace-phone-tree-keep-number/
Dec 12 2026 upgrade: full-bleed hard-split color bands (GT3 Vermilion palette), the map
box as band 2 on every page, the 3-brand footer, one schema graph and /book?brand=ava.
THEME below is a page-local copy of the css/theme-2027.css tokens. Once that shared file
is on main, swap THEME for a <link> to it and keep only the tool-page rules.
The map box is copied from the live homepage (index.html, built by tools/live_check.py),
so it stays the same $0 preset-first check.
Not in sitemap.xml, llms files or tools/stamp.py until Shane says "words ok" + go.
Usage: python3 tools/seo_preview.py
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://aivoiceagency.ai'


BOOK = '/book?brand=ava'


def live_check_block():
    src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    a = src.index('<style id="lq-css">')
    s = src.index('<section class="lq"', a)
    e = src.index('</section>', s)
    z = src.index('</script>', e) + len('</script>')
    blk = src[a:z]
    # band 2 = solid obsidian, route line in the page accent
    blk = re.sub(r'--lq-paper:#[0-9A-Fa-f]{6}', '--lq-paper:#090A0D', blk, count=1)
    blk = re.sub(r'--lq-acc:#[0-9A-Fa-f]{6}', '--lq-acc:#E63926', blk, count=1)
    blk = re.sub(r'"acc": ?"#[0-9A-Fa-f]{6}"', '"acc": "#E63926"', blk, count=1)
    return blk


def map_band(head=None, lede=None):
    top = ''
    if head:
        top = '<div class="wrap obs-head"><p class="eyebrow">Address check</p><h2>%s</h2><p class="lede">%s</p></div>' % (head, lede)
    return '<div class="obs" id="mapbox">%s%s</div>' % (top, live_check_block())


CSS = r"""
@font-face{font-family:"Geist";src:url("/fonts/geist-variable.woff2") format("woff2");font-weight:100 900;font-display:swap}
/* theme-2027 local copy: AI Voice Agency = Porsche GT3 Vermilion */
:root{--day:#F8F9FA;--white:#FFFFFF;--stone:#F2F2EE;--obs:#090A0D;--acc:#E63926;--sig:#16A34A;--ink:#090A0D;--body:#344054;--soft:#475467;--rule:#DCDCD5;--nrule:#2A2C35;--snow:#F8F9FA;--haze:#B4BAC6}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:"Geist",system-ui,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;color:var(--ink);background:var(--day);-webkit-font-smoothing:antialiased;overflow-x:hidden}
h1,h2,h3,p{margin:0}
a{color:inherit}
.wrap{max-width:1240px;margin:0 auto;padding:0 40px}
/* bands: every one is 100vw, 0px blur, hard cut into the next */
.band{width:100%;padding:112px 0}
.b-day{background:var(--day)}
.b-white{background:var(--white)}
.b-stone{background:var(--stone)}
.b-acc{background:var(--acc);color:#FFFFFF}
.obs{width:100%;background:var(--obs);color:var(--snow);padding-top:104px}
.obs-head{padding-bottom:48px}
.obs .lq-wrap{max-width:1240px;padding:0 40px}
.obs-head h2{margin-top:14px}
.obs-head .lede{margin-top:18px;color:var(--haze)}
.obs .eyebrow{color:var(--haze)}
.split{margin-top:96px;padding-top:96px;border-top:1px solid var(--rule)}
.nav{background:var(--day);border-bottom:1px solid var(--ink)}
.nav .wrap{display:flex;align-items:center;justify-content:space-between;min-height:72px;gap:16px}
.brand{display:inline-flex;align-items:center;gap:10px;min-height:48px;font-weight:700;font-size:15px;letter-spacing:.14em;text-transform:uppercase;text-decoration:none;white-space:nowrap}
.brand::before{content:"";width:10px;height:10px;background:var(--acc)}
.navr{display:flex;align-items:center;gap:8px}
.navl{display:inline-flex;align-items:center;min-height:48px;font-size:15px;font-weight:500;text-decoration:none;padding:0 14px;color:var(--body)}
.navl:hover{color:var(--ink);text-decoration:underline;text-underline-offset:4px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:58px;padding:14px 26px;font:inherit;font-size:19px;font-weight:700;line-height:1.2;letter-spacing:-.01em;text-decoration:none;text-align:center;border:2px solid transparent;border-radius:0;cursor:pointer;transition:background-color .18s,color .18s,border-color .18s}
.btn.pri{background:var(--acc);color:#FFFFFF;border-color:var(--acc)}
.btn.pri:hover{background:var(--ink);border-color:var(--ink)}
.btn.sec{background:transparent;color:var(--ink);border-color:var(--ink)}
.btn.sec:hover{background:var(--ink);color:#FFFFFF}
.btn.sm{min-height:48px;padding:8px 18px}
.b-acc .btn.pri{background:#FFFFFF;color:var(--ink);border-color:#FFFFFF}
.b-acc .btn.pri:hover{background:var(--ink);color:#FFFFFF;border-color:var(--ink)}
.b-acc .btn.sec{color:#FFFFFF;border-color:#FFFFFF}
.b-acc .btn.sec:hover{background:#FFFFFF;color:var(--ink)}
a:focus-visible,button:focus-visible,summary:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
.b-acc a:focus-visible,.foot a:focus-visible{outline-color:#FFFFFF}
.eyebrow{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--soft)}
.eyebrow::before{content:"";flex:none;width:24px;height:2px;background:currentColor}
.hero .eyebrow::before{background:var(--acc)}
h1{font-size:clamp(40px,6.6vw,88px);line-height:.98;letter-spacing:-.045em;font-weight:680;text-wrap:balance;max-width:16ch}
h2{font-size:clamp(30px,4.2vw,56px);line-height:1.02;letter-spacing:-.035em;font-weight:660;text-wrap:balance;max-width:22ch}
h3{font-size:20px;line-height:1.3;font-weight:650;letter-spacing:-.01em}
.lede{font-size:20px;line-height:1.5;color:var(--body);max-width:36em;text-wrap:pretty}
.small{font-size:15px;line-height:1.5;color:var(--soft)}
.hero{padding:88px 0 80px}
.hero h1{margin-top:22px}
.hero .lede{margin-top:26px}
.offer{margin-top:40px;display:grid;grid-template-columns:auto minmax(0,1fr);border:2px solid var(--ink);background:var(--white)}
.offer b{display:flex;align-items:center;padding:18px 24px;background:var(--ink);color:#FFFFFF;font-size:22px;line-height:1.2;letter-spacing:-.02em;font-weight:700;white-space:nowrap}
.offer span{display:flex;align-items:center;padding:16px 24px;font-size:16px;line-height:1.4;color:var(--body)}
.cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:36px}
.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px;margin-top:48px;padding-top:32px;border-top:2px solid var(--ink)}
.cols p{margin-top:10px;font-size:17px;color:var(--body)}
.steps{counter-reset:s;list-style:none;margin:48px 0 0;padding:0;border-top:2px solid var(--ink)}
.steps li{display:grid;grid-template-columns:72px minmax(0,1fr);gap:16px;padding:28px 0;border-bottom:1px solid var(--rule)}
.steps li::before{counter-increment:s;content:counter(s);font-size:40px;font-weight:680;letter-spacing:-.04em;line-height:.9}
.steps p{margin-top:6px;color:var(--body);max-width:62ch}
.levels{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:32px;border:2px solid var(--ink);background:var(--white)}
.lv{padding:28px 24px 32px;border-left:1px solid var(--rule)}
.lv:first-child{border-left:0}
.lv .n{font-size:13px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--soft)}
.lv h3{margin-top:10px;font-size:22px;line-height:1.18}
.lv p{margin-top:10px;font-size:16px;color:var(--body)}
.two{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:72px;align-items:start}
.two .lede{margin-top:20px}
.calls{list-style:none;margin:0;padding:0;border-top:2px solid var(--ink)}
.calls li{border-bottom:1px solid var(--rule)}
.call{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:16px;align-items:center;width:100%;padding:16px 0;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer}
.call .pb{width:56px;height:56px;display:grid;place-items:center;background:var(--ink);color:#FFFFFF;border:2px solid var(--ink);transition:background-color .18s,border-color .18s}
.call:hover .pb,.call[aria-pressed=true] .pb{background:var(--acc);border-color:var(--acc)}
.call .pb svg{width:16px;height:16px;fill:currentColor}
.call .i2{display:none}
.call[aria-pressed=true] .i1{display:none}
.call[aria-pressed=true] .i2{display:block}
.call .n{display:block;font-size:19px;font-weight:650}
.call .d{display:block;font-size:15px;color:var(--soft)}
.call.wait .pb{border-style:dashed}
.calls audio{display:none}
.call .tm{font-size:15px;color:var(--soft);font-variant-numeric:tabular-nums}
.bar{height:3px}
.bar i{display:block;height:3px;width:0;background:var(--acc)}
.tool{background:var(--white);border:2px solid var(--ink);display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr)}
.tool-in{padding:36px;border-right:1px solid var(--rule)}
.tool-out{padding:36px;display:grid;gap:16px;align-content:start}
.fld{margin-top:18px}
.fld:first-child{margin-top:0}
.fld label{display:block;font-size:15px;font-weight:600;margin-bottom:6px}
.fld .hint{display:block;font-size:14px;color:var(--soft);margin-top:6px}
.fld input,.fld select{width:100%;min-height:52px;padding:12px 14px;border:1px solid #B9B9B1;background:#FFFFFF;color:var(--ink);font:inherit;font-size:17px;border-radius:0}
.big{font-size:clamp(40px,5vw,68px);font-weight:680;letter-spacing:-.04em;line-height:1;font-variant-numeric:tabular-nums}
.res{margin:0;border-top:2px solid var(--ink)}
.res div{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid var(--rule);font-size:16px}
.res dt{color:var(--soft)}
.res dd{margin:0;font-weight:650;text-align:right;font-variant-numeric:tabular-nums}
.meter{display:grid;gap:10px;margin-top:4px}
.meter .row{display:grid;grid-template-columns:120px minmax(0,1fr) auto;gap:12px;align-items:center;font-size:15px}
.meter .track{height:16px;background:var(--stone);border:1px solid var(--rule)}
.meter .fill{height:100%;background:var(--ink);width:0}
.meter .fill.a{background:var(--acc)}
.note{font-size:14px;line-height:1.5;color:var(--soft)}
.plan{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);border:2px solid var(--ink);margin-top:48px}
.plan-l{padding:40px 36px;background:var(--ink);color:#FFFFFF}
.plan-l .eyebrow{color:var(--haze)}
.plan-l .amt{margin-top:18px;font-size:clamp(34px,3.6vw,52px);font-weight:680;letter-spacing:-.04em;line-height:1}
.plan-l ul{list-style:none;margin:24px 0 0;padding:0;border-top:1px solid var(--nrule)}
.plan-l li{padding:14px 0;border-bottom:1px solid var(--nrule);font-size:17px;color:var(--snow)}
.plan-r{padding:40px 36px;background:var(--white)}
.dash{margin:16px 0 0;border-top:2px solid var(--ink)}
.dash div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;padding:16px 0;border-bottom:1px solid var(--rule)}
.dash dt{font-weight:650;font-size:17px}
.dash dd{margin:0;color:var(--body);font-size:16px}
.sub{margin-top:64px}
.faq{margin-top:40px;border-top:2px solid var(--ink)}
.faq details{border-bottom:1px solid var(--rule)}
.faq summary{list-style:none;cursor:pointer;padding:22px 48px 22px 0;min-height:56px;font-size:19px;font-weight:650;position:relative}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";position:absolute;right:4px;top:18px;font-size:26px;font-weight:400}
.faq details[open] summary::after{content:"\2212"}
.faq details p{padding:0 0 24px;color:var(--body);max-width:68ch}
.close h2{max-width:18ch;font-size:clamp(34px,5.4vw,76px)}
.close .line{margin-top:22px;font-size:21px;line-height:1.4;font-weight:700;max-width:34em}
.consult .wrap{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:32px;align-items:center}
.consult{padding:72px 0}
.consult h2{font-size:clamp(26px,3vw,40px);margin-top:12px;max-width:none}
.consult p.lede{margin-top:12px;font-size:18px}
.foot{width:100%;background:var(--obs);color:var(--haze);padding:72px 0 48px;font-size:15px}
.foot a{color:var(--snow);text-decoration:none}
.foot a:hover{text-decoration:underline;text-underline-offset:4px}
.brands{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-top:1px solid var(--nrule);border-bottom:1px solid var(--nrule)}
.brands a{display:block;padding:28px 24px 28px 0;border-left:1px solid var(--nrule);padding-left:24px;min-height:48px}
.brands a:first-child{border-left:0;padding-left:0}
.brands b{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--snow)}
.brands b::before{content:"";width:10px;height:10px;background:var(--bc)}
.brands span{display:block;margin-top:8px;color:var(--haze);font-size:15px}
.footl{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px 24px;margin-top:28px}
.footl a{display:inline-flex;align-items:center;min-height:48px}
.mt{margin-top:24px}
@media (max-width:1023px){.two,.tool,.plan{grid-template-columns:minmax(0,1fr)}.two{gap:40px}.tool-in{border-right:0;border-bottom:1px solid var(--rule)}.cols,.levels{grid-template-columns:minmax(0,1fr)}.cols{gap:28px}.lv{border-left:0;border-top:1px solid var(--rule)}.lv:first-child{border-top:0}.consult .wrap{grid-template-columns:minmax(0,1fr)}}
@media (max-width:767px){.wrap,.obs .lq-wrap{padding:0 20px}.band{padding:64px 0}.obs{padding-top:56px}.obs-head{padding-bottom:32px}.split{margin-top:56px;padding-top:56px}.hero{padding:44px 0 48px}.navl.hide{display:none}.tool-in,.tool-out,.plan-l,.plan-r{padding:24px 20px}.meter .row{grid-template-columns:92px minmax(0,1fr) auto}.btn{width:100%}.nav .btn{width:auto;font-size:16px}.offer{grid-template-columns:minmax(0,1fr)}.offer b{white-space:normal}.steps li{grid-template-columns:48px minmax(0,1fr)}.steps li::before{font-size:32px}.brands{grid-template-columns:minmax(0,1fr)}.brands a,.brands a:first-child{border-left:0;padding:20px 0;border-top:1px solid var(--nrule)}.brands a:first-child{border-top:0}.dash div{grid-template-columns:minmax(0,1fr);gap:4px}.consult{padding:56px 0}.sub{margin-top:48px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
"""

AUDIO_ROWS = [
    ('plumbing', 'Plumbing', 'Urgent leak, visit booked'),
    ('heating', 'Heating and cooling', 'No-heat call, same-day slot'),
    ('limousine', 'Limousine', 'Airport trip taken, trip sheet sent'),
    ('dental', 'Dental', 'New patient, appointment booked'),
    ('transfer', 'A caller who needs a person', 'Live Transfer With a 10-Second Heads-Up'),
]

AUDIO_JS = r"""<script>
(function(){
  var V='?v=20261213',cur=null;
  function fmt(s){s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+('0'+s%60).slice(-2)}
  [].slice.call(document.querySelectorAll('.call')).forEach(function(b){
    var src=b.getAttribute('data-src'),tm=b.querySelector('.tm'),bar=b.parentNode.querySelector('.bar i');
    var a=document.createElement('audio'),fb=false,dog=0,last=-1;
    a.preload='metadata';a.setAttribute('playsinline','');a.src=src+V;b.parentNode.appendChild(a);
    function label(){tm.textContent=a.duration?(a.currentTime>0?fmt(a.currentTime)+' / ':'')+fmt(a.duration):''}
    function idle(){b.setAttribute('aria-pressed','false');b.classList.remove('wait');clearInterval(dog)}
    function swap(){if(fb)return false;fb=true;var t=a.currentTime||0;a.src=src.replace(/\.m4a$/,'.mp3')+V;a.load();
      a.addEventListener('loadedmetadata',function f(){a.removeEventListener('loadedmetadata',f);try{a.currentTime=t}catch(e){}},false);return true}
    function go(){b.setAttribute('aria-pressed','true');var p=a.play();
      if(p&&p.catch)p.catch(function(){if(swap()){var p2=a.play();if(p2&&p2.catch)p2.catch(idle)}else idle()});
      clearInterval(dog);last=-1;dog=setInterval(function(){if(a.paused){clearInterval(dog);return}
        if(a.currentTime===last){if(swap())go()}last=a.currentTime},4000)}
    b.addEventListener('click',function(){
      if(cur===a){if(a.paused)go();else{a.pause();idle()}return}
      if(cur){cur.pause();cur.dispatchEvent(new Event('stop'))}
      cur=a;go()});
    a.addEventListener('stop',function(){idle();a.currentTime=0;bar.style.width='0';label()});
    a.addEventListener('loadedmetadata',label);
    a.addEventListener('waiting',function(){if(!a.paused){b.classList.add('wait');tm.textContent='Loading'}});
    a.addEventListener('playing',function(){b.classList.remove('wait');label()});
    a.addEventListener('timeupdate',function(){if(!a.duration)return;bar.style.width=(a.currentTime/a.duration*100)+'%';if(!b.classList.contains('wait'))label()});
    a.addEventListener('error',function(){if(cur===a&&swap())go()});
    a.addEventListener('ended',function(){idle();a.currentTime=0;bar.style.width='0';label();if(cur===a)cur=null});
  });
})();
</script>"""

PLAY = '<span class="pb" aria-hidden="true"><svg class="i1" viewBox="0 0 16 16"><path d="M3 1.5v13l11-6.5z"/></svg><svg class="i2" viewBox="0 0 16 16"><path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z"/></svg></span>'


def audio_band(slug, rows, head='Hear what your phone can sound like.', lede='Recorded calls. Press play.'):
    items = ''.join(
        '<li><button type="button" class="call" aria-pressed="false" data-src="/audio/samples/v4/%s.m4a">%s<span><span class="n">%s</span><span class="d">%s</span></span><span class="tm"></span></button><div class="bar"><i></i></div></li>' % (f, PLAY, n, d)
        for f, n, d in rows)
    return ('<div class="two" id="hear"><div><p class="eyebrow">Listen</p><h2 class="mt">%s</h2><p class="lede">%s</p>'
            '<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_%s">Call AVA Live — 414-240-8930</a></div></div>'
            '<ul class="calls">%s</ul></div>') % (head, lede, slug, items)


LEVELS = """<div class="levels">
<div class="lv"><div class="n">Level 1</div><h3>Instant Live Transfer</h3><p>The call goes straight to your team. No hold.</p></div>
<div class="lv"><div class="n">Level 2</div><h3>Live Transfer With a 10-Second Heads-Up</h3><p>Short hold, no hold music. Your team gets a 10-second heads-up on who is calling and why before the call connects. If nobody answers, AVA comes back to the caller.</p></div>
<div class="lv"><div class="n">Level 3</div><h3>Smart AI Live Transfer</h3><p>AVA reads the whole conversation and works out what matters for upset callers, VIPs and tricky problems. Your team gets a heads-up made for that call before it connects.</p></div>
</div>"""

# band 4 (pure white): the one offer, the three dashboards, the three Live Transfer levels
OFFER = """<div class="split" id="price">
<p class="eyebrow">The price</p>
<h2 class="mt">One price. Built around how your business runs.</h2>
<div class="plan">
<div class="plan-l"><p class="eyebrow">AVA, your AI phone agent</p><p class="amt">$497/month + talk time</p>
<ul><li>Month to month</li><li>Keep your existing phone number</li><li>One-time setup scoped on your call</li><li>Your hours, your service area, your prices</li></ul></div>
<div class="plan-r"><p class="eyebrow">Dashboards</p>
<dl class="dash">
<div><dt>Basic Dashboard</dt><dd>Included free with $497/month + talk time</dd></div>
<div><dt>Office &amp; Department Dashboards</dt><dd>Custom build · scoped on your call</dd></div>
<div><dt>Pro Executive Command Dashboard</dt><dd>Custom build · scoped on your call</dd></div>
</dl>
<p class="note mt">Every call, quote, and transfer lands on one live screen.</p></div>
</div>
<div class="sub"><p class="eyebrow">Live Transfer</p><h3 class="mt" style="font-size:26px;letter-spacing:-.02em">Three ways to reach your team.</h3>%s</div>
</div>""" % LEVELS

FOOT = """<footer class="foot"><div class="wrap">
<nav class="brands" aria-label="Our three brands">
<a href="https://aivoiceagency.ai/" style="--bc:#E63926"><b>AI Voice Agency</b><span>AI phone agents for any business</span></a>
<a href="https://aichauffeur.ai/" style="--bc:#C58B2B"><b>AI Chauffeur</b><span>The AI phone agent for limo and car services</span></a>
<a href="https://ai100x.ai/" style="--bc:#0052FF"><b>AI100X</b><span>100X Your Business With AI</span></a>
</nav>
<div class="footl"><span>AI Voice Agency · Kewaskum, Wisconsin · <a href="tel:+14142408930" data-event="tel_tap_footer">414-240-8930</a></span><span><a href="/pricing">Pricing</a> · <a href="%s" data-event="book_click_footer">Book My AVA Discovery Call</a></span></div>
</div></footer>""" % BOOK

ORG = BASE + '/#organization'


def graph(url, title, desc, service_name, service_desc, faqs, crumb):
    """One schema graph. Organization, LocalBusiness and Person reuse the homepage @ids,
    so every page points at the same entity."""
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {'@type': 'Organization', '@id': ORG, 'name': 'AI Voice Agency', 'url': BASE, 'telephone': '+1-414-240-8930',
             'logo': BASE + '/og-image.png', 'founder': {'@id': BASE + '/#founder'},
             'sameAs': ['https://aichauffeur.ai/', 'https://ai100x.ai/', 'https://www.facebook.com/AIVoiceAgency',
                        'https://www.instagram.com/aivoiceagency.ai', 'https://www.tiktok.com/@aivoiceagency.ai',
                        'https://www.youtube.com/@aivoiceagency', 'https://www.linkedin.com/company/aivoiceagency',
                        'https://x.com/AIVoiceAgency']},
            {'@type': 'LocalBusiness', '@id': BASE + '/#localbusiness', 'name': 'AI Voice Agency', 'url': BASE + '/',
             'telephone': '+1-414-240-8930', 'image': BASE + '/og-image.png', 'priceRange': '$497/month + talk time',
             'address': {'@type': 'PostalAddress', 'addressLocality': 'Kewaskum', 'addressRegion': 'WI', 'addressCountry': 'US'},
             'parentOrganization': {'@id': ORG}},
            {'@type': 'Person', '@id': BASE + '/#founder', 'name': 'Shane Handel', 'jobTitle': 'Founder',
             'worksFor': {'@id': ORG},
             'sameAs': ['https://www.linkedin.com/in/shane-handel', 'https://www.facebook.com/shanehandel', 'https://x.com/HandelShane']},
            {'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': title, 'description': desc, 'inLanguage': 'en-US',
             'isPartOf': {'@id': BASE + '/#website'}, 'about': {'@id': ORG}, 'breadcrumb': {'@id': url + '#breadcrumb'}},
            {'@type': 'BreadcrumbList', '@id': url + '#breadcrumb', 'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'AI Voice Agency', 'item': BASE + '/'},
                {'@type': 'ListItem', 'position': 2, 'name': crumb, 'item': url}]},
            {'@type': 'Service', '@id': url + '#service', 'name': service_name, 'description': service_desc,
             'serviceType': 'AI phone agent', 'url': url, 'areaServed': 'US', 'provider': {'@id': ORG},
             'offers': {'@type': 'Offer', 'price': '497', 'priceCurrency': 'USD',
                        'description': '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup scoped on your call.'}},
            {'@type': 'FAQPage', '@id': url + '#faq', 'mainEntity': [
                {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faqs]},
        ]}


def page(slug, title, desc, h1, eyebrow, lede, top, body, white, faqs, service_name, service_desc, crumb, extra_js=''):
    """Band order: 1 daylight hero (+ top tool) · 2 obsidian map box · 3 warm stone ·
    4 pure white (offer, dashboards, Live Transfer, questions) · 5 vermilion closer ·
    6 pure white consultation bar · 7 obsidian 3-brand footer."""
    url = '%s/preview-seo/%s/' % (BASE, slug)
    ld = graph(url, title, desc, service_name, service_desc, faqs, crumb)
    faq_html = ''.join('<details><summary>%s</summary><p>%s</p></details>' % (q, a) for q, a in faqs)
    ev = slug.replace('-', '_')
    html = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%(title)s</title>
<meta name="description" content="%(desc)s">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#F8F9FA">
<meta name="format-detection" content="telephone=no, address=no">
<meta property="og:type" content="website">
<meta property="og:site_name" content="AI Voice Agency">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s">
<meta property="og:image" content="https://aivoiceagency.ai/assets/og-home-2027.png">
<link rel="preload" href="/fonts/geist-variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style id="theme-2027-local">%(css)s</style>
<script type="application/ld+json">%(ld)s</script>
</head>
<body>
<header class="nav"><div class="wrap"><a class="brand" href="/">AI Voice Agency</a><nav class="navr" aria-label="Main"><a class="navl hide" href="/pricing">Pricing</a><a class="navl hide" href="%(book)s" data-event="book_click_nav">Book a Call</a><a class="btn pri sm" href="tel:+14142408930" data-event="tel_tap_nav">Call AVA Live</a></nav></div></header>
<main id="main">
<section class="hero b-day"><div class="wrap">
<p class="eyebrow">%(eyebrow)s</p>
<h1>%(h1)s</h1>
<p class="lede">%(lede)s</p>
<div class="offer"><b>$497/month + talk time</b><span>Month to month · Keep your existing phone number · One-time setup scoped on your call</span></div>
%(top)s
</div></section>
%(map)s
<section class="band b-stone"><div class="wrap">
%(body)s
</div></section>
<section class="band b-white"><div class="wrap">
%(white)s
%(offer)s
<div class="split" id="questions">
<p class="eyebrow">Questions</p>
<h2 class="mt">Owners ask us this.</h2>
<div class="faq">%(faq)s</div>
</div>
</div></section>
<section class="band b-acc close"><div class="wrap">
<h2>Hear AVA answer a call right now.</h2>
<p class="line">$497/month + talk time. Month to month. Keep your existing phone number.</p>
<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_%(ev)s_end">Call AVA Live — 414-240-8930</a><a class="btn sec" href="%(book)s" data-event="book_click_%(ev)s_end">Book My AVA Discovery Call</a></div>
</div></section>
<section class="b-white consult"><div class="wrap">
<div><p class="eyebrow">Office AI</p><h2>$250 Pro AI Setup Consultation</h2><p class="lede">One working session to plan AI for your whole office: phones, follow-up and dashboards.</p></div>
<a class="btn sec" href="%(book)s" data-event="book_click_%(ev)s_consult">Book My Consultation</a>
</div></section>
</main>
%(foot)s
%(audio_js)s
%(extra_js)s
</body>
</html>
""" % dict(title=title, desc=desc, css=CSS, ld=json.dumps(ld, ensure_ascii=False), eyebrow=eyebrow, h1=h1, lede=lede,
           top=top, map=MAPS[slug], body=body, white=white, offer=OFFER, faq=faq_html, ev=ev, book=BOOK, foot=FOOT,
           audio_js=AUDIO_JS if 'class="call"' in body else '', extra_js=extra_js)
    return html


def cta(ev):
    return ('<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_%s">Call AVA Live — 414-240-8930</a>'
            '<a class="btn sec" href="%s" data-event="book_click_%s">Book My AVA Discovery Call</a></div>') % (ev, BOOK, ev)


MAPS = {}


# ---------------------------------------------------------------- page 1
def p1():
    slug = 'service-area-checker'
    MAPS[slug] = map_band()
    body = """
<p class="eyebrow">Why it matters</p>
<h2 class="mt">Every out-of-area job costs you twice.</h2>
<p class="lede mt">A truck drives an hour each way for one call, or your office books a job it has to cancel later. Both start the same way: nobody checked the address and the drive before saying yes.</p>
<div class="cols">
<div><h3>Check the address is real</h3><p>Google Maps Address Validation checks the street, city and ZIP, so a typo does not send a truck to the wrong town.</p></div>
<div><h3>Measure the real drive</h3><p>Google Maps Routes gives the miles and the drive time from your shop, not a straight line on a map.</p></div>
<div><h3>Compare it to your area</h3><p>If the drive is inside your service area, book it. If not, say so kindly, or add a travel fee you choose.</p></div>
</div>
<div class="split">
<p class="eyebrow">The phone part</p>
<h2 class="mt">AVA runs this same check while the caller is still on the line.</h2>
<p class="lede mt">AVA is an AI phone agent that backs up your staff on missed calls, busy times, nights and weekends. When a caller gives an address, AVA checks it, measures the drive from your shop and works from your service area and your prices before it books the job.</p>
<div class="cols">
<div><h3>Inside your area</h3><p>AVA books the job on your calendar and texts the caller.</p></div>
<div><h3>Near the edge</h3><p>AVA tells the caller your travel fee, then books if they say yes.</p></div>
<div><h3>Too far</h3><p>AVA says so politely and takes a message, so your team can refer the job out.</p></div>
</div>
</div>
<div class="split">%(audio)s</div>
""" % dict(audio=audio_band('p1_hear', AUDIO_ROWS[:3]))
    white = """
<p class="eyebrow">How to set up your service area</p>
<h2 class="mt">Five steps any shop can do this week.</h2>
<ol class="steps">
<li><div><h3>Pick your center point</h3><p>Use your shop or the place your trucks start each morning.</p></div></li>
<li><div><h3>Choose a limit in miles or minutes</h3><p>Minutes are fairer in cities with traffic. Miles are simpler for rural routes.</p></div></li>
<li><div><h3>Decide what happens at the edge</h3><p>Inside the line: book. A little past it: add a travel fee. Far past it: refer the job out.</p></div></li>
<li><div><h3>Write it down for everyone who answers</h3><p>Your office, your after-hours line and your AI phone agent should all give the same answer.</p></div></li>
<li><div><h3>Check every new address before you book</h3><p>Use the box at the top of this page, Google Maps, or let AVA do it during the call.</p></div></li>
</ol>
"""
    faqs = [
        ('How does the service-area check work?', 'It checks that the address is real, measures the drive from your shop with Google Maps, and compares the miles to your service area. Inside the area, the job can be booked.'),
        ('Is the checker on this page free to use?', 'Yes. There is no login and no cost. The quick picks use built-in trips, so you can see how the check works right away.'),
        ('Can my AI phone agent check addresses during a call?', 'Yes. AVA checks the address and the drive from your shop while the caller is still on the phone, then books, quotes your travel fee, or takes a message.'),
        ('Should my service area be miles or minutes?', 'Minutes work better in cities with traffic. Miles are simpler for rural routes. We set it up the way you already run your trucks.'),
        ('What does AVA cost?', '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call.'),
    ]
    html = page(slug,
                'Service Area & Mileage Checker | Free Tool',
                'Check if a job address is inside your service area. See the drive and miles from your shop, then hear how an AI phone agent checks it during a call.',
                'Is this job inside your service area?', 'Free tool · Service-area check',
                'Type a caller’s address. See if it is real, how far it is from your shop and whether it fits your service area. Then see how AVA runs the same check on a live call, before it books.',
                '', body, white, faqs, 'Service-area and address check on live calls',
                'An AI phone agent that checks a caller’s address and drive from your shop during the call, before it books the job.',
                'Service Area & Mileage Checker')
    return slug, html


# ---------------------------------------------------------------- page 2
CALC_JS = r"""<script>
(function(){
  var f=document.getElementById('calc');if(!f)return;
  function n(id){var v=parseFloat(String(document.getElementById(id).value).replace(/[^0-9.]/g,''));return isFinite(v)&&v>0?v:0}
  function usd(x){return '$'+Math.round(x).toLocaleString('en-US')}
  function out(k,v){var e=document.querySelector('[data-o="'+k+'"]');if(e)e.textContent=v}
  function run(){
    var calls=n('c-calls'),book=Math.min(100,n('c-book'))/100,job=n('c-job'),pay=n('c-pay'),over=n('c-over')/100,staff=Math.max(1,Math.round(n('c-staff')||1));
    var lostJobs=calls*book*52, leak=lostJobs*job;
    var csr=pay*(1+over)*staff, ava=497*12;
    var hours=Math.min(168,staff*40);
    out('leak',usd(leak));out('leak-m',usd(leak/12));out('jobs',Math.round(lostJobs).toLocaleString('en-US'));
    out('csr',usd(csr));out('ava',usd(ava)+' + talk time');out('hours',hours+' of 168');out('gap',(168-hours)+' hours');
    var mx=Math.max(csr,ava,1);
    document.querySelector('[data-f="csr"]').style.width=(csr/mx*100)+'%';
    document.querySelector('[data-f="ava"]').style.width=(ava/mx*100)+'%';
  }
  f.addEventListener('input',run);f.addEventListener('submit',function(e){e.preventDefault();run()});run();
})();
</script>"""


def p2():
    slug = 'missed-call-csr-calculator'
    MAPS[slug] = map_band('AVA checks the address before it books.',
                          'A caught call only pays if the job is one you can reach. Pick a caller and see the same address and drive check AVA runs on a live call.')
    top = """
<div class="tool" style="margin-top:48px">
<form class="tool-in" id="calc" novalidate>
<p class="eyebrow">Your numbers</p>
<div class="fld mt"><label for="c-calls">Missed calls a week</label><input id="c-calls" inputmode="decimal" value="10"><span class="hint">Check your phone log for calls that went to voicemail or rang out.</span></div>
<div class="fld"><label for="c-book">Out of 100 missed callers, how many would have booked?</label><input id="c-book" inputmode="decimal" value="30"><span class="hint">Use your own booking rate. Change it to match your shop.</span></div>
<div class="fld"><label for="c-job">Average job value ($)</label><input id="c-job" inputmode="decimal" value="350"></div>
<div class="fld"><label for="c-pay">Yearly pay for one full-time phone person ($)</label><input id="c-pay" inputmode="decimal" value="40000"></div>
<div class="fld"><label for="c-over">Payroll extras on top of pay (%%)</label><input id="c-over" inputmode="decimal" value="30"><span class="hint">Taxes, insurance, time off. 30 is a common planning number. Use yours.</span></div>
<div class="fld"><label for="c-staff">How many phone people would you hire?</label><input id="c-staff" inputmode="numeric" value="1"></div>
</form>
<div class="tool-out" aria-live="polite">
<p class="eyebrow">Money leaking from missed calls</p>
<div class="big" data-o="leak">$0</div>
<p class="small">A year, from your numbers. That is about <b data-o="leak-m">$0</b> a month and <b data-o="jobs">0</b> jobs a year.</p>
<p class="eyebrow mt">Cost to cover the phone for a year</p>
<div class="meter">
<div class="row"><span>Phone staff</span><span class="track"><span class="fill" data-f="csr" style="display:block"></span></span><b data-o="csr">$0</b></div>
<div class="row"><span>AVA backup</span><span class="track"><span class="fill a" data-f="ava" style="display:block"></span></span><b data-o="ava">$0</b></div>
</div>
<dl class="res mt">
<div><dt>Hours a week your phone staff can cover</dt><dd data-o="hours">0</dd></div>
<div><dt>Hours a week nobody covers</dt><dd data-o="gap">0</dd></div>
<div><dt>Hours a week AVA can answer</dt><dd>168 of 168</dd></div>
</dl>
<p class="note">AVA is $497/month + talk time. Talk time works like a shared cell phone bill: you pay for the minutes AVA is on the phone, and heavier extras add only a few cents a minute. Your exact numbers are set on your call. This calculator only uses the numbers you type in.</p>
<div class="cta" style="margin-top:8px"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_calc">Call AVA Live — 414-240-8930</a><a class="btn sec" href="%(book)s" data-event="book_click_calc">Book My AVA Discovery Call</a></div>
</div>
</div>
""" % dict(book=BOOK)
    body = audio_band('calc_hear', AUDIO_ROWS, lede='Recorded calls. Press play. This is how AVA picks up the calls your team cannot get to.')
    white = """
<p class="eyebrow">How to read your result</p>
<h2 class="mt">AVA backs up your team. It does not replace them.</h2>
<p class="lede mt">Most shops do not need to choose. Your people answer when they can. AVA catches the rest: missed calls, rush hours, nights and weekends.</p>
<div class="cols">
<div><h3>Missed calls and after-hours</h3><p>AVA answers, takes the details and books the job on your calendar.</p></div>
<div><h3>Busy times</h3><p>When your lines are busy, AVA picks up. It answers multiple callers at the same time. Zero hold music.</p></div>
<div><h3>Calls that need a person</h3><p>Live Transfer With a 10-Second Heads-Up: your team hears who is calling and why before the call connects.</p></div>
</div>
"""
    faqs = [
        ('How do I work out what missed calls cost me?', 'Take your missed calls a week, times how many of those callers would have booked, times your average job value, times 52 weeks. The calculator on this page does that math with your own numbers.'),
        ('Why add 30 percent to a phone person’s pay?', 'Pay is not the whole cost. Payroll taxes, insurance and time off add more. Many owners plan for about 30 percent. Type in your own number if you know it.'),
        ('Does AVA replace my office staff?', 'No. AVA backs up your staff on missed calls, busy times, nights and weekends. Your team keeps the calls they want, and AVA catches the rest.'),
        ('What does AVA cost?', '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call.'),
        ('How does talk time work?', 'Talk time works like a shared cell phone bill. You pay for the minutes AVA is on the phone, and heavier extras add only a few cents a minute. A paused agent uses nothing.'),
    ]
    html = page(slug,
                'Missed Call Cost & Phone Staff Calculator',
                'Free calculator: see what missed calls cost your shop each year and compare one full-time phone person with $497/month + talk time 24/7 AI backup.',
                'What are missed calls costing you?', 'Free calculator · Missed calls and phone staff',
                'Type your own numbers. See the money that leaks out when calls go to voicemail, and compare a full-time phone person with AVA backing up your team around the clock.',
                top, body, white, faqs, '24/7 AI phone agent backup for missed calls',
                'An AI phone agent that answers missed calls, overflow, nights and weekends, books jobs and backs up office staff.',
                'Missed Call Cost Calculator', extra_js=CALC_JS)
    return slug, html


# ---------------------------------------------------------------- page 3
TREE_JS = r"""<script>
(function(){
  var f=document.getElementById('tree');if(!f)return;
  var LV={'1':'Level 1 · Instant Live Transfer','2':'Level 2 · Live Transfer With a 10-Second Heads-Up','3':'Level 3 · Smart AI Live Transfer','0':'AVA handles it and books'};
  var WHEN={all:'Every call forwards to AVA. Your team gets the calls AVA sends them.',busy:'Calls ring your team first. If nobody answers or the line is busy, the call forwards to AVA.',after:'Your team answers during open hours. Nights and weekends forward to AVA.'};
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function run(){
    var rows=[].slice.call(f.querySelectorAll('.opt')),html='',n=0;
    rows.forEach(function(r,i){
      var name=r.querySelector('input').value.trim(),lv=r.querySelector('select').value;
      if(!name)return;n++;
      html+='<div><dt>Old: “Press '+(i+1)+' for '+esc(name)+'”<br>New: caller says “'+esc(name.toLowerCase())+'”</dt><dd>'+LV[lv]+'</dd></div>';
    });
    document.querySelector('[data-o="map"]').innerHTML=html||'<div><dt>Type at least one menu option.</dt><dd></dd></div>';
    var w=f.querySelector('input[name=when]:checked').value;
    document.querySelector('[data-o="when"]').textContent=WHEN[w];
    document.querySelector('[data-o="count"]').textContent=n?(n+' menu option'+(n>1?'s':'')+' gone. Callers just say what they need.'):'';
  }
  f.addEventListener('input',run);f.addEventListener('change',run);f.addEventListener('submit',function(e){e.preventDefault();run()});run();
})();
</script>"""


def p3():
    slug = 'replace-phone-tree-keep-number'
    MAPS[slug] = map_band('No menu. AVA checks the address and books.',
                          'When a caller says what they need, AVA can check the address and the drive from your shop before it books. Pick a caller and watch the check.')

    def opt(i, name, lv):
        sel = ''.join('<option value="%s"%s>%s</option>' % (v, ' selected' if v == lv else '', t) for v, t in
                      [('0', 'AVA handles it and books'), ('1', 'Level 1 · Instant Live Transfer'), ('2', 'Level 2 · 10-Second Heads-Up'), ('3', 'Level 3 · Smart AI Live Transfer')])
        return ('<div class="opt fld"><label for="o%d">Press %d for…</label><input id="o%d" value="%s" maxlength="40">'
                '<label for="l%d" style="margin-top:8px;font-weight:500;color:var(--soft)">What should happen</label><select id="l%d">%s</select></div>') % (i, i, i, name, i, i, sel)
    opts = opt(1, 'Scheduling', '0') + opt(2, 'Billing', '2') + opt(3, 'Emergency service', '1') + opt(4, '', '3')
    top = """
<div class="tool" style="margin-top:48px">
<form class="tool-in" id="tree" novalidate>
<p class="eyebrow">Your phone menu today</p>
%(opts)s
<fieldset class="fld" style="border:0;padding:0;margin-top:22px"><legend style="font-size:15px;font-weight:600;margin-bottom:8px">When should calls forward to AVA?</legend>
<label style="font-weight:500;display:flex;gap:10px;align-items:center;min-height:48px"><input type="radio" name="when" value="busy" checked style="width:22px;min-height:22px"> When nobody answers or the line is busy</label>
<label style="font-weight:500;display:flex;gap:10px;align-items:center;min-height:48px"><input type="radio" name="when" value="after" style="width:22px;min-height:22px"> Nights and weekends</label>
<label style="font-weight:500;display:flex;gap:10px;align-items:center;min-height:48px"><input type="radio" name="when" value="all" style="width:22px;min-height:22px"> Every call</label>
</fieldset>
</form>
<div class="tool-out" aria-live="polite">
<p class="eyebrow">Your new call plan</p>
<p class="big" style="font-size:clamp(24px,2.6vw,34px);line-height:1.1" data-o="count"></p>
<dl class="res" data-o="map"></dl>
<p class="eyebrow mt">Forwarding</p>
<p data-o="when" style="color:var(--body)"></p>
<p class="note">Your number stays at your phone company. You turn on call forwarding there, and you can turn it off any time. We walk you through it on your call.</p>
</div>
</div>
""" % dict(opts=opts)
    body = """
<p class="eyebrow">Keep your number</p>
<h2 class="mt">Forward your calls. Do not move your number.</h2>
<p class="lede mt">Moving a number to a new company (porting) can take days and ties you to them. Forwarding takes minutes, and you stay in charge.</p>
<ol class="steps">
<li><div><h3>Keep your number where it is</h3><p>Your phone company, your bill, your number. Nothing moves.</p></div></li>
<li><div><h3>Pick when calls should forward</h3><p>Every call, only when nobody answers or the line is busy, or only nights and weekends.</p></div></li>
<li><div><h3>Turn on forwarding with your phone company</h3><p>Most phone companies let you do it in your account settings or with a short dial code. We walk you through yours on the call.</p></div></li>
<li><div><h3>Make a test call</h3><p>Call your own number from a cell phone and hear AVA pick up.</p></div></li>
<li><div><h3>Turn it off any time</h3><p>Switch forwarding off and your phones ring like before. Month to month. No contract.</p></div></li>
</ol>
<div class="split">%(audio)s</div>
""" % dict(audio=audio_band('p3_hear', [AUDIO_ROWS[4], AUDIO_ROWS[0], AUDIO_ROWS[1]]))
    white = """
<p class="eyebrow">No more phone menu</p>
<h2 class="mt">Callers just say what they need.</h2>
<p class="lede mt">No “press 1, press 2” phone menus. No hold music. AVA answers multiple callers at the same time and sends each call to the right person on your team, using the Live Transfer level you pick.</p>
%(cta)s
""" % dict(cta=cta('p3_mid'))
    faqs = [
        ('Can I replace my “press 1, press 2” phone menu?', 'Yes. With AVA, callers just say what they need. AVA answers, works out where the call should go and sends it to the right person on your team, or books the job itself.'),
        ('Do I have to move my phone number?', 'No. You keep your existing phone number at your phone company and forward calls to AVA. You can turn forwarding off any time.'),
        ('What is the difference between forwarding and porting?', 'Porting moves your number to a new phone company. Forwarding leaves your number where it is and sends calls on to AVA. Forwarding is faster and keeps you in charge.'),
        ('What are the three Live Transfer levels?', 'Level 1 Instant Live Transfer sends the call straight to your team. Level 2 Live Transfer With a 10-Second Heads-Up gives your team a 10-second heads-up first, and AVA comes back to the caller if nobody answers. Level 3 Smart AI Live Transfer gives a heads-up made for that call.'),
        ('Can AVA answer more than one call at a time?', 'Yes. AVA answers multiple callers at the same time. Zero hold music.'),
        ('What does AVA cost?', '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call.'),
    ]
    html = page(slug,
                'Replace Your Phone Menu, Keep Your Number',
                'Get rid of “press 1, press 2” menus and hold music. Keep your existing phone number, forward calls in minutes and pick one of three Live Transfer levels.',
                'Get rid of “press 1, press 2.” Keep your number.', 'Free guide · Phone menus and call forwarding',
                'Type in your phone menu and see how it looks when callers just say what they need. Then learn how to forward calls without moving your number, and how each Live Transfer level works.',
                top, body, white, faqs, 'Phone menu replacement and call forwarding without porting',
                'An AI phone agent that replaces press-1 phone menus, answers multiple callers at once and routes calls with three Live Transfer levels.',
                'Replace Your Phone Menu', extra_js=TREE_JS)
    return slug, html


if __name__ == '__main__':
    for fn in (p1, p2, p3):
        slug, html = fn()
        d = os.path.join(ROOT, 'preview-seo', slug)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(html)
        t = re.search(r'<title>(.*?)</title>', html).group(1)
        m = re.search(r'<meta name="description" content="(.*?)">', html).group(1)
        print(slug, 'title', len(t), 'desc', len(m))
