/* AI100X preview · blueprint.js · built on Shane's "The Blueprint" mockup.
   Flow: describe the business (or pick a starter) -> three quick questions -> a blueprint draws
   on the page -> Save my game plan (private plan page) or Set up AI on my phones (Discovery Call).
   Free questions go to /api/ask (preview answers until the AI key is set). Lines typed after the
   plan is drawn are added to the plan as rules. Nothing here calls, texts or books anyone. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, RM ? 40 : ms); }); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* Trades. Sample call lines are scripted examples, shown as such. */
  var IND = [
    { room: true, k: /phone room|call cent|dialer|dialing|sales team|sales floor|setters?\b|outbound|campaign|seats?\b|speed to lead|new leads|follow up|pass calls|my team/i, n: 'phone room', sys: 'AI Phone Room', call: [['ai', 'Hi, this is the assistant for the team. You asked for a call about a quote on our website. Is now a good time?'], ['caller', 'Yes, I filled that out.'], ['ai', 'Thanks. Two quick questions, then I can connect you with a specialist who is on now.'], ['caller', 'Sure, go ahead.'], ['ai', 'Got it. Connecting you now, and I am sending them your answers so you do not repeat yourself.']] },
    { k: /limo|chauffeur|black car|livery|charter|party bus|sprinter/i, n: 'limo company', sys: 'Dispatch Desk', a: 'Answers every booking call in your company name, quotes trips from your rate rules, and takes airport and event pickups.', c: 'Calls back web and app quote requests from people who asked for a call.', h: 'Hands VIP and corporate callers straight to you or your dispatcher, with a short summary.', call: [['caller', 'Hi, I need a car from the airport Friday night.'], ['ai', 'Happy to set that up. Which airline, and about what time do you land?'], ['caller', 'Delta, around ten forty.'], ['ai', 'Got it. I have a sedan open Friday at ten forty. Want me to book it and text you the details?']] },
    { k: /roof|storm|siding|gutter|hail/i, n: 'roofing company', sys: 'Storm Line', a: 'Answers every storm and estimate call, day or night, and sorts emergencies from quotes.', c: 'Calls back ad and form leads who asked for a call, even on the busiest storm days.', h: 'Sends active leaks and insurance jobs to your on-call person with a short summary.', call: [['caller', 'We had hail last night and water is coming in.'], ['ai', 'Sorry about that, let us move fast. Is the leak active right now?'], ['caller', 'Yes, in the back bedroom.'], ['ai', 'I am flagging it urgent for the on-call crew. I have an inspection slot tomorrow at eight. Does that work?']] },
    { k: /hvac|heat|cool|air|furnace|plumb|drain|water heater|electric/i, n: 'home service company', sys: 'Service Desk', a: 'Answers every service call, books the visit, and asks what your techs need to know before they roll.', c: 'Calls back form and ad leads who asked for a call.', h: 'Sends no-heat and no-water emergencies to the on-call tech right away.', call: [['caller', 'My furnace stopped and it is freezing in here.'], ['ai', 'Let us get you warm. Is it making any noise, or completely off?'], ['caller', 'Completely off.'], ['ai', 'I can have a tech there this afternoon between one and three. Want me to book it and text you the details?']] },
    { k: /dent|clinic|medical|med spa|chiro|vet|ortho/i, n: 'practice', sys: 'Front Desk', a: 'Answers every new-patient call, handles the common questions, and books into your schedule.', c: 'Calls back web inquiries, during and after office hours.', h: 'Sends urgent calls and anything clinical to your team, never guessing.', call: [['caller', 'Do you take new patients? I chipped a tooth.'], ['ai', 'We do, and sorry about the tooth. Is it hurting right now?'], ['caller', 'A little.'], ['ai', 'I have an opening tomorrow at nine. Want me to book it and text you the new patient form?']] },
    { k: /law|attorney|legal|injury|firm/i, n: 'law firm', sys: 'Intake Line', a: 'Answers every new-case call, collects the facts your intake team asks for, and books the consult.', c: 'Calls back web inquiries from people who asked for a call.', h: 'Sends the strongest cases to an attorney right away, with the intake notes.', call: [['caller', 'I was in a car accident last week and think I need a lawyer.'], ['ai', 'I am sorry that happened. Are you okay, and did you see a doctor?'], ['caller', 'Yes, urgent care.'], ['ai', 'Thank you. I can set a consultation with an attorney tomorrow morning. Want me to book it?']] },
    { k: /restor|mold|fire|flood|water damage/i, n: 'restoration company', sys: 'Emergency Line', a: 'Answers every emergency call, any hour, and gets the details your crew needs.', c: 'Calls back ad and form leads, any hour.', h: 'Sends active water and fire jobs to the on-call crew lead with a summary.', call: [['caller', 'A pipe burst and the basement is flooding.'], ['ai', 'Let us move fast. Is the water shut off at the main?'], ['caller', 'Yes, just now.'], ['ai', 'Good. I am sending the on-call crew now and will text you their name and arrival window.']] }
  ];
  var GEN = { n: 'business', sys: 'AI Front Desk', a: 'Answers every call in your company name, handles the common questions, and books the next step.', c: 'Calls back form and ad leads who asked for a call.', h: 'Sends hot leads and anything unusual to you with a short summary.', call: [['caller', 'Hi, I saw your ad and had a question.'], ['ai', 'Glad you called. What can I help you with?'], ['caller', 'I wanted to get a quote.'], ['ai', 'I can help with that. Two quick details and I will book a time with the team.']] };
  var DAYCALL = [['caller', 'What do I have today?'], ['ai', 'Three meetings, two leads waiting on a reply, and one invoice past due. I drafted both replies for your OK.'], ['caller', 'Send the first one.'], ['ai', 'Sent. I will remind you about the invoice at two.']];
  var QB = [
    { q: 'How do new leads reach you right now?', o: ['Phone calls', 'Web forms', 'Paid ads', 'All of it'] },
    { q: 'What happens to a call after hours?', o: ['Voicemail', 'Answering service', 'It rings my cell', 'Nothing yet'] },
    { q: 'Where do you book the work?', o: ['A calendar', 'Booking software', 'Pen and paper', 'Not sure'] }
  ];
  var QR = [
    { q: 'How many people work your phones today?', o: ['Just me', '2 to 10', '11 to 50', 'More than 50'] },
    { q: 'Where do your leads come from?', o: ['Web forms', 'Paid ads', 'Lists that opted in', 'All of it'] },
    { q: 'What should a hot lead get?', o: ['A Live Transfer', 'A booked call', 'A text and a callback', 'Not sure yet'] }
  ];
  var QD = [
    { q: 'Where does your day get stuck?', o: ['Email', 'Calls and texts', 'Scheduling', 'Following up'] },
    { q: 'What runs your mail and calendar?', o: ['Google', 'Outlook', 'Both', 'Not sure'] },
    { q: 'How do you like to give orders?', o: ['Talk to it', 'Type it', 'Both', 'Show me first'] }
  ];

  var S = { ind: null, step: -1, ans: [], said: [], busy: false, mode: 'biz', plan: null, convo: [] };
  var Q = function () { return S.mode === 'day' ? QD : S.mode === 'room' ? QR : QB; };
  var lists = function () { return $$('[data-thread]'); };

  function push(who, html) {
    var m = '<div class="msg ' + who + '"><div>' + html + '</div></div>';
    lists().forEach(function (l) { l.insertAdjacentHTML('beforeend', m); l.scrollTop = l.scrollHeight; });
    document.body.classList.add('talking');
  }
  function chips(opts) {
    lists().forEach(function (l) {
      l.insertAdjacentHTML('beforeend', '<div class="qchips">' + opts.map(function (o) { return '<button type="button" class="qc">' + esc(o) + '</button>'; }).join('') + '</div>');
      l.scrollTop = l.scrollHeight;
    });
  }
  function clearChips() { $$('.qchips').forEach(function (c) { c.remove(); }); }
  function aiSay(html, note) {
    S.busy = true;
    push('ai', '<span class="dots"><i></i><i></i><i></i></span>');
    return wait(600).then(function () {
      lists().forEach(function (l) {
        var all = l.querySelectorAll('.msg.ai'), d = all[all.length - 1];
        if (d) d.firstElementChild.innerHTML = html + (note ? '<span class="msg-note">' + esc(note) + '</span>' : '');
        l.scrollTop = l.scrollHeight;
      });
      S.busy = false;
    });
  }
  function ask() { var q = Q()[S.step]; return aiSay('<b>' + (S.step + 1) + ' of 3.</b> ' + esc(q.q)).then(function () { chips(q.o); }); }

  /* Free questions go to the AI relay. Preview answers until the key is set. */
  function relay(text) {
    S.convo.push({ role: 'user', content: text.slice(0, 1200) });
    S.busy = true;
    push('ai', '<span class="dots"><i></i><i></i><i></i></span>');
    return fetch('/api/ask', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: S.convo.slice(-12) })
    }).then(function (r) { return r.json().catch(function () { return {}; }); })
      .catch(function () { return {}; })
      .then(function (j) {
        var reply = j.reply || 'The AI is resting. Call AVA at 414-240-8930 to hear it live.';
        S.convo.push({ role: 'assistant', content: reply });
        lists().forEach(function (l) {
          var all = l.querySelectorAll('.msg.ai'), d = all[all.length - 1];
          if (d) d.firstElementChild.innerHTML = esc(reply) + (j.mode === 'stub' ? '<span class="msg-note">Preview answer. The AI is not connected yet.</span>' : '');
          l.scrollTop = l.scrollHeight;
        });
        S.busy = false;
      });
  }
  var isQuestion = function (t) { return /\?\s*$/.test(t) || /^(what|how|can|does|do|is|are|why|who|will|should|could|where)\b/i.test(t); };

  function handle(text) {
    text = String(text || '').trim();
    if (!text || S.busy) return;
    clearChips(); push('me', esc(text)); S.said.push(text);
    if (S.step < 0) {
      if (isQuestion(text) && !/^i\b/i.test(text)) return relay(text);
      if (/my day|daily work|inbox|learn ai|teach me|chief of staff|personal/i.test(text)) S.mode = 'day';
      S.ind = IND.filter(function (i) { return i.k.test(text); })[0] || GEN;
      if (S.ind.room && S.mode !== 'day') S.mode = 'room';
      S.step = 0;
      var named = S.ind !== GEN && (!S.ind.room || /phone room|call cent/i.test(text));
      return aiSay(S.mode === 'day' ? 'Love it. Three quick questions and I will lay out your setup right here.' : (named ? 'Love it, a ' + esc(S.ind.n) + '. ' : 'Love it. ') + 'Think of it as a full phone team. Three quick questions and I will show you starting ideas.').then(ask);
    }
    if (S.step < 3) {
      S.ans[S.step] = text; S.step++;
      if (S.step < 3) return ask();
      S.step = 99;
      return aiSay(S.mode === 'day' ? 'That is all I need. Laying out your setup now.' : 'Got it. Here is how I would set that up for you.').then(planOut);
    }
    if (/price|cost|how much|charge|fee/i.test(text)) return relay(text);
    if (/human|person|real|talk to/i.test(text)) return aiSay('You bet. The Discovery Call is twenty minutes with real people on the team, and they get your build notes before the call.');
    if (isQuestion(text)) return relay(text);
    addRule(text);
    return aiSay('Yeah, I can take care of that. I am putting it in your build notes. What else would you love the phones doing?');
  }

  function buildPlan() {
    var i = S.ind, a = S.ans;
    if (S.mode === 'day') return { title: 'Your AI chief of staff', cards: [
      ['Morning brief', 'Every morning, one short read: what is due, who is waiting on you, and what can wait.'],
      ['Talk, it writes', /type/i.test(a[2] || '') ? 'Type one line and it turns it into the finished email, doc or plan.' : 'Say it out loud and it turns it into the finished email, doc or plan.'],
      ['Follow-ups', a[0] === 'Following up' ? 'It tracks every open loop and drafts the follow-up for your OK.' : 'It clears the ' + String(a[0] || 'busywork').toLowerCase() + ' pile and drafts replies for your OK.'],
      ['Your tools', a[1] && a[1] !== 'Not sure' ? 'Works inside your ' + a[1] + ' mail and calendar, the ones you already use.' : 'Works inside the mail and calendar you already use.'],
      ['You stay in charge', 'Nothing goes out, gets paid or gets deleted until you say yes.']
    ] };
    if (S.mode === 'room') return { title: 'AI Phone Room for your team', cards: [
      ['Answers', 'Answers every inbound call in your company name, asks your qualifying questions, and books or passes the call on.'],
      ['Speed to lead', 'When someone asks for a call on your form or ad, the AI calls them back instead of letting the lead sit.'],
      ['Dialer campaigns', (a[1] === 'Lists that opted in' || a[1] === 'All of it' ? 'Works your opted-in lead lists' : 'Works the lists of people who agreed to be called') + ' on a schedule, in each contact\'s local calling hours, with do-not-call lists checked first.'],
      ['Hot leads', /transfer/i.test(a[2] || '') ? 'Hot leads go straight to a person on your team, with a short summary on their screen.' : /booked/i.test(a[2] || '') ? 'Hot leads get a call booked with your team, and the details go to your CRM.' : 'Hot leads go to the right person on your team, with a short summary.'],
      ['Stop list', 'Anyone who says stop comes off every list right away, across calls, texts and your CRM.'],
      ['Every morning', 'You get a short report on every call, every Live Transfer and every booking' + (/11|50/.test(a[0] || '') ? ', by campaign and by seat.' : '.')]
    ] };
    return { title: i.sys + ' for your ' + i.n, cards: [
      ['Answers', i.a],
      ['Calls back', i.c],
      ['After hours', /voicemail|nothing/i.test(a[1] || '') ? 'No more voicemail after hours. It picks up every time, in your company name.' : 'Takes the after-hours calls so your team gets their nights back.'],
      ['Books', /software/i.test(a[2] || '') ? 'Books straight into your booking software. If it has a way in, we connect it.' : a[2] === 'Pen and paper' ? 'Puts every job on one simple calendar and texts the customer the details.' : 'Books into your calendar and texts the customer the details.'],
      ['Hands off', i.h + ' When it is not sure, it stops and asks a person.'],
      ['Every morning', 'You get a short summary of every call, every lead and every booking.']
    ] };
  }
  function planOut() {
    S.plan = buildPlan();
    var sec = $('#plan'); sec.hidden = false; $('#ptitle').textContent = S.plan.title;
    var ol = $('#stages'); ol.innerHTML = '';
    var call = S.mode === 'day' ? DAYCALL : (S.ind || GEN).call;
    sec.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    var k = 0;
    function next() {
      if (k >= S.plan.cards.length) { showSave(); return aiSay(S.mode === 'day' ? 'Your setup is below. Save it, or set it up on a Discovery Call.' : 'Your plan is below. Tap one to keep going, or type a rule like: send big accounts straight to me.').then(function () { chips(S.mode === 'room' ? ['Add a Live Transfer', 'What does it cost?', 'Talk to a person'] : ['Call my new leads too', 'What does it cost?', 'Talk to a person']); }); }
      var c = S.plan.cards[k];
      var extra = k === 0 ? '<div class="script" id="script"><span class="script-k">The call</span>' + call.map(function (l) { return '<p><b>' + (l[0] === 'ai' ? 'AI' : (S.mode === 'day' ? 'You' : S.mode === 'room' ? 'Lead' : 'Caller')) + '</b>' + esc(l[1]) + '</p>'; }).join('') + '</div>' : '';
      ol.insertAdjacentHTML('beforeend', '<li class="stage-step"><span class="n">' + (k + 1) + '</span><div class="box"><h3>' + esc(c[0]) + '</h3><ul' + (k === 1 ? ' id="rules"' : '') + '><li>' + esc(c[1]) + '</li></ul>' + extra + '</div></li>');
      k++;
      return wait(450).then(next);
    }
    return next();
  }
  function addRule(t) {
    if (S.plan) S.plan.cards.push(['Your rule', t]);
    var r = $('#rules');
    if (r) { r.insertAdjacentHTML('beforeend', '<li class="new"><b>Your rule:</b> ' + esc(t) + '</li>'); r.closest('.stage-step').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }); }
  }
  function planText() {
    var p = S.plan; if (!p) return '';
    return 'Here is the AI plan I built on ai100x.ai. Act as my AI operations advisor and help me put it to work.\n\n' + p.title + '\n' + p.cards.map(function (c) { return '- ' + c[0] + ': ' + c[1]; }).join('\n') + '\n\nMy answers: ' + S.ans.join(' / ');
  }

  /* ── SAVE MY GAME PLAN: /api/plan checks the form; preview stores nothing. ── */
  var saveNode = null;
  function showSave() {
    if (saveNode) return;
    var holder = document.createElement('div');
    holder.innerHTML = $('#save-tpl').innerHTML.replace(/\{box\}/g, 'plan');
    saveNode = holder.firstElementChild; saveNode.hidden = false;
    $('.save-slot').appendChild(saveNode);
    var form = saveNode.querySelector('.save-form'), open = saveNode.querySelector('.save-open'), done = saveNode.querySelector('.save-done');
    open.addEventListener('click', function () { open.hidden = true; form.hidden = false; form.querySelector('input[name=name]').focus(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var P = window.AI100X_PLAN, f = form.elements, btn = form.querySelector('[type=submit]');
      var pieces = P.pick(S.said.concat(S.mode === 'day' ? [] : [S.ind ? S.ind.n : '']));
      form.querySelectorAll('[data-err]').forEach(function (x) { x.textContent = ''; });
      btn.disabled = true;
      fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        name: f.name.value, email: f.email.value, phone: f.phone.value, consent: f.consent.checked,
        consentText: form.querySelector('.consent-text').textContent, website: f.website.value, pieces: pieces, questions: S.said.slice(0, 8)
      }) }).then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (j) {
          btn.disabled = false;
          if (!j.ok) {
            var errs = j.errors || { contact: j.error || 'Could not save right now. Call AVA at 414-240-8930.' };
            Object.keys(errs).forEach(function (k) { var x = form.querySelector('[data-err="' + k + '"]'); if (x) x.textContent = errs[k]; });
            return;
          }
          var plan = { v: 1, name: f.name.value.trim().split(/\s+/)[0] || '', title: S.plan.title, cards: S.plan.cards.slice(0, 10), pieces: pieces, questions: S.said.slice(0, 8), made: new Date().toISOString().slice(0, 10) };
          var code = P.encode(plan);
          try { localStorage.setItem(P.KEY, code); } catch (err) {}
          form.hidden = true; done.hidden = false; done.textContent = '';
          var p = document.createElement('p'); p.textContent = 'Your game plan is saved. It has its own private page.'; done.appendChild(p);
          var a = document.createElement('a'); a.className = 'btn btn-pri'; a.textContent = 'Open my plan page'; a.href = '/next/portal/#p=' + code; a.setAttribute('data-event', 'plan_open_portal'); done.appendChild(a);
          if (j.mode !== 'live') { var n = document.createElement('span'); n.className = 'msg-note'; n.textContent = 'Preview: nothing was sent or stored. Your details stay in this browser.'; done.appendChild(n); }
        })
        .catch(function () { btn.disabled = false; form.querySelector('[data-err="contact"]').textContent = 'Could not save right now. Call AVA at 414-240-8930.'; });
    });
  }

  window.AI100X_SAY = function (t) { handle(t); };

  /* ── TALK: live voice stays off until a copy agent and a token relay exist (cost needs Shane's yes). ── */
  var VOICE = { tokenUrl: null };
  $$('[data-mic]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!VOICE.tokenUrl) { push('me', '<span class="muted">(tapped talk)</span>'); aiSay('Talking out loud is coming soon. For now, type here, or call AVA at 414-240-8930 to talk to the AI on the phone.'); }
    });
  });

  /* ── WIRING ── */
  document.addEventListener('click', function (e) {
    var qc = e.target.closest('.qc'); if (qc) { handle(qc.textContent); return; }
    var st = e.target.closest('.starter'); if (st) { handle(st.getAttribute('data-say')); $('#hero-box').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }); return; }
    if (e.target.closest('#playg')) { var ps = $$('#script p'), i = 0; (function lit() { if (i < ps.length) { ps[i++].classList.add('lit'); setTimeout(lit, RM ? 0 : 900); } })(); return; }
    var cp = e.target.closest('[data-copy]');
    if (cp) {
      var t = planText(), box = $('#copybox');
      var show = function () { box.hidden = false; box.value = t; box.focus(); box.select(); cp.textContent = 'Select and copy the text below'; };
      try { navigator.clipboard.writeText(t).then(function () { cp.textContent = 'Copied. Paste it into your AI'; }, show); } catch (_) { show(); }
      return;
    }
    if (e.target.closest('[data-setup]')) { var d = $('#sheet'); if (d && !d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); } return; }
    if (e.target.closest('[data-close]')) { var d2 = $('#sheet'); if (d2) d2.close ? d2.close() : d2.removeAttribute('open'); return; }
  });
  $$('form[data-form]').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); var i = f.querySelector('textarea,input'); var v = i.value; i.value = ''; handle(v); });
  });
  $$('form[data-form] textarea').forEach(function (t) {
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); t.form.requestSubmit ? t.form.requestSubmit() : t.form.dispatchEvent(new Event('submit')); } });
  });

  /* Typing placeholder, as in the mockup */
  var ph = $('[data-typer]');
  if (ph && !RM) {
    var lines = ['I run a 20-seat phone room and want new leads called.', 'I run a call center and want calls passed to my closers.', 'I run an HVAC company and miss calls after hours.'];
    var li = 0, ci = 0, del = false;
    setInterval(function () {
      if (document.activeElement === ph || ph.value) return;
      var L = lines[li];
      if (!del) { ci++; if (ci > L.length + 20) del = true; } else { ci -= 2; if (ci <= 0) { del = false; ci = 0; li = (li + 1) % lines.length; } }
      ph.placeholder = L.slice(0, Math.min(ci, L.length));
    }, 55);
  }

  /* Bottom chat and the "Ask the AI" bubble: show once the ask box has scrolled up and away.
     On phones they step aside while a section's buttons or the call flow are on screen. */
  var dock = $('#dock'), hero = $('#hero-box');
  if (dock && hero && 'IntersectionObserver' in window) {
    var heroIn = true, actsIn = 0, phone = matchMedia('(max-width:767px)');
    var upd = function () {
      var past = !heroIn && hero.getBoundingClientRect().top < 0, clear = !(phone.matches && actsIn > 0);
      document.body.classList.toggle('past-hero', past && clear);
      /* Phones: the chat never sits over the page. It folds into the "Ask AI100X" pill
         past the hero and opens only when the pill is tapped. */
      dock.classList.toggle('show', document.body.classList.contains('talking') && past && clear && !phone.matches);
      if (phone.matches && !past) document.body.classList.remove('dock-open');
    };
    var lastY = window.scrollY;
    window.addEventListener('scroll', function () {
      if (phone.matches && document.body.classList.contains('dock-open') && document.activeElement !== $('#ask-dock') && Math.abs(window.scrollY - lastY) > 120) {
        document.body.classList.remove('dock-open');
      }
      if (!document.body.classList.contains('dock-open')) lastY = window.scrollY;
    }, { passive: true });
    phone.addEventListener && phone.addEventListener('change', upd);
    new IntersectionObserver(function (es) { heroIn = es[0].isIntersecting; upd(); }).observe(hero);
    var ao = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting !== !!x.target._in) { actsIn += x.isIntersecting ? 1 : -1; x.target._in = x.isIntersecting; } }); upd(); });
    $$('.acts, #example').forEach(function (el) { ao.observe(el); });
    var pc = $('.price');
    if (pc) new IntersectionObserver(function (es) { document.body.classList.toggle('at-price', es[0].isIntersecting); }).observe(pc);
  }
})();
