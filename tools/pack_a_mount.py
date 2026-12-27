#!/usr/bin/env python3
"""pack_a_mount.py · mount the chat-v2 Pack A ("Let's Chat") studio audio on the three sites.

Reads the pack exactly as the Social room delivered it (Drive or PASTE copy of
05-VIDEO-AND-SOCIAL-LEFT-PC/audio-widget-2026-12-25/chat-v2/). Never reads audio from anywhere else.

  python3 tools/pack_a_mount.py --pack <chat-v2 folder> [--aic ../aichauffeur] [--write]

What it does (dry run without --write):
  1. Checks every file it will copy against the pack's own SHA256SUMS-CHAT-V2.txt. One mismatch stops the run.
  2. Copies the .m4a and .mp3 of each mounted clip to <site>/assets/audio/masters/.
  3. Measures a 20 Hz sound-level track for each clip (one whole number 0..100 every 50 ms, RMS):
     from the 48 kHz WAV master for the voice masters, from the finished .m4a for the wrapped practice calls.
  4. Writes each site's assets/audio/audio-widget-manifest.json: the studio master per slot, its true length,
     its words, the moment it says "Let's Chat" (ms), moving captions (one sentence at a time, timed from the quiet
     gaps in the level track), and the level track under "levels".
  5. Writes two marked blocks into each homepage: the words of every clip inside one closed <details> right above the
     footer (in the first HTML, so a search engine reads them), and AudioObject JSON-LD in the head. It swaps whole,
     exact strings only and never touches text inside another <script>.
  6. Puts each practice call straight into its homepage player (sound, true length, the "0:00 / 1:20" words, the
     slider's top value, and the chip that loads it), so a cold page asks for no sound file and swaps nothing.
A held call (hold: true in the pack) is never mounted. Nothing is deleted.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys
import numpy as np

SITES = {
    'ava':    {'root': '.',        'host': 'aivoiceagency.ai', 'tour': 'tour-ava-general-lets-chat-12s'},
    'ai100x': {'root': 'ai100x',   'host': 'ai100x.ai',        'tour': 'tour-ai100x-locations-lets-chat-12s'},
    'aic':    {'root': None,       'host': 'aichauffeur.ai',   'tour': 'tour-aic-fleet-lets-chat-12s'},
}
FLAGSHIP = ('feature-setup-one-power-bill-meter-15s', 'How Talk Time Works', '13-second setup explainer')
MORE = [('feature-setup-keep-your-number-15s', 'Keep Your Number'), ('feature-setup-live-transfer-levels-15s', 'Three Transfer Levels')]
NUDGES = ['nudge-cue-01-lets-chat-3s', 'nudge-cue-02-lets-chat-3s', 'nudge-cue-03-lets-chat-3s']
# recorded call on the site -> the title its player shows once the practice copy is in
PRACTICE = {
    'ava': [('ava-v5-01-plumbing-leak', 'Plumbing Leak Practice Call'), ('ava-v5-02-vet-clinic-front-desk', 'Vet Clinic Practice Call'),
            ('ava-v5-03-storm-roofing-hvac', 'Storm Roofing and HVAC Practice Call'), ('ava-v5-04-urgent-live-transfer', 'Urgent Live Transfer Practice Call')],
    'aic': [('aic-v5-01-ohare-rate-sheet-sedan-sprinter', "O'Hare Practice Call"), ('aic-freight-charter-fleet', 'Charter Fleet Practice Call'),
            ('aic-v4-private-jet-live-transfer', 'Private Jet Practice Call')],
    'ai100x': [('ai100x-v5-02-six-branch-phone-room', 'Six Branches Practice Call'), ('ai100x-v5-01-consented-ad-callback', '5-Second Ad Practice Call')],
}

def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()

def levels(path):
    """20 Hz RMS track, whole numbers 0..100. One constant scale per file; room tone reads 0."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, dtype='<i2').astype(np.float32) / 32768.0
    n = len(x) // 400
    if not n: return []
    r = np.sqrt((x[:n * 400].reshape(n, 400) ** 2).mean(axis=1))
    ref = float(np.percentile(r, 97)) or 1.0
    v = np.clip(r / ref, 0, 1) ** 0.7 * 100
    v[r < ref * 0.05] = 0
    return [int(round(float(a))) for a in v]

