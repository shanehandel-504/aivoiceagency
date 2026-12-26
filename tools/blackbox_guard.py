# -*- coding: utf-8 -*-
"""BLACK-BOX GUARD v1 (Shane's ruling, Dec 12 2026, permanent).

Public pages answer WHAT our AI phone agents do for a business, generously. They never explain HOW we
build, and never name an internal AI model, builder or backend tool. This guard scans VISIBLE text on
every served page (text nodes, <title>, meta description / og / twitter, alt / title / aria-label /
placeholder, JSON-LD strings) plus llms.txt and llms-full.txt, and fails on any term in DENY below.

Customer-owned tools stay allowed: Google Maps, Google Calendar, ServiceTitan, Jobber, Housecall Pro,
Book Rides Online, WhatsApp Business, Facebook Lead Ads (and any other tool the customer already runs).

Same file in aivoiceagency and aichauffeur (only the KNOWN list differs per repo). Run from the repo root:
    python3 tools/blackbox_guard.py              # every served page, exit 1 on a hit
    python3 tools/blackbox_guard.py --paths a b  # only these files
    python3 tools/blackbox_guard.py --report     # list hits, exit 0 (baseline)
    python3 tools/blackbox_guard.py --no-audio   # skip the call-recording check (tools/audio_blackbox.py)
"""
import html, json, os, re, sys
from html.parser import HTMLParser

# One list for the whole company. The same list lives in api/ask.js, assets/js/everything-box.js,
# assets/js/free-info-box.js and CLAUDE.md. Change all of them together.
DENY = [
    'Gemini', 'Carbon', 'Neon', 'Claude', 'Claude Code', 'Opus', 'Fable', 'Duet', 'ChatGPT', 'Codex',
    'Grok', 'Perplexity', 'Retell', 'Tell-1', 'Conductor', 'n8n', 'GoHighLevel', 'Doppler', 'Vercel',
    'Higgsfield', 'HyperFrames', 'onetake', 'OpenMotion', 'git worktree', 'system prompt',
    'prompt engineering',
]
# Common English words on the list match only in their brand spelling (capital first letter,
# whole word), so "carbon monoxide", "neon sign" or "a fable" never trip the guard.
CASE_SENSITIVE = {'Carbon', 'Neon', 'Opus', 'Fable', 'Duet', 'Conductor', 'Codex', 'Grok'}
EXTRA = [('Go High Level', 'GoHighLevel'), ('HighLevel', 'GoHighLevel'), ('Tell 1', 'Tell-1'),
         ('Retell AI', 'Retell'), ('Anthropic', 'Claude'), ('OpenAI', 'ChatGPT')]

def _rx():
    out = []
    for t in DENY:
        flags = 0 if t in CASE_SENSITIVE else re.I
        out.append((t, re.compile(r'(?<![\w-])' + re.escape(t).replace(r'\ ', r'[\s-]+') + r'(?![\w])', flags)))
    for t, label in EXTRA:
        out.append((label, re.compile(r'(?<![\w-])' + re.escape(t).replace(r'\ ', r'[\s-]+') + r'(?![\w])', re.I)))
    return out
RX = _rx()

# Lines already on the wire on Dec 12 2026, before this guard existed. Each entry is (page, exact piece
# of the hit's context). They are reported, not failed, until a words-ok sweep gives them new words.
# Remove an entry the day its line changes. Never add one without Shane's say.
KNOWN = []  # Dec 12 night: every legacy line reworded (draft PR, waits on Shane's words ok)

# Shane, Dec 25 2026, v11.2 voice-lab editorial pages. Shane ordered these three ai100x.ai pages by name. They
# report what a voice maker publishes about its own voices, so they must print that maker's product name.
# The allowance is this narrow on purpose: these exact files, these exact names, and nothing else. Every other
# page, both llms files at the repo root and every other name on DENY still fail. aichauffeur.ai has no such
# page, so this list matches nothing in that repo (0 of these names there, Shane's standing order).
EDITORIAL = {
    'ai100x/voice-lab/index.html': {'Grok'},
    'ai100x/voice-lab/grok-eve-sal-voice-benchmark/index.html': {'Grok'},
    'ai100x/voice-lab/elevenlabs-v4-expressive-business-voices/index.html': {'Grok'},
}

