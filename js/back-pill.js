/* back-pill.js · Dec 2 2026 · "Back to your page" pill.
   A client portal links here with ?back=<path or allowed URL>. The pill floats top left, survives clicks
   around the site (sessionStorage), and takes her straight back. Vanilla, no layout shift. */
(function () {
  var KEY = 'ava-back-v1';
  function ok(b) {
    if (!b || b.length > 300) return null;
    if (/^\/(?!\/)[\w\-\/.~%]*$/.test(b)) return b;
    try {
      var u = new URL(b);
      if (u.protocol !== 'https:' && u.origin !== location.origin) return null;
      if (u.origin === location.origin) return u.pathname;
      if (/^(www\.)?aivoiceagency\.ai$/.test(u.hostname)) return 'https://aivoiceagency.ai' + u.pathname;
    } catch (e) {}
    return null;
  }
  var b = null, q;
  try {
    q = new URLSearchParams(location.search);
    b = ok(q.get('back'));
    if (b) {
      sessionStorage.setItem(KEY, b);
      q.delete('back');
      var s = q.toString();
      history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash);
    } else b = ok(sessionStorage.getItem(KEY));
  } catch (e) {}
  if (!b) return;
  var here = location.pathname.replace(/\/+$/, '/');
  if (b.charAt(0) === '/' && b.replace(/\/+$/, '/') === here) return;

  function draw() {
    if (document.getElementById('ava-back')) return;
    var css = document.createElement('style');
    css.textContent =
      '#ava-back{position:fixed;z-index:2147483000;left:max(12px,env(safe-area-inset-left));top:calc(12px + env(safe-area-inset-top));' +
      'display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 16px 0 12px;border-radius:999px;' +
      'background:rgba(10,10,15,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);' +
      'border:1px solid rgba(255,255,255,.14);border-top-color:rgba(255,255,255,.24);color:#EEF0F4;' +
      'font:600 14px/1 "Space Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.01em;text-decoration:none;' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 10px 28px -8px rgba(0,0,0,.75),0 0 0 1px rgba(0,0,0,.25);' +
      'opacity:0;transform:translateY(-6px);transition:opacity .25s ease,transform .25s ease,border-color .2s ease}' +
      '#ava-back.in{opacity:1;transform:none}' +
      '#ava-back:hover,#ava-back:focus-visible{border-color:rgba(0,212,255,.6);outline:none}' +
      '#ava-back svg{width:16px;height:16px;flex:none;color:#00D4FF}' +
      '@media (prefers-reduced-motion:reduce){#ava-back{transition:none}}' +
      '@media print{#ava-back{display:none}}' +
      '@media (max-width:420px){#ava-back{height:38px;gap:5px;padding:0 12px 0 9px;font-size:13px;letter-spacing:0;background:rgba(10,10,15,.97)}#ava-back svg{width:15px;height:15px}}' +
      '@media (max-width:340px){#ava-back .l{display:none}}';
    document.head.appendChild(css);
    var a = document.createElement('a');
    a.id = 'ava-back'; a.href = b; a.setAttribute('data-event', 'back_to_portal');
    a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg><span>Back<span class="l"> to your page</span></span>';
    document.body.appendChild(a);
    requestAnimationFrame(function () { requestAnimationFrame(function () { a.className = 'in'; }); });
    // the pill takes the logo's slot: hide a site logo it would half cover
    try {
      var pr = a.getBoundingClientRect();
      Array.prototype.forEach.call(document.querySelectorAll('header a[href="/"], header a[href="./"], header [class*="logo"], header [class*="brand"], nav a[href="/"]'), function (n) {
        var r = n.getBoundingClientRect();
        if (r.width && r.top < pr.bottom + 8 && r.bottom > pr.top - 8 && r.left < pr.right + 4 && r.left < 260) n.style.visibility = 'hidden';
      });
    } catch (e) {}
  }
  if (document.body) draw(); else document.addEventListener('DOMContentLoaded', draw);
})();
