#!/usr/bin/env python3
"""gap_audio_mount.py · mount the Wave 3 gap audio pack (Dec 26 2026) on the three sites.

Reads the pack exactly as the Social room delivered it (Drive or PASTE copy of
05-VIDEO-AND-SOCIAL-LEFT-PC/audio-widget-2026-12-26-gap/). Never reads audio from anywhere else.

  python3 tools/gap_audio_mount.py --pack <gap folder> [--aic ../aichauffeur] [--write]

What it does (dry run without --write):
  1. Checks every file it will copy against the pack's own SHA256SUMS.txt. One mismatch stops the run.
  2. Card clips 1, 2, 3, 4 and 6: copies the .m4a and .mp3 to <site>/assets/audio/masters/, adds each clip to its
     site's assets/audio/audio-widget-manifest.json (true length, words, the pack's own 20 Hz level track and the
     moment the clip says "Let's Chat"), and writes two marked blocks into that site's homepage: the clips inside one
     closed <details><summary>Read the words</summary> right above the footer, and AudioObject JSON-LD in the head.
  3. Clip 5 (card-all-meter-and-pause-control-17s) is HELD by Shane's order: it speaks the monthly price. It is never
     copied and never mounted. The price card keeps the chat-v2 meter clip.
  4. The re-voiced golf-bag call ($749): copies the call alone to audio/calls/ and the wrapped practice copy to
     aichauffeur assets/audio/masters/, then changes the fare words, the sound file, the length and the later step
     times together on every page that plays the call. The original recording stays in place, untouched.
It swaps whole, exact strings only and never rewrites text it did not match. Nothing is deleted.
"""
import argparse, hashlib, json, os, re, shutil, sys

HELD = {'card-all-meter-and-pause-control-17s'}
TITLES = {
    'card-ava-never-miss-a-call-15s': 'Never Miss a Call',
    'card-ava-fast-lead-callback-14s': 'Fast Lead Callback',
    'card-ava-calendar-appointments-14s': 'Calendar Appointments',
    'card-aic-rate-sheet-quoting-16s': 'Rate-Sheet Quoting',
    'card-ai100x-multi-location-envelope-15s': 'One Phone Room, Every Location',
}
SITES = {
    'ava':    {'root': '.',      'host': 'aivoiceagency.ai'},
    'ai100x': {'root': 'ai100x', 'host': 'ai100x.ai'},
    'aic':    {'root': None,     'host': 'aichauffeur.ai'},
}
CALL = 'aic-v5-02-three-to-nine-golf-bags'
OLD_LEN, SHIFT_AFTER = 74.039, 41.3      # every moment after the old fare line moves later
TOK = '?v=g1'


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()

