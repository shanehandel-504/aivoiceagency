#!/usr/bin/env python3
"""Walk-in proof pages: /site/<slug>/ on aivoiceagency.ai, ai100x.ai and aichauffeur.ai (Dec 19 2026, Stage 5).

Reads tools/walkin-pages.json and writes one self-contained static page per slug (inline CSS, no web fonts,
no network calls), so the preset cards paint on the first frame. Each page carries its own data in a
<script type="application/json" id="walkin-data"> block; a tiny inline script swaps card views with
textContent only. Every page is noindex, nofollow and is kept out of sitemaps, llms files and IndexNow.

  python3 tools/walkin_pages.py          # write all pages
  python3 tools/walkin_pages.py --check  # exit 1 if any page on disk differs
"""
import html, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'tools', 'walkin-pages.json')
E = html.escape

JS = r"""(function(){var d;try{d=JSON.parse(document.getElementById('walkin-data').textContent)}catch(e){return}
document.querySelectorAll('[data-card]').forEach(function(card){var c=d.cards[card.getAttribute('data-card')];if(!c)return;
var btns=card.querySelectorAll('button[data-v]');btns.forEach(function(b){b.addEventListener('click',function(){var v=c.views[+b.getAttribute('data-v')];if(!v)return;
btns.forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});var dl=card.querySelector('dl');while(dl.firstChild)dl.removeChild(dl.firstChild);
v.rows.forEach(function(r){var w=document.createElement('div'),t=document.createElement('dt'),s=document.createElement('dd');t.textContent=r[0];s.textContent=r[1];w.appendChild(t);w.appendChild(s);dl.appendChild(w)})})})})})();"""