def cue(v, key='lets_chat_cue_ms', engine='chat_cue_engine'):
    """When the clip says the words, in ms. The pack holds two readings: a listen-back on the finished audio, and the
    voice engine's own word timing (cue_cross_check_ms). The audio room says the engine's reading is the truer one (the
    listen-back can run 200 to 360 ms early), so it is used wherever the pack has it."""
    x = (v.get('cue_cross_check_ms') or {}).get(engine)
    return x if x else v.get(key)

def sentences(t):
    return [x.strip() for x in re.findall(r'[^.?!]+[.?!]+', t) if x.strip()]

def caps(words, env, dur):
    """One caption per sentence. A sentence starts at the quiet gap nearest to where its share of the letters says it should."""
    ss = sentences(words) or [words]; gaps = []; i = 0
    while i < len(env):
        if env[i] == 0:
            j = i
            while j < len(env) and env[j] == 0: j += 1
            if j - i >= 3 and i > 0 and j < len(env): gaps.append((i + j) / 2 * 0.05)
            i = j
        else: i += 1
    total = sum(len(x) for x in ss); t = [0.0]; acc = 0; last = 0.0
    for x in ss[:-1]:
        acc += len(x); want = acc / total * dur; near = [g for g in gaps if g > last + 0.3]
        g = min(near, key=lambda g: abs(g - want)) if near else want
        if abs(g - want) > 1.5: g = want
        t.append(round(g, 2)); last = g
    return [{'at': t[k], 'to': t[k + 1] if k + 1 < len(t) else round(dur, 2), 'say': ss[k]} for k in range(len(ss))]

