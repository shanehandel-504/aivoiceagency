#!/usr/bin/env python3
"""Side-Door SEO wave 2 temp pages under /preview-seo/ (noindex, nofollow), Dec 12 2026 brief.
  /preview-seo/servicetitan-after-hours-calls/
  /preview-seo/jobber-missed-calls/
  /preview-seo/housecall-pro-phone-answering/
  /preview-seo/speed-to-lead-calculator/
  /preview-seo/solar-roofing-5-second-lead-callback/
It also rebuilds the three wave 1 pages with the Free Business Info & Calculator Box
(assets/js/free-info-box.js) added, so all eight side-door pages carry it.
Same kit as wave 1 (tools/seo_preview.py): seven hard-split bands, map box as band 2,
3-brand footer, one schema graph, every booking button to /book?brand=ava.
Customer tools may be named (ServiceTitan, Jobber, Housecall Pro, Google Maps). Our own
tools never are (BLACK-BOX LAW in CLAUDE.md; tools/blackbox_guard.py checks the output).
Software claims stay inside what a call can show: the page never says AVA writes straight
into a customer's software; it says what AVA takes down and that the Discovery Call checks
where it lands in their account.
Not in sitemap.xml, llms files or tools/stamp.py until Shane says "words ok" + go.
Usage: python3 tools/seo_preview_wave2.py
"""
import json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seo_preview as S  # noqa: E402

ROOT = S.ROOT
V = '20261213w3'

# ------------------------------------------------------------------ free info box
FIB_CALCS = {
    'missed': {'f': 'missed', 'note': 'Every number above comes from the boxes you filled in. Change any box and the answer updates.',
               'fields': [{'id': 'calls', 'l': 'Calls a week', 'v': '60'}, {'id': 'missed', 'l': '% of calls nobody answers', 'v': '20'},
                          {'id': 'book', 'l': '% of answered calls that book', 'v': '40'}, {'id': 'job', 'l': 'Average job ($)', 'v': '350'}]},
    'speed': {'f': 'speed', 'note': 'Only your numbers. The second box is your own guess at how many leads you would reach if every lead who asked for a call got one in seconds.',
              'fields': [{'id': 'leads', 'l': 'New leads a month', 'v': '120'}, {'id': 'now', 'l': '% you reach today', 'v': '45'},
                         {'id': 'fast', 'l': '% you would reach calling back in seconds', 'v': '70'}, {'id': 'close', 'l': '% of reached leads that buy', 'v': '20'},
                         {'id': 'job', 'l': 'Average sale ($)', 'v': '900'}]},
    'cover': {'f': 'cover', 'note': 'A week has 168 hours. This shows how many of them have a person ready to answer.',
              'fields': [{'id': 'staff', 'l': 'People who answer the phone', 'v': '2'}, {'id': 'hours', 'l': 'Hours each one covers a week', 'v': '40'}]},
    'appt': {'f': 'appt', 'note': 'Only your numbers. Use it to see what one more set appointment is worth before you spend on more leads.',
             'fields': [{'id': 'leads', 'l': 'New leads a month', 'v': '200'}, {'id': 'set', 'l': '% that set an appointment', 'v': '25'},
                        {'id': 'sign', 'l': '% of appointments that sign', 'v': '30'}, {'id': 'job', 'l': 'Average contract ($)', 'v': '14000'}]},
}