def css(b):
    return f""":root{{--day:{b['day']};--tint:{b['tint']};--obs:{b['obs']};--ac:{b['accent']};--btn:{b['btn']};--btnInk:{b['btnInk']};--ink:#0A0A0F;--body:#344054;--line:#DCDCD6}}
*{{box-sizing:border-box;margin:0;padding:0}}html{{-webkit-text-size-adjust:100%}}
body{{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:var(--day);color:var(--ink);line-height:1.5;font-size:17px;overflow-x:hidden}}
a{{color:inherit}}.w{{max-width:1120px;margin:0 auto;padding:0 20px}}
.top{{background:#FFFFFF;border-bottom:1px solid var(--line)}}.top .w{{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:60px}}
.brand{{min-height:48px;display:inline-flex;align-items:center;font-weight:800;letter-spacing:.01em;font-size:18px;text-decoration:none}}.brand i{{display:inline-block;width:10px;height:10px;background:var(--ac);margin-right:8px;font-style:normal}}
.tel{{font-weight:700;text-decoration:none;min-height:48px;display:inline-flex;align-items:center;padding:0 4px}}
.hero{{background:var(--day);padding:48px 0 40px}}.eye{{font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--body)}}
h1{{font-size:clamp(34px,6vw,60px);line-height:1.05;letter-spacing:-.02em;margin:12px 0 16px;max-width:16ch;text-wrap:balance}}
.sub{{font-size:clamp(18px,2.2vw,22px);color:var(--body);max-width:40ch;text-wrap:pretty}}
.infra{{margin-top:14px;font-weight:700;color:var(--ink)}}
.cta{{display:flex;flex-wrap:wrap;gap:12px;margin-top:24px}}
.btn{{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 22px;font-weight:700;font-size:17px;text-decoration:none;border:2px solid var(--btn)}}
.btn.p{{background:var(--btn);color:var(--btnInk)}}.btn.g{{background:#FFFFFF;color:var(--ink);border-color:var(--ink)}}
.team{{background:var(--obs);color:#F5F6F8;padding:48px 0}}.team h2{{font-size:clamp(28px,4vw,42px);line-height:1.1;margin-bottom:16px}}
.team h2 b{{color:var(--ac)}}.team ul{{list-style:none;display:grid;gap:10px;font-size:20px;max-width:34ch}}
.team li{{padding-left:22px;position:relative}}.team li:before{{content:"";position:absolute;left:0;top:.55em;width:10px;height:10px;background:var(--ac)}}
.tiles{{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:28px}}.tile{{border:1px solid #2A2D36;padding:18px}}
.tile b{{display:block;font-size:20px}}.tile span{{color:#C9CDD6;font-size:16px}}
.cards{{background:var(--tint);padding:48px 0}}.cards>.w>h2{{font-size:clamp(26px,3.4vw,38px);margin-bottom:8px}}.cards>.w>p{{color:var(--body);margin-bottom:24px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}}
.card{{background:#FFFFFF;border:1px solid var(--line);padding:22px}}.card .k{{font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--body)}}
.card h3{{font-size:22px;line-height:1.2;margin:6px 0 12px}}.chip{{display:inline-block;font-size:13px;font-weight:700;border:1px solid var(--ink);padding:4px 8px;margin-bottom:12px}}
.views{{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}}.views button{{font:inherit;font-size:15px;font-weight:700;min-height:48px;padding:0 14px;background:#FFFFFF;color:var(--ink);border:1px solid var(--ink);cursor:pointer}}
.views button[aria-pressed="true"]{{background:var(--obs);color:#FFFFFF}}
dl div{{display:grid;grid-template-columns:42% 1fr;gap:10px;padding:10px 0;border-top:1px solid var(--line)}}dt{{color:var(--body);font-size:15px}}dd{{font-weight:700;font-size:16px}}
.flow{{background:#FFFFFF;padding:48px 0}}.flow h2{{font-size:clamp(26px,3.4vw,38px);margin-bottom:20px}}
.flow ol{{list-style:none;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;counter-reset:s}}
.flow li{{border-top:3px solid var(--ac);padding-top:12px;font-size:17px;color:var(--body)}}.flow li b{{display:block;color:var(--ink);font-size:19px}}
.offer{{background:var(--day);padding:48px 0;border-top:1px solid var(--line)}}.price{{background:#FFFFFF;border:1px solid var(--line);padding:28px;max-width:720px}}
.price .big{{font-size:clamp(30px,4vw,44px);font-weight:800;line-height:1.1}}.price ul{{list-style:none;margin:14px 0 20px;display:grid;gap:6px;color:var(--body)}}
.price li:before{{content:"\\2014  ";color:var(--ink)}}.bio{{margin-top:16px;color:var(--body);font-size:15px}}
footer{{background:var(--obs);color:#C9CDD6;padding:36px 0;font-size:15px}}footer b{{color:#FFFFFF;letter-spacing:.08em}}
footer nav{{display:flex;flex-wrap:wrap;gap:4px 18px;margin:12px 0}}footer a{{color:#FFFFFF;min-height:48px;display:inline-flex;align-items:center}}
@media (max-width:820px){{.tiles{{grid-template-columns:1fr}}.flow ol{{grid-template-columns:1fr 1fr}}}}
@media (max-width:480px){{.flow ol{{grid-template-columns:1fr}}.btn{{width:100%}}dl div{{grid-template-columns:1fr;gap:2px}}}}"""


def maps_text(s):
    return E(s).replace('Google Maps', '<span translate="no">Google Maps</span>')


