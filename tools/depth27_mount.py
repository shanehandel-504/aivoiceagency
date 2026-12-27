#!/usr/bin/env python3
"""BOX-024 (Dec 22 2026): page-specific short answer, table, questions and Offer data.

    python3 tools/depth27_mount.py            dry run, says what each page would get
    python3 tools/depth27_mount.py --write    writes the pages
    python3 tools/depth27_mount.py --check    exit 1 when a page is out of step with the words file

Words live in tools/depth27.json, one object per page:
  file      path from the repo root
  capsule   45 to 55 words, holds the price line and {tel} once
  h2        the question above the capsule (pages that are not under /answers/)
  table     {summary, caption, head[], rows[][]}   closed native drawer, in the HTML for every reader
  faq       [{q, a}] added to the visible questions AND to FAQPage, same words
  compare   {summary, rows[][5]}   closed four-way table, types of service only, never a company name
  call      id of a recorded call: closed drawer with the player and every spoken word, plus AudioObject
            data. Words, times and links are read from the AudioObject on that brand's homepage.
  kind      "money" for an /answers/ page that carries the cap45 short answer
Edit the words there and run --write again. A page is never spliced by a loose pattern: every
change is an exact slice, inserted regions sit between DEPTH27 markers, and the JSON-LD block is
parsed and written back as JSON. The same file ships in aivoiceagency and aichauffeur.
"""
import html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'tools', 'depth27.json')
S0, S1 = '<!-- DEPTH27:START -->', '<!-- DEPTH27:END -->'
Q0, Q1 = '<!-- DEPTH27:Q:START -->', '<!-- DEPTH27:Q:END -->'
REVIEWED = '2026-12-22'
WAYS = [('100% Done-For-You Stress-Tested Operator Build', '$497/month + talk time'), ('Human Message-Only Answering Pools', ''),
        ('DIY Self-Serve Voice Bot Builders', ''), ('Quote-Gated Enterprise Vendors', '')]
MONTHLY = {'@type': 'UnitPriceSpecification', 'price': '497.00', 'priceCurrency': 'USD', 'unitCode': 'MON', 'unitText': 'MONTH'}
OFFER_WORDS = ('$497/month + talk time · 100% Done-For-You · Month to month · '
               'Keep your existing phone number · One-time setup scoped on your call')
SITES = {
    'https://aivoiceagency.ai': dict(
        tel='414-240-8930', dial='tel:+14142408930', accent='#E63926', price='https://aivoiceagency.ai/pricing',
        service=dict(id='https://aivoiceagency.ai/#ava-service', name='Done-for-you AI phone agent',
                     provider='https://aivoiceagency.ai/#organization')),
    'https://ai100x.ai': dict(
        tel='414-240-8930', dial='tel:+14142408930', accent='#0052FF', price='https://ai100x.ai/',
        service=dict(id='https://ai100x.ai/#phone-room-service', name='Done-for-you AI phone room',
                     provider='https://ai100x.ai/#organization')),
    'https://aichauffeur.ai': dict(
        tel='414-775-0019', dial='tel:+14147750019', accent='#C58B2B', price='https://aichauffeur.ai/pricing/',
        service=dict(id='https://aichauffeur.ai/#fleet-phone-service', name='AI phone agent for chauffeured fleets',
                     provider='https://aichauffeur.ai/#organization')),
}
CAP_CSS = ('<style id="cap45-css">.cap45{background:#FFFFFF;color:#0A0A0F;padding:32px 16px;margin:0}.cap45-in{max-width:760px;'
           'margin:0 auto;border-left:4px solid var(--cap45-ac);padding:4px 0 4px 16px;text-align:left}.cap45 h2{font-size:clamp(22px,4.6vw,30px);'
           'line-height:1.2;margin:0 0 12px;color:#0A0A0F;letter-spacing:0;text-transform:none;font-weight:700;text-wrap:balance}'
           '.cap45 p{font-size:17px;line-height:1.6;margin:0;color:#0A0A0F;max-width:62ch}.cap45 a{color:#0A0A0F;text-decoration:underline;'
           'font-weight:700;overflow-wrap:anywhere}.cap45 a[href^="tel:"]{white-space:nowrap}@media (min-width:1024px){.cap45{padding:48px 24px}}</style>')
