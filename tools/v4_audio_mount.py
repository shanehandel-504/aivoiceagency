#!/usr/bin/env python3
"""v4_audio_mount.py · one sound list for the three sites (Round 2, Dec 27 2026).

tools/v4-audio-slots.json is the one list of every recording on a public page. A recording's key is its brand plus its slot,
and one master may fill more than one slot. On a homepage the list holds:
  guide   optional: a page guide played by the slim row in the hero (off the homepages since Dec 28 2026)
  chips   three hero buttons. Off the homepages since Dec 28 2026 (Shane: "that should be all audio buttons"): the hero now holds a
          list of short explainers, item 7 below, and this list is empty. The code stays for a brand that brings chips back.
          Each is a slot. A slot with "src": null has no sound yet: the hero player stays put
          away and the card shows its words only. When a studio master lands, put its path, true length and exact
          words in the list and run this tool. Nothing else needs a hand edit.
  cards   the short service explainer clips, shown as player cards with one "Read the words +" drawer under them. Three at most
          are out in the open.
  more    recorded calls that already play on that site's inner pages, tucked in one closed "Hear more ways we help +" drawer,
          each with one line about it and a link to the page that shows its words
  price   the one talk time clip inside the price card's talk time drawer. With no sound yet, nothing is put there.
On the inner pages ("inner") the list names every recording (recordings) and the pages it sits on (placements). Those pages keep
their own players. This tool checks that each page plays exactly the recordings the list names, and when a recording gets a new
master (new "src", the old path moved to "was"), --write swaps the path on every page it sits on.

  python3 tools/v4_audio_mount.py [--aic ../aichauffeur]            check only (exit 1 if a page is out of step)
  python3 tools/v4_audio_mount.py [--aic ../aichauffeur] --write    stamp the pages

What it stamps, each from the same list entry, so the title, the words, the length and the schema always move together:
  1. the data-rec on each hero chip (its slot, sound, length, title)
  2. the hero player               between <!-- v4-hero:start --> and <!-- v4-hero:end -->
  3. the explainer cards + drawer  between <!-- v4-cards:start --> and <!-- v4-cards:end -->
     and the closed drawer of more recorded calls, right after them
  4. AudioObject JSON-LD           between <!-- read-words-ld:start --> and <!-- read-words-ld:end -->
     and the talk time clip        between <!-- v4-price:start --> and <!-- v4-price:end -->
  5. data-rw on the page guide hook, when a brand has a guide
  6. the silent note and the one question (Dec 27 2026): a sound may carry "note" (one short line that starts with the word
     Example, shown as an example and never as a finished job) and "ask" (one question, shown as "You could ask" when the sound
     has played to its end; a tap puts it in the Ask Chirp box as words the visitor can change, and nothing is sent). Both are
     optional and only a bound sound can carry them. They ride on the player (data-note, data-ask), in the chip's data-rec (n, q)
     and in the drawer under the words. The page guide's pair must match the sound list file (master.note, master.ask).
  7. the short explainers (Dec 28 2026, "explainers" in the list): each approved recording is written into the list inside
     push-talk-2027.js, between /*xp:start*/ and /*xp:end*/, in all three copies. A page keeps an empty, hidden seat
     (data-xp="M-S10"); with no approved recording nothing shows. Once a recording is approved the tool fills the seat itself:
     the play button, "Read the words +" with the exact words, and the AudioObject for search. The Ask Chirp box is built by its own
     script, so its clip (M-S04) gets its words from the same list and its AudioObject on the homepage.
     This tool checks that every seat on a page names a slot the list has, and that each approved recording has its 20 Hz sound
     level and its "Push to talk" moment in that site's audio-widget-manifest.json (that is what moves Chirp).
     One clip, one seat on a page. "twice" names the few pages where a clip may sit in two places (Dec 28 2026: the dashboard clip is
     in the AVA hero and beside the dashboard). The second seat gets its own word box and no second entry for search.
     After a change here run tools/push_talk_mount.py so visitors get the new file.
  8. "put_away" holds older clips that are off the pages. Nothing in it is shown. Their files stay on disk.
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
    if bound(b.get('guide') or {}): out.append(b['guide'])
    out += [c for c in b['chips'] if bound(c)]
    out += [c for c in b['cards'] if bound(c)]
    if bound(b.get('price') or {}): out.append(b['price'])
    return out


def region(h, name, body, errs, page):
    a, z = '<!-- %s:start -->' % name, '<!-- %s:end -->' % name
    if h.count(a) != 1 or h.count(z) != 1:
        errs.append('%s: mark %s not found exactly once' % (page, name)); return h
    i, j = h.index(a) + len(a), h.index(z)
    return h[:i] + body + h[j:]


def audio_ld(host, ident, x):
    """One recording for search: the same title, length and words the page shows."""
    return {'@type': 'AudioObject', '@id': '%s/#clip-%s' % (host, ident), 'name': x['title'], 'contentUrl': host + x['src'] + '.mp3', 'encodingFormat': 'audio/mpeg',
            'duration': iso(x['len']), 'inLanguage': 'en-US', 'transcript': x['words'], 'isPartOf': {'@id': host + '/#website'}}
def words(t): return esc(t).replace('Google Maps', '<span translate="no">Google Maps</span>')      # the map name is never translated
def ld_script(graph): return '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('</', '<\\/') + '</script>'


def stamp(h, b, tok, page, errs, box=None):
    # 1 · hero chips
    for c in b['chips']:
        m = re.search(r'<button type="button" class="chip"[^>]*\bdata-chip="%s"[^>]*>' % re.escape(c['chip']), h)
        if not m: errs.append('%s: hero chip %s not found' % (page, c['chip'])); continue
        tag = m.group(0); new = re.sub(r'\s+data-rec="[^"]*"', '', tag)[:-1] + ' data-rec="%s">' % rec(c, tok)
        h = h[:m.start()] + new + h[m.end():]
    # 2 · hero player: the pressed chip's sound, or put away until a sound is bound
    if b['chips']:
        first = next((c for c in b['chips'] if re.search(r'aria-pressed="true"[^>]*\bdata-chip="%s"' % re.escape(c['chip']), h)), b['chips'][0])
        h = region(h, 'v4-hero', player(first, tok, card=False, hidden=not bound(first), hero=True), errs, page)
    elif 'v4-hero:start' in h or 'data-chip=' in h: errs.append('%s: the page still has hero chips, and the list has none' % page)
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
    if b.get('more'):
        body += '\n<details class="rw rw-more"><summary>Hear more ways we help +</summary>\n<p class="rw-l">Scripted call examples</p>\n<div class="calls v4-calls">\n%s\n</div>\n</details>' % '\n'.join(
            '<div class="rw-m">%s<p>%s <a href="%s">Read the words</a></p></div>' % (player(c, tok, card=True), esc(c['about']), esc(c['read'])) for c in b['more'])
    h = region(h, 'v4-cards', body + '\n', errs, page)
    x = b.get('price') or {}
    if x or 'v4-price:start' in h: h = region(h, 'v4-price', player(x, tok, card=True) if bound(x) else '', errs, page)
    # 4 · schema: exactly the sounds above
    host = b['host']
    graph = [audio_ld(host, x['slot'], x) for x in all_] + ([audio_ld(host, BOX.lower(), box)] if box else [])
    h = region(h, 'read-words-ld', ld_script(graph) if graph else '', errs, page)
    # 5 · the page guide hook knows its own words
    m = re.search(r'<div class="lw-tourhook" data-lw-tour[^>]*>', h)
    if bound(b.get('guide') or {}):
        if not m: errs.append('%s: page guide hook not found' % page)
        else: h = h[:m.start()] + '<div class="lw-tourhook" data-lw-tour data-rw="%s">' % esc(b['guide']['slot']) + h[m.end():]
    elif m: errs.append('%s: the page still has a page guide row, and the list has no guide for it' % page)
    return h


# the inner pages: what a page really plays, by path without the extension
FILE = re.compile(r'/(?:audio|assets/audio)/[A-Za-z0-9_/.-]+?(?=\.(?:m4a|mp3))')
def on_page(h):
    out = []
    for s in FILE.findall(re.sub(r'<!--.*?-->', '', h, flags=re.S)):
        if s not in out: out.append(s)
    return out


def inner(key, root, v, write, errs, drift, xlib):
    """Every inner page against the list. A placement names a recording or a short explainer (M-S10). Returns (pages, placements)."""
    import audio_owner_mount as owner
    places = v['placements']; lib = dict(v['recordings'], **{i: y['brands'][key] for i, y in xlib.items() if (y['brands'].get(key) or {}).get('src')})
    for sid, x in lib.items():
        if sid not in xlib and not SLOT.match(sid): errs.append('%s: bad slot name %r' % (key, sid))
        if not any(os.path.isfile(os.path.join(root, x['src'].lstrip('/') + e)) for e in ('.m4a', '.mp3')): errs.append('%s: sound not on disk: %s' % (key, x['src']))
    def plays(h): return owner.plays(h) or any(i in lib for ids in SEAT.findall(h) for i in ids.split())      # a seat that is about to be filled counts
    real = [p for p in owner.pages(root) if p != 'index.html' and plays(open(os.path.join(root, p), encoding='utf-8').read())]
    for p in sorted(set(real) ^ set(places)): errs.append('%s: %s %s' % (key, p, 'plays a recording and is not in the list' if p in real else 'is in the list and plays nothing'))
    n = 0
    for p, ids in places.items():
        f = os.path.join(root, p); n += len(ids)
        if p not in real: continue
        for i in ids:
            if i not in lib: errs.append('%s: %s names a slot the list does not have: %s' % (key, p, i))
        h = old = open(f, encoding='utf-8', newline='').read()
        for i in ids:
            x = lib.get(i) or {}
            if x.get('was'):
                for e in ('.m4a', '.mp3'): h = h.replace(x['was'] + e, x['src'] + e)
        said = {y['brands'][key]['src'] for y in xlib.values() if (y['brands'].get(key) or {}).get('src')}      # the explainer seats are written and checked by seat()
        want, got = sorted({lib[i]['src'] for i in ids if i in lib} - said), sorted(set(on_page(h)) - said)
        if want != got: errs.append('%s: %s plays %s, the list says %s' % (key, p, ', '.join(got), ', '.join(want)))
        if h != old:
            drift.append(key + ':' + p)
            if write and not errs: open(f, 'w', encoding='utf-8', newline='').write(h)
    return len(places), n


XP_MARK = re.compile(r'/\*xp:start\*/.*?/\*xp:end\*/', re.S)
SEAT = re.compile(r'\bdata-xp(?:-more)?="([^"]*)"')
# a filled seat never reaches over another seat, and an empty seat is an empty seat: the words between two seats are never touched
SEAT_BOX = re.compile(r'<(div|span)\b([^>]*?)\s*\bdata-xp="([^"]*)"([^>]*)>((?:(?!\bdata-xp=").)+?)</\1><!-- /xp -->|<(div|span)\b([^>]*?)\s*\bdata-xp="([^"]*)"([^>]*)></\6>', re.S)
BOX = 'M-S04'                                                          # the Ask Chirp box: its seat is made by future-console.js
XP_SVG = '<svg class="pt-pl" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5v13l11-6.5z"/></svg><svg class="pt-pa" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5h3.6v13H5zM11.4 3.5H15v13h-3.6z"/></svg>'


def seat(m, lib, b, host, linked, errs, page, site=True, had=None):
    """One seat on a page: empty and hidden with no approved recording, else the button, the words and the AudioObject."""
    before, first, after = (m.group(2), m.group(3), m.group(4)) if m.group(1) else (m.group(7), m.group(8), m.group(9)); el = m.group(1) or m.group(6)
    more = re.search(r'\bdata-xp-more="([^"]*)"', before + after); ids = [first] + (more.group(1).split() if more else [])
    on = [(i, lib[i]['title'], lib[i]['brands'][b]) for i in ids if i in lib and b in lib[i]['brands'] and lib[i]['brands'][b].get('src')]
    rest = re.sub(r'\s*\bhidden\b', '', after); head = '<%s%s data-xp="%s"%s' % (el, before.rstrip(), first, rest.rstrip())
    if not on: return head + ' hidden></%s>' % el
    if el != 'div': errs.append('%s: the seat for %s holds paragraphs now, so it must be a div' % (page, first)); return m.group(0)
    inner = ''; had = set() if had is None else had; new = [i for i, t, x in on if i not in had]      # a second seat for a clip: its own word box, and no second entry for search
    for i, t, x in on:
        k = 'xpw-' + i.lower() + ('' if i in new else '-b')
        inner += ('<button type="button" class="pt-xp" data-brand="%s" data-xp-play="%s" data-event="play_%s" aria-pressed="false"><span class="pt-xi" aria-hidden="true">%s</span><span class="pt-xw">%s</span><span class="pt-xt">%s</span></button>'
                  '<button type="button" class="pt-rb" data-event="read_%s" aria-expanded="false" aria-controls="%s">Read the words +</button><p class="pt-rp" id="%s" hidden>%s</p>') % (
                  b, i, i.lower().replace('-', '_'), XP_SVG, esc(t), mmss(x['len']), i.lower().replace('-', '_'), k, k, words(x['words']))
    nodes = [audio_ld(host, i.lower(), dict(x, title=t)) for i, t, x in on if i in new]; had.update(i for i, t, x in on)
    if not site: [n.pop('isPartOf') for n in nodes]          # the page's own search data has no WebSite entry to point at
    if nodes: inner += ld_script(nodes)
    # the style sheet is in the page's own head: show at once. Else the script shows the seat when its styles are in.
    return head + ('' if linked else ' hidden') + '>' + inner + '</%s><!-- /xp -->' % el


def explainers(L, roots, write, errs, drift):
    """The short explainers: the approved ones go into push-talk-2027.js and into their seats, and every seat on a page must name a slot of the list."""
    lib = L['explainers']['slots']; on = {}; brands = L['brands']; twice = L['explainers'].get('twice') or {}
    for sid, x in lib.items():
        if not re.match(r'^M-[A-Z]\d{2}$', sid) or not str(x.get('title') or '').strip(): errs.append('explainers: bad slot %r' % sid)
        for b, y in x['brands'].items():
            if b not in brands: errs.append('explainers: %s names a brand the list does not have: %s' % (sid, b)); continue
            if not y.get('src'): continue
            if not SRC.match(y['src']) or not float(y.get('len') or 0) > 0 or not str(y.get('words') or '').strip():
                errs.append('explainers: %s %s needs a sound path, a true length and its exact words together' % (sid, b)); continue
            for ext in ('.m4a', '.mp3'):
                if not os.path.isfile(os.path.join(roots[b], y['src'].lstrip('/') + ext)): errs.append('explainers: %s %s sound not on disk: %s%s' % (sid, b, y['src'], ext))
            on.setdefault(sid, {})[b] = {'t': x['title'], 's': y['src'], 'l': float(y['len'])}
            if sid == BOX: on[sid][b]['w'] = y['words']
    body = '/*xp:start*/' + json.dumps(on, ensure_ascii=False, separators=(',', ':'), sort_keys=True).replace('</', '<\\/') + '/*xp:end*/'
    seats = {}
    for b, root in roots.items():
        f = os.path.join(root, 'assets', 'js', 'push-talk-2027.js')
        try: old = open(f, encoding='utf-8', newline='').read()
        except OSError: errs.append('explainers: %s has no push-talk-2027.js' % b); continue
        if len(XP_MARK.findall(old)) != 1: errs.append('explainers: %s push-talk-2027.js has no single xp mark' % b); continue
        new = XP_MARK.sub(lambda m: body, old)
        if new != old:
            drift.append(b + ':assets/js/push-talk-2027.js')
            if write and not errs: open(f, 'w', encoding='utf-8', newline='').write(new)
        for d, dirs, files in os.walk(root):
            dirs[:] = [x for x in dirs if not x.startswith('.') and x not in ('node_modules', 'out', 'reports', 'legacy') and not x.startswith('preview') and not (b == 'ava' and d == root and x == 'ai100x')]
            for name in files:
                if not name.endswith('.html'): continue
                f = os.path.join(d, name); h = open(f, encoding='utf-8', errors='replace', newline='').read(); rel = os.path.relpath(f, root)
                if 'data-xp="' in h:
                    linked = bool(re.search(r'<link[^>]+push-talk-2027\.css', h))
                    site = bool(re.search(r'"@id":\s*"%s/#website"\s*,|"@type":\s*"WebSite",\s*"@id"' % re.escape(brands[b]['host']), h)); had = set(); new = SEAT_BOX.sub(lambda m: seat(m, lib, b, brands[b]['host'], linked, errs, b + ':' + rel, site, had), h)
                    if new != h:
                        drift.append(b + ':' + rel)
                        if write and not errs: open(f, 'w', encoding='utf-8', newline='').write(new)
                named = [i for ids in SEAT.findall(h) for i in ids.split()]
                for i in sorted({i for i in named if named.count(i) > (2 if i in twice.get(b + ':' + rel, []) else 1)}): errs.append('explainers: %s %s has two seats for %s' % (b, rel, i))
                for ids in SEAT.findall(h):
                    for sid in ids.split():
                        if sid not in lib: errs.append('explainers: %s %s has a seat for a slot the list does not have: %s' % (b, os.path.relpath(os.path.join(d, name), root), sid))
                        elif b not in lib[sid]['brands']: errs.append('explainers: %s %s has a seat for %s, which is not made for this brand' % (b, os.path.relpath(os.path.join(d, name), root), sid))
                        else: seats[sid] = seats.get(sid, 0) + 1
    print('explainers: %d of %d slots have an approved recording · seats on pages: %s' % (len(on), len(lib), ', '.join('%s %d' % (k, seats.get(k, 0)) for k in lib)))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--aic', default=os.path.join(REPO, '..', 'aichauffeur')); ap.add_argument('--write', action='store_true')
    ap.add_argument('--list', default=os.path.join(HERE, 'v4-audio-slots.json'))
    a = ap.parse_args()
    L = json.load(open(a.list, encoding='utf-8')); tok = L['token']; errs = []; drift = []; xlib = (L.get('explainers') or {}).get('slots') or {}
    roots = {'ava': REPO, 'ai100x': os.path.join(REPO, 'ai100x'), 'aic': os.path.abspath(a.aic)}
    for key, b in L['brands'].items():
        root = roots[key]
        if not os.path.isdir(root): errs.append('%s: site folder not found (%s)' % (key, root)); continue
        seen = set()
        if len([c for c in b['cards'] if bound(c)]) > 3: errs.append('%s: more than three clips out in the open' % key)
        for x in ([b['guide']] if b.get('guide') else []) + b['chips'] + b['cards'] + b.get('more', []) + ([b['price']] if b.get('price') else []):
            if not SLOT.match(x.get('slot', '')) or x['slot'] in seen: errs.append('%s: bad or repeated slot %r' % (key, x.get('slot')))
            seen.add(x.get('slot'))
            errs.extend(line_errs(key, x))
            if not bound(x): continue
            words = x.get('words') or (x.get('about') and x.get('read'))      # a call in the drawer links to the page that shows its words
            if not SRC.match(x['src']) or not float(x.get('len') or 0) > 0 or not str(words or '').strip() or not str(x.get('title') or '').strip():
                errs.append('%s: slot %s needs a sound path, a true length, a title and its exact words together' % (key, x['slot'])); continue
            for ext in ('.m4a', '.mp3'):
                if not os.path.isfile(os.path.join(root, x['src'].lstrip('/') + ext)): errs.append('%s: sound not on disk: %s%s' % (key, x['src'], ext))
        mp = os.path.join(root, 'assets', 'audio', 'audio-widget-manifest.json')
        try:
            man = json.load(open(mp, encoding='utf-8')); ms = (man['brands'][key]['tour'] or {}).get('master') or {}; g = b.get('guide') or {}
            for x in sounds(b) + [dict(y['brands'][key], slot=i) for i, y in xlib.items() if (y['brands'].get(key) or {}).get('src')]:
                lv = man['levels'].get(x['src'].rsplit('/', 1)[-1])
                if not lv or not lv.get('c') or abs(len(lv['e']) * .05 - float(x['len'])) > .11 or not 0 < lv['c'][0] < float(x['len']) * 1000: errs.append('%s: %s has no 20 Hz level track or Push to talk moment that fits its length in %s' % (key, x['slot'], os.path.relpath(mp, REPO)))
            if bound(g) and (ms.get('src') != g['src'] or abs(float(ms.get('len') or 0) - float(g['len'])) > .05 or (ms.get('words') or '') != g['words']):
                errs.append('%s: the page guide in the list is not the page guide in %s' % (key, os.path.relpath(mp, REPO)))
            if bound(g) and (' '.join(str(ms.get('note') or '').split()) != note(g) or ' '.join(str(ms.get('ask') or '').split()) != ask(g)):
                errs.append('%s: the page guide note or question in the list is not the one in %s' % (key, os.path.relpath(mp, REPO)))
        except Exception as e: errs.append('%s: sound list not readable (%s)' % (key, e))
        for page in b['pages']:
            p = os.path.join(root, page)
            if not os.path.isfile(p): errs.append('%s: page not found: %s' % (key, page)); continue
            old = open(p, encoding='utf-8', newline='').read(); new = stamp(old, b, tok, key + ':' + page, errs, dict(xlib[BOX]['brands'][key], title=xlib[BOX]['title']) if (xlib.get(BOX, {}).get('brands', {}).get(key) or {}).get('src') else None)
            if new != old:
                drift.append(key + ':' + page)
                if a.write and not errs: open(p, 'w', encoding='utf-8', newline='').write(new)
        for c in b.get('more', []):
            r = c['read'].strip('/'); f = next((os.path.join(root, q) for q in (r + '/index.html', r + '.html') if os.path.isfile(os.path.join(root, q))), '')
            if not f or c['src'] not in on_page(open(f, encoding='utf-8').read()): errs.append('%s: slot %s says its words are at %s and that page does not play it' % (key, c['slot'], c['read']))
        if L.get('inner', {}).get(key): print('%-6s inner pages: %d pages, %d placements, %d recordings' % ((key,) + inner(key, root, L['inner'][key], a.write, errs, drift, xlib) + (len(L['inner'][key]['recordings']),)))
        n = sounds(b)
        print('%-6s %d sounds bound (%s) · %d of %d hero slots waiting for a master · %d more in the drawer · talk time clip %s' % (key, len(n), ', '.join(x['slot'] for x in n), sum(1 for c in b['chips'] if not bound(c)), len(b['chips']),
              len(b.get('more', [])), 'bound' if bound(b.get('price') or {}) else 'waiting for a master'))
    if 'explainers' in L: explainers(L, {k: r for k, r in roots.items() if os.path.isdir(r)}, a.write, errs, drift)
    for e in errs: print('STOP ' + e)
    if errs: sys.exit(2)
    if drift and not a.write: print('OUT OF STEP: ' + ', '.join(drift) + ' (run with --write)'); sys.exit(1)
    print('stamped: ' + ', '.join(drift) if drift else 'in step: every page matches the list')


if __name__ == '__main__':
    main()
