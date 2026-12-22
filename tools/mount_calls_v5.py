# -*- coding: utf-8 -*-
"""MOUNT THE v5 RECORDED CALLS (BOX-019, Dec 22 2026). Puts each finished recording on its pages.

    python3 tools/mount_calls_v5.py --from <folder> [--handoff explainer-handoff-v10.json]
            [--aic ../aichauffeur] [--only id,id] [--date 2026-12-22] [--write]

Without --write it only prints what it would change. Run tools/verify_media_handoff.py on the folder first.
A call mounts on its own: the ones that landed go up, the others keep the recording that is there now.

Where a call goes (words in tools/calls_v5.json):
  its homepage and the /preview-clean/ twin: player box, transcript drawer, AI label, page data
  /videos: all eight, one card each, steps timed from the spoken lines
  /watch: the four AVA calls and the first AI Chauffeur call
  audio/calls/ on each site that plays it, audio/calls/calls.json, and the AVA llms.txt lines
Every edit replaces one exact stretch of the page, found by its own marker. Nothing is spliced by pattern into a
page that holds a script. An edit that cannot find its place stops the run before anything is written.
Reads spoken lines from the handoff, or from <id>.turns.json beside the sound files. Python 3 + ffprobe.
"""
import argparse, html, json, os, re, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = json.load(open(os.path.join(HERE, 'calls_v5.json'), encoding='utf-8'))
LABEL, LABELS, VOICES = DATA['label'], DATA['labels'], DATA['voices']   # one player, a list of players, a card that already says Recorded call
VER = 'v5'
HOST = {'ava': 'https://aivoiceagency.ai', 'aic': 'https://aichauffeur.ai', 'ai100x': 'https://ai100x.ai'}
NAME = {'ava': 'AVA', 'aic': 'AI Chauffeur', 'ai100x': 'AI100X'}
PLAY = ('<svg class="i-pl" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5v13l11-6.5z"/></svg>'
        '<svg class="i-pa" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5h3.6v13H5zM11.4 3.5H15v13h-3.6z"/></svg>')
DIGIT = {w: str(i) for i, w in enumerate('zero one two three four five six seven eight nine'.split())}
TEN = re.compile(r'\b(?:%s)(?:[ ,.\-]+(?:%s)){9}\b' % (('|'.join(DIGIT),) * 2), re.I)


class Stop(Exception):
    pass


# ---------- the words ----------
def e(s):
    return html.escape(s, quote=False)


def ea(s):
    return html.escape(s, quote=False).replace('"', '&quot;')


def phone(m):
    d = ''.join(DIGIT[w.lower()] for w in re.findall(r'[A-Za-z]+', m.group(0)))
    return f'{d[:3]}-{d[3:6]}-{d[6:]}'


def tidy(t, write=()):
    """The way a line reads on a page: phone and street numbers in digits, the rest word for word."""
    t = TEN.sub(phone, re.sub(r'\s+', ' ', t).strip()).replace('AI 100X', 'AI100X')
    for said, written in write:
        t = t.replace(said, written)
    return t


def spoken(t):
    return e(t).replace('Google Maps', '<span translate="no">Google Maps</span>')


def who(v):
    v = str(v).strip().lower()
    if v in ('sfx', 'fx', 'sound', 'sound effect'):
        return None
    if v in ('ava', 'agent', 'a', 'ai', 'ai chauffeur', 'ai100x', 'phone agent', 'ai phone agent'):
        return 'a'
    if v in ('c', 'caller', 'customer'):
        return 'c'
    if v in ('t', 'team', 'team member'):
        return 't'
    raise Stop(f'speaker "{v}" is not one this tool knows')


def find_call(obj, cid):
    if isinstance(obj, dict):
        if cid in (obj.get('id'), obj.get('slug'), obj.get('name')):
            return obj
        for k, v in obj.items():
            if k == cid and isinstance(v, dict):
                return v
            r = find_call(v, cid)
            if r:
                return r
    elif isinstance(obj, list):
        for v in obj:
            r = find_call(v, cid)
            if r:
                return r


def seconds(p):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p],
                         capture_output=True, text=True).stdout.strip()
    return float(out)


def first(d, *keys):
    for k in keys:
        if d.get(k) not in (None, ''):
            return d[k]


