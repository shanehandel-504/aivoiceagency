#!/usr/bin/env python3
"""The four-row envelope footer (Shane, Dec 28 2026, Prompt 4 item 3). One footer per brand, on every page.

  Row 1  brand name, one-tap call, Book Your Discovery Call
  Row 2  Pricing, Privacy, Terms, SMS Policy, Pause motion
  Row 3  a closed <details> "Explore All Pages +" with every page link, in the HTML from the first byte
  Row 4  who built it, the trademark line, and the three-brand family links

  python3 tools/envelope_footer.py --aic ../aichauffeur            check, exit 1 when a page is out of step
  python3 tools/envelope_footer.py --aic ../aichauffeur --write    write the pages

The link lists live in tools/envelope-footer.json. Every page of a brand carries the brand's whole list,
so a page never loses a link when its old footer goes. The three homepages wear the same rows in their own
classes (.cf .cf4, styled by clean-2027.css); inner pages use .ef (styled by env-foot-2028.css, one small
file, linked inside the footer so it works on every page family).

Left alone on purpose: /book pages (one job, two short lines), the after-call pages, deal rooms, ad landers
under /go/, private and noindex pages, /deck (its last slide), previews and legacy copies.
tools/stamp.py (AVA) and tools/stamp_chauffeur.py (AI Chauffeur) use this footer too, so a later stamp keeps it."""
import html
import io
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LISTS = json.load(io.open(os.path.join(HERE, 'envelope-footer.json'), encoding='utf-8'))
CSS_V = 'ef1'
TM = '<span translate="no">%s</span>™'
BRANDS = {
    'ava': dict(name='AI Voice Agency', town=' · Kewaskum, Wisconsin',   # the town was in the old inner footer: a local search fact, kept
                tel='+14142408930', num='(414) 240-8930', book='/book?brand=ava', price='/pricing',
                legal=('/privacy', '/terms.html', '/sms-policy.html'), site='aivoiceagency.ai',
                line='Built by U.S. Phone-Room Operators — 30 years in business, 25 years running high-volume phone rooms.',
                tm=TM % 'Google Maps' + ' and ' + TM % 'Google Calendar' + ' are trademarks of Google LLC.'),
    'ai100x': dict(name='AI100X', tel='+14142408930', num='(414) 240-8930', book='/book/?brand=ai100x', price='/#start',
                   legal=('/privacy', '/terms', '/sms-policy'), site='ai100x.ai',
                   line='Built by U.S. Phone-Room Operators — 30 years in business, 25 years running high-volume phone rooms.',
                   tm=TM % 'Google Maps' + ' is a trademark of Google LLC.'),
    'aic': dict(name='AI Chauffeur', tel='+14147750019', num='(414) 775-0019', book='/book/?brand=aic', price='/pricing/',
                legal=('/privacy/', '/terms/', '/sms-policy/'), site='aichauffeur.ai',
                line='Built by Fleet &amp; Phone-Room Operators — 30 years in business, 25 years running high-volume phone rooms, 14-year 25-car limousine fleet operator.',
                tm=TM % 'Google Maps' + ' and ' + TM % 'Google Calendar' + ' are trademarks of Google LLC.'),
}
SITES = ('aivoiceagency.ai', 'aichauffeur.ai', 'ai100x.ai')


def norm(href):
    p = href.split('?')[0].split('#')[0]
    return re.sub(r'(/index)?\.html$', '', p).rstrip('/') or '/'


def family(brand):
    # one line, all three names. The page's own brand opens its own homepage.
    return ' · '.join('<a href="%s" data-event="family_click_footer">%s</a>' % ('/' if s == BRANDS[brand]['site'] else 'https://%s/' % s, s) for s in SITES)


