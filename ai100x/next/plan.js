/* AI100X preview · shared game-plan logic for the ask page and the portal page.
   A plan holds NO contact details: first name, the pieces picked, the questions asked, the date.
   It travels in the portal link (#p=...) and in this browser's storage, never on a server. */
(function () {
  'use strict';
  var PIECES = {
    answer:   { name: 'Answer', what: 'AVA answers every call in your business name, day or night, gets the details and books the job.', route: ['Call answered', 'Job booked on your calendar', 'Text to the caller', 'Text and email to you'], lands: 'Your calendar, your CRM, your phone.' },
    speed:    { name: 'Speed to lead', what: 'People who fill out your website form and ask for a call get a call back from AVA while they still remember you.', route: ['Form filled, call requested', 'AVA calls back', 'Job booked', 'Lead and notes to your CRM'], lands: 'Only calls people who asked for a call.' },
    follow:   { name: 'Follow-up', what: 'Leads who did not book get a short run of texts and emails, each with a different way back to you.', route: ['No booking', 'Follow-up texts and emails', 'Reply or book', 'You get the reply'], lands: 'Every text carries a way to opt out.' },
    dialer:   { name: 'Dialer campaigns', what: 'AVA calls your own list of people who gave written consent, checked against do-not-call lists first, in their local calling hours.', route: ['Consent list loaded', 'Lists checked', 'AVA calls in local hours', 'Results to your CRM'], lands: 'No card payments on these calls.' },
    dispatch: { name: 'Dispatch', what: 'For limo and black car: AVA takes the whole trip and sends the trip sheet to dispatch. Runs on AI Chauffeur.', route: ['Trip called in', 'Trip details taken', 'Trip sheet to dispatch', 'Text and email to the rider'], lands: 'Dispatch confirms the driver.' },
    see:      { name: 'See it all', what: 'One page shows every call, every booking and every follow-up, so you see what came in while you were working.', route: ['Calls logged', 'Bookings listed', 'Follow-ups tracked', 'Your weekly view'], lands: 'Your private page.' }
  };
  var RULES = [
    ['dispatch', /limo|chauffeur|black car|livery|charter|airport|nemt|transport/i],
    ['speed', /lead|form|speed|website|ads?\b|call ?back/i],
    ['follow', /follow|text|remind|no.?show|didn.?t book/i],
    ['dialer', /dial|campaign|outbound|list|reactivat/i]
  ];
  function pick(questions) {
    var all = questions.join(' '), out = ['answer'];
    RULES.forEach(function (r) { if (r[1].test(all)) out.push(r[0]); });
    out.push('see');
    return out;
  }
  function encode(plan) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(plan)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(s) {
    try {
      s = s.replace(/-/g, '+').replace(/_/g, '/');
      var p = JSON.parse(decodeURIComponent(escape(atob(s))));
      if (!p || p.v !== 1 || !Array.isArray(p.pieces)) return null;
      p.pieces = p.pieces.filter(function (k) { return PIECES[k]; });
      p.questions = (p.questions || []).filter(function (q) { return typeof q === 'string'; }).slice(0, 8);
      p.name = typeof p.name === 'string' ? p.name.slice(0, 40) : '';
      p.title = typeof p.title === 'string' ? p.title.slice(0, 80) : '';
      p.cards = Array.isArray(p.cards) ? p.cards.filter(function (c) { return Array.isArray(c) && typeof c[0] === 'string' && typeof c[1] === 'string'; }).slice(0, 10).map(function (c) { return [c[0].slice(0, 60), c[1].slice(0, 400)]; }) : [];
      return p;
    } catch (e) { return null; }
  }
  window.AI100X_PLAN = { PIECES: PIECES, pick: pick, encode: encode, decode: decode, KEY: 'ai100x_plan' };
})();
