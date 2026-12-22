#!/usr/bin/env python3
"""One visible "Last updated" line on every page that carries the quick answer.

Same file in the aivoiceagency and aichauffeur repos.
Pages in the sitemap that already show "Last reviewed" keep their own line.
Change WHEN only when the words on the pages were really checked again.

USAGE  python3 tools/last_updated.py --check | --write
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WHEN = 'December 2026'
LINE = '<p class="cap45-up" style="margin-top:12px;font-size:14px;color:#4A5262">Last updated: %s</p>' % WHEN


def pages():
    for sm in (ROOT / 'sitemap.xml', ROOT / 'ai100x' / 'sitemap.xml'):
        if not sm.is_file():
            continue
        x = re.sub(r'<!--.*?-->', '', sm.read_text(encoding='utf-8'), flags=re.S)
        for loc in re.findall(r'<loc>\s*([^<]+?)\s*</loc>', x):
            p = re.sub(r'^https?://[^/]+', '', loc).strip('/')
            for c in (p + '/index.html' if p else 'index.html', p + '.html', p):
                if c and (sm.parent / c).is_file():
                    yield sm.parent / c
                    break


def build(s):
    s = re.sub(r'(<p class="page-updated">)Last updated[^<]*(</p>)', r'\g<1>Last updated: %s\g<2>' % WHEN, s)
    s = re.sub(r'(<p class="cap45-up"[^>]*>)[^<]*(</p>)', r'\g<1>Last updated: %s\g<2>' % WHEN, s)
    i = s.find('<section class="cap45" id="quick-answer"')
    if i < 0 or re.search(r'>Last (reviewed|updated)', s):
        return s
    e = s.index('</section>', i)
    k = s.find('<!-- DEPTH27:START -->', i, e)
    if k < 0:
        k = s.rindex('</div>', i, e)
        return s[:k] + LINE + '\n' + s[k:]
    k = len(s[:k].rstrip('\n'))
    return s[:k] + LINE + s[k:]


def main():
    write, n, stale = '--write' in sys.argv, 0, 0
    for f in pages():
        s = f.read_bytes().decode('utf-8')
        t = build(s)
        assert build(t) == t, f
        n += 'Last updated: ' + WHEN in t
        if t != s:
            stale += 1
            if write:
                f.write_bytes(t.encode('utf-8'))
    print('%d pages show "Last updated: %s", %d %s' % (n, WHEN, stale, 'written' if write else 'to write'))
    return 0 if write or not stale else 1


if __name__ == '__main__':
    sys.exit(main())