DP_CSS = ('<style id="dp27-css">.dp27{background:#FFFFFF;color:#0A0A0F;border:1px solid #C9CDD6;margin:20px 0 0;max-width:760px;text-align:left}'
          '.dp27>summary{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:52px;padding:10px 16px;'
          'font-size:17px;line-height:1.35;font-weight:700;color:#0A0A0F;cursor:pointer;list-style:none}.dp27>summary::-webkit-details-marker{display:none}'
          '.dp27>summary::after{content:"+";font-size:20px;line-height:1}.dp27[open]>summary::after{content:"\\2013"}'
          '.dp27>p{margin:0;padding:0 16px 16px;font-size:17px;line-height:1.6;color:#0A0A0F}.dp27>summary:focus-visible{outline:2px solid #0A0A0F;outline-offset:2px}.dp27 table{border-collapse:collapse;width:100%;'
          'font-size:15px;line-height:1.45;color:#0A0A0F;background:#FFFFFF}.dp27 caption{caption-side:top;text-align:left;font-size:14px;line-height:1.45;'
          'color:#3F4350;padding:0 16px 10px}.dp27 th,.dp27 td{border-top:1px solid #C9CDD6;padding:10px 16px;text-align:left;vertical-align:top;'
          'color:#0A0A0F;font-size:15px;line-height:1.45;letter-spacing:0;text-transform:none}.dp27 thead th{background:#F1F3F6;font-weight:700}'
          '.dp27 tbody th{font-weight:600}.pr-sub a[href^="tel:"],.page-sub a[href^="tel:"]{color:inherit;font-weight:700;text-decoration:underline;'
          'white-space:nowrap}@media (max-width:640px){.dp27 thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}'
          '.dp27 table,.dp27 tbody,.dp27 tr,.dp27 th,.dp27 td{display:block;min-width:0!important;overflow-wrap:anywhere}.dp27 caption{display:block}.dp27 tr{border-top:1px solid #C9CDD6;padding:12px 16px}'
          '.dp27 tbody th,.dp27 td{border:0;padding:0}.dp27 tbody th{font-size:16px;margin:0 0 6px}.dp27 td{margin:4px 0 0}'
          '.dp27 td::before{content:attr(data-h);display:block;font-size:13px;color:#3F4350;font-weight:600}}</style>')
CALL_CSS = ('<style id="dp27c-css">.dp27 td.us{font-weight:600}.dp27 th small{display:block;font-size:13px;font-weight:600}.dp27>audio{display:block;'
            'width:calc(100% - 32px);height:48px;margin:0 16px 16px}.dp27-tx{padding:0 16px 8px}.dp27-tx p{margin:0 0 10px;font-size:16px;'
            'line-height:1.55;color:#0A0A0F}.dp27-tx b{display:block;font-size:13px;color:#3F4350;font-weight:600}</style>')


def esc(t):
    return html.escape(t, quote=False)


def text(h):
    h = re.sub(r'<(br|/p|/div|/li)\b[^>]*>', ' ', h)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', h))).strip()


def fail(rel, why):
    raise SystemExit('%s: %s' % (rel, why))


def close_of(s, start, tag):
    """index just past the closing tag that matches the element opened at start"""
    depth, rx = 0, re.compile(r'<(/?)%s\b[^>]*>' % tag)
    for m in rx.finditer(s, start):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            return m.end()
    return -1


def one(s, needle, rel):
    if s.count(needle) != 1:
        fail(rel, '%r is there %d times' % (needle[:70], s.count(needle)))
    return s.index(needle)


