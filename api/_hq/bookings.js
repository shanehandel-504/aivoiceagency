// api/_hq/bookings.js · one real booking counts once (Shane, Dec 24 2026, reissued Prompt 1, step 4). Plain Node, no packages, read only.
// Served only through /api/hq (pulse), so the project keeps its 12 functions. Never books, changes, sends, calls or posts anything.
//
// The old way counted browser events, and one booking sent two of them. This counts appointments in the calendar system instead:
//   - one appointment id = one row, with its status, calendar and source;
//   - a cancelled or deleted appointment is not a booking;
//   - a moved appointment is the same booking, on the day it was FIRST made. Same person, same calendar, and the earlier one was cancelled
//     or its time had not come yet when the later one was made;
//   - the owner's own tests are left out, and the screen says how many were.
// No name, number, email or title leaves this file. It gives back counts and ids only.
// Needs GHL_PIT and GHL_LOCATION_ID in hosting. Without them, or if any read fails, it says so. It never shows a number it is not sure of.
'use strict';

const API = 'https://services.leadconnectorhq.com';
const DAY = 86400000;
const DEAD = /^(cancell?ed|invalid|deleted)$/i;
const TEST_TAG = /^(zz-test|zz-internal|owner-alerts?)$/i;
const TEST_WORD = /\btest(s|er|ing)?\b/i;

const status = e => String(e.appointmentStatus || e.appoinmentStatus || '').toLowerCase();
const ms = v => (typeof v === 'number' ? v : Date.parse(v)) || 0;
const dead = e => !!e.deleted || DEAD.test(status(e));
function isTest(e, person) {
  if (TEST_WORD.test([e.title, e.calendarName].join(' '))) return true;
  if (!person) return false;
  return (person.tags || []).some(t => TEST_TAG.test(String(t))) || TEST_WORD.test([person.contactName, person.firstName, person.lastName, person.companyName].join(' '));
}

// events: appointments as the calendar system returns them (the same one may come back twice). people: contact id -> contact.
function countBookings(events, people, now) {
  now = now || Date.now(); people = people || {};
  const one = new Map();
  for (const e of events || []) {   // the same id twice: the newest copy wins
    if (!e || !e.id) continue;
    const had = one.get(e.id); if (!had || ms(e.dateUpdated) >= ms(had.dateUpdated)) one.set(e.id, e);
  }
  const groups = new Map();
  for (const e of one.values()) { const k = (e.contactId || 'id:' + e.id) + '|' + e.calendarId; groups.set(k, (groups.get(k) || []).concat(e)); }
  const rows = []; let tests = 0, cancelled = 0, moved = 0;
  for (const list of groups.values()) {
    list.sort((a, b) => ms(a.dateAdded) - ms(b.dateAdded));
    let chain = null; const chains = [];
    for (const e of list) {
      const last = chain && chain[chain.length - 1];
      if (last && (dead(last) || ms(last.startTime) > ms(e.dateAdded))) chain.push(e); else chains.push(chain = [e]);
    }
    for (const c of chains) {
      if (c.some(e => isTest(e, people[e.contactId]))) { tests += c.length; continue; }
      const live = c.filter(e => !dead(e)), keep = live[live.length - 1];
      if (!keep) { cancelled += c.length; continue; }
      moved += c.length - 1;
      rows.push({ id: keep.id, status: status(keep), calendar: keep.calendarId, source: (keep.createdBy && keep.createdBy.source) || 'unknown', made: ms(c[0].dateAdded) });
    }
  }
  return { rows, tests, cancelled, moved, days7: rows.filter(r => r.made > now - 7 * DAY && r.made <= now).length, upcoming: rows.filter(r => { const e = one.get(r.id); return ms(e.startTime) > now; }).length };
}

async function readBookings(f, now) {
  const key = String(process.env.GHL_PIT || '').trim(), loc = String(process.env.GHL_LOCATION_ID || '').trim();
  if (!key || !loc) return { configured: false };
  now = now || Date.now();
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
  const get = async (p, version) => {
    const r = await f(API + p, { method: 'GET', headers: { Authorization: 'Bearer ' + key, Version: version, Accept: 'application/json' }, signal: stop.signal });
    if (!r.ok) throw new Error('read ' + r.status);
    return r.json();
  };
  try {
    const cals = (await get('/calendars/?locationId=' + loc, '2021-04-15')).calendars;
    if (!Array.isArray(cals)) throw new Error('no calendars');
    // 30 days back and 90 ahead: a booking made this week for next month is still this week's booking.
    const lists = await Promise.all(cals.map(async c => {
      const ev = (await get('/calendars/events?locationId=' + loc + '&calendarId=' + encodeURIComponent(c.id) + '&startTime=' + (now - 30 * DAY) + '&endTime=' + (now + 90 * DAY), '2021-04-15')).events;
      if (!Array.isArray(ev)) throw new Error('no events');
      return ev.map(e => Object.assign({}, e, { calendarId: e.calendarId || c.id, calendarName: c.name }));
    }));
    const events = [].concat(...lists), people = {};
    const ids = [...new Set(events.filter(e => !dead(e) && !isTest(e)).map(e => e.contactId).filter(Boolean))];
    if (ids.length > 60) throw new Error('too many to check');
    await Promise.all(ids.map(async id => { const c = (await get('/contacts/' + encodeURIComponent(id), '2021-07-28')).contact; if (!c) throw new Error('no contact'); people[id] = c; }));
    const n = countBookings(events, people, now);
    return { configured: true, ok: true, days7: n.days7, upcoming: n.upcoming, testsLeftOut: n.tests, cancelled: n.cancelled };
  } catch (e) {
    return { configured: true, ok: false };
  } finally { clearTimeout(t); }
}

module.exports = { countBookings, readBookings };
