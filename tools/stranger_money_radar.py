#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""STRANGER MONEY RADAR v1 (Dec 22 2026). Checks a private list of new companies before a person calls them.

It costs $0. It reads public web pages only. It never calls, texts, emails, clicks an ad or fills in a form.
This repo is public, so the lists NEVER live here: every input and output path must sit outside the repo.

What it checks for each company in the seed file:
  1. The company's own page still loads and still shows the phone number and the city.
  2. The public Google Ads Transparency Center shows ads for that website in the last 30 days (--ads).
  3. The name, website and phone number are not in any past list (--past DIR).
  4. It is not in a permanently held line of business (car sales, motorcycle sales) or on the private
     hold file (--hold FILE, one name per line).
  5. The opener and the hook pass the house word list.

    python3 tools/stranger_money_radar.py --seeds /private/seeds.json --past /private/past --out /private/out --ads
    python3 tools/stranger_money_radar.py --ad-sheet /private/search-ad.csv      # length and word check only
    python3 tools/stranger_money_radar.py --self-test

Seed file: {"companies":[{"name","trade","city","state","website","domain","phone","phone_page","city_page",
"hook","opener"}]}. Anything else in a row is carried through untouched.
Outputs in --out: radar-results.json and radar-results.csv. A row is "ready" only when every check passes.
"""
import argparse, csv, datetime, json, os, re, shutil, subprocess, sys, tempfile, time
import urllib.error, urllib.parse, urllib.request
from html.parser import HTMLParser

REPO = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
ADS_URL = 'https://adstransparency.google.com/?region=US&domain={d}&preset-date=Last+30+days'
MARK = 'TODO - DO NOT CONTACT YET'

# Held for good: car sales and motorcycle sales. Names go in the private hold file, never here.
HELD_TRADE = re.compile(r'\b(car|auto|automobile|truck|motorcycle|powersports?|harley)[\s-]*(dealer(ship)?s?|sales)\b'
                        r'|\b(used|new|pre-owned) (cars|motorcycles|vehicles) for sale\b', re.I)
# House word list for anything a stranger reads or hears.
BANNED = [r'live hand-?off', r'warm transfer', r'whisper', r'ai receptionist', r'sounds? human', r'guarantee[ds]?',
          r'unlimited', r'\bsample\b', r'\bapi\b', r'speed[\s-]to[\s-]lead', r'appointment centers?', r'\b(she|her)\b',
          r'simple jobs?', r'standard jobs?', r'locked[\s-]in', r'free (trial|minutes)', r'\$\s?250\b', r'\bcents?\b',
          r'\b1(:00)?\s?(pm)?\s?(-|–|to)\s?7(:00)?\s?pm\b']
BUILDERS = [r'gemini', r'claude', r'chatgpt', r'openai', r'anthropic', r'perplexity', r'retell', r'tell-1', r'n8n',
            r'go\s?high\s?level', r'highlevel', r'doppler', r'vercel', r'higgsfield', r'hyperframes', r'system prompt',
            r'prompt engineering']
WORDS = re.compile('|'.join('(?:%s)' % w for w in BANNED + BUILDERS), re.I)
PHONE = re.compile(r'(?<!\d)(?:\+?1[\s.\-]?)?\(?\d{3}\)?[\s.\-]*\d{3}[\s.\-]*\d{4}(?!\d)')


class Text(HTMLParser):
    """Page text plus tel: links, with script and style left out."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.skip = [], 0
    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style', 'noscript', 'svg'):
            self.skip += 1
        for k, v in attrs:
            if v and ((k == 'href' and v.lower().startswith('tel:')) or k in ('alt', 'title', 'aria-label')
                      or (tag == 'meta' and k == 'content')):
                self.out.append(' %s ' % v)
    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'noscript', 'svg') and self.skip:
            self.skip -= 1
    def handle_data(self, d):
        if not self.skip:
            self.out.append(d + ' ')


def digits(s):
    d = re.sub(r'\D', '', s or '')
    return d[1:] if len(d) == 11 and d[0] == '1' else d

def squash(s):
    return re.sub(r'[^a-z0-9]', '', (s or '').lower())

def outside_repo(path, what):
    p = os.path.realpath(path)
    if p == REPO or p.startswith(REPO + os.sep):
        sys.exit('STOP: %s is inside this public repo (%s). Keep company lists in a private folder.' % (what, path))
    return p

