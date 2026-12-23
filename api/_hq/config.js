// api/_hq/config.js · the private part of the AVA HQ owner app (aivoiceagency.ai/hq/).
// Served only through /api/hq after the passcode check (see index.js). Never served as a file.
// No secrets here: the passcode hash and the recorded line live in the hosting env, never in the repo.
'use strict';

const AVA = 'https://aivoiceagency.ai';
const AIC = 'https://aichauffeur.ai';
const X = 'https://ai100x.ai';

module.exports = {
  // Pulse · the three sites the watchdog checks (HTTP status + certificate days left)
  sites: [
    { key: 'ava', name: 'AI Voice Agency', host: 'aivoiceagency.ai' },
    { key: 'aic', name: 'AI Chauffeur', host: 'aichauffeur.ai' },
    { key: 'ai100x', name: 'AI100X', host: 'ai100x.ai' }
  ],
  callbackUrl: AVA + '/api/callback',
  // AI search numbers · a snapshot, typed in by hand after a read. One card per source on Pulse. A figure shows on the card only when
  // the row has both the day it was read and its date range (hq-app.js aiCard checks that). No data found: say so in none. No read: leave
  // read out, and say why in why. The two Google cards turn live by themselves once GOOGLE_CLOUD_SA_JSON is in hosting (index.js liveSearch).
  aiSearch: [
    { key: 'web', name: 'Google Search, all web results', source: 'Google Search Console', about: 'The AI numbers in the next card are part of these.', rows: [
      { key: 'ai100x', name: 'AI100X', read: 'Dec 23 2026', range: 'Nov 24 to Dec 21 2026', figs: [['Clicks', 2], ['Views', 81]] },
      { key: 'ava', name: 'AI Voice Agency', read: 'Dec 23 2026', range: 'Nov 24 to Dec 21 2026', figs: [['Clicks', 5], ['Views', 5986]], note: 'The 28 days before: 7 clicks, 11,499 views.' },
      { key: 'aic', name: 'AI Chauffeur', read: 'Dec 23 2026', range: 'Nov 24 to Dec 21 2026', figs: [['Clicks', 9], ['Views', 1295]], note: 'The 28 days before: 18 clicks, 452 views.' }
    ] },
    { key: 'google', name: 'Google AI Overviews and AI Mode', source: 'Google Search Console', rows: [
      { key: 'ai100x', name: 'AI100X', read: 'Dec 23 2026', range: 'Nov 24 to Dec 21 2026', figs: [['Clicks', 1], ['Views', 18]], top: '/ (17 views)' },
      { key: 'ava', name: 'AI Voice Agency', read: 'Dec 23 2026', range: 'Nov 24 to Dec 21 2026', figs: [['Clicks', 0], ['Views', 125], ['Pages shown', 27]],
        note: 'Longer view, May 18 to Dec 17: 12 clicks, 712 views.', top: '/ground-transportation (65 views) · / (12) · /home-services (7)' },
      { key: 'aic', name: 'AI Chauffeur', read: 'Dec 23 2026', range: 'Nov 24 to Dec 21 2026', figs: [['Clicks', 4], ['Views', 433], ['Pages shown', 40]],
        note: 'Longer view, May 18 to Dec 17: 17 clicks, 668 views.', topName: 'Pages with clicks', top: '/integrations/limo-anywhere/ (2) · /integrations/ (1) · /pricing/ (1)' }
    ] },
    { key: 'bing', name: 'Bing AI Performance', source: 'Bing Webmaster Tools', about: 'Copilot and partners. Bing shows a sample of all activity.', rows: [
      { key: 'ai100x', name: 'AI100X', read: 'Dec 22 2026', range: 'Dec 20 2026', none: 'Bing says \u201cNo data available\u201d. Its report holds one day so far.' },
      { key: 'ava', name: 'AI Voice Agency', read: 'Dec 22 2026', range: 'Oct 2 to Dec 20 2026', figs: [['Citations', 4], ['Avg cited pages', 0]], topName: 'Cited pages', top: '/milwaukee (3) · / (1)' },
      { key: 'aic', name: 'AI Chauffeur', read: 'Dec 22 2026', range: 'Oct 2 to Dec 20 2026', figs: [['Citations', 2], ['Avg cited pages', 0]], topName: 'Cited pages', top: '/what-it-can-do/ (1) · / (1)' }
    ] }
  ],
  // n8n run budget. No live meter is wired, so this is an estimate from the last audit (Dec 16 2026).
  n8n: { budget: 10000, perDay: 181, asOf: 'Dec 16 2026', console: 'https://circulant.app.n8n.cloud/' },
  quick: [
    { key: 'retell', label: 'Retell', sub: 'Phone agents and call logs', url: 'https://dashboard.retellai.com/' },
    { key: 'ghl', label: 'GoHighLevel Social Planner', sub: 'Drafts wait here. You tap Post.', url: 'https://app.gohighlevel.com/v2/location/sdShCZCaxce8DHKbYcIl/marketing/social-planner' },
    { key: 'gbp', label: 'Google Business Profile', sub: 'Photos, posts and reviews', url: 'https://business.google.com/locations' },
    { key: 'stripe', label: 'Stripe', sub: 'Day 1 payment and invoices', url: 'https://dashboard.stripe.com/' },
    { key: 'board', label: 'Command Board', sub: 'The full desk view', url: AVA + '/command-board/' },
    { key: 'book', label: 'Booking page', sub: 'AVA Discovery Call', url: AVA + '/book' }
  ],
  plannerUrl: 'https://app.gohighlevel.com/v2/location/sdShCZCaxce8DHKbYcIl/marketing/social-planner',
  // Videos · which files sit as saved drafts in the Social Planner, and the caption each one copies.
  // A caption found on the command board (its own Copy Caption button) wins over these.
  // A file only counts as staged when its draft is really saved. The Dec 16 cuts were saved Dec 16. A loop cut shows
  // the badge once its figure on the command board carries data-staged (or the words "Staged in GHL Drafts").
  staged: ['2026-12-16\\.mp4$'],
  captions: [
    ['^loop-01-', 'Caught this pulling up late last night. Turn your sound up.'],
    ['^loop-02-', '2:14 AM. Voicemail sends this job to the next shop.\n\nOur AI phone agent answers on ring 1 and books the job. 100% Done-For-You.\n\n$497/month + talk time. Month to month. Keep your existing phone number.\n\nBook Your Discovery Call: aivoiceagency.ai/book\n\n#plumbing #hvac #missedcalls #smallbusiness'],
    ['^loop-03-', '24/7 AI phone agent and Appointment Setters. $497/month + talk time.\n\n100% Done-For-You. Keep your existing phone number. Level 2 · Live Transfer With a 10-Second Heads-Up.\n\nMonth to month. Book Your Discovery Call: aivoiceagency.ai/book\n\n#smallbusiness #homeservices #appointmentsetters #aiphoneagent'],
    ['^loop-04-', 'Limo and charter fleets: overnight voicemail costs you rides.\n\nAI Chauffeur answers every trip call, day and night.\n\n$497/month + talk time. Month to month. Keep your existing phone number.\n\nBook Your Discovery Call: aichauffeur.ai/book\n\n#limo #charterbus #fleet #blackcar'],
    ['^loop-05-', 'Running ads across 2 to 50+ locations? Call leads back in 5 seconds.\n\nAI phone rooms answer, set the appointment, and do a Live Transfer to your team.\n\n$497/month + talk time. Month to month.\n\nBook Your Discovery Call: aivoiceagency.ai/book\n\n#solar #cardealership #leadgen #multilocation'],
    ['^loop-06-', 'STOP letting paid leads hit voicemail.\n\nOur AI phone agent answers every call and books the job. 100% Done-For-You.\n\n$497/month + talk time. Month to month. Keep your existing phone number.\n\nBook Your Discovery Call: aivoiceagency.ai/book\n\n#missedcalls #smallbusiness #homeservices #aiphoneagent'],
    ['aic', 'Late-night trip calls go to voicemail.\n\nAI Chauffeur answers every trip call, day and night.\n\n$497/month + talk time. Month to month. Keep your existing phone number.\n\nBook Your Discovery Call: aichauffeur.ai/book\n\n#limo #charterbus #fleet #blackcar'],
    ['ai100x', 'More ads mean more calls.\n\nAI phone rooms answer every one, set the appointment, and do a Live Transfer to your team.\n\n$497/month + talk time. Month to month.\n\nBook Your Discovery Call: aivoiceagency.ai/book\n\n#solar #cardealership #leadgen #multilocation'],
    ['', 'Missed calls cost you jobs.\n\nAVA answers every call and books the job. 100% Done-For-You.\n\n$497/month + talk time. Month to month. Keep your existing phone number.\n\nBook Your Discovery Call: aivoiceagency.ai/book\n\n#missedcalls #smallbusiness #homeservices #aiphoneagent']
  ],
  // Calls · 1-tap dialers. The recorded line is added from the hosting env (HQ_RECORDED_LINE), never from the repo.
  dialers: [
    { key: 'ava', label: 'AVA · AI Voice Agency + AI100X', line: '414-240-8930', tel: '+14142408930', note: 'Live phone agent. Call it and try to book a job.' },
    { key: 'aic', label: 'AI Chauffeur', line: '414-775-0019', tel: '+14147750019', note: 'Live phone agent for trips, charters and fleets.' }
  ],
  recordedNote: 'Recorded line. Callers hear a spoken notice first. Use it from the LeadConnector app for your own sales calls.',
  previews: [
    { label: 'AI Voice Agency · Your Call', sub: 'aivoiceagency.ai/your-call/', url: AVA + '/your-call/8CR6JWSC9P' },
    { label: 'AI Chauffeur · Trip Sheet', sub: 'aichauffeur.ai/trip/', url: AIC + '/trip/' },
    { label: 'AI100X · Your Plan', sub: 'ai100x.ai/your-plan/', url: X + '/your-plan/8CR6JWSC9P' }
  ],
  earCheck: { label: 'Calm vet ear check page', sub: 'The slow take, waiting on your yes', url: AVA + '/proposal/kewaskum-vet/audio-check/',
    title: 'Calm vet ear check', audio: [['/assets/audio/kewaskum-vet-call-calm.m4a', 'audio/mp4'], ['/assets/audio/kewaskum-vet-call-calm.mp3', 'audio/mpeg']] },
  // Builder · deal rooms and the three one-page overviews
  rooms: [
    { label: 'Kewaskum Vet', sub: 'aivoiceagency.ai', url: AVA + '/proposal/kewaskum-vet/', pdf: AVA + '/proposal/kewaskum-vet/kewaskum-vet-one-page-plan.pdf' },
    { label: 'Sunburst Ski Area', sub: 'aivoiceagency.ai/sunburst', url: AVA + '/sunburst', pdf: AVA + '/proposal/sunburst/sunburst-one-page-plan.pdf' },
    { label: 'Pinnacle', sub: 'aichauffeur.ai', url: AIC + '/proposal/pinnacle/', pdf: AIC + '/proposal/pinnacle/pinnacle-one-page-plan.pdf' },
    { label: 'LandJet', sub: 'aichauffeur.ai', url: AIC + '/proposal/landjet/', pdf: AIC + '/proposal/landjet/landjet-one-page-plan.pdf' },
    { label: 'Agency Partner', sub: 'aivoiceagency.ai', url: AVA + '/proposal/agency-partner/' },
    { label: 'Roger · turf and pavers', sub: 'aivoiceagency.ai/roger', url: AVA + '/roger' }
  ],
  pdfs: [
    { label: 'AI Voice Agency', url: AVA + '/ava-one-page-overview.pdf' },
    { label: 'AI Chauffeur', url: AIC + '/ai-chauffeur-one-page-overview.pdf' },
    { label: 'AI100X', url: X + '/ai100x-one-page-overview.pdf' }
  ],
  // Closer · the Day 1 billing law, word for word (Dec 16 2026)
  day1: [
    'Day 1 by card: One-Time Setup + $497 Month 1.',
    'Zero free minutes. Zero prepaid talk-time wallet.',
    'The card stays on file. Talk time bills after it is used, off the meter.',
    'Month to month. They keep their existing phone number.'
  ]
};
