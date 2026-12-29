#!/usr/bin/env python3
"""Page depth and quality audit. Reads the files, never the network. Same file in both repos.

    python3 scripts/seo_quality_audit.py              one line per page that needs work, then totals
    python3 scripts/seo_quality_audit.py --all        one line per page
    python3 scripts/seo_quality_audit.py --gate       exit 1 when a hub page misses a rule
    python3 scripts/seo_quality_audit.py --json f     writes every measurement to f

Hub pages are the homepages plus every page with a four-way table in tools/depth27.json.
Rules for a hub page:
  words     450 or more crawlable words (closed native drawers count, they are in the HTML)
  overlap   under 65 percent. Share of a page's 5-word runs that also sit on its closest sibling,
            header, nav and footer left out. A high number means two pages say the same thing.
  capsule   one 45 to 55 word answer with the price line and a tap-to-call link. Since Dec 25 2026 (one price card per
            priced page) the price line outside the card reads "One monthly price plus talk time"; /pricing and cost
            answers keep "$497/month + talk time".
  table     a real <table> with column headers
  data      Service with a 497.00 USD Offer, parses, no VideoObject, no Person
  head      one h1, self canonical, title 30 to 60 characters with no phone digits,
            description 110 to 160 characters
"""
import html, json, os, re, sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIN_WORDS, MAX_OVERLAP = 450, 65
# titles Shane worded himself: the length rule does not apply
OWNER_TITLES = {'AI100X · Multi-Location AI Phone Rooms | $497/month + talk time'}
SITES = [('https://aivoiceagency.ai', ''), ('https://ai100x.ai', 'ai100x')] if os.path.isdir(os.path.join(ROOT, 'ai100x')) \
    else [('https://aichauffeur.ai', '')]


def pages():
    """(url, file) for every address in each site's sitemap"""
    rew = {}
    v = os.path.join(ROOT, 'vercel.json')
    if os.path.exists(v):
        for r in json.load(open(v, encoding='utf-8')).get('rewrites', []):
            if isinstance(r.get('source'), str) and '(' not in r['source'] and ':' not in r['source']:
                rew[r['source'].rstrip('/')] = r['destination']
    for host, sub in SITES:
        base = os.path.join(ROOT, sub)
        for u in re.findall(r'<loc>([^<]+)</loc>', open(os.path.join(base, 'sitemap.xml'), encoding='utf-8').read()):
            p = u.strip()[len(host):].split('?')[0].strip('/')
            for c in (p + '/index.html' if p else 'index.html', p + '.html', p, rew.get('/' + p, '').lstrip('/')):
                f = os.path.join(base, c)
                if c and c.endswith('.html') and os.path.isfile(f):
                    yield host, u.strip(), f
                    break
            else:
                yield host, u.strip(), None


def text(t):
    t = re.sub(r'<(script|style|template|noscript|svg)\b.*?</\1>', ' ', t, flags=re.S | re.I)
    t = re.sub(r'<!--.*?-->', ' ', t, flags=re.S)
    t = re.sub(r'</?(b|strong|em|i|a|span|u|small|sup|sub|abbr|time|mark)\b[^>]*>', '', t)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t))).strip()


def main_of(s):
    b = s[s.find('<body'):]
    # the Ask Chirp box and the moving dashboard card repeat on many pages and carry data-nosnippet: they are chrome, not page words
    b = re.sub(r'<section\b[^>]*\sdata-nosnippet\b[^>]*>.*?</section>', ' ', b, flags=re.S)
    m = re.search(r'<main\b.*</main>', b, re.S)
    return m.group(0) if m else re.sub(r'<(nav|footer|header)\b.*?</\1>', ' ', b, flags=re.S)


def nodes(s, bad):
    out = []
    for x in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', s, flags=re.S):
        try:
            d = json.loads(x)
        except ValueError as e:
            bad.append('search data does not parse: %s' % e)
            continue
        for n in (d if isinstance(d, list) else d.get('@graph', [d])):
            out.append(n)
    return out


def types_in(o):
    if isinstance(o, dict):
        t = o.get('@type')
        yield from ([t] if isinstance(t, str) else t or [])
        for v in o.values():
            yield from types_in(v)
    elif isinstance(o, list):
        for v in o:
            yield from types_in(v)


def runs(t, n=5):
    w = re.findall(r"[a-z0-9$']+", t.lower())
    return {tuple(w[i:i + n]) for i in range(len(w) - n + 1)}


def capsule(m):
    """best 45 to 55 word paragraph with the price line and a tel link"""
    best = None
    for x in re.finditer(r'<p\b[^>]*>(.*?)</p>', m, re.S):
        if 'href="tel:' in x[1]:
            t = text(x[1])
            if '$497/month + talk time' in t or 'One monthly price plus talk time' in t:
                n = len([w for w in t.split() if re.search(r'\w', w)])
                if 45 <= n <= 55:
                    return n
                best = best or n
    return -best if best else 0


def family(u, host):
    p = u[len(host):].strip('/').split('/')
    return p[0] if len(p) > 1 else '(top)'


