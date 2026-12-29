#!/usr/bin/env python3
"""tools/mesh_w3.py · "Free tools and answers" link block, both ways, one site at a time (BOX-024B, Dec 22 2026).

    python3 tools/mesh_w3.py            dry run
    python3 tools/mesh_w3.py --write    writes the pages
    python3 tools/mesh_w3.py --check    exit 1 when a page is out of step

Every link in a block stays on the site the visitor is on (Shane, Dec 22 2026: visitors stay on the site they landed
on). Each page gets the links that fit its own subject: a plumbing answer points at plumbing pages, a Hudson page at
Hudson pages. Question links use the headline of the page they open, read from the file, so the words never drift.
The block sits between MESH:W3 markers, placed before </main> by plain string find. The same file ships in the
aivoiceagency repo (aivoiceagency.ai + ai100x.ai) and the aichauffeur repo.
"""
import html, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B, E = '<!-- MESH:W3 -->', '<!-- /MESH:W3 -->'
AIC = os.path.isdir(os.path.join(ROOT, 'limo-answering-service'))


def css(rim):
    return ('<style id="mw3-css">.mw3{background:#FFFFFF;border-top:1px solid #E3E3DE;padding:40px 16px;color:#090A0D;text-align:left;'
            'font-family:inherit}.mw3-in{max-width:1120px;margin:0 auto}'
            '.mw3 h2{margin:0 0 6px;font-size:clamp(22px,4.6vw,30px);line-height:1.2;font-weight:800;letter-spacing:-.02em;color:#090A0D;text-transform:none;text-align:left}'
            '.mw3 .mw3-s{margin:0 0 18px;font-size:16px;line-height:1.5;color:#344054}'
            '.mw3 h3{margin:22px 0 10px;font-size:15px;font-weight:700;letter-spacing:0;text-transform:none;color:#475467}'
            '.mw3 ul{list-style:none;margin:0;padding:0;display:grid;gap:8px;grid-template-columns:1fr}.mw3 li{margin:0;padding:0}.mw3 li::before{content:none}'
            '.mw3 a{display:flex;align-items:center;min-height:48px;padding:10px 14px;border:1px solid #D9DBE0;border-radius:10px;'
            'background:#FFFFFF;color:#090A0D;font-size:16px;font-weight:600;line-height:1.3;text-decoration:none;overflow-wrap:anywhere}'
            '.mw3 a:hover{border-color:%s;text-decoration:underline}.mw3 a:focus-visible{outline:2px solid %s;outline-offset:2px}'
            '@media(min-width:768px){.mw3 ul{grid-template-columns:repeat(2,1fr)}}@media(min-width:1024px){.mw3{padding:64px 32px}.mw3 ul{grid-template-columns:repeat(3,1fr)}}</style>' % (rim, rim))


def ring(items, me, n, step=1):
    """the next n items after this one, going round, so every item in a list gets the same number of links"""
    if me not in items:
        return items[:n]
    i = items.index(me)
    return [items[(i + k * step) % len(items)] for k in range(1, len(items))][:n]


def pick(items, me_index, n):
    return [items[(me_index + k) % len(items)] for k in range(min(n, len(items)))]