def footer(brand, page='/', home=False):
    """The whole <footer>, for one page address."""
    b = BRANDS[brand]
    k = (lambda n: n) if home else (lambda n: {'cf-r1': 'ef-r1', 'ft-b': 'ef-b', 'cf-go': 'ef-go', 'cf-call': 'ef-call', 'cf-book': 'ef-book', 'cf-all': 'ef-all',
                                                'cf-cols': 'ef-cols', 'dirl': 'ef-l', 'fl-hubs': 'ef-hubs', 'cf-legal': 'ef-legal', 'cf-pm': 'ef-pm', 'legal': 'ef-fine', 'fam': 'fam'}[n])
    me = norm(page)

    def link(href, text, ev=''):
        here = ' aria-current="page"' if not home and norm(href) == me and '#' not in href else ''
        return '<li><a href="%s"%s%s>%s</a></li>' % (href, here, ' data-event="%s"' % ev if ev else '', text)
    cols = []
    for g in LISTS[brand]:
        ul = '<ul class="%s">%s</ul>' % (k('dirl'), ''.join(link(*x) for x in g['links']))
        if g.get('fold'):
            cols.append('<div><details class="%s"><summary>%s</summary>%s</details></div>' % (k('fl-hubs'), g['title'], ul))
        else:
            cols.append('<div>%s%s</div>' % ('<h4>%s</h4>' % g['title'] if home else '<p class="ef-h">%s</p>' % g['title'], ul))
    head = ('<footer class="cf cf4" aria-label="%s footer"><div class="wrap">' % b['name'] if home else
            '<footer class="ef" id="ef28" data-b="%s" data-rail-hide aria-label="%s footer"><link rel="stylesheet" href="/assets/css/env-foot-2028.css?v=%s"><div class="ef-w">' % (brand, b['name'], CSS_V))
    name = '<p class="ft-b">%s</p>' % b['name'] if home else '<p class="ef-b"><a href="/">%s</a></p>' % b['name']
    out = [
        head,
        '<div class="%s">%s<nav class="%s" aria-label="Start here"><a class="%s" href="tel:%s" data-event="tel_tap_footer">Call %s</a><a class="%s" href="%s" data-event="book_click_footer">Book Your Discovery Call</a></nav></div>'
        % (k('cf-r1'), name, k('cf-go'), k('cf-call'), b['tel'], b['num'], k('cf-book'), b['book']),
        '<nav class="%s" aria-label="Pricing and policies"><a href="%s" data-event="pricing_click_footer">Pricing</a><a href="%s">Privacy</a><a href="%s">Terms</a><a href="%s">SMS Policy</a><span class="%s" data-lw-pause></span></nav>'
        % ((k('cf-legal'), b['price']) + b['legal'] + (k('cf-pm'),)),
        '<details class="%s"><summary>Explore All Pages +</summary>' % k('cf-all'),
        '<div class="%s">' % k('cf-cols'),
    ] + cols + [
        '</div>',
        '</details>',
        '<p class="%s">© 2026 %s · %s · Serving All 50 U.S. States</p>' % (k('legal'), b['name'] + b.get('town', ''), b['line']),
        '<p class="fam">%s Platform family: <span>%s</span></p>' % (b['tm'], family(brand)),
        '</div></footer>',
    ]
    return '\n'.join(out)


# ---------------------------------------------------------------- pages
# rates/ and reserve/ on aichauffeur.ai answer with a redirect, so nobody ever sees a footer there
SKIP = re.compile(r'(^|/)(rates/index\.html$|reserve/index\.html$|legacy|preview[^/]*|docs|reports|staging|infra|templates|proposal|site|go|book|your-call|your-plan|trip|deck|portal|scope|try|demo|next|cockpit|brand|work|hq|studio|shane|booked|intake|pdf|\.claude)(/|$)|^tools/(?!.*/index\.html$)')
FOOT = re.compile(r'<footer\b[\s\S]*?</footer>')
F360 = re.compile(r'<!-- F360:START -->\s*<footer\b[\s\S]*?</footer>\s*<!-- F360:END -->\n?|<footer class="f360"[\s\S]*?</footer>\s*(?:<!-- F360:END -->\n?)?')


def address(rel):
    return '/' + re.sub(r'(^|/)index\.html$', '', rel).replace('.html', '') if rel != 'index.html' else '/'


def fix(s, brand, rel):
    """One page in, one page out. Every footer on the page becomes the one envelope footer, where the last one stood."""
    home = rel == 'index.html'
    if not home and re.search(r'<meta[^>]+name="robots"[^>]+noindex', s, re.I):
        return s
    if brand == 'aic' and not home:   # the contact strip that used to sit on top of the link footer
        if len(FOOT.findall(s)) > 1:
            s = F360.sub(lambda m: '', s, count=1)
        else:
            s = s.replace('<!-- F360:START -->\n', '').replace('<!-- F360:END -->\n', '').replace('\n<!-- F360:END -->', '')
    hits = list(FOOT.finditer(s))
    if len(hits) != 1:
        raise SystemExit('%s %s: %d footers' % (brand, rel, len(hits)))
    a, z = hits[0].span()
    return s[:a] + footer(brand, address(rel), home) + s[z:]


def pages(aic):
    for brand, repo, sub in (('ava', ROOT, ''), ('ai100x', ROOT, 'ai100x/'), ('aic', aic, '')):
        if not repo:
            continue
        for f in subprocess.check_output(['git', '-C', repo, 'ls-files', '--cached', '--others', '--exclude-standard', '*.html'], text=True).split('\n'):
            if not f or (brand == 'ava' and f.startswith('ai100x/')) or not f.startswith(sub):
                continue
            rel = f[len(sub):]
            if SKIP.search(rel):
                continue
            yield brand, os.path.join(repo, f), rel


def main():
    args = sys.argv[1:]
    aic = os.path.abspath(args[args.index('--aic') + 1]) if '--aic' in args else None
    write = '--write' in args
    n = off = 0
    for brand, path, rel in pages(aic):
        with io.open(path, encoding='utf-8', newline='') as fh:
            s = fh.read()
        if '<footer' not in s:
            continue
        new = fix(s, brand, rel)
        if 'id="ef28"' in new or rel == 'index.html':
            n += 1
        if new != s:
            off += 1
            print(('wrote  ' if write else 'OUT OF STEP  ') + brand + ' ' + rel)
            if write:
                with io.open(path, 'w', encoding='utf-8', newline='') as fh:
                    fh.write(new)
    print('envelope footer: %d pages carry it, %d %s' % (n, off, 'written' if write else 'out of step'))
    return 0 if write or not off else 1


if __name__ == '__main__':
    sys.exit(main())