SKIP_DIRS = {'.git', 'node_modules', 'reports', 'tools', 'scripts', 'docs', 'automation', 'retell-backups',
             '.claude', 'infra', 'archive', 'ops', 'config-snapshots', 'audits', 'bricks', 'hq',
             'cockpit', 'preview-casting', 'legacy', 'voice-stack', '.ava_build_tmp', 'runs', 'work', 'scenarios'}
ATTRS = {'alt', 'title', 'aria-label', 'placeholder'}
META = {'description', 'og:title', 'og:description', 'twitter:title', 'twitter:description', 'keywords'}

class Visible(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.skip, self.ld = [], 0, False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ('script', 'style', 'noscript', 'template'):
            if tag == 'script' and (a.get('type') or '').lower() in ('application/ld+json', 'application/json'):
                self.ld = True
            else:
                self.skip += 1
        for k, v in attrs:
            if v and k in ATTRS:
                self.out.append(v)
        if tag == 'meta' and (a.get('name') or a.get('property') or '').lower() in META and a.get('content'):
            self.out.append(a['content'])
    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'noscript', 'template'):
            if self.ld: self.ld = False
            elif self.skip: self.skip -= 1
    def handle_data(self, d):
        if self.ld:
            try:
                self.out.extend(_strings(json.loads(d)))
            except Exception:
                self.out.append(d)
        elif not self.skip:
            self.out.append(d)

def _strings(o):
    if isinstance(o, str): return [o]
    if isinstance(o, dict): return [s for v in o.values() for s in _strings(v)]
    if isinstance(o, list): return [s for v in o for s in _strings(v)]
    return []

def scan_text(text):
    hits = []
    for label, rx in RX:
        for m in rx.finditer(text):
            s = max(0, m.start() - 40)
            hits.append((label, ' '.join(text[s:m.end() + 40].split())))
    return hits

def scan_file(path):
    raw = open(path, encoding='utf-8', errors='replace').read()
    if path.endswith('.html'):
        p = Visible(); p.feed(raw); text = '\n'.join(p.out)
    else:
        text = raw
    return scan_text(html.unescape(text))

def served(root='.'):
    for d, dirs, files in os.walk(root):
        rel = os.path.relpath(d, root)
        top = rel.split(os.sep)[0]
        if top in SKIP_DIRS:
            dirs[:] = []; continue
        for f in files:
            if f.endswith('.html') or (rel == '.' and f in ('llms.txt', 'llms-full.txt')):
                yield os.path.normpath(os.path.join(d, f))

def main(argv):
    report = '--report' in argv
    paths = argv[argv.index('--paths') + 1:] if '--paths' in argv else list(served())
    total = known = editorial = 0
    for p in sorted(paths):
        for label, ctx in scan_file(p):
            rel = os.path.normpath(p).replace(os.sep, '/')
            if label in EDITORIAL.get(rel, ()):
                editorial += 1   # counted and shown in one line below, never failed
                continue
            if any(rel == kp and piece in ctx for kp, piece in KNOWN):
                known += 1
                print(f'KNOWN {rel}: [{label}] ...{ctx}...')
                continue
            total += 1
            print(f'{rel}: [{label}] ...{ctx}...')
    if editorial:
        print(f'EDITORIAL ALLOWANCE (Shane, Dec 25 2026): {editorial} line(s) on the voice-lab pages, not counted')
    print(f'BLACK-BOX GUARD: {total} new hit(s), {known} known live line(s), {len(paths)} file(s)')
    if '--paths' not in argv and '--no-audio' not in argv:
        # Worker 23 (Dec 14 2026): public call recordings + manifests, ffprobe tags and raw bytes.
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import audio_blackbox
        n, bad = audio_blackbox.run(audio_blackbox.GATED)
        print(f'AUDIO BLACK-BOX: {bad} hit(s) in {n} file(s)')
        total += bad
    return 0 if (report or total == 0) else 1

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
