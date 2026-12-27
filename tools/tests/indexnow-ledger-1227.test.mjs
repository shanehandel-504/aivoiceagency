// tools/tests/indexnow-ledger-1227.test.mjs · Dec 27 2026 · the IndexNow last-sent ledger
import test from 'node:test'; import assert from 'node:assert/strict';
import { entries, candidates, diff } from '../indexnow-ledger.mjs';

test('reads every address and its date from a sitemap', () => {
  const xml = '<urlset><url><loc>https://x.ai/</loc><lastmod>2026-12-01</lastmod></url><url>\n<loc> https://x.ai/a/ </loc></url></urlset>';
  assert.deepEqual(entries(xml), [{ loc: 'https://x.ai/', lastmod: '2026-12-01' }, { loc: 'https://x.ai/a/', lastmod: '' }]);
});
test('finds the page file behind an address', () => {
  assert.deepEqual(candidates('https://x.ai/', 'x.ai', ''), ['index.html']);
  assert.deepEqual(candidates('https://x.ai/a/b/', 'x.ai', 'sub/'), ['sub/a/b/index.html']);
  assert.deepEqual(candidates('https://x.ai/pricing', 'x.ai', ''), ['pricing.html', 'pricing/index.html']);
  assert.deepEqual(candidates('https://x.ai/llms.txt', 'x.ai', ''), ['llms.txt']);
});
test('a send carries only new addresses and moved dates', () => {
  const ledger = { urls: { 'https://x.ai/': { lastmod: '2026-12-01', hash: 'a' }, 'https://x.ai/a/': { lastmod: '2026-12-02', hash: 'b' } } };
  const now = { 'https://x.ai/': { lastmod: '2026-12-01', hash: 'CHANGED-TOKEN' }, 'https://x.ai/a/': { lastmod: '2026-12-27', hash: 'c' }, 'https://x.ai/new/': { lastmod: '2026-12-27', hash: 'd' } };
  assert.deepEqual(diff(ledger, now), ['https://x.ai/a/', 'https://x.ai/new/']);
});
test('nothing changed means nothing to send', () => {
  const urls = { 'https://x.ai/': { lastmod: '2026-12-01', hash: 'a' } };
  assert.deepEqual(diff({ urls }, urls), []);
});