def cap_html(cap, site):
    a, b = cap.split('{tel}')
    return '%s<a href="%s" data-event="tel_tap_capsule">%s</a>%s' % (esc(a), site['dial'], site['tel'], esc(b))


def table_html(t):
    h = t['head']
    rows = ''.join('<tr><th scope="row">%s</th>%s</tr>' % (esc(r[0]), ''.join(
        '<td data-h="%s">%s</td>' % (html.escape(h[i + 1]), esc(c)) for i, c in enumerate(r[1:]))) for r in t['rows'])
    return ('<details class="dp27"><summary>%s</summary><table><caption>%s</caption><thead><tr>%s</tr></thead><tbody>%s</tbody></table></details>'
            % (esc(t['summary']), esc(t['caption']), ''.join('<th scope="col">%s</th>' % esc(x) for x in h), rows))


def compare_html(c):
    head = '<th scope="col">What to compare</th>' + ''.join(
        '<th scope="col">%s%s</th>' % (esc(n), '<small>%s</small>' % esc(x) if x else '') for n, x in WAYS)
    rows = ''.join('<tr><th scope="row">%s</th>%s</tr>' % (esc(r[0]), ''.join(
        '<td%s data-h="%s">%s</td>' % (' class="us"' if not i else '', html.escape(WAYS[i][0]), esc(x)) for i, x in enumerate(r[1:]))) for r in c['rows'])
    return ('<details class="dp27"><summary>%s</summary><table><caption>%s. Each column is a type of service, not one company.</caption>'
            '<thead><tr>%s</tr></thead><tbody>%s</tbody></table></details>' % (esc(c['summary']), esc(c['summary']), head, rows))


CALLS = {}


def the_call(cid, host):
    """the AudioObject for one recorded call, from that brand's homepage"""
    if not CALLS:
        for h, f in (('https://aivoiceagency.ai', 'index.html'), ('https://ai100x.ai', 'ai100x/index.html'), ('https://aichauffeur.ai', 'index.html')):
            f = os.path.join(ROOT, f)
            if not os.path.exists(f):
                continue
            for x in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', open(f, encoding='utf-8').read(), flags=re.S):
                for n in json.loads(x).get('@graph', []):
                    if n.get('@type') == 'AudioObject' and n['@id'].startswith(h):
                        CALLS[n['@id'].split('#call-')[-1]] = n
    if cid not in CALLS or not CALLS[cid]['contentUrl'].startswith(host):
        raise SystemExit('no recorded call %s on the %s homepage' % (cid, host))
    return CALLS[cid]


def call_html(n):
    name = n['name'].split('recorded call. ')[-1]
    m = re.match(r'PT(\d+)M(\d+)S', n['duration'])
    who = [w for w in ('Caller', 'AVA (AI100X Multi-Location Phone Room)', 'AVA', 'AI100X', 'AI Chauffeur', 'Plumber', 'Manager') if w + ': ' in n['transcript']]
    lines = re.findall(r'(%s): (.*?)(?=\s(?:%s): |$)' % (('|'.join(map(re.escape, who)),) * 2), n['transcript'], flags=re.S)
    if ' '.join('%s: %s' % x for x in lines) != n['transcript']:
        raise SystemExit('the spoken lines of %r do not split cleanly' % name)
    src = re.sub(r'^https://[^/]+', '', n['contentUrl'])
    return ('<details class="dp27"><summary>Hear and read a recorded call: %s (%s:%s)</summary><p>%s</p>'
            '<audio controls preload="none" src="%s" aria-label="Recorded call: %s" onplay="document.querySelectorAll(\'audio\').forEach(a=>a!==this&&a.pause())"></audio>'
            '<div class="dp27-tx">%s</div></details>' % (esc(name), m.group(1), m.group(2).zfill(2), esc(n['description']), src, html.escape(name),
                                                       ''.join('<p><b>%s</b>%s</p>' % (esc(a), esc(b)) for a, b in lines)))


