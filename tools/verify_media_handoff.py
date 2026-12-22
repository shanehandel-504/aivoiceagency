# -*- coding: utf-8 -*-
"""MEDIA HANDOFF CHECK (BOX-017, Dec 21 2026). Read-only: it opens files and prints a verdict. It never
edits, moves, re-encodes or copies a file. A file that fails goes back to the room that made it.

    python3 tools/verify_media_handoff.py --dir <folder with the masters> [--handoff explainer-handoff-v10.json]
            [--calls 8] [--films 4] [--spots 3] [--json report.json]
    python3 tools/verify_media_handoff.py --dir audio/calls --no-sha          # audio checks only

Every recorded call (.m4a and .mp3 with the same file name):
  checksum matches the handoff · AAC-LC in the .m4a, index in front of the sound (faststart) · MP3 in the .mp3
  -14.0 LUFS (+/- 0.5) · true peak at or under -1.5 dBTP · zero metadata, zero internal names in the bytes
  both files the same length (within 0.12 s) · measured length printed for data-len
Every film (.mp4): checksum · H.264 + AAC · faststart · zero metadata · poster and .vtt beside it · caption
  times in order and inside the film · house words clean in the captions
House words are checked in every transcript, title and caption the handoff carries.
Exit 1 on any miss. Python 3 standard library + ffmpeg/ffprobe.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import audio_blackbox as AB

LUFS, LUFS_TOL, PEAK_MAX, PAIR_TOL = -14.0, 0.5, -1.5, 0.12
HEX64 = re.compile(r'\b[0-9a-fA-F]{64}\b')
MEDIA = ('.m4a', '.mp3', '.mp4', '.vtt', '.jpg', '.jpeg', '.png', '.webp')
# Words a customer may not read or hear on our own surfaces (CLAUDE.md sections 2 and 3).
WORDS = [
    r'live hand-?off', r'warm transfer', r'whisper', r'AI receptionist', r'sounds? human', r'guarantee\w*', r'unlimited',
    r'samples?', r'\bAPI\b', r'speed-to-lead', r'appointment cent(?:er|re)s?', r'lock(?:ed|ing)?(?: it| that| you)? in\b', r'Handel\b',
    r'free (?:minutes|trial)', r'\$250', r'prepaid', r'wallet',
    r'Retell', r'n8n', r'GoHighLevel', r'HighLevel', r'Eleven ?Labs', r'Higgsfield', r'HeyGen', r'Kling', r'Seedance',
    r'Claude', r'ChatGPT', r'OpenAI', r'Anthropic', r'Gemini', r'Vercel', r'Doppler', r'Codex\b',
]
WORDS_RE = re.compile('|'.join(f'(?:{w})' for w in WORDS), re.I)
HOLD_RE = re.compile(r'\b(?:dealership|car dealer|motorcycle|harley)\w*', re.I)   # permanent hold list: never an example


def sh(*a):
    return subprocess.run(a, capture_output=True, text=True, errors='replace')


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def probe(p):
    return json.loads(sh('ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', p).stdout or '{}')


def loud(p):
    err = sh('ffmpeg', '-hide_banner', '-nostats', '-i', p, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-').stderr
    tail = err[err.rfind('Summary:'):]
    i, k = re.search(r'\bI:\s+(-?[\d.]+) LUFS', tail), re.search(r'\bPeak:\s+(-?[\d.]+) dBFS', tail)
    return (float(i.group(1)) if i else None), (float(k.group(1)) if k else None)


def faststart(p):
    """True when the index box sits in front of the media box, read box by box."""
    size, pos = os.path.getsize(p), 0
    with open(p, 'rb') as f:
        while pos + 8 <= size:
            f.seek(pos)
            head = f.read(16)
            n, kind = int.from_bytes(head[:4], 'big'), head[4:8]
            if kind == b'moov':
                return True
            if kind == b'mdat':
                return False
            if n == 1:
                n = int.from_bytes(head[8:16], 'big')
            if n < 8:
                return False
            pos += n
    return False


def stream_tags(info):
    ok = {'language', 'handler_name', 'vendor_id'}
    bad = {}
    for s in info.get('streams', []):
        for k, v in (s.get('tags') or {}).items():
            if k == 'encoder' and re.fullmatch(r'Lavc( lib\w+)?', v):     # the codec name the container itself needs
                continue
            if k not in ok or (k == 'handler_name' and v not in ('SoundHandler', 'VideoHandler', 'Core Media Audio', 'Core Media Video')):
                bad[k] = v
    return bad


SHA_KEY = re.compile(r'(_?sha_?-?256_?|checksums?|hash(?:es)?)', re.I)
FILE_GROUPS = ('files', 'paths', 'media', 'sources')
SLOT_KEYS = ('m4a', 'mp3', 'mp4', 'vtt', 'poster', 'mp4wide', 'vttwide', 'posterwide')


def paths_in(obj):
    """(key, file name) for every media path written straight into this object or list."""
    rows = obj.items() if isinstance(obj, dict) else (('', v) for v in obj) if isinstance(obj, list) else ()
    return [(str(k).lower(), os.path.basename(v.replace('\\', '/').split('?')[0])) for k, v in rows
            if isinstance(v, str) and not HEX64.search(v) and v.lower().split('?')[0].endswith(MEDIA)]


def sums_from(obj, out):
    """Collect every file name to checksum pair, whatever shape the handoff uses.

    Read as one item: paths beside the checksums, or in a "files" group, with checksums beside them
    (mp4_sha256, sha256_m4a) or in their own group ("sha256": {"m4a": ..., "mp3": ...}). The same key wins.
    The file ending is used only when one file has it, so a phone film never lends its checksum to a wide film.
    """
    if isinstance(obj, dict):
        names, hashes = paths_in(obj), []
        for k, v in obj.items():
            if isinstance(v, str):
                m = HEX64.search(v)
                if m and k.lower().endswith(MEDIA):
                    out[os.path.basename(k.replace('\\', '/'))] = m.group(0).lower()
                elif m:
                    hashes.append((SHA_KEY.sub('', k), m.group(0).lower()))
                continue
            if k.lower() in FILE_GROUPS:
                names += paths_in(v)
            if isinstance(v, dict) and SHA_KEY.fullmatch(k):
                hashes += [(hk, HEX64.search(h).group(0).lower()) for hk, h in v.items()
                           if isinstance(h, str) and HEX64.search(h) and not hk.lower().endswith(MEDIA)]
            sums_from(v, out)
        plain = lambda t: re.sub(r'[_\-\s]', '', t).lower()
        files = {n for _, n in names}
        for hk, h in hashes:
            stem = plain(hk)
            hit = {n for nk, n in names if stem and plain(nk) == stem}
            if not hit and stem:
                hit = {n for n in files if n.lower().endswith('.' + stem)}
            if not hit and len(files) == 1 and len(hashes) == 1 and stem not in SLOT_KEYS:
                hit = files
            if len(hit) == 1:
                out[hit.pop()] = h
    elif isinstance(obj, list):
        for v in obj:
            sums_from(v, out)


def strings(obj, path=''):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if not str(k).startswith('_'):
                yield from strings(v, f'{path}.{k}')
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from strings(v, f'{path}[{i}]')
    elif isinstance(obj, str) and not obj.lower().split('?')[0].endswith(MEDIA) and not HEX64.search(obj):
        yield path, obj


def chauffeur(obj, name=''):
    """Ids of AI Chauffeur calls and films whose words name AVA. aichauffeur.ai has one agent name."""
    if isinstance(obj, dict):
        name = next((str(obj[k]) for k in ('id', 'slug', 'name', 'slot') if isinstance(obj.get(k), str)), name)
        for k, v in obj.items():
            if k in ('id', 'slug', 'name', 'slot', 'brand', 'site', 'speaker', 'who', 'voice'):
                continue
            yield from chauffeur(v, k if re.match(r'(?:ava|aic|ai100x|concierge|wybi)[-_]', str(k)) else name)
    elif isinstance(obj, list):
        for v in obj:
            yield from chauffeur(v, name)
    elif isinstance(obj, str) and re.search(r'(?:^|[-_])aic[-_]', name) and re.search(r'\bAVA\b', obj, re.I):
        yield name


def words(text):
    return sorted({m.group(0) for m in WORDS_RE.finditer(text)} | {m.group(0) for m in HOLD_RE.finditer(text)})


def vtt(p, length):
    miss, last, n = [], 0.0, 0
    t = open(p, encoding='utf-8-sig').read()
    if not t.startswith('WEBVTT'):
        miss.append('does not start with WEBVTT')
    sec = lambda x: sum(float(v) * 60 ** i for i, v in enumerate(reversed(x.split(':'))))
    for a, b in re.findall(r'([\d:.]+) --> ([\d:.]+)', t):
        a, b, n = sec(a), sec(b), n + 1
        if b <= a or a < last - 0.001:
            miss.append(f'cue {n} out of order')
        last = a
        if length and b > length + 0.25:
            miss.append(f'cue {n} ends at {b:.2f}, after the film')
    if not n:
        miss.append('no cues')
    w = words(re.sub(r'[\d:.]+ --> .*', '', t))
    if w:
        miss.append('words: ' + ', '.join(w))
    return miss


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dir', required=True, action='append')
    ap.add_argument('--handoff')
    ap.add_argument('--no-sha', action='store_true')
    ap.add_argument('--calls', type=int)
    ap.add_argument('--films', type=int)
    ap.add_argument('--spots', type=int, default=0)
    ap.add_argument('--json')
    a = ap.parse_args()
    for t in ('ffmpeg', 'ffprobe'):
        if not shutil.which(t):
            sys.exit(f'HANDOFF CHECK: {t} is not installed here')
    found = {}
    for d in a.dir:
        for root, _, fs in os.walk(d):
            for f in fs:
                if f.lower().endswith(MEDIA):
                    found.setdefault(f, os.path.join(root, f))
    if not found:
        sys.exit('HANDOFF CHECK: no media files in ' + ', '.join(a.dir))
    want, doc, miss, rows = {}, None, [], []
    if a.handoff:
        path = next((p for p in [a.handoff] + [os.path.join(d, a.handoff) for d in a.dir] if os.path.isfile(p)), None)
        if not path:
            sys.exit(f'HANDOFF CHECK: {a.handoff} is not here and not in ' + ', '.join(a.dir))
        doc = json.load(open(path, encoding='utf-8-sig'))
        sums_from(doc, want)
        for where, s in strings(doc):
            w = words(s)
            if w:
                miss.append(f'handoff{where}: words {", ".join(w)}')
        miss += [f'{c}: says "AVA" on an AI Chauffeur call. On that site the agent is only "AI Chauffeur"' for c in sorted(set(chauffeur(doc)))]
        for n in sorted(set(want) - set(found)):
            miss.append(f'{n}: named in the handoff, not in the folder')
    elif not a.no_sha:
        sys.exit('HANDOFF CHECK: give --handoff, or --no-sha for an audio-only check')

    def common(name, p, info):
        out = []
        if not a.no_sha:
            if name not in want:
                out.append('no checksum in the handoff')
            elif sha(p) != want[name]:
                out.append('checksum does not match the handoff')
        tg = {k: v for k, v in ((info.get('format') or {}).get('tags') or {}).items() if k not in AB.STRUCTURAL}
        tg.update(stream_tags(info))
        if tg:
            out.append('metadata ' + json.dumps(tg)[:120])
        return out

    calls = sorted({os.path.splitext(f)[0] for f in found if f.lower().endswith(('.m4a', '.mp3'))})
    for c in calls:
        lens = {}
        for ext, codec in (('.m4a', 'aac'), ('.mp3', 'mp3')):
            n = c + ext
            if n not in found:
                miss.append(f'{n}: missing')
                continue
            p, bad = found[n], []
            info = probe(p)
            bad += common(n, p, info) + [h for h in AB.scan(p) if not h.startswith('metadata')]
            au = [s for s in info.get('streams', []) if s.get('codec_type') == 'audio']
            if len(info.get('streams', [])) != 1 or not au or au[0].get('codec_name') != codec:
                bad.append(f'not one {codec} stream')
            elif codec == 'aac' and au[0].get('profile') != 'LC':
                bad.append(f'AAC profile {au[0].get("profile")}, not LC')
            if ext == '.m4a' and not faststart(p):
                bad.append('index is behind the sound (no faststart)')
            i, k = loud(p)
            if i is None or abs(i - LUFS) > LUFS_TOL:
                bad.append(f'loudness {i} LUFS')
            if k is None or k > PEAK_MAX:
                bad.append(f'true peak {k} dBTP, over {PEAK_MAX}')
            lens[ext] = float((info.get('format') or {}).get('duration') or 0)
            rows.append({'file': n, 'seconds': round(lens[ext], 3), 'lufs': i, 'peak': k, 'ok': not bad})
            miss += [f'{n}: {b}' for b in bad]
        if len(lens) == 2 and abs(lens['.m4a'] - lens['.mp3']) > PAIR_TOL:
            miss.append(f'{c}: the two files differ by {abs(lens[".m4a"] - lens[".mp3"]):.2f} s')

    films = sorted(f for f in found if f.lower().endswith('.mp4'))
    for n in films:
        p, bad = found[n], []
        info = probe(p)
        bad += common(n, p, info)
        kinds = {s.get('codec_type'): s for s in info.get('streams', [])}
        v, au = kinds.get('video'), kinds.get('audio')
        if not v or v.get('codec_name') != 'h264' or v.get('pix_fmt') != 'yuv420p':
            bad.append('video is not H.264 yuv420p')
        if not au or au.get('codec_name') != 'aac':
            bad.append('sound is not AAC')
        if not faststart(p):
            bad.append('index is behind the film (no faststart)')
        length = float((info.get('format') or {}).get('duration') or 0)
        i, k = loud(p) if au else (None, None)
        if i is None or abs(i - LUFS) > LUFS_TOL:
            bad.append(f'loudness {i} LUFS')
        if k is None or k > PEAK_MAX:
            bad.append(f'true peak {k} dBTP, over {PEAK_MAX}')
        base = os.path.splitext(n)[0]
        if base + '.vtt' in found:
            bad += ['captions: ' + x for x in vtt(found[base + '.vtt'], length)]
        else:
            bad.append('no .vtt beside it')
        if not any(f.startswith(base) and f.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')) for f in found):
            bad.append('no poster beside it')
        rows.append({'file': n, 'seconds': round(length, 3), 'size': f'{(v or {}).get("width")}x{(v or {}).get("height")}', 'lufs': i, 'peak': k, 'ok': not bad})
        miss += [f'{n}: {b}' for b in bad]

    if a.calls is not None and len(calls) != a.calls:
        miss.append(f'{len(calls)} recorded calls in the folder, {a.calls} expected')
    if a.films is not None and len(films) != a.films + a.spots:
        miss.append(f'{len(films)} films in the folder, {a.films + a.spots} expected')
    for r in rows:
        print(f'{"ok  " if r["ok"] else "MISS"} {r["file"]:<52} {r["seconds"]:>8.3f} s  {r["lufs"]} LUFS  {r["peak"]} dBTP  {r.get("size", "")}'.rstrip())
    for m in miss:
        print('MISS', m)
    print(f'HANDOFF CHECK: {"GREEN" if not miss else str(len(miss)) + " miss(es)"} · {len(calls)} calls · {len(films)} films · {len(want)} checksums')
    if a.json:
        json.dump({'files': rows, 'misses': miss}, open(a.json, 'w', encoding='utf-8'), indent=1)
    return 1 if miss else 0


if __name__ == '__main__':
    sys.exit(main())