# ---------------------------------------------------------------- aivoiceagency.ai
def ava():
    A = lambda x: '/answers/' + x + '/'
    T = lambda x: '/tools/' + x + '/'
    cities = ['milwaukee', 'madison', 'green-bay', 'waukesha', 'west-bend']
    city = lambda c: c.replace('-', ' ').title()
    trades = {'plumbing': 'plumbing', 'hvac': 'HVAC', 'electrical': 'electrician', 'roofing': 'roofing', 'dental': 'dental office'}
    hub = {'plumbing': '/plumber-answering-service', 'hvac': '/hvac-answering-service', 'electrical': '/electrician-answering-service',
           'roofing': '/roofing-answering-service', 'dental': '/medical-practices'}
    label = {'/plumber-answering-service': 'Plumber answering service', '/hvac-answering-service': 'HVAC answering service',
             '/electrician-answering-service': 'Electrician answering service', '/roofing-answering-service': 'Roofing answering service', '/solar': 'Solar lead callback and phone answering', '/home-services': 'AI phone agent for home services',
             '/medical-practices': 'AI phone agent for medical and dental offices', '/24-hour-answering-service': '24-hour answering service',
             '/wisconsin/': 'Wisconsin service area', '/hospitality': 'AI phone agent for hotels and restaurants',
             '/professional-services': 'AI phone agent for law, tax and other offices', '/pricing': 'Pricing and talk time',
             '/live': 'Call AVA from your phone', '/videos': 'Short recordings to play', '/backstage/': 'Every step of one booked call',
             '/lsa/': 'What Google sees when a call goes to voicemail', '/methodology.html': 'How we talk about missed calls',
             T('missed-call-csr-calculator'): 'Missed call cost calculator', T('storm-weather-call-surge-readiness'): 'Storm call-surge calculator',
             T('service-area-checker'): 'Service area and mileage checker', T('replace-phone-tree-keep-number'): 'Replace your phone menu, keep your number',
             T('servicetitan-after-hours-calls'): 'ServiceTitan after-hours calls guide', T('jobber-missed-calls'): 'Jobber missed calls guide',
             T('housecall-pro-phone-answering'): 'Housecall Pro phone answering guide', T('5-second-callback-calculator'): '5-second callback calculator',
             T('solar-roofing-5-second-lead-callback'): 'Solar and roofing 5-second callback',
             '/research/2027-home-services-after-hours-call-benchmark/': 'After-hours call benchmark for home services',
             '/guides/furnace-short-cycling.html': None, '/guides/ac-running-but-not-cooling.html': None,
             '/blog/home-services-30-percent-missed': 'Why home service shops miss calls', '/blog/what-happens-when-you-call-ava': 'What happens when you call AVA', '/watch': 'Watch AVA book a job'}
    for c in cities:
        label['/' + c] = 'AI phone agent in ' + city(c)
        for t, w in trades.items():
            label['/%s-%s' % (c, t)] = '%s %s answering service' % (city(c), w)
    label[A('hiring-front-desk-vs-ai-phone-agent')] = 'Hire front-desk help or use an AI phone agent?'
    ans = {
        'plumbing': ['can-a-plumbing-answering-service-book-the-job', 'what-should-a-plumbing-answering-service-do',
                     'does-a-plumbing-answering-service-answer-calls-at-night', 'what-does-a-plumbing-answering-service-cost'],
        'hvac': ['can-an-hvac-answering-service-book-the-job', 'can-an-hvac-answering-service-answer-when-techs-are-on-a-job',
                 'can-an-hvac-answering-service-quote-my-rates', 'does-an-hvac-answering-service-answer-no-heat-calls-at-night',
                 'does-an-hvac-phone-answering-service-record-calls', 'what-should-an-hvac-answering-service-do', 'what-does-an-hvac-answering-service-cost'],
        'electrical': ['can-an-electrician-answering-service-book-the-job', 'does-an-electrician-answering-service-answer-at-night',
                       'what-should-an-electrician-answering-service-do', 'what-does-an-electrician-answering-service-cost'],
        'roofing': ['can-a-roofing-answering-service-book-the-job', 'can-a-roofing-answering-service-answer-when-my-crew-is-on-a-roof',
                    'can-a-roofing-answering-service-handle-calls-after-a-storm', 'what-should-a-roofing-answering-service-do', 'what-does-a-roofing-answering-service-cost'],
        'dental': ['what-does-a-new-patient-call-look-like-at-a-dental-office', 'can-it-book-appointments-on-my-calendar', 'can-ava-take-more-than-one-call-at-a-time']}
    ans = {k: [A(x) for x in v] for k, v in ans.items()}
    calls = [A(x) for x in ('does-it-answer-the-phone-at-3-am', 'does-ava-answer-calls-on-weekends-and-holidays', 'can-ava-answer-only-after-hours-or-missed-calls',
                            'can-ava-take-more-than-one-call-at-a-time', 'can-ava-send-an-emergency-call-to-my-cell', 'can-ava-take-a-message-instead-of-booking',
                            'can-ava-answer-calls-in-more-than-one-language', 'what-if-the-caller-asks-something-ava-cant-answer', 'does-ava-replace-my-receptionist')]
    work = [A(x) for x in ('can-it-book-appointments-on-my-calendar', 'does-it-work-with-my-scheduling-software', 'does-ava-work-on-my-existing-phone-number',
                           'does-ava-know-my-rates', 'does-ava-know-my-hours-and-service-area', 'what-happens-when-a-caller-asks-for-a-price',
                           'does-the-caller-get-a-text', 'what-does-the-owner-get-after-a-call', 'how-do-i-get-the-recording-of-an-ava-call')]
    choose = [A(x) for x in ('what-does-an-ai-phone-agent-do-for-a-small-business', 'how-does-an-ai-voice-agent-work-for-a-small-business',
                             'ai-phone-agent-vs-answering-service-that-takes-messages', 'ai-phone-agent-vs-traditional-answering-service',
                             'what-to-look-for-in-an-ai-answering-service', 'ai-phone-agent-cost-for-small-business',
                             'done-for-you-ai-phone-agent-for-plumbers-hvac-electricians',
                             'hiring-front-desk-vs-ai-phone-agent')]
    soft = [A('servicetitan-after-hours-ai-phone-agent'), A('jobber-missed-call-ai-phone-agent'), A('housecall-pro-ai-phone-agent')]
    stool = [T('servicetitan-after-hours-calls'), T('jobber-missed-calls'), T('housecall-pro-phone-answering')]
    tools = [T('missed-call-csr-calculator'), T('storm-weather-call-surge-readiness'), T('service-area-checker'), T('replace-phone-tree-keep-number'),
             T('5-second-callback-calculator'), T('solar-roofing-5-second-lead-callback')]
    study = '/research/2027-home-services-after-hours-call-benchmark/'
    guides = ['/guides/furnace-short-cycling.html', '/guides/ac-running-but-not-cooling.html']
    hear = ['/live', '/videos', '/backstage/']
    hubs = ['/plumber-answering-service', '/hvac-answering-service', '/electrician-answering-service', '/home-services', '/24-hour-answering-service']
    word = {'plumbing': 'plumbing shops', 'hvac': 'HVAC shops', 'electrical': 'electricians', 'roofing': 'roofers', 'dental': 'dental offices'}
    helper = {'plumbing': [tools[0], stool[0]], 'hvac': [tools[1], study], 'electrical': [tools[2], stool[1]], 'roofing': [tools[5], tools[1]], 'dental': [tools[3], '/24-hour-answering-service']}
    P = {}
    for t, list_ in ans.items():
        if t == 'dental':
            continue
        for i, a in enumerate(list_):
            P[a] = ('More for ' + word[t], [('Questions owners ask', ring(list_, a, 3)), ('Pages for your trade', [hub[t]] + ['/%s-%s' % (c, t) for c in pick(cities, i, 2)] + pick(helper[t], i, 1))])
    P[ans['dental'][0]] = ('More for dental offices', [('Pages for your office', ['/medical-practices'] + ['/%s-dental' % c for c in cities]), ('Questions owners ask', [work[0], calls[3], work[7]])])
    for list_, title, extra in ((calls, 'More on how AVA answers', hubs), (work, 'More on how AVA works for you', tools + hubs[:3]), (choose, 'More for owners who are choosing', hubs + tools[:1])):
        for i, a in enumerate(list_):
            P[a] = (title, [('Questions owners ask', ring(list_, a, 4)), ('Hear it and see it', pick(hear, i, 1) + pick(extra, i, 2))])
    for i, a in enumerate(soft):
        P[a] = ('More for shops on job software', [('Guides by software', [stool[i]] + ring(soft, a, 2)), ('Questions owners ask', [work[1], work[0], choose[3]]), ('Pages for your trade', hubs[:4])])
        P[stool[i]] = ('More for shops on job software', [('Guides by software', [soft[i]] + ring(stool, stool[i], 2)), ('Free tools', pick(tools, i, 3)), ('Pages for your trade', hubs[:4])])
    toolq = {tools[0]: [choose[5], calls[0], work[7]], tools[1]: [ans['hvac'][3], ans['roofing'][2], calls[3]], tools[2]: [work[4], work[3], calls[4]],
             tools[3]: [work[2], calls[8], choose[2]], tools[4]: [work[5], calls[2], choose[0]], tools[5]: [ans['roofing'][0], ans['roofing'][1], ans['roofing'][4]]}
    for i, u in enumerate(tools):
        P[u] = ('Free tools and answers for owners', [('Free tools', ring(tools, u, 3) + pick(stool, i, 1)), ('Questions owners ask', toolq[u]), ('Pages for your trade', (['/solar'] if u == tools[5] else []) + pick(hubs, i, 3) + [study])])   # the solar guide opens with the solar page (Shane, Dec 28 2026)
    for i, (t, cs) in enumerate(ans.items()):
        if t in ('plumbing', 'hvac', 'electrical', 'roofing'):
            P[hub[t]] = ('Free tools and answers for ' + word[t], [('Questions owners ask', cs), ('Pages by city', ['/%s-%s' % (c, t) for c in cities]),
                                                                   ('Free tools', helper[t] + stool[:3] + (guides if t == 'hvac' else []))])
        for j, c in enumerate(cities):
            u = '/%s-%s' % (c, t)
            other = [x for x in trades if x != t]
            P[u] = ('More for %s in %s' % (word[t], city(c)), [('%s in other cities' % (trades[t][0].upper() + trades[t][1:] if t != 'electrical' else 'Electricians'), ['/%s-%s' % (x, t) for x in cities if x != c]),
                    ('Questions owners ask', pick(cs, j, 2)), ('More in ' + city(c), ['/' + c] + ['/%s-%s' % (c, x) for x in pick(other, j, 2)])])
    for j, c in enumerate(cities):
        P['/' + c] = ('Pages and tools for %s owners' % city(c), [('By trade in ' + city(c), ['/%s-%s' % (c, t) for t in trades]),
                      ('Nearby cities', ['/' + x for x in cities if x != c] + ['/wisconsin/']), ('Free tools and answers', pick(tools, j, 2) + pick(calls, j, 2))])
    P['/wisconsin/'] = ('Pages and tools for Wisconsin owners', [('By city', ['/' + c for c in cities]), ('By trade', hubs + ['/solar']), ('Free tools', tools[:3] + [study])])
    P['/home-services'] = ('Free tools and answers for owners', [('By trade', hubs[:3] + [hub['roofing'], '/solar', '/24-hour-answering-service']), ('Questions roofers ask', ans['roofing']),
                           ('Free tools', tools[:3] + stool), ('Good reads', [study, '/watch', '/lsa/'] + guides)])
    P['/24-hour-answering-service'] = ('More on nights, weekends and holidays', [('Questions owners ask', [ans['plumbing'][2], ans['hvac'][3], ans['electrical'][1], calls[0], calls[1], calls[2]]),
                                       ('By trade', hubs[:4] + ['/solar']), ('Free tools', [tools[0], tools[1], study])])
    P['/medical-practices'] = ('More for medical and dental offices', [('Dental offices by city', ['/%s-dental' % c for c in cities]), ('Questions offices ask', [ans['dental'][0], work[0], calls[3], calls[6]])])
    hire = choose[7]   # hire a person, use AVA, or both (Dec 28 2026)
    P[calls[8]] = (P[calls[8]][0], [('Questions owners ask', [hire] + P[calls[8]][1][0][1][:3]), P[calls[8]][1][1]])
    P['/hospitality'] = ('More answers for hotels and restaurants', [('Questions owners ask', [hire, calls[6], calls[3], calls[1], work[8]]), ('Hear it and see it', hear)])
    P['/professional-services'] = ('More answers for busy offices', [('Questions owners ask', [hire, calls[5], calls[8], work[0], work[2]]), ('Hear it and see it', hear)])
    P[study] = ('Free tools and answers for owners', [('Free tools', tools[:4]), ('By trade', hubs + ['/solar']), ('Good reads', ['/methodology.html', '/lsa/', '/home-services', choose[3]])])
    P[guides[0]] = ('For the shop that answers this call', [('Pages for HVAC shops', ['/hvac-answering-service', guides[1]]), ('Questions owners ask', [ans['hvac'][3], ans['hvac'][0], ans['hvac'][1]])])
    P[guides[1]] = ('For the shop that answers this call', [('Pages for HVAC shops', ['/hvac-answering-service', guides[0]]), ('Questions owners ask', [ans['hvac'][2], ans['hvac'][5], tools[1]])])
    P['/blog/home-services-30-percent-missed'] = ('Free tools and answers for owners', [('Good reads', [study, tools[0], '/24-hour-answering-service']), ('Questions owners ask', [calls[2], calls[3], choose[0]])])
    P['/blog/what-happens-when-you-call-ava'] = ('More on how AVA answers', [('Hear it and see it', hear), ('Questions owners ask', [work[7], work[6], work[8]])])
    return P, label