_cache = {}
def fetch(url):
    """(status, raw html, text). One polite try. A page that refuses is reported, never worked around."""
    if url in _cache:
        return _cache[url]
    parts = urllib.parse.urlsplit(url)
    if parts.scheme not in ('http', 'https') or not parts.netloc:
        return 0, '', ''
    safe = urllib.parse.urlunsplit(parts._replace(path=urllib.parse.quote(parts.path, safe="/%:@!$&'()*+,;=~-._")))
    try:
        with urllib.request.urlopen(urllib.request.Request(safe, headers={'User-Agent': UA, 'Accept': 'text/html'}),
                                    timeout=25) as r:
            raw, code = r.read(4_000_000).decode(r.headers.get_content_charset() or 'utf-8', 'replace'), r.status
    except urllib.error.HTTPError as e:
        raw, code = '', e.code
    except Exception:
        raw, code = '', 0
    t = Text()
    try:
        t.feed(raw)
    except Exception:
        pass
    _cache[url] = (code, raw, re.sub(r'\s+', ' ', ''.join(t.out)))
    time.sleep(0.6)
    return _cache[url]

def has_phone(raw, text, phone):
    want = digits(phone)
    if len(want) != 10:
        return False
    if any(digits(m.group(0)) == want for m in PHONE.finditer(text)):
        return True
    # Structured data and data attributes often hold the number with no separators.
    return bool(re.search(r'(?<!\d)(?:\+?1)?%s(?!\d)' % want, re.sub(r'[\s().\-]', '', raw)))

def load_past(folder):
    docs = []
    for root, _, files in os.walk(folder):
        for f in files:
            if f.lower().endswith(('.md', '.txt', '.csv', '.json', '.html')):
                with open(os.path.join(root, f), encoding='utf-8', errors='replace') as fh:
                    t = fh.read()
                docs.append((f, t.lower(), squash(t), {digits(m.group(0)) for m in PHONE.finditer(t)}))
    return docs

def past_hits(row, docs):
    dom, name, ph = (row.get('domain') or '').lower().replace('www.', ''), squash(row.get('name')), digits(row.get('phone'))
    hits = []
    for f, low, sq, phones in docs:
        if (dom and dom in low) or (len(name) >= 8 and name in sq) or (len(ph) == 10 and ph in phones):
            hits.append(f)
    return hits

def held(row, names):
    blob = ' '.join(str(row.get(k, '')) for k in ('name', 'trade', 'domain'))
    return bool(HELD_TRADE.search(blob)) or any(n and squash(n) in squash(blob) for n in names)

ADS_JS = r"""
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [inp,out]=process.argv.slice(2);const list=JSON.parse(fs.readFileSync(inp,'utf8'));const res={};
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:1000},locale:'en-US'});
const read=async(d,u)=>{let r={domain:d,url:u,status:0,text:''};
 try{const g=await p.goto(u,{waitUntil:'networkidle',timeout:45000});r.status=g?g.status():0;await p.waitForTimeout(2500);
  r.final=p.url();r.text=(await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,4000);}
 catch(e){r.error=String(e.message).slice(0,160)}
 return r};
const busy=r=>r.status===429||/^429\b/.test(r.text);
for(const [d,u] of list){let r=await read(d,u);
 if(busy(r)){await p.waitForTimeout(120000);r=await read(d,u)}
 if(busy(r)||/\/sorry\/|unusual traffic/i.test((r.final||'')+r.text)){res._stopped={domain:d};fs.writeFileSync(out,JSON.stringify(res));break}
 res[d]=r;fs.writeFileSync(out,JSON.stringify(res));
 await p.waitForTimeout(6000)}
await b.close()})()
"""

def load_json(path):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}

def ads_count(text):
    m = re.search(r'(~?\s?[\d.,]+\s?[KM]?\+?)\s+ads?\b', text or '')
    if m:
        s = m.group(1).replace(',', '').replace('~', '').replace('+', '').strip()
        mult = {'K': 1000, 'M': 1000000}.get(s[-1:].upper(), 1)
        try:
            return int(float(s.rstrip('KMkm ')) * mult)
        except ValueError:
            return None
    return 0 if re.search(r'no ads (found|to show)', text or '', re.I) else None

def advertisers(text):
    """Who pays for the ads. A national owner here means the local shop may not make the choice."""
    out = []
    for m in re.finditer(r'\|\s*([^|]{2,80}?)\s*\|\s*Verified', text or ''):
        if m.group(1) not in out:
            out.append(m.group(1))
    return out

