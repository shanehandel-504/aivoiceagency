"""mount_calls_v5.py against the live homepages: putting a call back on a page that already carries it changes nothing.
Run: python3 tools/tests/test_mount_calls.py [path to the aichauffeur repo]"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import mount_calls_v5 as m

AIC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(ROOT), 'aichauffeur')
BASE = {'ava': ROOT, 'ai100x': os.path.join(ROOT, 'ai100x'), 'aic': AIC}
rows = {r['slug']: r for r in json.load(open(os.path.join(ROOT, 'audio/calls/calls.json'), encoding='utf-8'))}
bad = ran = 0
for c in m.DATA['calls']:
    row = rows[c['id']]
    c = dict(c, len=row['duration'], cues=row['cues'])
    for page in ('index.html', 'preview-clean/index.html'):
        f = os.path.join(BASE[c['site']], page)
        if not os.path.exists(f):
            print('skip', f)
            continue
        s, ran = open(f, encoding='utf-8').read(), ran + 1
        t = m.homes(s, c, page)
        if t != s:
            bad += 1
            i = next(k for k in range(min(len(s), len(t))) if s[k] != t[k])
            print('CHANGED', c['id'], page, '\n  page:', s[i - 60:i + 80].replace('\n', '|'), '\n  tool:', t[i - 60:i + 80].replace('\n', '|'))
print(f'{ran} page checks, {bad} changed')
sys.exit(1 if bad or not ran else 0)
