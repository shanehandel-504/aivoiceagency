#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BOX-001 · client-only $250 sweep (Shane, Dec 21 2026).

The only public front door is "Book Your Discovery Call" for "$497/month + talk time".
The $250 Pro AI Setup Consultation is an add-on for active voice clients, so every
front-door pitch for it leaves the served pages. One client-gated FAQ answer stays on each
pricing page (written by hand, not by this tool).

usage:  python tools/box001-250-sweep.py [REPO_ROOT] [--dry-run | --apply] [--list FILE]

  REPO_ROOT   repo to sweep (default: the repo this file sits in). Works on the
              aivoiceagency repo and on the aichauffeur repo.
  --dry-run   default. Count and report, write nothing.
  --apply     write the changes.
  --list FILE also save the per-file hit list as tab-separated text.

What it never touches
  - <script> blocks that hold code. Only JSON-LD blocks are edited, by exact sentence,
    and every edited block must still parse as JSON or the file is left alone.
  - The stamp-owned BRIDGE:FOOTER region of pages registered in tools/stamp.py
    (the stamp tool rewrites that region; its source lost the $250 strip in the same box).
  - Repair-price examples on city and trade pages ("$250 to $400", a "$250" stat tile).
  - Homepages and their preview-simple mirrors, deal rooms, post-call pages, archives,
    backups, the internal command board and old noindex design previews (SKIP below).
