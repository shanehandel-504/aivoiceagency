// Page Fix v9 · Dec 15 2026 (Shane's 8:02 PM CT brief). Runs after "Page Portal v8", before "Respond Page".
// Text edits by split/join and index inserts only: no regex replacement on HTML, no $ replacement strings.
// KIND is set per workflow: 'trip' (WF-TRIP-SHEET) or 'call' (WF-AVA-CALL-PAGE, also /your-plan/ on ai100x).
const KIND = '__KIND__';
const V_OLD = '?v=1214d', V_NEW = '?v=1215m';
let page = String(($input.first().json || {}).page || '');
const swap = (from, to) => { if (from && page.indexOf(from) >= 0) page = page.split(from).join(to); };
const insertBefore = (marker, html, last) => { const i = last ? page.lastIndexOf(marker) : page.indexOf(marker); if (i >= 0) page = page.slice(0, i) + html + page.slice(i); return i >= 0; };
const jsonSafe = (o) => JSON.stringify(o).split('<').join('\\u003c').split('>').join('\\u003e');

swap('portal.js' + V_OLD, 'portal.js' + V_NEW);
swap('portal.css' + V_OLD, 'portal.css' + V_NEW);

let brand = 'ava';
if (KIND === 'trip') {
  brand = 'aic';
  // Words: AI Chauffeur pages never say CRM outside the call's own words.
  swap('Booked trips go in your CRM.', 'Formatted for your dispatch board &amp; reservation software.');
  swap('Booked trips go into your CRM.', 'Formatted for your dispatch board &amp; reservation software.');
  swap('WITH YOUR CRM', 'WITH YOUR DISPATCH SOFTWARE');
  swap('writing into your CRMs', 'formatted for your dispatch board &amp; reservation software');
  // Tool row 06
  swap('<strong>Roof size and sunshine</strong><span>Google Solar API roof data</span>', '<strong>Curb &amp; FBO pin geocoding</strong><span>Exact terminal, gate and dock coordinates</span>');
  // Links: current live sections only
  swap('href="https://aichauffeur.ai/book/"', 'href="https://aichauffeur.ai/book/?brand=aic"');
  swap('href="https://aichauffeur.ai/dashboard/"', 'href="https://aichauffeur.ai/#dashboards"');
  swap('href="https://aichauffeur.ai/what-it-can-do/"', 'href="https://aichauffeur.ai/#pricing"');
  swap('href="https://aichauffeur.ai/what-it-does/"', 'href="https://aichauffeur.ai/#pricing"');
  swap('href="https://aichauffeur.ai/pricing/"', 'href="https://aichauffeur.ai/#pricing"');
  swap('href="https://aichauffeur.ai/pdf/ai-chauffeur-overview.pdf"', 'href="https://aichauffeur.ai/#pricing"');
  swap('>See the PDF</a>', '>See plans &amp; pricing</a>');
  // Button grids: the -6px gutter pushed the first column past the page edge
  swap('margin:0 -6px;font-size:0;line-height:0', 'margin:0;font-size:0;line-height:0');
  // Route for the live map
  let row = {}; try { row = $('Lookup Trip').first().json || {}; } catch (e) { row = {}; }
  let t = {}; try { t = JSON.parse(row.ticket_json || '{}'); } catch (e) { t = {}; }
  const trip = t.trip || {}, quote = t.quote || {};
  const extra = { from: String(trip.airport || trip.pickup || '').slice(0, 80), to: String(quote.place || trip.dest || '').slice(0, 80), miles: quote.miles ? String(quote.miles) : '' };
  const mk = '<script type="application/json" id="mp-data">{';
  const i = page.indexOf(mk);
  if (i >= 0 && extra.from && extra.to) { const at = i + mk.length; page = page.slice(0, at) + jsonSafe(extra).slice(1, -1) + ',' + page.slice(at); }
} else {
  let hook = {}; try { hook = $('Call Webhook').first().json || {}; } catch (e) { hook = {}; }
  const q = hook.query || {}, hh = hook.headers || {};
  brand = (q.brand === 'ai100x' || String(hh['x-forwarded-host'] || hh.host || '').indexOf('ai100x') >= 0) ? 'ai100x' : 'ava';
}

// Slim one-line header so the recording and summary sit on screen 1, edge-safe layout, 3-brand footer.
const css = '<style data-portal-css="v9">'
  + 'html,body{overflow-x:hidden;max-width:100vw}main *{box-sizing:border-box}'
  + 'main{padding-left:20px!important;padding-right:20px!important;padding-top:14px!important}'
  + 'body>table[data-polish]{table-layout:fixed;width:100%!important;max-width:100vw}'
  + 'img,video,audio,iframe,table{max-width:100%}'
  + 'main p,main h1,main h2,main h3,main li,main dd,main td,main a{overflow-wrap:break-word;word-break:normal}'
  + '.p81-bar{margin:0 0 10px!important;padding:7px 12px!important;font-size:11px!important;line-height:1.3!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  + 'main h1{margin-top:10px!important;margin-bottom:6px!important}'
  + '@media (max-width:600px){main h1{font-size:24px!important;line-height:30px!important}}'
  + '.mp-foot3{margin:32px 0 0;padding:18px 0 0;border-top:1px solid rgba(127,127,127,.28);font-size:13px;line-height:1.7;color:inherit;opacity:.85}'
  + '.mp-foot3 a{color:inherit;text-decoration:underline;margin-right:12px;display:inline-block;min-height:24px}'
  + '</style>';
insertBefore('</head>', css);
const foot = '<footer class="mp-foot3" data-foot="3brand"><b style="display:block;margin:0 0 6px">One team, three brands</b>'
  + '<a href="https://aivoiceagency.ai/">AI Voice Agency · aivoiceagency.ai</a>'
  + '<a href="https://aichauffeur.ai/">AI Chauffeur · aichauffeur.ai</a>'
  + '<a href="https://ai100x.ai/">AI100X · ai100x.ai</a></footer>';
if (page.indexOf('data-foot="3brand"') < 0) insertBefore('</main>', foot, true);

return [{ json: { page } }];
