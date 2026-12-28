#!/usr/bin/env python3
"""The whole search check in one run. Reads the files, never the network. Same file in both repos.

    python3 scripts/seo_full_audit.py            what needs work, then totals
    python3 scripts/seo_full_audit.py --gate     exit 1 when a hard rule fails
    python3 scripts/seo_full_audit.py --links    inbound links for every page, fewest first
    python3 scripts/seo_full_audit.py --json f   writes everything to f

Hard rules (FAIL): hub page rules from seo_quality_audit.py · search data parses · no dangling @id ·
  no VideoObject, no Person · sitemap address = canonical = a page Google may index · no broken link
  inside the site · every page has at least one link · one footer with
  one brand · brand-facts.json is there, parses and is named in both llms files.
Soft notes (NOTE): title 50 to 60 characters, description 130 to 155, links to a sister site,
  fewer than three links from the body of other pages, two pages with the same title or description.
"""
import html, json, os, re, sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seo_quality_audit as q

HOSTS = ('https://aivoiceagency.ai', 'https://ai100x.ai', 'https://aichauffeur.ai')


def rules():
    """addresses vercel.json answers without a file of the same name"""
    red, rew = [], []
    f = os.path.join(q.ROOT, 'vercel.json')
    for sub in {'', *[s for _, s in q.SITES]}:
        f = os.path.join(q.ROOT, sub, 'vercel.json')
        if os.path.exists(f):
            v = json.load(open(f, encoding='utf-8'))
            for k, out in (('redirects', red), ('rewrites', rew)):
                for r in v.get(k, []):
                    src = r.get('source', '')
                    try:
                        out.append((sub, re.compile('^' + re.sub(r':\w+\*?', '.+', src).rstrip('/') + '/?$')))
                    except re.error:
                        pass
    return red, rew


def exists(sub, p, red, rew):
    p = p.split('?')[0].split('#')[0]
    base = os.path.join(q.ROOT, sub, p.strip('/'))
    if any(os.path.isfile(x) for x in (base, base + '.html', os.path.join(base, 'index.html'))):
        return True
    return any(s == sub and r.match(p) for s, r in red + rew) or p.startswith('/api/') or p.startswith('/_vercel')


def refs(o, defs, use, top=True):
    if isinstance(o, dict):
        if '@id' in o:
            (use if set(o) == {'@id'} else defs).add(o['@id'])
        for v in o.values():
            refs(v, defs, use, False)
    elif isinstance(o, list):
        for v in o:
            refs(v, defs, use, False)


def body_only(s):
    """page body with the header, nav and footer left out, so only links a writer placed count"""
    b = s[s.find('<body'):]
    for t in ('header', 'nav', 'footer'):
        b = re.sub(r'<%s\b.*?</%s>' % (t, t), ' ', b, flags=re.S)
    return re.sub(r'<(script|style)\b.*?</\1>', ' ', b, flags=re.S)


