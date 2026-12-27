#!/usr/bin/env python3
"""v4_audio_mount.py · one sound list, one stamp, for the three homepages (Round 2, Dec 27 2026).

tools/v4-audio-slots.json is the one list of every sound a homepage may play:
  guide   the page guide ("How this page works"), played by the slim row in the hero
  chips   the three hero buttons. Each is a slot. A slot with "src": null has no sound yet: the hero player stays put
          away and the card shows its words only. When a studio master lands, put its path, true length and exact
          words in the list and run this tool. Nothing else needs a hand edit.
  cards   the short service explainer clips, shown as player cards with one "Read the words +" drawer under them

  python3 tools/v4_audio_mount.py [--aic ../aichauffeur]            check only (exit 1 if a page is out of step)
  python3 tools/v4_audio_mount.py [--aic ../aichauffeur] --write    stamp the pages

What it stamps, each from the same list entry, so the title, the words, the length and the schema always move together:
  1. the data-rec on each hero chip (its slot, sound, length, title)
  2. the hero player               between <!-- v4-hero:start --> and <!-- v4-hero:end -->
  3. the explainer cards + drawer  between <!-- v4-cards:start --> and <!-- v4-cards:end -->
  4. AudioObject JSON-LD           between <!-- read-words-ld:start --> and <!-- read-words-ld:end -->
  5. data-rw on the page guide hook
  6. the silent note and the one question (Dec 27 2026): a sound may carry "note" (one short line that starts with the word
     Example, shown as an example and never as a finished job) and "ask" (one question, shown as "You could ask" when the sound
     has played to its end; a tap puts it in the Let's Chat box as words the visitor can change, and nothing is sent). Both are
     optional and only a bound sound can carry them. They ride on the player (data-note, data-ask), in the chip's data-rec (n, q)
     and in the drawer under the words. The page guide's pair must match the sound list file (master.note, master.ask).
It writes only inside those marks and on those tags. It never invents a place: a missing mark stops the run.
It also checks that every bound sound is on disk (.m4a and .mp3) and that the page guide in the list is the page guide in
that site's assets/audio/audio-widget-manifest.json. Original recordings are never moved or deleted.
"""
import argparse, html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(HERE)
PLAY = '<svg class="i-pl" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5v13l11-6.5z"/></svg><svg class="i-pa" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5h3.6v13H5zM11.4 3.5H15v13h-3.6z"/></svg>'
SRC = re.compile(r'^/(?:audio/calls|assets/audio/masters)/[a-z0-9-]+$')
SLOT = re.compile(r'^[a-z0-9-]{1,60}$')


