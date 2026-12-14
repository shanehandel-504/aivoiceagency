#!/usr/bin/env python3
"""Worker 11 owner calculators, Dec 14 2026 (Lane 2). Public, indexable tool pages:
  aivoiceagency.ai/tools/storm-weather-call-surge-readiness/   -> tools/storm-weather-call-surge-readiness/index.html
  ai100x.ai/tools/shop-speed-and-missed-call-leak-audit/       -> ai100x/tools/shop-speed-and-missed-call-leak-audit/index.html
The AI Chauffeur page is built in the aichauffeur repo by tools/seo_tools_w11_aic.py.

Same kit as the live /tools/<slug>/ pages (tools/seo_preview.py + tools/seo_preview_wave2.py) and, for
ai100x, the live ai100x side-door pages (tools/seo_preview_ai100x.py): seven hard-split bands, 0px blur,
the 3-brand footer, the Free Info Box, the half-ring audio rows. Data comes from /api/google-pro-suite
(weather / speed); with no key it answers from presets marked "Typical example", and the page script
(tools/w11_calc.js, inlined) carries the same presets if the endpoint cannot be reached.
Calculators only multiply the visitor's own numbers. No invented stats, prices or benchmarks.
After a build: python3 scripts/entity_schema.py (adds the ENTITY:GRAPH region; the pages are in the sitemaps).
Usage: python3 tools/seo_tools_w11.py
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import seo_preview as S  # noqa: E402
import seo_preview_wave2 as W  # noqa: E402

ROOT = S.ROOT
JS = open(os.path.join(HERE, 'w11_calc.js'), encoding='utf-8').read()
FIB_V = '20261213TAP'


def T(s, **kw):
    for k, v in kw.items():
        s = s.replace('[[%s]]' % k, v)
    assert '[[' not in s, re.findall(r'\[\[\w+\]\]', s)
    return s


# ------------------------------------------------------------------ shared page CSS (added to the kit)
EXTRA_CSS = r"""
/* w11 calculators */
.hero h1.w11h{font-size:clamp(34px,4.8vw,64px);max-width:22ch;line-height:1.02}
.answer{margin-top:26px;max-width:44em;font-size:19px;line-height:1.6;color:var(--body);text-wrap:pretty}
.w-tool{margin-top:48px;border:2px solid var(--ink);background:var(--white)}
.w-tool > h2{font-size:clamp(26px,3vw,38px);max-width:none;padding:28px 28px 0}
.w-tool > p.w-lede{padding:10px 28px 0;color:var(--body);max-width:62ch}
.w-grid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);margin-top:24px;border-top:1px solid var(--rule)}
.w-in{padding:28px;border-right:1px solid var(--rule)}
.w-out{padding:28px;display:grid;gap:16px;align-content:start;background:var(--day)}
.w-presets{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.w-presets button{min-height:48px;padding:10px 16px;border:1px solid var(--ink);background:transparent;color:var(--ink);font:inherit;font-size:16px;font-weight:600;cursor:pointer;border-radius:0}
.w-presets button[aria-pressed="true"]{background:var(--ink);color:#FFFFFF}
.w-row{display:flex;gap:8px;align-items:stretch}
.w-row input{flex:1;min-width:0}
.w-row .btn{min-height:52px;font-size:17px;padding:10px 18px;width:auto}
.w-msg{min-height:1.4em;margin-top:8px;font-size:15px;color:var(--ink);font-weight:600}
.w-card{background:var(--white);border:1px solid var(--ink);padding:20px;min-width:0}
.w-card[aria-busy="true"]{opacity:.6}
.w-k{font-size:13px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--soft)}
.w-big{margin-top:8px;font-size:clamp(34px,4vw,52px);font-weight:680;letter-spacing:-.04em;line-height:1;font-variant-numeric:tabular-nums}
.w-sub{margin-top:8px;font-size:16px;color:var(--body)}
.w-ex{display:inline-block;margin-bottom:10px;padding:2px 8px;border:1px solid var(--ink);font-size:13px;font-weight:650;letter-spacing:.04em}
.w-dl{margin:14px 0 0;border-top:1px solid var(--rule)}
.w-dl div{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid var(--rule);font-size:16px}
.w-dl dt{color:var(--soft)}
.w-dl dt{flex:1 1 auto;min-width:0}
.w-dl dd{margin:0;flex:0 1 auto;max-width:62%;font-weight:650;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:break-word}
.w-note{margin-top:10px;font-size:14px;line-height:1.5;color:var(--soft)}
.w-verdict{margin-top:12px;font-size:18px;font-weight:650;line-height:1.35}
.w-meter{display:grid;gap:10px;margin-top:14px}
.w-meter .row{display:grid;grid-template-columns:130px minmax(0,1fr) auto;gap:12px;align-items:center;font-size:15px}
.w-meter .track{height:16px;background:var(--stone);border:1px solid var(--rule)}
.w-meter .fill{height:100%;width:0;background:var(--ink);transition:width .25s}
.w-meter .fill.a{background:var(--acc)}
.w-checks{display:grid;gap:8px;margin-top:12px}
.w-checks label{display:flex;gap:12px;align-items:flex-start;min-height:48px;padding:10px 12px;border:1px solid var(--rule);background:var(--white);font-size:16px;line-height:1.4;cursor:pointer}
.w-checks input{width:22px;height:22px;margin:0;flex:none;accent-color:var(--ink)}
.w-cmp{width:100%;margin-top:40px;border-collapse:collapse;background:var(--white);border:2px solid var(--ink);font-size:16px}
.w-cmp th,.w-cmp td{padding:16px 18px;text-align:left;vertical-align:top;border-bottom:1px solid var(--rule);border-left:1px solid var(--rule)}
.w-cmp thead th{background:var(--ink);color:#FFFFFF;font-size:16px;line-height:1.3}
.w-cmp thead th.us{background:var(--acc);color:#FFFFFF}
.w-cmp tbody th{font-weight:650;color:var(--ink);width:22%}
.w-cmp td{color:var(--body)}
.w-cmp td.us{color:var(--ink);font-weight:600}
.pb{position:relative}
.pb .hr{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke:var(--acc);stroke-width:3;stroke-linecap:round;stroke-dasharray:69 138;opacity:0;transform-origin:50% 50%}
.call.wait .hr{opacity:1;animation:w11spin .4s linear infinite}
@keyframes w11spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.call.wait .hr{animation:none}}
@media (max-width:1023px){.w-grid{grid-template-columns:minmax(0,1fr)}.w-in{border-right:0;border-bottom:1px solid var(--rule)}}
@media (max-width:767px){.w-tool > h2{padding:20px 20px 0}.w-tool > p.w-lede{padding:8px 20px 0}.w-in,.w-out{padding:20px}.answer{font-size:17px}
 .w-meter .row{grid-template-columns:96px minmax(0,1fr) auto}
 .w-cmp,.w-cmp thead,.w-cmp tbody,.w-cmp tr,.w-cmp th,.w-cmp td{display:block;width:100%}
 .w-cmp thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
 .w-cmp tr{border-bottom:2px solid var(--ink)}
 .w-cmp tbody th{background:var(--ink);color:#FFFFFF;border-left:0;width:100%}
 .w-cmp td{border-left:0;display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:12px}
 .w-cmp td::before{content:attr(data-label);font-weight:650;color:var(--ink)}
 .w-row{flex-direction:column}.w-row .btn{width:100%}}
"""

HR = '<svg class="hr" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="22"/></svg>'


def audio_band(ev, rows, base=''):
    """The kit's audio rows plus the 0.4s half-ring loader (spins while a recording loads)."""
    items = ''.join(
        '<li><button type="button" class="call" aria-pressed="false" data-src="%s/audio/samples/v4/%s.m4a">%s<span><span class="n">%s</span><span class="d">%s</span></span><span class="tm"></span></button><div class="bar"><i></i></div></li>'
        % (base, f, S.PLAY.replace('</span>', HR + '</span>', 1), n, d) for f, n, d in rows)
    return ('<div class="two" id="hear"><div><p class="eyebrow">Listen</p><h2 class="mt">Hear what your phone can sound like.</h2><p class="lede">Recorded calls. Press play.</p>'
            '<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_%s">Call AVA Live — 414-240-8930</a></div></div>'
            '<ul class="calls">%s</ul></div>') % (ev, items)


def cmp_table(us, rows):
    heads = [us, 'Hiring night staff', 'A basic do-it-yourself bot']
    th = ''.join('<th scope="col"%s>%s</th>' % (' class="us"' if i == 0 else '', h) for i, h in enumerate(heads))
    body = ''
    for r in rows:
        body += '<tr><th scope="row">%s</th>%s</tr>' % (r[0], ''.join(
            '<td data-label="%s"%s>%s</td>' % (heads[i], ' class="us"' if i == 0 else '', c) for i, c in enumerate(r[1:])))
    return '<table class="w-cmp"><thead><tr><th scope="col">What it does</th>%s</tr></thead><tbody>%s</tbody></table>' % (th, body)


def ld_graph(base, url, title, desc, app_name, app_desc, faqs, crumb, org_id):
    return {'@context': 'https://schema.org', '@graph': [
        {'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': title, 'description': desc, 'inLanguage': 'en-US',
         'isPartOf': {'@id': base + '/#website'}, 'about': {'@id': org_id}, 'breadcrumb': {'@id': url + '#breadcrumb'},
         'mainEntity': {'@id': url + '#app'}},
        {'@type': 'BreadcrumbList', '@id': url + '#breadcrumb', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': crumb[0], 'item': base + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': crumb[1], 'item': url}]},
        {'@type': 'WebApplication', '@id': url + '#app', 'name': app_name, 'description': app_desc, 'url': url,
         'applicationCategory': 'BusinessApplication', 'operatingSystem': 'Any (web browser)', 'browserRequirements': 'Requires JavaScript',
         'isAccessibleForFree': True, 'inLanguage': 'en-US', 'provider': {'@id': org_id}, 'publisher': {'@id': org_id},
         'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'}},
        {'@type': 'FAQPage', '@id': url + '#faq', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faqs]},
    ]}


