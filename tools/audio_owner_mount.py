#!/usr/bin/env python3
"""tools/audio_owner_mount.py · Round 2 combined build (Dec 27 2026)

Every page in a sitemap that can play a recording loads the one sound owner, assets/js/audio-session-2027.js.
With it on the page: a recording that starts pauses the one before it, a live talk pauses every recording and none starts
over it, and a recording that starts in another tab of the same site pauses this tab.

What counts as a page that plays sound: it holds an <audio> tag, it names one of our sound files (.mp3 or .m4a), or its
own inline script makes a player with new Audio() or createElement('audio').

What it writes: one script tag, by plain text insert, never a pattern replace. On a page with the talk button file
(tap-talk-2027.js) the tag goes right before that file with the same loading word, so the talk button finds the owner.
On every other page it goes right before </head> with defer. A page that already loads the file is left alone.
After-call pages and deal rooms are never touched (they are not in a sitemap, and the names below are skipped as well).

Run:  python3 tools/audio_owner_mount.py [--aic ../aichauffeur]            check only, exit 1 when a page is out of step
      python3 tools/audio_owner_mount.py [--aic ../aichauffeur] --write    add the tag where it is missing
"""
import argparse, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(HERE)
FILE = 'audio-session-2027.js'; SRC = '/assets/js/' + FILE; TOKEN = 'ao1'
SKIP = ('your-call/', 'trip/', 'your-plan/', 'proposal/', 'preview-', 'legacy/', 'hq/', 'command-board/')
MAKES = re.compile(r"new Audio\(|createElement\(\s*['\"]audio['\"]\s*\)")
SOUND = re.compile(r'\.(?:mp3|m4a)\b')
SCRIPT = re.compile(r'<script\b[^>]*\bsrc="([^"]+)"[^>]*>', re.I)


def pages(root):
    """The site's own sitemap, as files on disk."""
    sm = os.path.join(root, 'sitemap.xml'); out = []
    for loc in re.findall(r'<loc>\s*https?://[^/<]+(/[^<\s]*)?\s*</loc>', open(sm, encoding='utf-8').read()):
        rel = (loc or '/').lstrip('/')
        for cand in ([rel + 'index.html'] if rel.endswith('/') or rel == '' else [rel + '.html', rel + '/index.html', rel]):
            if os.path.isfile(os.path.join(root, cand)): out.append(cand); break
    return sorted(set(out))


def plays(html):
    return '<audio' in html or bool(SOUND.search(html)) or bool(MAKES.search(html))


def add(html):
    """-> (new html, where) or (None, why)."""
    for m in SCRIPT.finditer(html):
        if 'tap-talk-2027.js' in m.group(1):
            word = ' defer' if re.search(r'\sdefer\b', m.group(0)) else ''
            return html[:m.start()] + '<script%s src="%s?v=%s"></script>\n' % (word, SRC, TOKEN) + html[m.start():], 'before the talk button file'
    if html.count('</head>') != 1: return None, '</head> not found exactly once'
    i = html.index('</head>')
    return html[:i] + '<script defer src="%s?v=%s"></script>\n' % (SRC, TOKEN) + html[i:], 'before </head>'


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--aic', default=os.path.join(REPO, '..', 'aichauffeur')); ap.add_argument('--write', action='store_true')
    a = ap.parse_args()
    sites = [('ava', REPO), ('ai100x', os.path.join(REPO, 'ai100x')), ('aic', os.path.abspath(a.aic))]
    errs = []; todo = 0; total = 0
    for key, root in sites:
        if not os.path.isfile(os.path.join(root, 'sitemap.xml')): print('%-6s site folder not found, skipped (%s)' % (key, root)); continue
        if not os.path.isfile(os.path.join(root, SRC.lstrip('/'))): errs.append('%s: %s is not in this site' % (key, SRC)); continue
        have = []; miss = []
        for rel in pages(root):
            if rel.startswith(SKIP) or (key == 'ava' and rel.startswith('ai100x/')): continue
            p = os.path.join(root, rel); html = open(p, encoding='utf-8', newline='').read()
            if not plays(html): continue
            if FILE in html: have.append(rel); continue
            new, where = add(html)
            if new is None: errs.append('%s: %s: %s' % (key, rel, where)); continue
            miss.append((rel, where))
            if a.write and new.count(FILE) == 1 and len(new) - len(html) < 120: open(p, 'w', encoding='utf-8', newline='').write(new)
        total += len(have) + len(miss); todo += len(miss)
        print('%-6s %d pages can play sound · %d already load the sound owner · %d %s' % (key, len(have) + len(miss), len(have), len(miss), 'added now' if a.write else 'still need it'))
        for rel, where in miss: print('         %s %s (%s)' % ('+' if a.write else '-', rel, where))
    for e in errs: print('STOP ' + e)
    if errs: sys.exit(2)
    if todo and not a.write: print('OUT OF STEP: %d of %d pages (run with --write)' % (todo, total)); sys.exit(1)
    print('%d pages, every one loads the sound owner' % total)


if __name__ == '__main__':
    main()