def esc(t): return html.escape(str(t), quote=True)
def mmss(sec): s = int(round(float(sec))); return '%d:%02d' % (s // 60, s % 60)
def iso(sec): return 'PT%dS' % int(round(float(sec)))
def bound(x): return bool(x.get('src'))
def note(x): return ' '.join(str(x.get('note') or '').split()) if bound(x) else ''
def ask(x): return ' '.join(str(x.get('ask') or '').split()) if bound(x) else ''
BAD_LINE = re.compile(r'[$<>]|\d{3}[-. )]\s?\d{3,4}|https?:|@')   # no price, no markup, no phone number, no link, no address
def line_errs(key, x):
    out = []
    n, q = ' '.join(str(x.get('note') or '').split()), ' '.join(str(x.get('ask') or '').split())
    if (n or q) and not bound(x): out.append('%s: slot %s has a note or a question but no sound yet' % (key, x['slot']))
    if n and (not n.startswith('Example') or len(n) > 120 or BAD_LINE.search(n)): out.append('%s: slot %s note must start with the word Example, stay under 120 letters and hold no price, number or link' % (key, x['slot']))
    if q and (not q.endswith('?') or len(q) > 120 or BAD_LINE.search(q)): out.append('%s: slot %s question must end with a question mark, stay under 120 letters and hold no price, number or link' % (key, x['slot']))
    return out


def player(x, tok, card, hidden=False, hero=False):
    """One player. The same markup the site's player script already drives."""
    t = esc(x['title']); L = float(x.get('len') or 0); src = x.get('src') or ''
    srcs = ('<source src="%s.m4a?v=%s" type="audio/mp4"><source src="%s.mp3?v=%s" type="audio/mpeg">' % (src, tok, src, tok)) if src else '<source type="audio/mp4"><source type="audio/mpeg">'
    extra = (' data-note="%s"' % esc(note(x)) if note(x) else '') + (' data-ask="%s"' % esc(ask(x)) if ask(x) else '')
    return ('<div class="cp%s" data-call data-len="%s" data-event="%s" data-rw="%s"%s%s%s><button type="button" class="cp-b" aria-label="Play the %s clip">%s</button>'
            '<div><div class="cp-t"><span%s>%s</span><span class="cp-time">0:00 / %s</span></div>'
            '<div class="cp-bar" role="slider" tabindex="0" aria-label="Position in the %s clip" aria-valuemin="0" aria-valuemax="%d" aria-valuenow="0"><i></i></div></div>'
            '<audio preload="none">%s</audio></div>') % (
        ' card' if card else '', ('%g' % L), esc(x.get('event') or 'play_clip'), esc(x['slot']), extra, ' data-slot' if hero else '', ' hidden' if hidden else '',
        t, PLAY, ' data-call-t' if hero else '', t, mmss(L), t, int(round(L)), srcs)


def rec(x, tok):
    d = {'slot': x['slot'], 'src': x.get('src') or '', 'len': float(x.get('len') or 0), 't': x['title'], 'e': x.get('event') or 'play_clip', 'v': tok}
    if note(x): d['n'] = note(x)
    if ask(x): d['q'] = ask(x)
    return esc(json.dumps(d, ensure_ascii=False, separators=(',', ':')))


def sounds(b):
    """Every bound sound on the page, in the order the drawer lists them."""
    out = []
    if bound(b['guide']): out.append(b['guide'])
    out += [c for c in b['chips'] if bound(c)]
    out += [c for c in b['cards'] if bound(c)]
    return out


def region(h, name, body, errs, page):
    a, z = '<!-- %s:start -->' % name, '<!-- %s:end -->' % name
    if h.count(a) != 1 or h.count(z) != 1:
        errs.append('%s: mark %s not found exactly once' % (page, name)); return h
    i, j = h.index(a) + len(a), h.index(z)
    return h[:i] + body + h[j:]


def stamp(h, b, tok, page, errs):
    # 1 · hero chips
    for c in b['chips']:
        m = re.search(r'<button type="button" class="chip"[^>]*\bdata-chip="%s"[^>]*>' % re.escape(c['chip']), h)
        if not m: errs.append('%s: hero chip %s not found' % (page, c['chip'])); continue
        tag = m.group(0); new = re.sub(r'\s+data-rec="[^"]*"', '', tag)[:-1] + ' data-rec="%s">' % rec(c, tok)
        h = h[:m.start()] + new + h[m.end():]
    # 2 · hero player: the pressed chip's sound, or put away until a sound is bound
    first = next((c for c in b['chips'] if re.search(r'aria-pressed="true"[^>]*\bdata-chip="%s"' % re.escape(c['chip']), h)), b['chips'][0])
    h = region(h, 'v4-hero', player(first, tok, card=False, hidden=not bound(first), hero=True), errs, page)
    # 3 · explainer cards and the one drawer
    cards = [c for c in b['cards'] if bound(c)]; all_ = sounds(b)
    body = ''
    if cards:
        if b.get('cards_label'): body += '\n<p class="q v4-q">%s</p>' % esc(b['cards_label'])
        body += '\n<div class="calls v4-calls">\n%s\n</div>' % '\n'.join(player(c, tok, card=True) for c in cards)
    if all_:
        body += '\n<details class="rw" data-rw-box><summary>Read the words +</summary>\n%s\n</details>' % '\n'.join(
            '<div class="rw-i" data-rw-for="%s"><h3>%s · %s</h3><p>%s</p>%s%s</div>' % (esc(x['slot']), esc(x['title']), mmss(x['len']), esc(x['words']),
                '<p class="rw-n">%s</p>' % esc(note(x)) if note(x) else '', '<p class="rw-q">You could ask · %s</p>' % esc(ask(x)) if ask(x) else '') for x in all_)
    h = region(h, 'v4-cards', body + '\n', errs, page)
    # 4 · schema: exactly the sounds above
    host = b['host']
    graph = [{'@type': 'AudioObject', '@id': '%s/#clip-%s' % (host, x['slot']), 'name': x['title'], 'contentUrl': host + x['src'] + '.mp3', 'encodingFormat': 'audio/mpeg',
              'duration': iso(x['len']), 'inLanguage': 'en-US', 'transcript': x['words'], 'isPartOf': {'@id': host + '/#website'}} for x in all_]
    ld = ('<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('</', '<\\/') + '</script>') if graph else ''
    h = region(h, 'read-words-ld', ld, errs, page)
    # 5 · the page guide hook knows its own words
    m = re.search(r'<div class="lw-tourhook" data-lw-tour[^>]*>', h)
    if not m: errs.append('%s: page guide hook not found' % page)
    else: h = h[:m.start()] + '<div class="lw-tourhook" data-lw-tour%s>' % (' data-rw="%s"' % esc(b['guide']['slot']) if bound(b['guide']) else '') + h[m.end():]
    return h


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--aic', default=os.path.join(REPO, '..', 'aichauffeur')); ap.add_argument('--write', action='store_true')
    ap.add_argument('--list', default=os.path.join(HERE, 'v4-audio-slots.json'))
    a = ap.parse_args()
    L = json.load(open(a.list, encoding='utf-8')); tok = L['token']; errs = []; drift = []
    roots = {'ava': REPO, 'ai100x': os.path.join(REPO, 'ai100x'), 'aic': os.path.abspath(a.aic)}
    for key, b in L['brands'].items():
        root = roots[key]
        if not os.path.isdir(root): errs.append('%s: site folder not found (%s)' % (key, root)); continue
        seen = set()
        for x in [b['guide']] + b['chips'] + b['cards']:
            if not SLOT.match(x.get('slot', '')) or x['slot'] in seen: errs.append('%s: bad or repeated slot %r' % (key, x.get('slot')))
            seen.add(x.get('slot'))
            errs.extend(line_errs(key, x))
            if not bound(x): continue
            if not SRC.match(x['src']) or not float(x.get('len') or 0) > 0 or not str(x.get('words') or '').strip() or not str(x.get('title') or '').strip():
                errs.append('%s: slot %s needs a sound path, a true length, a title and its exact words together' % (key, x['slot'])); continue
            for ext in ('.m4a', '.mp3'):
                if not os.path.isfile(os.path.join(root, x['src'].lstrip('/') + ext)): errs.append('%s: sound not on disk: %s%s' % (key, x['src'], ext))
        mp = os.path.join(root, 'assets', 'audio', 'audio-widget-manifest.json')
        try:
            ms = (json.load(open(mp, encoding='utf-8'))['brands'][key]['tour'] or {}).get('master') or {}
            if bound(b['guide']) and (ms.get('src') != b['guide']['src'] or abs(float(ms.get('len') or 0) - float(b['guide']['len'])) > .05 or (ms.get('words') or '') != b['guide']['words']):
                errs.append('%s: the page guide in the list is not the page guide in %s' % (key, os.path.relpath(mp, REPO)))
            if bound(b['guide']) and (' '.join(str(ms.get('note') or '').split()) != note(b['guide']) or ' '.join(str(ms.get('ask') or '').split()) != ask(b['guide'])):
                errs.append('%s: the page guide note or question in the list is not the one in %s' % (key, os.path.relpath(mp, REPO)))
        except Exception as e: errs.append('%s: sound list not readable (%s)' % (key, e))
        for page in b['pages']:
            p = os.path.join(root, page)
            if not os.path.isfile(p): errs.append('%s: page not found: %s' % (key, page)); continue
            old = open(p, encoding='utf-8', newline='').read(); new = stamp(old, b, tok, key + ':' + page, errs)
            if new != old:
                drift.append(key + ':' + page)
                if a.write and not errs: open(p, 'w', encoding='utf-8', newline='').write(new)
        n = sounds(b)
        print('%-6s %d sounds bound (%s) · %d of %d hero slots waiting for a master' % (key, len(n), ', '.join(x['slot'] for x in n), sum(1 for c in b['chips'] if not bound(c)), len(b['chips'])))
    for e in errs: print('STOP ' + e)
    if errs: sys.exit(2)
    if drift and not a.write: print('OUT OF STEP: ' + ', '.join(drift) + ' (run with --write)'); sys.exit(1)
    print('stamped: ' + ', '.join(drift) if drift else 'in step: every page matches the list')


if __name__ == '__main__':
    main()
