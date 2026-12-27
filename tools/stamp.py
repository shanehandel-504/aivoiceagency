#!/usr/bin/env python3
"""THE BRIDGE stamp — injects global nav / breadcrumbs / footer / call bar
into every indexable page between BRIDGE:* markers. Build-time only, never
deployed (tools/ is in .vercelignore). Re-runnable: if markers exist the
block between them is replaced; legacy nav/footer/mobile-cta blocks are
replaced once on first stamp. Run from repo root:  python tools/stamp.py
"""
import re, sys, io, os, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def git_ver():
    """Short git hash → the cache-busting ?v= token (Run 1.6). 'dev' if git absent."""
    try:
        return subprocess.check_output(['git', 'rev-parse', '--short', 'HEAD'],
                                       cwd=ROOT, stderr=subprocess.DEVNULL).decode().strip()
    except Exception:
        return 'dev'


VER = git_ver()

# CACHE ARMOR (Run 1.6): version-stamp every first-party CSS/JS/JSON/audio URL in an
# href/src attribute with ?v=<hash>. Matches ANY root-relative first-party path (so
# root-level bundles /styles.css and /site.js are covered, not just /assets|css|js/...).
# (?<![\w-]) skips data-src / data-href; /(?!/) skips protocol-relative //cdn URLs;
# external http(s):// and data: URIs never start with a single /; fonts (.woff2) are
# intentionally excluded (filename-immutable). Re-runnable: an existing ?v is replaced.
ASSET_RE = re.compile(
    r'(?<![\w-])((?:href|src)=")(/(?!/)[^"?\s]+\.(?:css|js|json|mp3|wav|ogg|m4a))(?:\?v=[^"]*)?(")')


def version_stamp(c):
    return ASSET_RE.sub(lambda m: m.group(1) + m.group(2) + '?v=' + VER + m.group(3), c)


# __ASSET_V is read by backstage.js so JS-level fetches (e.g. /data/calls.json) bust too.
HEAD = '''<!-- BRIDGE:HEAD -->
<script>window.__ASSET_V='%s';(function(){try{var t=localStorage.getItem('bs-theme');if(t==='light'){document.documentElement.setAttribute('data-theme','light');var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content','#F4F6FA')}}catch(e){}})()</script>
<link rel="stylesheet" href="/assets/bridge.css">
<script src="/js/bridge.js" defer></script>
<!-- /BRIDGE:HEAD -->''' % VER

# Demo pill (RUN 3) rides its own shared stylesheet, added to <head> on hub pages only.
PILL_CSS = '<link rel="stylesheet" href="/css/demo-pill.css">'


# WAVE 1 · theme-2027 (Dec 13 2026, from the Drive "GLOBAL SUBPAGE CONVERSION PLAN").
# Pages listed here load the 2027 token file plus the subpage bridge layer LAST in
# BRIDGE:HEAD, carry data-theme="light" data-t27="wave1" on <html>, and get the shared
# single-brand link footer. One revert of this list (and a
# stamp run) puts every page back. URLs, titles, metas, JSON-LD and body copy are not touched.
THEME27_CSS = ('<link rel="stylesheet" href="/css/theme-2027.css">\n'
               '<link rel="stylesheet" href="/css/theme-2027-sub.css">')
WAVE1 = {
    'pricing/index.html', 'book/index.html', 'home-services/index.html',
    'plumber-answering-service/index.html', 'hvac-answering-service/index.html',
    'electrician-answering-service/index.html', '24-hour-answering-service/index.html',
    'medical-practices/index.html', 'professional-services/index.html', 'hospitality/index.html',
    'ground-transportation/index.html', 'overview.html',
    'milwaukee/index.html', 'madison/index.html', 'green-bay/index.html',
    'waukesha/index.html', 'west-bend/index.html',
    'milwaukee-hvac/index.html', 'milwaukee-plumbing/index.html', 'milwaukee-electrical/index.html',
    'milwaukee-dental/index.html', 'milwaukee-roofing/index.html',
    'answers/index.html', 'wisconsin-limo/index.html',
    # Dec 17 2026 Stage 2 lane 2: the last old-look BRIDGE pages joined the 2027 skin.
    'sms-policy.html', 'methodology.html', 'terms.html', 'backstage/index.html',
    'guides/furnace-short-cycling.html', 'guides/ac-running-but-not-cooling.html',
}
HTML_TAG_RE = re.compile(r'<html\b[^>]*>')


def html_tag(c, page):
    """Wave pages open as <html lang="en" data-theme="light" data-t27="wave1">; every
    other page keeps (or gets back) a plain <html lang="en">."""
    tag = '<html lang="en" data-theme="light" data-t27="wave1">' if page['f'] in WAVE1 else '<html lang="en">'
    m = HTML_TAG_RE.search(c)
    if not m or m.group(0) == tag:
        return c
    if page['f'] not in WAVE1 and 'data-t27' not in m.group(0):
        return c   # never rewrite a non-wave page's own <html> attributes
    return c[:m.start()] + tag + c[m.end():]


def head_block(page):
    """BRIDGE:HEAD, plus the demo-pill stylesheet on hub pages that carry a pill, plus the
    theme-2027 pair (last, so it wins) on WAVE1 pages."""
    extra = []
    if page.get('pill'):
        extra.append(PILL_CSS)
    if page['f'] in WAVE1:
        extra.append(THEME27_CSS)
    if not extra:
        return HEAD
    return HEAD.replace('<!-- /BRIDGE:HEAD -->', '\n'.join(extra) + '\n<!-- /BRIDGE:HEAD -->')


