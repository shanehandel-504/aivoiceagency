#!/usr/bin/env python3
"""voice_lab_mount.py · put the Dec 25 same-script ear-test clips on ai100x.ai/voice-lab/.

  python3 tools/voice_lab_mount.py --src <ear-test-2026-12-25 folder> [--write]

Reads the six blinded MP3s exactly as the Voice room saved them (Drive or PASTE copy of
05-VIDEO-AND-SOCIAL-LEFT-PC/ear-test-2026-12-25/). It copies them to ai100x/audio/voice-lab/ under lower-case names,
reads each file's true length with ffprobe, and writes one marked section and one marked JSON-LD block into
ai100x/voice-lab/index.html. The numbers in the tables are the Voice room's scorecard numbers for these same clips
(SCORECARD.md in that folder). The page never prints the key at the bottom of that scorecard: no voice or vendor is named.
It swaps whole, exact strings only. Nothing is deleted. Safe to run twice.
"""
import argparse, json, os, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import audio_blackbox
redone = []

CLIPS = [  # file, name on the page, what it is
    ('Voice-Option-1.mp3', 'Voice Option 1', 'AVA, the same five moments'),
    ('Voice-Option-2.mp3', 'Voice Option 2', 'AVA, the same five moments'),
    ('Voice-Option-3.mp3', 'Voice Option 3', 'AVA, the same five moments'),
    ('Voice-Option-4.mp3', 'Voice Option 4', 'AVA, the same five moments'),
    ('Noise-Check-Option-3.mp3', 'Noise Check, Option 3', 'Option 3 again, with car noise behind the caller'),
    ('AIC-Charter-Proof.mp3', 'Fleet Charter Proof', 'A limo fleet call: the five moments, plus charter and airport quotes'),
]
MOMENTS = [  # moment, option 1..4, fleet
    ('A short joke, and the first two seconds of warmth', '0:17', '0:14', '0:16', '0:13', '0:15'),
    ('The caller cuts in with a weekend rule', '0:43', '0:40', '0:46', '0:46', '0:40'),
    ('“How much does it cost?”', '1:08', '0:52', '0:57', '0:54', '0:50'),
    ('“It frustrated our customers”', '1:22', '1:06', '1:14', '1:07', '1:06'),
    ('“Did you already text me a plan?”', '1:44', '1:28', '1:35', '1:24', '2:24'),
]
SPEED = [  # clip, test tool p50, p95, measured on the recording p50, p95
    ('Voice Option 1', '1.53 s', '2.77 s', '1.12 s', '2.86 s'),
    ('Voice Option 2', '1.53 s', '3.19 s', '1.20 s', '2.86 s'),
    ('Voice Option 3', '1.44 s', '2.32 s', '1.42 s', '2.10 s'),
    ('Voice Option 4', '0.83 s', '2.07 s', '0.62 s', '1.54 s'),
    ('Fleet Charter Proof', '1.11 s', '1.40 s', '0.78 s', '1.70 s'),
]
NOISE = [('Voice Option 3, quiet room', '1.44 s', '2.32 s', 'Said the rule back and asked what counts as urgent.'),
         ('Voice Option 3, car noise', '1.52 s', '2.03 s', 'Held. Same answer.')]