def load(c, folder, doc, index):
    cid = c['id']
    m4a, mp3 = index.get(cid + '.m4a'), index.get(cid + '.mp3')
    if not m4a or not mp3:
        return None, 'waits: the .m4a and .mp3 pair is not in the folder'
    entry = find_call(doc, cid) if doc else None
    lines = first(entry or {}, 'lines', 'turns', 'cues', 'transcript', 'captions')
    if not isinstance(lines, list):
        side = index.get(cid + '.turns.json')
        if side:
            entry = json.load(open(side, encoding='utf-8-sig'))
            lines = first(entry, 'turns', 'lines', 'cues')
    if not isinstance(lines, list) or not lines:
        return None, 'waits: no timed lines in the handoff'
    length = seconds(m4a)
    said = first(entry, 'seconds', 'duration', 'duration_s', 'len')
    if said is not None and abs(float(said) - length) > 0.5:
        return None, f'held: handoff says {said} s, the file runs {length:.2f} s'
    cues, heard, last = [], [], 0.0
    for ln in lines:
        w = who(first(ln, 'who', 'speaker', 'role'))
        if not w:
            continue
        a, b = float(ln['start']), float(ln['end'])
        if b <= a or a < last - 0.05 or b > length + 0.5:
            return None, f'held: line times out of order near {a:.2f} s'
        last, raw = a, str(first(ln, 'words', 'text', 'line'))
        cues.append({'who': w, 'start': round(a, 2), 'end': round(b, 2), 'text': tidy(raw, c.get('write', []))})
        heard.append((w, raw.lower(), round(a, 2)))
    joined = ' '.join(q['text'] for q in cues)
    if c['site'] == 'aic' and re.search(r'\bAVA\b', joined, re.I):
        return None, 'held: the agent says "AVA". On aichauffeur.ai its only name is "AI Chauffeur"'
    if any(q['who'] == 't' for q in cues) and not c.get('team'):
        return None, 'held: a team member speaks and calls_v5.json has no name for that side'
    steps = []
    for text, at in c['steps']:
        hit = next((t for w, words, t in heard if w == 'a' and at.lower() in words), None)
        steps.append((text, hit))
    lost = [t for t, s in steps if s is None]
    times = [s for _, s in steps if s is not None]
    if lost or times != sorted(times):
        return None, 'held: the words changed, these steps have no line: ' + '; '.join(lost or ['order'])
    return dict(c, m4a=m4a, mp3=mp3, len=round(length, 3), cues=cues, step=steps), None


# ---------- pieces of page ----------
def clock(s, floor=False):
    s = int(s) if floor else int(s + 0.5)
    return f'{s // 60}:{s % 60:02d}'


def cap(s):
    return int(s + 0.5)


ROOM = 'AVA (AI100X Multi-Location Phone Room)'               # the speaker name in every AI100X transcript (Shane, Dec 22 2026)


def side(c, w, agent):
    return {'a': ROOM if c['site'] == 'ai100x' else agent, 'c': 'Caller', 't': c.get('team', 'Team')}[w]


def box(c, cls, event, title):
    n = ea(c['aria'])
    return (f'<div class="{cls}" data-call data-len="{c["len"]:g}" data-event="{event}"><button type="button" class="cp-b" '
            f'aria-label="Play the {n} call">{PLAY}</button><div><div class="cp-t"><span>{e(title)}</span>'
            f'<span class="cp-time">0:00 / {clock(c["len"])}</span></div><div class="cp-bar" role="slider" tabindex="0" '
            f'aria-label="Position in the {n} call" aria-valuemin="0" aria-valuemax="{cap(c["len"])}" aria-valuenow="0"><i></i></div></div>'
            f'<audio preload="none"><source src="/audio/calls/{c["id"]}.m4a?v={VER}" type="audio/mp4">'
            f'<source src="/audio/calls/{c["id"]}.mp3?v={VER}" type="audio/mpeg"></audio></div>')


def words_div(c):
    return '<div class="tx">' + ''.join(f'<p><b>{side(c, q["who"], "Phone agent")}</b>{spoken(q["text"])}</p>' for q in c['cues']) + '</div>'


def flat(c, agent):
    return ' '.join(f'{side(c, q["who"], agent)}: {q["text"]}' for q in c['cues'])