# Dec 18 2026 (3-site subpage skin sweep): the old MENU pill, the dropdown menu and the
# $497 top drawer are gone. Every stamped subpage gets the 2027 homepage header: a
# borderless white bar that slides away on scroll down (bridge.js #h27). The offer now
# shows once per page in the OFFER27 band above the footer.
NAV = '''<!-- BRIDGE:NAV -->
<header class="h27" id="h27" role="banner"><div class="h27-w">
<a class="h27-l" href="/" aria-label="AI Voice Agency home"><span class="h27-mark">AI VOICE AGENCY</span><span class="h27-live"><span class="h27-dot" aria-hidden="true"></span>LIVE 24/7</span></a>
<div class="h27-r"><a class="h27-tel" href="tel:+14142408930" data-event="tel_tap_nav" aria-label="Call (414) 240-8930">(414) 240-8930</a><a class="h27-bk" href="/book?brand=ava" data-event="book_click_nav">Book Call <span aria-hidden="true">&rarr;</span></a></div>
</div></header>
<!-- /BRIDGE:NAV -->'''

# Dec 22 2026 (BOX-021, Shane): single-brand footers. The 3-card brand band (BRAND3) and the two
# cross-site links in this footer are gone, so a visitor stays on the site they landed on. One
# quiet plain-text line, no links, is the last thing in the footer. /book carries its own footer.
FAMILY = '    <p class="fam">Platform family: <span style="display:inline-block">aivoiceagency.ai · aichauffeur.ai · ai100x.ai</span></p>'
FOOTER = '''<!-- BRIDGE:FOOTER -->
<footer class="bfoot">
  <div class="bfoot-wrap">
    <div class="bfoot-grid">
      <div class="bfoot-brand">
        <span class="bmark"><span class="bdot" aria-hidden="true"></span>AI VOICE AGENCY</span>
        <span class="bfoot-built">100% Done-For-You · Serving All 50 U.S. States</span>
      </div>
      <details class="bfoot-col" open>
        <summary>Verticals</summary>
        <div class="bfoot-items">
          <a href="/home-services">AI phone agent for home services</a>
          <a href="/medical-practices">AI phone agent for medical practices</a>
          <a href="/professional-services">AI phone agent for professional services</a>
          <a href="/hospitality">AI phone agent for hospitality &amp; events</a>
          <a href="/ground-transportation">AI phone agent for transportation</a>
        </div>
      </details>
      <details class="bfoot-col" open>
        <summary>Regional Service Hubs</summary>
        <div class="bfoot-items">
          <a href="/milwaukee">Milwaukee AI Phone Agent</a>
          <a href="/madison">Madison</a>
          <a href="/green-bay">Green Bay</a>
          <a href="/waukesha">Waukesha</a>
          <a href="/west-bend">West Bend</a>
          <a href="/wisconsin-limo">Wisconsin Limo</a>
        </div>
      </details>
      <details class="bfoot-col" open>
        <summary>By city &amp; trade</summary>
        <div class="bfoot-items">
          <span class="bfoot-sub">By trade</span>
          <a href="/plumber-answering-service">Plumber answering service</a>
          <a href="/hvac-answering-service">HVAC answering service</a>
          <a href="/electrician-answering-service">Electrician answering service</a>
          <a href="/24-hour-answering-service">24-hour answering service</a>
          <span class="bfoot-sub">Milwaukee</span>
          <a href="/milwaukee-hvac">HVAC answering</a>
          <a href="/milwaukee-plumbing">Plumbing answering</a>
          <a href="/milwaukee-electrical">Electrical answering</a>
          <a href="/milwaukee-dental">Dental answering</a>
          <a href="/milwaukee-roofing">Roofing answering</a>
          <span class="bfoot-sub">Madison</span>
          <a href="/madison-hvac">HVAC answering</a>
          <a href="/madison-plumbing">Plumbing answering</a>
          <a href="/madison-electrical">Electrical answering</a>
          <a href="/madison-dental">Dental answering</a>
          <a href="/madison-roofing">Roofing answering</a>
          <span class="bfoot-sub">West Bend</span>
          <a href="/west-bend-hvac">HVAC answering</a>
          <a href="/west-bend-plumbing">Plumbing answering</a>
          <a href="/west-bend-electrical">Electrical answering</a>
          <a href="/west-bend-dental">Dental answering</a>
          <a href="/west-bend-roofing">Roofing answering</a>
        </div>
      </details>
      <details class="bfoot-col" open>
        <summary>Insights</summary>
        <div class="bfoot-items">
          <a href="/blog">The AVA blog</a>
          <a href="/lsa">3AM. Google was listening</a>
          <a href="/answers/servicetitan-after-hours-ai-phone-agent/">ServiceTitan after-hours answering</a>
          <a href="/answers/jobber-missed-call-ai-phone-agent/">Jobber missed-call answering</a>
          <a href="/blog/wisconsin-limo-crush">The Wisconsin limo call crush</a>
          <a href="/answers/housecall-pro-ai-phone-agent/">Housecall Pro phone answering</a>
          <a href="/home-services">Home services answering</a>
          <a href="/guides/furnace-short-cycling.html">Furnace short cycling</a>
          <a href="/guides/ac-running-but-not-cooling.html">AC running but not cooling</a>
          <a href="/videos">Videos</a>
          <a href="/live">Call AVA live</a>
          <a href="/watch">Watch AVA book a job</a>
          <a href="/backstage">Backstage: one call, start to finish</a>
          <a href="/answers/ai-phone-agent-cost-for-small-business/">AI phone agent cost for small business</a>
          <a href="/answers/done-for-you-ai-phone-agent-for-plumbers-hvac-electricians/">AI phone agent for plumbers, HVAC &amp; electricians</a>
        </div>
      </details>
      <details class="bfoot-col" open>
        <summary>Company</summary>
        <div class="bfoot-items">
          <a href="/overview">Overview</a>
          <a href="/pricing">Pricing</a>
          <a href="/deck">Interactive deck</a>
          <a href="/roi">ROI Calculator</a>
          <a href="/methodology.html">Methodology</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms.html">Terms</a>
          <a href="/sms-policy.html">SMS Policy</a>
        </div>
      </details>
    </div>
    <div class="bfoot-action">
      <a class="bf-tel" href="tel:+14142408930" data-event="tel_tap_footer">Call AVA Live — 414-240-8930</a>
      <a class="bf-book" href="/book?brand=ava" data-event="book_click_footer">Book My AVA Discovery Call</a>
    </div>
    <p class="bfoot-nap">AI Voice Agency &middot; Kewaskum, Wisconsin &middot; <a href="tel:+14142408930" data-event="tel_tap_footer_nap">414-240-8930</a></p>
    <p class="bfoot-legal">AVA is an AI assistant. &copy; 2026 AI Voice Agency.</p>
    <p class="bfoot-legal bfoot-tm"><span translate="no">Google Maps</span>™ and <span translate="no">Google Calendar</span>™ are trademarks of Google LLC.</p>
''' + FAMILY + '''
  </div>
</footer>
<!-- /BRIDGE:FOOTER -->'''