# ---------------------------------------------------------------- ai100x.ai
def hx():
    L = {'/5-second-lead-callback/': 'Opted-in lead callback for ad leads', '/facebook-lead-ads-instant-callback/': 'Facebook lead ads, called right back',
         '/google-lsa-missed-call-ranking-fix/': 'Google LSA calls, answered every time', '/for/solar-phone-rooms/': 'Solar phone rooms',
         '/answers/multi-location-ai-phone-room-cost-and-setup/': None, '/answers/ai-phone-room-vs-in-house-appointment-setters/': None,
         '/research/2027-5-second-ad-lead-callback-benchmark/': '2027 ad lead callback benchmark',
         '/tools/shop-speed-and-missed-call-leak-audit/': 'Website speed and missed-call check'}
    leads, rooms, free = list(L)[:3] + ['/for/solar-phone-rooms/'], list(L)[4:6], list(L)[6:]
    P = {u: ('More on AI phone rooms', [('Call new leads back', [x for x in leads if x != u]), ('Answers and free tools', [x for x in rooms + free if x != u])]) for u in L}
    return P, L


# ---------------------------------------------------------------- aichauffeur.ai
def aic():
    A = lambda x: '/answers/' + x + '/'
    I = lambda x: '/integrations/' + x + '/'
    label = {'/limo-answering-service/': 'Limo answering service', '/milwaukee-limo-answering-service/': 'Milwaukee limo answering service',
             '/madison-limo-answering-service/': 'Madison limo answering service', '/airport-transfer-booking/': 'Airport transfer booking',
             '/after-hours-limo-dispatch/': 'After-hours limo dispatch', '/limo-dispatch-automation/': 'Limo dispatch automation',
             '/what-it-does/': 'What AI Chauffeur does on a call', '/what-it-can-do/': 'What it can do for your fleet', '/how-setup-works/': 'How setup works',
             '/works-with-your-software/': 'Works with your limo software', '/integrations/': 'All limo software we work with', '/compare/': 'Compare your choices',
             '/pricing/': 'Pricing and talk time', '/overview/': 'The one-page overview', '/tools/limo-toll-and-deadhead-quote-calculator/': 'Limo toll and deadhead calculator',
             '/research/2027-chauffeured-fleet-overnight-intake-report/': 'Overnight call report for chauffeured fleets',
             '/for/charter-bus-and-shuttle-fleets/': 'Charter bus and shuttle fleets', '/for/trucking-and-freight-fleets/': 'Trucking and freight fleets',
             '/for/towing-and-roadside-fleets/': 'Towing and roadside fleets', '/answers/': 'All answers'}
    names = {'limo-anywhere': 'Limo Anywhere', 'fasttrak': 'FASTTRAK', 'livery-coach': 'Livery Coach', 'hudson': 'Hudson', 'moovs': 'Moovs', 'limoexpress': 'LimoExpress',
             'a-to-z-dispatch': 'A to Z Dispatch', 'ridebits': 'RideBits', 'gnet': 'GNet', 'santacruz': 'SantaCruz'}
    for k, v in names.items():
        label[I(k)] = v + ' and AI Chauffeur'
    booking = [A(x) for x in ('can-an-ai-take-the-whole-limo-reservation-over-the-phone', 'can-an-ai-phone-agent-book-hourly-and-point-to-point-limo-trips',
                              'can-an-ai-phone-agent-book-airport-pickups-for-a-limo-company', 'can-it-handle-airport-pickups-with-flight-numbers',
                              'can-it-pick-the-right-vehicle-for-the-number-of-bags', 'can-a-virtual-answering-service-book-limo-trips', 'how-fast-is-a-booking-call',
                              'can-an-ai-answering-service-take-limo-reservations-in-other-languages')]
    desk = [A(x) for x in ('automated-dispatch-for-a-limousine-company', 'can-a-chauffeur-dispatch-system-answer-the-phone-and-book-the-trip', 'does-it-replace-my-dispatcher',
                           'what-does-dispatch-actually-get-after-a-call', 'does-my-dispatcher-still-have-to-type-the-trip-into-my-software',
                           'what-happens-when-a-caller-wants-to-change-or-cancel-a-trip', 'can-an-ai-phone-agent-work-alongside-my-reservation-team')]
    night = [A(x) for x in ('does-it-answer-the-phone-at-3-am', 'what-happens-on-a-weekend-or-holiday', 'can-it-answer-only-after-hours-or-only-the-calls-my-office-misses',
                            'how-can-a-black-car-service-handle-after-hours-calls-without-a-night-dispatcher', 'how-to-stop-losing-limo-bookings-to-missed-calls',
                            'can-it-take-more-than-one-call-at-a-time')]
    cost = [A(x) for x in ('how-much-does-an-ai-phone-agent-cost-for-a-limo-company', 'is-there-a-contract-for-an-ai-phone-agent-for-a-limo-company',
                           'is-it-worth-it-for-a-fifteen-car-limo-company-or-should-i-hire', 'how-do-i-know-if-an-ai-phone-agent-is-worth-it-for-my-limo-company',
                           'does-it-quote-prices', 'how-does-it-know-my-rates')]
    choose = [A(x) for x in ('what-is-an-ai-limo-phone-agent', 'is-there-an-ai-answering-service-built-for-limo-companies', 'general-ai-receptionist-or-one-built-for-limo-companies',
                             'what-to-look-for-in-an-ai-answering-service-for-a-limo-company', 'limo-answering-service-vs-ai-phone-agent', 'do-i-need-a-limo-call-center-service-or-an-ai-phone-agent',
                             'limo-answering-service-for-milwaukee-and-madison-limo-companies', 'ai-answering-service-for-a-transportation-company')]
    trust = [A(x) for x in ('what-do-i-need-to-set-it-up', 'does-the-caller-know-theyre-talking-to-a-computer', 'what-happens-if-it-doesnt-understand-a-name-or-an-address',
                            'what-if-the-caller-has-a-question-it-cant-answer', 'how-do-i-get-the-recording-of-a-call', 'does-it-work-with-my-booking-software')]
    softq = [A('does-it-work-with-' + x) for x in ('limo-anywhere', 'fasttrak', 'livery-coach', 'hudson', 'moovs', 'limoexpress', 'a-to-z-dispatch', 'ridebits', 'gnet', 'groundwidgets')]
    auto = A('how-to-automate-phone-bookings-in-limo-anywhere')
    calc, study = '/tools/limo-toll-and-deadhead-quote-calculator/', '/research/2027-chauffeured-fleet-overnight-intake-report/'
    fleets = ['/for/charter-bus-and-shuttle-fleets/', '/for/trucking-and-freight-fleets/', '/for/towing-and-roadside-fleets/']
    wi = ['/milwaukee-limo-answering-service/', '/madison-limo-answering-service/']
    P = {}
    for list_, title, extra, nxt in ((booking, 'More on booking trips by phone', ['/airport-transfer-booking/', '/what-it-does/', calc, '/madison-limo-answering-service/', '/milwaukee-limo-answering-service/'], desk),
                                     (desk, 'More for your dispatch team', ['/limo-dispatch-automation/', '/works-with-your-software/', '/what-it-can-do/', '/after-hours-limo-dispatch/'], night),
                                     (night, 'More on nights, weekends and busy hours', ['/after-hours-limo-dispatch/', study, '/limo-answering-service/'], cost),
                                     (cost, 'More on price and rates', ['/pricing/', calc, '/compare/', '/overview/'], trust),
                                     (choose, 'More for fleet owners who are choosing', ['/compare/', '/limo-answering-service/', '/overview/', '/what-it-can-do/', '/madison-limo-answering-service/'], booking),
                                     (trust, 'More on setup and how it answers', ['/how-setup-works/', '/what-it-does/', '/works-with-your-software/', '/dashboard/'], choose)):
        for i, a in enumerate(list_):
            P[a] = (title, [('Questions fleet owners ask', ring(list_, a, 3) + pick(nxt, i, 1)), ('Helpful pages', pick(extra, i, 2))])
    label['/dashboard/'] = 'See the dashboard'
    P[choose[7]] = (P[choose[7]][0], P[choose[7]][1] + [('By fleet type', fleets)])
    P[choose[6]] = (P[choose[6]][0], P[choose[6]][1] + [('In Wisconsin', wi)])
    keys = list(names)
    for i, a in enumerate(softq):
        k = a[len('/answers/does-it-work-with-'):-1]
        mine = [I(k)] if k in names else ['/integrations/']
        P[a] = ('More on your limo software', [('Pages by software', mine + ring(softq, a, 2)), ('Questions fleet owners ask', pick([desk[4], desk[3], auto, trust[5]], i, 2)), ('Helpful pages', ['/works-with-your-software/', '/how-setup-works/'])])
    P[auto] = ('More on your limo software', [('Pages by software', [I('limo-anywhere'), softq[0], I('fasttrak')]), ('Questions fleet owners ask', [desk[4], booking[0], desk[3]]), ('Helpful pages', ['/works-with-your-software/', '/limo-dispatch-automation/'])])
    for i, k in enumerate(keys):
        q = A('does-it-work-with-' + k)
        P[I(k)] = ('More on %s and your phones' % names[k], [('Questions fleet owners ask', ([q] if q in softq else []) + ([auto] if k == 'limo-anywhere' else []) + pick([desk[4], desk[3], desk[5], trust[0]], i, 2)), ('Other limo software', ring(keys and [I(x) for x in keys], I(k), 3)), ('Helpful pages', [calc, '/limo-dispatch-automation/'])])
    P['/integrations/'] = ('More on your limo software', [('Questions fleet owners ask', [desk[4], trust[5], A('does-it-work-with-groundwidgets'), auto]), ('Helpful pages', ['/works-with-your-software/', '/how-setup-works/', '/limo-dispatch-automation/'])])
    P['/works-with-your-software/'] = ('More on your limo software', [('Pages by software', [I(x) for x in keys]), ('Questions fleet owners ask', [desk[4], trust[5], desk[3]])])
    P['/limo-answering-service/'] = ('Free tools and answers for fleet owners', [('Questions fleet owners ask', [choose[4], choose[1], choose[5], booking[0], night[4]]), ('By city and trip', wi + ['/airport-transfer-booking/', '/after-hours-limo-dispatch/']), ('Free tools', [calc, study]), ('By fleet type', fleets)])
    P['/milwaukee-limo-answering-service/'] = ('More for Milwaukee fleets', [('Questions fleet owners ask', [choose[6], booking[2], booking[3], night[0]]), ('Helpful pages', ['/madison-limo-answering-service/', '/airport-transfer-booking/', calc, '/for/charter-bus-and-shuttle-fleets/'])])
    P['/madison-limo-answering-service/'] = ('More for Madison fleets', [('Questions fleet owners ask', [choose[6], booking[1], booking[4], night[1]]), ('Helpful pages', ['/milwaukee-limo-answering-service/', '/airport-transfer-booking/', calc, study])])
    P['/airport-transfer-booking/'] = ('More on airport trips', [('Questions fleet owners ask', [booking[2], booking[3], booking[4], cost[4]]), ('Helpful pages', [calc] + wi + ['/limo-answering-service/'])])
    P['/after-hours-limo-dispatch/'] = ('More on nights, weekends and busy hours', [('Questions fleet owners ask', night), ('Helpful pages', [study, '/limo-dispatch-automation/', '/limo-answering-service/', '/for/towing-and-roadside-fleets/'])])
    P['/limo-dispatch-automation/'] = ('More for your dispatch team', [('Questions fleet owners ask', desk[:6]), ('Helpful pages', ['/works-with-your-software/', '/after-hours-limo-dispatch/', calc, '/for/trucking-and-freight-fleets/'])])
    P['/what-it-does/'] = ('More on how it answers', [('Questions fleet owners ask', [trust[1], trust[2], trust[3], booking[6]]), ('Helpful pages', ['/what-it-can-do/', '/how-setup-works/', '/limo-answering-service/'])])
    P['/what-it-can-do/'] = ('More on what it can do', [('Questions fleet owners ask', [desk[5], booking[7], night[5], cost[5]]), ('Helpful pages', ['/what-it-does/', '/compare/', '/overview/']), ('By fleet type', fleets)])
    P['/how-setup-works/'] = ('More on setup', [('Questions fleet owners ask', [trust[0], cost[5], cost[1], trust[5]]), ('Helpful pages', ['/works-with-your-software/', '/what-it-does/', '/pricing/'])])
    P['/compare/'] = ('Free tools and answers for fleet owners', [('Questions fleet owners ask', [choose[4], choose[2], choose[3], choose[5]]), ('Free tools', [calc, study]), ('By city', wi)])
    P['/overview/'] = ('More on AI Chauffeur', [('Questions fleet owners ask', [choose[0], cost[0], cost[2], desk[6]]), ('Helpful pages', ['/what-it-can-do/', '/compare/', '/how-setup-works/'])])
    P[calc] = ('More for fleets that quote by phone', [('Questions fleet owners ask', [cost[4], cost[5], booking[2]]), ('Helpful pages', ['/airport-transfer-booking/', study, '/limo-answering-service/']), ('By fleet type', fleets)])
    P[study] = ('More on nights, weekends and busy hours', [('Questions fleet owners ask', [night[3], night[4], night[2], desk[2]]), ('Helpful pages', ['/after-hours-limo-dispatch/', calc, '/limo-answering-service/'] + wi)])
    for i, f in enumerate(fleets):
        P[f] = ('More for your fleet', [('Questions fleet owners ask', [choose[7], night[5], [booking[1], cost[4], night[0]][i], desk[5]]), ('By fleet type', ring(fleets, f, 2)), ('Helpful pages', [calc, study, '/how-setup-works/'])])
    return P, label