def block_html(p):
    host = re.match(r'https://[^/]+', p['url']).group(0)
    return '\n'.join(x for x in (compare_html(p['compare']) if p.get('compare') else '', table_html(p['table']) if p.get('table') else '',
                                 call_html(the_call(p['call'], host)) if p.get('call') else '') if x)


def region(s, a, b):
    i = s.find(a)
    return (i, s.index(b, i) + len(b)) if i >= 0 else None


def mount_answer(s, p, site, rel):
    m = re.search(r'<p class="(?:pr-sub|page-sub)"[^>]*>', s)
    e = s.index('</p>', m.end())
    now, want = text(s[m.end():e]), p['capsule'].replace('{tel}', site['tel'])
    if now != want:
        if not want.startswith(now) and 'tel_tap_capsule' not in s[m.end():e]:
            fail(rel, 'the line under the headline changed: %r' % now[:80])
        s = s[:m.end()] + cap_html(p['capsule'], site) + s[e:]
    if block_html(p):
        block = S0 + '\n    ' + block_html(p) + '\n    ' + S1
        r = region(s, S0, S1)
        if r:
            s = s[:r[0]] + block + s[r[1]:]
        else:
            m = re.search(r'<div class="(?:ans-body|answer-body)"[^>]*>', s)
            k = close_of(s, m.start(), 'div')
            s = s[:k] + '\n    ' + block + s[k:]
    return s


def mount_money(s, p, site, rel):
    table = '\n' + S0 + block_html(p) + S1 if block_html(p) else ''
    if p.get('compare'):      # the older open three-way table gives way to the closed four-way one
        r = region(s, '<!-- w6:cmp -->', '<!-- /w6:cmp -->')
        if r:
            s = s[:r[0]].rstrip('\n') + s[r[1]:]
            i = s.find('<style id="cmp6-css">')
            if i >= 0 and 'class="cmp6' not in s:
                s = s[:i] + s[s.index('</style>', i) + 8:].lstrip('\n')
    i = s.find('<section class="cap45"')
    if i >= 0:
        e = s.index('</section>', i)
        sec = s[i:e]
        a, b = sec.index('<h2>') + 4, sec.index('</h2>')
        sec = sec[:a] + esc(p.get('h2') or html.unescape(sec[a:b])) + sec[b:]
        a = sec.index('<p>') + 3
        b = sec.index('</p>', a)
        sec = sec[:a] + cap_html(p['capsule'], site) + sec[b:]
        r = region(sec, '\n' + S0, S1)
        if r:
            sec = sec[:r[0]] + sec[r[1]:]
        if table:
            k = close_of(sec, sec.index('<div class="cap45-in"'), 'div') - len('</div>')
            sec = sec[:k].rstrip('\n') + table + '\n' + sec[k:]
        return s[:i] + sec + s[e:]
    sec = ('<section class="cap45" id="quick-answer" style="--cap45-ac:%s" aria-label="Quick answer"><div class="cap45-in"><h2>%s</h2><p>%s</p>%s\n</div></section>'
           % (site['accent'], esc(p['h2']), cap_html(p['capsule'], site), table))
    if 'cap45-css' not in s:
        k = head_at(s)
        s = s[:k] + CAP_CSS + '\n' + s[k:]
    b = s.index('<body')
    if p.get('after'):
        k = one(s, p['after'], rel) + len(p['after'])
    else:
        h = s.index('<h1', b)
        a = s.rfind('<section', b, h)
        if a < 0:
            fail(rel, 'no section around the headline')
        k = close_of(s, a, 'section')
    return s[:k] + '\n' + sec + s[k:]