FIB_CARDS = [
    {'id': 'missed', 't': 'What do missed calls cost me?', 'k': ['missed', 'miss', 'cost', 'voicemail', 'lose', 'lost', 'unanswered'], 'calc': 'missed',
     'a': 'Put in your own numbers. The box works out missed calls a month and the jobs they could have booked.'},
    {'id': 'speed', 't': 'How fast should I call back a new lead?', 'k': ['speed', 'fast', 'lead', 'callback', 'call back', 'response', 'web form', 'ad'], 'calc': 'speed',
     'a': 'As fast as you can, while they are still thinking about you. Use your own numbers below to see what reaching more leads is worth.'},
    {'id': 'cover', 't': 'How many hours a week is my phone covered?', 'k': ['hours', 'cover', 'night', 'weekend', 'after hours', 'staff', 'coverage'], 'calc': 'cover',
     'a': 'Count the people who answer and the hours each one is on the phone. The rest of the week, calls go to voicemail or nowhere.'},
    {'id': 'appt', 't': 'What is one new lead worth to me?', 'k': ['worth', 'value', 'appointment', 'set rate', 'close rate', 'contract', 'roof', 'solar'], 'calc': 'appt',
     'a': 'Fill in your lead count, how many set an appointment and how many sign. You get what each lead is worth to your business.'},
    {'id': 'forward', 't': 'How do I forward my business number at night?', 'k': ['forward', 'forwarding', 'number', 'carrier', 'keep my number', 'port'],
     'a': 'You keep your number. Most phone companies let you turn call forwarding on and off from your account, an app, or a short code on the phone.',
     'steps': ['Call your phone company or open its app and ask for "call forwarding" on your business line.',
               'Pick when it forwards: all the time, only when busy, or only when nobody picks up.',
               'Test it from a cell phone before you count on it.',
               'Write down how to turn it off, so anyone on your team can undo it.']},
    {'id': 'greeting', 't': 'What should my after-hours greeting say?', 'k': ['greeting', 'voicemail', 'message', 'after hours', 'closed'],
     'a': 'Keep it short and useful. Callers want to know who they reached, when you open and what to do if it is urgent.',
     'steps': ['Say your business name first.', 'Give your hours in one sentence.', 'Tell urgent callers exactly what to do.', 'Ask for name, number and the address of the job.', 'Promise a callback time you will really keep.']},
    {'id': 'ticket', 't': 'What should every job ticket capture?', 'k': ['ticket', 'job', 'intake', 'capture', 'details', 'what to ask', 'questions'],
     'a': 'Get it right on the first call and nobody has to call back to ask again.',
     'steps': ['Name and best callback number.', 'Job address, spelled out.', 'What is wrong, in the caller’s words.', 'How urgent it is.', 'When they are home.', 'How they heard about you.']},
    {'id': 'area', 't': 'How do I set my service area?', 'k': ['service area', 'area', 'miles', 'zip', 'radius', 'travel', 'drive', 'address'],
     'a': 'Pick a center point, choose a limit in miles or drive minutes, and decide what happens at the edge: book, add a travel fee, or refer out. The address box on this page shows the check.'},
    {'id': 'tree', 't': 'Should I drop my "press 1, press 2" phone menu?', 'k': ['menu', 'press 1', 'phone tree', 'ivr', 'options', 'hang up'],
     'a': 'Many callers hang up on long menus. If you keep one, give no more than three choices and put the most common reason first. Better yet, let callers just say what they need.'},
    {'id': 'script', 't': 'What should my team say when calling back a web lead?', 'k': ['script', 'call back', 'web lead', 'what to say', 'first call'],
     'a': 'Remind them they asked for the call, ask one easy question, then offer two times.',
     'steps': ['"Hi, this is [name] with [company]. You asked us to call about [service]."', '"Is now still a good time?"', '"What is going on with [the job]?"', '"I can get someone out [day] at [time] or [time]. Which works better?"']},
]
FIB_FALLBACK = 'That one is better on a real call. Try another question above, or tap one of the topics.'


