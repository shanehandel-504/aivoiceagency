// Page Clean v14 (Dec 22 2026, Shane's BOX-018 and BOX-021): the live text pages in the clean three-band closer.
// Recorded call, three short bubbles, a closed transcript pill, the 3-Move Setup Game Plan, the price and one booking bar.
// Zero map or address boxes, zero links to other sites, zero video tags. The shells come from /preview-clean/ word for word.
// Every value from a call is escaped or set as JSON. Text goes in by one split pass over the shell, never by a replace string.
// ?view=email is returned untouched. If anything here fails, the page is built again from the recording alone, and only then
// does the older page go out, so a caller always gets a page.
// Dec 22 overnight brief: the second bubble says what really happened on this call: the booked time, the quote, the after-call record,
// the topics the agent covered in its own words, or the call's real length. Nothing is guessed.
// Built by tools/sms-pages/build-v14.mjs: __SITE__, __CORE__, __AICF__ and __SHELLS__ are filled in there.
const SITE = '__SITE__';
const CORE = __CORE__;
__AICF__
const SHELLS = __SHELLS__;

const incoming = String(($input.first().json || {}).page || '');
const hook = (() => { try { return $(SITE === 'aic' ? 'Trip Webhook' : 'Call Webhook').first().json || {}; } catch (e) { return {}; } })();
const query = hook.query || {};
if (String(query.view || '').toLowerCase() === 'email') return [{ json: { page: incoming } }];
const row = (() => { try { return $(SITE === 'aic' ? 'Lookup Trip' : 'Lookup Call').first().json || {}; } catch (e) { return {}; } })();
const BRAND = SITE === 'aic' ? 'aic' : (String(query.brand || '').toLowerCase() === 'ai100x' ? 'ai100x' : 'ava');
const HOST = { ava: 'https://aivoiceagency.ai', aic: 'https://aichauffeur.ai', ai100x: 'https://ai100x.ai' }[BRAND];
const NAME = { ava: 'AI Voice Agency', aic: 'AI Chauffeur', ai100x: 'AI100X' }[BRAND];

const esc = (x) => String(x == null ? '' : x).split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split('"').join('&quot;');
const inJson = (o) => JSON.stringify(o).split('<').join('\\u003c').split('>').join('\\u003e').split('\u2028').join('\\u2028').split('\u2029').join('\\u2029');
const parse = (s, d) => { if (s && typeof s === 'object') return s; try { const v = JSON.parse(String(s || '')); return v == null ? d : v; } catch (e) { return d; } };
const str = (v) => (typeof v === 'string' || typeof v === 'number') ? String(v).trim() : '';

