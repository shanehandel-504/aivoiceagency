// middleware.js · AI crawler logger (Worker 19 section 3A). Same file at aivoiceagency/middleware.js,
// aivoiceagency/ai100x/middleware.js and aichauffeur/middleware.js.
//
// Human pages never run this: the matcher holds only the four files AI search and assistant crawlers fetch
// (robots.txt, sitemap.xml, llms.txt, llms-full.txt) plus the retired addresses below, so every page a person
// opens is served straight from the CDN with no extra step. On those four files a known AI crawler user agent is logged (one JSON line in the
// project's runtime logs, prefix [ai-bot]) and, when GA4_API_SECRET is set, sent as one ai_bot_crawl event in
// the background (context.waitUntil), so the response is never held. The response itself is never changed.
const BOTS = [
  ['OAI-SearchBot', /OAI-SearchBot/i], ['ChatGPT-User', /ChatGPT-User/i], ['GPTBot', /GPTBot/i],
  ['Claude-SearchBot', /Claude-SearchBot/i], ['Claude-User', /Claude-User/i], ['ClaudeBot', /ClaudeBot/i],
  ['PerplexityBot', /PerplexityBot/i], ['Perplexity-User', /Perplexity-User/i], ['GoogleOther', /GoogleOther/i],
  ['Applebot', /Applebot/i], ['DuckAssistBot', /DuckAssistBot/i], ['Meta-WebIndexer', /Meta-WebIndexer/i],
  ['Amzn-SearchBot', /Amzn-SearchBot/i]
];

// Retired addresses (Shane, Dec 26 2026): 410 Gone plus a noindex header, with and without the slash, page and data file.
const GONE = /^\/research\/2027-5-second-ad-lead-callback-bdc-benchmark(?:\.csv|\/.*)?$|^\/research\/2027-5-second-ad-lead-callback-benchmark\/2027-5-second-ad-lead-callback-bdc-benchmark\.csv$/;

export const config = { matcher: ['/robots.txt', '/sitemap.xml', '/llms.txt', '/llms-full.txt',
  '/research/2027-5-second-ad-lead-callback-bdc-benchmark', '/research/2027-5-second-ad-lead-callback-bdc-benchmark.csv',
  '/research/2027-5-second-ad-lead-callback-bdc-benchmark/:path*',
  '/research/2027-5-second-ad-lead-callback-benchmark/2027-5-second-ad-lead-callback-bdc-benchmark.csv'] };

export default function middleware(request, context) {
  try {
    if (GONE.test(new URL(request.url).pathname)) {
      return new Response('410 Gone', { status: 410, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'public, max-age=3600' } });
    }
  } catch (e) { /* fall through to the file */ }
  try {
    const ua = request.headers.get('user-agent') || '';
    let bot = '';
    for (const b of BOTS) if (b[1].test(ua)) { bot = b[0]; break; }
    if (!bot) return;
    const u = new URL(request.url);
    const host = u.hostname.replace(/^www\./, '');
    const brand = host === 'aichauffeur.ai' ? 'aic' : host === 'ai100x.ai' ? 'ai100x' : 'ava';
    console.log('[ai-bot] ' + JSON.stringify({ t: new Date().toISOString(), bot, host, path: u.pathname }));
    const sec = process.env.GA4_API_SECRET, id = process.env.GA4_MEASUREMENT_ID || 'G-ZJZD091SMC';
    if (sec && context && typeof context.waitUntil === 'function') {
      context.waitUntil(fetch('https://www.google-analytics.com/mp/collect?measurement_id=' + encodeURIComponent(id) + '&api_secret=' + encodeURIComponent(sec), {
        method: 'POST',
        body: JSON.stringify({ client_id: 'bot.' + bot, non_personalized_ads: true,
          events: [{ name: 'ai_bot_crawl', params: { bot_name: bot, brand_host: brand, page_path: u.pathname } }] })
      }).catch(() => {}));
    }
  } catch (e) { /* logging never blocks the file */ }
}