def fib_block(pills, head, lede, open_id=None, band=True):
    """The box markup + its data. pills: card ids shown as one-tap topics."""
    data = {'cards': FIB_CARDS, 'calcs': FIB_CALCS, 'fallback': FIB_FALLBACK}
    if open_id:
        data['open'] = open_id
    by = {c['id']: c for c in FIB_CARDS}
    pill_html = ''.join('<button type="button" class="fib-pill" aria-pressed="false" data-card="%s">%s</button>' % (i, by[i]['t']) for i in pills)
    html = ('<div class="fib" id="free-info" data-fib aria-labelledby="fib-h">'
            '<p class="fib-eye">Free business info &amp; calculators · no login</p>'
            '<h2 id="fib-h">%s</h2><p class="fib-lede">%s</p>'
            '<form role="search" autocomplete="off"><label class="fib-sr" for="fib-q">Search free business answers</label>'
            '<textarea id="fib-q" rows="2" maxlength="200" enterkeyhint="search" placeholder="Ask a business phone question"></textarea>'
            '<div class="fib-act"><a class="fib-btn" href="tel:+14142408930" data-event="talk_ava_fib">Talk to AVA</a><a class="fib-btn" href="https://aivoiceagency.ai/#callback" data-event="callback_fib">Call Me Back</a><button type="submit" class="fib-go">Search Free</button></div></form>'
            '<div class="fib-pills" role="group" aria-label="Popular topics">%s</div>'
            '<div class="fib-out" aria-live="polite"></div></div>'
            '<script type="application/json" id="fib-data">%s</script>') % (head, lede, pill_html, json.dumps(data, ensure_ascii=False).replace('</', '<\\/'))
    if band:
        html = '<section class="band b-white fib-band"><div class="wrap">%s</div></section>' % html
    return html


FIB_JS = '<script src="/assets/js/free-info-box.js?v=%s" defer></script>' % V


def add_fib(html, block):
    """Insert the box before the pure-white offer band and load the script."""
    mark = '<section class="band b-white"><div class="wrap">'
    assert html.count(mark) == 1
    html = html.replace(mark, block + '\n' + mark, 1)
    return html.replace('</body>', FIB_JS + '\n</body>', 1)


# ------------------------------------------------------------------ call picker (software pages)
PICK_JS = r"""<script>
(function(){
  var r=document.getElementById('pick');if(!r)return;
  var D=JSON.parse(document.getElementById('pick-data').textContent),k=r.querySelector('[data-k]'),u=r.querySelector('[data-u]'),w=r.querySelector('[data-w]');
  function set(i){var x=D[i];[].forEach.call(r.querySelectorAll('[data-i]'),function(b){b.setAttribute('aria-pressed',b.getAttribute('data-i')==i?'true':'false')});
    k.textContent=x[0];u.innerHTML='';x[1].forEach(function(t){var li=document.createElement('li');li.textContent=t;u.appendChild(li)});w.textContent=x[2];}
  [].forEach.call(r.querySelectorAll('[data-i]'),function(b){b.addEventListener('click',function(){set(+b.getAttribute('data-i'))})});set(0);
})();
</script>"""

PICK_CSS = """<style>
.pick{margin-top:40px;border:2px solid var(--ink);background:var(--white);padding:24px;max-width:920px}
.pick .row{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.pick button{min-height:48px;padding:10px 16px;border:1px solid var(--ink);background:transparent;color:var(--ink);font:inherit;font-size:16px;font-weight:600;cursor:pointer;border-radius:0}
.pick button[aria-pressed="true"]{background:var(--ink);color:#FFFFFF}
.pick .res{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:20px;padding-top:20px;border-top:1px solid var(--rule)}
.pick .res h3{font-size:18px}
.pick .res ul{margin:10px 0 0;padding-left:20px;color:var(--body)}
.pick .res p{margin-top:10px;color:var(--body)}
.pick .lab{font-size:13px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--body)}
@media (max-width:767px){.pick{padding:18px}.pick .res{grid-template-columns:1fr}}
</style>"""


def picker(soft, calls):
    btns = ''.join('<button type="button" data-i="%d" aria-pressed="false">%s</button>' % (i, c[0]) for i, c in enumerate(calls))
    data = [[c[0], c[1], c[2]] for c in calls]
    return (PICK_CSS + '<div class="pick" id="pick"><p class="lab">Pick a call that comes in after hours</p><div class="row" role="group" aria-label="Kind of call">%s</div>'
            '<div class="res" aria-live="polite"><div><h3 data-k></h3><p class="lab" style="margin-top:12px">What AVA takes down</p><ul data-u></ul></div>'
            '<div><p class="lab">Where it goes for a %s shop</p><p data-w></p></div></div></div>'
            '<script type="application/json" id="pick-data">%s</script>') % (btns, soft, json.dumps(data, ensure_ascii=False))


