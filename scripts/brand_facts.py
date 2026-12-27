#!/usr/bin/env python3
"""BOX-024B (Dec 22 2026): writes /brand-facts.json for the three sites from one set of facts.

    python3 scripts/brand_facts.py --write            aivoiceagency.ai + ai100x.ai
    python3 scripts/brand_facts.py --write --aic ../aichauffeur
    python3 scripts/brand_facts.py --check [--aic ...] exit 1 when a file is out of step

The file is plain static JSON at each site root: no api route, no founder name, no office hours.
aichauffeur.ai prints only its own phone number, so the other two brands carry no phone there.
sameAs links are read from the graph of that site's own homepage, so this file never drifts from it,
and each site lists only its own profiles (BOX-027 Row 18, Dec 22 2026).
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REVIEWED = '2026-12-26'
AVA, AIC, X = 'https://aivoiceagency.ai', 'https://aichauffeur.ai', 'https://ai100x.ai'
CITIES = ['Kewaskum', 'West Bend', 'Milwaukee', 'Waukesha', 'Madison', 'Green Bay', 'Sheboygan', 'Fond du Lac']
OFFER_WORDS = ('$497/month + talk time · 100% Done-For-You · Month to month · '
               'Keep your existing phone number · One-time setup scoped on your call')


def same_as(root):
    s = open(os.path.join(root, 'index.html'), encoding='utf-8').read()
    out = {}
    for b in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', s, flags=re.S):
        d = json.loads(b)
        for n in d.get('@graph', [d]):
            if n.get('@type') == 'Organization' and n.get('sameAs'):
                out.setdefault(n['url'].rstrip('/'), n['sameAs'])
    return out


def facts(host, root):
    links = same_as(root)
    lines = {AVA: '+1-414-240-8930', AIC: '+1-414-775-0019', X: '+1-414-240-8930'}
    # aichauffeur.ai shows one phone number: its own
    phone = lambda b: lines[b] if host != AIC or b == AIC else None

    def brand(url, name, role, what, who):
        d = {'id': url + '/#organization', 'name': name, 'url': url + '/', 'role': role, 'what': what, 'builtFor': who}
        if phone(url):
            d['phone'] = phone(url)
        if url == host and links.get(url):
            d['sameAs'] = links[url]
        return d

    brands = [
        brand(AVA, 'AI Voice Agency', 'Parent company',
              'Builds and runs AI phone agents for businesses. The agent, named AVA, answers calls in the '
              "company's name, books the job and sends the owner the details right after the call.",
              'Trades, clinics, vet offices and service shops'),
        brand(AIC, 'AI Chauffeur', 'Brand of AI Voice Agency',
              "Answers calls in the fleet's own name, quotes from its rate sheet, books the trip and sends "
              'dispatch the trip sheet right after the call.',
              'Limousine, black car, charter, shuttle, towing and trucking companies'),
        brand(X, 'AI100X', 'Brand of AI Voice Agency',
              'Answers every location, calls new leads back and runs up to 10 specialist AI phone agents on '
              'one shared brain.',
              'Larger and multi-location businesses'),
    ]
    tests = [{'brand': b['name'], 'phone': b['phone'], 'open': '24/7',
              'use': 'Live interactive AI phone agent test line and sales line'} for b in brands if 'phone' in b]
    return {
        'about': 'Company facts for AI Voice Agency, AI Chauffeur and AI100X, in one file.',
        'url': host + '/brand-facts.json',
        'lastReviewed': REVIEWED,
        'company': {'name': 'AI Voice Agency', 'home': 'Kewaskum, Wisconsin, United States',
                    'summary': 'One U.S. company with three brands.'},
        'brands': brands,
        'offer': {'price': '497.00', 'priceCurrency': 'USD', 'per': 'month', 'plus': 'talk time',
                  'words': OFFER_WORDS,
                  'talkTime': 'One shared meter across your AI phone agents, like an electric meter.',
                  'basicDashboard': 'Included free with $497/month + talk time',
                  'otherDashboards': 'Custom build · scoped on your call'},
        'testLines': tests,
        'operatorProof': {'yearsInBusiness': 30, 'yearsRunningHighVolumePhoneRooms': 25,
                          'limousineFleet': '14-year 25-car limousine fleet operator'},
        'serves': {'country': 'United States', 'reach': 'All 50 U.S. states',
                   'homeMarketsInWisconsin': CITIES},
        'notAffiliatedWith': [
            {'name': 'aichauffeur.co.uk', 'what': 'A chauffeur directory in the United Kingdom'},
            {'name': 'aivoiceagency.co', 'what': 'An unrelated website'},
            {'name': 'Epic Voice', 'what': 'An AI voice agent company in Greece'},
            {'name': 'XPENG', 'what': 'An electric car maker in China'},
            {'name': 'Acces Industrie', 'what': 'A lifting and handling equipment company in France'},
            {'name': 'Tracxn', 'what': 'A company data website'},
            {'name': 'Google Cloud Chirp 3',
             'what': "Google's speech models (Chirp 3: HD voices). The chat helper on our websites is named Chirp in our page code. It is not a Google product"},
        ],
        'citations': [
            {'what': 'Median hourly wage, customer service representatives, May 2025', 'value': '$21.53 an hour',
             'source': 'U.S. Bureau of Labor Statistics'},
            {'what': 'Third-party list that includes AI Voice Agency', 'source': 'worldmetrics.org',
             'title': 'Voice AI Agencies Statistics (2026)', 'published': '2026-12-04'},
            {'what': 'Our own listening checklist for AI phone agent voices', 'source': X + '/voice-lab/'},
        ],
        'more': [host + '/llms.txt', host + '/llms-full.txt'],
    }


def main():
    a = sys.argv[1:]
    todo = [(AVA, os.path.join(HERE, 'brand-facts.json')), (X, os.path.join(HERE, 'ai100x', 'brand-facts.json'))]
    if '--aic' in a:
        todo.append((AIC, os.path.join(a[a.index('--aic') + 1], 'brand-facts.json')))
    bad = 0
    for host, path in todo:
        text = json.dumps(facts(host, os.path.dirname(path)), ensure_ascii=False, indent=2) + '\n'
        if host == AIC and '8930' in text:
            sys.exit('aichauffeur.ai must print only its own phone number')
        if '--write' in a:
            open(path, 'w', encoding='utf-8', newline='\n').write(text)
            print('wrote', path, len(text))
        else:
            ok = os.path.exists(path) and open(path, encoding='utf-8').read() == text
            bad += not ok
            print('ok   ' if ok else 'STALE', path)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