# Dec 18 2026: one locked offer band per subpage, right above the footer.
# Dec 21 2026 (BOX-001): the $250 planning-session strip left the band (client-only add-on
# now, one FAQ answer on /pricing).
# /pricing and /book carry the full offer in their own body, so they skip it.
# Dec 25 2026 (v11.1, Override 8): one big price card per priced page, marked data-ava-price-card="1".
# tools/one-price-card.mjs holds the same block (O27_NEW) and tools/shane-overrides-guard.mjs counts it.
OFFER27 = '''<section class="o27" id="price-card" aria-label="AVA price" data-ava-price-card="1"><div class="o27-c">
<p class="o27-k">Put It on Your Phones</p>
<p class="o27-h">$497/month + talk time</p>
<ul class="o27-l"><li>100% Done-For-You</li><li>Month to month</li><li>Keep your existing phone number</li><li>One-time setup scoped on your call</li><li>Basic Dashboard included free</li><li>Office &amp; Executive Dashboards Custom build · scoped on your call</li></ul>
<p class="o27-p">One shared AI brain runs your phones. Specialist plug-ins handle each job. Talk time works like your electric or water bill. You pay for what you use. More talk time means more calls answered. More calls answered means more work captured.</p>
<p class="o27-p">We build it. We test it. We run it. Your AI phone agent picks up 24/7 and books the job.</p>
<div class="o27-b"><a class="o27-go" href="/book?brand=ava" data-event="book_click_offer27">Book Your Discovery Call</a><a class="o27-tel" href="tel:+14142408930" data-event="tel_tap_offer27">Call Live &mdash; (414) 240-8930</a></div>
</div></section>'''
NO_OFFER = {'pricing/index.html', 'book/index.html'}
FOOTER27 = FOOTER
FOOTER27_OFFER = FOOTER.replace('<!-- BRIDGE:FOOTER -->\n', '<!-- BRIDGE:FOOTER -->\n' + OFFER27 + '\n', 1)


# BOX-021 (Shane, Dec 22 2026): the booking page has one job, so its footer is two short
# lines. No other site, no link lists. Every link stays on this site.
FOOTER_BOOK = '''<!-- BRIDGE:FOOTER -->
<footer class="bfoot bfoot-book">
  <p><span class="nb">AI Voice Agency &middot; Kewaskum, Wisconsin &middot;</span> <a href="tel:+14142408930" data-event="tel_tap_footer_nap">(414) 240-8930</a></p>
  <p><a href="/privacy">Privacy</a> &middot; <a href="/terms.html">Terms</a> &middot; <a href="/sms-policy.html">SMS Policy</a></p>
</footer>
<!-- /BRIDGE:FOOTER -->'''


def footer_block(page):
    if page['f'] == 'book/index.html':
        return FOOTER_BOOK
    if page['f'] not in WAVE1:
        return FOOTER
    return FOOTER27 if page['f'] in NO_OFFER else FOOTER27_OFFER

# Dec 18 2026: the sticky twin-button phone bar is retired (the 2027 header carries the
# phone and Book Call). The region keeps only the desktop in-browser call helper.
CALLBAR = '''<!-- BRIDGE:CALLBAR -->
<script src="/js/desktop-call.js" defer></script>
<!-- /BRIDGE:CALLBAR -->'''


