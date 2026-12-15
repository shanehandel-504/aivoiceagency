/* Finish Studio v3 (Dec 15 2026). Four one-tap page finishes: Signature Light (each site's own
   light canvas, the default on phone AND desktop) · Pure White · Layered Slate · Obsidian.
   The pick is saved as localStorage "ava_theme_v2" (v3 dropped the old "ava_theme_mode" key, so
   anyone who picked a dark finish earlier opens on Signature Light again).
   html[data-finish] = the finish; html[data-theme] = its family (daylight | obsidian), so the
   Worker 23 dark-mode fixes keep working. Switchers: any [data-finish-set] button (top nav,
   mid-page strip, pre-footer strip). The old [data-theme-pill] still works (steps to the next
   finish). Switching runs a 420ms color bleed that rolls down the page band by band.
   No layout change, no network, no AudioContext. Same file on all 3 roots. */
(function () {
  var KEY = 'ava_theme_v2', html = document.documentElement;
  var FIN = ['daylight', 'white', 'slate', 'obsidian'];
  var DARK = { slate: 1, obsidian: 1 };
  var META = {
    ava: { daylight: '#ECEEF2', white: '#FFFFFF', slate: '#1B202B', obsidian: '#0F1218' },
    ai100x: { daylight: '#E2EAF6', white: '#FFFFFF', slate: '#1B202B', obsidian: '#0B101B' },
    aic: { daylight: '#EDE6D8', white: '#FFFFFF', slate: '#1B202B', obsidian: '#11100E' }
  };
  function saved() {
    try { var m = localStorage.getItem(KEY); return FIN.indexOf(m) > -1 ? m : null; } catch (e) { return null; }
  }
  function paint(f) {
    html.setAttribute('data-finish', f);
    html.setAttribute('data-theme', DARK[f] ? 'obsidian' : 'daylight');
    var b = document.querySelectorAll('[data-finish-set]');
    for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-pressed', b[i].getAttribute('data-finish-set') === f ? 'true' : 'false');
    var pills = document.querySelectorAll('[data-theme-pill]');
    for (var j = 0; j < pills.length; j++) pills[j].setAttribute('aria-pressed', DARK[f] ? 'true' : 'false');
    var brand = html.getAttribute('data-brand') || 'ava', m = document.querySelector('meta[name="theme-color"]');
    if (m && META[brand]) m.setAttribute('content', META[brand][f]);
  }
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var timer = 0;
  function bleed() {
    if (still) return;
    // Each band starts its cross-fade a beat after the one above it, measured from the top of the screen.
    var bands = document.querySelectorAll('body > header, main > section, body > section, main > .fin-strip, body > .fin-strip, footer');
    var vh = window.innerHeight || 800;
    for (var i = 0; i < bands.length; i++) {
      var t = bands[i].getBoundingClientRect().top;
      var d = Math.max(0, Math.min(360, Math.round((t / vh) * 160)));
      bands[i].style.setProperty('--fin-d', d + 'ms');
    }
    html.classList.add('fin-bleed');
    clearTimeout(timer);
    timer = setTimeout(function () {
      html.classList.remove('fin-bleed');
      for (var k = 0; k < bands.length; k++) bands[k].style.removeProperty('--fin-d');
    }, 900);
  }
  function pick(f) {
    if (FIN.indexOf(f) < 0 || f === html.getAttribute('data-finish')) return;
    try { localStorage.setItem(KEY, f); } catch (e) {}
    bleed();
    paint(f);
    if (window.gtag) { try { window.gtag('event', 'finish_pick', { finish: f }); } catch (e) {} }
  }
  try { localStorage.removeItem('ava_theme_mode'); } catch (e) {}
  paint(saved() || 'daylight');
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var b = e.target.closest('[data-finish-set]');
    if (b) { pick(b.getAttribute('data-finish-set')); return; }
    if (e.target.closest('[data-theme-pill]')) {
      var cur = FIN.indexOf(html.getAttribute('data-finish'));
      pick(FIN[(cur + 1) % FIN.length]);
    }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { paint(html.getAttribute('data-finish') || 'daylight'); });
})();
