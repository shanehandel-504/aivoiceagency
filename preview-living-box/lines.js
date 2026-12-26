/* lines.js · the moving lines for the living Ask box, by brand and by page. Preview only, Dec 24 2026.
   Words: the 8:45 AM bank with the round-2 replacements folded in, plus eight helpful lines so every page has 52 or more.
   h = how to use the box and what we do. s = selling, one or two in every ten. No price, no income promise and no clock line in any of them.
   Dec 25 2026 (Override 8): every line speaks as our company to a business owner. No line has the visitor play a shop’s customer. */
window.livingLines = (function () {
  'use strict';
  var USE = [
    'This box answers questions about our company. Type one, then push Ask.',
    'Ask me what I do when two people call at once.',
    'Not sure where to start? Push a question below.',
    'Want to hear me on your phone? Push Call and I\u2019ll pick up.',
    'Push Talk Live to brainstorm how our shared AI brain stops missed calls and helps your business capture more work.',
    'Want to meet the team? Push Book and pick a time.',
    'Tell me what kind of company you run. I\u2019ll tell you how I\u2019d help.',
    'Ask me a hard one. Go ahead.',
    'See a word here you don\u2019t know? Type it, and I\u2019ll explain it.',
    'Tell me the call you hate answering. I\u2019ll tell you what I\u2019d do with it.',
    'Got a wild idea for your phones? Type it. Let\u2019s work on it.',
    'Ask me one thing, then ask me the next. I\u2019ll keep up.',
    'I\u2019m the AI on this website. Ask me how our phone agents work.',
    'No menus. No digging. Just ask me.',
    'Ask me what your team sees after a call.',
    'Ask me what you need to get started. It\u2019s a short list.',
    'Ask me who does the setup. Our team does.',
    'Ask me which calls I pass to a person.',
    'Two questions at once? Fine. Type them both.',
    'Typos are fine. I\u2019ll get it.',
    'Ask me how you turn it on and off.',
    'Ask me what happens when a caller changes their mind.'
  ];
  var MORE = 'Want more help with the calls you already get? Book a Discovery Call.';
  var B = {
    ava: {
      h: ['Ask how we use your rules to help book a visit.', 'Ask how we handle calls when your office is closed.', 'What should happen when a caller needs urgent help?',
        'Before I connect a caller, I can give your team a 10-second heads-up.', 'Your tech can\u2019t grab it? I take the caller right back.', 'Ask how we handle calls that come in together.',
        'I check your calendar and book the next open time.', 'I check the address on the map, so your truck stays in your area.', 'After each call, I text your team who called and what they need.',
        'Every call is saved. You can play it or read it.', 'You keep the phone number you have now.', 'You pick when I answer: every call, only when you\u2019re busy, or just nights.',
        'I answer in your company\u2019s name.', 'We test me with practice calls before your first real one.', 'Someone just wants your hours? I\u2019ve got that one too.',
        'Upset caller? I stay calm and get them to the right person.', 'Slow day or storm day, I answer the same way.'],
      s: ['Want to close more of the calls you already get? Push Book and let\u2019s plan it.', MORE, 'You do the work. I get the phone. Push Book and we\u2019ll set it up.',
        'Like how I answer here? Put me on your website too. Push Book.', 'Want me on your phones? Let\u2019s map it in 20 minutes. Push Book.', 'Your next caller is about to ring. Let\u2019s get me ready. Push Book.',
        'Got 20 minutes? Let\u2019s plan your phones together. Push Book.', 'Tell us your busiest hour, and we\u2019ll build around it. Push Book.'],
      home: ['Three buttons up top: call me, talk to me here, or book a time.', 'Scroll up and play an example call. Hear what your phone can sound like.', 'Ask me about any part of this page. I\u2019ll walk you through it.',
        'Plumber? Vet? Roofer? Tell me, and I\u2019ll talk about your calls.', 'Ask me what I do when a caller wants a real person.'],
      trade: ['This page is about how I answer the phone for a plumbing shop.', 'A caller has a slow drip? I book the visit during the call.', 'A caller has no hot water at 2 AM? I get the address first.',
        'Ask me how I tell a real emergency from a small leak.', 'Hands full? Push the mic and just talk.'],
      city: ['I can answer for your shop in this town. Ask me how.', 'Ask me how I check that an address is in your area.', 'Ask me about a busy storm day in Milwaukee.', 'Tell me your trade. I\u2019ll talk about your kind of call.', 'Ask me what your on-call person gets from me.'],
      tool: ['Got your number? Ask me what I\u2019d do about it.', 'Type your own numbers up top. Then ask me about them.', 'Ask me which calls to hand me first.', 'Ask me how I back up your phone person.', 'Not sure what to type in the calculator? Ask me.'],
      solar: ['This page is about how I answer solar and battery calls.', 'Ask me what I ask a homeowner before your closer calls.', 'Got a homeowner whose installer closed? Ask me what I\u2019d do.', 'Ask me how I hand a ready buyer to your closer.', 'Ask me who I call back, and who I don\u2019t.'],
      pricing: ['This page has the one price card. Ask me what any part means.', 'Talk time works like your electric meter. Ask me how.', 'Ask me what\u2019s included. I\u2019ll walk you through it.', 'Setup is one time, and you see it in writing before you start.', 'It\u2019s month to month. Ask me how that works.']
    },
    aic: {
      h: ['I answer your phone, quote your rate and book the ride.', 'Ask how we handle calls when your office is closed.', 'Pickup, drop-off, time, riders, bags. I get it all, then I quote it.', 'Ask how your own trip rates would work.',
        'Your rate sheet is the boss. I quote right from it.', 'Ask how we handle your busy reservation line.', 'After each call, your team gets the trip sheet by text.', 'Rider needs your dispatcher right now? I run a Live Transfer.',
        'Car already on the road? I send that caller to your dispatcher.', 'See what a trip request could look like for your dispatcher.', 'You keep the phone number you have now.', 'I answer in your fleet\u2019s name.',
        'You pick when I answer: every call, only when you\u2019re busy, or just nights.', 'Airport, wedding, night out. I know what to ask for each one.', 'A regular rider calls? I can use the notes you approve.',
        'Our founder ran a 25-car fleet for 14 years. That\u2019s who built me.', 'We test me with practice calls before your first real rider.'],
      s: ['Want to book more of the rides that already call you? Push Book.', MORE, 'You run the cars. I get the phone. Push Book and we\u2019ll set it up.', 'Like how I answer here? Put me on your website too. Push Book.',
        'Want me on your phones? Let\u2019s map it in 20 minutes. Push Book.', 'Your next rider is about to call. Let\u2019s get me ready. Push Book.', 'Got 20 minutes? Let\u2019s plan your phones together. Push Book.', 'Bring your rate sheet, and we\u2019ll plan your setup with you. Push Book.'],
      home: ['Three buttons up top: call me, talk to me here, or book a time.', 'Ask me about any part of this page. I\u2019ll walk you through it.', 'Limo, charter bus or tow truck? Tell me, and I\u2019ll talk about your calls.', 'Ask me how I quote an airport run.', 'Ask me what your team gets after each call.'],
      trade: ['This page is about how I answer the phone for a limo company.', 'A rider wants a midnight airport pickup? I quote it and book it.', 'Ask me how I handle extra stops.', 'A caller wants two buses for a wedding? I get the whole plan.', 'On the road? Push the mic and just talk.'],
      pricing: ['This page has the one price card. Ask me what any part means.', 'Talk time works like your electric meter. Ask me how.', 'Ask me what\u2019s included. I\u2019ll walk you through it.', 'Setup is one time, and you see it in writing before you start.', 'It\u2019s month to month. Ask me how that works.']
    },
    ai100x: {
      h: ['I answer every location, each one in its own name.', 'I send each caller to the closest open location.', 'What should happen when one location is full?', 'Ask how we handle a lead who asks for a call.', 'I only call people who asked for a call.',
        'Ask how we handle calls that come in together.', 'No press 1. No press 2. People just say what they need.', 'Up to 10 phone agents share one brain. Teach it once.', 'Big buyer on the line? I run a Live Transfer to your closer.',
        'I can give your manager a 10-second heads-up first.', 'I say up front that I\u2019m AI. Then I get to work.', 'Every store keeps its own phone number.', 'After each call, your team gets the notes by text.', 'Your managers can play back any call.',
        'I book right onto each location\u2019s calendar.', 'We test me with practice calls before your first real one.', 'Ask how we handle calls when your stores are closed.'],
      s: ['Want to close more of the leads you already have? Push Book.', MORE, 'You run the stores. I get the phones. Push Book and we\u2019ll set it up.', 'Like how I answer here? Put me on your website too. Push Book.',
        'More than one location? Let\u2019s map them all in 20 minutes. Push Book.', 'Your next lead is about to fill out a form. Let\u2019s get me ready. Push Book.', 'Got 20 minutes? Let\u2019s plan your phones together. Push Book.', 'Bring your store list, and we\u2019ll plan your setup with you. Push Book.'],
      home: ['Three buttons up top: call me, talk to me here, or book a time.', 'Ask me about any part of this page. I\u2019ll walk you through it.', 'Two stores or fifty? Tell me, and I\u2019ll show you how I\u2019d cover them.', 'Ask me what your managers can see.', 'Ask me how I pick the right location for a caller.'],
      callback: ['This page is about how I call a new lead back in about 5 seconds.', 'They check the box and ask for a call. Then I call.', 'Try the calculator here with your own numbers.', 'Ask me what I say first on that call.', 'I set the time, or I run a Live Transfer to your rep.'],
      foa: ['This box is what the page is about. Go ahead, type in it.', 'One box that knows our whole company. You\u2019re looking at it.', 'I learn your company first. Then I answer your customers.', 'Picture me on your site at midnight, helping a customer.', 'Watch an example order run below. Then ask me how yours would work.'],
      solar: ['I call a new solar lead back in about 5 seconds, when they ask for a call.', 'Ask me what I ask a homeowner before your closer calls.', 'Ask me what I leave for your closer to talk about.', 'Try the calculator here with your own numbers.', 'I set the time, or I run a Live Transfer to your closer.']
    }
  };
  var BOOK = ['Pick a day, then pick a time. That\u2019s all this page needs.', 'It\u2019s a 20-minute call, and our team calls you.', 'Question before you pick? Type it here.', 'Ask me what to bring. Rough numbers are fine.', 'Take your time. I stay right here while you pick.'];
  function bank(brand, page) {
    var b = B[brand] || B.ava, own = page === 'book' ? BOOK : b[page] || b.home, out = [];
    own.forEach(function (t, i) { out.push({ id: page + i, t: t, own: 1 }); });
    b.h.forEach(function (t, i) { out.push({ id: 'h' + i, t: t }); });
    USE.forEach(function (t, i) { out.push({ id: 'u' + i, t: t }); });
    b.s.forEach(function (t, i) { out.push({ id: 's' + i, t: t, sell: 1 }); });
    return out;
  }
  return { bank: bank, brands: Object.keys(B), pages: function (b) { return Object.keys(B[b]).filter(function (k) { return k !== 'h' && k !== 's'; }).concat('book'); } };
})();