# Demo pill (RUN 3) config: trade preselected in the homepage theater + the sample-call
# result line + the anchor key (per-template insertion point, see PILL_ANCHORS).
# href (Dec 26 2026): where the pill goes. Default is the homepage recorded-call capsule.
# /overview/ points at its own recorded call so the result line and the call always match.
def P(trade, result, when, anchor, href='/#hear'):
    return dict(trade=trade, result=result, when=when, anchor=anchor, href=href)


# (label, href-or-None). Last item is the current page, rendered unlinked — unless it
# carries an href: the city-trade pages' trade crumb links up to its national page.
V = [('Verticals', None)]
W = [('Wisconsin', None)]
PAGES = [
    dict(f='index.html',                                   kind='home2027',  trail=None),   # Dec 11 2026 swap root: the 2027 homepage keeps its own head and header; only the footer and the cache token are stamped
    dict(f='book/index.html',                              kind='book',      trail=[('Book', None)], jsonld=True, pill=None),   # Oct 1 rev c: no pill on the booking page (one job per page)
    dict(f='home-services/index.html',                     kind='circulant', trail=V+[('Home Services', None)], pill=P('plumbing', 'JOB BOOKED', 'TMRW 7:00 AM', 'circ')),
    dict(f='medical-practices/index.html',                 kind='circulant', trail=V+[('Medical Practices', None)], pill=P('dental', 'VISIT BOOKED', 'TODAY 2:30 PM', 'circ')),
    dict(f='professional-services/index.html',             kind='circulant', trail=V+[('Professional Services', None)], pill=P('plumbing', 'JOB BOOKED', 'TMRW 7:00 AM', 'circ')),
    dict(f='hospitality/index.html',                       kind='circulant', trail=V+[('Hospitality', None)], pill=P('plumbing', 'JOB BOOKED', 'TMRW 7:00 AM', 'circ')),
    dict(f='ground-transportation/index.html',             kind='circulant', trail=V+[('Transportation', None)], pill=P('black-car', 'SENT TO DISPATCH', 'TMRW 4:30 AM', 'circ')),
    dict(f='milwaukee/index.html',                         kind='circulant', trail=W+[('Milwaukee', None)]),
    dict(f='madison/index.html',                           kind='circulant', trail=W+[('Madison', None)]),
    dict(f='green-bay/index.html',                         kind='circulant', trail=W+[('Green Bay', None)]),
    dict(f='west-bend/index.html',                         kind='circulant', trail=W+[('West Bend', None)]),
    dict(f='waukesha/index.html',                          kind='circulant', trail=W+[('Waukesha', None)]),
    dict(f='wisconsin-limo/index.html',                    kind='circulant', trail=W+[('Wisconsin Limo', None)]),
    dict(f='plumber-answering-service/index.html',         kind='circulant', trail=V+[('Plumber Answering Service', None)]),
    dict(f='hvac-answering-service/index.html',            kind='circulant', trail=V+[('HVAC Answering Service', None)]),
    dict(f='electrician-answering-service/index.html',     kind='circulant', trail=V+[('Electrician Answering Service', None)]),
    dict(f='roofing-answering-service/index.html',         kind='circulant', trail=V+[('Roofing Answering Service', None)]),
    dict(f='24-hour-answering-service/index.html',         kind='circulant', trail=V+[('24-Hour Answering Service', None)]),
    dict(f='blog/index.html',                              kind='circulant', trail=[('Insights', None)]),
    dict(f='blog/what-happens-when-you-call-ava/index.html', kind='circulant', trail=[('Insights', '/blog'), ('What happens when you call AVA', None)]),
    dict(f='blog/wisconsin-limo-crush/index.html',         kind='circulant', trail=[('Insights', '/blog'), ('Wisconsin limo call crush', None)]),
    dict(f='blog/home-services-30-percent-missed/index.html', kind='circulant', trail=[('Insights', '/blog'), ('The 30% missed-call problem', None)]),
    dict(f='guides/furnace-short-cycling.html',            kind='circulant', trail=[('Insights', '/blog'), ('Furnace short cycling', None)]),
    dict(f='guides/ac-running-but-not-cooling.html',       kind='circulant', trail=[('Insights', '/blog'), ('AC running but not cooling', None)]),
    dict(f='videos/index.html',                            kind='circulant', trail=[('Videos', None)]),
    # RUN 4 — the 16-agent theater MOVED here off the homepage. It is the deep
    # page the compact Backstage 2.0 component links to; it owns the canonical
    # agent roster and keeps its RUN 3.5 GLOSS treatment.
    dict(f='backstage/index.html',                         kind='circulant', trail=[('Backstage', None)], jsonld=True),
    dict(f='overview.html',                                kind='insert',    trail=[('Overview', None)], jsonld=True, pill=P('vet-clinic', 'EXAM BOOKED', 'TMRW 8:30 AM', 'ovw', href='#quick-answer')),   # Dec 26 2026: matches the Vet Clinic call on the page (spoken time: eight-thirty tomorrow morning)
    dict(f='roi/index.html',                               kind='insert',    trail=[('ROI Calculator', None)], jsonld=True, pill=P('plumbing', 'JOB BOOKED', 'TMRW 7:00 AM', 'roi')),
    dict(f='methodology.html',                             kind='legal',     trail=[('Methodology', None)], jsonld=True),
    # RUN 9.5: the privacy policy MOVED privacy.html -> /privacy/ (SMS/TCR rebuild).
    # privacy.html is deleted and 301s to /privacy in vercel.json — do not re-add it here
    # or the site ships two indexable copies of the same policy.
    dict(f='privacy/index.html',                           kind='legal',     trail=[('Privacy', None)], jsonld=True),
    dict(f='terms.html',                                   kind='legal',     trail=[('Terms', None)], jsonld=True),
    dict(f='sms-policy.html',                              kind='legal',     trail=[('SMS Policy', None)], jsonld=True),
    # SEO-RECOVERY v1 (2026-10-17) — the pricing page the engines can quote. Born
    # with every BRIDGE marker in place, so `kind` only names its family.
    dict(f='pricing/index.html',                           kind='circulant', trail=[('Pricing', None)], jsonld=True),
    # Dec 14 2026 lane 2: free owner calculator. Kit chrome, no BRIDGE markers, so
    # home2027 only stamps the cache token (and a FOOTER region if one is ever added).
    dict(f='tools/storm-weather-call-surge-readiness/index.html', kind='home2027', trail=None),
]
# RUN 3 TRADE PAGES (Oct 31): a city-trade page whose trade has a national page links its
# trade crumb up to it. Dental has no national page and stays unlinked.
NATIONAL = {'hvac': '/hvac-answering-service', 'plumbing': '/plumber-answering-service',
            'electrical': '/electrician-answering-service', 'roofing': '/roofing-answering-service'}
