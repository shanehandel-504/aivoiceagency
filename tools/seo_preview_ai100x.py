#!/usr/bin/env python3
"""ai100x side-door pages, Stage 4 (Dec 13 2026 brief), under /preview-seo/ (noindex, nofollow).
  /preview-seo/ai100x-5-second-lead-callback/      5-Second Consented Callback Timeline & Ad-Leak Calculator
  /preview-seo/ai100x-dealership-bdc-phone-room/   1-to-15 Rooftop & 4-Department Call Router Map
  /preview-seo/ai100x-google-lsa-missed-call-fix/  Google LSA Answer-Rate Rescue & Keep-Your-Number Overflow Guide
  /preview-seo/ai100x-facebook-lead-ads-callback/  Meta Lead-Form Contact-Rate Calculator
Same kit as tools/seo_preview.py (wave 1) recolored to the ai100x.ai palette, Wall Street Cobalt
(repo rulebook, DEC 12 EVENING STANDARDS): seven hard-split full-bleed bands, 0px blur, 48px tap targets,
a thumb bar under 768px, the 3-brand footer, one schema graph (the shared entity from
scripts/entity_schema.py + WebPage + Service + FAQPage) and every booking button to /book?brand=ai100x.
Calculators only do arithmetic on numbers the visitor types in. Boxes start empty; nothing on the page
states a result, saving or stat of ours.
Visible copy follows the Dec 13 word laws: "AI phone agent", "Live Transfer With a 10-Second Heads-Up",
AVA backs up staff, only say what we can do. tools/blackbox_guard.py must read 0/0 on the output.
Not in sitemap.xml, llms files or tools/stamp.py until Shane says "words ok" + go.
Usage: python3 tools/seo_preview_ai100x.py
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'scripts'))
import seo_preview as S  # noqa: E402
import entity_schema as E  # noqa: E402

ROOT = S.ROOT
BASE = 'https://aivoiceagency.ai'
BOOK = '/book?brand=ai100x'
TEL = 'tel:+14142408930'

# ------------------------------------------------------------------ theme: Wall Street Cobalt
CSS = S.CSS.replace(
    '/* theme-2027 local copy: AI Voice Agency = Porsche GT3 Vermilion */\n'
    ':root{--day:#F8F9FA;--white:#FFFFFF;--stone:#F2F2EE;--obs:#090A0D;--acc:#E63926;--sig:#16A34A;--ink:#090A0D;--body:#344054;--soft:#475467;--rule:#DCDCD5;--nrule:#2A2C35;--snow:#F8F9FA;--haze:#B4BAC6}',
    '/* theme-2027 local copy: ai100x.ai = Wall Street Cobalt */\n'
    ':root{--day:#F4F6FA;--white:#FFFFFF;--stone:#E8EEF7;--obs:#0A0D14;--acc:#0052FF;--sig:#16A34A;--ink:#0A0D14;--body:#344054;--soft:#475467;--rule:#D3DAE6;--nrule:#262C3A;--snow:#F4F6FA;--haze:#B6BFCF}')
assert '--acc:#0052FF' in CSS, 'palette swap failed: tools/seo_preview.py CSS root line changed'
CSS += r"""
/* ai100x stage 4 additions */
.b-obs{background:var(--obs);color:var(--snow)}
.b-obs .eyebrow,.b-obs .lede,.b-obs .note{color:var(--haze)}
.b-obs h2,.b-obs h3{color:var(--snow)}
.b-obs .rule{border-color:var(--nrule)}
.btn.inv{background:transparent;color:var(--snow);border-color:var(--snow)}
.btn.inv:hover{background:var(--snow);color:var(--ink)}
.b-obs a:focus-visible,.b-obs button:focus-visible,.b-obs input:focus-visible{outline-color:#FFFFFF}
.tool .out-empty{color:var(--soft);font-size:16px}
.tool-head h2{max-width:none;font-size:clamp(26px,3vw,38px)}
.tool-head p{margin-top:10px;color:var(--body);max-width:60ch}
.tool-wrap{margin-top:48px}
.tool-wrap .tool{margin-top:24px}
.fld input:focus{border-color:var(--acc)}
.btn.ghost{background:transparent;color:var(--ink);border:2px solid var(--rule);font-size:16px;min-height:48px;padding:8px 16px}
.btn.ghost:hover{border-color:var(--ink)}
.row2{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
/* timeline (band 2) */
.tl{list-style:none;margin:40px 0 0;padding:0;border-top:1px solid var(--nrule)}
.tl li{display:grid;grid-template-columns:96px minmax(0,1fr);gap:20px;padding:22px 0;border-bottom:1px solid var(--nrule);opacity:.55;transition:opacity .25s}
.tl li.on,.tl.idle li{opacity:1}
.tl .t{font-size:28px;font-weight:680;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums;color:var(--snow)}
.tl li.on .t{color:#FFFFFF}
.tl li.on{box-shadow:inset 4px 0 0 var(--acc);padding-left:16px}
.tl li.done-booked.on{box-shadow:inset 4px 0 0 var(--sig)}
.tl h3{font-size:20px}
.tl p{margin-top:6px;color:var(--haze);max-width:60ch}
.tl .tag{display:inline-block;margin-top:10px;font-size:14px;font-weight:600;color:var(--sig)}
/* router map (band 2, dealership) */
.rmap{margin-top:40px;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:0;border:1px solid var(--nrule)}
.rctl{padding:28px;border-right:1px solid var(--nrule)}
.rctl label,.rctl .lbl{display:block;font-size:15px;font-weight:600;color:var(--snow);margin-bottom:8px}
.rctl .grp{margin-top:24px}
.rctl input[type=range]{width:100%;height:48px;accent-color:#0052FF;background:transparent}
.rv{font-size:44px;font-weight:680;letter-spacing:-.04em;line-height:1;color:var(--snow);font-variant-numeric:tabular-nums}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{min-height:48px;padding:10px 14px;background:transparent;color:var(--snow);border:1px solid var(--haze);font:inherit;font-size:15px;font-weight:600;cursor:pointer;border-radius:0}
.chip[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:#FFFFFF}
.rout{padding:28px}
.roofs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.roof{border:1px solid var(--nrule);padding:8px 6px 10px;min-height:76px}
.roof .rn{font-size:13px;font-weight:600;color:var(--haze)}
.roof .dp{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;margin-top:8px}
.roof .dp i{display:block;height:14px;background:#1C2230}
.roof.off{opacity:.18}
.roof.hit{border-color:var(--acc)}
.roof .dp i.hit{background:var(--acc)}
.roof .dp i.hit.bk{background:var(--sig)}
.rkey{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:14px;font-size:13px;color:var(--haze)}
.rpath{margin-top:20px;border-top:1px solid var(--nrule);padding-top:16px;font-size:17px;color:var(--snow)}
.rpath ol{margin:8px 0 0;padding-left:22px}
.rpath li{padding:4px 0;color:var(--haze)}
.rpath li b{color:var(--snow)}
/* overflow flow (band 2, LSA) */
.flow{margin-top:40px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--nrule)}
.fs{padding:24px 20px;border-left:1px solid var(--nrule);min-height:170px}
.fs:first-child{border-left:0}
.fs .k{font-size:13px;font-weight:600;color:var(--haze)}
.fs h3{margin-top:10px;font-size:19px}
.fs p{margin-top:8px;font-size:15px;color:var(--haze)}
.fs.on{box-shadow:inset 0 4px 0 var(--acc)}
.fs.on.bk{box-shadow:inset 0 4px 0 var(--sig)}
.fs.skip{opacity:.35}
.sbar{position:fixed;left:0;right:0;bottom:0;z-index:20;display:none;grid-template-columns:1fr 1fr;gap:8px;padding:8px 12px calc(8px + env(safe-area-inset-bottom));background:var(--white);border-top:2px solid var(--ink)}
.sbar .btn{min-height:52px;font-size:16px;padding:8px 10px;width:auto}
@media (max-width:1023px){.rmap{grid-template-columns:minmax(0,1fr)}.rctl{border-right:0;border-bottom:1px solid var(--nrule)}.flow{grid-template-columns:repeat(2,minmax(0,1fr))}.fs:nth-child(3){border-left:0}.fs:nth-child(n+3){border-top:1px solid var(--nrule)}}
@media (max-width:767px){body{padding-bottom:76px}.sbar{display:grid}.tl li{grid-template-columns:64px minmax(0,1fr);gap:12px}.tl .t{font-size:22px}.rctl,.rout{padding:20px}.roofs{grid-template-columns:repeat(3,minmax(0,1fr))}.flow{grid-template-columns:minmax(0,1fr)}.fs{border-left:0;border-top:1px solid var(--nrule);min-height:0}.fs:first-child{border-top:0}.tool-wrap{margin-top:36px}}
@media (prefers-reduced-motion:reduce){.tl li{transition:none}}
"""

# ------------------------------------------------------------------ shared blocks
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
<div class="sub"><h3 style="font-size:26px;letter-spacing:-.02em">Live Transfer With a 10-Second Heads-Up</h3>
<p class="lede mt" style="font-size:18px">When a caller needs a person, AVA brings your team on the line. Your team hears a 10-second heads-up on who is calling and why, then the call connects. If nobody picks up, AVA comes back to the caller and takes the details.</p></div>
</div>"""

FOOT = """<footer class="foot"><div class="wrap">
<nav class="brands" aria-label="Our three brands">
<a href="https://aivoiceagency.ai/" style="--bc:#E63926"><b>AI Voice Agency</b><span>AI phone agents for any business</span></a>
<a href="https://aichauffeur.ai/" style="--bc:#C58B2B"><b>AI Chauffeur</b><span>The AI phone agent for limo and car services</span></a>
<a href="https://ai100x.ai/" style="--bc:#0052FF"><b>AI100X</b><span>100X Your Business With AI</span></a>
</nav>
<div class="footl"><span>AI Voice Agency · Kewaskum, Wisconsin · <a href="%(tel)s" data-event="tel_tap_footer">414-240-8930</a></span><span><a href="/pricing">Pricing</a> · <a href="%(book)s" data-event="book_click_footer">Book My Discovery Call</a></span></div>
<p class="small" style="margin-top:12px;color:var(--haze)">Discovery Calls: 1:00 PM – 7:00 PM CT.</p>
</div></footer>""" % dict(tel=TEL, book=BOOK)

# shared calculator engine: reads data-in boxes, writes data-out cells. Empty box = empty answer.
CALC_JS = r"""<script>
(function(){
  document.querySelectorAll('form[data-calc]').forEach(function(f){
    var kind=f.getAttribute('data-calc');
    function v(id){var e=f.querySelector('[name="'+id+'"]');if(!e)return NaN;var s=String(e.value).replace(/[^0-9.]/g,'');if(s==='')return NaN;var x=parseFloat(s);return isFinite(x)?x:NaN}
    function ok(){for(var i=0;i<arguments.length;i++){if(!(arguments[i]>=0))return false}return true}
    function usd(x){return isFinite(x)?'$'+Math.round(x).toLocaleString('en-US'):'—'}
    function num(x){return isFinite(x)?Math.round(x).toLocaleString('en-US'):'—'}
    function pct(x){return isFinite(x)?(Math.round(x*10)/10)+'%':'—'}
    function put(k,t){var e=f.querySelector('[data-o="'+k+'"]');if(e)e.textContent=t}
    function clear(){f.querySelectorAll('[data-o]').forEach(function(e){e.textContent='—'})}
    function run(){
      clear();
      if(kind==='leak'){
        var sp=v('spend'),ld=v('leads'),now=v('now'),fast=v('fast'),cl=v('close'),sale=v('sale');
        if(ok(sp,ld)&&ld>0){put('cpl',usd(sp/ld))}
        if(ok(sp,ld,now)&&ld>0){var un=ld*(1-Math.min(now,100)/100);put('unreached',num(un));put('unspent',usd(un*sp/ld))}
        if(ok(ld,now,fast)){var gain=ld*(Math.min(fast,100)-Math.min(now,100))/100;put('gain',num(gain));
          if(ok(cl,sale)){put('gainval',usd(gain*Math.min(cl,100)/100*sale))}}
      }
      if(kind==='lsa'){
        var c=v('calls'),a=v('answered'),cost=v('cost'),bk=v('book'),job=v('job');
        if(ok(c,a)&&c>0){a=Math.min(a,c);put('rate',pct(a/c*100));put('missed',num(c-a));
          if(ok(cost)){put('missedcost',usd((c-a)*cost))}
          if(ok(bk)){put('bookednow',num(a*Math.min(bk,100)/100));put('bookmiss',num((c-a)*Math.min(bk,100)/100));
            if(ok(job)){put('missval',usd((c-a)*Math.min(bk,100)/100*job))}}}
      }
      if(kind==='meta'){
        var s=v('spend'),l=v('leads'),r=v('reached'),b=v('book'),sl=v('sale'),tg=v('target');
        if(ok(s,l)&&l>0){put('cpl',usd(s/l))}
        if(ok(l,r)&&l>0){r=Math.min(r,l);put('crate',pct(r/l*100));put('unr',num(l-r));
          if(ok(s)){put('unrspend',usd((l-r)*s/l));if(r>0)put('cpr',usd(s/r))}
          if(ok(tg)){var more=Math.max(0,l*Math.min(tg,100)/100-r);put('more',num(more));
            if(ok(b,sl)){put('moreval',usd(more*Math.min(b,100)/100*sl))}}}
      }
      if(kind==='bdc'){
        var rf=v('roofs'),cd=v('perday'),ms=v('missed');
        if(ok(rf,cd)){put('week',num(rf*cd*7));if(ok(ms)){put('missweek',num(rf*cd*7*Math.min(ms,100)/100));put('missmonth',num(rf*cd*30*Math.min(ms,100)/100))}}
      }
    }
    f.addEventListener('input',run);
    f.addEventListener('submit',function(e){e.preventDefault();run()});
    var ex=f.querySelector('[data-example]');
    if(ex)ex.addEventListener('click',function(){var d=JSON.parse(ex.getAttribute('data-example'));Object.keys(d).forEach(function(k){var e=f.querySelector('[name="'+k+'"]');if(e)e.value=d[k]});run()});
    var rs=f.querySelector('[data-reset]');
    if(rs)rs.addEventListener('click',function(){f.querySelectorAll('input').forEach(function(e){e.value=''});run()});
    run();
  });
})();
</script>"""


def fld(name, label, hint=''):
    h = '<span class="hint">%s</span>' % hint if hint else ''
    return ('<div class="fld"><label for="f-%s">%s</label><input id="f-%s" name="%s" type="text" inputmode="decimal" '
            'autocomplete="off">%s</div>') % (name, label, name, name, h)


def tool(kind, head, lede, fields, rows, note, example):
    ins = ''.join(fld(*f) for f in fields)
    outs = ''.join('<div><dt>%s</dt><dd data-o="%s">—</dd></div>' % (t, k) for k, t in rows)
    return """<div class="tool-wrap" id="tool">
<div class="tool-head"><h2>%s</h2><p>%s</p></div>
<form class="tool" data-calc="%s" novalidate>
<div class="tool-in">%s
<div class="row2"><button type="button" class="btn ghost" data-example='%s'>Fill in example numbers</button><button type="button" class="btn ghost" data-reset>Clear</button></div></div>
<div class="tool-out" aria-live="polite"><dl class="res">%s</dl><p class="note">%s</p></div>
</form></div>""" % (head, lede, kind, ins, json.dumps(example), outs, note)


def graph(url, title, desc, service_name, service_desc, faqs, crumb):
    nodes = json.loads(json.dumps(E.graph_for('aivoiceagency.ai')))
    for n in nodes:  # Dec 13 word law: the handoff is named "Live Handoff" everywhere
        if 'knowsAbout' in n:
            n['knowsAbout'] = ['Live Transfer With a 10-Second Heads-Up' if '10-Second Heads-Up' in k else k for k in n['knowsAbout']]
    nodes += [
        {'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': title, 'description': desc, 'inLanguage': 'en-US',
         'isPartOf': {'@id': BASE + '/#website'}, 'about': {'@id': E.X_ID}, 'publisher': {'@id': E.AVA_ID},
         'breadcrumb': {'@id': url + '#breadcrumb'}},
        {'@type': 'BreadcrumbList', '@id': url + '#breadcrumb', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'AI100X', 'item': 'https://ai100x.ai/'},
            {'@type': 'ListItem', 'position': 2, 'name': crumb, 'item': url}]},
        {'@type': 'Service', '@id': url + '#service', 'name': service_name, 'description': service_desc,
         'serviceType': 'AI phone agent', 'url': url, 'areaServed': {'@type': 'Country', 'name': 'United States'},
         'provider': {'@id': E.AVA_ID}, 'brand': {'@id': E.X_ID},
         'offers': {'@type': 'Offer', 'price': '497', 'priceCurrency': 'USD',
                    'description': '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup scoped on your call.'}},
        {'@type': 'FAQPage', '@id': url + '#faq', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faqs]},
    ]
    return {'@context': 'https://schema.org', '@graph': nodes}


def page(slug, title, desc, h1, eyebrow, lede, top, obs, tint, white, faqs, service_name, service_desc, crumb, extra_js=''):
    """Seven bands: 1 Cool Ice hero + tool · 2 navy obsidian signature visual · 3 Platinum Mist how-to ·
    4 pure white offer + questions · 5 cobalt closer · 6 pure white $250 consultation bar · 7 obsidian 3-brand footer."""
    url = '%s/preview-seo/%s/' % (BASE, slug)
    ld = json.dumps(graph(url, title, desc, service_name, service_desc, faqs, crumb), ensure_ascii=False)
    assert '</' not in ld
    faq_html = ''.join('<details><summary>%s</summary><p>%s</p></details>' % (q, a) for q, a in faqs)
    ev = slug.replace('-', '_')
    return """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%(title)s</title>
<meta name="description" content="%(desc)s">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#F4F6FA">
<meta name="format-detection" content="telephone=no, address=no">
<meta property="og:type" content="website">
<meta property="og:site_name" content="AI100X">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s">
<link rel="preload" href="/fonts/geist-variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style id="theme-2027-local">%(css)s</style>
<script type="application/ld+json">%(ld)s</script>
</head>
<body>
<header class="nav"><div class="wrap"><a class="brand" href="https://ai100x.ai/">AI100X</a><nav class="navr" aria-label="Main"><a class="navl hide" href="/pricing">Pricing</a><a class="navl hide" href="%(book)s" data-event="book_click_nav">Book a Call</a><a class="btn pri sm" href="%(tel)s" data-event="tel_tap_nav">Call AVA Live</a></nav></div></header>
<main id="main">
<section class="hero b-day"><div class="wrap">
<p class="eyebrow">%(eyebrow)s</p>
<h1>%(h1)s</h1>
<p class="lede">%(lede)s</p>
<div class="offer"><b>$497/month + talk time</b><span>Month to month · Keep your existing phone number · One-time setup scoped on your call</span></div>
%(top)s
</div></section>
<section class="band b-obs"><div class="wrap">
%(obs)s
</div></section>
<section class="band b-stone"><div class="wrap">
%(tint)s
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
<div class="cta"><a class="btn pri" href="%(tel)s" data-event="tel_tap_%(ev)s_end">Call AVA Live — 414-240-8930</a><a class="btn sec" href="%(book)s" data-event="book_click_%(ev)s_end">Book My Discovery Call</a></div>
</div></section>
<section class="b-white consult"><div class="wrap">
<div><p class="eyebrow">Office AI</p><h2>$250 Pro AI Setup Consultation</h2><p class="lede">One working session to plan AI for your whole office: phones, lead callbacks, follow-up and dashboards. Calls run 1:00 PM – 7:00 PM CT.</p></div>
<a class="btn sec" href="%(book)s" data-event="book_click_%(ev)s_consult">Book My Consultation</a>
</div></section>
</main>
%(foot)s
<div class="sbar" role="navigation" aria-label="Quick actions"><a class="btn pri" href="%(tel)s" data-event="tel_tap_%(ev)s_bar">Call AVA Live</a><a class="btn sec" href="%(book)s" data-event="book_click_%(ev)s_bar">Book a Call</a></div>
%(calc_js)s
%(extra_js)s
</body>
</html>
""" % dict(title=title, desc=desc, css=CSS, ld=ld, eyebrow=eyebrow, h1=h1, lede=lede, top=top, obs=obs, tint=tint,
           white=white, offer=OFFER, faq=faq_html, ev=ev, book=BOOK, tel=TEL, foot=FOOT,
           calc_js=CALC_JS if 'data-calc' in top + obs + tint + white else '', extra_js=extra_js)


def cta(ev):
    return ('<div class="cta"><a class="btn pri" href="%s" data-event="tel_tap_%s">Call AVA Live — 414-240-8930</a>'
            '<a class="btn sec" href="%s" data-event="book_click_%s">Book My Discovery Call</a></div>') % (TEL, ev, BOOK, ev)


PRICE_FAQ = ('What does AVA cost?', '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call.')
HOURS_FAQ = ('When can I talk to someone about setup?', 'Book a Discovery Call any day between 1:00 PM and 7:00 PM CT. If you want a plan for your whole office, pick the $250 Pro AI Setup Consultation.')

# timeline player (band 2 on page a): steps light up one by one when the visitor presses play
TL_JS = r"""<script>
(function(){
  var tl=document.querySelector('.tl'),b=document.getElementById('tl-play');if(!tl||!b)return;
  var items=[].slice.call(tl.querySelectorAll('li')),t=null;
  var still=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function show(i){items.forEach(function(li,j){li.classList.toggle('on',j<=i)})}
  b.addEventListener('click',function(){
    clearInterval(t);tl.classList.remove('idle');
    if(still){show(items.length-1);return}
    var i=0;show(0);b.textContent='Playing…';
    t=setInterval(function(){i++;if(i>=items.length){clearInterval(t);b.textContent='Play it again';return}show(i)},900);
  });
})();
</script>"""


# ---------------------------------------------------------------- page a
def pa():
    slug = 'ai100x-5-second-lead-callback'
    top = tool('leak', 'Ad-Leak Calculator',
               'How many of your paid leads hear back from you? Type your own numbers. Every answer comes only from the boxes you fill in.',
               [('spend', 'Ad spend a month ($)'), ('leads', 'New leads a month'),
                ('now', '% of leads you reach by phone today'),
                ('fast', '% you think you would reach with a callback in seconds', 'Your own guess. Leave it empty if you are not sure.'),
                ('close', '% of reached leads that buy'), ('sale', 'Average sale ($)')],
               [('cpl', 'You pay per lead'), ('unreached', 'Leads you do not reach each month'),
                ('unspent', 'Ad dollars spent on leads you do not reach'), ('gain', 'More leads reached at your guess'),
                ('gainval', 'Sales those extra leads could be worth')],
               'Your numbers only. The page keeps nothing you type and sends it nowhere.',
               {'spend': '3000', 'leads': '120', 'now': '45', 'fast': '70', 'close': '20', 'sale': '900'})
    obs = """<p class="eyebrow">Consented callback timeline</p>
<h2 class="mt">From form sent to time booked, step by step.</h2>
<p class="lede mt">This is what happens when a lead fills out your form and checks the box that says, "Yes, call me." Press play to walk through it.</p>
<div class="row2"><button type="button" class="btn pri" id="tl-play">Play the timeline</button></div>
<ol class="tl idle">
<li><span class="t">0s</span><div><h3>The lead sends your form</h3><p>Name, phone number, what they need, and a checked box that says they want a call.</p></div></li>
<li><span class="t">1s</span><div><h3>AVA gets the lead</h3><p>The form details reach AVA, your AI phone agent, the moment the lead taps send.</p></div></li>
<li><span class="t">5s</span><div><h3>AVA calls the lead back</h3><p>"Hi, this is AVA with your company. You just asked us to call about your project." The lead is still holding the phone.</p></div></li>
<li><span class="t">1m</span><div><h3>AVA asks your questions</h3><p>What the job is, where it is, and when they are free. AVA answers common questions from your hours, service area and prices.</p></div></li>
<li class="done-booked"><span class="t">3m</span><div><h3>AVA books a time on your calendar</h3><p>The lead gets a text with the time. Want a person? AVA uses Live Transfer With a 10-Second Heads-Up to bring your team on the line.</p><span class="tag">Booked</span></div></li>
<li><span class="t">3m+</span><div><h3>Your team gets the summary</h3><p>Name, number, the job, and the booked time land on your screen and in a text, right after the call.</p></div></li>
</ol>"""
    tint = """<p class="eyebrow">How to set it up</p>
<h2 class="mt">Five steps to call every new lead in seconds.</h2>
<ol class="steps">
<li><div><h3>Add a call consent box to every form</h3><p>One plain line: "Yes, call or text me about my request." The lead checks it before sending.</p></div></li>
<li><div><h3>Send form leads straight to your callback line</h3><p>Web forms, ad forms and landing pages all point to one place, so no lead sits in an inbox.</p></div></li>
<li><div><h3>Write down what a good first call sounds like</h3><p>Who you are, why you are calling, and the three questions you always ask. We build AVA around it.</p></div></li>
<li><div><h3>Pick when your team takes over</h3><p>Big jobs, upset callers or VIPs can go to a person with Live Transfer With a 10-Second Heads-Up.</p></div></li>
<li><div><h3>Read the summary after each call</h3><p>Check what was booked, what was asked and which ad the lead came from. Then spend more on the ads that book.</p></div></li>
</ol>"""
    white = """<p class="eyebrow">What AVA does</p>
<h2 class="mt">AVA backs up your team on every new lead.</h2>
<div class="cols">
<div><h3>Calls back in seconds</h3><p>AVA calls each lead who asked for a call, any hour, while your team keeps working.</p></div>
<div><h3>Books the time</h3><p>AVA asks your questions and puts the job on your calendar.</p></div>
<div><h3>Brings in your team</h3><p>When a lead wants a person, your team gets a 10-second heads-up first.</p></div>
</div>
%s""" % cta('lead_callback_mid')
    faqs = [
        ('What is a 5-second lead callback?', 'When a lead fills out your form and asks for a call, AVA calls them back within seconds, while they are still on their phone. AVA asks your questions and books a time on your calendar.'),
        ('Who does AVA call?', 'AVA calls leads who checked the box on your form saying they want a call or text about their request.'),
        ('How does the Ad-Leak Calculator work?', 'You type in your ad spend, your lead count and how many leads you reach today. It divides and multiplies those numbers for you. It keeps nothing and sends nothing.'),
        ('Can a lead talk to a real person?', 'Yes. AVA uses Live Transfer With a 10-Second Heads-Up. Your team hears who is calling and why, then the call connects.'),
        PRICE_FAQ,
    ]
    return slug, page(slug,
                      '5-Second Lead Callback Timeline & Ad-Leak Calculator',
                      'See how a 5-second consented callback works, step by step. Use the free Ad-Leak Calculator to see how many paid leads you reach and what each one costs.',
                      'Call every new lead back in 5 seconds.', 'AI100X · Free tool · New lead callbacks',
                      'A lead who asks for a call wants it now. Use the calculator with your own numbers, then walk through how AVA, your AI phone agent, calls each lead back in seconds and books the time.',
                      top, obs, tint, white, faqs, '5-second consented lead callback',
                      'An AI phone agent that calls new form and ad leads back within seconds when they ask for a call, asks your questions and books a time on your calendar.',
                      '5-Second Lead Callback', extra_js=TL_JS)


# ---------------------------------------------------------------- page b
ROUTER_JS = r"""<script>
(function(){
  var box=document.getElementById('rmap');if(!box)return;
  var range=box.querySelector('#r-roofs'),rv=box.querySelector('.rv'),grid=box.querySelector('.roofs'),path=box.querySelector('.rpath');
  var store=box.querySelector('#r-store'),sv=box.querySelector('[data-store]');
  var DEPTS=['Sales','Service','Parts','Finance'];
  var ASK={
    sales:{d:0,t:'"Is the white pickup on your lot still for sale?"',s:['AVA asks which store, the vehicle and the best time to come in.','AVA books a test drive on that store’s sales calendar.','Want a person now? Live Transfer With a 10-Second Heads-Up to that store’s sales desk.'],bk:true},
    service:{d:1,t:'"I need an oil change this week."',s:['AVA asks which store, the year, make and model, and the mileage.','AVA books a service time on that store’s service calendar.','The service desk gets the details in a text right after the call.'],bk:true},
    parts:{d:2,t:'"Do you have brake pads for my truck?"',s:['AVA asks which store, the vehicle and the part.','AVA takes the order details for that store’s parts counter.','Want a person now? Live Transfer With a 10-Second Heads-Up to the parts counter.'],bk:false},
    finance:{d:3,t:'"What do I need to bring to sign?"',s:['AVA asks which store and the name on the deal.','AVA answers from your own checklist of what to bring.','Your finance team gets a text, or a Live Transfer With a 10-Second Heads-Up.'],bk:false}
  };
  var cur='service';
  function draw(){
    var n=+range.value,s=Math.min(+store.value,n);store.max=n;if(+store.value>n)store.value=n;
    rv.textContent=n;sv.textContent='Store '+s;box.querySelector('[data-desks]').textContent=(n*4)+' desks';
    var a=ASK[cur],h='';
    for(var i=1;i<=15;i++){
      var on=i<=n,hit=on&&i===s;
      h+='<div class="roof'+(on?'':' off')+(hit?' hit':'')+'" aria-hidden="true"><span class="rn">'+i+'</span><span class="dp">';
      for(var d=0;d<4;d++){h+='<i class="'+(hit&&d===a.d?'hit'+(a.bk?' bk':''):'')+'"></i>'}
      h+='</span></div>';
    }
    grid.innerHTML=h;
    path.innerHTML='<p>Caller: '+a.t+'</p><ol><li><b>AVA answers</b> in your group’s name, day or night.</li><li><b>Store '+s+' · '+DEPTS[a.d]+'</b> is the right desk.</li>'+a.s.map(function(x){return '<li>'+x+'</li>'}).join('')+'</ol>';
  }
  box.querySelectorAll('.chip').forEach(function(c){c.addEventListener('click',function(){cur=c.getAttribute('data-k');box.querySelectorAll('.chip').forEach(function(x){x.setAttribute('aria-pressed',x===c?'true':'false')});draw()})});
  range.addEventListener('input',draw);store.addEventListener('input',draw);draw();
})();
</script>"""


def pb():
    slug = 'ai100x-dealership-bdc-phone-room'
    top = tool('bdc', 'Group Call Counter',
               'How many calls does your whole group get, and how many ring out? Type your own numbers.',
               [('roofs', 'Rooftops (stores) in your group', '1 to 15, or more.'), ('perday', 'Calls a day at one store, all departments'),
                ('missed', '% of calls nobody picks up', 'Check your phone system report, or make your best guess.')],
               [('week', 'Calls a week across the group'), ('missweek', 'Calls a week nobody picks up'),
                ('missmonth', 'Calls a month nobody picks up')],
               'Your numbers only. Simple multiplication: stores × calls a day × days.',
               {'roofs': '6', 'perday': '120', 'missed': '15'})
    obs = """<p class="eyebrow">Call router map</p>
<h2 class="mt">One AI phone room for 1 to 15 stores and 4 departments.</h2>
<p class="lede mt">Slide to your number of stores. Pick the store the caller wants and what they are calling about. The map shows where AVA sends the call.</p>
<div class="rmap" id="rmap">
<div class="rctl">
<div><label for="r-roofs">Stores in your group</label><span class="rv">6</span><input id="r-roofs" type="range" min="1" max="15" value="6" aria-describedby="r-desks"><span class="note" id="r-desks">AVA routes to <span data-desks>24 desks</span>: 4 per store.</span></div>
<div class="grp"><label for="r-store">The caller wants <span data-store>Store 3</span></label><input id="r-store" type="range" min="1" max="6" value="3"></div>
<div class="grp"><span class="lbl" id="r-why">The caller is asking about</span><div class="chips" role="group" aria-labelledby="r-why">
<button type="button" class="chip" data-k="sales" aria-pressed="false">Sales</button><button type="button" class="chip" data-k="service" aria-pressed="true">Service</button><button type="button" class="chip" data-k="parts" aria-pressed="false">Parts</button><button type="button" class="chip" data-k="finance" aria-pressed="false">Finance</button></div></div>
</div>
<div class="rout"><div class="roofs"></div>
<div class="rkey"><span>Each square is a store. The 4 bars are Sales, Service, Parts and Finance.</span></div>
<div class="rpath" aria-live="polite"></div></div>
</div>"""
    tint = """<p class="eyebrow">How to set it up</p>
<h2 class="mt">Map your phone room before AVA answers a call.</h2>
<ol class="steps">
<li><div><h3>List every store and its main number</h3><p>You keep every number you have. Calls forward to AVA when your team is busy, after hours, or all the time. You pick.</p></div></li>
<li><div><h3>Name the 4 desks at each store</h3><p>Sales, Service, Parts and Finance. Add who answers each one and their hours.</p></div></li>
<li><div><h3>Choose what AVA books and what AVA passes on</h3><p>Test drives and service times can go on the calendar. Parts orders and finance questions can go to a person.</p></div></li>
<li><div><h3>Set how callers pick a store</h3><p>By the number they called, by the town they name, or by asking. AVA names the store closest to the town a caller gives from your own store list.</p></div></li>
<li><div><h3>Pick your dashboards</h3><p>One screen for the whole group, or one per store and department.</p></div></li>
</ol>"""
    white = """<p class="eyebrow">What AVA does</p>
<h2 class="mt">AVA backs up your BDC and your desks.</h2>
<div class="cols">
<div><h3>Answers many calls at once</h3><p>Busy Saturday or a holiday sale, every caller gets an answer.</p></div>
<div><h3>Books on the right calendar</h3><p>Test drives go to sales. Oil changes go to service. Each store keeps its own calendar.</p></div>
<div><h3>Hands off with a heads-up</h3><p>Your team hears who is calling and why, then the call connects.</p></div>
</div>
%s""" % cta('bdc_mid')
    faqs = [
        ('How many stores can one AI phone room cover?', 'AVA can answer for a single store or a group. The map on this page shows 1 to 15 stores with 4 departments each. Bigger groups are scoped on your call.'),
        ('Do we keep our phone numbers?', 'Yes. Every store keeps its number. Calls forward to AVA when you choose: when your team is busy, after hours, or all the time.'),
        ('Which departments can AVA answer for?', 'Sales, Service, Parts and Finance at each store. AVA asks what the caller needs and sends the call or the details to the right desk.'),
        ('Can AVA book service appointments?', 'Yes. AVA asks for the vehicle and the work needed, then books a time on that store’s service calendar and texts the caller.'),
        PRICE_FAQ,
    ]
    return slug, page(slug,
                      'Dealership BDC Phone Room: 15-Rooftop Call Router',
                      'Map how one AI phone room answers for 1 to 15 dealership stores across Sales, Service, Parts and Finance. Count your group’s calls with your own numbers.',
                      'One AI phone room for every store in your group.', 'AI100X · Free tool · Dealership groups',
                      'Sales, Service, Parts and Finance at every store, answered from one place. Count your calls with your own numbers, then use the router map to see where AVA, your AI phone agent, sends each caller.',
                      top, obs, tint, white, faqs, 'Multi-store dealership AI phone room',
                      'An AI phone agent that answers for 1 to 15 dealership stores, routes callers to Sales, Service, Parts or Finance at the right store and books test drives and service times.',
                      'Dealership BDC Phone Room', extra_js=ROUTER_JS)


# ---------------------------------------------------------------- page c
FLOW_JS = r"""<script>
(function(){
  var box=document.getElementById('flow');if(!box)return;
  var steps=[].slice.call(box.querySelectorAll('.fs')),out=document.getElementById('flow-say'),rings=document.getElementById('fl-rings'),rv=document.getElementById('fl-rv');
  var SAY={
    open:'Office open, team free: your team answers on ring 1 or 2. AVA stays in the background.',
    busy:'Office open, every line busy: the call forwards to AVA right away. AVA answers in your business name and books the job.',
    late:'After hours or weekends: the call forwards to AVA. AVA answers, books the job and texts you the details.'
  };
  var cur='busy';
  function draw(){
    rv.textContent=rings.value;
    var team=cur==='open';
    steps.forEach(function(s,i){
      s.classList.remove('on','skip','bk');
      if(i===1)s.classList.add(team?'on':'skip');
      else if(i===2)s.classList.add(team?'skip':'on');
      else s.classList.add('on');
      if(i===2&&!team)s.classList.add('bk');
    });
    var r=+rings.value;
    out.textContent=cur==='open'?('Office open: your phones ring '+r+' times. If nobody picks up after ring '+r+', the call forwards to AVA.'):SAY[cur];
  }
  box.querySelectorAll('.chip').forEach(function(c){c.addEventListener('click',function(){cur=c.getAttribute('data-k');box.querySelectorAll('.chip').forEach(function(x){x.setAttribute('aria-pressed',x===c?'true':'false')});draw()})});
  rings.addEventListener('input',draw);draw();
})();
</script>"""


def pc():
    slug = 'ai100x-google-lsa-missed-call-fix'
    top = tool('lsa', 'LSA Answer-Rate Check',
               'Your Local Services Ads account lists every lead call. Type in last month’s numbers to see your answer rate and what missed calls cost.',
               [('calls', 'LSA lead calls last month'), ('answered', 'Calls your team answered'),
                ('cost', 'Average cost per lead ($)'), ('book', '% of answered calls that book a job'), ('job', 'Average job ($)')],
               [('rate', 'Your answer rate'), ('missed', 'Lead calls missed'), ('missedcost', 'Paid for missed calls'),
                ('bookednow', 'Jobs booked from answered calls'), ('bookmiss', 'Jobs if missed calls booked at your rate'),
                ('missval', 'What those jobs could be worth')],
               'Your numbers only. It uses your own book rate for the missed calls too.',
               {'calls': '80', 'answered': '58', 'cost': '45', 'book': '40', 'job': '450'})
    obs = """<p class="eyebrow">Keep-your-number overflow</p>
<h2 class="mt">Your number rings your team first. AVA picks up the overflow.</h2>
<p class="lede mt">Pick a time of day and how many rings your team gets. The path shows where an LSA call goes.</p>
<div id="flow">
<div class="rctl" style="padding:0;border:0;margin-top:32px">
<div class="grp" style="margin-top:0"><span class="lbl" id="fl-when">When the call comes in</span><div class="chips" role="group" aria-labelledby="fl-when">
<button type="button" class="chip" data-k="open" aria-pressed="false">Office open</button><button type="button" class="chip" data-k="busy" aria-pressed="true">All lines busy</button><button type="button" class="chip" data-k="late" aria-pressed="false">Nights &amp; weekends</button></div></div>
<div class="grp"><label for="fl-rings">Rings before it forwards: <span id="fl-rv">4</span></label><input id="fl-rings" type="range" min="2" max="6" value="4"></div>
</div>
<div class="flow">
<div class="fs"><span class="k">Step 1</span><h3>LSA caller dials your number</h3><p>The same number on your ad. Nothing changes for the caller.</p></div>
<div class="fs"><span class="k">Step 2</span><h3>Your phones ring</h3><p>Your team answers like always.</p></div>
<div class="fs"><span class="k">Step 3</span><h3>AVA answers the overflow</h3><p>In your business name. AVA asks your questions and books the job.</p></div>
<div class="fs"><span class="k">Step 4</span><h3>You get the details</h3><p>Name, number, job and booked time, in a text right after the call.</p></div>
</div>
<p class="rpath" id="flow-say" aria-live="polite"></p>
</div>"""
    tint = """<p class="eyebrow">Keep-your-number guide</p>
<h2 class="mt">Set up overflow forwarding in an afternoon.</h2>
<ol class="steps">
<li><div><h3>Find your LSA lead calls</h3><p>Open your Local Services Ads account and look at last month’s leads. Count answered and missed calls.</p></div></li>
<li><div><h3>Keep the number on your ad</h3><p>You keep your number. Nothing moves to a new company. Forwarding happens behind it.</p></div></li>
<li><div><h3>Turn on "forward when busy" and "forward when not answered"</h3><p>Your phone company or phone app has both. Pick how many rings your team gets first.</p></div></li>
<li><div><h3>Add after-hours forwarding</h3><p>Nights, weekends and holidays go to AVA, so every LSA call gets an answer.</p></div></li>
<li><div><h3>Test it from a cell phone</h3><p>Call your number, let it ring out, and hear AVA answer in your business name.</p></div></li>
</ol>"""
    white = """<p class="eyebrow">What AVA does</p>
<h2 class="mt">AVA backs up your team on every paid call.</h2>
<div class="cols">
<div><h3>Answers missed and busy calls</h3><p>Each LSA lead call that your team cannot get to gets an answer.</p></div>
<div><h3>Books the job</h3><p>AVA asks your questions and puts the job on your calendar.</p></div>
<div><h3>Hands off with a heads-up</h3><p>Urgent jobs reach your team with a 10-second heads-up first.</p></div>
</div>
%s""" % cta('lsa_mid')
    faqs = [
        ('How do I see my LSA answer rate?', 'Your Local Services Ads account lists each lead call. Count the calls and the ones your team answered, then use the check on this page to get your answer rate.'),
        ('Do I have to change the number on my ad?', 'No. You keep your number. Your phones ring first, and calls forward to AVA only when your team is busy, does not pick up, or is closed.'),
        ('What does AVA say when it answers?', 'AVA answers in your business name, asks the questions you choose, and books the job on your calendar. You get the details in a text right after the call.'),
        ('Can urgent calls still reach my team?', 'Yes. AVA uses Live Transfer With a 10-Second Heads-Up, so your team hears who is calling and why before the call connects.'),
        PRICE_FAQ,
    ]
    return slug, page(slug,
                      'Google LSA Missed Calls: Answer-Rate Fix & Overflow',
                      'Check your Google Local Services Ads answer rate with your own numbers. Set up overflow forwarding, keep your number, and let AVA answer calls you miss.',
                      'Answer every Google LSA call you pay for.', 'AI100X · Free guide · Google Local Services Ads',
                      'Every LSA lead call costs you money, answered or not. Check your answer rate with your own numbers, then set up overflow so AVA, your AI phone agent, picks up when your team cannot.',
                      top, obs, tint, white, faqs, 'Google LSA missed-call overflow answering',
                      'An AI phone agent that answers Google Local Services Ads calls your team misses, on your existing number, and books the job on your calendar.',
                      'Google LSA Missed-Call Fix', extra_js=FLOW_JS)


# ---------------------------------------------------------------- page d
def pd():
    slug = 'ai100x-facebook-lead-ads-callback'
    top = tool('meta', 'Lead-Form Contact-Rate Calculator',
               'Facebook and Instagram lead forms bring names fast. How many do you actually reach by phone? Type your own numbers.',
               [('spend', 'Ad spend a month ($)'), ('leads', 'Lead-form leads a month'), ('reached', 'Leads you talked to by phone'),
                ('target', '% of leads you want to reach', 'Your own goal.'), ('book', '% of reached leads that book or buy'),
                ('sale', 'Average sale ($)')],
               [('cpl', 'Cost per lead'), ('crate', 'Your contact rate'), ('cpr', 'Cost per lead you reach'),
                ('unr', 'Leads you did not reach'), ('unrspend', 'Ad dollars on leads you did not reach'),
                ('more', 'More leads reached at your goal'), ('moreval', 'Sales those leads could be worth')],
               'Your numbers only. Nothing you type leaves this page.',
               {'spend': '2500', 'leads': '150', 'reached': '60', 'target': '75', 'book': '25', 'sale': '1200'})
    obs = """<p class="eyebrow">From lead form to phone call</p>
<h2 class="mt">The lead taps submit. AVA calls in seconds.</h2>
<p class="lede mt">Press play to see each step from a Facebook or Instagram lead form to a time on your calendar.</p>
<div class="row2"><button type="button" class="btn pri" id="tl-play">Play the steps</button></div>
<ol class="tl idle">
<li><span class="t">0s</span><div><h3>The lead taps submit</h3><p>Your form has their name and phone number filled in, plus a checked box that says they want a call.</p></div></li>
<li><span class="t">1s</span><div><h3>The lead reaches AVA</h3><p>Your lead form sends each new lead to AVA, your AI phone agent.</p></div></li>
<li><span class="t">5s</span><div><h3>AVA calls the lead</h3><p>"Hi, this is AVA with your company. You just asked about our offer on Facebook." The ad is still on their screen.</p></div></li>
<li><span class="t">1m</span><div><h3>AVA asks your questions</h3><p>The same questions your best salesperson asks, in plain words.</p></div></li>
<li class="done-booked"><span class="t">3m</span><div><h3>AVA books the time</h3><p>The lead gets a text. Want a person? Live Transfer With a 10-Second Heads-Up brings in your team.</p><span class="tag">Booked</span></div></li>
<li><span class="t">3m+</span><div><h3>Your team sees which ad it came from</h3><p>Every call summary shows the ad and the form, so you can spend more on what books.</p></div></li>
</ol>"""
    tint = """<p class="eyebrow">How to set up your lead form</p>
<h2 class="mt">Five changes that help you reach more leads.</h2>
<ol class="steps">
<li><div><h3>Ask for a phone number and fill it in</h3><p>Let the form fill in the number from the lead’s profile. Fewer typos, fewer wrong numbers.</p></div></li>
<li><div><h3>Add a call consent box</h3><p>"Yes, call or text me about my request." The lead checks it before submitting.</p></div></li>
<li><div><h3>Add one question that shows real interest</h3><p>Ask what they need or when they want it done. Leads who answer it are ready to talk.</p></div></li>
<li><div><h3>Say a call is coming on the thank-you screen</h3><p>"We will call you in a few seconds from our business line." Then they pick up.</p></div></li>
<li><div><h3>Send every lead to a callback right away</h3><p>Connect the form to your callback line, so no lead waits in a spreadsheet.</p></div></li>
</ol>"""
    white = """<p class="eyebrow">What AVA does</p>
<h2 class="mt">AVA backs up your sales team on every form lead.</h2>
<div class="cols">
<div><h3>Calls in seconds</h3><p>AVA calls each lead who asked for a call, nights and weekends too.</p></div>
<div><h3>Books the time</h3><p>AVA asks your questions and books on your calendar.</p></div>
<div><h3>Tags the ad</h3><p>Each summary shows which ad and form the lead came from.</p></div>
</div>
%s""" % cta('meta_mid')
    faqs = [
        ('What is a lead-form contact rate?', 'It is the share of lead-form leads you actually talk to by phone. Divide the leads you reached by all the leads you got. The calculator on this page does it for you.'),
        ('How fast does AVA call a Facebook lead?', 'Within seconds of the lead tapping submit, when they checked the box asking for a call. The ad is often still on their screen.'),
        ('Does this work with Instagram lead forms too?', 'Yes. Facebook and Instagram lead forms work the same way. Each lead who asks for a call gets one.'),
        ('Can a lead talk to a person instead?', 'Yes. AVA uses Live Transfer With a 10-Second Heads-Up, so your team hears who is calling and why before the call connects.'),
        PRICE_FAQ,
    ]
    return slug, page(slug,
                      'Facebook Lead Ads Callback: Contact-Rate Calculator',
                      'Find your Facebook and Instagram lead-form contact rate with your own numbers. See how AVA calls each lead back within seconds of submit and books a time.',
                      'Reach more of the leads you already paid for.', 'AI100X · Free tool · Facebook & Instagram lead forms',
                      'Lead forms are fast to fill out and easy to forget. Find your contact rate with your own numbers, then see how AVA, your AI phone agent, calls each lead within seconds and books the time.',
                      top, obs, tint, white, faqs, 'Facebook and Instagram lead-form callback',
                      'An AI phone agent that calls Facebook and Instagram lead-form leads within seconds when they ask for a call, asks your questions and books a time on your calendar.',
                      'Facebook Lead Ads Callback', extra_js=TL_JS)


if __name__ == '__main__':
    for fn in (pa, pb, pc, pd):
        slug, html = fn()
        t = re.search(r'<title>(.*?)</title>', html).group(1)
        m = re.search(r'<meta name="description" content="(.*?)">', html).group(1)
        assert len(t) < 60, (slug, 'title', len(t))
        assert 145 <= len(m) <= 155, (slug, 'desc', len(m))
        d = os.path.join(ROOT, 'preview-seo', slug)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n') as fh:
            fh.write(html)
        print(slug, 'title', len(t), 'desc', len(m))