def soft_calls(soft):
    return [
        ('New job', ['Name and callback number', 'Job address, checked on the map', 'What is wrong, in the caller’s words', 'The time slot they picked'],
         'AVA books the visit in an open slot from your hours and texts the caller. Your office gets the full job right away, ready for %s. On your Discovery Call we check how your %s account is set up and show you exactly where each call lands.' % (soft, soft)),
        ('Emergency', ['Name, number and address', 'What is happening right now', 'Whether anyone is in danger or water is running'],
         'Level 2 Live Transfer to your on-call tech, with a 10-second heads-up on who is calling and why. If nobody answers, AVA comes back to the caller, takes the details and texts your on-call phone.'),
        ('Reschedule', ['Name and number', 'The visit they want to move', 'New times that work for them'],
         'AVA offers open times from your schedule and sends the change to your office with the old and new time side by side, so nobody has to call back to ask.'),
        ('Estimate request', ['Name, number and address', 'The project in their words', 'Best days for a visit'],
         'AVA sets the estimate visit in your estimate hours and your team gets the notes before they show up.'),
        ('Billing question', ['Name and number', 'Invoice or job they are asking about', 'Best time to call back'],
         'AVA takes a message for your office and texts it over. No card numbers are taken on the call.'),
    ]


def soft_page(slug, soft, title, desc, h1, lede, faqs, crumb):
    ev = slug.replace('-', '_')
    S.MAPS[slug] = S.map_band('Check the job address before you send a truck.', 'Pick a town or type an address. AVA runs this same check on every after-hours call.')
    top = picker(soft, soft_calls(soft))
    body = ("""
<p class="eyebrow">Do it yourself</p>
<h2 class="mt">Five steps to stop losing after-hours calls in %(s)s.</h2>
<ol class="steps">
<li><div><h3>Count what you miss</h3><p>Pull last month’s calls from your phone company and mark the ones nobody answered. Use the calculator below with your own numbers.</p></div></li>
<li><div><h3>Decide what counts as urgent</h3><p>Write down which calls need a person tonight and which can wait for the morning team.</p></div></li>
<li><div><h3>Name who is on call</h3><p>One phone number per night, written where everyone can see it.</p></div></li>
<li><div><h3>Give night calls one place in %(s)s</h3><p>Pick one spot your morning team checks first, so a night call never sits unseen.</p></div></li>
<li><div><h3>Answer every call, every time</h3><p>Voicemail at night sends callers to the next company on the map. A person or an AI phone agent should pick up.</p></div></li>
</ol>
<div class="split">%(audio)s</div>
""") % dict(s=soft, audio=S.audio_band(ev + '_hear', S.AUDIO_ROWS[:3]))
    white = """
<p class="eyebrow">The phone part</p>
<h2 class="mt">AVA answers when your office is closed, busy, or out on a job.</h2>
<p class="lede mt">AVA is an AI phone agent that backs up your staff on missed calls, busy times, nights and weekends. It answers in your company name, works from your hours, your service area and your prices, and gets every job to your team.</p>
<div class="cols">
<div><h3>Every call answered</h3><p>Day, night, overflow and weekends. No voicemail, no hold music.</p></div>
<div><h3>Jobs your team can use</h3><p>Name, number, address, the problem and the time slot, written the same way every time.</p></div>
<div><h3>A person when it matters</h3><p>Urgent calls go to your on-call tech with Live Transfer.</p></div>
</div>
%s
""" % S.cta(ev + '_mid')
    html = S.page(slug, title, desc, h1, 'Free guide · %s shops' % soft, lede, top, body, white, faqs,
                  'After-hours AI phone agent for %s shops' % soft,
                  'An AI phone agent that answers after-hours and overflow calls for %s shops and gets every job to the team.' % soft, crumb, PICK_JS)
    return add_fib(html, fib_block(['missed', 'cover', 'ticket', 'greeting', 'forward'], 'Free answers for your phones.',
                                    'Search plain-English answers or run a calculator with your own numbers. No login, nothing to buy.'))