for city, hub in [('milwaukee', '/milwaukee'), ('madison', '/madison'), ('west-bend', '/west-bend'),
                  ('green-bay', '/green-bay'), ('waukesha', '/waukesha')]:
    cname = city.replace('-', ' ').title()
    for trade in ['hvac', 'plumbing', 'electrical', 'dental', 'roofing']:
        tname = 'HVAC' if trade == 'hvac' else trade.title()
        PAGES.append(dict(f='%s-%s/index.html' % (city, trade), kind='circulant',
                          trail=W + [(cname, hub), (tname, NATIONAL.get(trade))]))

# CACHE-ARMOR-ONLY pages (RUN 2). These carry their own hand-authored slim chrome
# by design (landers / conversion page — "no full nav"), so they must NOT receive the
# bridge NAV/FOOTER/CALLBAR blocks. They still get first-party ?v= version stamping so
# their assets bust on every deploy exactly like the rest of the site.
VERSION_ONLY = [
    'watch/index.html',    # ad lander (indexable) — slim header, single price/ROI anchors
    'booked/index.html',   # post-booking conversion page (noindex) — slim, dead-end
    'lsa/index.html',      # LSA campaign lander (RUN 5.5) — Shane-authored chrome, carries tracking.js
    'live/index.html',     # HEAR AVA LIVE test-drive page (RUN 1) — conversion surface, one exit by design
    'try/index.html',      # /try email landing (ava-try-pdf-polish, Nov 24 2026) — noindex, slim chrome, the six next-step boxes
    'staging/xray.html',
    'deck/index.html',
    # AVA SITE CLEANUP v1: these directly served AVA utility/template/legacy
    # surfaces keep hand-authored chrome, but they consume shared first-party
    # assets and therefore must participate in cache armor.
    'ai100x/cockpit/index.html',
    'ai100x/tools/shop-speed-and-missed-call-leak-audit/index.html',  # Dec 14 2026 lane 2: ai100x owner calculator, own chrome
    'chatgpt-example/index.html',
    'cockpit/index.html',
    'legacy/index-funnel-v2-2026-07-14.html',
    'legacy/index-legacy-2026-07-07.html',
    'templates/city.html',
    'templates/vertical.html',
    # RUN 3.5: /chauffeur was in NEITHER list, so its first-party assets never
    # busted on a deploy. It carries its own nav by design -> VERSION_ONLY.
    'chauffeur/index.html',
    # AIC SITE RUN 1: the rest of the chauffeur host. These are served by a
    # SEPARATE Vercel project rooted at chauffeur/, so their "/assets/..." paths
    # resolve to chauffeur/assets/... . They carry their own nav and footer by
    # design, exactly like chauffeur/index.html -> VERSION_ONLY, never PAGES.
    # (PAGES would inject the AVA site's shared nav/footer/breadcrumbs onto a
    # different brand's host.)
    # (/demo/ left the host on 2026-09-13 — it redirects to /try/ — and the two
    # answer pages joined, registered at creation like the reservation surfaces.)
    'chauffeur/what-it-does/index.html',
    'chauffeur/what-it-can-do/index.html',
    'chauffeur/limo-answering-service/index.html',
    'chauffeur/after-hours-limo-dispatch/index.html',
    'chauffeur/milwaukee-limo-answering-service/index.html',
    'chauffeur/privacy/index.html',
    'chauffeur/terms/index.html',
    # AIC SITE RUN 2 — four more on the same host, same reasoning.
    'chauffeur/works-with-your-software/index.html',
    'chauffeur/airport-transfer-booking/index.html',
    'chauffeur/how-setup-works/index.html',
    'chauffeur/madison-limo-answering-service/index.html',
    # AIC RUN 5 — the booking surface. Same host, same reasoning: it carries the
    # chauffeur nav/footer, so PAGES would inject the AVA site's chrome onto it.
    'chauffeur/book/index.html',
    # INDEX VELOCITY RIG (2026-08-07) — RUN 12's integration cluster and RUN 13's
    # dispatch page shipped with hand-written ?v= tokens and were never added
    # here, so they were the ONLY chauffeur pages whose cache armor never busted.
    # They pointed at /assets/aic.css?v=b331a4e1 while every registered page on
    # the same host pointed at ?v=119c51e — one file, two URLs, two cache entries.
    # The stale one had no way to expire, which is precisely the old-stylesheet-
    # against-new-markup failure commit b34d9b8 was written to prevent. Found
    # while auditing the sitemap these four pages are submitted in.
    'chauffeur/integrations/index.html',
    'chauffeur/integrations/limo-anywhere/index.html',
    'chauffeur/integrations/fasttrak/index.html',
    'chauffeur/limo-dispatch-automation/index.html',
    # RESERVATION SURFACES (2026-08-20) — the public rate card and the
    # reservation-hold form. Registered HERE at creation rather than after the
    # fact, which is the whole lesson of the four pages directly above: a
    # chauffeur page that ships with a hand-written ?v= token and is never
    # listed pins itself to whatever hash was current the day it was written,
    # and has no way to expire. VERSION_ONLY, never PAGES — both carry the
    # chauffeur nav/footer, and PAGES would inject the AVA site's chrome onto a
    # different brand's host.
    'chauffeur/rates/index.html',
    'chauffeur/reserve/index.html',
    # SEO-RECOVERY v1 (2026-10-17) — the chauffeur pricing page, registered at
    # creation for the same reason as the two above.
    'chauffeur/pricing/index.html',
]