def iso(sec):
    sec = int(round(sec)); return 'PT%dM%dS' % (sec // 60, sec % 60) if sec >= 60 else 'PT%dS' % sec

def mmss(sec):
    sec = int(round(sec)); return '%d:%02d' % (sec // 60, sec % 60)

def esc(t):
    return t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

def block(h, start, end, body, anchor):
    """Put body between the two markers. First time: right before the one exact anchor string."""
    a, b = h.find(start), h.find(end)
    if a > -1 and b > a: return h[:a] + start + body + end + h[b + len(end):]
    if h.count(anchor) != 1: sys.exit('anchor found %d times, expected 1: %s' % (h.count(anchor), anchor[:60]))
    return h.replace(anchor, start + body + end + '\n' + anchor)

def after(s, anchor, old, new, window=400):
    """Swap the first `old` that follows each `anchor` within `window` characters. Returns (text, swaps)."""
    n = 0; i = s.find(anchor)
    while i > -1:
        j = s.find(old, i, i + len(anchor) + window)
        if j > -1: s = s[:j] + new + s[j + len(old):]; n += 1
        i = s.find(anchor, i + len(anchor))
    return s, n


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--pack', required=True); ap.add_argument('--aic', default='../aichauffeur'); ap.add_argument('--write', action='store_true')
    a = ap.parse_args(); pack = a.pack; SITES['aic']['root'] = a.aic
    man = json.load(open(os.path.join(pack, 'audio-widget-gap-manifest-2026-12-26.json'), encoding='utf-8'))
    sums = {}
    for line in open(os.path.join(pack, 'SHA256SUMS.txt'), encoding='utf-8', errors='replace'):
        m = re.match(r'([0-9a-f]{64})\s+\*?(.+)$', line.strip())
        if m: sums[m.group(2).replace('\\', '/').strip()] = m.group(1)
    checked = [0]; report = []

    def src(rel):
        p = os.path.join(pack, rel)
        if not os.path.isfile(p): sys.exit('MISSING in the pack copy: ' + rel)
        if sums.get(rel) != sha(p): sys.exit('CHECKSUM MISMATCH: ' + rel)
        checked[0] += 1; return p

    def put(rel_from, out_dir, name):
        for ext in ('.m4a', '.mp3'):
            p = src(rel_from + '/' + name + ext)
            if a.write:
                os.makedirs(out_dir, exist_ok=True); shutil.copyfile(p, os.path.join(out_dir, name + ext))

    def save(path, text, old):
        if text != old and a.write:
            with open(path, 'w', encoding='utf-8', newline='') as f: f.write(text)
        return text != old

    rv = man['revoiced_call']; alone = rv['call_alone']; wrapped = rv['wrapped']
    if rv.get('hold'): sys.exit('the re-voiced call is on hold in the pack')
    NEW = alone['name']; NEW_LEN = alone['duration_s']; shift = rv['fare_line']['everything_after_the_line_moves_later_by_ms'] / 1000.0
    W = wrapped['name']; W_LEN = wrapped['duration_s']; W_SRC = '/assets/audio/masters/' + W
    old_words, new_words = 'seven hundred forty-five dollars', 'seven hundred forty-nine dollars'
    if old_words not in rv['fare_line']['old_words'] or new_words not in rv['fare_line']['new_words']: sys.exit('fare line in the pack is not the one this tool knows')

    # ---- card clips -------------------------------------------------------------------------------------------
    for brand, site in SITES.items():
        root = site['root']; host = 'https://' + site['host']
        clips = [c for c in man['card_clips'] if c['brand'] == brand and c['name'] not in HELD and not c.get('hold')]
        mpath = os.path.join(root, 'assets', 'audio', 'audio-widget-manifest.json')
        raw = open(mpath, encoding='utf-8').read(); cur = json.loads(raw); b = cur['brands'][brand]
        page = []
        for c in clips:
            name = c['name']; put('masters-web', os.path.join(root, 'assets', 'audio', 'masters'), name)
            m = {'src': '/assets/audio/masters/' + name, 'len': c['duration_s'], 'words': c['transcript'], 'title': TITLES[name]}
            b['more'] = [x for x in b.get('more', []) if x.get('src') != m['src']] + [m]
            cue = (c.get('cue_cross_check_ms') or {}).get('lets_chat_from_the_voice_engine') or c['lets_chat_cue_ms']
            cur['levels'][name] = {'e': c['envelope_20hz'], 'c': [cue]}
            page.append(m)
        if brand == 'aic':
            put('revoiced-call', os.path.join(root, 'assets', 'audio', 'masters'), W)
            put('revoiced-call', os.path.join(root, 'audio', 'calls'), NEW)
            first = b['practice'][0]['master']
            entry = {'wraps': '/audio/calls/' + NEW, 'master': {'src': W_SRC, 'len': W_LEN, 'title': 'Golf-Bag Practice Call',
                     'body_at': round(wrapped['call_body_offset_ms'] / 1000, 3), 'intro': first['intro'], 'outro': first['outro']}}
            b['practice'] = [p for p in b['practice'] if p.get('wraps') != entry['wraps']] + [entry]
            b['held'] = [h for h in b.get('held', []) if h != CALL]
            x = wrapped['cue_cross_check_ms']
            cur['levels'][W] = {'e': wrapped['envelope_20hz'], 'c': [x['intro_lets_chat_from_the_voice_engine'], x['lets_chat_from_the_voice_engine']]}
        if brand == 'ava':
            put('revoiced-call', os.path.join(root, 'audio', 'calls'), NEW)      # /videos plays the call alone
        cur['gap'] = {'pack': man['pack'], 'held': sorted(HELD), 'levels': 'gap clips: linear RMS, 100 = the loudest 50 ms of that clip'}
        out = json.dumps(cur, ensure_ascii=False, separators=(',', ':')) + '\n'
        changed = save(mpath, out, raw)
        hp = os.path.join(root, 'index.html'); h0 = open(hp, encoding='utf-8', newline='').read(); h = h0
        if page:
            rows = ''.join('<h3>%s · %s</h3><audio controls preload="none" aria-label="%s"><source src="%s.m4a%s" type="audio/mp4"><source src="%s.mp3%s" type="audio/mpeg"></audio><p>%s</p>'
                           % (esc(m['title']), mmss(m['len']), esc(m['title']), m['src'], TOK, m['src'], TOK, esc(m['words'])) for m in page)
            footer = [l for l in h.split('\n') if l.startswith('<footer class="cf" aria-label="')][0]
            h = block(h, '<!-- gap-audio:start -->', '<!-- gap-audio:end -->',
                      '<section class="pa-words" aria-label="Words in the short feature clips on this page"><details><summary>Read the words</summary>' + rows + '</details></section>', footer)
            graph = [{'@type': 'AudioObject', '@id': host + '/#clip-' + m['src'].rsplit('/', 1)[1], 'name': m['title'], 'contentUrl': host + m['src'] + '.mp3', 'encodingFormat': 'audio/mpeg',
                      'duration': iso(m['len']), 'inLanguage': 'en-US', 'transcript': m['words'], 'isPartOf': {'@id': host + '/#website'}} for m in page]
            if brand == 'aic':
                graph.append({'@type': 'AudioObject', '@id': host + '/#clip-' + W, 'name': 'Golf-Bag Practice Call', 'description': 'Scripted call example.', 'contentUrl': host + W_SRC + '.mp3',
                              'encodingFormat': 'audio/mpeg', 'duration': iso(W_LEN), 'inLanguage': 'en-US', 'isPartOf': {'@id': host + '/#website'}})
            ld = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('</', '<\\/')
            h = block(h, '<!-- gap-audio-ld:start -->', '<!-- gap-audio-ld:end -->', '<script type="application/ld+json">' + ld + '</script>', '</head>')
        save(hp, h, h0)
        report.append('%s · clips %s · manifest %s · homepage %s' % (site['host'], [c['name'] for c in clips] or 'none', 'changed' if changed else 'same', 'changed' if h != h0 else 'same'))

    # ---- the re-voiced golf-bag call: words, sound, length and later step times together ------------------------
    def call_swap(path, home=False, need=True):
        if not os.path.isfile(path): return
        s0 = open(path, encoding='utf-8', newline='').read(); s = s0; n = {}
        def rep(old, new, key):
            nonlocal s
            c = s.count(old); n[key] = n.get(key, 0) + c
            if c: s = s.replace(old, new)
        rep(old_words, new_words, 'fare words')
        rep('One Sprinter. $745, booked.', 'One Sprinter. $749, booked.', 'chip')
        rep('Quotes $745, all in', 'Quotes $749, all in', 'step')
        if home:        # the homepage plays the wrapped practice copy, like its other calls
            rep('&quot;src&quot;:&quot;/audio/calls/' + CALL + '&quot;,&quot;len&quot;:' + str(OLD_LEN), '&quot;src&quot;:&quot;' + W_SRC + '&quot;,&quot;len&quot;:' + str(W_LEN), 'chip sound')
            for ext, tok in (('.m4a', '?v=v5'), ('.mp3', '?v=v5')):
                rep('src="/audio/calls/' + CALL + ext + tok + '"', 'src="' + W_SRC + ext + TOK + '"', 'player sound')
            L = W_LEN
        else:
            rep('&quot;src&quot;:&quot;/audio/calls/' + CALL + '&quot;,&quot;len&quot;:' + str(OLD_LEN), '&quot;src&quot;:&quot;/audio/calls/' + NEW + '&quot;,&quot;len&quot;:' + str(NEW_LEN), 'chip sound')
            for ext in ('.m4a', '.mp3'):
                for m in sorted(set(re.findall(r'src="/audio/calls/' + re.escape(CALL + ext) + r'(\?v=[A-Za-z0-9]+)?"', s))):
                    rep('src="/audio/calls/' + CALL + ext + m + '"', 'src="/audio/calls/' + NEW + ext + TOK + '"', 'player sound')
            L = NEW_LEN
        for host in ('https://aichauffeur.ai', 'https://aivoiceagency.ai'):       # the call's own AudioObject always points at the call alone
            url = host + '/audio/calls/' + NEW + '.mp3'
            rep(host + '/audio/calls/' + CALL + '.mp3', url, 'schema sound')
            for old, new in (('"duration": "PT1M14S"', '"duration": "%s"' % iso(NEW_LEN)), ('"duration":"PT1M14S"', '"duration":"%s"' % iso(NEW_LEN)),
                             ('"uploadDate": "2026-12-22"', '"uploadDate": "2026-12-26"'), ('"uploadDate":"2026-12-22"', '"uploadDate":"2026-12-26"')):
                s, c = after(s, url, old, new, 260); n['schema length and date'] = n.get('schema length and date', 0) + c
        was = mmss(OLD_LEN); now = mmss(L)
        for anchor, old, new in (('data-event="play_call_nine"', 'data-len="%s"' % OLD_LEN, 'data-len="%s"' % L),):
            c = s.count(old + ' ' + anchor); n['player length'] = n.get('player length', 0) + c
            s = s.replace(old + ' ' + anchor, new + ' ' + anchor)
        for anchor in ('<span>Three Riders, Then Nine</span>', 'aria-label="Position in the Three Riders, Then Nine call"'):
            for old, new in (('0:00 / ' + was, '0:00 / ' + now), ('aria-valuemax="%d"' % round(OLD_LEN), 'aria-valuemax="%d"' % round(L)), ('data-len="%s"' % OLD_LEN, 'data-len="%s"' % L)):
                s, c = after(s, anchor, old, new, 420); n['player length'] = n.get('player length', 0) + c
        rep('Three Riders, Then Nine (%s)' % was, 'Three Riders, Then Nine (%s)' % now, 'summary length')
        rep('Recorded call · AI Chauffeur · %s</span><h3>Three Riders, Then Nine' % was, 'Recorded call · AI Chauffeur · %s</span><h3>Three Riders, Then Nine' % now, 'tag length')
        # timed steps on /videos: a step that starts after the old fare line moves later
        def step(m):
            t = float(m.group(1))
            if t <= SHIFT_AFTER: return m.group(0)
            t2 = round(t + shift, 3); n['step times'] = n.get('step times', 0) + 1
            return '<li data-t="%s"><span class="t">%s</span>' % (('%g' % t2), mmss(int(t2)))
        i = s.find('Play the Three Riders, Then Nine call'); j = s.find('</ol>', i) if i > -1 else -1
        if i > -1 and j > -1 and '<ol class="pulse"' in s[i:j]:
            k = s.find('<ol class="pulse"', i); s = s[:k] + re.sub(r'<li data-t="([0-9.]+)"><span class="t">[0-9:]+</span>', step, s[k:j]) + s[j:]
        ch = save(path, s, s0)
        left = s.count('$745') + s.count(old_words) + len(re.findall(re.escape(CALL) + r'\.(?:m4a|mp3)', s))
        report.append('%s%s · %s · old fare or old sound left: %d' % (path, '' if ch else ' (same)', ', '.join('%s %d' % kv for kv in n.items() if kv[1]) or 'nothing matched', left))
        if need and left: sys.exit('old fare or old sound still on ' + path)

    aic = a.aic
    call_swap(os.path.join(aic, 'index.html'), home=True)
    call_swap(os.path.join(aic, 'preview-clean', 'index.html'), home=True, need=False)
    for p in ('what-it-does', 'limo-dispatch-automation', 'answers/limo-answering-service-vs-ai-phone-agent'):
        call_swap(os.path.join(aic, p, 'index.html'))
    for p in ('preview-ask-box/index.html', 'preview-ask-ux/index.html', 'preview-ask-ux/ask.js', 'preview-living-box/index.html', 'preview-living-widget/index.html', 'preview-words/home/index.html'):
        call_swap(os.path.join(aic, p), need=False)
    call_swap('videos/index.html'); call_swap('preview-words/videos/index.html', need=False)

    # the shared call list and the page-words list (aivoiceagency repo)
    for path in ('audio/calls/calls.json',):
        raw = open(path, encoding='utf-8').read(); d = json.loads(raw)
        for c in d:
            if c.get('slug') != CALL or c['src'].endswith(NEW + '.mp3'): continue
            c['src'] = '/audio/calls/' + NEW + '.mp3'; c['src_m4a'] = '/audio/calls/' + NEW + '.m4a'; c['duration'] = NEW_LEN
            c['pills'] = [p.replace('$745', '$749') for p in c['pills']]
            for q in c['cues']:
                q['text'] = q['text'].replace(old_words, new_words)
                if q['start'] > SHIFT_AFTER: q['start'] = round(q['start'] + shift, 3)
                if q['end'] > SHIFT_AFTER - 0.2: q['end'] = round(q['end'] + shift, 3)
        ind = 2 if raw.startswith('[\n  {') else 1
        out = json.dumps(d, indent=ind, ensure_ascii=False) + ('\n' if raw.endswith('\n') else '')
        if json.dumps(json.loads(raw), indent=ind, ensure_ascii=False) + ('\n' if raw.endswith('\n') else '') != raw: sys.exit(path + ' does not round-trip; edit it by hand')
        report.append('%s · %s' % (path, 'changed' if save(path, out, raw) else 'same'))
    path = 'tools/calls_v5.json'; raw = open(path, encoding='utf-8').read()
    out = raw.replace('"Quotes $745, all in"', '"Quotes $749, all in"').replace('"' + old_words + '"', '"' + new_words + '"')
    report.append('%s · %s' % (path, 'changed' if save(path, out, raw) else 'same'))

    print('\n'.join(report))
    print('held, never mounted: %s' % ', '.join(sorted(HELD)))
    print('pack files checked against SHA256SUMS: %d, 0 mismatches · %s' % (checked[0], 'WRITTEN' if a.write else 'dry run'))


if __name__ == '__main__':
    main()