SITES = [('https://aichauffeur.ai', '', aic, '#8A6524', 'Plain answers for fleet owners. No form.')] if AIC else [
    ('https://aivoiceagency.ai', '', ava, '#C41C1C', 'Plain answers and free tools. No form.'),
    ('https://ai100x.ai', 'ai100x', hx, '#0052FF', 'Plain answers and free tools. No form.')]


def file_of(base, path):
    p = path.strip('/')
    for f in (os.path.join(base, p, 'index.html'), os.path.join(base, p + '.html'), os.path.join(base, p)):
        if os.path.isfile(os.path.join(ROOT, f)):
            return f
    raise SystemExit('no file for ' + path)


HEAD = {}


def words(base, path, label):
    if label.get(path):
        return label[path]
    f = file_of(base, path)
    if f not in HEAD:
        s = open(os.path.join(ROOT, f), encoding='utf-8').read()
        h = re.search(r'<h1\b[^>]*>(.*?)</h1>', s, re.S)
        HEAD[f] = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', h.group(1)))).strip()
    return HEAD[f]


def block(host, base, path, spec, label, rim, sub):
    title, groups = spec
    seen, out = {path}, []
    for h, links in groups:
        ls = []
        for u in links:
            if u not in seen:
                seen.add(u)
                file_of(base, u)
                ls.append('<li><a href="%s" data-event="mesh_link_w3">%s</a></li>' % (u, html.escape(words(base, u, label), quote=False)))
        if ls:
            out.append('<h3>%s</h3><ul>%s</ul>' % (html.escape(h, quote=False), ''.join(ls)))
    return ('%s\n%s\n<section class="mw3" aria-labelledby="mw3h"><div class="mw3-in"><h2 id="mw3h">%s</h2><p class="mw3-s">%s</p>%s</div></section>\n%s\n'
            % (B, css(rim), html.escape(title, quote=False), sub, ''.join(out), E))