# SEO-RECOVERY v1 (2026-10-17) — answer pages built by scripts/brick.mjs register
# themselves: answers/index.html and every answers/<slug>/index.html join PAGES on
# aivoiceagency.ai, and everything under chauffeur/answers/ joins VERSION_ONLY, the
# moment the file exists. An answer can never ship with a cache token that cannot
# expire. The crumb label is the page's own <h1>, exactly as brick.mjs wrote it, so
# a stamp run leaves the press's BRIDGE:CRUMB untouched.
def _register_answer_pages():
    import glob
    h1 = re.compile(r'<h1[^>]*>([\s\S]*?)</h1>')
    ava = os.path.join(ROOT, 'answers')
    if os.path.exists(os.path.join(ava, 'index.html')):
        PAGES.append(dict(f='answers/index.html', kind='circulant', trail=[('Answers', None)]))
    for f in sorted(glob.glob(os.path.join(ava, '*', 'index.html'))):
        with io.open(f, 'r', encoding='utf-8') as fh:
            m = h1.search(fh.read())
        PAGES.append(dict(f=os.path.relpath(f, ROOT).replace(os.sep, '/'), kind='circulant',
                          trail=[('Answers', '/answers/'), (m.group(1).strip() if m else 'Answer', None)]))
    for f in sorted(glob.glob(os.path.join(ROOT, 'chauffeur', 'answers', '**', 'index.html'), recursive=True)):
        VERSION_ONLY.append(os.path.relpath(f, ROOT).replace(os.sep, '/'))


_register_answer_pages()


# --check (Dec 13 2026): build every page in memory and report drift without writing.
# The ?v=<hash> cache token and the inline __ASSET_V literal are ignored, because they
# change with every commit by design; anything else that differs is real drift.
CHECK = False
DRIFT = []
_VNORM = re.compile(r"\?v=[0-9A-Za-z]+|(window\.__ASSET_V=')[^']*'")


def _norm(s):
    return _VNORM.sub(lambda m: (m.group(1) + "'") if m.group(1) else '?v=', s)


def _commit(path, orig, new):
    if new == orig:
        return False
    if CHECK:
        if _norm(new) != _norm(orig):
            DRIFT.append(os.path.relpath(path, ROOT).replace(os.sep, '/'))
            return True
        return False
    with io.open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(new)
    return True


def crumb_html(trail):
    parts = ['<a href="/">Home</a>']
    for i, (label, href) in enumerate(trail):
        parts.append('<span class="bc-sep">/</span>')
        last = i == len(trail) - 1
        if last and href:
            parts.append('<a href="%s">%s</a>' % (href, label))
        elif last:
            parts.append('<span class="bc-here">%s</span>' % label)
        elif href:
            parts.append('<a href="%s">%s</a>' % (href, label))
        else:
            parts.append('<span>%s</span>' % label)
    return ('<!-- BRIDGE:CRUMB -->\n<nav class="bcrumb" aria-label="Breadcrumb">'
            + ''.join(parts) + '</nav>\n<!-- /BRIDGE:CRUMB -->')