// ---- private details: this page opens from a texted link, so numbers and emails are hidden wherever they are said ----
const PUBLIC = ['4147750019', '4142408930', '3502205305'];
const HID = '(•••) •••-';
const DW = '(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple)';
const NUMS = /(?<!\d)(?:\+?1[\s.\-]?)?\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4}(?!\d)|(?<!\d)\d{7,11}(?!\d)|(?<!\d)\d{3}(?:[ .\-]+\d{1,4}){2,6}(?!\d)|(?<!\d)\d(?:[\s,.\-]+\d){6,10}(?!\d)|(?<![\d$])\d{3}[\s.\-]\d{4}(?!\d)/g;
const SPOKEN = new RegExp('\\b' + DW + '(?:[\\s,.\\-]+(?:' + DW + '|\\d{1,4})\\b){3,13}', 'gi');
const MAILS = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g;
const MAILWORDS = /(?:[\w\-]+ (?:dot|underscore|dash) )*[\w\-]+ at [\w\-]+(?: dot [a-z]{2,12})+\b/gi;
// a voice note in square brackets, like [curious], is a stage direction and never shows
const TAGS = /\s*\[[^\[\]]{1,60}\]/g;
// a house number shows only in See Trip Details, behind the caller's own link. Everywhere else the street stays and the number is dots.
const WAY = "(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Blvd|Boulevard|Way|Ct|Court|Pl|Place|Pkwy|Parkway|Cir|Circle|Ter|Terrace|Trl|Trail|Pike|Sq|Square|Loop|Run|Path)\\b";
const DIR = '(?:(?:N|S|E|W|NE|NW|SE|SW|North|South|East|West)\\.?\\s+)?', NAMED = DIR + "(?:(?:[A-Z][\\w'.]*|\\d+(?:st|nd|rd|th))\\s+){1,4}" + WAY, ROUTE = DIR + '(?:Highway|Hwy|County\\s+Road|State\\s+Road|Route)\\s+[A-Z0-9]';
const NW = '(?:[Zz]ero|[Oo]h|[Oo]ne|[Tt]wo|[Tt]hree|[Ff]our|[Ff]ive|[Ss]ix|[Ss]even|[Ee]ight|[Nn]ine|[Tt]en|[Ee]leven|[Tt]welve|[A-Za-z]{3,5}teen|[Tt]wenty|[Tt]hirty|[Ff]orty|[Ff]ifty|[Ss]ixty|[Ss]eventy|[Ee]ighty|[Nn]inety|[Hh]undred|[Tt]housand)';
const HOUSE = new RegExp('(?<![\\d$.,:/-])\\d{1,6}[A-Za-z]?(?=\\s+(?:' + NAMED + '|' + ROUTE + '))', 'g'), HOUSEWORDS = new RegExp('\\b' + NW + '(?:[\\s-]+' + NW + '){1,6}(?=\\s+(?:' + NAMED + '|' + ROUTE + '))', 'g');
const noHouse = (t) => t.replace(HOUSE, '•••').replace(HOUSEWORDS, '•••');
const hide = (t, whole) => { const v = mask(String(t == null ? '' : t).replace(TAGS, ' ')); return whole === true ? v : noHouse(v); };   // only a plain true keeps the number, never a list position
const mask = (t) => t
  .replace(MAILS, (m) => m.slice(0, Math.min(2, m.indexOf('@'))) + '•••@' + m.slice(m.indexOf('@') + 1))
  .replace(MAILWORDS, '(email hidden)')
  .replace(NUMS, (m) => { const d = m.replace(/\D/g, ''); if (PUBLIC.indexOf(d.slice(-10)) >= 0) return m; if (d.length < 7 || d.length > 11) return m; return d.length >= 10 ? HID + d.slice(-4) : '•••-' + d.slice(-4); })
  .replace(SPOKEN, (m) => {
    let n = 0, words = 0; m.split(/[\s,.\-]+/).forEach((w) => { if (/^\d+$/.test(w)) n += w.length; else if (/^(double|triple)$/i.test(w)) { words++; n += /^d/i.test(w) ? 1 : 2; } else if (w) { n++; words++; } });
    if (n < 7 || words < 3) return m;
    const tail = /[\s,.\-]+$/.exec(m); return '(number hidden)' + (tail ? tail[0] : '');
  });

// ---- a summary or a field never shows an internal tool name or a per-minute price ----
const NOPE = new RegExp('\\b(?:' + ['Gemini', 'Carbon', 'Neon', 'Claude', 'Opus', 'Fable', 'Duet', 'Conductor', 'Codex', 'Grok'].join('|') + ')\\b');
const NOPE_I = new RegExp(['chatgpt', 'perplexity', 'retell', 'tell-1', 'n8n', 'gohighlevel', 'highlevel', 'doppler', 'vercel', 'higgsfield', 'hyperframes', 'onetake', 'openmotion', 'anthropic', 'openai', 'git worktree', 'system prompt', 'prompt engineering'].join('|'), 'i');
const CENTS = /(?:\d+(?:\.\d+)?\s*(?:¢|cents?\b)|\$0?\.\d{2,3})(?:\s*(?:\/|per|a|each)\s*(?:min|minute))?|(?:\/|per )min(?:ute)?\b/i;
const field = (v, whole) => { const s = hide(str(v), whole).replace(/\s+/g, ' ').trim(); return !s || NOPE.test(s) || NOPE_I.test(s) || CENTS.test(s) ? '' : s.slice(0, 600); };

