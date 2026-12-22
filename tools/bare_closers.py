# -*- coding: utf-8 -*-
"""THE THREE TEXT PAGES WITH NO CODE (BOX-025, Dec 22 2026). /your-call/ · ai100x.ai /your-plan/ · aichauffeur.ai /trip/

    python3 tools/bare_closers.py [--aic ../aichauffeur] [--write]

A texted link carries a code and gets that caller's own page. The same address with no code gets the file this tool
writes: the same clean page, open to anyone. It names no caller and says so on screen: a scripted call, labeled, with
its own words behind one pill. The recording, its length, its words and the label all come from the recorded-call
tool (tools/mount_calls_v5.py, tools/calls_v5.json, audio/calls/calls.json), so one change there reaches these pages
on the next run. Without --write it prints which page would change and exits 1 if one would.
"""
import argparse, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mount_calls_v5 as M
from mount_calls_v5 import ROOT, e, ea, spoken, Stop

H1 = 'Hear What Your Phone Can Sound Like.'
SAY = 'Hear What Your Phone Can Sound Like'
NEXT = 'Book your Discovery Call.'            # short on purpose: Screen 1 stays under 60 words with its pills closed
# `said`: the words on the call that make `asked` and `did` true. A new recording without them stops the run.
PAGES = {
    'ava': dict(
        file='your-call/index.html', call='ava-v5-01-plumbing-leak', agent='AVA', did_by='AVA', brand='AI Voice Agency', band='t-paper',
        lead='Looking for your call? Tap your text link.',
        asked='Slow drip under the sink.', did='Valve shut. Visit booked for 3:15 today.',
        said=('under my kitchen sink', 'a slow drip', 'Keep that valve closed', 'You\'re booked for three-fifteen today'),
        about='Play a recorded call and read every word. $497/month + talk time. Keep your existing phone number.',
        card='https://aivoiceagency.ai/assets/og-ava-20261215.png?v=20261215b',
        alt='AI Voice Agency. Answers every call. Books the job. $497/month + talk time.'),
    'ai100x': dict(
        file='ai100x/your-plan/index.html', call='ai100x-v5-01-consented-ad-callback', agent='AVA (AI100X Multi-Location Phone Room)', did_by='AVA', brand='AI100X', band='t-pearl',
        lead='Looking for your plan? Tap your text link.',
        asked='A call back about solar.', did='Called right back. Visit set for Thursday.',
        said=('the solar and battery request you just submitted', 'You checked the box for a call', 'I literally just hit submit', 'You\'re set for Thursday'),
        about='Play a recorded call and read every word. $497/month + talk time. Keep your existing phone number.',
        card='https://ai100x.ai/assets/og-ai100x-20261216.png?v=20261216b',
        alt='AI100X. Calls new leads in 5 seconds. Scales every location. Phone Rooms, Franchises, Auto-Dialers & Solar. $497/month + talk time.'),
    'aic': dict(
        file='trip/index.html', call='aic-v5-01-ohare-rate-sheet-sedan-sprinter', agent='AI Chauffeur', did_by='AI Chauffeur', brand='AI Chauffeur', band='t-espresso',
        lead='Looking for your trip? Tap your text link.',
        asked='O’Hare to downtown, Thursday.', did='Quoted $132. Sedan booked.',
        said=('I land at O\'Hare Thursday', 'downtown, to the Loop', 'one hundred thirty-two dollars, all in', 'You\'re booked', 'one Executive Sedan'),
        about='Play a recorded call and read every word. $497/month + talk time. Keep your existing phone number.',
        card='https://aichauffeur.ai/assets/og-aic-20261215.png?v=20261215b',
        alt='AI Chauffeur. Quotes your rates. Captures the trip 24/7. $497/month + talk time.',
        # said on the call, line by line: each value has to be in its words (checked below)
        trip=[('Pickup', 'O’Hare Airport', 'I land at O\'Hare Thursday'), ('Drop-off', 'The Loop, Chicago', 'downtown, to the Loop'),
              ('When', 'Thursday. The flight lands at 9:40 AM.', 'nine-forty in the morning'), ('Vehicle', 'Executive Sedan', 'one Executive Sedan'),
              ('Passengers', '1', 'Just me'), ('Bags', '1 carry-on', 'One carry-on'),
              ('Quote', '$132, all in', 'one hundred thirty-two dollars, all in')]),
}


HOUSE = re.compile(r'\b\d{1,6}(?= [A-Z][a-z]+ (?:Street|Court|Lane|Avenue|Road|Drive|Boulevard|Way|Place)\b)')


def no_house(t):
    """An open page never prints a house number, not even a made-up one (BOX-027). Same mark the callers' own pages use."""
    return HOUSE.sub('•••', t)


def call(cid, folder):
    """One recorded call as the page shows it: page words from calls_v5.json, spoken lines from calls.json, both sound files on disk."""
    c = next(x for x in M.DATA['calls'] if x['id'] == cid)
    r = next(x for x in json.load(open(os.path.join(ROOT, 'audio/calls/calls.json'), encoding='utf-8')) if x['slug'] == cid)
    for kind in ('.m4a', '.mp3'):
        if not os.path.isfile(os.path.join(folder, 'audio/calls', cid + kind)):
            raise Stop(f'{cid}{kind} is not in {folder}/audio/calls')
    return dict(c, len=r['duration'], cues=r['cues'])