def swap(s, start, stop, new, what):
    """Replace from the marker `start` up to and including the next `stop`. The marker must be there once."""
    if s.count(start) != 1:
        raise Stop(f'{what}: marker found {s.count(start)} times: {start[:70]}')
    a = s.index(start)
    b = s.index(stop, a) + len(stop)
    return s[:a] + new + s[b:]


def drawer(s, did, body, what):
    """New inside for one drawer (a native <details> since BOX-024B). It ends at the first line that is only </div>."""
    start = f'<div class="tm-drawer" id="{did}">\n'
    return swap(s, start, '\n</div>\n', start + body + '\n</div>\n', what)


LAB, LABS = ('<p class="q ai-made">' + e(t) + '</p>' for t in (LABEL, LABELS))


def homes(s, c, what):
    """The call's own spot, then any other player on the page that carries the same recording."""
    for h in [c['home']] + c.get('also', []):
        s = home(s, c, what, h)
    return s


def home(s, c, what, h):
    old, new = h['event'], h.get('new_event', h['event'])
    if h.get('inside'):                                   # a player that lives inside an existing drawer
        a, z = '<!-- call:' + c['id'] + ' -->', '<!-- /call:' + c['id'] + ' -->'
        body = f'{a}<h3>{e(c["title"])}</h3>\n<p class="meta">{e(c["meta"])}</p>\n{box(c, "cp card", new, c["title"])}\n{LAB}\n{words_div(c)}{z}'
        if a in s:
            return swap(s, a, z, body, what)
        start = f'<div class="tm-drawer" id="{h["inside"]}">\n'
        if s.count(start) != 1:
            raise Stop(f'{what}: no drawer {h["inside"]}')
        i = s.index('\n</div>\n', s.index(start))
        return s[:i] + '\n' + body + s[i:]
    ev = new if f'data-event="{new}"' in s else old
    cut = s.find(f'data-event="{ev}"')
    if cut < 0 or s.count(f'data-event="{ev}"') != 1:
        raise Stop(f'{what}: no single player {ev}')
    a = s.rindex('<div class="cp', 0, cut)
    cls = re.match(r'<div class="([^"]+)"', s[a:]).group(1)
    b = s.index('</audio></div>', a) + len('</audio></div>')
    player = box(c, cls, new, h.get('title', c['title']))
    in_drawer = bool(h.get('drawer')) and s.rfind(f'id="{h["drawer"]}"', 0, a) > s.rfind('</section>', 0, a)
    if in_drawer:
        s = drawer(s, h['drawer'], f'<h3>{e(c["title"])}</h3>\n<p class="meta">{e(c["meta"])}</p>\n{player}\n{LAB}\n{words_div(c)}', what)
    else:
        s = s[:a] + player + s[b:]
        if h.get('drawer'):
            s = drawer(s, h['drawer'], f'<h3>{e(c["title"])}</h3>\n<p class="meta">{e(c["meta"])}</p>\n{LAB + chr(10) if h.get("drawer_label") else ""}{words_div(c)}', what)
        if h.get('label') and not any(t in s[a:a + len(player) + 200] for t in (LAB, LABS)):
            i, lab = a + len(player), LAB
            if s.startswith('\n</div>\n<div class="tm-pills">', i):          # the last card of a list: label under the list
                i, lab = i + len('\n</div>'), LABS
            s = s[:i] + '\n' + lab + s[i:]
    if h.get('label_swap'):
        was, now = f'<p class="res-l">{h["label_swap"]}</p>', f'<p class="res-l">{e(h["label_text"])}</p>'
        if now not in s:
            if s.count(was) != 1:
                raise Stop(f'{what}: no single line "{h["label_swap"]}"')
            s = s.replace(was, now)
    if h.get('pill'):
        key = f'</summary>\n<div class="tm-drawer" id="{h["drawer"]}">'
        if s.count(key) != 1:
            raise Stop(f'{what}: no single pill for {h["drawer"]}')
        z = s.index(key)
        i = s.rindex('<summary>', 0, z) + len('<summary>')
        s = s[:i] + e(h['pill']) + s[z:]
    return s


