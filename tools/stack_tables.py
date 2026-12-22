#!/usr/bin/env python3
"""BOX-027 (Dec 22 2026): inner-page tables turn into stacked cards on phones.

A wide table inside a sideways scroller is cut off at 390 px. This adds the class `stk27`
to the table, writes each column's heading on its cells (`data-h`) and puts one small
style block in the page head. From 641 px up nothing changes.

  python3 tools/stack_tables.py --write     both this repo and any page passed as an argument
  python3 tools/stack_tables.py --check     exit 1 when a listed page is out of step

The three homepages, /pricing and the `dp27` drawers carry their own phone layout and are
left alone. Same file in the aivoiceagency and aichauffeur repos.
"""
import html, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
WRAPS = ('cmp27-tbl', 'cmp6-scroll', 'tbl-wrap', 'tbl', 'fl-cmpw')    # sideways scrollers around a table
SKIP = ('legacy', 'infra', 'preview', 'proposal', 'site', 'staging', 'templates', 'node_modules', 'hq', 'command-board', 'pdf')
OWN = ('compare/index.html', 'pricing/index.html')               # already stack in their own way
CSS = ('<style id="stk27-css">@media (max-width:640px){'
       'table.stk27,.stk27 tbody,.stk27 tr,.stk27 th,.stk27 td,.stk27 caption{display:block;width:auto;min-width:0!important;max-width:none;white-space:normal;overflow-wrap:anywhere}'
       'table.stk27{width:100%}'
       '.stk27 thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}'
       '.stk27 tbody tr{border:0;border-top:1px solid rgba(127,132,150,.5);padding:12px 14px}'
       '.stk27 tbody th,.stk27 tbody td{border:0;padding:0;text-align:left;font-size:16px;line-height:1.5}'
       '.stk27 tbody td{margin:8px 0 0}'
       '.stk27 tbody tr>:first-child{margin:0;font-weight:700;font-size:17px;background:transparent}'
       '.stk27 td[data-h]::before{content:attr(data-h);display:block;font-size:13px;line-height:1.4;font-weight:700;letter-spacing:0;text-transform:none;font-family:inherit;color:inherit}'
       '.tbl-hint{display:none}}</style>')
TAG = re.compile(r'<[^>]+>')


def words(x):
    return re.sub(r'\s+', ' ', html.unescape(TAG.sub(' ', x))).strip()


def table(t):
    head = re.search(r'<thead\b.*?</thead>', t, re.S)
    if not head or re.search(r'\b(?:col|row)span=', t):
        return t
    heads = [words(x) for x in re.findall(r'<th\b[^>]*>(.*?)</th>', head[0], re.S)]
    if len(heads) < 3:
        return t
    o = re.match(r'<table\b[^>]*>', t)[0]
    if 'stk27' not in o:
        n = re.sub(r'class="([^"]*)"', r'class="\1 stk27"', o, count=1) if 'class="' in o else o[:-1] + ' class="stk27">'
        t = n + t[len(o):]
    k = t.index('</thead>')

    def row(m):
        i = [-1]

        def cell(c):
            i[0] += 1
            tag, attrs = c[1], re.sub(r'\s+data-h="[^"]*"', '', c[2])
            if tag == 'th' or not i[0] or i[0] >= len(heads) or not heads[i[0]]:
                return '<%s%s>' % (tag, attrs)
            return '<td%s data-h="%s">' % (attrs, html.escape(heads[i[0]], quote=True))
        return re.sub(r'<(t[hd])\b([^>]*)>', cell, m[0])
    return t[:k] + re.sub(r'<tr\b.*?</tr>', row, t[k:], flags=re.S)


def page(s):
    out, pos, hit = [], 0, 0
    for m in re.finditer(r'<div\b[^>]*class="([^"]*)"[^>]*>\s*(?=<table\b)', s):
        if not set(m[1].split()) & set(WRAPS) or m.end() < pos:
            continue
        e = s.index('</table>', m.end()) + 8
        new = table(s[m.end():e])
        if 'stk27' in new:
            hit += 1
            out += [s[pos:m.end()], new]
            pos = e
    s = ''.join(out) + s[pos:]
    if hit:
        k = s.find('<!-- ENTITY:GRAPH -->')  # the entity graph stays last in <head>
        k = k if 0 <= k < s.index('</head>') else s.index('</head>')
        m = re.search(r'<style id="stk27-css">.*?</style>', s, re.S)
        if m and m.start() < k:
            s = s[:m.start()] + CSS.rstrip('\n') + s[m.end():]
        else:
            s = s[:k] + CSS.rstrip('\n') + '\n' + s[k:]
    return s, hit


def main():
    write = '--write' in sys.argv
    n = stale = 0
    for f in sorted(ROOT.rglob('*.html')):
        r = f.relative_to(ROOT).as_posix()
        if r in OWN or any(p.startswith(SKIP) for p in r.split('/')[:-1]):
            continue
        s = f.read_bytes().decode('utf-8')
        if not any(w in s for w in WRAPS):
            continue
        new, hit = page(s)
        n += bool(hit)
        if new != s:
            stale += 1
            if write:
                f.write_bytes(new.encode('utf-8'))
            print(('wrote ' if write else 'stale ') + r, hit)
    print('%d pages with stacked tables, %d %s' % (n, stale, 'written' if write else 'to write'))
    sys.exit(0 if write or not stale else 1)


if __name__ == '__main__':
    main()
