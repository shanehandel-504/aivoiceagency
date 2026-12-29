#!/usr/bin/env python3
"""tools/desktop_call_mount.py · Dec 28 2026 · phone-number links that work on a computer, on every page

A computer has nothing to dial with, so a click on a phone link did nothing on the pages that did not load desktop-call.js.
That file starts the live browser talk in the same button. This tool keeps its one tag on every page that needs it:
  - every page in the three sitemaps that has a phone link
  - every page that already carries the tag (ad pages, thank-you pages, previews), so the version is the same everywhere
  - the pages in EXTRA
What it writes: one script tag, by plain text insert, never a pattern replace. A tag that is there is rewritten in place. A new tag
goes right before the Push to talk tag, or before </head>. After-call pages, deal rooms and the archive are never touched.
/demo/ is left alone: its own talk button uses an older talk file, and two talk files on one page could run two talks.
The homepage copies /preview-round2/ and /preview-master-2028/ get the tag from tools/preview_round2.py.

Run:  python3 tools/desktop_call_mount.py [--aic ../aichauffeur]            check only, exit 1 when a page is out of step
      python3 tools/desktop_call_mount.py [--aic ../aichauffeur] --write    add or refresh the tag, and copy the file to the other two sites
"""
import argparse, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from push_talk_mount import REPO, SCRIPT, pages

FILE = 'desktop-call.js'; TOKEN = 'dc3'
SRC = {'ava': '/js/' + FILE, 'ai100x': '/assets/js/' + FILE, 'aic': '/assets/' + FILE}
SKIP = ('your-call/', 'trip/', 'your-plan/', 'proposal/', 'legacy/', 'hq/', 'docs/', 'reports/', 'node_modules/', '.git/', '.claude/',
        'tools/go-template.html', 'tools/go-thanks-template.html')   # page makers, not pages: the rest of tools/ holds real public pages
EXTRA = {'ava': ['booked/index.html', 'live/index.html', 'look/index.html', 'pitch/index.html', 'try/index.html', 'intake/index.html', 'chatgpt-example/index.html',
                 'shane/index.html', 'tanya/index.html'],
         'ai100x': ['dealership-bdc-ai-phone-room/index.html'], 'aic': ['scope/index.html']}


def tag(key):
    return '<script defer src="%s?v=%s"></script>\n' % (SRC[key], TOKEN)


def carriers(key, root):
    """Pages that already load the file."""
    out = []
    for base, dirs, files in os.walk(root):
        rel = os.path.relpath(base, root).replace(os.sep, '/'); rel = '' if rel == '.' else rel + '/'
        dirs[:] = [x for x in dirs if not (rel + x + '/').startswith(SKIP) and not (key == 'ava' and rel + x == 'ai100x')]
        for f in files:
            if f.endswith('.html') and any(FILE in m.group(1) for m in SCRIPT.finditer(open(os.path.join(base, f), encoding='utf-8', newline='').read())): out.append(rel + f)
    return out


def mount(html, key):
    """-> (new html or None when nothing changes, what was done) · raises ValueError when the page cannot take the tag."""
    want = tag(key); mine = [m for m in SCRIPT.finditer(html) if FILE in m.group(1)]
    if len(mine) > 1: raise ValueError('the tag is on the page %d times' % len(mine))
    if mine:
        m = mine[0]; old = m.group(0)
        if old.strip() == want.strip(): return None, 'has it'
        return html[:m.start()] + want.rstrip('\n') + ('\n' if old.endswith('\n') else '') + html[m.end():], 'refreshed'
    if 'href="tel:' not in html: return None, 'no phone link'
    pt = [m for m in SCRIPT.finditer(html) if 'push-talk-2027.js' in m.group(1)]
    if pt: i = pt[0].start(); return html[:i] + want + html[i:], 'added before the Push to talk tag'
    if html.count('</head>') != 1: raise ValueError('</head> not found exactly once')
    i = html.index('</head>'); return html[:i] + want + html[i:], 'added before </head>'


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--aic', default=os.path.join(REPO, '..', 'aichauffeur')); ap.add_argument('--write', action='store_true')
    a = ap.parse_args()
    sites = [('ava', REPO), ('ai100x', os.path.join(REPO, 'ai100x')), ('aic', os.path.abspath(a.aic))]
    src = open(os.path.join(REPO, 'js', FILE), 'rb').read(); errs = []; todo = 0; total = 0
    for key, root in sites:
        if not os.path.isfile(os.path.join(root, 'sitemap.xml')): print('%-6s site folder not found, skipped (%s)' % (key, root)); continue
        at = os.path.join(root, SRC[key].lstrip('/'))
        if not os.path.isfile(at) or open(at, 'rb').read() != src:
            if a.write: open(at, 'wb').write(src); print('%-6s file copied to %s' % (key, SRC[key]))
            else: todo += 1; print('%-6s %s is not the same file' % (key, SRC[key]))
        have = 0; done = []
        for rel in sorted(set(pages(root) + EXTRA[key] + carriers(key, root))):
            if rel.startswith(SKIP) or (key == 'ava' and rel.startswith('ai100x/')): continue
            p = os.path.join(root, rel); html = open(p, encoding='utf-8', newline='').read()
            try: new, what = mount(html, key)
            except ValueError as e: errs.append('%s: %s: %s' % (key, rel, e)); continue
            if new is None: have += what == 'has it'; continue
            done.append((rel, what))
            if a.write:
                if new.count(FILE + '?v=') != 1 or abs(len(new) - len(html)) > 120: errs.append('%s: %s: the change looked wrong, page left alone' % (key, rel)); continue
                open(p, 'w', encoding='utf-8', newline='').write(new)
        total += have + len(done); todo += len(done)
        print('%-6s %d pages carry it · %d already in step · %d %s' % (key, have + len(done), have, len(done), 'written now' if a.write else 'still need it'))
        kinds = {}
        for rel, what in done: kinds.setdefault(what, []).append(rel)
        for what, r in sorted(kinds.items()): print('         %s %d pages: %s%s' % ('+' if a.write else '-', len(r), what, '' if what == 'refreshed' else ' (' + ', '.join(r) + ')'))
    for e in errs: print('STOP ' + e)
    if errs: sys.exit(2)
    if todo and not a.write: print('OUT OF STEP: %d (run with --write)' % todo); sys.exit(1)
    print('%d pages, every phone link works on a computer' % total)


if __name__ == '__main__':
    main()