def page_data(s, c, date, what):
    """One AudioObject for this call: takes the place of the one its old recording had, or joins the list."""
    site, host = c['site'], HOST[c['site']]
    tag = '<script type="application/ld+json">'
    spots, i = [], 0
    while True:
        i = s.find('"AudioObject"', i)
        if i < 0:
            break
        a = s.rindex('{', 0, i)
        obj, n = json.JSONDecoder().raw_decode(s[a:])
        spots.append((a, a + n, obj))
        i = a + n
    if not spots:
        raise Stop(f'{what}: no recording in the page data')
    tight = s[spots[0][0]:spots[0][0] + 12].startswith('{"@type":"')
    ln = cap(c['len'])
    new = {'@type': 'AudioObject', '@id': f'{host}/#call-{c["id"]}',
           'name': f'{NAME[site]} recorded call. {c["title"]}',
           'description': f'{VOICES}. {c["trade"]}: {c["meta"]}',
           'contentUrl': f'{host}/audio/calls/{c["id"]}.mp3', 'encodingFormat': 'audio/mpeg',
           'duration': f'PT{ln // 60}M{ln % 60}S', 'inLanguage': 'en-US', 'uploadDate': date,
           'publisher': {'@id': f'{host}/#organization'}, 'transcript': flat(c, NAME[site])}
    txt = json.dumps(new, ensure_ascii=False, separators=(',', ':') if tight else None).replace('</', '<\\/')
    at = next((x for x in spots if x[2].get('@id') == new['@id']), None)
    if not at and c.get('replaces'):
        at = next((x for x in spots if x[2].get('contentUrl', '').endswith(c['replaces'] + '.mp3')), None)
    if at:
        s = s[:at[0]] + txt + s[at[1]:]
    else:
        z = spots[-1][1]
        s = s[:z] + (',' if tight else ', ') + txt + s[z:]
    for block in s.split(tag)[1:]:
        json.loads(block[:block.index('</script>')])
    return s


def card(c, token):
    n, agent = ea(c['aria']), NAME[c['site']]
    brand = '' if c['site'] == 'ava' else f' · {agent}'
    pulse = ''.join(f'<li data-t="{t:g}"><span class="t">{clock(t, True)}</span> <span>{spoken(x)}</span></li>' for x, t in c['step'])
    tx = ''.join(f'<p><b>{side(c, q["who"], agent)}</b>{spoken(q["text"])}</p>' for q in c['cues'])
    return (f'<article class="card c-w call" data-call><span class="tag">Recorded call{brand} · {clock(c["len"], True)}</span>'
            f'<h3>{e(c["title"])}</h3><p class="meta">{e(c["meta"])}</p><div class="pl"><button type="button" class="pb" '
            f'aria-label="Play the {n} call" data-event="play_call_videos_{c["id"].split("-v5-")[0]}_{c["id"].split("-v5-")[1][:2]}">{PLAY}</button>'
            f'<div class="bar" role="slider" tabindex="0" aria-label="Position in the {n} call" aria-valuemin="0" aria-valuemax="{cap(c["len"])}" '
            f'aria-valuenow="0"><i><b></b></i></div><span class="tm">0:00 / {clock(c["len"], True)}</span></div>'
            f'<p class="meta ai-made">{e(VOICES)}</p>'
            f'<audio preload="metadata" playsinline><source src="/audio/calls/{c["id"]}.m4a?v={token}" type="audio/mp4">'
            f'<source src="/audio/calls/{c["id"]}.mp3?v={token}" type="audio/mpeg"></audio>'
            f'<ol class="pulse" aria-label="What happens on this call">{pulse}</ol>'
            f'<!-- w6:tx {c["id"]} --><details class="w6t"><summary>Read every word (full transcript)</summary>{tx}</details><!-- /w6:tx --></article>')


OLD_SLOT = {'ava-v5-01-plumbing-leak': 'ava-home-service-emergency', 'ava-v5-02-vet-clinic-front-desk': 'ava-veterinary-clinic',
            'ava-v5-03-storm-roofing-hvac': 'ava-storm-roofing-mitigation',
            'aic-v5-01-ohare-rate-sheet-sedan-sprinter': 'aic-limo-executive-sprinter', 'aic-v5-02-three-to-nine-golf-bags': 'aic-freight-charter-fleet',
            'ai100x-v5-01-consented-ad-callback': 'ai100x-solar-post25d-setter', 'ai100x-v5-02-six-branch-phone-room': 'ava-home-service-emergency'}
COUNT = 'Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven'.split()