def page(p, b):
    agent = b['agent']
    agent_cap = agent[0].upper() + agent[1:]
    data = {'cards': {c['id']: {'views': c['views']} for c in p['cards']}}
    cards = []
    for c in p['cards']:
        v0 = c['views'][0]
        btns = ''
        if len(c['views']) > 1:
            btns = '<div class="views" role="group" aria-label="%s">%s</div>' % (E(c['eyebrow']), ''.join(
                '<button type="button" data-v="%d" aria-pressed="%s">%s</button>' % (i, 'true' if i == 0 else 'false', E(v['label']))
                for i, v in enumerate(c['views'])))
        rows = ''.join('<div><dt>%s</dt><dd>%s</dd></div>' % (E(r[0]), E(r[1])) for r in v0['rows'])
        chip = maps_text(c['chip'])
        cards.append(f'<article class="card" data-card="{E(c["id"])}"><p class="k">{E(c["eyebrow"])}</p><h3>{E(c["title"])}</h3>'
                     f'<span class="chip">{chip}</span>{btns}<dl>{rows}</dl></article>')
    team = ''.join('<li>%s</li>' % E(t) for t in p['team'])
    bio = ('<p class="bio">Built by U.S. Phone-Room Operators — 30 years in business, 25 years running high-volume phone rooms.</p>'
           if b['bio'] else '')
    data_json = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    title = f"{p['shop']} · {b['name']}"
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
<title>{E(title)}</title>
<meta name="description" content="{E(p['shop'])} · {E(b['name'])} walk-in page.">
<meta name="theme-color" content="{b['obs']}">
<style>{css(b)}</style>
</head>
<body>
<header class="top"><div class="w"><a class="brand" href="{b['host']}/"><i aria-hidden="true"></i>{E(b['name'])}</a><a class="tel" href="tel:{b['telHref']}" data-event="tel_tap_site">{b['tel']}</a></div></header>
<main>
<section class="hero"><div class="w">
<p class="eye">Made for {E(p['shop'])} · {E(p['town'])}</p>
<h1>{E(p['h1'])}</h1>
<p class="sub">{E(p['sub'])}</p>
<p class="infra">100% Done-For-You · Built on Enterprise-Grade Voice Infrastructure</p>
<div class="cta"><a class="btn p" href="tel:{b['telHref']}" data-event="tel_tap_site_hero">Hear what your phone can sound like</a><a class="btn g" href="{b['book']}" data-event="book_click_site_hero">Book your {E(b['callName'])}</a></div>
</div></section>
<section class="team" aria-labelledby="team-h"><div class="w">
<h2 id="team-h">24/7 Team Backup <b>&amp;</b> Bigger Paychecks</h2>
<ul>{team}</ul>
<div class="tiles"><div class="tile"><b>After hours</b><span>Night calls get picked up and booked.</span></div><div class="tile"><b>Weekends</b><span>Saturday and Sunday calls get booked too.</span></div><div class="tile"><b>Peak rush</b><span>When every line is busy, {E(agent)} takes the overflow.</span></div></div>
</div></section>
<section class="cards" aria-labelledby="cards-h"><div class="w">
<h2 id="cards-h">Built around how {E(p['shop'])} runs</h2>
<p>Tap a button on any card to see it change.</p>
<div class="grid">{''.join(cards)}</div>
</div></section>
<section class="flow" aria-labelledby="flow-h"><div class="w">
<h2 id="flow-h">How one call works</h2>
<ol><li><b>The phone rings</b>{E(agent_cap)} picks up on ring 1.</li><li><b>It listens</b>It asks your questions, your way.</li><li><b>It books or transfers</b>Booked on your calendar, or a Live Transfer.</li><li><b>You see it all</b>Recording, transcript and summary.</li></ol>
</div></section>
<section class="offer" aria-labelledby="offer-h"><div class="w"><div class="price">
<p class="big" id="offer-h">$497/month + talk time</p>
<ul><li>100% Done-For-You</li><li>Month to month</li><li>Keep your existing phone number</li><li>One-time setup scoped on your call</li><li>$250 Pro AI Setup Consultation</li></ul>
<div class="cta"><a class="btn p" href="{b['book']}" data-event="book_click_site_offer">Book your {E(b['callName'])}</a></div>
{bio}
</div></div></section>
</main>
<footer><div class="w">
<b>SERVING ALL 50 U.S. STATES</b>
<nav aria-label="Our three brands"><a href="https://aivoiceagency.ai/">aivoiceagency.ai</a><a href="https://aichauffeur.ai/">aichauffeur.ai</a><a href="https://ai100x.ai/">ai100x.ai</a></nav>
<p>© 2026 AI Voice Agency</p>
</div></footer>
<script type="application/json" id="walkin-data">{data_json}</script>
<script>{JS}</script>
</body>
</html>
"""


def main():
    cfg = json.load(open(DATA))
    check = '--check' in sys.argv
    bad = 0
    for p in cfg['pages']:
        out = os.path.normpath(os.path.join(ROOT, p['out']))
        doc = page(p, cfg['brands'][p['brand']])
        if check:
            cur = open(out).read() if os.path.exists(out) else ''
            if cur != doc:
                print('DIFF', out); bad += 1
            continue
        if not os.path.isdir(os.path.dirname(os.path.dirname(os.path.dirname(out)))):
            print('SKIP (repo not here)', out); continue
        os.makedirs(os.path.dirname(out), exist_ok=True)
        open(out, 'w').write(doc)
        print('wrote', out, len(doc.encode()), 'bytes')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