def iso(sec):
    return 'PT%dS' % round(sec)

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

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--pack', required=True); ap.add_argument('--aic', default='../aichauffeur'); ap.add_argument('--write', action='store_true')
    a = ap.parse_args()
    pack = a.pack; SITES['aic']['root'] = a.aic
    man = json.load(open(os.path.join(pack, 'audio-widget-chat-v2-manifest-2026-12-25.json'), encoding='utf-8'))
    sums = {}
    for line in open(os.path.join(pack, 'SHA256SUMS-CHAT-V2.txt'), encoding='utf-8', errors='replace'):
        m = re.match(r'([0-9a-f]{64})\s+\*?(.+)$', line.strip())
        if m: sums[m.group(2).replace('\\', '/').strip()] = m.group(1)
    vm = {v['name']: v for v in man['voice_masters']}
    wr = {w['original']['file'].rsplit('.', 1)[0]: w for w in man['wrapped_calls'] if w['button_pack'] == 'A' and not w.get('hold')}
    held = [h['original']['file'].rsplit('.', 1)[0] for h in man.get('held_calls', [])]
    checked = [0]

    def src(rel):
        p = os.path.join(pack, rel); key = [k for k in sums if k.endswith(rel)]
        if not os.path.isfile(p): sys.exit('MISSING in the pack copy: ' + rel)
        if not key or sums[key[0]] != sha(p): sys.exit('CHECKSUM MISMATCH: ' + rel)
        checked[0] += 1; return p

    def put(site_root, name, folder):
        out = os.path.join(site_root, 'assets', 'audio', 'masters')
        for ext in ('.m4a', '.mp3'):
            p = src(folder + '/' + name + ext)
            if a.write:
                os.makedirs(out, exist_ok=True); shutil.copyfile(p, os.path.join(out, name + ext))

    report = []
    for brand, site in SITES.items():
        root = site['root']; mpath = os.path.join(root, 'assets', 'audio', 'audio-widget-manifest.json')
        cur = json.load(open(mpath, encoding='utf-8')); b = cur['brands'][brand]; lv = {}

        def master(name, title=None):
            v = vm[name]; put(root, name, 'masters-web')
            cues = [c for c in [cue(v)] if c]
            lv[name] = {'e': levels(src('masters-wav/' + name + '.wav')), 'c': cues}
            m = {'src': '/assets/audio/masters/' + name, 'len': v['duration_s'], 'words': v['transcript']}
            if title: m['title'] = title
            return m, v

        m, v = master(site['tour'])
        b['tour']['master'] = m
        t0, t1, end = cue(v, 'type_cue_ms', 'type_engine') / 1000, cue(v) / 1000, v['duration_s']
        head, tail = v['transcript'].split(' Type a question, ')
        b['tour']['cues'] = [dict(c, target='') for c in caps(head, lv[site['tour']]['e'][:int(t0 * 20)], t0)] + [
            {'at': t0, 'to': t1, 'target': 'type', 'say': 'Type a question,'}, {'at': t1, 'to': end, 'target': 'chat', 'say': tail[0].lower() + tail[1:]}]
        page = [('How this page works', m)]
        m, v = master(FLAGSHIP[0]); b['flagship']['title'] = FLAGSHIP[1]; m['tag'] = FLAGSHIP[2]; b['flagship']['master'] = m
        m['caps'] = caps(v['transcript'], lv[FLAGSHIP[0]]['e'], v['duration_s']); page.append((FLAGSHIP[1], m))
        m, v = master(NUDGES[0]); b['nudge']['master'] = m
        b['more'] = []
        for name, title in MORE + [(n, 'Hear me') for n in NUDGES[1:]]:
            m, v = master(name, title); b['more'].append(m)
            if title != 'Hear me': page.append((title, m))
        b['practice'] = []
        for call, title in PRACTICE[brand]:
            if call in held or call not in wr: sys.exit('not mountable (held or not in pack A): ' + call)
            w = wr[call]; name = w['name']; f = w['files']['m4a']; put(root, name, w['folder'])
            i, o = vm[w['intro']], vm[w['outro']]   # the same shift the engine reading gives the intro and outro clips by themselves
            lv[name] = {'e': levels(src(w['folder'] + '/' + name + '.m4a')), 'c': [round(w['intro_lets_chat_cue_ms'] + cue(i) - i['lets_chat_cue_ms']),
                                                                               round(w['outro_lets_chat_cue_ms'] + cue(o) - o['lets_chat_cue_ms'])]}
            b['practice'].append({'wraps': '/audio/calls/' + call, 'master': {'src': '/assets/audio/masters/' + name, 'len': f['duration_s'], 'title': title,
                                  'body_at': round(w['call_body_offset_ms'] / 1000, 3), 'intro': vm[w['intro']]['transcript'], 'outro': vm[w['outro']]['transcript']}})
        b['held'] = [h for h in held if h.startswith(brand if brand != 'ava' else 'ava-')]
        cur['v'] = 2; cur['pack'] = 'chat-v2 · Pack A · ' + man['button_packs']['A']['button_words']; cur['levels'] = lv
        cur['levels_about'] = 'e: sound level 0..100 every 50 ms (20 Hz RMS). c: the moments the clip says the button words, in ms.'
        # the homepage: the words in the first HTML, and AudioObject data in the head
        host = 'https://' + site['host']; hp = os.path.join(root, 'index.html'); h = open(hp, encoding='utf-8').read()
        rows = ''.join('<h3>%s · %s</h3><audio controls preload="none" aria-label="%s"><source src="%s.m4a?v=m1" type="audio/mp4"><source src="%s.mp3?v=m1" type="audio/mpeg"></audio><p>%s</p>'
                       % (esc(t), mmss(m['len']), esc(t), m['src'], m['src'], esc(m['words'])) for t, m in page)
        pr = b['practice'][0]['master']
        rows += '<h3>Practice calls on this page</h3><p>Each one opens with: “%s” Each one closes with: “%s” The call in the middle is the recorded call, word for word.</p>' % (esc(pr['intro']), esc(pr['outro']))
        h = block(h, '<!-- pack-a:start -->', '<!-- pack-a:end -->',
                  '<section class="pa-words" aria-label="Words in the sound clips on this page"><details><summary>Read the words in the sound clips on this page</summary>' + rows + '</details></section>',
                  [l for l in h.split('\n') if l.startswith('<footer class="cf" aria-label="')][0])
        baked = 0; lines = h.split('\n')
        for p in b['practice']:
            old, new, L = p['wraps'], p['master']['src'], p['master']['len']
            for n, line in enumerate(lines):
                if '<script' in line or old not in line: continue
                for ext in ('.m4a', '.mp3'): line = line.replace(old + ext + '?v=v5', new + ext + '?v=m1')
                m = re.search(r'&quot;src&quot;:&quot;' + re.escape(old) + r'&quot;,&quot;len&quot;:([0-9.]+)', line)   # a chip that loads this call
                if m: line = line.replace(m.group(0), '&quot;src&quot;:&quot;' + new + '&quot;,&quot;len&quot;:' + str(L))
                if 'class="cp' in line and new + '.m4a' in line and line.count('data-len="') == 1:                      # the player itself
                    was = float(re.search(r'data-len="([0-9.]+)"', line).group(1))
                    for x, y in (('data-len="%s"' % re.search(r'data-len="([0-9.]+)"', line).group(1), 'data-len="%s"' % L), ('0:00 / ' + mmss(was), '0:00 / ' + mmss(L)),
                                 ('aria-valuemax="%d"' % round(was), 'aria-valuemax="%d"' % round(L))):
                        if line.count(x) == 1: line = line.replace(x, y)
                if line != lines[n]: lines[n] = line; baked += 1
        h = '\n'.join(lines)
        graph = [{'@type': 'AudioObject', '@id': host + '/#clip-' + m['src'].rsplit('/', 1)[1], 'name': t, 'contentUrl': host + m['src'] + '.mp3', 'encodingFormat': 'audio/mpeg',
                  'duration': iso(m['len']), 'inLanguage': 'en-US', 'transcript': m['words'], 'isPartOf': {'@id': host + '/#website'}} for t, m in page]
        graph += [{'@type': 'AudioObject', '@id': host + '/#clip-' + p['master']['src'].rsplit('/', 1)[1], 'name': p['master']['title'], 'contentUrl': host + p['master']['src'] + '.mp3',
                   'encodingFormat': 'audio/mpeg', 'duration': iso(p['master']['len']), 'inLanguage': 'en-US', 'isPartOf': {'@id': host + '/#website'}} for p in b['practice']]
        ld = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('</', '<\\/')
        h = block(h, '<!-- pack-a-ld:start -->', '<!-- pack-a-ld:end -->', '<script type="application/ld+json">' + ld + '</script>', '</head>')
        if a.write:
            with open(mpath, 'w', encoding='utf-8') as f: json.dump(cur, f, ensure_ascii=False, separators=(',', ':')); f.write('\n')
            with open(hp, 'w', encoding='utf-8', newline='\n') as f: f.write(h)
        report.append('%s · %d clips with level tracks · manifest %d bytes · practice %d · held %s' % (site['host'], len(lv), len(json.dumps(cur, separators=(',', ':'))), len(b['practice']), b['held'] or 'none') + ' · homepage lines changed for practice calls this run: %d' % baked)
    print('\n'.join(report)); print('pack files checked against SHA256SUMS: %d, 0 mismatches · %s' % (checked[0], 'WRITTEN' if a.write else 'dry run'))

if __name__ == '__main__':
    main()