def soft_faqs(soft):
    return [
        ('Does AVA work with %s?' % soft, 'AVA takes down every job the same way and gets it to your office right away. On your Discovery Call we look at how your %s account is set up and show you exactly where each call lands.' % soft),
        ('What happens to an emergency call at night?', 'AVA uses Level 2 Live Transfer to reach your on-call tech, with a 10-second heads-up on who is calling and why. If nobody answers, AVA comes back to the caller, takes the details and texts your on-call phone.'),
        ('Do I keep my phone number?', 'Yes. You keep your number and forward it to us. It is month to month.'),
        ('Can AVA take payments on the call?', 'No. AVA takes a message about billing questions and your office calls back. No card numbers are taken.'),
        ('What does AVA cost?', '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call.'),
    ]


def p_servicetitan():
    s = 'ServiceTitan'
    return 'servicetitan-after-hours-calls', soft_page('servicetitan-after-hours-calls', s,
        'ServiceTitan After-Hours Calls: Free Guide',
        'Stop losing after-hours and overflow calls in your ServiceTitan shop. Free steps, a missed-call calculator, and how an AI phone agent answers every call.',
        'Turn after-hours calls into jobs for your ServiceTitan shop.',
        'Pick a kind of call and see what gets taken down and where it goes. Then use the free steps and calculators below. No login.',
        soft_faqs(s), 'ServiceTitan After-Hours Calls')


def p_jobber():
    s = 'Jobber'
    return 'jobber-missed-calls', soft_page('jobber-missed-calls', s,
        'Jobber Missed Calls: Free Guide for Owners',
        'Turn missed calls into visits for your Jobber business. Free steps, a missed-call calculator, and how an AI phone agent answers when your crew is on a job.',
        'Stop missed calls from slipping past your Jobber schedule.',
        'Your crew is on a roof or under a sink when the phone rings. Pick a kind of call and see what gets taken down and where it goes.',
        soft_faqs(s), 'Jobber Missed Calls')


def p_hcp():
    s = 'Housecall Pro'
    return 'housecall-pro-phone-answering', soft_page('housecall-pro-phone-answering', s,
        'Housecall Pro Phone Answering: Free Guide',
        'Answer every call for your Housecall Pro business, day and night. Free steps, a coverage calculator, and how an AI phone agent books the visit.',
        'Answer every call for your Housecall Pro business.',
        'Pick a kind of call and see what gets taken down and where it goes. Then check how many hours a week your phone is really covered.',
        soft_faqs(s), 'Housecall Pro Phone Answering')


