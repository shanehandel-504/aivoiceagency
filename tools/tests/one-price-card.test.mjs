// node --test tools/tests/one-price-card.test.mjs · Dec 25 2026 (v11.1, Override 8) · no browser, no network.
// One big price card per priced page, counted by tools/shane-overrides-guard.mjs. Same file in aivoiceagency and aichauffeur.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { check, priceFindings, priceCards, priceExempt, priceZero, offer497, RULES } from '../shane-overrides-guard.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rules = (page, html) => priceFindings(page, html).map((f) => f.rule).join(',');
const CARD = '<section id="start" data-ava-price-card="1"><p class="big">$497/month + talk time</p><p>100% Done-For-You · One-time setup scoped on your call · Office &amp; Executive Dashboards Custom build · scoped on your call</p></section>';
const OFFER = '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Service","offers":{"@type":"Offer","price":"497.00","priceCurrency":"USD"}}</script>';
const page = (body, head = '') => '<html><head>' + head + '</head><body>' + body + '</body></html>';

test('every price rule has its line of help', () => {
  for (const r of ['price-card-count', 'price-card-words', 'price-outside-card', 'price-zero-page', 'price-offer-data']) assert.ok(RULES[r], r);
});
test('one marked card that holds every price word passes', () => {
  assert.equal(rules('plumbers/index.html', page('<h1>We answer your phone</h1>' + CARD, OFFER)), '');
  assert.equal(rules('index.html', page(CARD)), '');
  assert.equal(rules('about/index.html', page('<p>No price here.</p>')), '');   // a page without pricing stays at 0
});
test('a page that shows $497 with no card, or with two cards, fails the count', () => {
  assert.equal(rules('plumbers/index.html', page('<p>AVA is $497/month + talk time.</p>')), 'price-card-count,price-outside-card');
  assert.equal(rules('plumbers/index.html', page(CARD + CARD)), 'price-card-count');
  assert.equal(rules('plumbers/index.html', page('<div data-ava-price-card="1">One monthly price.</div>')), 'price-card-words');
});
test('a price word outside the card fails, in text or in a shown attribute', () => {
  for (const out of ['<p>$497/month + talk time · 100% Done-For-You</p>', '<p>Custom build</p>', '<p>Setup is scoped on your call.</p>', '<td data-h="AVA ($497/month + talk time)">Yes</td>',
    '<img alt="$497 a month" src="a.png">', '<p>$ 497 a month</p>', '<p>Custom\n build</p>'])
    assert.equal(rules('plumbers/index.html', page(out + CARD)), 'price-outside-card', out);
});
test('words the visitor never sees do not count', () => {
  const quiet = '<!-- $497/month + talk time --><script>var p = "$497 Custom build";</script><style>.a::after{content:"$497"}</style><a href="/book" data-event="book_497_click">Book</a>';
  assert.equal(rules('plumbers/index.html', page(quiet + CARD, '<title>AVA · $497/month + talk time</title><meta name="description" content="$497/month + talk time. Setup scoped on your call.">')), '');
});
test('the card is read to its own closing tag, with the same tag nested inside', () => {
  const nested = '<section data-ava-price-card="1"><section><p>$497/month + talk time</p></section><p>Custom build · scoped on your call</p></section>';
  assert.equal(priceCards(nested).length, 1); assert.equal(rules('plumbers/index.html', page(nested + '<p>After the card.</p>')), '');
  assert.equal(rules('plumbers/index.html', page(nested + '<p>Custom build</p>')), 'price-outside-card');
  assert.equal(priceCards('<!-- <div data-ava-price-card="1"></div> --><script>x=\'<div data-ava-price-card="1"></div>\'</script>').length, 0);
});
test('/book, /future-of-ai/ and /voice-live/ hold 0 cards, 0 visible $497 and no 497.00 Offer', () => {
  for (const p of ['book/index.html', 'book.html', 'future-of-ai/index.html', 'ai100x/future-of-ai/index.html', 'voice-live/index.html']) {
    assert.ok(priceZero(p), p);
    assert.equal(rules(p, page('<p>Book Your Discovery Call</p>')), '', p);
    assert.equal(rules(p, page(CARD)), 'price-zero-page', p);
    assert.equal(rules(p, page('<p>$497 a month</p>')), 'price-zero-page', p);
    assert.equal(rules(p, page('<p>Book</p>', OFFER)), 'price-zero-page', p);
  }
  assert.ok(!priceZero('booked/index.html')); assert.ok(!priceZero('answers/book-a-job/index.html'));
});
test('the 497.00 Offer in the search data needs exactly one card', () => {
  assert.equal(offer497(OFFER), 1); assert.equal(offer497(OFFER.replace('497.00', '250.00')), 0); assert.equal(offer497(OFFER.replace('USD', 'CAD')), 0);
  assert.equal(rules('plumbers/index.html', page('<p>We answer your phone.</p>', OFFER)), 'price-offer-data');
  assert.equal(rules('plumbers/index.html', page(CARD, OFFER)), '');
});
test('pricing, cost answers, legal, after-call, deal-room, legacy and noindex pages keep their own pricing', () => {
  const loud = page('<p>$497/month + talk time</p><p>Custom build · scoped on your call</p>', OFFER);
  for (const p of ['pricing/index.html', 'answers/how-much-does-an-ai-phone-agent-cost/index.html', 'terms/index.html', 'privacy/index.html', 'sms-policy/index.html',
    'your-call/index.html', 'your-plan/index.html', 'trip/index.html', 'booked/index.html', 'proposal/x/index.html', 'legacy/index-old.html']) {
    assert.ok(priceExempt(p, loud), p); assert.equal(rules(p, loud), '', p);
  }
  const hidden = loud.replace('<head>', '<head><meta name="robots" content="noindex, nofollow">');
  assert.ok(priceExempt('command-board/index.html', hidden)); assert.equal(rules('command-board/index.html', hidden), '');
  assert.equal(rules('answers/does-it-book-jobs/index.html', loud), 'price-card-count,price-outside-card,price-offer-data');   // an answer about something else is a priced page
  assert.equal(rules('pricing/index.html', page(CARD + CARD)), 'price-card-count');   // even a page that keeps its pricing never holds two cards
});
test('the two homepage mirrors are held to the homepage rule though they are noindex', () => {
  const hidden = (b) => page(b, '<meta name="robots" content="noindex, nofollow">');
  for (const p of ['preview-clean/index.html', 'preview-living-box/index.html', 'ai100x/preview-clean/index.html']) {
    assert.ok(!priceExempt(p, hidden(CARD)), p); assert.equal(rules(p, hidden(CARD)), '', p);
    assert.equal(rules(p, hidden('<p>$497/month + talk time · 100% Done-For-You</p>' + CARD)), 'price-outside-card', p);
  }
});
test('check() carries the price findings beside the older rules', () => {
  assert.deepEqual(check('plumbers/index.html', page('<p>Made with AI</p><p>Custom build</p>' + CARD)).map((f) => f.rule), ['made-with-ai', 'price-outside-card']);
});
test('the live homepage and its two mirrors each hold exactly one card', () => {
  for (const p of ['index.html', 'preview-clean/index.html', 'preview-living-box/index.html']) {
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) continue;
    const html = fs.readFileSync(f, 'utf8');
    assert.equal(priceCards(html).length, 1, p); assert.deepEqual(priceFindings(p, html), [], p);
  }
});
test('the rewrite tool and the guard agree: a rewritten page passes and a second run changes nothing', async () => {
  const tool = path.join(ROOT, 'tools', 'one-price-card.mjs'); if (!fs.existsSync(tool)) return;
  const saved = process.argv; process.argv = [saved[0], tool, '--quiet', '--only=__none__'];
  let m; try { m = await import('../one-price-card.mjs'); } finally { process.argv = saved; }
  assert.match(m.O27_NEW, /data-ava-price-card="1"/); assert.ok(m.O27_NEW.includes(m.ANALOGY)); assert.ok(!/\b(guaranteed|unlimited|simple|locked in)\b/i.test(m.O27_NEW + m.ANALOGY));
  const words = m.ANALOGY.split(/(?<=\.)\s+/).map((s) => s.split(/\s+/).length);
  assert.ok(words.reduce((a, b) => a + b, 0) / words.length < 9, 'the analogy averages under 9 words a sentence');
  assert.equal(rules('plumbers/index.html', page('<h1>We answer</h1>' + m.O27_NEW)), '');
});
