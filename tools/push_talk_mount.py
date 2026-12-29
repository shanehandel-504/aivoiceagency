#!/usr/bin/env python3
"""tools/push_talk_mount.py · Dec 27 2026 · "Push to talk" on every page in the three sitemaps

Every page in a sitemap loads assets/js/push-talk-2027.js: the one small Chirp button at the bottom right and the voice
sheet it opens. That file brings its own styles, Chirp and the talk button code, so a page needs this one tag and no more.

What it writes: one script tag, by plain text insert, never a pattern replace. On a homepage (a page that loads
ava-home-2027.js) the tag goes right after that file. On every other page it goes right before </head>. The tag names the
site's brand, so a preview address shows the right colors and phone number. A page that already has the tag with the
current cache token and brand is left alone; a tag with an old token or brand is rewritten in place.
After-call pages and deal rooms are never touched (they are not in a sitemap, and the names below are skipped as well).
The /preview-round2/ and /preview-master-2028/ pages are copies of the homepages (tools/preview_round2.py) and get the tag from there.

Run:  python3 tools/push_talk_mount.py [--aic ../aichauffeur]            check only, exit 1 when a page is out of step
      python3 tools/push_talk_mount.py [--aic ../aichauffeur] --write    add or refresh the tag
"""
import argparse, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(HERE)
FILE = 'push-talk-2027.js'; SRC = '/assets/js/' + FILE; TOKEN = 'pt13'
NEEDS = ('assets/js/push-talk-2027.js', 'assets/css/push-talk-2027.css', 'assets/js/tap-talk-2027.js', 'assets/js/chirp-2027.js')
SKIP = ('your-call/', 'trip/', 'your-plan/', 'proposal/', 'preview-', 'legacy/', 'hq/', 'command-board/')
# Live pages that are not in a sitemap but still offer the button, so their version is kept in step here: the AVA booked
# page, and (Dec 28 2026, Shane: a phone offers a real call and Push to talk) the AI Chauffeur ad pages and booking thanks page.
EXTRA = {'ava': ['booked/index.html'],
         'aic': ['book/thanks/index.html', 'go/index.html'] + ['go/%s/index.html' % s for s in (
             'a-to-z-dispatch', 'after-hours', 'ai-phone-agent', 'black-car', 'fasttrak', 'gnet', 'hudson', 'limo-answering-service', 'limo-anywhere',
             'limo-software', 'limoexpress', 'livery-coach', 'moovs', 'ridebits', 'santacruz')]}
SCRIPT = re.compile(r'<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*</script>\n?', re.I)


def pages(root):
    """The site's own sitemap, as files on disk."""
    sm = os.path.join(root, 'sitemap.xml'); out = []
    for loc in re.findall(r'<loc>\s*https?://[^/<]+(/[^<\s]*)?\s*</loc>', open(sm, encoding='utf-8').read()):
        rel = (loc or '/').lstrip('/')
        for cand in ([rel + 'index.html'] if rel.endswith('/') or rel == '' else [rel + '.html', rel + '/index.html', rel]):
            if os.path.isfile(os.path.join(root, cand)): out.append(cand); break
    return sorted(set(out))


def tag(brand):
    return '<script defer src="%s?v=%s" data-brand="%s"></script>\n' % (SRC, TOKEN, brand)


def mount(html, brand):
    """-> (new html or None when nothing changes, what was done) · raises ValueError when the page cannot take the tag."""
    want = tag(brand); mine = [m for m in SCRIPT.finditer(html) if FILE in m.group(1)]
    if len(mine) > 1: raise ValueError('the tag is on the page %d times' % len(mine))
    if mine:
        m = mine[0]; old = m.group(0)
        if old.strip() == want.strip(): return None, 'has it'
        return html[:m.start()] + want.rstrip('\n') + ('\n' if old.endswith('\n') else '') + html[m.end():], 'refreshed'
    home = [m for m in SCRIPT.finditer(html) if 'ava-home-2027.js' in m.group(1)]
    if home:
        i = home[-1].end(); lead = '' if html[:i].endswith('\n') else '\n'
        return html[:i] + lead + want + html[i:], 'added after the homepage file'
    if html.count('</head>') != 1: raise ValueError('</head> not found exactly once')
    i = html.index('</head>')
    return html[:i] + want + html[i:], 'added before </head>'


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--aic', default=os.path.join(REPO, '..', 'aichauffeur')); ap.add_argument('--write', action='store_true')
    a = ap.parse_args()
    sites = [('ava', REPO), ('ai100x', os.path.join(REPO, 'ai100x')), ('aic', os.path.abspath(a.aic))]
    errs = []; todo = 0; total = 0
    for key, root in sites:
        if not os.path.isfile(os.path.join(root, 'sitemap.xml')): print('%-6s site folder not found, skipped (%s)' % (key, root)); continue
        gone = [n for n in NEEDS if not os.path.isfile(os.path.join(root, n))]
        if gone: errs.append('%s: not in this site: %s' % (key, ', '.join(gone))); continue
        have = 0; done = []
        for rel in sorted(set(pages(root) + EXTRA.get(key, []))):
            if rel.startswith(SKIP) or (key == 'ava' and rel.startswith('ai100x/')): continue
            p = os.path.join(root, rel); html = open(p, encoding='utf-8', newline='').read()
            try: new, what = mount(html, key)
            except ValueError as e: errs.append('%s: %s: %s' % (key, rel, e)); continue
            if new is None: have += 1; continue
            done.append((rel, what))
            if a.write:
                if new.count(FILE) != 1 or abs(len(new) - len(html)) > 160: errs.append('%s: %s: the change looked wrong, page left alone' % (key, rel)); continue
                open(p, 'w', encoding='utf-8', newline='').write(new)
        total += have + len(done); todo += len(done)
        print('%-6s %d sitemap pages · %d already load Push to talk · %d %s' % (key, have + len(done), have, len(done), 'written now' if a.write else 'still need it'))
        kinds = {}
        for rel, what in done: kinds[what] = kinds.get(what, 0) + 1
        for what, n in sorted(kinds.items()): print('         %s %d pages: %s' % ('+' if a.write else '-', n, what))
    for e in errs: print('STOP ' + e)
    if errs: sys.exit(2)
    if todo and not a.write: print('OUT OF STEP: %d of %d pages (run with --write)' % (todo, total)); sys.exit(1)
    print('%d pages, every one loads Push to talk' % total)


if __name__ == '__main__':
    main()