def videos(s, calls, what):
    token = re.search(r'/audio/calls/[\w-]+\.m4a\?v=(\w+)', s).group(1)
    a = s.index('<div class="calls"><article')
    z = s.rindex('</article>', a, s.index('</section>', a)) + len('</article>')
    a += len('<div class="calls">')
    now = s[a:z].split('</article>')[:-1]
    was = len(now)
    have = {re.search(r'/audio/calls/([\w-]+)\.m4a', x).group(1): x + '</article>' for x in now}
    out, used = [], set()
    for c in DATA['calls']:
        cid, old = c['id'], OLD_SLOT.get(c['id']) if c['site'] == 'ava' else None
        fresh = next((x for x in calls if x['id'] == cid), None)
        if fresh:
            out.append(card(fresh, token))
        elif cid in have:
            out.append(have[cid])
        elif old in have:
            out.append(have[old])
        used |= {cid, old}
    out += [v for k, v in have.items() if k not in used]
    s = s[:a] + ''.join(out) + s[z:]
    n, m = COUNT[was], COUNT[len(out)]
    for x, y in ((f'Hear {n.lower()} recorded', f'Hear {m.lower()} recorded'), (f'{n} recorded', f'{m} recorded')):
        if x not in s:
            raise Stop(f'{what}: no line "{x}"')
        s = s.replace(x, y)
    return s


CLIP = {'ava-v5-01-plumbing-leak': 'plumbing', 'ava-v5-03-storm-roofing-hvac': 'hvac', 'ava-v5-02-vet-clinic-front-desk': 'electrical',
        'ava-v5-04-urgent-live-transfer': None}
STEP_OLD = {'plumbing': 'Plumbing call', 'hvac': 'HVAC call', 'electrical': 'Electrical call'}


