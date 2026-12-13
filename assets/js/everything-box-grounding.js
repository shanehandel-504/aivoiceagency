/* everything-box-grounding.js · source chips for live web answers in the Ask boxes, plain vanilla JS.
   When /api/ask answers from a live web search (mode "grounded"), the reply carries the web pages it used
   (sources: [{ title, url }]) and the search suggestions block (suggest: HTML). This file shows both
   under the answer, inside a Shadow DOM so the suggestion block's own styles stay inside it and the
   page's styles stay outside it. It shows nothing when a reply has no sources (every brain answer).
   Used by everything-box.js, free-info-box.js and everything-box-aic.js:
     window.AskGrounding.render(answerElement, reply)  -> true when it drew the chips, else false */
(function () {
  'use strict';
  if (window.AskGrounding) return;

  var CSS = ':host{display:block;margin-top:10px}' +
    '.tray{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font:500 13px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:inherit}' +
    '.lbl{opacity:.75;margin-right:2px}' +
    'a.chip{display:inline-flex;align-items:center;max-width:100%;padding:4px 10px;border:1px solid currentColor;border-radius:999px;color:inherit;text-decoration:none;opacity:.9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    'a.chip:hover,a.chip:focus-visible{opacity:1;text-decoration:underline;text-underline-offset:3px}' +
    'a.chip:focus-visible{outline:2px solid currentColor;outline-offset:2px}' +
    '.sugg{flex-basis:100%;margin-top:6px;overflow-x:auto}';

  /* keep only plain markup and styles from the suggestion block: no scripts, frames or inline handlers */
  function clean(html) {
    var t = document.createElement('template');
    t.innerHTML = String(html || '');
    var bad = t.content.querySelectorAll('script,iframe,object,embed,form,input,button,link[rel="import"],meta,base');
    for (var i = 0; i < bad.length; i++) bad[i].remove();
    var all = t.content.querySelectorAll('*');
    for (var j = 0; j < all.length; j++) {
      var el = all[j];
      for (var k = el.attributes.length - 1; k >= 0; k--) {
        var a = el.attributes[k], n = a.name.toLowerCase(), v = String(a.value || '').trim().toLowerCase();
        if (n.indexOf('on') === 0 || ((n === 'href' || n === 'src' || n === 'xlink:href') && v.indexOf('javascript:') === 0)) el.removeAttribute(a.name);
      }
      if (el.tagName === 'A') { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener nofollow'); }
    }
    return t.content;
  }

  function render(host, reply) {
    if (!host || !reply) return false;
    var list = (reply.sources || []).filter(function (s) { return s && /^https:\/\//.test(s.url || s.uri || ''); });
    if (!list.length) return false;
    var old = host.querySelector(':scope > .ask-grounding'); if (old) old.remove();
    var box = document.createElement('div'); box.className = 'ask-grounding';
    var root = box.attachShadow ? box.attachShadow({ mode: 'open' }) : box;
    var st = document.createElement('style'); st.textContent = CSS; root.appendChild(st);
    var tray = document.createElement('div'); tray.className = 'tray'; tray.setAttribute('role', 'group'); tray.setAttribute('aria-label', 'Web sources');
    var lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = 'Sources:'; tray.appendChild(lbl);
    list.slice(0, 4).forEach(function (s) {
      var a = document.createElement('a'); a.className = 'chip';
      a.href = s.url || s.uri; a.target = '_blank'; a.rel = 'noopener nofollow';
      a.textContent = s.title || (function () { try { return new URL(a.href).hostname; } catch (e) { return 'Source'; } })();
      tray.appendChild(a);
    });
    if (reply.suggest) {
      var sg = document.createElement('div'); sg.className = 'sugg'; sg.appendChild(clean(reply.suggest)); tray.appendChild(sg);
    }
    root.appendChild(tray);
    host.appendChild(box);
    return true;
  }

  window.AskGrounding = { render: render };
})();