WI_B, WI_E = '<!-- WI:CORRIDOR -->', '<!-- /WI:CORRIDOR -->'
WI = {} if AIC else {
    '/west-bend': ('Washington County and nearby towns',
                   ['We build for shops in West Bend, Kewaskum, Jackson, Hartford, Germantown and Slinger.', 'We are built in Kewaskum, right up the road.',
                    'A January freeze splits pipes all over the county at once.', 'AVA answers many calls at the same time. Each caller gets booked or sent to your on-call tech.']),
    '/milwaukee': ('Milwaukee metro and nearby towns',
                   ['We build for shops in Milwaukee, Mequon, Brookfield, Waukesha and Germantown.', 'We also cover Sheboygan, Fond du Lac, Madison and Green Bay.',
                    'A cold snap brings no-heat calls all night long.', 'AVA answers many calls at the same time. Each caller gets booked or sent to your on-call tech.'])}


def wi_block(h, lines):
    return ('%s\n<section class="mw3" aria-label="%s"><div class="mw3-in"><h2>%s</h2>%s<ul><li><a href="/wisconsin/" data-event="wi_corridor_link">See our Wisconsin service area</a></li></ul></div></section>\n%s\n'
            % (WI_B, h, h, ''.join('<p class="mw3-s">%s</p>' % x for x in lines), WI_E))