def p_speed():
    slug = 'speed-to-lead-calculator'
    ev = slug.replace('-', '_')
    S.MAPS[slug] = S.map_band('Check the lead’s address while you call.', 'Pick a town or type an address. AVA checks the address and drive during the callback.')
    top = fib_block(['speed', 'script', 'appt', 'missed'], 'Run your numbers.',
                    'Leads a month, how many you reach today, and how many you would reach with a callback in seconds. Only your numbers, nothing made up.',
                    open_id='speed', band=False)
    body = """
<p class="eyebrow">Do it yourself</p>
<h2 class="mt">Five ways to call new leads back faster, starting today.</h2>
<ol class="steps">
<li><div><h3>Send every lead to one place</h3><p>Web forms, ad forms and texts should all land in one list your team watches.</p></div></li>
<li><div><h3>Turn on instant alerts</h3><p>A text or app alert the second a lead comes in beats checking email later.</p></div></li>
<li><div><h3>Name who calls back</h3><p>One person per shift owns new leads. Shared jobs get skipped.</p></div></li>
<li><div><h3>Use a short callback script</h3><p>Remind them they asked, ask one easy question, offer two times. The box above has one you can copy.</p></div></li>
<li><div><h3>Only call people who asked</h3><p>Call leads who asked for a call, in their local hours. Keep a record of how they said yes.</p></div></li>
</ol>
<div class="split">%s</div>
""" % S.audio_band(ev + '_hear', S.AUDIO_ROWS[:3])
    white = """
<p class="eyebrow">The phone part</p>
<h2 class="mt">AVA calls back new leads who asked for a call, right when they ask.</h2>
<p class="lede mt">When a lead fills out your form and asks for a call, AVA calls right away, answers their questions from your company info, checks the address and sets the appointment on your calendar. Hot leads go to your team with Live Transfer.</p>
<div class="cols">
<div><h3>Consent first</h3><p>AVA only calls people who asked for a call, in their local hours.</p></div>
<div><h3>Set on your calendar</h3><p>The appointment lands in your open times, and the lead gets a text.</p></div>
<div><h3>Your team, ready</h3><p>Your closer gets a 10-second heads-up on who it is and what they want before the call connects.</p></div>
</div>
%s
""" % S.cta(ev + '_mid')
    faqs = [
        ('How fast should I call back a new lead?', 'As fast as you can, while they are still thinking about you. Use the calculator above with your own numbers to see what reaching more leads is worth.'),
        ('Does the calculator use outside numbers?', 'No. Every answer comes from the numbers you type in. Change a box and the answer updates.'),
        ('Who does AVA call?', 'Only people who asked for a call, in their local hours. AVA does not cold call.'),
        ('Can AVA reach my closer during the call?', 'Yes. With Live Transfer With a 10-Second Heads-Up, your closer hears who it is and what they want before the call connects.'),
        ('What does AVA cost?', '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call.'),
    ]
    html = S.page(slug, '5-Second Consented Callback Calculator: Free, Your Numbers',
                  'Free 5-second consented callback calculator. See what calling new leads back in seconds is worth to you, using only your own numbers. No login, nothing to buy.',
                  'What is a faster callback worth to you?', 'Free calculator · 5-second callback',
                  'Type in your own lead numbers. See how many more people you would talk to, and what that is worth, if every lead who asked for a call got one in seconds.',
                  top, body, white, faqs, 'Fast callbacks for new leads who asked for a call',
                  'An AI phone agent that calls back new leads who asked for a call, sets the appointment and reaches your team with Live Transfer.',
                  '5-Second Consented Callback Calculator')
    return slug, html.replace('</body>', FIB_JS + '\n</body>', 1)