def mount_faq(s, p, rel):
    r = region(s, Q0, Q1)
    if r:
        a = r[0]
        while s[a - 1] in ' \n':
            a -= 1
        s = s[:a] + s[r[1]:]
    if not p.get('faq'):
        return s
    m = re.search(r'<div class="(ans-faq|answer-faq)"[^>]*>', s)
    if m:
        k = close_of(s, m.start(), 'div') - len('</div>')
        while s[k - 1] in ' \n':
            k -= 1
        body = ''.join('\n      <h3>%s</h3>\n      <p>%s</p>' % (esc(x['q']), esc(x['a'])) for x in p['faq'])
        return s[:k] + '\n      ' + Q0 + body + '\n      ' + Q1 + s[k:]
    items = [m.start() for m in re.finditer(r'<div class="faq-item"', s)]
    if not items:
        last = [m for m in re.finditer(r'<details>\s*<summary>[^<]*\?</summary>\s*<div>', s)]
        if last:      # aichauffeur.ai question drawers
            k = close_of(s, last[-1].start(), 'details')
            body = ''.join('\n    <details>\n      <summary>%s</summary>\n      <div>%s</div>\n    </details>' % (esc(x['q']), esc(x['a'])) for x in p['faq'])
            return s[:k] + '\n    ' + Q0 + body + '\n    ' + Q1 + s[k:]
        i = one(s, '<section class="cap45"', rel)      # no question list on the page: drawers under the short answer
        k = close_of(s, s.index('<div class="cap45-in"', i), 'div') - len('</div>')
        while s[k - 1] in ' \n':
            k -= 1
        body = ''.join('<details class="dp27"><summary>%s</summary><p>%s</p></details>\n' % (esc(x['q']), esc(x['a'])) for x in p['faq'])
        return s[:k] + '\n' + Q0 + '\n' + body + Q1 + s[k:]
    k = close_of(s, items[-1], 'div')
    body = ''.join('\n    <div class="faq-item">\n      <div class="faq-num">[%02d]</div>\n      <h3 class="faq-q">%s</h3>\n      <p class="faq-a">%s</p>\n    </div>'
                   % (len(items) + 1 + n, esc(x['q']), esc(x['a'])) for n, x in enumerate(p['faq']))
    return s[:k] + '\n    ' + Q0 + body + '\n    ' + Q1 + s[k:]


def data(s, p, site, rel):
    """page graph: new questions, one Offer, the review date"""
    tag = re.search(r'<script type="application/ld\+json"(?! id)[^>]*>', s)
    a, b = tag.end(), s.index('</script>', tag.end())
    raw, d = s[a:b], json.loads(s[a:b])
    was = json.dumps(d, ensure_ascii=False)
    if '@graph' not in d:      # one bare node: give it a graph so the Offer can sit beside it
        d = {'@context': d.pop('@context', 'https://schema.org'), '@graph': [d]}
    g = d['@graph']
    kinds = {}
    for n in g:
        kinds.setdefault(n.get('@type'), n)
    every = [n for x in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', s, flags=re.S)
             for n in (lambda j: j.get('@graph', [j]))(json.loads(x))]
    if p.get('faq'):
        f = kinds.get('FAQPage')
        if f is None:
            f = {'@type': 'FAQPage', '@id': p['url'] + '#faq', 'mainEntity': []}
            g.append(f)
        mine = {x['q'] for x in p['faq']} | set(p.get('faqOld', []))
        f['mainEntity'] = [q for q in f['mainEntity'] if q['name'] not in mine] + [
            {'@type': 'Question', 'name': x['q'], 'acceptedAnswer': {'@type': 'Answer', 'text': x['a']}} for x in p['faq']]
    for n in g:      # one price format: 497.00
        for o in (n.get('offers') if isinstance(n.get('offers'), list) else [n.get('offers')]):
            if isinstance(o, dict) and str(o.get('price')) == '497':
                o['price'] = '497.00'
            if isinstance(o, dict) and str(o.get('price')) == '497.00' and 'priceSpecification' not in o:
                o['priceSpecification'] = dict(MONTHLY)      # the price is a monthly fee: say so in the schema (Dec 27 2026)
    if not any(n.get('@type') == 'Service' and 'offers' in n for n in every):
        offer = {'@type': 'Offer', 'price': '497.00', 'priceCurrency': 'USD', 'description': OFFER_WORDS, 'url': site['price'],
                 'priceSpecification': dict(MONTHLY)}
        if 'Service' in kinds:
            kinds['Service']['offers'] = offer
        else:
            v = site['service']
            g.append({'@type': 'Service', '@id': v['id'], 'name': v['name'], 'serviceType': 'AI phone agent',
                      'provider': {'@id': v['provider']}, 'areaServed': {'@type': 'Country', 'name': 'United States'}, 'offers': offer})
    if p.get('call'):
        n = dict(the_call(p['call'], re.match(r'https://[^/]+', p['url']).group(0)))
        g[:] = [x for x in g if '#call-' not in str(x.get('@id'))] + [n]
    if 'WebPage' in kinds and p.get('capsule'):
        kinds['WebPage']['dateModified'] = REVIEWED
    if json.dumps(d, ensure_ascii=False) != was:
        ind = '\n' + json.dumps(d, ensure_ascii=False, indent=2) + '\n' if raw.startswith('\n') else json.dumps(d, ensure_ascii=False)
        s = s[:a] + ind + s[b:]
    if p.get('capsule'):
        s = re.sub(r'(<p class="(?:ans|answer)-reviewed">Last reviewed: )\d{4}-\d\d-\d\d(</p>)', r'\g<1>%s\g<2>' % REVIEWED, s)
    return s