"""
import io
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------- what is out of lane
SKIP_EXACT = {
    'index.html', 'ai100x/index.html',                      # homepages: the homepage lane
    'preview-simple/index.html', 'ai100x/preview-simple/index.html',   # homepage mirrors
    'command-board/index.html',                             # internal noindex sales board
    # old noindex design previews: records of past homepages, pitches sit in inline scripts
    'preview-2027/index.html', 'preview-motion/index.html', 'preview-unified/index.html',
    'preview-avatar-portal/index.html', 'ai100x/next/index.html',
    'ai100x/preview-motion/index.html', 'ai100x/preview-unified/index.html',
    'preview-avatar-room/index.html', 'preview-audio-theme/index.html',
}
SKIP_PREFIX = ('proposal/', 'legacy/', 'ai100x/legacy/', 'infra/', 'your-call/', 'trip/',
               'your-plan/', 'preview-portal/', 'hq/', 'node_modules/', '.claude/',
               'reports/', 'docs/', 'archive/', 'templates/', 'bricks/', 'audits/')

REPAIR = re.compile(r'\$250 to \$4\d0|stat-value">\$250<')

# ---------------------------------------------------------------- the rules
# (name, compiled regex, replacement). Applied to page text outside <script> blocks.
A = r'[^<]*'
TEXT_RULES = [
    ('consult-band',          # "Office AI · $250 Pro AI Setup Consultation" band + its button
     re.compile(r'<section class="b-white consult"><div class="wrap">\s*'
                r'<div><p class="eyebrow">Office AI</p><h2>\$250 Pro AI Setup Consultation</h2>'
                r'<p class="lede">' + A + r'</p></div>\s*'
                r'<a class="btn sec" href="[^"]*"(?: data-whale)? data-event="[^"]*">' + A + r'</a>\s*'
                r'</div></section>\r?\n?'), ''),
    ('consult-band-fleet',    # same band on the three AI Chauffeur fleet pages
     re.compile(r'<section class="band white" id="consult"><div class="wrap consult">\s*<div>\s*'
                r'<p class="kick">Office AI</p>\s*<h2>\$250 Pro AI Setup Consultation</h2>\s*'
                r'<p>' + A + r'</p>\s*</div>\s*'
                r'<div class="cta"><a data-event="book_click_consult" class="btn pri" href="[^"]*">'
                r'Book the \$250 consultation</a></div>\s*</div></section>\r?\n?'), ''),
    ('pricing-quiet-line',    # "Want a plan first? $250 ... next level." under the price card
     re.compile(r'[ \t]*<p class="pp-quiet">Want a plan first\? <a href="[^"]*" data-event="[^"]*">'
                r'\$250 Pro AI Setup Consultation\.</a> We show you how to go to the next level\.</p>\r?\n?'), ''),
    ('book-priority-line',    # /book "can start with the $250 ..." paragraph
     re.compile(r'[ \t]*<p>Multi-location, phone-room, fleet, trade, and clinic teams can start with the '
                r'<b>\$250 Pro AI Setup Consultation</b>: one working session to map AI across every phone line '
                r'and location you run\.</p>\r?\n?'), ''),
    ('plan-first-list-item',
     re.compile(r'<li>Want a plan first\? Book the \$250 Pro AI Setup Consultation\.</li>'), ''),
    ('plan-first-small-line',
     re.compile(r'<p class="sr-small">Want a plan for the whole office first\? Start with the '
                r'\$250 Pro AI Setup Consultation\.</p>\r?\n?'), ''),
    ('offer-list-item',       # "$250 ..." as a row in an offer list
     re.compile(r'<li>\$250 Pro AI Setup Consultation</li>'), ''),
    ('offer-strip-copy',      # hand-carried copy of the stamped strip (unregistered pages only)
     re.compile(r'<p class="o27-s">Want a planning session first\? <a href="/pricing"[^>]*>'
                r'\$250 Pro AI Setup Consultation</a></p>\r?\n?'), ''),
]
# Whole sentences, removed from visible copy and from JSON-LD answers alike.
SENTENCES = [
    ' Multi-location groups can start with the $250 Pro AI Setup Consultation.',
    ' Multi-city fleets can start with the $250 Pro AI Setup Consultation.',
    ' Most groups start with the $250 Pro AI Setup Consultation.',
    ' Want a planning session first? There is a $250 Pro AI Setup Consultation.',
]

# Hand-carried copies of the stamped footer (pages with BRIDGE:FOOTER that are not in
# tools/stamp.py PAGES) get the same 3-brand band the stamp writes.
BAND_OLD = [
    ('<a class="f360-card" href="https://aivoiceagency.ai/" aria-current="page"><strong>AI Voice Agency</strong><span>Service Businesses, Trades &amp; Offices Nationwide → 100% Done-For-You 24/7 AI phone system that answers missed calls, sets appointments &amp; closes deals.</span></a>',
     '<a class="f360-card" href="https://aivoiceagency.ai/" aria-current="page" data-here><strong>AI Voice Agency</strong><span>Service Businesses, Trades &amp; Offices Nationwide → 100% Done-For-You 24/7 AI phone system that answers missed calls, sets appointments &amp; closes deals.</span><em>You are here</em></a>'),
    ('<a class="f360-card" href="https://aichauffeur.ai/"><strong>AI Chauffeur</strong>',
     '<a class="f360-card" href="https://aichauffeur.ai/?utm_source=ava&amp;utm_medium=cross_brand&amp;utm_campaign=box001" data-event="route_aic_footer"><strong>AI Chauffeur</strong>'),
    ('<a class="f360-card" href="https://ai100x.ai/"><strong>AI100X</strong>',
     '<a class="f360-card" href="https://ai100x.ai/?utm_source=ava&amp;utm_medium=cross_brand&amp;utm_campaign=box001" data-event="route_ai100x_footer"><strong>AI100X</strong>'),
    ('<a href="https://aichauffeur.ai/">AI Chauffeur · limo and black car</a>',
     '<a href="https://aichauffeur.ai/?utm_source=ava&amp;utm_medium=cross_brand&amp;utm_campaign=box001" data-event="route_aic_footer">AI Chauffeur · limo and black car</a>'),
]

SCRIPT = re.compile(r'(<script\b[^>]*>)([\s\S]*?)(</script>)', re.I)
FOOT = re.compile(r'<!-- BRIDGE:FOOTER -->[\s\S]*?<!-- /BRIDGE:FOOTER -->')


def tracked_html(root):
    try:
        out = subprocess.check_output(['git', 'ls-files', '-z', '--', '*.html'], cwd=root)
        return sorted(x for x in out.decode('utf-8').split('\0') if x)
    except Exception:
        found = []
        for d, _, fs in os.walk(root):
            for f in fs:
                if f.endswith('.html'):
                    found.append(os.path.relpath(os.path.join(d, f), root).replace(os.sep, '/'))
        return sorted(found)


def stamp_pages(root):
    """Pages whose BRIDGE:FOOTER region the stamp tool owns (aivoiceagency repo only)."""
    p = os.path.join(root, 'tools', 'stamp.py')
    if not os.path.exists(p):
        return set()
    import importlib.util
    spec = importlib.util.spec_from_file_location('box001_stamp', p)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return {pg['f'] for pg in mod.PAGES}


def skipped(rel):
    return rel in SKIP_EXACT or rel.startswith(SKIP_PREFIX)


def sweep_text(seg, hits):
    for name, rx, rep in TEXT_RULES:
        seg, n = rx.subn(rep, seg)
        if n:
            hits[name] = hits.get(name, 0) + n
    for s in SENTENCES:
        n = seg.count(s)
        if n:
            seg = seg.replace(s, '')
            hits['sentence'] = hits.get('sentence', 0) + n
    return seg


def sweep_jsonld(body, hits):
    new = body
    for s in SENTENCES:
        n = new.count(s)
        if n:
            new = new.replace(s, '')
            hits['jsonld-sentence'] = hits.get('jsonld-sentence', 0) + n
    if new != body:
        json.loads(new)          # raises if the block no longer parses: the file is left alone
    return new


def sweep_page(c, rel, owned):
    """Return (new_content, hits). `owned` = the stamp tool owns this page's footer region."""
    hits = {}
    hold = {}
    if owned:                    # park the stamp-owned region so no rule can reach it
        def park(m):
            key = '\x00FOOT%d\x00' % len(hold)
            hold[key] = m.group(0)
            return key
        c = FOOT.sub(park, c)
    out, pos = [], 0
    for m in SCRIPT.finditer(c):
        out.append(sweep_text(c[pos:m.start()], hits))
        if 'application/ld+json' in m.group(1).lower():
            out.append(m.group(1) + sweep_jsonld(m.group(2), hits) + m.group(3))
        else:
            out.append(m.group(0))            # code: never touched
        pos = m.end()
    out.append(sweep_text(c[pos:], hits))
    c = ''.join(out)
    if not owned and '<!-- BRIDGE:FOOTER -->' in c:
        for old, new in BAND_OLD:
            if old in c:
                c = c.replace(old, new)
                hits['footer-band-copy'] = hits.get('footer-band-copy', 0) + 1
    for key, val in hold.items():
        c = c.replace(key, val)
    return c, hits