def screen1(p, c):
    said = ' '.join(q['text'] for q in c['cues'])
    for words in p['said']:
        if words not in said:
            raise Stop(f'{c["id"]}: the summary needs words that are no longer said on the call ({words})')
    pill, trip = '<button type="button" aria-expanded="false" aria-controls="d-tx">Tap to Unfold Full Transcript</button>', ''
    if p.get('trip'):
        for k, v, words in p['trip']:
            if words not in said:
                raise Stop(f'{c["id"]}: "{k}" is no longer said on the call ({words})')
        pill += '<button type="button" aria-expanded="false" aria-controls="d-trip">See Trip Details</button>'
        trip = ('<div class="tm-drawer" id="d-trip" hidden>\n<h3>Trip Details From This Call</h3>\n<dl class="mp-sum" style="margin-top:12px">'
                + ''.join(f'<div><dt>{e(k)}</dt><dd>{e(v)}</dd></div>' for k, v, _ in p['trip']) + '</dl>\n</div>\n')
    tx = '<div class="tx">' + ''.join(f'<p><b>{e(M.side(c, q["who"], p["agent"]))}</b>{no_house(spoken(q["text"]))}</p>' for q in c['cues']) + '</div>'
    return '\n'.join([
        f'<h1>{e(H1)}</h1>', f'<p class="pc-lead">{e(p["lead"])}</p>', M.box(c, 'cp cap sheen', 'portal_listen', c['home'].get('title') or c['title']), M.LAB,
        f'<div class="tm-pills" data-pc="txpill">{pill}</div>',
        f'{trip}<div class="tm-drawer" id="d-tx" hidden>\n<h3>{e(c["title"])}</h3>\n{tx}\n</div>',
        '<div class="tm">', f'<p class="tm-b in"><b>What the Caller Asked For</b><span>{e(p["asked"])}</span></p>',
        f'<p class="tm-b in"><b>What {e(p["did_by"])} Did</b><span>{e(p["did"])}</span></p>',
        f'<p class="tm-b out"><b>What Happens Next</b><span>{e(NEXT)}</span></p>', '</div>'])


def moves(site):
    """The three setup cards as the page's own script fills them when there is no caller, so the file and the screen say the same."""
    js = f'console.log(JSON.stringify(require({json.dumps(os.path.join(ROOT, "assets/js/clean-2027.js"))}).plan({json.dumps(site)}, [], "")))'
    got = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, encoding='utf-8', check=True).stdout)
    if len(got) != 3:
        raise Stop(f'{site}: {len(got)} setup cards, 3 wanted')
    return '\n'.join(f'<article class="kc" data-pc="move"><span class="n" aria-hidden="true"></span><h3>{e(h)}</h3><p>{e(t)}</p></article>' for h, t in got)


def one(s, start, stop, new, what):
    if start in s:                                                           # a missing `stop` must not reach into the next band
        rest = s.split(start, 1)[1]
        if stop not in rest or '<section' in rest.split(stop, 1)[0]:
            raise Stop(f'{what}: no end marker for {start[:70]}')
    return M.swap(s, start, stop, start + new + stop, what)


def build(site, p, s, c):
    f, name = p['file'], ea(f'{SAY} | {p["brand"]}')
    s = one(s, '<title>', '</title>', name, f)
    for key, val in (('name="description"', p['about']), ('property="og:title"', None), ('property="og:description"', p['about']),
                     ('property="og:image"', p['card']), ('property="og:image:alt"', p['alt'])):
        s = one(s, f'<meta {key} content="', '">', name if val is None else ea(val), f)
    s = one(s, f'<section class="band cb {p["band"]} first" id="top"><div class="wrap">\n', '\n</div></section>\n', screen1(p, c), f)
    s = one(s, '<div class="kcs">\n', '\n</div>\n', moves(site), f)
    s = re.sub(r'call_id=PREVIEW-[A-Z0-9]+&amp;', '', s)                      # two booking links, no made-up code on them
    mark = '<script type="application/json" id="mp-data">'                   # a caller's record: this page has none
    if mark in s:
        s = M.swap(s, mark, '</script>\n', '', f)
    for bad in ('mp-data', 'PREVIEW-', 'call_id', '<b>You</b>', '<video', 'data-pc="h1"', 'data-pc="tx"'):
        if bad in s:
            raise Stop(f'{f}: "{bad}" is still on the page')
    return s


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--aic', default=os.path.join(ROOT, '..', 'aichauffeur'))
    a.add_argument('--write', action='store_true')
    o = a.parse_args()
    out = []
    for site, p in PAGES.items():
        base = o.aic if site == 'aic' else ROOT
        path = os.path.join(base, p['file'])
        c = call(p['call'], os.path.join(ROOT, 'ai100x') if site == 'ai100x' else base)
        was = open(path, encoding='utf-8', newline='').read()
        out.append((site, p['file'], path, was, build(site, p, was, c)))
    stale = 0
    for site, name, path, was, now in out:                                   # nothing is written unless all three build
        same = was == now
        stale += not same
        if o.write and not same:
            open(path, 'w', encoding='utf-8', newline='').write(now)
        print(f'{"same   " if same else "written" if o.write else "CHANGE "} {site:6} {name}')
    return 1 if stale and not o.write else 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Stop as x:
        sys.exit(f'STOP    {x}')