def head_at(s):
    """Where a <style> goes: before the entity graph, which scripts/entity_schema.py keeps last in <head>."""
    k = s.find('<!-- ENTITY:GRAPH -->')
    return k if 0 <= k < s.index('</head>') else s.index('</head>')


def put_css(s, sid, css):
    i = s.find('<style id="%s">' % sid)
    if i >= 0:
        e = s.index('</style>', i) + 8
        if i < head_at(s):
            return s[:i] + css + s[e:]
        s = s[:i] + s[e + (s[e:e + 1] == '\n'):]
    k = head_at(s)
    return s[:k] + css + '\n' + s[k:]


def build(s, p, rel):
    host = re.match(r'https://[^/]+', p['url']).group(0)
    site = SITES[host]
    if p.get('capsule'):
        s = (mount_answer if '/answers/' in p['url'] and p.get('kind') != 'money' else mount_money)(s, p, site, rel)
        s = mount_faq(s, p, rel)
        s = put_css(s, 'dp27-css', DP_CSS)
        if (p.get('compare') or p.get('call')) and ('dp27c-css' in s or 'dp27-tx' in s):
            s = put_css(s, 'dp27c-css', CALL_CSS)
    return data(s, p, site, rel)


def same(a, b):
    """Equal but for the cache token on a recording: the stamp tool owns that token."""
    cut = lambda x: re.sub(r'(\.(?:mp3|m4a))\?v=[\w.-]+', r'\1', x)
    return cut(a) == cut(b)


def main():
    write, check = '--write' in sys.argv, '--check' in sys.argv
    changed = 0
    pages = json.load(open(DATA, encoding='utf-8'))
    for p in pages:
        f = os.path.join(ROOT, p['file'])
        s = open(f, encoding='utf-8', newline='').read()
        n = build(s, p, p['file'])
        if build(n, p, p['file']) != n:
            fail(p['file'], 'a second run would change it again')
        if not same(n, s):
            changed += 1
            if write:
                open(f, 'w', encoding='utf-8', newline='').write(n)
            elif not check:
                print('would change', p['file'], '%+d' % (len(n) - len(s)))
            else:
                print('STALE', p['file'])
    print('%d page(s) in the words file, %d %s' % (len(pages), changed, 'written' if write else 'to write'))
    sys.exit(1 if check and changed else 0)


if __name__ == '__main__':
    main()