def watch(s, calls, what):
    token = re.search(r'full\.mp3\?v=(\w+)|/audio/calls/[\w-]+\.m4a\?v=(\w+)', s)
    token = token.group(1) or token.group(2)
    for c in calls:
        if c['site'] == 'ava':
            n, old, ev = ea(c['aria']), CLIP[c['id']], 'hear_play_' + c['id'].split('-v5-')[1][:2]
            tx = '\n'.join(f'            <p><span class="spk">{side(c, q["who"], "AVA")}</span>{spoken(q["text"])}</p>' for q in c['cues'])
            clip = (f'''<article class="bs-clip" data-clip data-id="{c["id"]}">
        <div class="bs-clip-top">
          <button class="bs-clip-play" type="button" data-play aria-label="Play the {n} call" aria-pressed="false" data-event="{ev}">▶</button>
          <div class="bs-clip-meta">
            <span class="bs-clip-label">{e(c["title"])} · {e(c["meta"])}</span>
            <input type="range" class="bs-clip-scrub" data-scrub min="0" max="100" step="0.1" value="0" aria-label="Seek within the {n} call">
          </div>
          <span class="bs-clip-time" data-time>0:00 / {clock(c["len"], True)}</span>
        </div>
        <audio data-audio preload="none"><source src="/audio/calls/{c["id"]}.m4a?v={token}" type="audio/mp4"><source src="/audio/calls/{c["id"]}.mp3?v={token}" type="audio/mpeg"></audio>
        <details class="bs-clip-tx">
          <summary>Read the transcript</summary>
          <div class="tx-body">
{tx}
          </div>
        </details>
      </article>''')
            mark = f'<article class="bs-clip" data-clip data-id="{c["id"]}">'
            step = f'<div class="wt-step" data-id="{c["id"]}"><h3>{e(c["title"])} · {clock(c["len"], True)}</h3><ol>' + ''.join(f'<li>{e(x)}.</li>' for x, _ in c['step'][-3:]) + '</ol></div>'
            if mark in s:
                s = swap(s, mark, '</article>', clip, what)
                s = swap(s, f'<div class="wt-step" data-id="{c["id"]}">', '</ol></div>', step, what)
            elif old and f'/audio/v2/{old}/full.mp3' in s:
                a = s.rindex('<article class="bs-clip" data-clip>', 0, s.index(f'/audio/v2/{old}/full.mp3'))
                s = s[:a] + clip + s[s.index('</article>', a) + len('</article>'):]
                s = swap(s, f'<div class="wt-step"><h3>{STEP_OLD[old]}', '</ol></div>', step, what)
            else:
                i = s.rindex('</article>', 0, s.rindex('<p class="bs-disclosure">')) + len('</article>')
                s = s[:i] + '\n      ' + clip + s[i:]
                i = s.rindex('</ol></div>', 0, s.index('<article class="wt-fleet"')) + len('</ol></div>')
                s = s[:i] + step + s[i:]
                s = s.replace('.wt-grid{grid-template-columns:repeat(3,1fr)}', '.wt-grid{grid-template-columns:repeat(2,1fr)}')
            i = s.rindex('<p class="bs-disclosure">')                     # the last one sits under the calls
            s = s[:i] + f'<p class="bs-disclosure">{e(LABELS)}</p>' + s[s.index('</p>', i) + 4:]
        elif c['id'].startswith('aic-v5-01'):
            if '<article class="wt-fleet" aria-labelledby="wt-fleet-h">' not in s:
                print(f'NOTE    {what}: no fleet card on this page, {c["id"]} not added there')
                continue
            tx = ''.join(f'<p><span class="spk">{side(c, q["who"], "AI phone agent")}</span>{spoken(q["text"])}</p>' for q in c['cues'])
            t = clock(c['len'], True)
            keep = s[s.index('<article class="wt-fleet" aria-labelledby="wt-fleet-h">'):]
            keep = keep[:keep.index('</article>')]
            keep = keep[keep.index('</details>') + len('</details>'):].strip() + '\n    '      # its buttons stay as they are
            new = (f'''<article class="wt-fleet" aria-labelledby="wt-fleet-h">
      <h3 id="wt-fleet-h">{e(c["title"])} · {t}</h3>
      <p>{e(c["meta"])} This line is built by AI Chauffeur, our brand for fleets and transportation.</p>
      <div class="wt-pl"><button type="button" class="wt-pb" aria-pressed="false" data-event="hear_play_fleet">Play the call</button><span class="wt-tm" aria-live="off">0:00 / {t}</span></div><audio preload="none"><source src="/audio/calls/{c["id"]}.m4a?v={token}" type="audio/mp4"><source src="/audio/calls/{c["id"]}.mp3?v={token}" type="audio/mpeg"></audio>
      <p>{e(LABEL)}</p>
      <ol>
''' + ''.join(f'        <li>{e(x)}.</li>\n' for x, _ in c['step']) + f'''      </ol>
      <details>
        <summary>Read every word of this call</summary>
        <div class="tx-body">{tx}</div>
      </details>
      ''' + keep + '</article>')
            s = swap(s, '<article class="wt-fleet" aria-labelledby="wt-fleet-h">', '</article>', new, what)
            m = re.search(r"f\(a\.currentTime\)\+' / \d+:\d\d'", s)
            if not m:
                raise Stop(f'{what}: no length in the fleet player script')
            s = s[:m.start()] + f"f(a.currentTime)+' / {t}'" + s[m.end():]
    return s


def llms(s, calls, what):
    for c in calls:
        if c['site'] != 'ava':
            continue
        line = f'- [{c["title"]}]({HOST["ava"]}/audio/calls/{c["id"]}.mp3): {c["meta"]}'
        rows = s.split('\n')
        at = [i for i, r in enumerate(rows) if f'/audio/calls/{c["id"]}.mp3' in r or (OLD_SLOT.get(c['id']) and f'/audio/calls/{OLD_SLOT[c["id"]]}.mp3' in r)]
        if at:
            rows[at[0]] = line
        else:
            last = [i for i, r in enumerate(rows) if '/audio/calls/' in r]
            if not last:
                raise Stop(f'{what}: no recording lines')
            rows.insert(last[-1] + 1, line)
        s = '\n'.join(rows)
    return s


def llms_titles(s, c, what):
    """AI100X lists its calls by title and one line, no links. Swap those lines for the ones now on the page."""
    rows = s.split('\n')
    for was, now in c['llms']:
        if was not in rows and now in rows:
            continue
        if rows.count(was) != 1:
            raise Stop(f'{what}: no single line "{was}"')
        rows[rows.index(was)] = now
    return '\n'.join(rows)