def node_env():
    """The browser script runs from a temporary folder, so it is told where playwright may live: here, this repo, or the global folder."""
    spots = [os.environ.get('NODE_PATH', ''), os.path.join(os.getcwd(), 'node_modules'), os.path.join(REPO, 'node_modules')]
    npm = shutil.which('npm')
    if npm:
        got = subprocess.run([npm, 'root', '-g'], capture_output=True, text=True, check=False)
        spots.append(got.stdout.strip())
    return dict(os.environ, NODE_PATH=os.pathsep.join(x for x in spots if x))

def check_ads(domains, workdir, folder):
    """Reads the public ad library page for each website, slowly and one at a time. Told to slow down, it waits
    2 minutes and tries once more, then stops. Pages read today are kept in --out, so a second run asks only for the rest."""
    cache = os.path.join(folder, 'ads-read-%s.json' % datetime.date.today().isoformat())
    have = load_json(cache)
    left = [d for d in domains if not have.get(d, {}).get('text')]
    if not left or not shutil.which('node'):
        return have
    js, inp, out = (os.path.join(workdir, n) for n in ('ads.js', 'ads-in.json', 'ads-out.json'))
    with open(js, 'w') as f:
        f.write(ADS_JS)
    with open(inp, 'w') as f:
        json.dump([[d, ADS_URL.format(d=urllib.parse.quote(d))] for d in left], f)
    try:
        done = subprocess.run(['node', js, inp, out], check=False, timeout=60 * len(left) + 300, env=node_env())
        if done.returncode:
            print('The ad library step stopped early (code %d). If the browser package is missing, run it where playwright is installed.' % done.returncode)
    finally:
        new = load_json(out)
        stopped = new.pop('_stopped', None)
        have.update(new)
        with open(cache, 'w') as f:
            json.dump(have, f)
        if stopped:
            print('The ad library asked for a pause at %s. Run again later to read the rest.' % stopped['domain'])
    return have

def run(a):
    seeds, out = outside_repo(a.seeds, 'the seed file'), outside_repo(a.out, 'the output folder')
    os.makedirs(out, exist_ok=True)
    with open(seeds, encoding='utf-8') as f:
        rows = json.load(f)['companies']
    docs = load_past(outside_repo(a.past, 'the past-list folder')) if a.past else []
    names = []
    if a.hold:
        with open(outside_repo(a.hold, 'the hold file'), encoding='utf-8') as f:
            names = [l.strip() for l in f if l.strip()]
    ads = {}
    if a.ads:
        with tempfile.TemporaryDirectory() as td:
            ads = check_ads(list(dict.fromkeys(r['domain'] for r in rows)), td, out)
    today, seen, result = datetime.date.today().isoformat(), set(), []
    for r in rows:
        r, why = dict(r), []
        code, raw, text = fetch(r.get('phone_page') or r['website'])
        r['phone_page_status'], r['phone_seen'] = code, has_phone(raw, text, r.get('phone'))
        ccode, _, ctext = fetch(r.get('city_page') or r['website'])
        r['city_seen'] = (r.get('city') or '\0').lower() in ctext.lower()
        if not r['phone_seen']:
            why.append('phone not seen on its page (%s)' % (code or 'no answer'))
        if not r['city_seen']:
            why.append('city not seen on its page (%s)' % (ccode or 'no answer'))
        if docs and past_hits(r, docs):
            why.append('already in a past list')
        if held(r, names):
            why.append('held line of business')
        keys = {k for k in (r['domain'].lower(), digits(r.get('phone'))) if k}
        if keys & seen:
            why.append('repeated in this list')
        seen |= keys
        bad = sorted({m.group(0).lower() for k in ('opener', 'hook') for m in WORDS.finditer(r.get(k) or '')})
        if bad:
            why.append('word list: ' + ', '.join(bad))
        if a.ads:
            g = ads.get(r['domain']) or {}
            r['ads_30d'], r['ads_url'], r['ads_checked'] = ads_count(g.get('text')), ADS_URL.format(d=r['domain']), today
            r['ads_paid_by'] = '; '.join(advertisers(g.get('text')))
            if not r['ads_30d']:
                why.append('no Google ad seen in the last 30 days' if r['ads_30d'] == 0 else 'ad library not readable')
        r['mark'], r['ready'], r['why_not'] = MARK, not why, '; '.join(why)
        result.append(r)
        print('%-5s %-3s %-42s %s' % ('READY' if r['ready'] else 'hold', r.get('state', ''), r['name'][:42], r['why_not']))
    with open(os.path.join(out, 'radar-results.json'), 'w', encoding='utf-8') as f:
        json.dump({'checked': today, 'mark': MARK, 'companies': result}, f, ensure_ascii=False, indent=1)
    cols = ['mark', 'ready', 'why_not', 'name', 'trade', 'city', 'state', 'website', 'phone', 'phone_page', 'ads_30d',
            'ads_paid_by', 'ads_url', 'ads_checked', 'hook', 'opener']
    with open(os.path.join(out, 'radar-results.csv'), 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, cols, extrasaction='ignore')
        w.writeheader()
        w.writerows(result)
    print('\n%d of %d ready. Every row is marked "%s". Nothing was sent.' % (sum(r['ready'] for r in result), len(result), MARK))