def main(argv):
    apply_ = '--apply' in argv
    list_path = None
    args = [a for a in argv if a not in ('--apply', '--dry-run')]
    if '--list' in args:
        i = args.index('--list')
        list_path = args[i + 1]
        del args[i:i + 2]
    root = os.path.abspath(args[0]) if args else HERE
    owned_pages = stamp_pages(root)
    rows, changed = [], []
    tot = dict(files=0, hits=0, swept=0, stamp=0, repair=0, left=0, skipped_files=0, skipped_hits=0)
    for rel in tracked_html(root):
        path = os.path.join(root, rel)
        try:
            with io.open(path, encoding='utf-8', newline='') as fh:
                c = fh.read()
        except (OSError, UnicodeDecodeError):
            continue
        n = c.count('$250')
        if not n:
            continue
        if skipped(rel):
            tot['skipped_files'] += 1
            tot['skipped_hits'] += n
            rows.append((rel, n, 0, 0, 0, n, 'SKIP (out of lane)'))
            continue
        owned = rel in owned_pages
        try:
            new, hits = sweep_page(c, rel, owned)
        except ValueError as e:
            rows.append((rel, n, 0, 0, 0, n, 'JSON-LD would break, left alone: %s' % e))
            continue
        after = new.count('$250')
        stamp_n = sum(m.group(0).count('$250') for m in FOOT.finditer(new)) if owned else 0
        repair_n = len(REPAIR.findall(new))
        left = after - stamp_n - repair_n
        swept = n - after
        tot['files'] += 1
        tot['hits'] += n
        tot['swept'] += swept
        tot['stamp'] += stamp_n
        tot['repair'] += repair_n
        tot['left'] += left
        rows.append((rel, n, swept, stamp_n, repair_n, left, ', '.join('%s x%d' % kv for kv in sorted(hits.items()))))
        if new != c:
            changed.append(rel)
            if apply_:
                with io.open(path, 'w', encoding='utf-8', newline='') as fh:
                    fh.write(new)
    mode = 'APPLY' if apply_ else 'DRY RUN'
    print('BOX-001 $250 sweep · %s · %s' % (mode, root))
    print('%-84s %4s %5s %5s %6s %4s  %s' % ('file', 'hits', 'swept', 'stamp', 'repair', 'left', 'rules'))
    for r in rows:
        print('%-84s %4d %5d %5d %6d %4d  %s' % r)
    print()
    print('files with $250 in lane: %(files)d · hits: %(hits)d · swept by this tool: %(swept)d · '
          'stamp-owned (the stamp run removes them): %(stamp)d · repair-price examples kept: %(repair)d · '
          'left for a hand edit: %(left)d' % tot)
    print('out-of-lane files skipped: %(skipped_files)d (%(skipped_hits)d hits)' % tot)
    print('%s %d file(s)' % ('wrote' if apply_ else 'would change', len(changed)))
    if list_path:
        with io.open(list_path, 'w', encoding='utf-8', newline='\n') as fh:
            fh.write('file\thits\tswept\tstamp_owned\trepair_kept\tleft\trules\n')
            for r in rows:
                fh.write('\t'.join(str(x) for x in r) + '\n')
    return 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main(sys.argv[1:]))
