// api/_hq/board.js · the owner's full Command Board, kept behind the /hq/ passcode (Dec 22 2026, BOX-027 P1). Plain Node, no packages.
// The page itself is private data (outreach cards, scope tabs, to-do list), so it is not in the repo and not on a public URL.
// Store: the same PRIVATE Blob store the Closer notes use, one JSON file: board/command-board.json { html, bytes, sha256, at }.
// Read by /hq/ (Videos, Calls, Closer) and by the /command-board/ unlock page, both through GET /api/hq?op=board with the owner token.
// The private room links on /look/ and in /hq/ "All My Links" sit beside it: board/private-links.json { rooms, deals, more, at },
// each row [title, line, url]. Read through GET /api/hq?op=board&part=links with the same token.
'use strict';

const store = require('./closer.js');
const PATH = 'board/command-board.json', LINKS = 'board/private-links.json';

async function get(f) {
  const b = await store.blobGet(f, PATH);
  if (b && typeof b.html === 'string' && b.html.length > 1000) return { ok: true, html: b.html, at: b.at || '' };
  return { ok: false, why: b === null ? 'empty' : 'store', msg: 'The board did not load. Try again.' };
}
// Only our own https addresses ever come back, so a bad row in the store can never become a strange link on his phone.
const OWN = /^https:\/\/(aivoiceagency\.ai|aichauffeur\.ai|ai100x\.ai)\/[a-z0-9\/._-]*$/i;
const rows = a => (Array.isArray(a) ? a : []).filter(r => Array.isArray(r) && OWN.test(String(r[2] || ''))).map(r => [String(r[0] || '').slice(0, 80), String(r[1] || '').slice(0, 120), String(r[2])]).slice(0, 40);

async function links(f) {
  const b = await store.blobGet(f, LINKS);
  if (b && Array.isArray(b.rooms)) return { ok: true, rooms: rows(b.rooms), deals: rows(b.deals), more: rows(b.more), at: b.at || '' };
  return { ok: false, why: b === null ? 'empty' : 'store', msg: 'The rooms did not load. Try again.' };
}
module.exports = { get, links, rows, PATH, LINKS };