def crumb_jsonld(path, trail):
    # linked items only + the current page (last item carries the page URL)
    url = 'https://aivoiceagency.ai/' + re.sub(r'(index\.html$|/index\.html$)', '', path).rstrip('/')
    if path == 'overview.html': url = 'https://aivoiceagency.ai/overview'
    if path.endswith('.html') and '/' not in path and path != 'overview.html':
        url = 'https://aivoiceagency.ai/' + path
    items, pos = [], 1
    items.append('{"@type":"ListItem","position":1,"name":"Home","item":"https://aivoiceagency.ai/"}')
    pos = 2
    for i, (label, href) in enumerate(trail):
        last = i == len(trail) - 1
        if last:
            items.append('{"@type":"ListItem","position":%d,"name":"%s","item":"%s"}'
                         % (pos, label, 'https://aivoiceagency.ai' + href if href else url))
            pos += 1
        elif href:
            items.append('{"@type":"ListItem","position":%d,"name":"%s","item":"https://aivoiceagency.ai%s"}' % (pos, label, href))
            pos += 1
    return ('<!-- BRIDGE:CRUMBLD -->\n<script type="application/ld+json">'
            '{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":['
            + ','.join(items) + ']}</script>\n<!-- /BRIDGE:CRUMBLD -->')


def between(content, tag, block):
    """Replace an existing marker region, or return None if absent."""
    pat = re.compile(r'<!-- BRIDGE:%s -->[\s\S]*?<!-- /BRIDGE:%s -->' % (tag, tag))
    if pat.search(content):
        return pat.sub(lambda m: block, content, count=1)
    return None


# --- demo pill (RUN 3): ONE component, injected after each hub's hero. Per-template
#     anchors below pick where "after the hero" is; the pill is a plain <a> deep-linking
#     to the recorded calls on the homepage (/#hear) with its own ava-pulse edge ring.
PILL_ANCHORS = {
    'circ': re.compile(r'<section class="hero" id="hero">[\s\S]*?</section>'),
    'roi':  re.compile(r'<section class="hero">[\s\S]*?</section>'),
    'ovw':  re.compile(r'<section class="bs-hero">[\s\S]*?</section>'),
    'book': re.compile(r'<div class="lead">[\s\S]*?</div>'),
}


def pill_html(pill):
    is_booked = 'BOOKED' in pill['result'].upper()
    pill_class = ' dp-pill--booked' if is_booked else ''
    result_class = ' dp-result--booked' if is_booked else ''
    return ('<!-- BRIDGE:PILL -->\n'
            '<div class="dp-wrap">\n'
            '  <a class="dp-pill ava-pulse%s" href="%s" data-event="demo_pill_tap" '
            'data-trade="%s" aria-label="Hear AVA book it &mdash; one-minute call">\n'
            '    <span class="dp-orbs" aria-hidden="true"><i></i><i></i><i></i><i></i></span>\n'
            '    <span class="dp-copy">\n'
            '      <span class="dp-kicker"><b>1-MIN</b> CALL</span>\n'
            '      <span class="dp-result%s">CALL RESULT &rarr; <b>%s</b> &middot; %s</span>\n'
            '    </span>\n'
            '    <span class="dp-go">HEAR THE FULL CALL <span aria-hidden="true">&rarr;</span></span>\n'
            '  </a>\n'
            '</div>\n'
            '<!-- /BRIDGE:PILL -->') % (pill_class, pill.get('href', '/#hear'), pill['trade'], result_class, pill['result'], pill['when'])


def inject_pill(c, page):
    pill = page.get('pill')
    if not pill:
        return c
    block = pill_html(pill)
    done = between(c, 'PILL', block)      # re-run: replace the marker region in place
    if done is not None:
        return done
    m = PILL_ANCHORS[pill['anchor']].search(c)
    if not m:
        print('  ! pill anchor MISS (%s) for %s' % (pill['anchor'], page['f']))
        return c
    return c[:m.end()] + '\n\n' + block + c[m.end():]


def stamp(page):
    path = os.path.join(ROOT, page['f'])
    with io.open(path, 'r', encoding='utf-8') as fh:
        c = fh.read()
    orig = c
    kind = page['kind']
    if kind == 'home2027':
        done = between(c, 'FOOTER', FOOTER)
        c = version_stamp(done if done is not None else c)
        return _commit(path, orig, c)
    crumb = crumb_html(page['trail']) if page['trail'] else ''
    navblock = NAV + ('\n' + crumb if crumb else '')

    # --- head (+ demo-pill stylesheet on hub pages) ---
    hb = head_block(page)
    done = between(c, 'HEAD', hb)
    c = done if done is not None else c.replace('</head>', hb + '\n</head>', 1)

    # --- nav (+ crumb rides with it) ---
    done = between(c, 'NAV', NAV)
    if done is not None:
        c = done
        redo = between(c, 'CRUMB', crumb)
        if redo is not None: c = redo
    else:
        if kind == 'home':
            c = re.sub(r'<header class="nav">[\s\S]*?</header>', lambda m: navblock, c, count=1)
        elif kind == 'book':
            c = re.sub(r'<header class="bar">[\s\S]*?</header>', lambda m: navblock, c, count=1)
        elif kind == 'circulant':
            c = re.sub(r'<nav class="main-nav">[\s\S]*?</nav>', lambda m: navblock, c, count=1)
        elif kind == 'legal':
            c = re.sub(r'<body>\s*<nav>[\s\S]*?</nav>', lambda m: '<body>\n' + navblock, c, count=1)
        elif kind == 'insert':
            if '<div class="brandbar">' in c:
                c = re.sub(r'<div class="brandbar">[\s\S]*?</div>', lambda m: navblock, c, count=1)
            else:
                c = re.sub(r'<body>', lambda m: '<body>\n' + navblock, c, count=1)

    # --- footer (WAVE1 pages: the offer band + the shared link footer) ---
    fb = footer_block(page)
    done = between(c, 'FOOTER', fb)
    if done is not None:
        c = done
    else:
        if kind == 'home':
            c = re.sub(r'<footer class="foot">[\s\S]*?</footer>', lambda m: fb, c, count=1)
        elif kind == 'circulant':
            c = re.sub(r'<footer class="main-footer">[\s\S]*?</footer>', lambda m: fb, c, count=1)
        else:  # legal / insert / book — plain <footer>
            c = re.sub(r'<footer[^>]*>[\s\S]*?</footer>', lambda m: fb, c, count=1)

    # --- <html> attributes (WAVE1 theme switch) ---
    c = html_tag(c, page)

    # --- call bar (not on the homepage: it keeps its own richer sticky bar) ---
    if kind != 'home':
        done = between(c, 'CALLBAR', CALLBAR)
        if done is not None:
            c = done
        elif re.search(r'<div id="mobile-cta">', c):
            c = re.sub(r'<div id="mobile-cta">[\s\S]*?</div>', lambda m: CALLBAR, c, count=1)
        else:
            c = c.replace('</body>', CALLBAR + '\n</body>', 1)

    # --- BreadcrumbList JSON-LD where the page has none ---
    if page.get('jsonld'):
        ld = crumb_jsonld(page['f'], page['trail'])
        done = between(c, 'CRUMBLD', ld)
        if done is not None:
            c = done
        elif 'BreadcrumbList' not in c:
            c = c.replace('</head>', ld + '\n</head>', 1)

    # --- demo pill (RUN 3): hub pages only, injected after the hero ---
    c = inject_pill(c, page)

    # --- cache armor: version-stamp first-party asset URLs (last, over the whole page) ---
    c = version_stamp(c)

    return _commit(path, orig, c)


