/* AI100X Action Box demo: five flows (solar joined Dec 23 2026). Runs in the page only: no network, no storage, no real accounts.
   /preview-future-of-ai/ loads this same file. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var app = $('ab-app'), q = $('ab-q'), go = $('ab-go'), card = $('ab-card'), alertBox = $('ab-alert'),
      tip = $('ab-tip'), live = $('ab-live'), nowLine = $('ab-now');
  var chips = [].slice.call(document.querySelectorAll('.ab-chip'));
  var steps = [].slice.call(document.querySelectorAll('.ab-steps li'));
  var CODE = '849201', LIMIT = 1000;
  var LABELS = ['Command Received + PAN Blocker', 'Quick Text Code', 'Itemized Total Readback + Confirm YES', 'Executed for Business Software', 'SMS Receipt Sent'];

  /* made-up shops, people and prices */
  var FLOWS = {
    vet: {
      name: 'Vet Clinic Order', shop: 'Harbor Vet & Pet Care', who: 'Alex · House Account •••• 4821',
      say: 'Put two bags of adult kibble and the joint chew refill on my account.',
      title: 'Your clinic cart', id: 'HV-2041',
      run: ['Code Matched', 'Order Split & Queued for Software', 'Tokenized Account Authorized', 'Text & Order Link Sent'],
      next: 'Show Vet’s OK'
    },
    walk: {
      name: 'Dog-Walk Dispatch', shop: 'Lakeshore Pet Walkers', who: 'Jordan · Saved Card •••• 4242',
      say: 'Send a walker for Buster tomorrow morning. Thirty minutes. Use my saved card.',
      title: 'Your dispatch ticket', id: 'LW-3307',
      run: ['Code Matched', 'Ticket Formatted for Your Software', 'Saved Card Authorized', 'Request Sent to Walker'],
      next: 'Show Walker’s OK'
    },
    corp: {
      name: 'Corporate Reorder', shop: 'Northwoods Supply Co.', who: 'Midwest HVAC · Corporate Net-30 Account •••• 1094',
      say: 'Reorder our monthly shop supplies on the company account.',
      title: 'Your reorder', id: 'NS-5120',
      run: ['Code Matched', 'Buyer Limit Checked', 'Purchase Order Formatted for Your Software', 'Net-30 Account Posted'],
      next: 'Show Next Status'
    },
    app: {
      name: 'Job Application', shop: 'Commercial Fleet Account Application', who: 'New applicant',
      say: 'Open a fleet account for Example Mechanical. Two shops, twelve trucks, Milwaukee area. Taylor is the contact. Bill us monthly.',
      title: 'Your application', id: 'FA-0088',
      run: ['Code Matched', 'Every Field Checked', 'Packet Formatted for Your Software', 'Sent to a Person for Review'],
      next: 'Show Next Status'
    }
  };
  FLOWS.solar = {
    name: 'Solar Lead to Sat Appointment', shop: 'Example Solar Co.', who: 'Homeowner · Asked for a call on your form',
    say: 'I checked the box for a call. I want a quote on solar and a battery for my home.',
    title: 'Your appointment', id: 'ES-3150',
    run: ['Permission to Call Checked', 'Territory & Utility Bill Logged', 'Calendar Slot Held', 'Pre-Appointment Note Sent to Rep'],
    next: 'Show Rep’s OK'
  };
  var HOME = [['Interest', 'Solar + battery'], ['Territory', 'Scottsdale · in your area'], ['Utility Bill', 'About $240 a month'], ['Home', 'Owns it · Roof 6 years old']];
  var HELP = 'Pick one of the five examples above to watch it build. ' + 'They use made-up accounts, and your words change nothing. Have a question about your business? Ask it in the big box at the top of this page.';
  var FIELDS = [['Company', 'Example Mechanical'], ['Locations / Vehicles', '2 shops · 12 trucks'], ['Primary Contact', 'Taylor'], ['Billing Mode', 'Monthly invoice'], ['Service Area', 'Milwaukee area']];
  var ONLY = 'Example only. No order, booking, message or payment sent.';
  var S = null, token = 0;

  function money(c) { return '$' + (c / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function el(tag, attrs) {
    var n = document.createElement(tag), i, k;
    for (k in (attrs || {})) {
      if (k === 'on') n.addEventListener('click', attrs.on);
      else if (k === 'text') n.textContent = attrs.text;
      else if (attrs[k] === true) n.setAttribute(k, '');
      else if (attrs[k] !== false && attrs[k] != null) n.setAttribute(k, attrs[k]);
    }
    for (i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) n.appendChild(x); });
      else n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return n;
  }
  function btn(label, ev, fn, cls, more) {
    var a = { type: 'button', 'class': cls || 'ab-btn', 'data-event': ev, on: fn, text: label };
    for (var k in (more || {})) a[k] = more[k];
    return el('button', a);
  }
  function wait(ms, fn) { var t = token; setTimeout(function () { if (t === token) fn(); }, ms); }
  function say(t) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 40); }

  /* ---- card number blocker: runs on every keystroke, paste and dictation ---- */
  var WORDS = { zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
  function looksLikeCard(v) {
    var s = String(v);
    if (s.normalize) s = s.normalize('NFKC');
    s = s.replace(/[\u200B-\u200F\u2060\uFEFF]/g, '');
    s = s.toLowerCase().replace(/\b(zero|oh|one|two|three|four|five|six|seven|eight|nine)\b/g, function (w) { return WORDS[w]; });
    return /\d(?:[\s\-\u2010-\u2015._\/,]{0,3}\d){12,}/.test(s);
  }
  function guard() {
    if (!looksLikeCard(q.value)) return false;
    q.value = '';
    tip.hidden = true;
    alertBox.hidden = false;
    alertBox.textContent = 'Card numbers are never typed here — your order uses the account or card you already saved';
    return true;
  }

  /* ---- match a typed line to one of the five demos ----
     Only a clear match plays one (Dec 24 2026): the line has to name the thing that example is about. "Send a plumber" is not a dog walk and
     "Send a solar tech" is not a solar quote. Anything else shows the five examples to pick from. */
  function match(v) {
    var s = v.toLowerCase();
    if (/\b(dose|dosage|how much .*give|side effects?|is it safe|symptoms?|diagnos\w*)\b/.test(s)) return 'advice';
    /* solar: a homeowner who wants a quote or a call. A repair visit, a cleaning or a bare battery is something else. */
    if (/\b(solar|photovoltaic|pv system)\b/.test(s) && /\b(quote|call|appointment|interested|consult\w*|go solar|bill)\b/.test(s) && !/\b(tech|technician|repair|fix|broken|clean\w*|service|crew|leads?|agents?|compan(y|ies)|how|why|what|who)\b/.test(s)) return 'solar';
    /* a question about the business is for the Ask box at the top of the page. It never builds an example order. */
    if (/^\W*(how|what|why|who|when|where|which|do|does|did|is|are|can|could|will|would|should)\b/.test(s) && !/\b(my account|for me|send (a|someone|my)|(can|could) (i|you) (get|have|re-?order|send|bring))\b/.test(s)) return '';
    if (/\b(kibble|chews?|(dog|cat|pet) food|vet (order|refill)|(pet|dog|cat)('s)? (refills?|prescriptions?|meds?|medicine))\b/.test(s)) return 'vet';
    if (/\b(open|start|apply for|application for|need|want|get)\b.{0,16}\b(fleet|business|company|commercial|new) account\b|\b(fleet|account) application\b/.test(s)) return 'app';
    if (/\bdog[- ]?walk\w*\b|\bwalker\b|\bwalk\b.{0,24}\b(dogs?|pup(py)?|pet|buster)\b/.test(s)) return 'walk';
    if (/\bre-?order\b|\brestock\b|\b(shop|monthly|office) supplies\b|\bnet-?30\b|\b(air filters|nitrile gloves|drain tablets)\b/.test(s)) return 'corp';
    return '';
  }

  function setStep(n, doneAll) {
    alertBox.hidden = true;
    steps.forEach(function (li, i) {
      var s = doneAll || i + 1 < n ? 'done' : (i + 1 === n ? 'now' : '');
      li.setAttribute('data-s', s);
      li.querySelector('.n').textContent = s === 'done' ? '✓' : String(i + 1);
      if (s === 'now') li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    nowLine.textContent = '';
    if (n) nowLine.appendChild(el('span', { text: 'Step ' + n + ' · ' }));
    nowLine.appendChild(document.createTextNode(n ? LABELS[n - 1] : 'Five steps. One clear yes.'));
    app.setAttribute('data-step', n);
  }
  function show(nodes, focus) {
    card.classList.remove('in');
    card.textContent = '';
    nodes.forEach(function (n) { if (n) card.appendChild(n); });
    void card.offsetWidth;
    card.classList.add('in');
    if (focus) {
      var h = card.querySelector('h2');
      if (h) h.focus({ preventScroll: true });
      keepInView();
    }
  }
  /* the orders sit under the Ask box: go to their own top, never the page's */
  function toTop() {
    var t = $('order-flows'), bar = document.querySelector('.ab-top');
    window.scrollTo(0, t ? Math.max(0, t.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0)) : 0);
  }
  function keepInView() {
    requestAnimationFrame(function () {
      var r = card.getBoundingClientRect(), vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      if (r.bottom > vh) window.scrollBy(0, Math.ceil(r.bottom - vh + 10));
      else if (r.top < 90 && window.scrollY > 0) toTop();
    });
  }
  function head(title, sub) {
    return el('div', { 'class': 'ab-ch' },
      el('div', null, el('h2', { tabindex: '-1', text: title }), sub ? el('p', { text: sub }) : null),
      btn('Restart', 'demo_restart_actionbox', reset, 'ab-over'));
  }

  /* ---- idle ---- */
  function idle() {
    show([
      el('div', { 'class': 'ab-ch' }, el('div', null, el('h2', { tabindex: '-1', text: 'One sentence in. One order out.' }), el('p', { text: 'An example of what your own box could do.' }))),
      el('div', { 'class': 'ab-idle' },
        el('p', { 'class': 'ab-say', text: '“Two bags of kibble and the chew refill on my account.”' }),
        el('div', { 'class': 'out' }, el('span', { text: '2 Adult Kibble Bags' }), el('span', { text: '$116.00' }), el('span', { text: 'Joint Chew Refill' }), el('span', { text: 'Waits for the vet' }), el('span', { text: 'Your yes' }), el('span', { text: 'Always needed' }))),
      el('div', { 'class': 'ab-acts' }, btn('Watch the Vet Clinic Order', 'demo_start_actionbox', function () { start('vet'); }))
    ]);
  }
  function reset() {
    token++; S = null; q.value = ''; alertBox.hidden = true; tip.hidden = true;
    app.setAttribute('data-run', '0');
    chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
    setStep(0); idle(); toTop();
    say('Pick an order to begin.');
    if (matchMedia('(min-width:1024px)').matches) q.focus({ preventScroll: true }); else card.querySelector('h2').focus({ preventScroll: true });
  }

  /* ---- step 1 ---- */
  function start(key, typed) {
    token++;
    var f = FLOWS[key];
    S = { key: key, f: f, step: 1, typed: typed || '', busy: false, qty: key === 'corp' ? [4, 6, 2] : [2], slot: 0, changed: false, consent: false, filled: false };
    alertBox.hidden = true; tip.hidden = true; q.value = '';
    if (document.activeElement === q) q.blur();
    app.setAttribute('data-run', '1');
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-flow') === key)); });
    setStep(1);
    show([head(f.name, f.shop), only(), bubble(), el('p', { 'class': 'ab-note', text: 'Reading the request. Checking for card numbers.' })], true);
    say('Step one. Command received.');
    wait(1100, verify);
  }
  function only() { return el('p', { 'class': 'ab-note ab-ex', text: ONLY }); }
  function bubble() {
    return el('p', { 'class': 'ab-say' },
      el('small', { text: S.typed ? 'You typed · example shown: ' + S.f.name : 'Example command' }), S.typed || S.f.say);
  }

  function desk(n) { n.className += ' ab-desk'; return n; }

  /* ---- step 2 ---- */
  function verify(bad) {
    S.step = 2; S.busy = false; setStep(2);
    /* one box for the code. A phone can offer the code from a real text here (one-time-code). */
    var code = el('input', { 'class': 'lv-code', id: 'ab-code', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '[0-9]*', 'aria-describedby': 'ab-code-msg' });
    var msg = el('p', { 'class': 'ab-msg', id: 'ab-code-msg', hidden: true, role: 'status' });
    var ok = btn('Fill In the Example Code', 'demo_code_actionbox', function () { code.value = CODE; look(); });
    function look() {
      code.value = code.value.replace(/\D/g, '').slice(0, 6);
      if (S.busy || code.value.length < 6) { msg.hidden = true; return; }
      if (code.value !== CODE) { msg.textContent = 'That one is a little off. The example code is ' + CODE + '.'; msg.className = 'ab-msg warn'; msg.hidden = false; return; }
      S.busy = true; ok.disabled = true; code.readOnly = true; code.setAttribute('data-r', 'ok');
      msg.textContent = 'Code Matched'; msg.className = 'ab-msg ok'; msg.hidden = false; say('Code matched. All set.');
      wait(900, readback);
    }
    code.addEventListener('input', look);
    show([
      head('Check your phone for a quick code', S.f.shop), bubble(),
      el('p', { 'class': 'ab-note', text: 'On a real order, we text a quick code to your phone first.' }),
      el('label', { 'class': 'lv-codelab', 'for': 'ab-code', text: 'Your 6-digit code (example: ' + CODE + ')' }), code, msg,
      el('div', { 'class': 'ab-acts' }, ok)
    ], true);
  }

  /* ---- step 3 ---- */
  var CORP = [['Air Filters', 8400], ['Nitrile Gloves', 1800], ['Drain Tablets', 2250]];
  var DAYS = [['Thu 4:00 PM', true], ['Fri 10:00 AM', false], ['Sat 11:00 AM', true]];
  function slots() { return S.key === 'solar' ? DAYS : SLOTS; }
  var SLOTS = [['8:30 AM', true], ['10:00 AM', false], ['11:30 AM', true]];
  function total() {
    if (S.key === 'vet') return S.qty[0] * 5800;
    if (S.key === 'corp') return CORP.reduce(function (t, r, i) { return t + r[1] * S.qty[i]; }, 0);
    return S.key === 'solar' ? 0 : 3200;
  }
  function stepper(i, name, refresh) {
    var out = el('output', { text: String(S.qty[i]), 'aria-label': name + ' quantity' });
    var less = btn('−', 'demo_qty_actionbox', function () { change(-1); }, '', { 'aria-label': 'One less: ' + name });
    var more = btn('+', 'demo_qty_actionbox', function () { change(1); }, '', { 'aria-label': 'One more: ' + name });
    function lim() { less.disabled = S.qty[i] <= 1; more.disabled = S.qty[i] >= 12; }
    function change(d) {
      if (S.busy) return;
      S.qty[i] = Math.max(1, Math.min(12, S.qty[i] + d));
      out.textContent = String(S.qty[i]); S.changed = true; lim(); refresh();
    }
    less.removeAttribute('class'); more.removeAttribute('class'); lim();
    return el('div', { 'class': 'ab-qty' }, less, out, more);
  }
  function line(name, st, cls, price, qty) {
    return el('li', null, el('div', null, el('span', { 'class': 'nm', text: name }), el('span', { 'class': 'st ' + (cls || ''), text: st })),
      el('div', { 'class': 'rt' }, qty, price));
  }
  function readback() {
    S.step = 3; S.busy = false; setStep(3);
    var body = [], msg = el('p', { 'class': 'ab-msg warn', hidden: true, role: 'status' }), tot = el('span');
    var yes = btn('', 'demo_confirm_actionbox', confirm);
    var no = btn('No, Place Nothing', 'demo_cancel_actionbox', cancel, 'ab-2nd');
    var prices = [];
    function refresh() {
      var t = total(), over = S.key === 'corp' && t > LIMIT * 100;
      if (S.key === 'vet') {
        prices[0].textContent = money(t);
        tot.textContent = money(t) + ' now';
        yes.textContent = 'Confirm & Place Order (' + money(t) + ' Now · $64.00 Pending Vet OK)';
      } else if (S.key === 'corp') {
        CORP.forEach(function (r, i) { prices[i].textContent = money(r[1] * S.qty[i]); });
        tot.textContent = money(t);
        yes.textContent = 'Confirm & Place Order (' + money(t) + ' Net-30)';
      } else if (S.key === 'walk') {
        tot.textContent = money(t);
        yes.textContent = 'Confirm & Send Request (' + SLOTS[S.slot][0] + ' · ' + money(t) + ')';
      } else if (S.key === 'solar') {
        yes.textContent = 'Confirm & Set Appointment (' + DAYS[S.slot][0] + ')';
      } else {
        yes.textContent = 'Confirm & Submit Application';
      }
      yes.disabled = over || (S.key === 'app' && !(S.consent && S.filled));
      msg.hidden = !(over || S.changed);
      msg.textContent = over ? 'Over this buyer’s $1,000.00 limit. A manager must approve it.' :
        (S.key === 'walk' || S.key === 'solar' ? 'Time changed. Confirm the new time.' : 'Order changed. Confirm the new total.');
    }
    function slotRow() {
      var row = el('div', { 'class': 'ab-slots', role: 'group', 'aria-label': 'Pick a time' });
      slots().forEach(function (s, i) {
        row.appendChild(el('button', { type: 'button', 'data-event': 'demo_slot_actionbox', 'aria-pressed': String(i === S.slot), disabled: !s[1], on: function () {
          if (S.busy || i === S.slot) return;
          S.slot = i; S.changed = true;
          [].forEach.call(row.children, function (b, n) { b.setAttribute('aria-pressed', String(n === i)); });
          refresh();
        } }, s[0], el('small', { text: s[1] ? 'Open' : 'Taken' })));
      });
      return row;
    }
    if (S.key === 'vet') {
      prices[0] = el('span', { 'class': 'pr' });
      body = [el('ul', { 'class': 'ab-items' },
        line('Adult Kibble Bags', '$58.00 each · Ready Today', '', prices[0], stepper(0, 'Adult Kibble Bags', refresh)),
        line('1x Joint Chew Refill', 'Queued for Veterinarian Approval — Charged Only After Doctor OK', 'w', el('span', { 'class': 'pr', text: '$64.00' }))),
        el('p', { 'class': 'ab-total' }, el('span', { text: 'Example cart total' }), tot)];
    } else if (S.key === 'corp') {
      body = [el('ul', { 'class': 'ab-items' }, CORP.map(function (r, i) {
        prices[i] = el('span', { 'class': 'pr' });
        return line(r[0], money(r[1]) + ' each', '', prices[i], stepper(i, r[0], refresh));
      })), el('p', { 'class': 'ab-total' }, el('span', { text: 'Example order total · PO MH-1094-27' }), tot)];
    } else if (S.key === 'walk') {
      body = [el('ul', { 'class': 'ab-items' },
        line('30-Minute Dog Walk · Buster', 'Tomorrow morning', '', el('span', { 'class': 'pr', text: '$32.00' })),
        line('Address on file', 'Side gate · Pickup OK on file', '', el('span', { 'class': 'ab-tag ok', text: 'Checked' }))),
        slotRow(), el('p', { 'class': 'ab-total' }, el('span', { text: 'Example cart total' }), tot)];
    } else if (S.key === 'solar') {
      var info = el('dl', { 'class': 'ab-form' });
      HOME.forEach(function (r) { info.appendChild(el('div', { 'class': 'f' }, el('dt', { text: r[0] }), el('dd', { text: r[1] }))); });
      body = [info, slotRow()];
    } else {
      var dl = el('dl', { 'class': 'ab-form' });
      FIELDS.forEach(function (r) { dl.appendChild(el('div', null, el('dt', { text: r[0] }), el('dd', { text: '' }))); });
      dl.appendChild(el('div', null, el('dt', { text: 'Terms Consent' }), el('dd', { text: 'Needs your tap' })));
      var box = el('input', { type: 'checkbox', id: 'ab-consent' });
      box.addEventListener('change', function () {
        S.consent = box.checked;
        dl.lastChild.className = box.checked ? 'f' : '';
        dl.lastChild.lastChild.textContent = box.checked ? 'Agreed' : 'Needs your tap';
        refresh();
      });
      FIELDS.forEach(function (r, i) {
        wait(300 * (i + 1), function () {
          dl.children[i].className = 'f'; dl.children[i].lastChild.textContent = r[1];
          if (i === FIELDS.length - 1) { S.filled = true; refresh(); say('Five fields filled. Your consent is still needed.'); }
        });
      });
      body = [dl, el('label', { 'class': 'ab-check', 'for': 'ab-consent' }, box, el('span', { text: 'I read this and agree to the example terms.' }))];
    }
    refresh();
    show([
      head(S.f.title, S.f.shop), desk(bubble()),
      el('p', { 'class': 'ab-acct' }, el('span', { text: S.f.who }), el('em', { text: '✓ All set' }))
    ].concat(body, [msg, el('div', { 'class': 'ab-acts ab-two' }, yes, no)]), true);
    say('Step three. Check every line, then say yes.');
  }
  function cancel() {
    if (S.busy) return;
    token++; S.step = 0;
    show([head('Nothing was placed', S.f.shop), el('p', { 'class': 'ab-msg ok', text: 'You said no, so it stopped. $0.00 charged.' }),
      el('div', { 'class': 'ab-acts' }, btn('Go Back to the Order', 'demo_back_actionbox', function () { token++; S.consent = false; S.filled = false; readback(); }), btn('Watch Another Order', 'demo_another_actionbox', reset, 'ab-2nd'))], true);
  }

  /* ---- step 4: one yes, one order ---- */
  function confirm() {
    if (S.busy || S.step !== 3) return;
    S.busy = true; S.step = 4; setStep(4);
    var ul = el('ul', { 'class': 'ab-run' });
    S.f.run.forEach(function (r) { ul.appendChild(el('li', null, el('i', { 'aria-hidden': 'true', text: '' }), el('span', { text: r }))); });
    show([head('You said yes. Here it goes.', S.f.shop), ul, el('p', { 'class': 'ab-note' }, el('b', { text: 'Formatted for your software. ' }), 'One yes makes one order, even on a double tap.')], true);
    say('Step four. Running the example order.');
    S.f.run.forEach(function (r, i) {
      wait(620 * (i + 1), function () { ul.children[i].className = 'd'; ul.children[i].firstChild.textContent = '✓'; });
    });
    wait(620 * S.f.run.length + 900, receipt);
  }

  /* ---- step 5 ---- */
  function receipt() {
    S.step = 5; S.busy = false; setStep(5, true);
    var t = money(total()), k = S.key, slot = slots()[S.slot][0], id = S.f.id, text, stat, after;
    if (k === 'vet') {
      text = 'Order ' + id + ' is in. ' + S.qty[0] + ' Adult Kibble Bag' + (S.qty[0] > 1 ? 's' : '') + ', ' + t + ', ready today. Joint Chew Refill: sent to your vet for approval. $64.00 only after the doctor says OK.';
      stat = [['Adult Kibble · ' + t, 'Ready today', 'ok'], ['Joint Chew Refill · $64.00', 'Sent to your vet for approval', 'wait']];
      after = [1, 'Doctor said OK · Refill ready'];
    } else if (k === 'walk') {
      text = 'Request ' + id + ' sent. 30-minute walk for Buster, tomorrow ' + slot + ', ' + t + '. We text you when a walker accepts.';
      stat = [['Walk · ' + slot + ' · ' + t, 'Request sent', 'wait']];
      after = [0, 'Walker accepted · Dispatched'];
    } else if (k === 'corp') {
      text = 'Order ' + id + ' is in. 3 items, ' + t + ', on Net-30. PO MH-1094-27. We text you when the warehouse accepts it.';
      stat = [['PO MH-1094-27 · ' + t, 'Sent to warehouse', 'wait']];
      after = [0, 'Warehouse accepted · Packing'];
    } else if (k === 'solar') {
      text = 'You are set for ' + slot + '. Your rep will look at your roof and your panel. Please have a recent utility bill handy.';
      stat = [['Solar + battery visit · ' + slot, 'Set', 'ok'], ['Rep pre-appointment note', 'Sent to your rep', 'wait']];
      after = [1, 'Rep confirmed · Ready to go'];
    } else {
      text = 'Application ' + id + ' is in. A person reviews it next.';
      stat = [['Fleet application', 'Waiting for review', 'wait']];
      after = [0, 'A person is reviewing it'];
    }
    var ul = el('ul', { 'class': 'ab-stat', 'aria-label': 'Order status' });
    stat.forEach(function (r) { ul.appendChild(el('li', null, el('span', { text: r[0] }), el('span', { 'class': 'ab-tag ' + r[2], text: r[1] }))); });
    var next = btn(S.f.next, 'demo_status_actionbox', function () {
      var tag = ul.children[after[0]].lastChild;
      tag.textContent = after[1]; tag.className = 'ab-tag ok'; next.disabled = true; say(after[1]);
    }, 'ab-2nd');
    var pack = null;
    if (k === 'app') {
      pack = el('dl', { 'class': 'ab-pack', 'aria-label': 'Intake packet' });
      FIELDS.concat([['Terms Consent', 'Agreed']]).forEach(function (r) { pack.appendChild(el('dt', { text: r[0] })); pack.appendChild(el('dd', { text: r[1] })); });
    }
    if (k === 'solar') {
      pack = el('dl', { 'class': 'ab-pack', 'aria-label': 'Note for the rep' });
      HOME.concat([['Set for', slot], ['Charged', '$0.00']]).forEach(function (r) { pack.appendChild(el('dt', { text: r[0] })); pack.appendChild(el('dd', { text: r[1] })); });
    }
    show([
      head(k === 'app' ? 'Application sent' : k === 'solar' ? 'Appointment set' : (k === 'walk' ? 'Request sent' : 'Order placed'), S.f.shop), only(),
      el('p', { 'class': 'ab-sms' }, el('small', { text: 'Example text message' }), S.f.shop.replace('Commercial Fleet Account Application', 'Fleet Accounts') + ': ' + text),
      pack, ul,
      el('div', { 'class': 'ab-acts' }, el('div', { 'class': 'ab-pair' }, next, btn('Watch Another Order', 'demo_another_actionbox', reset, 'ab-2nd')),
        el('a', { 'class': 'ab-btn', href: 'https://ai100x.ai/book/', 'data-event': 'book_click_actionbox', text: 'Book Your 20-Minute Discovery Call' }))
    ], true);
    say('Step five. Example receipt shown. ' + ONLY);
  }

  /* ---- wiring ---- */
  function run() {
    if (guard()) return;
    var v = q.value.trim();
    alertBox.hidden = true;
    if (!v) { tip.textContent = HELP; tip.hidden = false; q.focus(); return; }
    var k = match(v);
    if (k === 'advice') { tip.textContent = 'That one is for your vet. This box takes orders and gives no medical advice.'; tip.hidden = false; return; }
    if (!k) { if (S) reset(); tip.textContent = HELP; tip.hidden = false; return; }
    start(k, v);
  }
  q.addEventListener('input', sync);
  q.addEventListener('input', function () { if (!guard() && q.value) { alertBox.hidden = true; tip.hidden = true; } });
  q.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); run(); } });
  go.addEventListener('click', run);
  chips.forEach(function (c) { c.addEventListener('click', function () { start(c.getAttribute('data-flow')); }); });
  setStep(0); idle();
  function sync() { go.disabled = !q.value.trim(); }
  setInterval(sync, 300);                     /* the demo clears the box by itself after a run */

  /* the hints: painted over the empty box, gone at the first tap, never put in it. Dec 25 2026 (Override 8): they point at the
     examples and the Ask box. None has the visitor play a shop's customer. */
  var g = $('fx-g'), gt = g.firstChild, L = ['Tap an example below.', 'Watch each step run.', 'Have a question? Ask up top.'], li = 0, ci = 0, hold = 26, off = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function stop() { off = true; g.hidden = true; q.classList.remove('is-ghost'); }
  q.addEventListener('focus', stop); q.addEventListener('pointerdown', stop);
  setInterval(function () {
    if (off || document.hidden) return;
    if (q.value) { g.hidden = true; q.classList.remove('is-ghost'); return; }
    if (hold > 0) { hold--; return; }
    g.hidden = false; q.classList.add('is-ghost');
    if (ci < L[li].length) { ci++; gt.textContent = L[li].slice(0, ci); if (ci === L[li].length) hold = 28; }
    else { ci = 0; li = (li + 1) % L.length; gt.textContent = ''; hold = 4; }
  }, 60);
})();