def put(s, b, e, want, rel):
    i = s.find(b)
    if i >= 0:
        j = s.index(e, i) + len(e)
        return s[:i] + want + s[j + (s[j:j + 1] == '\n'):]
    anchor = '</main>'
    if s.count(anchor) == 0:      # pages with no <main>: right before the stamped footer
        anchor = next((x for x in ('<!-- BRIDGE:FOOTER -->', '<!-- F360:START -->') if s.count(x) == 1), anchor)
    if s.count(anchor) != 1:
        raise SystemExit('%s: no single place for the block' % rel)
    return s.replace(anchor, want + anchor, 1)


def main():
    write, check, n, total = '--write' in sys.argv, '--check' in sys.argv, 0, 0
    for host, base, plan, rim, sub in SITES:
        pages, label = plan()
        for path, spec in pages.items():
            rel = file_of(base, path)
            f = os.path.join(ROOT, rel)
            s = open(f, encoding='utf-8', newline='').read()
            new = put(s, WI_B, WI_E, wi_block(*WI[path]), rel) if path in WI else s
            new = put(new, B, E, block(host, base, path, spec, label, rim, sub), rel)
            total += 1
            if new != s:
                n += 1
                if write:
                    open(f, 'w', encoding='utf-8', newline='').write(new)
                elif check:
                    print('STALE', rel)
    print('%d pages carry the block, %d %s' % (total, n, 'written' if write else 'to write'))
    sys.exit(1 if check and n else 0)


if __name__ == '__main__':
    main()