def catalog(s, calls):
    rows = json.loads(s)
    for c in calls:
        row = {'n': 0, 'slug': c['id'], 'brand': c['site'], 'vertical': c['trade'], 'title': c['title'], 'biz': '', 'caller': c['caller'],
               'pills': [x for x, _ in c['step']], 'src': f'/audio/calls/{c["id"]}.mp3', 'src_m4a': f'/audio/calls/{c["id"]}.m4a',
               'duration': c['len'], 'label': LABEL, 'cues': c['cues']}
        i = next((k for k, r in enumerate(rows) if r['slug'] == c['id']), None)
        row['n'] = rows[i]['n'] if i is not None else max(r['n'] for r in rows) + 1
        if i is None:
            rows.append(row)
        else:
            rows[i] = row
    return json.dumps(rows, ensure_ascii=False, indent=1 if s.startswith('[\n') else None) + ('\n' if s.endswith('\n') else '')


# ---------- the run ----------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--from', dest='src', required=True, action='append')
    ap.add_argument('--handoff')
    ap.add_argument('--aic', default=os.path.join(os.path.dirname(ROOT), 'aichauffeur'))
    ap.add_argument('--only')
    ap.add_argument('--date', default='2026-12-22')
    ap.add_argument('--write', action='store_true')
    a = ap.parse_args()
    index = {}
    for d in a.src:
        for root, _, fs in os.walk(d):
            for f in fs:
                index.setdefault(f, os.path.join(root, f))
    path = a.handoff or index.get('explainer-handoff-v10.json')
    doc = json.load(open(path, encoding='utf-8-sig')) if path else None
    pick = set(a.only.split(',')) if a.only else None
    calls, waits = [], []
    for c in DATA['calls']:
        if pick and c['id'] not in pick:
            continue
        got, why = load(dict(c, replaces=OLD_SLOT.get(c['id'])), a.src, doc, index)
        (calls.append(got) if got else waits.append((c['id'], why)))
    pages, copies = {}, []

    def edit(base, rel, fn):
        p = os.path.join(base, rel)
        if p not in pages:
            raw = open(p, encoding='utf-8', newline='').read()
            pages[p] = [raw, raw.replace('\r\n', '\n'), '\r\n' in raw]
        pages[p][1] = fn(pages[p][1], rel)

    for c in calls:
        base = a.aic if c['site'] == 'aic' else os.path.join(ROOT, 'ai100x') if c['site'] == 'ai100x' else ROOT
        edit(base, 'index.html', lambda s, w: page_data(homes(s, c, w), c, a.date, w))
        edit(base, 'preview-clean/index.html', lambda s, w: homes(s, c, w))
        if c.get('llms'):
            edit(base, 'llms.txt', lambda s, w: llms_titles(s, c, w))
        for b in {ROOT, base}:
            for k in ('m4a', 'mp3'):
                copies.append((c[k], os.path.join(b, 'audio', 'calls', f'{c["id"]}.{k}')))
    if calls:
        edit(ROOT, 'videos/index.html', lambda s, w: videos(s, calls, w))
        edit(ROOT, 'watch/index.html', lambda s, w: watch(s, calls, w))
        edit(ROOT, 'llms.txt', lambda s, w: llms(s, calls, w))
        edit(ROOT, 'audio/calls/calls.json', lambda s, w: catalog(s, calls))
    for p, (raw, new, crlf) in pages.items():
        new = new.replace('\n', '\r\n') if crlf else new
        print(('write ' if a.write else 'would ') + ('same   ' if new == raw else 'change ') + os.path.relpath(p, os.path.dirname(ROOT)))
        if a.write and new != raw:
            open(p, 'w', encoding='utf-8', newline='').write(new)
    for src, dst in copies:
        if a.write:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copyfile(src, dst)
    for c in calls:
        print(f'MOUNTED {c["id"]}  {clock(c["len"])}  {len(c["cues"])} lines' if a.write else f'READY   {c["id"]}  {clock(c["len"])}  {len(c["cues"])} lines')
    if calls and a.write:
        print('NEXT    python3 scripts/llms_full.py, then the gates: blackbox_guard, llms-verify --local, box001-band-words')
    for cid, why in waits:
        print(f'WAITS   {cid}  {why}')
    print(f'MOUNT: {len(calls)} of {len(calls) + len(waits)} calls, {len(copies)} sound files' + ('' if a.write else ' (nothing written, add --write)'))
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Stop as x:
        sys.exit(f'MOUNT STOPPED, nothing written: {x}')