def p_solar():
    slug = 'solar-roofing-5-second-lead-callback'
    ev = slug.replace('-', '_')
    S.MAPS[slug] = S.map_band('Check the home is in your service area.', 'Pick a town or type an address. AVA runs this check before it sets the appointment.')
    top = fib_block(['appt', 'speed', 'script', 'area'], 'What is one roofing or solar lead worth?',
                    'Fill in your lead count, set rate and close rate. You get what each lead and each appointment is worth, from your numbers only.',
                    open_id='appt', band=False)
    body = """
<p class="eyebrow">Do it yourself</p>
<h2 class="mt">How solar and roofing teams set more appointments from the same leads.</h2>
<ol class="steps">
<li><div><h3>Call back while they are still on your site</h3><p>A lead who just asked for a quote still remembers you. Wait a day and they have talked to three other companies.</p></div></li>
<li><div><h3>Ask the three questions that matter</h3><p>Do they own the home, how old is the roof, and when do they want it done.</p></div></li>
<li><div><h3>Check the address first</h3><p>Make sure the home is in your area before you send anyone out. The box on this page shows how.</p></div></li>
<li><div><h3>Offer two times, not "when works?"</h3><p>Two choices get a yes faster than an open question.</p></div></li>
<li><div><h3>Hand hot leads to a closer live</h3><p>A ready buyer should not wait for a callback tomorrow.</p></div></li>
</ol>
<div class="split">%s</div>
""" % S.audio_band(ev + '_hear', S.AUDIO_ROWS[:3])
    white = """
<p class="eyebrow">The phone part</p>
<h2 class="mt">AVA calls back roofing and solar leads in seconds, when they asked for a call.</h2>
<p class="lede mt">When a homeowner fills out your form and asks for a call, AVA calls right away, asks your qualifying questions, checks the address and sets the appointment on your calendar. Ready buyers go to your closer with Live Transfer.</p>
<div class="cols">
<div><h3>Consent first</h3><p>AVA only calls homeowners who asked for a call, in their local hours.</p></div>
<div><h3>Your questions, every time</h3><p>Owner or renter, roof age, timeline, budget range. Asked the same way on every call.</p></div>
<div><h3>Your closer, ready</h3><p>A 10-second heads-up on who it is and what they want before the call connects.</p></div>
</div>
%s
""" % S.cta(ev + '_mid')
    faqs = [
        ('What is a 5-second lead callback?', 'When a homeowner fills out your form and asks for a call, the call goes out right away, while they are still thinking about you.'),
        ('Who does AVA call?', 'Only homeowners who asked for a call, in their local hours. AVA does not cold call.'),
        ('What does AVA ask the homeowner?', 'Your qualifying questions, the same way every time: owner or renter, roof age, timeline, and anything else your team needs before a visit.'),
        ('Can a ready buyer talk to my closer right away?', 'Yes. Live Transfer With a 10-Second Heads-Up gives your closer who it is and what they want before the call connects. If nobody is free, AVA sets the appointment.'),
        ('What does AVA cost?', '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call.'),
    ]
    html = S.page(slug, 'Solar & Roofing Lead Callback in 5 Seconds',
                  'Call back solar and roofing leads who asked for a call in seconds. Free lead value calculator with your own numbers and how an AI phone agent sets them.',
                  'Call back roofing and solar leads in 5 seconds.', 'Free guide · Solar & roofing',
                  'Homeowners who ask for a quote talk to whoever calls first. See what each lead is worth with your own numbers, then see how AVA calls back in seconds.',
                  top, body, white, faqs, '5-second callbacks for solar and roofing leads',
                  'An AI phone agent that calls back solar and roofing leads who asked for a call, qualifies them, checks the address and sets the appointment.',
                  'Solar & Roofing Lead Callback')
    return slug, html.replace('</body>', FIB_JS + '\n</body>', 1)


WAVE1_FIB = {
    'service-area-checker': (['area', 'ticket', 'missed', 'forward'], 'Free answers for your phones.', 'Search plain-English answers or run a calculator with your own numbers. No login, nothing to buy.'),
    'missed-call-csr-calculator': (['missed', 'cover', 'greeting', 'ticket'], 'More free calculators and answers.', 'Search plain-English answers or run another calculator with your own numbers. No login, nothing to buy.'),
    'replace-phone-tree-keep-number': (['tree', 'forward', 'greeting', 'cover'], 'Free answers for your phones.', 'Search plain-English answers or run a calculator with your own numbers. No login, nothing to buy.'),
}


def main():
    out = []
    for fn in (S.p1, S.p2, S.p3):
        slug, html = fn()
        pills, head, lede = WAVE1_FIB[slug]
        out.append((slug, add_fib(html, fib_block(pills, head, lede))))
    for fn in (p_servicetitan, p_jobber, p_hcp, p_speed, p_solar):
        out.append(fn())
    for slug, html in out:
        d = os.path.join(ROOT, 'preview-seo', slug)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(html)
        t = html.split('<title>')[1].split('</title>')[0]
        m = html.split('<meta name="description" content="')[1].split('"')[0]
        print(slug, 'title', len(t), 'desc', len(m))


if __name__ == '__main__':
    main()
