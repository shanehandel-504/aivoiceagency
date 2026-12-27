# -*- coding: utf-8 -*-
"""AUDIO BLACK-BOX CHECK (Worker 23, Dec 14 2026). Called by tools/blackbox_guard.py; also runs alone.

Every public call recording and its manifest must carry zero metadata and zero internal vendor strings.
For each .mp3 .wav .ogg .m4a .webm and .json under the audio folders:
  1. ffprobe: format.tags must be empty (or absent). Audio files only.
  2. Raw bytes: no TOKENS, case-insensitive, as ASCII or UTF-16 (LE/BE).
New recordings are made with:
  ffmpeg -i raw -map_metadata -1 -vn -c:a libmp3lame -b:a 128k -ar 44100 -ac 1
         -af "loudnorm=I=-14:TP=-1.5:LRA=11" -write_id3v1 0 -id3v2_version 0
         -fflags +bitexact -flags:a +bitexact out.mp3
A 3-letter token can turn up by chance inside compressed frames; if it does, re-render that one track
(a 0.01 s longer gap changes every frame) rather than adding an exception.

Same file in aivoiceagency and aichauffeur.
    python3 tools/audio_blackbox.py                 # GATED folders (must be 0/0), exit 1 on a hit
    python3 tools/audio_blackbox.py --all           # every audio folder, report only, exit 0
    python3 tools/audio_blackbox.py --dirs a b      # only these folders, gated
"""
import json, os, shutil, subprocess, sys

TOKENS = ['eleven', '11labs', 'xi-api', 'retell', 'cartesia', 'openai', 'anthropic', 'claude', 'n8n',
          'gohighlevel', 'highlevel', 'sample', 'lakeview']
AUDIO_EXT = ('.mp3', '.wav', '.ogg', '.m4a', '.webm')
# Folders that must stay 0/0. Older folders (audio/samples, audio/v2 ...) are reported with --all.
GATED = ['audio/calls', 'ai100x/audio/calls', 'preview-audio-theme', 'preview-ava-awakens/audio', 'assets/audio/masters', 'ai100x/assets/audio/masters', 'ai100x/audio/voice-lab']
ALL = ['audio', 'assets/audio', 'public/audio', 'ai100x/audio', 'preview-audio-theme']

def files(dirs):
    for d in dirs:
        if not os.path.isdir(d):
            continue
        for root, _, fs in os.walk(d):
            for f in fs:
                if f.lower().endswith(AUDIO_EXT + ('.json',)):
                    yield os.path.join(root, f)

def tags(path):
    if not shutil.which('ffprobe'):
        return None
    out = subprocess.run(['ffprobe', '-v', 'quiet', '-print_format', 'json', '-show_format', path],
                         capture_output=True, text=True).stdout or '{}'
    tg = (json.loads(out).get('format') or {}).get('tags') or {}
    # MP4 file-type box fields are container structure, not metadata: no free text can live there.
    return {k: v for k, v in tg.items() if k not in STRUCTURAL}

STRUCTURAL = {'major_brand', 'minor_version', 'compatible_brands'}

def scan(path):
    hits = []
    low = open(path, 'rb').read().lower()
    for t in TOKENS:
        for enc in ('ascii', 'utf-16-le', 'utf-16-be'):
            i = low.find(t.encode(enc))
            if i >= 0:
                hits.append(f'bytes "{t}" ({enc}) at {i}')
                break
    if path.lower().endswith(AUDIO_EXT):
        tg = tags(path)
        if tg is None:
            hits.append('ffprobe missing: tags not checked')
        elif tg:
            hits.append('metadata tags ' + json.dumps(tg)[:160])
    if any(t in os.path.basename(path).lower() for t in TOKENS):
        hits.append('file name')
    return hits

def run(dirs, quiet=False):
    n = bad = 0
    for p in sorted(set(files(dirs))):
        n += 1
        for h in scan(p):
            bad += 1
            if not quiet:
                print(f'AUDIO {p.replace(os.sep, "/")}: {h}')
    return n, bad

def main(argv):
    if '--dirs' in argv:
        dirs, gated = argv[argv.index('--dirs') + 1:], True
    elif '--all' in argv:
        dirs, gated = ALL, False
    else:
        dirs, gated = GATED, True
    n, bad = run(dirs)
    print(f'AUDIO BLACK-BOX: {bad} hit(s) in {n} file(s) [{"gated" if gated else "report"}: {" ".join(dirs)}]')
    return 1 if (gated and bad) else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
