// node --test tools/tests/booking-count-1224.test.mjs · Dec 24 2026 · one real booking counts once. No network: every record here is made up.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), SRC = path.resolve(process.env.SRC || ROOT), require = createRequire(import.meta.url);
const NOW = Date.parse('2026-12-24T20:00:00Z'), DAY = 864e5, iso = d => new Date(NOW + d * DAY).toISOString();
const { countBookings, readBookings } = require('../../api/_hq/bookings.js');
const ev = (id, o = {}) => Object.assign({ id, calendarId: 'cal1', contactId: 'c-' + id, appointmentStatus: 'confirmed', title: 'Discovery Call', dateAdded: iso(-2), dateUpdated: iso(-2), startTime: iso(3), createdBy: { source: 'booking_widget' } }, o);

test('one booking on the website sends one booking event, not two', () => {
  const src = fs.readFileSync(path.join(SRC, 'js/tracking.js'), 'utf8'), a = src.indexOf('var bookingFiredThisPage'), b = src.indexOf("if (PATH === '/booked')"); assert.ok(a > 0 && b > a);
  const sent = [], box = { sessionStorage: { getItem: () => null, setItem() {} }, fb() {}, ga: n => sent.push(n) };
  vm.runInNewContext(src.slice(a, b) + "\nfireBookingConversion('x'); fireBookingConversion('y');", box);
  assert.deepEqual(sent, ['booking_complete']);
});
test('the same appointment id twice is one booking, and the row says status, calendar and source', () => {
  const r = countBookings([ev('a'), ev('a', { dateUpdated: iso(-1), appointmentStatus: 'showed' })], {}, NOW);
  assert.equal(r.days7, 1); assert.deepEqual({ ...r.rows[0], made: 0 }, { id: 'a', status: 'showed', calendar: 'cal1', source: 'booking_widget', made: 0 });
});
test('cancelled and deleted appointments are not bookings', () => { const r = countBookings([ev('a', { appointmentStatus: 'cancelled' }), ev('b', { deleted: true }), ev('c')], {}, NOW); assert.equal(r.days7, 1); assert.equal(r.cancelled, 2); });
test('a moved appointment stays one booking, on the day it was first made', () => {
  const two = countBookings([ev('a', { contactId: 'p', appointmentStatus: 'cancelled', dateAdded: iso(-3) }), ev('b', { contactId: 'p', dateAdded: iso(-1) })], {}, NOW); assert.equal(two.days7, 1); assert.equal(two.moved, 1);
  const open = countBookings([ev('a', { contactId: 'p', dateAdded: iso(-3) }), ev('b', { contactId: 'p', dateAdded: iso(-1), startTime: iso(5) })], {}, NOW); assert.equal(open.rows.length, 1);
  const old = countBookings([ev('a', { contactId: 'p', appointmentStatus: 'cancelled', dateAdded: iso(-12) }), ev('b', { contactId: 'p', dateAdded: iso(-1) })], {}, NOW); assert.equal(old.days7, 0); assert.equal(old.rows.length, 1);
});
test('the same person booking again after the first call took place is a second booking', () => { const r = countBookings([ev('a', { contactId: 'p', appointmentStatus: 'showed', dateAdded: iso(-6), startTime: iso(-4) }), ev('b', { contactId: 'p', dateAdded: iso(-1) })], {}, NOW); assert.equal(r.days7, 2); });
test('owner tests are left out by tag, name, title or calendar, and a real name with "test" inside a word is kept', () => {
  const r = countBookings([ev('a'), ev('b', { title: '[TEST] Discovery Call' }), ev('c', { calendarName: 'ZZ TEST calendar' }), ev('d'), ev('e')], { 'c-a': { tags: ['zz-internal'] }, 'c-d': { companyName: 'ABC Test' }, 'c-e': { companyName: 'Greatest Plumbing' } }, NOW);
  assert.equal(r.tests, 4); assert.equal(r.days7, 1); assert.equal(r.rows[0].id, 'e');
});
const reply = (o, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => o });
test('no keys: says not set up, and asks nobody', async () => { delete process.env.GHL_PIT; delete process.env.GHL_LOCATION_ID; assert.deepEqual(await readBookings(() => { throw new Error('asked'); }, NOW), { configured: false }); });
test('reads only, gives counts only, and a failed read never shows a number', async () => {
  process.env.GHL_PIT = 'k'; process.env.GHL_LOCATION_ID = 'l'; const seen = [];
  const f = bad => async (u, q) => { seen.push(q.method); const p = new URL(u).pathname; if (bad && p.includes(bad)) return reply({}, false);
    return p === '/calendars/' ? reply({ calendars: [{ id: 'cal1', name: 'Calls' }] }) : p === '/calendars/events' ? reply({ events: [ev('a', { title: 'Pat Private' }), ev('b', { title: '[TEST] x' })] }) : reply({ contact: { contactName: 'Pat Private', tags: [] } }); };
  const good = await readBookings(f(), NOW); assert.deepEqual(good, { configured: true, ok: true, days7: 1, upcoming: 1, testsLeftOut: 1, cancelled: 0 }); assert.doesNotMatch(JSON.stringify(good), /Pat/);
  for (const bad of ['events', '/contacts/', '/calendars/']) assert.deepEqual(await readBookings(f(bad), NOW), { configured: true, ok: false });
  assert.deepEqual([...new Set(seen)], ['GET']); delete process.env.GHL_PIT; delete process.env.GHL_LOCATION_ID;
});