# These pages carry a hand-authored BRIDGE:HEAD (not regenerated by stamp(), since they
# are version-only), so the inline window.__ASSET_V literal that backstage.js reads to
# cache-bust /data/calls.json must be re-pinned to VER here too — otherwise every asset
# ?v= would bust on a deploy while the theater's data URL stayed frozen.
ASSET_V_RE = re.compile(r"(window\.__ASSET_V=')[^']*(')")


def version_only(page_f):
    """Cache-armor a page's first-party asset URLs (and the inline __ASSET_V literal)
    without touching its hand-authored chrome."""
    path = os.path.join(ROOT, page_f)
    if not os.path.exists(path):
        print('missing  %s' % page_f)
        return False
    with io.open(path, 'r', encoding='utf-8') as fh:
        c = fh.read()
    out = version_stamp(c)
    out = ASSET_V_RE.sub(lambda m: m.group(1) + VER + m.group(2), out)
    return _commit(path, c, out)


def main():
    # Dec 18 2026: a page that already opens on the 2027 skin (data-t27 on <html>, set by
    # a later hand lane) stays on it. Without this, a stamp run stripped the theme from
    # every converted page that was never added to WAVE1 by name.
    for p in PAGES:
        try:
            with io.open(os.path.join(ROOT, p['f']), encoding='utf-8') as fh:
                head = fh.read(600)
            if 'data-t27' in head:
                WAVE1.add(p['f'])
        except OSError:
            pass
    changed = 0
    for p in PAGES:
        if stamp(p):
            changed += 1
            print('stamped  %s' % p['f'])
        else:
            print('nochange %s' % p['f'])
    print('--- %d/%d pages stamped ---' % (changed, len(PAGES)))
    vchanged = 0
    for f in VERSION_ONLY:
        if version_only(f):
            vchanged += 1
            print('versioned %s' % f)
        else:
            print('nochange  %s' % f)
    print('--- %d/%d version-only pages armored ---' % (vchanged, len(VERSION_ONLY)))


USAGE = '''usage: python tools/stamp.py [--check]

Stamps every registered page in place: global nav / breadcrumbs / footer / call bar
between the BRIDGE:* markers, plus the ?v=<git hash> cache token on first-party
assets (PAGES and VERSION_ONLY). Run it from the repo root.

A plain run rewrites the pages.

  --check      dry run: build every page in memory, write nothing, list any page whose
               stamped regions differ from the file (the ?v= cache token is ignored).
               Exit 1 on drift, 0 when clean.
  -h, --help   show this message and exit (nothing is stamped)'''


def guard(argv):
    """The stamp takes no arguments. Before this guard an argument was ignored and the
    full stamp ran, so `--help` rewrote ~79 pages. Now -h / --help prints the usage and
    any other argument is refused; either way nothing is stamped."""
    if not argv:
        return
    if '-h' in argv or '--help' in argv:
        print(USAGE)
        sys.exit(0)
    if argv == ['--check']:
        return
    sys.stderr.write('stamp.py: unknown argument: %s (nothing stamped)\n\n%s\n' % (' '.join(argv), USAGE))
    sys.exit(2)


if __name__ == '__main__':
    guard(sys.argv[1:])
    if sys.argv[1:] == ['--check']:
        CHECK = True
        main()
        if DRIFT:
            print('stamp --check: DRIFT on %d page(s):' % len(DRIFT))
            for f in DRIFT:
                print('  ' + f)
            sys.exit(1)
        print('stamp --check: clean (%d stamped + %d version-only pages match)' % (len(PAGES), len(VERSION_ONLY)))
        sys.exit(0)
    main()