// ---- what really happened on the call ----
const wc = (v) => { const t = String(v || '').trim(); return t ? t.split(/\s+/).length : 0; };
const up = (v) => v.charAt(0).toUpperCase() + v.slice(1);
const listOf = (L) => L.length < 2 ? (L[0] || '') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];
// the after-call record speaks about "the caller". This page speaks to the caller.
const toYou = (v) => v.replace(/\b[Tt]he caller's\b/g, 'your').replace(/\b[Tt]he caller was\b/g, 'you were').replace(/\b[Tt]he caller is\b/g, 'you are').replace(/\b[Tt]he caller has\b/g, 'you have').replace(/\b[Tt]he caller\b/g, 'you')
  .replace(/\btheir\b/g, 'your').replace(/\bthey\b/g, 'you').replace(/\bthem\b/g, 'you');
const THIRD = /\b(?:he|she|his|hers|her|him)\b/i;
const sayAsked = (v) => {
  if (!v || THIRD.test(v)) return '';
  const m = /^(?:The caller|Caller|[A-Z][a-z]+)(?:, [^,]{1,40},)? (?:asked|inquired|enquired) about (.{4,})$/.exec(v); if (m) return up(toYou(m[1]));
  return /^The caller\b/.test(v) ? up(toYou(v)) : v;
};
const sayDid = (v, agent) => {
  if (!v || THIRD.test(v) || v.indexOf(agent + ' ') !== 0) return '';
  return up(toYou(v.slice(agent.length + 1)));
};
// [words on the page, what the agent said, what the caller asked]. A topic counts only when the agent spoke about it after the caller did.
const TOPICS = [
  ['price', /\$\s?\d{3}|\bfour (?:hundred (?:and )?)?ninety[- ]seven\b|\bmonth[- ]to[- ]month\b|\btalk time\b|\ba month\b/i, /\b(?:price|pricing|costs?|how much|charges?|fees?|monthly|a month)\b/i],
  SITE === 'aic' ? ['rate quotes', /\brate sheets?\b|\bquot(?:e|es|ed|ing)\b/i, /\b(?:quot(?:e|es|ing)|rates?|rate sheets?)\b/i] : ['booking', /\b(?:calendars?|appointments?|book(?:s|ed|ing)?|open times?|schedul(?:e|es|ing))\b/i, /\b(?:calendars?|appointments?|book(?:s|ed|ing)?|schedul(?:e|es|ing))\b/i],
  SITE === 'aic' ? ['reservations', /\breservations?\b|\bbook(?:s|ed|ing)? (?:the |your |a )?(?:rides?|trips?|runs?)\b/i, /\b(?:reservations?|book(?:s|ing)?)\b/i] : ['your locations', /\b(?:locations?|branch(?:es)?|offices|clinics|shops|stores)\b/i, /\b(?:locations?|branch(?:es)?|offices|clinics|shops|stores)\b/i],
  ['Live Transfer', /\btransfer(?:s|red|ring)?\b|\bput (?:you|them|callers?|the caller) through\b/i, /\b(?:transfer(?:s|red|ring)?|real person|human|talk to (?:me|us|someone|my team))\b/i],
  ['your phone number', /\b(?:keep|existing|same|current|own)\b[^.?!]{0,24}\bnumbers?\b|\bforward(?:s|ing)?\b[^.?!]{0,20}\b(?:calls?|line|number)\b/i, /\b(?:my|our|same|existing|current|own|new)\b[^.?!]{0,18}\bnumbers?\b|\bforward/i],
  ['your software', SITE === 'aic' ? /\b(?:limo\s+anywhere|book\s+rides\s+online|fast\s?trak|limo\s?express|moovs|livery\s+coach|(?:reservation|dispatch)[a-z ]{0,14} software)\b/i : /\b(?:google\s+calendar|service\s?titan|jobber|house\s?call\s+pro|hub\s?spot|your software)\b/i, SITE === 'aic' ? /\b(?:limo\s+anywhere|book\s+rides\s+online|fast\s?trak|limo\s?express|moovs|livery\s+coach|software)\b/i : /\b(?:google\s+calendar|service\s?titan|jobber|house\s?call\s+pro|hub\s?spot|software)\b/i],
  ['after-hours calls', /\bafter[- ]hours\b|\bovernight\b|\bmissed calls?\b|\boverflow\b|\bat night\b/i, /\bafter[- ]hours\b|\bnights?\b|\bweekends?\b|\bmiss(?:ed|ing)?\b[^.?!]{0,12}\bcalls?\b|\boverflow\b/i],
  ['languages', /\b(?:spanish|languages?|bilingual)\b/i, /\b(?:spanish|languages?|bilingual)\b/i]
];
const outcome = (turns, secs, room) => {
  const first = turns.findIndex((t) => t[0] === 'c'); if (turns.some((t) => t[0] === 'o')) return '';   // a Live Transfer has its own line
  if (first >= 0) {
    const agentAfter = (i, re) => turns.some((t, k) => k > i && t[0] === 'a' && re.test(t[1]));   // an answer comes after its question, never before
    const told = TOPICS.filter((t) => agentAfter(first, t[1])), asked = told.filter((t) => turns.some((x, i) => x[0] === 'c' && t[2].test(x[1]) && agentAfter(i, t[1]))), use = (asked.length ? asked : told).map((t) => t[0]);
    for (let n = Math.min(3, use.length); n > 0; n--) { const v = (asked.length ? 'Answered your questions on ' : 'Went over ') + listOf(use.slice(0, n)) + (asked.length ? '' : ' with you'); if (wc(v) <= room) return v; }
  }
  return turns.length && secs >= 1 ? 'Answered your ' + CORE.mmss(Math.round(secs)) + ' call and saved every word' : '';
};

// ---- the whole call record, read once ----
const read = (full) => {
  const tj = full ? parse(row.ticket_json, {}) : {}, trip = tj.trip && typeof tj.trip === 'object' ? tj.trip : {}, q = tj.quote && typeof tj.quote === 'object' ? tj.quote : {};
  const code = String((hook.params || {}).code || (hook.params || {}).id || row.code || row.intake_ref || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  const a = Number(row.call_start_ms), b = Number(row.call_end_ms), secs = a > 0 && b > a && b - a < 7200000 ? Math.round((b - a) / 100) / 10 : 0;
  const rec = /^https:\/\/[A-Za-z0-9.\-]+\/[^\s"'<>]+$/.test(str(row.recording_url)) ? str(row.recording_url) : '';
  const raw = full ? parse(row.transcript_json, []) : [];
  const turns = (Array.isArray(raw) ? raw : []).map((t) => {
    if (!t) return null; const who = Array.isArray(t) ? t[0] : t.role, what = Array.isArray(t) ? t[1] : t.content;
    const w = who === 'user' || who === 'c' ? 'c' : who === 'transfer_target' || who === 'o' ? 'o' : who === 'agent' || who === 'a' ? 'a' : ''; const v = hide(what).replace(/\s+/g, ' ').trim();
    return w && v ? [w, v] : null;
  }).filter(Boolean);
  const pick = (k) => { const v = tj[k] != null && tj[k] !== '' ? tj[k] : row[k]; return v; };
  const S = pick('summary') && typeof pick('summary') === 'object' ? pick('summary') : {}, summary = {};
  ['asked', 'happened', 'next'].forEach((k) => { const v = field(S[k]); if (v) summary[k] = v; });
  const agentName = BRAND === 'aic' ? 'AI Chauffeur' : 'AVA';
  if (summary.asked) { const v = sayAsked(summary.asked); if (v) summary.asked = v; else delete summary.asked; }
  const text = typeof pick('summary') === 'string' ? field(pick('summary')) : '';

  const D = { intent: 'call', brand: BRAND, code: code, first: '', agent: BRAND === 'ai100x' ? 'AVA (AI100X Multi-Location Phone Room)' : agentName, transcript: turns, duration_s: secs };
  const who = str(tj.caller_first_name || tj.caller_name || row.caller_first_name || row.first_name).split(/\s+/)[0] || '';
  if (/^[A-Za-z\u00C0-\u024F'\-]{2,20}$/.test(who) && !/^(unknown|caller|guest|test|none|null|undefined|not|the|a|an|mr|mrs|ms|dr|there|wireless|anonymous|private)$/i.test(who)) D.first = who;

  // trip rows (AI Chauffeur only): real values, plain dates, and never a contact row
  const rows = []; let note = '';
  if (BRAND === 'aic') {
    const zero = (v, whole) => { const s = field(v, whole); return CORE.bad(s) || /^(0|not given|not stated|none given|no)$/i.test(s) ? '' : s; };
    const ctx = AICF.ctxOf(str(row.tz) || 'America/Chicago', a > 0 ? a : undefined);
    const html = full ? String(row.html || '') : '', cell = {};
    if (!tj.trip) {   // a sheet stored in the first layout: its label and value cells, allowed labels only
      const plainText = (x) => x.replace(/<[^>]*>/g, ' ').split('&nbsp;').join(' ').split('&#39;').join("'").split('&quot;').join('"').split('&lt;').join('<').split('&gt;').join('>').split('&amp;').join('&').replace(/\s+/g, ' ').trim();
      const re = /<td[^>]*>\s*(Trip|Pickup|Drop-off|Dropoff|Airport|To|Date|Time|Passengers|Bags|Vehicle|Flight|Miles|Quote|Trip total|Total)\s*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/gi;
      for (let m = re.exec(html), n = 0; m && n < 40; m = re.exec(html), n++) { const k = m[1].toLowerCase(), v = zero(plainText(m[2]), true); if (v && !cell[k]) cell[k] = v; }
    }
    // call_facts: both places, the riders and the price the rate tool ran, saved by the newer after-call flow. Older rows do not carry it.
    const cf = tj.call_facts && typeof tj.call_facts === 'object' && !Array.isArray(tj.call_facts) ? tj.call_facts : {}, pair = !!(zero(cf.from) && zero(cf.to));
    const from = pair ? zero(cf.from, true) : zero(trip.pickup || trip.airport, true) || cell.pickup || cell.airport || zero(cf.from, true), to = pair ? zero(cf.to, true) : zero(trip.dest || trip.dropoff, true) || cell['drop-off'] || cell.dropoff || cell.to || zero(cf.to, true);
    const ran = /^\$[\d,]+(?:\.\d\d)?$/.test(str(cf.total)) && cf.quoted === true ? str(cf.total) : '', shortOf = pair ? zero(cf.short).split(/\s*(?:->|\u2192)\s*/) : [];
    const spoken = Number(q.total) > 0 && (!q.status || q.status === 'OK') ? '$' + Number(q.total).toLocaleString('en-US') : (cell.quote || cell['trip total'] || cell.total || '');
    const total = spoken || ran;
    const miles = Number(q.miles) > 0 ? String(Math.round(Number(q.miles) * 10) / 10) : (cell.miles || '');
    const add = (l, v) => { if (v) rows.push([l, v]); };
    if (from || to || total || ['date', 'time', 'vehicle', 'flight'].filter((k) => zero(trip[k])).length > 1) {
      add(!pair && from && (trip.airport && !trip.pickup || !trip.pickup && !cell.pickup && cell.airport) ? 'Airport' : 'Pickup', from); add('Drop-off', to);
      add('Date', zero(trip.date) ? AICF.date(zero(trip.date), ctx) : cell.date); add('Time', zero(trip.time) ? AICF.time(zero(trip.time)) : cell.time);
      add('Passengers', zero(trip.pax) || cell.passengers || zero(Number(cf.pax) > 0 ? cf.pax : '')); add('Bags', zero(trip.bags) || cell.bags); add('Vehicle', zero(trip.vehicle || q.vehicle) || cell.vehicle || up(zero(cf.vehicle)));
      add('Flight', zero(trip.flight) || cell.flight); add('Miles', miles); add('Quote', total);
      if (total && (tj.sample === true || html.indexOf('demo rate card') >= 0)) note = 'This price uses AI Chauffeur\u2019s demo rate card. Set up for your company, it quotes your rates.';
    }
    // the bubble keeps the place names short, the details pill keeps them whole
    const words = (from + ' ' + to).trim().split(/\s+/).length;
    if (shortOf.length === 2 && shortOf[0] && shortOf[1]) { D.from = shortOf[0]; D.to = shortOf[1]; } else { if (from) D.from = noHouse(from); if (to) D.to = noHouse(words > 6 ? (to.replace(/,? in [A-Z][\w. ]+$/, '') || to) : to); } if (miles) D.miles = miles; if (total) D.total = (/\$[\d,]+(?:\.\d\d)?/.exec(total) || [total])[0];
    D.intent = tj.booked === true ? 'booked' : (tj.sample === true || tj.kind === 'trip' || D.total) ? 'quote' : 'call';
    if (D.intent === 'quote' && !from && !to && !total) D.intent = 'call';
    D.pax = Number(zero(trip.pax) || cf.pax) || 0; D.car = (zero(trip.vehicle || q.vehicle) || cell.vehicle || zero(cf.vehicle)).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
    if (D.total && !spoken) D.ran = true;   // the price was worked out on the call, and the record does not say the caller heard it
  }
  const isTrip = !!(D.from || D.to);
  let booked = String(pick('booking_status') || '').toLowerCase() === 'booked';
  if (BRAND === 'aic') booked = booked || (tj.booked === true && !isTrip) || tj.appointment_booked === true;
  else { booked = booked || tj.booked === true || !!str(row.booked_at); D.intent = booked ? 'booked' : BRAND === 'ai100x' ? 'plan' : 'call'; }
  if (booked) D.booking_status = 'booked';
  const when = field(tj.booked_when || row.booked_when).split(' · ').join(', ').replace(/ Central( Time)?$/, ' CT'); if (booked && when) D.booked = when;
  if (booked && !when) { const t = DateTime.fromISO(str(tj.booked_iso), { zone: 'America/Chicago' }); if (str(tj.booked_iso) && t.isValid) D.booked = t.toFormat('ccc, LLL d, h:mm a') + ' CT'; }
  const link = CORE.ownUrl(pick('booking_url')); if (link) D.booking_url = link;
  const chip = str(pick('chip')).toLowerCase(); if (/^[a-z0-9][a-z0-9-]{0,39}$/.test(chip)) D.chip = chip;
  ['caller_business_name', 'caller_industry', 'caller_city', 'unit_or_location_count', 'google_check_summary', 'booked_time_ct'].forEach((k) => { const v = field(pick(k)); if (v) D[k] = v; });
  if (!D.caller_business_name && field(tj.company)) D.caller_business_name = field(tj.company);
  const mv = pick('recommended_3_moves');
  if (Array.isArray(mv)) { const L = mv.map((m) => m && typeof m === 'object' ? { title: field(m.title), detail: field(m.detail || m.text) } : field(m)).filter((m) => m && (typeof m === 'string' || m.title)); if (L.length) D.recommended_3_moves = L; }
  else if (typeof mv === 'string') { const t = mv.split(/\r?\n/).map((x) => field(x)).filter(Boolean).join('\n'); if (t) D.recommended_3_moves = t; }
  // the second bubble: a booking, then a quote, then the after-call record, then what the agent covered, then the call's length
  const lead = CORE.facts(BRAND, D).lead, room = 11 - (lead ? Math.ceil(lead.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length / 3) : 0) - (rows.length > 1 ? 1 : 0);
  const said = sayDid(summary.happened, agentName), money = D.total || '', pax = D.pax, car = D.car; delete summary.happened; delete D.pax; delete D.car;
  const pick1 = (L) => L.find((v) => v && wc(v) <= room) || L[L.length - 1];
  if (D.from && D.to) summary.asked = pick1([pax > 1 ? 'A ride for ' + pax + ', ' + D.from + ' to ' + D.to : '', 'A ride from ' + D.from + ' to ' + D.to]);
  if (booked) { summary.happened = money ? (D.ran ? 'Priced it at ' : 'Quoted ') + money + ' and booked your Discovery Call' : D.booked ? 'Booked your call for ' + D.booked : 'Booked your Discovery Call'; }
  else if (D.ran) summary.happened = pick1([car ? 'Priced it at ' + money + ' in ' + (/^[aeiou]/i.test(car) ? 'an ' : 'a ') + car : '', 'Priced your trip at ' + money]);
  else if (D.intent === 'call' || D.intent === 'plan') { const v = said && wc(said) <= room ? said : outcome(turns, secs, room) || (said ? CORE.clip(said, room) : ''); if (v) summary.happened = v; }
  if (Object.keys(summary).length) D.summary = summary; if (!summary.happened && text) D.summary = Object.assign({}, summary, { happened: text });
  return { D: D, rec: rec, secs: secs, rows: rows, note: note };
};

const OG = {
  aic: { call: ['Your Call Recording & Transcript — AI Chauffeur', 'Play your call, read every word, and see how it runs on your phone number.', 'aic-call'],
    quote: ['Your Rate-Sheet Quote & Call Recording — AI Chauffeur', 'Your quote, your call recording, and every word of the call.', 'aic-quote'],
    booked: ['Your Trip Summary & Call Recording — AI Chauffeur', 'Your trip, your call recording, and every word of the call.', 'aic-trip'] },
  ava: { call: ['Your Call Recording & Transcript — AI Voice Agency', 'Play your call, read every word, and see how it runs on your phone number.', 'ava-call'],
    booked: ['Your Discovery Call & Call Recording — AI Voice Agency', 'Your time is set. Play your call and read every word.', 'ava-booked'] },
  ai100x: { plan: ['Your AI Plan & Call Recording — AI100X', 'Your AI plan, your call recording, and every word of the call.', 'ai100x-plan'] }
};
const fill = (tpl, map) => tpl.split('<!--%').map((p, i) => { if (!i) return p; const e = p.indexOf('%-->'); const k = p.slice(0, e); if (!Object.prototype.hasOwnProperty.call(map, k)) throw new Error('no value for ' + k); return map[k] + p.slice(e + 4); }).join('');

const draw = (full) => {
  const R = read(full), D = R.D, T = SHELLS[BRAND], F = CORE.facts(BRAND, D), booked = D.booking_status === 'booked', isTrip = BRAND === 'aic' && !!(D.from || D.to);
  const c = { brand: BRAND, trip: isTrip, intent: D.intent, first: D.first, agent: D.agent, summary: D.summary, sum: R.rows, turns: D.transcript, from: CORE.plain(D.from), to: CORE.plain(D.to),
    total: CORE.plain(D.total), booked: CORE.plain(D.booked) || F.when, hasRec: !!R.rec, dcBooked: booked, lead: F.lead };
  const og = OG[BRAND][BRAND === 'aic' && D.intent === 'booked' && !isTrip ? 'call' : D.intent] || OG[BRAND].call || OG[BRAND].plan, img = HOST + '/assets/og/' + og[2] + '-card-20261219.png';
  const head = '<title>' + esc(og[0]) + '</title>\n<meta name="description" content="' + esc(og[1]) + '">\n<meta property="og:type" content="website"><meta property="og:site_name" content="' + esc(NAME) + '"><meta property="og:title" content="' + esc(og[0]) + '"><meta property="og:description" content="' + esc(og[1]) + '">'
    + '<meta property="og:image" content="' + img + '"><meta property="og:image:secure_url" content="' + img + '"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="' + esc(og[0]) + '">'
    + '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(og[0]) + '"><meta name="twitter:description" content="' + esc(og[1]) + '"><meta name="twitter:image" content="' + img + '">';
  const max = Math.round(R.secs);
  const player = R.rec ? fill(T.player, { LEN: R.secs ? ' data-len="' + R.secs + '"' : '', TIME: R.secs ? '0:00 / ' + CORE.mmss(max) : '0:00', MAX: String(max || 0), SRC: esc(R.rec), TYPE: /\.mp3(\?|$)/i.test(R.rec) ? 'audio/mpeg' : /\.m4a(\?|$)/i.test(R.rec) ? 'audio/mp4' : 'audio/wav' }) + '\n' : '';
  const pts = {}; CORE.points(c).forEach((p) => { pts[p[0]] = p[1]; });
  const bub = (cls, label, k) => '<p class="tm-b ' + cls + '"' + (pts[k] ? '' : ' hidden') + '><b>' + label + '</b><span data-pc="' + k + '">' + esc(pts[k] || '') + '</span></p>\n';
  const bubbles = '<div class="tm">\n' + bub('in', 'What You Asked For', 'asked') + bub('in', 'What ' + (BRAND === 'aic' ? 'AI Chauffeur' : 'AVA') + ' Did', 'did') + bub('out', 'What Happens Next', 'next') + '</div>\n';
  // The follow-up question drawer (assets/js/continuity-drawer.js fills it and shows the pill). A signed #c= link greets the caller; any other link just answers questions.
  const cq = '<div class="tm-pills" data-cq-pill hidden><button type="button" aria-expanded="false" aria-controls="d-ask" data-event="continuity_open">Have a Follow-Up Question From Your Call? Ask Here</button></div>\n<div class="tm-drawer cq" id="d-ask" data-brand="' + BRAND + '" hidden></div>\n';
  const hasTx = D.transcript.length > 0, hasTrip = R.rows.length > 1;
  const pill = (id, label) => '<button type="button" aria-expanded="false" aria-controls="' + id + '">' + label + '</button>';
  let tx = hasTx || hasTrip ? '<div class="tm-pills"' + (hasTx ? ' data-pc="txpill"' : '') + '>' + (hasTx ? pill('d-tx', 'Tap to Unfold Full Transcript') : '') + (hasTrip ? pill('d-trip', 'See Trip Details') : '') + '</div>\n' : '';
  if (hasTrip) tx += '<div class="tm-drawer" id="d-trip" hidden>\n<dl class="mp-sum">' + R.rows.map((r) => '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>').join('') + '</dl>\n' + (R.note ? '<p>' + esc(R.note) + '</p>\n' : '') + '</div>\n';
  if (hasTx) tx += '<div class="tm-drawer" id="d-tx" hidden>\n<div class="tx" data-pc="tx">' + D.transcript.map((t) => '<p><b>' + (t[0] === 'c' ? 'You' : t[0] === 'o' ? 'Team' : esc(D.agent)) + '</b>' + esc(t[1]) + '</p>').join('') + '</div>\n</div>\n';
  const moves = (F.moves || CORE.plan(BRAND, D.transcript, D.chip || '')).map((m) => '<article class="kc" data-pc="move"><span class="n" aria-hidden="true"></span><h3>' + esc(m[0]) + '</h3><p' + (m[1] ? '' : ' hidden') + '>' + esc(m[1]) + '</p></article>\n').join('');
  const url = CORE.BR[BRAND].book + (D.code ? '&call_id=' + encodeURIComponent(D.code) : '') + '&utm_source=sms&utm_medium=post_call&utm_campaign=box008';
  const book = (cls, ev) => booked ? '<a class="' + cls.split(' sheen').join('').trim() + ' booked" href="' + esc(D.booking_url || url) + '" data-pc="book" data-event="booked_view_change">Discovery Call Booked · View or Change Time</a>'
    : '<a class="' + cls + '" href="' + esc(url) + '" data-pc="book" data-event="' + ev + '">Book Your 20-Minute Discovery Call</a>';
  const page = fill(T.page, { HEAD: head, H1: '<h1 data-pc="h1">' + esc(CORE.title(c)) + '</h1>' + (F.lead ? '\n<p class="pc-lead" data-pc="lead">' + esc(F.lead) + '</p>' : ''), PLAYER: player, BUBBLES: bubbles + cq, TX: tx, MOVES: moves,
    BOOK: book('btn go wide sheen', 'book_click_textpage'), BAR: book('btn go', 'book_click_sticky'), DATA: inJson(D) });
  if (page.indexOf('</html>') < 0 || page.indexOf('id="mp-data"') < 0) throw new Error('short page');
  return page;
};
let page = incoming;
try { page = draw(true); } catch (e) { try { page = draw(false); } catch (e2) { page = incoming; } }
return [{ json: { page } }];
