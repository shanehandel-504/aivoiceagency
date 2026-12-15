// Page Bands v12 · Dec 15 2026 (Shane's 5:38 PM CT brief). Runs after "Page Fix v9", before "Respond Page".
// The four-band layout itself is built in the browser by /assets/portal-2027/portal.js + portal.css (v12).
// This step only trims the first draft: new asset token, no built-in audio controls (Safari logged a
// Temporal.Duration error from them), the 12-tool list removed, and three wording swaps.
// Text edits by split/join and index slices only: no regex replacement on HTML, no $ replacement strings.
const V_OLD = '?v=1215m', V_NEW = '?v=1216a';
let page = String(($input.first().json || {}).page || '');
const swap = (from, to) => { if (from && page.indexOf(from) >= 0) page = page.split(from).join(to); };

swap('portal.js' + V_OLD, 'portal.js' + V_NEW);
swap('portal.css' + V_OLD, 'portal.css' + V_NEW);
swap('<audio controls ', '<audio ');

// The 12-tool list: one <section ... data-g12> with no section inside it. Cut it out by index, only when it
// sits after the last inline script's end, so a script body is never touched.
const open = '<section class="p81-sec" data-g12';
const a = page.indexOf(open);
if (a >= 0 && page.indexOf(open, a + 1) < 0) {
  const b = page.indexOf('</section>', a);
  const inner = b > a ? page.slice(a, b) : '';
  if (b > a && inner.indexOf('<script') < 0 && inner.indexOf('<section', 1) < 0) page = page.slice(0, a) + page.slice(b + '</section>'.length);
}

swap('books the job and puts it in your CRM', 'books the job and sends it to your calendar and software');
swap('3 Next Best Moves · 12 Google APIs', 'Recording · Summary · Next Steps');
swap('Google Solar API roof data', 'Roof size and sun hours');

return [{ json: { page } }];