def measure():
    hubs = {h + '/' for h, _ in SITES}
    d = os.path.join(ROOT, 'tools', 'depth27.json')
    if os.path.exists(d):
        hubs |= {p['url'] for p in json.load(open(d, encoding='utf-8')) if p.get('compare')}
    hubs |= {u for h, _ in SITES for u in (h + '/pricing', h + '/pricing/')}
    out, shing = [], {}
    for host, u, f in pages():
        r = dict(url=u, file=f and os.path.relpath(f, ROOT), host=host, hub=u in hubs, fix=[])
        out.append(r)
        if not f:
            r['fix'].append('no file for this address')
            continue
        s = open(f, encoding='utf-8').read()
        m = main_of(s)
        t = text(m)
        shing[u] = runs(t)
        ld = nodes(s, r['fix'])
        ty = set(types_in(ld))
        title = html.unescape((re.search(r'<title[^>]*>(.*?)</title>', s, re.S) or ['', ''])[1]).strip()
        desc = html.unescape((re.search(r'<meta[^>]+name="description"[^>]+content="([^"]*)"', s) or ['', ''])[1]).strip()
        can = (re.search(r'<link[^>]+rel="canonical"[^>]+href="([^"]+)"', s) or ['', ''])[1]
        r.update(words=len(t.split()), capsule=capsule(m), tables=len(re.findall(r'<table\b.*?<th\b', m, re.S)), drawers=m.count('<details'),
                 title=title, title_len=len(title), desc_len=len(desc), h1=len(re.findall(r'<h1\b', m)) or len(re.findall(r'<h1\b', s)),
                 offer=any(isinstance(o, dict) and str(o.get('price')) == '497.00' for n in ld if isinstance(n, dict) and n.get('@type') == 'Service'
                           for o in (n.get('offers') if isinstance(n.get('offers'), list) else [n.get('offers')])),
                 faq='FAQPage' in ty, audio='AudioObject' in ty)
        for k in ('VideoObject', 'Person'):
            if k in ty:
                r['fix'].append('%s in the search data' % k)
        if '<video' in s:
            r['fix'].append('video tag')
        if 'noindex' in (re.search(r'<meta[^>]+name="robots"[^>]*>', s) or [''])[0]:
            r['fix'].append('in the sitemap but noindex')
        if can != u:
            r['fix'].append('canonical is %s' % (can or 'missing'))
        if r['h1'] != 1:
            r['fix'].append('%d h1' % r['h1'])
        if re.search(r'\d{3}[-. )]+\d{3}[-. ]\d{4}', title):
            r['fix'].append('phone digits in the title')
    fam = defaultdict(list)
    for r in out:
        if r['url'] in shing:
            fam[(r['host'], family(r['url'], r['host']))].append(r)
    for g in fam.values():
        for r in g:
            a, best = shing[r['url']], (0, '')
            for q in g:
                if q is not r and a:
                    best = max(best, (len(a & shing[q['url']]) / len(a) * 100, q['url']))
            r['overlap'], r['closest'] = round(best[0]), best[1]
            if r['overlap'] >= MAX_OVERLAP:
                r['fix'].append('%d%% the same as %s' % (r['overlap'], r['closest'][len(r['host']):]))
            if r['hub']:
                if r['words'] < MIN_WORDS: r['fix'].append('%d words' % r['words'])
                if r['capsule'] <= 0: r['fix'].append('no 45 to 55 word answer (%d)' % -r['capsule'])
                if not r['tables']: r['fix'].append('no table')
                if not r['offer']: r['fix'].append('no 497.00 Offer')
                if not 30 <= r['title_len'] <= 60 and r['title'] not in OWNER_TITLES: r['fix'].append('title %d characters' % r['title_len'])
                if not 110 <= r['desc_len'] <= 160: r['fix'].append('description %d characters' % r['desc_len'])
    return out


def main():
    a = sys.argv[1:]
    out = measure()
    for r in sorted(out, key=lambda r: (not r['hub'], r['url'])):
        if r['fix'] or '--all' in a:
            print('%s %4s words %3s%% %s  %s' % ('HUB ' if r['hub'] else '    ', r.get('words', '-'), r.get('overlap', '-'), r['url'].replace('https://', ''),
                                                '; '.join(r['fix']) or 'ok'))
    ok = [r for r in out if r.get('words', 0) >= MIN_WORDS]
    hubs = [r for r in out if r['hub']]
    bad = [r for r in hubs if r['fix']]
    print('\n%d pages · %d with %d+ words · highest overlap %d%% · %d with a table · %d with a 45 to 55 word answer · %d with the 497.00 Offer'
          % (len(out), len(ok), MIN_WORDS, max(r.get('overlap', 0) for r in out), sum(1 for r in out if r.get('tables')),
             sum(1 for r in out if r.get('capsule', 0) > 0), sum(1 for r in out if r.get('offer'))))
    print('%d hub pages · %d pass · %d to fix' % (len(hubs), len(hubs) - len(bad), len(bad)))
    if '--json' in a:
        json.dump(out, open(a[a.index('--json') + 1], 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    sys.exit(1 if '--gate' in a and (bad or any(r['fix'] for r in out if 'overlap' in r and r['overlap'] >= MAX_OVERLAP)) else 0)


if __name__ == '__main__':
    main()