def head(title, desc, url, site, theme, font, icon, css, ld):
    return T("""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>[[title]]</title>
<meta name="description" content="[[desc]]">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="[[url]]">
<meta name="theme-color" content="[[theme]]">
<meta name="format-detection" content="telephone=no, address=no">
<meta property="og:type" content="website">
<meta property="og:url" content="[[url]]">
<meta property="og:site_name" content="[[site]]">
<meta property="og:title" content="[[title]]">
<meta property="og:description" content="[[desc]]">
<link rel="preload" href="[[font]]" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="[[icon]]" type="image/svg+xml">
<style id="theme-2027-local">[[css]]</style>
<script type="application/ld+json">[[ld]]</script>
</head>
<body>
""", title=title, desc=desc, url=url, site=site, theme=theme, font=font, icon=icon, css=css,
             ld=json.dumps(ld, ensure_ascii=False).replace('</', '<\\/'))


def faq_html(faqs):
    return ''.join('<details><summary>%s</summary><p>%s</p></details>' % (q, a) for q, a in faqs)


def cfg(d):
    return '<script type="application/json" id="w11-cfg">%s</script>' % json.dumps(d)


# ================================================================== aivoiceagency.ai · storm call surge
def storm():
    slug = 'storm-weather-call-surge-readiness'
    url = 'https://aivoiceagency.ai/tools/%s/' % slug
    ev = 'storm_surge'
    book = '/book?brand=ava'
    whale = book + '&utm_term=whale-2-4'
    title = 'Storm Call-Surge Readiness Calculator for HVAC, Plumbing & Roofing'
    desc = 'Free live freeze, heatwave and storm call-surge calculator. See the weather now, then use your own numbers to see how many calls could ring at once in a 2-hour rush.'
    h1 = 'Live Freeze, Heatwave &amp; Storm Call-Surge Readiness Calculator for HVAC, Plumbing &amp; Roofing'
    answer = ('When a hard freeze, a heat wave or a big storm hits, many people in town need help at the same time. Pipes burst, '
              'furnaces stop, air conditioners quit and roofs leak, so your phone rings far more than normal. This free calculator '
              'uses your own numbers to show how many calls could ring at once during a two-hour rush and how many people you have '
              'to answer them. Tap a city to see the weather right now and any active weather alerts. Then type your normal calls '
              'per hour, how many people answer, how long a call takes and the surge you expect. When calls outnumber your people, '
              'the extra callers hear a busy signal or voicemail and often call the next company. AVA, your AI phone agent, can '
              'answer many storm callers at the same time, check that each one is inside your service area, and send urgent jobs '
              'to your team.')
    faqs = [
        ('How does the call-surge calculator work?', 'Type your normal calls per hour, how many people answer, how many minutes a call takes and the surge you expect. The calculator multiplies only your numbers to show the calls in a 2-hour rush, how many ring at the same time and how many your team can pick up.'),
        ('Where does the weather come from?', 'Tap a city or type one of the cities shown. The weather box shows the temperature, wind, rain or snow and any active weather alerts, and it names its source inside the box.'),
        ('What does AVA do when a storm hits?', 'AVA answers many storm callers at the same time, checks that each address is inside your service area, and sends urgent jobs to your team with Level 2 · Live Transfer With a 10-Second Heads-Up. If nobody answers, AVA comes back to the caller.'),
        ('Do I keep my phone number?', 'Yes. You keep your number and forward it to us. There is no contract. It is month to month.'),
        ('What does AVA cost?', '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call.'),
    ]
    presets = ''.join('<button type="button" data-preset="%s" aria-pressed="false">%s</button>' % (k, n) for k, n in
                      [('milwaukee', 'Milwaukee'), ('madison', 'Madison'), ('green-bay', 'Green Bay'), ('chicago', 'Chicago'), ('phoenix', 'Phoenix')])

    def fld(i, label, v, hint=''):
        return '<div class="fld"><label for="%s">%s</label><input id="%s" type="text" inputmode="decimal" autocomplete="off" value="%s">%s</div>' % (
            i, label, i, v, '<span class="hint">%s</span>' % hint if hint else '')
    tool = T("""
<div class="w-tool" id="tool">
<h2>Check the weather. Then check your phones.</h2>
<p class="w-lede">Example numbers are filled in. Type your own. Every answer below comes only from the boxes you fill in.</p>
<div class="w-grid">
<div class="w-in">
<form id="w-city" novalidate><label class="fldl" for="w-city-in" style="display:block;font-size:15px;font-weight:600;margin-bottom:6px">Your city</label>
<div class="w-row fld" style="margin:0"><input id="w-city-in" type="text" autocomplete="address-level2" enterkeyhint="search"><button class="btn pri" type="submit" data-event="weather_check_[[ev]]">Check Weather</button></div>
<p class="w-msg" id="w-city-msg" aria-live="polite"></p>
<div class="w-presets" role="group" aria-label="Cities">[[presets]]</div></form>
<div id="w-calc" style="margin-top:28px">
[[f1]][[f2]][[f3]][[f4]][[f5]]
</div>
</div>
<div class="w-out" aria-live="polite">
<div class="w-card" id="w-wx" aria-busy="true"><p class="w-k">Weather right now</p><p class="w-sub">Loading the weather…</p></div>
<div class="w-card" id="w-surge">
<p class="w-k">Your 2-hour rush</p>
<p class="w-big" data-o="rush">—</p><p class="w-sub">calls in two hours at the surge you typed</p>
<div class="w-meter"><div class="row"><span>Ringing at once</span><div class="track"><div class="fill a" data-bar="once"></div></div><b data-o="once">—</b></div>
<div class="row"><span>People who answer</span><div class="track"><div class="fill" data-bar="people"></div></div><b data-o="people">—</b></div></div>
<dl class="w-dl"><div><dt>Calls your team can pick up in those 2 hours</dt><dd data-o="can">—</dd></div><div><dt>Calls nobody can pick up</dt><dd data-o="miss">—</dd></div></dl>
<p class="w-verdict" data-o="verdict"></p>
<p class="w-note">From your numbers only. The page keeps nothing you type.</p>
</div>
</div>
</div>
</div>""", ev=ev, presets=presets,
             f1=fld('s-calls', 'Calls an hour on a normal busy day', '6'),
             f2=fld('s-people', 'People who answer the phone', '2'),
             f3=fld('s-surge', 'Storm surge you expect (times normal)', '4', 'Your own guess. 3 means three times your normal calls.'),
             f4=fld('s-mins', 'Minutes a call takes', '6'),
             f5=fld('s-loc', 'Locations or shops you answer for', '1', 'Five or more? Your Discovery Call link is set for a bigger team.'))

    S.MAPS[slug] = ''
    rows = [('Answers when the storm calls pile up', 'Answers many storm callers at the same time', 'One call per person on shift', 'Answers, then reads the script you wrote'),
            ('Checks the address is in your service area', 'Yes, on every call', 'Yes, if they look it up', 'Only if you build that step'),
            ('Gets urgent jobs to your team', 'Level 2 · Live Transfer With a 10-Second Heads-Up', 'Calls the on-call tech', 'Takes a message'),
            ('Nights and weekends', 'Every hour, every day', 'The shifts you schedule and pay for', 'Every hour, as you set it up'),
            ('Set up and tested', 'Built around how your business runs and stress-tested before launch', 'Hiring and training on the job', 'You build it and test it yourself'),
            ('What you pay', '$497/month + talk time', 'Wages for every shift you cover', 'Your time to build and fix it')]
    obs = T("""<section class="band b-obs" style="background:var(--obs);color:var(--snow)"><div class="wrap">
<p class="eyebrow" style="color:var(--haze)">What AVA does in a storm</p>
<h2 class="mt" style="color:var(--snow)">AVA answers the rush, checks the address and gets urgent jobs to your team.</h2>
<div class="cols" style="border-top-color:var(--snow)">
<div><h3 style="color:var(--snow)">Many callers at once</h3><p style="color:var(--haze)">AVA can answer many storm callers at the same time, in your company name.</p></div>
<div><h3 style="color:var(--snow)">Inside your service area</h3><p style="color:var(--haze)">AVA checks each address against your service area before it books, so your trucks go where you work.</p></div>
<div><h3 style="color:var(--snow)">Urgent jobs to your team</h3><p style="color:var(--haze)">Level 2 · Live Transfer With a 10-Second Heads-Up. Your on-call tech hears who is calling and why before the call connects. If nobody answers, AVA comes back to the caller.</p></div>
</div>
<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_[[ev]]_obs">Call AVA Live — 414-240-8930</a><a class="btn sec" style="color:var(--snow);border-color:var(--snow)" href="[[whale]]" data-whale data-event="book_click_[[ev]]_obs">Book My AVA Discovery Call</a></div>
</div></section>""", ev=ev, whale=whale)
    stone = T("""<section class="band b-stone"><div class="wrap">
[[audio]]
<div class="split">
<p class="eyebrow">Compare</p>
<h2 class="mt">Three ways to cover the storm rush.</h2>
<p class="lede mt">What each one does when the phones light up. No made-up prices: you know your own wages and your own time.</p>
[[table]]
</div>
</div></section>""", audio=audio_band(ev + '_hear', [S.AUDIO_ROWS[0], S.AUDIO_ROWS[1], S.AUDIO_ROWS[4]]),
              table=cmp_table('AVA at $497/month + talk time', rows))
    fib = W.fib_block(['missed', 'cover', 'greeting', 'forward'], 'Free answers for your phones.',
                      'Search plain-English answers or run another calculator with your own numbers. No login, nothing to buy.', band=False)
    white = T("""<section class="band b-white"><div class="wrap">
[[fib]]
[[offer]]
<div class="split" id="questions">
<p class="eyebrow">Questions</p>
<h2 class="mt">Owners ask us this.</h2>
<div class="faq">[[faq]]</div>
</div>
</div></section>""", fib=fib, offer=S.OFFER, faq=faq_html(faqs))
    close = T("""<section class="band b-acc close"><div class="wrap">
<h2>Hear AVA answer a call right now.</h2>
<p class="line">$497/month + talk time. Month to month. Keep your existing phone number.</p>
<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_[[ev]]_end">Call AVA Live — 414-240-8930</a><a class="btn sec" href="[[whale]]" data-whale data-event="book_click_[[ev]]_end">Book My AVA Discovery Call</a></div>
</div></section>
<section class="b-white consult"><div class="wrap">
<div><p class="eyebrow">Office AI</p><h2>$250 Pro AI Setup Consultation</h2><p class="lede">One working session to plan AI for your whole office: phones, follow-up and dashboards.</p></div>
<a class="btn sec" href="[[whale]]" data-whale data-event="book_click_[[ev]]_consult">Book My Consultation</a>
</div></section>""", ev=ev, whale=whale)
    ld = ld_graph('https://aivoiceagency.ai', url, title, desc, 'Storm Call-Surge Readiness Calculator',
                  'Free calculator for HVAC, plumbing and roofing owners: live weather and alerts for a city, then the owner’s own numbers show how many calls could ring at once in a 2-hour rush.',
                  faqs, ('AI Voice Agency', 'Storm Call-Surge Readiness Calculator'), 'https://aivoiceagency.ai/#organization')
    html = head(title, desc, url, 'AI Voice Agency', '#F8F9FA', '/fonts/geist-variable.woff2', '/favicon.svg', S.CSS + EXTRA_CSS, ld)
    html += PAIR + '\n'
    html += ('<header class="nav"><div class="wrap"><a class="brand" href="/">AI Voice Agency</a><nav class="navr" aria-label="Main"><a class="navl hide" href="/pricing">Pricing</a>'
             '<a class="navl hide" href="%s" data-whale data-event="book_click_nav">Book a Call</a><a class="btn pri sm" href="tel:+14142408930" data-event="tel_tap_nav">Call AVA Live</a></nav></div></header>\n') % whale
    html += T("""<main id="main">
<section class="hero b-day"><div class="wrap">
<p class="eyebrow">Free calculator · HVAC, plumbing &amp; roofing</p>
<h1 class="w11h">[[h1]]</h1>
<p class="answer">[[answer]]</p>
<div class="offer"><b>$497/month + talk time</b><span>Month to month · Keep your existing phone number · One-time setup scoped on your call</span></div>
[[tool]]
</div></section>
[[obs]]
[[stone]]
[[white]]
[[close]]
</main>
""", h1=h1, answer=answer, tool=tool, obs=obs, stone=stone, white=white, close=close)
    html += S.FOOT.replace('href="/book?brand=ava"', 'href="%s" data-whale' % whale) + '\n'
    html += S.AUDIO_JS + '\n'
    html += cfg({'kind': 'storm', 'api': '/api/google-pro-suite', 'book': book}) + '\n'
    html += '<script src="/assets/js/google-attribution-kit.js" defer></script>\n'
    html += '<script src="/assets/js/free-info-box.js?v=%s" defer></script>\n' % FIB_V
    html += '<script>\n' + JS + '</script>\n</body>\n</html>\n'
    return 'tools/%s/index.html' % slug, html


