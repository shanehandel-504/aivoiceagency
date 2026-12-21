// tools/gmail-drafter/drafter.js · WF-AVA-GMAIL-INBOX-DRAFTER-v1 core (Dec 20 2026). Plain JS, no packages.
// Filters the inbox down to real people, classifies them, and writes a short grounded reply that passes the same 0/0 lock as the
// v2.2 responder. The n8n flow saves it as a THREADED GMAIL DRAFT only. Nothing here sends.
'use strict';

const OWN_DOMAINS = /@(?:[a-z0-9-]+\.)*(aivoiceagency\.ai|aichauffeur\.ai|ai100x\.ai)\b/i;
const OWN_ADDR = Buffer.from('c2hhbmVoYW5kZWxAZ21haWwuY29t', 'base64').toString();   // the owner's personal inbox, kept encoded
const ROBOT_LOCAL = /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|notifications?|notify|billing|receipts?|alerts?|news|newsletter|updates?|security|verify|invoice|statements?)(?:[+._-].*)?@/i;
const ROBOT_DOMAINS = /@(?:[a-z0-9-]+\.)*(vercel\.com|github\.com|google\.com|googlemail\.com|accounts\.google\.com|stripe\.com|gohighlevel\.com|leadconnectorhq\.com|msgsndr\.com|cloudflare\.com|namecheap\.com|retellai\.com|elevenlabs\.io|higgsfield\.ai|anthropic\.com|openai\.com|n8n\.io|doppler\.com|linkedin\.com|facebookmail\.com|meta\.com|calendly\.com|zoom\.us|docusign\.net|intuit\.com|paypal\.com|apple\.com|microsoft\.com|amazon\.com|amazonses\.com|sendgrid\.net|mailchimp(app)?\.com|hubspot(email)?\.com|upwork\.com|g2\.com|capterra\.com|bing\.com|yelp\.com)\b/i;
const HOLD_D = /\b(?:motorcycle|motorbike|car|auto) dealers?(?:hips?)?\b|\bdealerships?\b/i;

// The Gmail trigger hands each header over as its whole line ("Auto-Submitted: no"), so the name in front is taken off first.
function bare(v, name) { v = String(v || '').trim(); return v.slice(0, name.length).toLowerCase() === name.toLowerCase() && /^\s*:/.test(v.slice(name.length)) ? v.slice(name.length).replace(/^\s*:\s*/, '') : v; }
function hdr(headers, name) {
  if (!headers) return '';
  if (Array.isArray(headers)) { const h = headers.find((x) => String(x.name || x.key || '').toLowerCase() === name.toLowerCase()); return h ? bare(h.value, name) : ''; }
  const k = Object.keys(headers).find((x) => x.toLowerCase() === name.toLowerCase());
  return k ? bare(headers[k], name) : '';
}
function addrOf(s) { const m = String(s || '').match(/<([^>]+)>/); return (m ? m[1] : String(s || '')).trim().toLowerCase(); }
function firstName(s) { const n = String(s || '').replace(/<[^>]*>/g, '').replace(/["']/g, '').trim().split(/\s+/)[0] || ''; return /^[A-Za-z][A-Za-z'-]{1,20}$/.test(n) ? n[0].toUpperCase() + n.slice(1).toLowerCase() : ''; }

// one message in -> { keep, why, from, name, subject, threadId, messageId, text }
function screen(m, store, now) {
  const headers = m.headers || m.payload && m.payload.headers || {};
  const fromRaw = (m.from && (m.from.text || m.from.value && m.from.value[0] && (m.from.value[0].name + ' <' + m.from.value[0].address + '>'))) || m.From || hdr(headers, 'from');
  const from = addrOf(fromRaw);
  const subject = String(m.subject || m.Subject || hdr(headers, 'subject') || '').slice(0, 200);
  const text = String(m.text || m.textPlain || m.snippet || '').replace(/\r/g, '').split(/\n>|\nOn .{5,80} wrote:/)[0].trim().slice(0, 4000);
  const base = { from, name: firstName(fromRaw), subject, threadId: m.threadId || '', messageId: m.id || '', text };
  if (!from) return Object.assign(base, { keep: false, why: 'no-sender' });
  if (OWN_DOMAINS.test(from) || from === OWN_ADDR) return Object.assign(base, { keep: false, why: 'own-address' });
  if (ROBOT_LOCAL.test(from) || ROBOT_DOMAINS.test(from)) return Object.assign(base, { keep: false, why: 'automated-sender' });
  const auto = hdr(headers, 'auto-submitted'), prec = hdr(headers, 'precedence'), lu = hdr(headers, 'list-unsubscribe'), lid = hdr(headers, 'list-id');
  if ((auto && !/^no$/i.test(auto)) || /bulk|list|junk/i.test(prec) || lu || lid) return Object.assign(base, { keep: false, why: 'automated-header' });
  if (HOLD_D.test(subject + ' ' + text)) return Object.assign(base, { keep: false, why: 'HOLD_D-list' });
  if (!text && !subject) return Object.assign(base, { keep: false, why: 'empty' });
  store.drafted = store.drafted || {};
  for (const [k, t] of Object.entries(store.drafted)) if (now - t > 86400000) delete store.drafted[k];
  if (base.threadId && store.drafted[base.threadId]) return Object.assign(base, { keep: false, why: 'draft-in-last-24h' });
  return Object.assign(base, { keep: true, why: 'human' });
}

function classify(s) {
  const t = (s.subject + ' ' + s.text).toLowerCase();
  if (/\b(partner|partnership|agency|resell|reseller|white[- ]label|referral|wholesale|msp|proposal|we spoke|we talked|following up|follow up|good talking|great talking|as discussed)\b/.test(t)) return 'WARM_PROSPECT_OR_PARTNER';
  if (/\b(price|pricing|cost|how much|demo|quote|missed calls?|answer(ing)? (my |our )?(calls|phones?)|phone agent|ai phone|after[- ]hours|book(ing)?|interested|sign up|get started|set ?up|limo|fleet|dispatch|appointments?)\b/.test(t)) return 'SALES_OR_DEMO_INQUIRY';
  return 'OTHER_HUMAN_NOTE';
}
function brandOf(s) { const t = (s.subject + ' ' + s.text).toLowerCase(); return /chauffeur|limo|black car|livery|fleet|dispatch/.test(t) ? 'aic' : /ai100x|100x/.test(t) ? 'ai100x' : 'ava'; }

module.exports = { screen, classify, brandOf, hdr, addrOf, firstName, OWN_DOMAINS, ROBOT_LOCAL, ROBOT_DOMAINS };