def ad_sheet(path):
    """Google's limits: headlines 30, descriptions 90, paths 15. House rule: no phone digits in ad text."""
    with open(outside_repo(path, 'the ad sheet'), encoding='utf-8-sig', newline='') as f:
        rows, bad, ads = list(csv.DictReader(f)), [], 0
    for i, r in enumerate(rows, 2):
        ads += bool((r.get('Headline 1') or '').strip())
        for k, v in r.items():
            v = v or ''
            cap = (30 if re.fullmatch(r'Headline \d+', k or '') else 90 if re.fullmatch(r'Description \d+', k or '')
                   else 15 if re.fullmatch(r'Path \d', k or '') else 25 if k == 'Callout text' else 0)
            if not cap or not v:
                continue
            if len(v) > cap:
                bad.append('row %d %s is %d letters, the limit is %d: %s' % (i, k, len(v), cap, v))
            if PHONE.search(v):
                bad.append('row %d %s holds a phone number' % (i, k))
            if WORDS.search(v):
                bad.append('row %d %s uses a banned word: %s' % (i, k, v))
        for k in ('Campaign Status', 'Ad Group Status', 'Status'):
            if (r.get(k) or '').strip().lower() == 'enabled' and k == 'Campaign Status':
                bad.append('row %d turns the campaign on. It must stay Paused' % i)
    kind = lambda r: (r.get('Criterion Type') or '').lower()
    keys = [r['Keyword'] for r in rows if r.get('Keyword') and 'negative' not in kind(r)]
    for n in (r['Keyword'] for r in rows if r.get('Keyword') and 'negative' in kind(r)):
        bad += ['blocked word "%s" would stop your own keyword "%s"' % (n, k) for k in keys if ' %s ' % n in ' %s ' % k]
    print('\n'.join(bad) or 'Ad sheet clean: %d rows, %d ads, 0 problems, campaign paused.' % (len(rows), ads))
    return 1 if bad else 0

def self_test():
    ok = [has_phone('', 'Call (262) 555-0142 now', '262-555-0142'), has_phone('"telephone":"+12625550142"', '', '262.555.0142'),
          not has_phone('', '9262555014277', '262-555-0142'), ads_count('x | 32 ads | y') == 32, ads_count('~2K ads') == 2000,
          ads_count('0 ads | No ads found') == 0, ads_count('Loading') is None,
          advertisers('| All formats | Example Air LLC | Verified | Example Air LLC | Verified') == ['Example Air LLC'],
          held({'name': 'Example Motorcycle Sales'}, []), held({'name': 'Friend Co', 'trade': 'hvac'}, ['friend co']),
          not held({'name': 'Example Auto Transport', 'trade': 'towing'}, []), bool(WORDS.search('A warm transfer')),
          not WORDS.search('There is one line for your team, day or night.'),
          past_hits({'name': 'Example Plumbing', 'domain': 'example.com', 'phone': '2625550142'},
                    [('a', '', '', {'2625550142'})]) == ['a']]
    print('self-test: %d of %d pass' % (sum(ok), len(ok)))
    return 0 if all(ok) else 1

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('--seeds'); p.add_argument('--past'); p.add_argument('--hold'); p.add_argument('--out')
    p.add_argument('--ads', action='store_true', help='also read the public Google ad library (needs node + playwright)')
    p.add_argument('--ad-sheet'); p.add_argument('--self-test', action='store_true')
    a = p.parse_args()
    if a.self_test:
        sys.exit(self_test())
    if a.ad_sheet:
        sys.exit(ad_sheet(a.ad_sheet))
    if not (a.seeds and a.out):
        p.error('--seeds and --out are needed')
    run(a)
