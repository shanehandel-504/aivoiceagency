/* one-price-card.ava.mjs · the one-page lines for aivoiceagency.ai and ai100x.ai. Read by tools/one-price-card.mjs.
   [page, exact text on the page, new text, how many times]. {A} is the page's price card link. */
export default [
  ['ai100x/answers/ai-phone-room-vs-in-house-appointment-setters/index.html', '$497/month + talk time on one shared meter.', 'One monthly price plus talk time, on one shared meter.', 1],
  ['ai100x/for/solar-phone-rooms/index.html', 'Office &amp; Pro Executive Command Dashboards: Custom build · scoped on your call</td>', 'Office &amp; Pro Executive Command Dashboards built for your team</td>', 1],
  ['roofing-answering-service/index.html', 'What do I get for $497 a month?', 'What do I get each month?', 1],
  ['electrician-answering-service/index.html', 'One plain price is the answer this reader wants: $497/month + talk time, month to month.', 'One plain price is the answer this reader wants. It sits on <a href="{A}">the price card</a> on this page.', 1],
  ['lsa/index.html', 'AVA answers those calls for <b>$497/month + talk time</b>.', 'AVA answers those calls day and night.', 1],
  ['ground-transportation/index.html', '<div class="tier-price">$497/month <span style="white-space:nowrap">+ talk time</span></div>', '<div class="tier-price">100% Done-For-You</div>', 1],
  ['blog/home-services-30-percent-missed/index.html', 'AVA is $497/month + talk time. Whether that pays for itself', 'Whether AVA pays for itself', 1],
  ['west-bend-electrical/index.html', '$497/month + talk time. For a county shop, that is roughly one recovered service call and change — the full pricing sits on the homepage with no games.', 'One monthly price plus talk time. For a county shop, that is roughly one recovered service call and change. The number sits on <a href="{A}">the price card</a> on this page.', 1],
  ['solar/index.html', 'AVA is $497 plus talk time. It is month to month', 'AVA is month to month', 1],
  ['answers/does-it-work-with-my-scheduling-software/index.html', 'a full custom build around how your business runs', 'a full build made around how your business runs', 1],
];
/* a page whose own price box becomes the one card: [page, exact opening tag, the same tag with the mark, anchor] */
export const marks = [
  ['deck/index.html', '<div class="slide-inner">\n      <div class="tag">PRICING</div>', '<div class="slide-inner" id="price-card" data-ava-price-card="1">\n      <div class="tag">PRICING</div>', '#price-card'],
];
/* the staffing calculator printed a yearly price from its script. The row and its four script lines leave together. */
export const swaps = [
  ['tools/missed-call-csr-calculator/index.html', '<div class="row"><span>AVA backup</span><span class="track"><span class="fill a" data-f="ava" style="display:block"></span></span><b data-o="ava">$0</b></div>\n', '', 1],
  ['tools/missed-call-csr-calculator/index.html', 'staff, ava=497*12;', 'staff;', 1],
  ['tools/missed-call-csr-calculator/index.html', "out('ava',usd(ava)+' + talk time');", '', 1],
  ['tools/missed-call-csr-calculator/index.html', 'Math.max(csr,ava,1)', 'Math.max(csr,1)', 1],
  ['tools/missed-call-csr-calculator/index.html', "    document.querySelector('[data-f=\"ava\"]').style.width=(ava/mx*100)+'%';\n", '', 1],
];