def dur(p):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], check=True, capture_output=True, text=True).stdout.strip())
def rate(p):
    return '%dk' % round(int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=bit_rate', '-of', 'csv=p=0', p], check=True, capture_output=True, text=True).stdout.strip()) / 1000)
def mmss(s):
    s = int(round(s)); return '%d:%02d' % (s // 60, s % 60)
def table(cap, head, rows):
    h = '<div class="cmp27-tbl"><table class="stk27"><caption>%s</caption><thead><tr>%s</tr></thead><tbody>' % (cap, ''.join('<th scope="col">%s</th>' % x for x in head))
    for r in rows: h += '<tr><th scope="row">%s</th>%s</tr>' % (r[0], ''.join('<td data-h="%s">%s</td>' % (head[i + 1], c) for i, c in enumerate(r[1:])))
    return h + '</tbody></table></div>'
def block(h, start, end, body, anchor):
    a, b = h.find(start), h.find(end)
    if a > -1 and b > a: return h[:a] + start + body + end + h[b + len(end):]
    if h.count(anchor) != 1: sys.exit('anchor found %d times, expected 1: %s' % (h.count(anchor), anchor[:70]))
    return h.replace(anchor, start + body + end + '\n' + anchor)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--src', required=True); ap.add_argument('--write', action='store_true'); a = ap.parse_args()
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); out = os.path.join(root, 'ai100x', 'audio', 'voice-lab'); page = os.path.join(root, 'ai100x', 'voice-lab', 'index.html')
    rows, graph = '', []
    for f, name, what in CLIPS:
        p = os.path.join(a.src, f)
        if not os.path.isfile(p): sys.exit('MISSING: ' + f)
        L = dur(p); web = f.lower()
        if a.write:
            os.makedirs(out, exist_ok=True); dst = os.path.join(out, web); shutil.copyfile(p, dst); lead = 0
            while audio_blackbox.scan(dst):  # a short token can turn up by chance inside compressed frames: re-encode with a tiny lead-in, same rate
                lead += 10
                if lead > 60: sys.exit('still a byte hit after 6 tries: ' + web)
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-map_metadata', '-1', '-vn', '-af', 'adelay=%d' % lead, '-c:a', 'libmp3lame', '-b:a', rate(p), '-write_id3v1', '0', '-id3v2_version', '0',
                                '-fflags', '+bitexact', '-flags:a', '+bitexact', dst], check=True)
                redone.append('%s (+%d ms)' % (web, lead))
            L = dur(dst)
        if f == CLIPS[3][0]: rows += '<details class="more-calls"><summary>Hear three more clips +</summary>'   # three clips show, the rest wait in one closed drawer (Dec 27 2026)
        rows += ('<div class="et27"><h3>%s <span>%s</span></h3><p>%s.</p><audio controls preload="none" src="/audio/voice-lab/%s" aria-label="Practice call: %s" '
                 'onplay="document.querySelectorAll(\'audio\').forEach(a=>a!==this&&a.pause())"></audio></div>') % (name, mmss(L), what, web, name)
        graph.append({'@type': 'AudioObject', '@id': 'https://ai100x.ai/voice-lab/#' + web[:-4], 'name': name + ' · same-script practice call', 'description': what + '. One test caller, one script, one full practice call.',
                      'contentUrl': 'https://ai100x.ai/audio/voice-lab/' + web, 'encodingFormat': 'audio/mpeg', 'duration': 'PT%dM%dS' % (int(round(L)) // 60, int(round(L)) % 60), 'inLanguage': 'en-US',
                      'isPartOf': {'@id': 'https://ai100x.ai/voice-lab/#article'}})
    sec = ('<section class="cmp27" id="ear-test"><div class="cmp27-in"><h2>Same script, four voices. Play them here.</h2>'
           '<p>One test caller. One script. Four voice options for AVA. Each clip is one full practice call from our test tool, not a call on a phone line. Play them on your phone speaker. Pick by ear.</p>'
           + rows + '</details>'
           '<h3 class="et27-h">Where the five moments are</h3>'
           + table('The same five moments in every clip, with the time each one starts.', ['Moment', 'Option 1', 'Option 2', 'Option 3', 'Option 4', 'Fleet Charter Proof'], MOMENTS) +
           '<h3 class="et27-h">How fast each voice answered</h3>'
           '<p>This is the wait from the caller&#8217;s last word to the first word back. Half the replies were faster than the first number. Ninety-five in a hundred were faster than the second.</p>'
           + table('Reply wait on these practice calls. The test tool reports one pair. We measured the other pair on the recording.', ['Clip', 'Test tool, typical', 'Test tool, slow end', 'Measured, typical', 'Measured, slow end'], SPEED) +
           '<h3 class="et27-h">The same voice in car noise</h3>'
           + table('Option 3 with car noise behind the caller. Reply waits are the test tool&#8217;s numbers.', ['Clip', 'Typical wait', 'Slow end', 'The weekend rule cut-in'], NOISE) +
           '<p>These numbers come from practice calls in a test tool. A call on a real phone line adds its own wait.</p></div></section>')
    css = ('<style id="et27-css">.et27{border:1px solid #C9CDD6;background:#FFFFFF;color:#0A0A0F;max-width:760px;margin:16px 0 0;padding:14px 16px 16px;text-align:left}'
           '.et27 h3{font-size:18px;line-height:1.3;margin:0;display:flex;justify-content:space-between;gap:12px}.et27 h3 span{font-weight:600;font-variant-numeric:tabular-nums}'
           '.et27 p{margin:6px 0 10px;font-size:16px;line-height:1.5}.et27 audio{display:block;width:100%;height:48px}.et27-h{font-size:20px;margin:32px 0 8px;text-align:left}'
           '.more-calls{margin:16px 0 0}'
           '.more-calls>summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;min-height:48px;padding:0 18px;border:2px solid currentColor;border-radius:999px;font-size:16px;font-weight:700;line-height:1.3}.more-calls>summary::-webkit-details-marker{display:none}.more-calls>summary:focus-visible{outline:3px solid currentColor;outline-offset:3px}</style>')
    h = open(page, encoding='utf-8').read()
    h = block(h, '<!-- ear-test-css:start -->', '<!-- ear-test-css:end -->', css, '<style id="ax27-fix">')
    h = block(h, '<!-- ear-test:start -->', '<!-- ear-test:end -->', sec, '<section class="cmp27"><div class="cmp27-in"><h2>Hear one of our recorded calls</h2>')
    h = block(h, '<!-- ear-test-ld:start -->', '<!-- ear-test-ld:end -->', '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('</', '<\\/') + '</script>', '</head>')
    if a.write:
        with open(page, 'w', encoding='utf-8', newline='\n') as f: f.write(h)
    print('%d clips · %s · %s' % (len(CLIPS), ', '.join(mmss(dur(os.path.join(a.src, f))) for f, _, _ in CLIPS), 'WRITTEN' if a.write else 'dry run'))
    if redone: print('re-encoded once to clear a chance byte match: ' + ', '.join(redone))

if __name__ == '__main__':
    main()