PAIR = '<style id="pair">section.band{position:relative}section.band:not(:first-of-type)::before,footer.foot::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#E63926 0% 50%,#C58B2B 50% 100%)}footer.foot{position:relative}.b-acc{background:#E63926}.b-acc::before{display:none}</style>'


# ================================================================== ai100x.ai · speed + phone leak
def x_chrome():
    s = open(os.path.join(ROOT, 'ai100x', '5-second-lead-callback', 'index.html'), encoding='utf-8').read()
    css = s.split('<style id="theme-2027-local">')[1].split('</style>')[0]
    return css


def leak():
    slug = 'shop-speed-and-missed-call-leak-audit'
    url = 'https://ai100x.ai/tools/%s/' % slug
    ev = 'ai100x_speed_leak'
    book = 'https://aivoiceagency.ai/book?brand=ai100x'
    whale = book + '&utm_term=whale-2-4'
    title = 'Website Mobile Speed, Google Maps & Phone-Leak Scorecard'
    desc = 'Free scorecard for owners: check your website’s phone speed (LCP and INP), tick a Google Maps checklist, and see your own missed-call and lead leak math.'
    h1 = 'Website Mobile Speed, Google Maps &amp; Phone-Leak Scorecard'
    answer = ('Most new customers find you on a phone. They tap your ad or your Google Maps listing, wait for your website to load, '
              'then call or fill out a form. Every slow page, missed call and slow callback leaks a customer you already paid to '
              'reach. This free scorecard checks three things. First, type your website to see how fast it loads on a phone, in '
              'plain words: how long until the main picture or headline shows (LCP) and how fast the page reacts to a tap (INP). '
              'Second, tick the Google Maps checklist for your listing. Third, type your own monthly ad leads, calls and the share '
              'you miss to see your leak each month and each year. AVA, your AI phone agent, calls web and ad leads who asked for a '
              'call back in about 5 seconds and sends each caller to the right branch with Live Transfer.')
    faqs = [
        ('What do LCP and INP mean?', 'LCP is how long the biggest picture or headline takes to show on a phone. INP is how fast the page reacts when someone taps. This scorecard marks an LCP of 2.5 seconds or less and an INP of 200 milliseconds or less as fast.'),
        ('Where do the speed numbers come from?', 'The speed box shows phone numbers for the site you type and names its source inside the box. When the box says Typical example, the numbers are an example and not your site.'),
        ('What is a 5-second callback?', 'A new form or ad lead gets a call in about 5 seconds, while they are still looking at your page. Only leads who ticked a box asking for the call. The agent says up front that it is an automated AI phone agent.'),
        ('Can a caller reach the right branch?', 'Yes. Callers say what they need and reach the right store and the right team with Live Transfer. With Level 2 · Live Transfer With a 10-Second Heads-Up, your team hears who is calling and why before the call connects.'),
        ('What does it cost?', '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call.'),
    ]

    def fld(i, label, v, hint=''):
        return '<div class="fld"><label for="%s">%s</label><input id="%s" type="text" inputmode="decimal" autocomplete="off" value="%s">%s</div>' % (
            i, label, i, v, '<span class="hint">%s</span>' % hint if hint else '')
    checks = ['Your Google Maps listing shows the phone number you answer', 'Your hours on Google Maps match your real hours',
              'Calls from your listing ring a line someone answers every time', 'Your website link on the listing opens your fastest page',
              'Your listing names the services and towns you cover']
    chk = ''.join('<label><input type="checkbox">%s</label>' % c for c in checks)
    tool = T("""
<div class="w-tool" id="tool">
<h2>Score your speed, your listing and your phone leak.</h2>
<p class="w-lede">Example numbers are filled in. Type your own. The leak math comes only from the boxes you fill in.</p>
<div class="w-grid">
<div class="w-in">
<form id="w-site" novalidate><label for="w-site-in" style="display:block;font-size:15px;font-weight:600;margin-bottom:6px">Your company website</label>
<div class="w-row fld" style="margin:0"><input id="w-site-in" type="text" inputmode="url" autocomplete="url" enterkeyhint="go" placeholder="yourshop.com"><button class="btn pri" type="submit" data-event="speed_check_[[ev]]">Check Speed</button></div>
<p class="w-msg" id="w-site-msg" aria-live="polite"></p>
<div class="w-presets" role="group" aria-label="Example"><button type="button" data-preset="example" aria-pressed="false">Show a typical example</button></div></form>
<fieldset id="w-gmap" style="border:0;margin:28px 0 0;padding:0"><legend style="font-size:15px;font-weight:600;padding:0">Google Maps checklist: tick what is true today</legend><div class="w-checks">[[chk]]</div></fieldset>
<div id="w-leak" style="margin-top:28px">
[[f1]][[f2]][[f3]][[f4]][[f5]][[f6]][[f7]]
</div>
</div>
<div class="w-out" aria-live="polite">
<div class="w-card" id="w-speed" aria-busy="true"><p class="w-k">Phone speed</p><p class="w-sub">Loading…</p></div>
<div class="w-card"><p class="w-k">Google Maps checklist</p><p class="w-big" data-o="g-score">—</p><p class="w-sub">boxes ticked. Every box you leave empty is a place a caller can slip away.</p></div>
<div class="w-card" id="w-leakout">
<p class="w-k">Your phone and lead leak</p>
<p class="w-big" data-o="m-tot">—</p><p class="w-sub">calls and leads a month that do not reach a person fast</p>
<dl class="w-dl"><div><dt>Missed calls a month</dt><dd data-o="m-calls">—</dd></div><div><dt>Leads not called back fast a month</dt><dd data-o="m-leads">—</dd></div>
<div><dt>Leaks a year</dt><dd data-o="m-year">—</dd></div><div><dt>What those leaks could be worth a month, at your numbers</dt><dd data-o="m-val">—</dd></div></dl>
<p class="w-note">From your numbers only. The page keeps nothing you type.</p>
</div>
</div>
</div>
</div>""", ev=ev, chk=chk,
             f1=fld('l-leads', 'New ad and web leads a month', '120'),
             f2=fld('l-slow', '% of leads not called back within 5 minutes', '50', 'Your own guess.'),
             f3=fld('l-calls', 'Phone calls a month', '400'),
             f4=fld('l-miss', '% of calls nobody answers', '20'),
             f5=fld('l-buy', '% of reached callers and leads who buy', '25'),
             f6=fld('l-sale', 'Average sale ($)', '600'),
             f7=fld('l-loc', 'Locations', '3', 'Five or more? Your Discovery Call link is set for a bigger group.'))
    rows = [('Calls back new web and ad leads', 'In about 5 seconds, for leads who asked for a call', 'When someone is free to dial', 'Sends a text or email you wrote'),
            ('Sends callers to the right branch', 'Live Transfer to the right store and the right team', 'Transfers by hand from a list', 'Press-1, press-2 menus you set up'),
            ('Answers every location’s line', 'One shared company brain answers every location', 'One person per line per shift', 'One bot per line, set up one by one'),
            ('Sets appointments', 'Books times on your calendar', 'Yes, during their shift', 'Only if you connect a calendar yourself'),
            ('Set up and tested', 'Stress-tested before launch and ready for call spikes', 'Hiring and training on the job', 'You build it and test it yourself'),
            ('What you pay', '$497/month + talk time', 'Wages for every shift you cover', 'Your time to build and fix it')]
    css = x_chrome() + EXTRA_CSS
    ld = ld_graph('https://ai100x.ai', url, title, desc, 'Website Mobile Speed, Google Maps & Phone-Leak Scorecard',
                  'Free scorecard: phone speed of an owner’s website (LCP and INP), a Google Maps listing checklist, and the owner’s own missed-call and lead leak math.',
                  faqs, ('AI100X', 'Speed & Phone-Leak Scorecard'), 'https://ai100x.ai/#org')
    icon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' fill='%230052FF'/%3E%3C/svg%3E"
    html = head(title, desc, url, 'AI100X', '#F4F6FA', '/preview-unified/fonts/geist-variable.woff2', icon, css, ld)
    html += ('<header class="nav"><div class="wrap"><a class="brand" href="https://ai100x.ai/">AI100X</a><nav class="navr" aria-label="Main"><a class="navl hide" href="https://ai100x.ai/#price">Pricing</a>'
             '<a class="navl hide" href="%s" data-whale data-event="book_click_nav">Book a Call</a><a class="btn pri sm" href="tel:+14142408930" data-event="tel_tap_nav">Call AVA Live</a></nav></div></header>\n') % whale
    audio = audio_band(ev + '_hear', [S.AUDIO_ROWS[0], S.AUDIO_ROWS[1], S.AUDIO_ROWS[3]], base='https://aivoiceagency.ai')
    fib = W.fib_block(['speed', 'script', 'missed', 'appt'], 'Free business answers and calculators.',
                      'Run the numbers on your own leads, calls and coverage. Plain answers, no login, nothing to buy.', band=False)
    html += T("""<main id="main">
<section class="hero b-day"><div class="wrap">
<p class="eyebrow">AI100X · Free tool · Speed and phone leaks</p>
<h1 class="w11h">[[h1]]</h1>
<p class="answer">[[answer]]</p>
<div class="offer"><b>$497/month + talk time</b><span>Month to month · Keep your existing phone number · One-time setup scoped on your call</span></div>
[[tool]]
</div></section>
<section class="band b-obs"><div class="wrap">
<p class="eyebrow">What AVA does with your leads</p>
<h2 class="mt">Every lead who asks for a call gets one in about 5 seconds.</h2>
<div class="cols rule" style="border-top-color:var(--snow)">
<div><h3>5-second callbacks</h3><p style="color:var(--haze)">A new form or ad lead gets a call in about 5 seconds, while they are still looking at your page. Only leads who ticked a box asking for the call.</p></div>
<div><h3>The right branch</h3><p style="color:var(--haze)">Callers say what they need and reach the right store and the right team with Live Transfer. No phone menus.</p></div>
<div><h3>Times on your calendar</h3><p style="color:var(--haze)">AVA books times on your calendar and passes ready callers to your team.</p></div>
</div>
<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_[[ev]]_obs">Call AVA Live — 414-240-8930</a><a class="btn inv" href="[[whale]]" data-whale data-event="book_click_[[ev]]_obs">Book My Discovery Call</a></div>
</div></section>
<section class="band b-stone"><div class="wrap">
[[audio]]
<div class="split">
<p class="eyebrow">Compare</p>
<h2 class="mt">Three ways to stop the leak.</h2>
<p class="lede mt">What each one does with your calls and leads. No made-up prices: you know your own wages and your own time.</p>
[[table]]
</div>
</div></section>
<section class="band b-white"><div class="wrap">
[[fib]]
[[offer]]
<div class="split" id="questions">
<p class="eyebrow">Questions</p>
<h2 class="mt">Owners ask us this.</h2>
<div class="faq">[[faq]]</div>
</div>
</div></section>
<section class="band b-acc close"><div class="wrap">
<h2>Hear AVA answer a call right now.</h2>
<p class="line">$497/month + talk time. Month to month. Keep your existing phone number.</p>
<div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_[[ev]]_end">Call AVA Live — 414-240-8930</a><a class="btn sec" href="[[whale]]" data-whale data-event="book_click_[[ev]]_end">Book My Discovery Call</a></div>
</div></section>
<section class="b-white consult"><div class="wrap">
<div><p class="eyebrow">Office AI</p><h2>$250 Pro AI Setup Consultation</h2><p class="lede">One working session to plan AI for your whole office: phones, lead callbacks, follow-up and dashboards.</p></div>
<a class="btn sec" href="[[whale]]" data-whale data-event="book_click_[[ev]]_consult">Book My Consultation</a>
</div></section>
</main>
<footer class="foot"><div class="wrap">
<nav class="brands" aria-label="Our three brands">
<a href="https://aivoiceagency.ai/" style="--bc:#E63926"><b>AI Voice Agency</b><span>AI phone agents for any business</span></a>
<a href="https://aichauffeur.ai/" style="--bc:#C58B2B"><b>AI Chauffeur</b><span>The AI phone agent for limo and car services</span></a>
<a href="https://ai100x.ai/" style="--bc:#0052FF"><b>AI100X</b><span>100X Your Business With AI</span></a>
</nav>
<div class="footl"><span>AI Voice Agency · Kewaskum, Wisconsin · <a href="tel:+14142408930" data-event="tel_tap_footer">414-240-8930</a></span><span><a href="https://ai100x.ai/#price">Pricing</a> · <a href="[[whale]]" data-whale data-event="book_click_footer">Book My Discovery Call</a></span></div>
</div></footer>
<div class="sbar" role="navigation" aria-label="Quick actions"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_[[ev]]_bar">Call AVA Live</a><a class="btn sec" href="[[whale]]" data-whale data-event="book_click_[[ev]]_bar">Book a Call</a></div>
""", h1=h1, answer=answer, tool=tool, ev=ev, whale=whale, audio=audio,
              table=cmp_table('AVA at $497/month + talk time', rows), fib=fib, offer=S.OFFER.replace('href="/', 'href="https://aivoiceagency.ai/'), faq=faq_html(faqs))
    html += S.AUDIO_JS + '\n'
    html += cfg({'kind': 'leak', 'api': 'https://aivoiceagency.ai/api/google-pro-suite', 'book': book}) + '\n'
    html += '<script src="https://aivoiceagency.ai/assets/js/google-attribution-kit.js" defer></script>\n'
    html += '<script src="/preview-unified/free-info-box.js?v=%s" defer></script>\n' % FIB_V
    html += '<script>\n' + JS + '</script>\n</body>\n</html>\n'
    return 'ai100x/tools/%s/index.html' % slug, html


def keep_entity(path, html):
    """Keep an ENTITY:GRAPH region that scripts/entity_schema.py already wrote on a rebuild."""
    p = os.path.join(ROOT, path)
    if os.path.exists(p):
        old = open(p, encoding='utf-8').read()
        m = re.search(r'<!-- ENTITY:GRAPH -->[\s\S]*?<!-- /ENTITY:GRAPH -->\n?', old)
        if m:
            html = html.replace('</head>', m.group(0) + '</head>', 1)
    return html


def main():
    for fn in (storm, leak):
        path, html = fn()
        html = keep_entity(path, html)
        d = os.path.join(ROOT, os.path.dirname(path))
        os.makedirs(d, exist_ok=True)
        open(os.path.join(ROOT, path), 'w', encoding='utf-8').write(html)
        t = html.split('<title>')[1].split('</title>')[0]
        m = html.split('<meta name="description" content="')[1].split('"')[0]
        print(path, 'title', len(t), 'desc', len(m), 'bytes', len(html))


if __name__ == '__main__':
    main()