def main():
    rows = q.measure()
    red, rew = rules()
    site = {h: s for h, s in q.SITES}
    url = {r['url'].rstrip('/'): r for r in rows}
    fail, note, inb, anyw, dup = [], [], defaultdict(set), defaultdict(set), defaultdict(list)
    for r in rows:
        u = r['url']
        for x in r['fix']:
            (fail if r['hub'] or 'search data' in x or 'no file' in x else note).append((u, x))
        if not r['file']:
            continue
        s = open(os.path.join(q.ROOT, r['file']), encoding='utf-8').read()
        head = s[:s.find('<body')]
        can = (re.search(r'<link[^>]+rel="canonical"[^>]+href="([^"]+)"', head) or ['', ''])[1]
        if can != u:
            fail.append((u, 'canonical says %s' % (can or 'nothing')))
        if re.search(r'<meta[^>]+name="robots"[^>]+noindex', head):
            fail.append((u, 'noindex page in the sitemap'))
        if not 50 <= r['title_len'] <= 60 and r['title'] not in q.OWNER_TITLES:
            note.append((u, 'title %d characters: %s' % (r['title_len'], r['title'])))
        if not 130 <= r['desc_len'] <= 155:
            note.append((u, 'description %d characters' % r['desc_len']))
        dup['title', r['title']].append(u)
        bad = []
        defs, use = set(), set()
        for n in q.nodes(s, bad):
            refs(n, defs, use)
        for x in sorted(use - defs):
            if x.split('#')[0].rstrip('/') not in url or '#' in x:
                fail.append((u, 'search data points at %s, which is not on the page' % x))
        foot = re.findall(r'<footer\b.*?</footer>', s, re.S)
        ft = q.text(' '.join(foot))
        if not foot:
            fail.append((u, 'no footer'))
        elif len(re.findall('Platform family', ft)) > 1 or 'I run' in ft:
            fail.append((u, 'footer names more than one brand'))
        host = r['host']
        # the one family line at the bottom of the footer links the three sites (Shane, Dec 28 2026): not a stray link
        for h in re.findall(r'<a\b[^>]*?href="([^"]+)"', re.sub(r'<p class="fam">.*?</p>', '', s, flags=re.S)):
            h = html.unescape(h)
            if h.startswith('/') and not h.startswith('//'):
                h = host + h
            if not h.startswith(HOSTS):
                continue
            to = next(x for x in HOSTS if h.startswith(x))
            if to != host:
                if not re.search(r'/book|/privacy|/terms|/sms-policy', h):
                    note.append((u, 'link to a sister site: %s' % h.split('?')[0]))
            elif not exists(site[host], h[len(host):] or '/', red, rew):
                fail.append((u, 'broken link %s' % h))
        for box, part in ((inb, body_only(s)), (anyw, s)):
            for h in re.findall(r'<a\b[^>]*?href="([^"]+)"', part):
                h = html.unescape(h).split('#')[0].split('?')[0]
                h = (host + h if h.startswith('/') else h).rstrip('/')
                if h in url and h != u.rstrip('/'):
                    box[h].add(u)
    for r in rows:
        k = r['url'].rstrip('/')
        n = len(inb[k])
        r['inbound'] = n
        if k in HOSTS:
            continue
        if not anyw[k]:
            fail.append((r['url'], 'no page links here'))
        elif n < 3 and not re.search('/(terms|privacy|sms-policy|book|deck)', k):
            note.append((r['url'], '%d link%s from the body of other pages' % (n, '' if n == 1 else 's')))
    for (k, v), us in dup.items():
        if len(us) > 1:
            note.append((us[0], 'same %s on %d pages: %s' % (k, len(us), v)))
    for host, sub in q.SITES:
        base = os.path.join(q.ROOT, sub)
        f = os.path.join(base, 'brand-facts.json')
        try:
            j = json.dumps(json.load(open(f, encoding='utf-8')))
            for w in ('#organization', '497.00', 'notAffiliatedWith'):
                if w not in j:
                    fail.append((host + '/brand-facts.json', 'missing %s' % w))
        except (OSError, ValueError) as e:
            fail.append((host + '/brand-facts.json', str(e)))
        for x in ('llms.txt', 'llms-full.txt'):
            if 'brand-facts.json' not in open(os.path.join(base, x), encoding='utf-8').read():
                fail.append((host + '/' + x, 'does not name brand-facts.json'))
    fail, note = list(dict.fromkeys(fail)), list(dict.fromkeys(note))
    if '--links' in sys.argv:
        for r in sorted(rows, key=lambda r: r['inbound']):
            print('%4d  %s' % (r['inbound'], r['url']))
    for u, x in fail:
        print('FAIL %s · %s' % (u, x))
    if '--quiet' not in sys.argv:
        for u, x in note:
            print('NOTE %s · %s' % (u, x))
    ok = [r for r in rows if r.get('words')]
    print('%d pages · %d with %d+ words · %d hub pages, %d clean · %d FAIL · %d NOTE' % (
        len(rows), sum(r['words'] >= q.MIN_WORDS for r in ok), q.MIN_WORDS, sum(r['hub'] for r in rows),
        sum(r['hub'] and not r['fix'] for r in rows), len(fail), len(note)))
    if '--json' in sys.argv:
        json.dump(dict(pages=rows, fail=fail, note=note, inbound={k: sorted(v) for k, v in inb.items()}),
                  open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1)
    if '--gate' in sys.argv and fail:
        sys.exit(1)


if __name__ == '__main__':
    main()
