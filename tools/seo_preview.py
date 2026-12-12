#!/usr/bin/env python3
"""Builds the Side-Door SEO wave 1 temp pages under /preview-seo/ (noindex, nofollow).
  /preview-seo/service-area-checker/
  /preview-seo/missed-call-csr-calculator/
  /preview-seo/replace-phone-tree-keep-number/
The live service-zone box is copied from the live homepage (index.html, built by
tools/live_check.py), so it stays the same $0 preset-first check.
Not in sitemap.xml, llms files or tools/stamp.py until Shane says "words ok" + go.
Usage: python3 tools/seo_preview.py
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://aivoiceagency.ai'


def live_check_block():
    src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    a = src.index('<style id="lq-css">')
    s = src.index('<section class="lq"', a)
    e = src.index('</section>', s)
    z = src.index('</script>', e) + len('</script>')
    return src[a:z]


CSS = r"""
@font-face{font-family:"Geist";src:url("/fonts/geist-variable.woff2") format("woff2");font-weight:100 900;font-display:swap}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:"Geist",system-ui,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;color:var(--ink);background:var(--paper);-webkit-font-smoothing:antialiased}
:root{--paper:#F6F6F3;--card:#FFFFFF;--mist:#ECECE7;--ink:#0A0A0F;--body:#344054;--soft:#475467;--rule:#E4E4DE;--night:#0D0F14;--nrule:#23232E;--snow:#EEF0F4;--haze:#A3ABBB;--acc:#00D4FF;--deep:#0090C8;--ok:#067647;--okbg:#ECFDF3;--okline:#ABEFC6;--no:#B42318;--nobg:#FEF3F2;--noline:#FECDCA}
h1,h2,h3,p{margin:0}
a{color:inherit}
.wrap{max-width:1200px;margin:0 auto;padding:0 32px}
.band{padding:96px 0}
.band.mist{background:var(--mist)}
.band.dark{background:var(--night);color:var(--snow)}
.nav{background:var(--paper);border-bottom:1px solid var(--rule)}
.nav .wrap{display:flex;align-items:center;justify-content:space-between;min-height:68px;gap:16px}
.brand{font-weight:700;font-size:15px;letter-spacing:.14em;text-transform:uppercase;text-decoration:none;white-space:nowrap}
.navr{display:flex;align-items:center;gap:8px}
.navl{font-size:15px;font-weight:500;text-decoration:none;padding:12px 14px;color:var(--body)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:14px 22px;font:inherit;font-size:16px;font-weight:600;line-height:1.25;text-decoration:none;text-align:center;border:1px solid transparent;border-radius:0;cursor:pointer;transition:background-color .15s,color .15s,border-color .15s}
.btn.pri{background:var(--acc);color:var(--ink);border-color:var(--acc)}
.btn.pri:hover{background:var(--ink);color:#fff;border-color:var(--ink)}
.dark .btn.pri:hover{background:#fff;color:var(--ink);border-color:#fff}
.btn.sec{background:transparent;color:var(--ink);border-color:var(--ink)}
.btn.sec:hover{background:var(--ink);color:#fff}
.dark .btn.sec{color:var(--snow);border-color:#5B6272}
.dark .btn.sec:hover{background:var(--snow);color:var(--ink)}
.btn.sm{min-height:44px;padding:10px 16px;font-size:15px}
a:focus-visible,button:focus-visible,summary:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
.dark a:focus-visible,.dark button:focus-visible{outline-color:var(--snow)}
.eyebrow{font-size:13px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--soft)}
.dark .eyebrow{color:var(--haze)}
h1{font-size:clamp(36px,5vw,64px);line-height:1.04;letter-spacing:-.035em;font-weight:700;text-wrap:balance;max-width:20ch}
h2{font-size:clamp(28px,3.4vw,44px);line-height:1.08;letter-spacing:-.03em;font-weight:700;text-wrap:balance;max-width:24ch}
h3{font-size:19px;line-height:1.3;font-weight:600;letter-spacing:-.01em}
.lede{font-size:19px;line-height:1.55;color:var(--body);max-width:38em;text-wrap:pretty}
.dark .lede{color:var(--haze)}
.small{font-size:14px;line-height:1.5;color:var(--soft)}
.dark .small{color:var(--haze)}
.hero{padding:72px 0 64px}
.hero h1{margin-top:18px}
.hero .lede{margin-top:22px}
.price{margin-top:28px;padding:18px 0;border-top:1px solid var(--ink);border-bottom:1px solid var(--rule);display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 20px}
.price b{font-size:22px;line-height:1.2;letter-spacing:-.02em;font-weight:700}
.price span{font-size:15px;color:var(--body)}
.cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px;margin-top:40px;padding-top:28px;border-top:1px solid var(--ink)}
.cols p{margin-top:8px;font-size:16px;color:var(--body)}
.dark .cols{border-top-color:var(--nrule)}
.dark .cols p{color:var(--haze)}
.steps{counter-reset:s;list-style:none;margin:40px 0 0;padding:0;border-top:1px solid var(--ink)}
.steps li{display:grid;grid-template-columns:56px minmax(0,1fr);gap:16px;padding:24px 0;border-bottom:1px solid var(--rule)}
.steps li::before{counter-increment:s;content:counter(s);font-size:28px;font-weight:700;letter-spacing:-.02em;line-height:1}
.steps p{margin-top:6px;color:var(--body);max-width:62ch}
.levels{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:40px;border:1px solid var(--ink);background:var(--card)}
.lv{padding:28px 24px 32px;border-left:1px solid var(--rule)}
.lv:first-child{border-left:0}
.lv .n{font-size:13px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--soft)}
.lv h3{margin-top:10px;font-size:21px;line-height:1.2}
.lv p{margin-top:10px;font-size:16px;color:var(--body)}
.two{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:64px;align-items:start}
.two .lede{margin-top:20px}
.calls{list-style:none;margin:0;padding:0;border-top:1px solid var(--nrule)}
.calls li{border-bottom:1px solid var(--nrule)}
.call{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:16px;align-items:center;width:100%;padding:16px 0;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer}
.call .pb{width:52px;height:52px;display:grid;place-items:center;border:1px solid #5B6272;transition:background-color .15s,border-color .15s}
.call:hover .pb,.call[aria-pressed=true] .pb{background:var(--snow);border-color:var(--snow);color:var(--ink)}
.call .pb svg{width:16px;height:16px;fill:currentColor}
.call .i2{display:none}
.call[aria-pressed=true] .i1{display:none}
.call[aria-pressed=true] .i2{display:block}
.call .n{display:block;font-size:18px;font-weight:600}
.call .d{display:block;font-size:14px;color:var(--haze)}
.call.wait .pb{border-style:dashed}
.calls audio{display:none}
.call .tm{font-size:14px;color:var(--haze);font-variant-numeric:tabular-nums}
.bar{height:2px}
.bar i{display:block;height:2px;width:0;background:var(--acc)}
.tool{background:var(--card);border:1px solid var(--rule);display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);margin-top:40px}
.tool-in{padding:32px;border-right:1px solid var(--rule)}
.tool-out{padding:32px;display:grid;gap:16px;align-content:start}
.fld{margin-top:18px}
.fld:first-child{margin-top:0}
.fld label{display:block;font-size:14px;font-weight:600;margin-bottom:6px}
.fld .hint{display:block;font-size:13px;color:var(--soft);margin-top:6px}
.fld input,.fld select{width:100%;min-height:48px;padding:12px 14px;border:1px solid #C9C9C2;background:#FFFFFF;color:var(--ink);font:inherit;font-size:16px;border-radius:0}
.big{font-size:clamp(34px,4vw,52px);font-weight:700;letter-spacing:-.03em;line-height:1.05;font-variant-numeric:tabular-nums}
.res{margin:0;border-top:1px solid var(--ink)}
.res div{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid var(--rule);font-size:15px}
.res dt{color:var(--soft)}
.res dd{margin:0;font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
.meter{display:grid;gap:10px;margin-top:4px}
.meter .row{display:grid;grid-template-columns:120px minmax(0,1fr) auto;gap:12px;align-items:center;font-size:14px}
.meter .track{height:14px;background:var(--mist);border:1px solid var(--rule)}
.meter .fill{height:100%;background:var(--ink);width:0;transition:width .3s}
.meter .fill.a{background:var(--deep)}
.note{font-size:13px;line-height:1.5;color:var(--soft)}
.faq{margin-top:40px;border-top:1px solid var(--ink)}
.faq details{border-bottom:1px solid var(--rule)}
.faq summary{list-style:none;cursor:pointer;padding:20px 40px 20px 0;font-size:18px;font-weight:600;position:relative}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";position:absolute;right:4px;top:18px;font-size:22px;font-weight:400}
.faq details[open] summary::after{content:"\2212"}
.faq details p{padding:0 0 22px;color:var(--body);max-width:68ch}
.foot{background:var(--night);color:var(--haze);padding:48px 0;font-size:14px}
.foot .wrap{display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px}
.foot a{color:var(--snow)}
.mt{margin-top:24px}
@media (max-width:960px){.two,.tool{grid-template-columns:minmax(0,1fr)}.tool-in{border-right:0;border-bottom:1px solid var(--rule)}.cols,.levels{grid-template-columns:minmax(0,1fr)}.lv{border-left:0;border-top:1px solid var(--rule)}.lv:first-child{border-top:0}}
@media (max-width:640px){.wrap{padding:0 20px}.band{padding:56px 0}.hero{padding:40px 0 48px}.navl.hide{display:none}.tool-in,.tool-out{padding:20px}.meter .row{grid-template-columns:92px minmax(0,1fr) auto}.btn{width:100%}.nav .btn{width:auto}}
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
  var V='?v=20261212',cur=null;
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
    return ('<section class="band dark" id="hear"><div class="wrap two"><div><h2>%s</h2><p class="lede">%s</p>'
            '<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_%s">Call AVA Live — 414-240-8930</a></div></div>'
            '<ul class="calls">%s</ul></div></section>') % (head, lede, slug, items)


LEVELS = """<div class="levels">
<div class="lv"><div class="n">Level 1</div><h3>Instant Live Transfer</h3><p>The call goes straight to your team. No hold.</p></div>
<div class="lv"><div class="n">Level 2</div><h3>Live Transfer With a 10-Second Heads-Up</h3><p>Short hold, no hold music. Your team gets a 10-second heads-up on who is calling and why before the call connects. If nobody answers, AVA comes back to the caller.</p></div>
<div class="lv"><div class="n">Level 3</div><h3>Smart AI Live Transfer</h3><p>AVA reads the whole conversation and works out what matters for upset callers, VIPs and tricky problems. Your team gets a heads-up made for that call before it connects.</p></div>
</div>"""


def page(slug, title, desc, h1, eyebrow, lede, body, faqs, service_name, service_desc, extra_js=''):
    url = '%s/preview-seo/%s/' % (BASE, slug)
    ld = {
        '@context': 'https://schema.org',
        '@graph': [
            {'@type': 'Service', 'name': service_name, 'description': service_desc, 'serviceType': 'AI phone agent',
             'url': url, 'areaServed': 'US',
             'provider': {'@type': 'Organization', 'name': 'AI Voice Agency', 'url': BASE + '/', 'telephone': '+1-414-240-8930'},
             'offers': {'@type': 'Offer', 'price': '497', 'priceCurrency': 'USD',
                        'description': '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup scoped on your call.'}},
            {'@type': 'FAQPage', 'mainEntity': [
                {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faqs]},
        ]}
    faq_html = ''.join('<details><summary>%s</summary><p>%s</p></details>' % (q, a) for q, a in faqs)
    return """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%(title)s</title>
<meta name="description" content="%(desc)s">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#F6F6F3">
<meta name="format-detection" content="telephone=no, address=no">
<meta property="og:type" content="website">
<meta property="og:site_name" content="AI Voice Agency">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s">
<meta property="og:image" content="https://aivoiceagency.ai/assets/og-home-2027.png">
<link rel="preload" href="/fonts/geist-variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>%(css)s</style>
<script type="application/ld+json">%(ld)s</script>
</head>
<body>
<header class="nav"><div class="wrap"><a class="brand" href="/">AI Voice Agency</a><nav class="navr" aria-label="Main"><a class="navl hide" href="/pricing">Pricing</a><a class="btn pri sm" href="tel:+14142408930" data-event="tel_tap_nav">Call AVA Live</a></nav></div></header>
<main id="main">
<section class="hero"><div class="wrap">
<p class="eyebrow">%(eyebrow)s</p>
<h1>%(h1)s</h1>
<p class="lede">%(lede)s</p>
<div class="price"><b>$497/month + talk time</b><span>Month to month · Keep your existing phone number · One-time setup scoped on your call</span></div>
</div></section>
%(body)s
<section class="band"><div class="wrap">
<p class="eyebrow">Questions</p>
<h2>Owners ask us this.</h2>
<div class="faq">%(faq)s</div>
<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_%(ev)s_end">Call AVA Live — 414-240-8930</a><a class="btn sec" href="/book" data-event="book_click_%(ev)s_end">Book My AVA Discovery Call</a></div>
</div></section>
</main>
<footer class="foot"><div class="wrap"><span>AI Voice Agency · Kewaskum, Wisconsin · <a href="tel:+14142408930" data-event="tel_tap_footer">414-240-8930</a></span><span><a href="/pricing">Pricing</a> · <a href="/book" data-event="book_click_footer">Book My AVA Discovery Call</a></span></div></footer>
%(audio_js)s
%(extra_js)s
</body>
</html>
""" % dict(title=title, desc=desc, css=CSS, ld=json.dumps(ld, ensure_ascii=False), eyebrow=eyebrow, h1=h1, lede=lede,
           body=body, faq=faq_html, ev=slug.replace('-', '_'), audio_js=AUDIO_JS if 'class="call"' in body else '', extra_js=extra_js)


def cta(ev):
    return ('<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_%s">Call AVA Live — 414-240-8930</a>'
            '<a class="btn sec" href="/book" data-event="book_click_%s">Book My AVA Discovery Call</a></div>') % (ev, ev)


# ---------------------------------------------------------------- page 1
def p1():
    slug = 'service-area-checker'
    lq = live_check_block()
    body = """
%(lq)s
<section class="band mist"><div class="wrap">
<p class="eyebrow">Why it matters</p>
<h2>Every out-of-area job costs you twice.</h2>
<p class="lede mt">A truck drives an hour each way for one call, or your office books a job it has to cancel later. Both start the same way: nobody checked the address and the drive before saying yes.</p>
<div class="cols">
<div><h3>Check the address is real</h3><p>Google Maps Address Validation checks the street, city and ZIP, so a typo does not send a truck to the wrong town.</p></div>
<div><h3>Measure the real drive</h3><p>Google Maps Routes gives the miles and the drive time from your shop, not a straight line on a map.</p></div>
<div><h3>Compare it to your area</h3><p>If the drive is inside your service area, book it. If not, say so kindly, or add a travel fee you set.</p></div>
</div>
</div></section>
<section class="band"><div class="wrap">
<p class="eyebrow">How to set up your service area</p>
<h2>Five steps any shop can do this week.</h2>
<ol class="steps">
<li><div><h3>Pick your center point</h3><p>Use your shop or the place your trucks start each morning.</p></div></li>
<li><div><h3>Choose a limit in miles or minutes</h3><p>Minutes are fairer in cities with traffic. Miles are simpler for rural routes.</p></div></li>
<li><div><h3>Set a rule for the edge</h3><p>Inside the line: book. A little past it: add a travel fee. Far past it: refer the job out.</p></div></li>
<li><div><h3>Write it down for everyone who answers</h3><p>Your office, your after-hours line and your AI phone agent should all follow the same rule.</p></div></li>
<li><div><h3>Check every new address before you book</h3><p>Use the box at the top of this page, Google Maps, or let AVA do it during the call.</p></div></li>
</ol>
</div></section>
<section class="band mist"><div class="wrap">
<p class="eyebrow">The phone part</p>
<h2>AVA runs this same check while the caller is still on the line.</h2>
<p class="lede mt">AVA is an AI phone agent that backs up your staff on missed calls, busy times, nights and weekends. When a caller gives an address, AVA checks it, measures the drive from your shop and follows your rule before it books the job.</p>
<div class="cols">
<div><h3>Inside your area</h3><p>AVA books the job on your calendar and texts the caller.</p></div>
<div><h3>Near the edge</h3><p>AVA tells the caller your travel fee, then books if they say yes.</p></div>
<div><h3>Too far</h3><p>AVA says so politely and takes a message, so your team can refer the job out.</p></div>
</div>
%(cta)s
</div></section>
%(audio)s
""" % dict(lq=lq, cta=cta('p1_mid'), audio=audio_band('p1_hear', AUDIO_ROWS[:3]))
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
                body, faqs, 'Service-area and address check on live calls',
                'An AI phone agent that checks a caller’s address and drive from your shop during the call, before it books the job.')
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
    tool = """
<section class="band" style="padding-top:0"><div class="wrap">
<div class="tool">
<form class="tool-in" id="calc" novalidate>
<p class="eyebrow">Your numbers</p>
<div class="fld mt"><label for="c-calls">Missed calls a week</label><input id="c-calls" inputmode="decimal" value="10"><span class="hint">Check your phone log for calls that went to voicemail or rang out.</span></div>
<div class="fld"><label for="c-book">Out of 100 missed callers, how many would have booked?</label><input id="c-book" inputmode="decimal" value="30"><span class="hint">Use your own booking rate. Change it to match your shop.</span></div>
<div class="fld"><label for="c-job">Average job value ($)</label><input id="c-job" inputmode="decimal" value="350"></div>
<div class="fld"><label for="c-pay">Yearly pay for one full-time phone person ($)</label><input id="c-pay" inputmode="decimal" value="40000"></div>
<div class="fld"><label for="c-over">Payroll extras on top of pay (%)</label><input id="c-over" inputmode="decimal" value="30"><span class="hint">Taxes, insurance, time off. 30 is a common planning number. Use yours.</span></div>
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
<div class="cta" style="margin-top:8px"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_calc">Call AVA Live — 414-240-8930</a><a class="btn sec" href="/book" data-event="book_click_calc">Book My AVA Discovery Call</a></div>
</div>
</div>
</div></section>
"""
    body = tool + audio_band('calc_hear', AUDIO_ROWS, lede='Recorded calls. Press play. This is how AVA picks up the calls your team cannot get to.') + """
<section class="band"><div class="wrap">
<p class="eyebrow">How to read your result</p>
<h2>AVA backs up your team. It does not replace them.</h2>
<p class="lede mt">Most shops do not need to choose. Your people answer when they can. AVA catches the rest: missed calls, rush hours, nights and weekends.</p>
<div class="cols">
<div><h3>Missed calls and after-hours</h3><p>AVA answers, takes the details and books the job on your calendar.</p></div>
<div><h3>Busy times</h3><p>When your lines are busy, AVA picks up. It answers multiple callers at the same time. Zero hold music.</p></div>
<div><h3>Calls that need a person</h3><p>Live Transfer With a 10-Second Heads-Up: your team hears who is calling and why before the call connects.</p></div>
</div>
</div></section>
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
                body, faqs, '24/7 AI phone agent backup for missed calls',
                'An AI phone agent that answers missed calls, overflow, nights and weekends, books jobs and backs up office staff.',
                extra_js=CALC_JS)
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

    def opt(i, name, lv):
        sel = ''.join('<option value="%s"%s>%s</option>' % (v, ' selected' if v == lv else '', t) for v, t in
                      [('0', 'AVA handles it and books'), ('1', 'Level 1 · Instant Live Transfer'), ('2', 'Level 2 · 10-Second Heads-Up'), ('3', 'Level 3 · Smart AI Live Transfer')])
        return ('<div class="opt fld"><label for="o%d">Press %d for…</label><input id="o%d" value="%s" maxlength="40">'
                '<label for="l%d" style="margin-top:8px;font-weight:500;color:var(--soft)">What should happen</label><select id="l%d">%s</select></div>') % (i, i, i, name, i, i, sel)
    opts = opt(1, 'Scheduling', '0') + opt(2, 'Billing', '2') + opt(3, 'Emergency service', '1') + opt(4, '', '3')
    tool = """
<section class="band" style="padding-top:0"><div class="wrap">
<div class="tool">
<form class="tool-in" id="tree" novalidate>
<p class="eyebrow">Your phone menu today</p>
%(opts)s
<fieldset class="fld" style="border:0;padding:0;margin-top:22px"><legend style="font-size:14px;font-weight:600;margin-bottom:8px">When should calls forward to AVA?</legend>
<label style="font-weight:500;display:flex;gap:10px;align-items:center;min-height:44px"><input type="radio" name="when" value="busy" checked style="width:20px;min-height:20px"> When nobody answers or the line is busy</label>
<label style="font-weight:500;display:flex;gap:10px;align-items:center;min-height:44px"><input type="radio" name="when" value="after" style="width:20px;min-height:20px"> Nights and weekends</label>
<label style="font-weight:500;display:flex;gap:10px;align-items:center;min-height:44px"><input type="radio" name="when" value="all" style="width:20px;min-height:20px"> Every call</label>
</fieldset>
</form>
<div class="tool-out" aria-live="polite">
<p class="eyebrow">Your new call plan</p>
<p class="big" style="font-size:clamp(24px,2.6vw,32px)" data-o="count"></p>
<dl class="res" data-o="map"></dl>
<p class="eyebrow mt">Forwarding</p>
<p data-o="when" style="color:var(--body)"></p>
<p class="note">Your number stays at your phone company. You turn on call forwarding there, and you can turn it off any time. We walk you through it on your call.</p>
</div>
</div>
</div></section>
""" % dict(opts=opts)
    body = tool + """
<section class="band mist"><div class="wrap">
<p class="eyebrow">Keep your number</p>
<h2>Forward your calls. Do not move your number.</h2>
<p class="lede mt">Moving a number to a new company (porting) can take days and ties you to them. Forwarding takes minutes, and you stay in charge.</p>
<ol class="steps">
<li><div><h3>Keep your number where it is</h3><p>Your phone company, your bill, your number. Nothing moves.</p></div></li>
<li><div><h3>Pick when calls should forward</h3><p>Every call, only when nobody answers or the line is busy, or only nights and weekends.</p></div></li>
<li><div><h3>Turn on forwarding with your phone company</h3><p>Most phone companies let you do it in your account settings or with a short dial code. We walk you through yours on the call.</p></div></li>
<li><div><h3>Make a test call</h3><p>Call your own number from a cell phone and hear AVA pick up.</p></div></li>
<li><div><h3>Turn it off any time</h3><p>Switch forwarding off and your phones ring like before. Month to month. No contract.</p></div></li>
</ol>
</div></section>
<section class="band"><div class="wrap">
<p class="eyebrow">Kill the phone menu</p>
<h2>Callers just say what they need.</h2>
<p class="lede mt">No “press 1, press 2” phone menus. No hold music. AVA answers multiple callers at the same time and sends each call to the right person on your team, using the Live Transfer level you pick.</p>
%(levels)s
%(cta)s
</div></section>
%(audio)s
""" % dict(levels=LEVELS, cta=cta('p3_mid'), audio=audio_band('p3_hear', [AUDIO_ROWS[4], AUDIO_ROWS[0], AUDIO_ROWS[1]]))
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
                body, faqs, 'Phone menu replacement and call forwarding without porting',
                'An AI phone agent that replaces press-1 phone menus, answers multiple callers at once and routes calls with three Live Transfer levels.',
                extra_js=TREE_JS)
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
