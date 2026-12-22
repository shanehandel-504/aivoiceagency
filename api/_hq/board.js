// api/_hq/board.js · the owner's full Command Board, kept behind the /hq/ passcode (Dec 22 2026, BOX-027 P1). Plain Node, no packages.
// The page itself is private data (outreach cards, scope tabs, to-do list), so it is not in the repo and not on a public URL.
// Store: the same PRIVATE Blob store the Closer notes use, one JSON file: board/command-board.json { html, bytes, sha256, at }.
// Read by /hq/ (Videos, Calls, Closer) and by the /command-board/ unlock page, both through GET /api/hq?op=board with the owner token.
'use strict';

const store = require('./closer.js');
const PATH = 'board/command-board.json';

async function get(f) {
  const b = await store.blobGet(f, PATH);
  if (b && typeof b.html === 'string' && b.html.length > 1000) return { ok: true, html: b.html, at: b.at || '' };
  return { ok: false, why: b === null ? 'empty' : 'store', msg: 'The board did not load. Try again.' };
}
module.exports = { get, PATH };
