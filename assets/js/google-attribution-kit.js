/* assets/js/google-attribution-kit.js · Google credit lines for any box that shows /api/google-pro-suite data.
   Vanilla JS, no packages, no build step. Load with <script src="/assets/js/google-attribution-kit.js" defer></script>
   and call window.GoogleAttributionKit.*. Box #2 on the three home pages loads it the first time a pill is tapped.
   The same file ships in the aichauffeur repo (assets/js/google-attribution-kit.js); keep both copies identical.

   Rules it keeps (Google Maps Platform attribution):
   - "Google Maps" stays one line, exact capitals, translate="no", inside the SAME box as the data.
   - Under any aerial video: "Photorealistic aerial view of [place] provided by Google Maps."
   - A grounded web answer's searchEntryPoint.renderedContent goes, untouched, into a Shadow DOM box.
   - "Works with" strips are plain text product names only. Never the Google "G" logo.

   GoogleAttributionKit.dataChip(box, { prefix: 'Source:', brand: 'Google Maps' }) -> adds the chip inside box, bottom-right
   GoogleAttributionKit.aerialCaption(videoEl, place)                            -> adds the caption under the video
   GoogleAttributionKit.groundedChip(box, renderedContent)                       -> Shadow DOM search chip
   GoogleAttributionKit.worksWithStrip(box)                                      -> plain-text strip
   GoogleAttributionKit.forResult(box, json)                                     -> picks the right one for an endpoint answer */
(function () {
  'use strict';
  var WORKS_WITH = 'Works with Google Calendar \u00b7 Google Maps \u00b7 Gmail \u00b7 Google Drive \u00b7 Google Sheets';

  function brandSpan(text) {
    var s = document.createElement('span');
    s.setAttribute('translate', 'no');
    s.className = 'gak-brand';
    s.style.cssText = 'font-weight:600;white-space:nowrap';
    s.textContent = text || 'Google Maps';
    return s;
  }

  function dataChip(box, opts) {
    if (!box) return null;
    opts = opts || {};
    var old = box.querySelector(':scope > .gak-chip');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'gak-chip';
    el.style.cssText = 'display:flex;justify-content:flex-end;align-items:center;gap:6px;font-size:12px;line-height:1.4;opacity:.86;margin-top:8px;white-space:nowrap';
    var pre = document.createElement('span');
    pre.textContent = opts.prefix == null ? 'Source:' : opts.prefix;
    el.appendChild(pre);
    el.appendChild(brandSpan(opts.brand || 'Google Maps'));
    box.appendChild(el);
    return el;
  }

  function aerialCaption(video, place) {
    if (!video || !video.parentNode) return null;
    var next = video.nextElementSibling;
    if (next && next.classList.contains('gak-aerial')) next.remove();
    var p = document.createElement('p');
    p.className = 'gak-aerial';
    p.style.cssText = 'font-size:12px;line-height:1.4;opacity:.86;margin:6px 0 0';
    p.appendChild(document.createTextNode('Photorealistic aerial view of ' + String(place || 'this place') + ' provided by '));
    p.appendChild(brandSpan('Google Maps'));
    p.appendChild(document.createTextNode('.'));
    video.insertAdjacentElement('afterend', p);
    return p;
  }

  function groundedChip(box, renderedContent) {
    if (!box || !renderedContent) return null;
    var host = document.createElement('div');
    host.className = 'gak-grounded';
    host.style.marginTop = '8px';
    box.appendChild(host);
    if (host.attachShadow) {
      host.attachShadow({ mode: 'open' }).innerHTML = String(renderedContent); // Google's own markup, kept as sent
    } else {
      var f = document.createElement('iframe');
      f.setAttribute('sandbox', '');
      f.style.cssText = 'border:0;width:100%;height:56px';
      f.srcdoc = String(renderedContent);
      host.appendChild(f);
    }
    return host;
  }

  function worksWithStrip(box) {
    if (!box) return null;
    var p = document.createElement('p');
    p.className = 'gak-works-with';
    p.style.cssText = 'font-size:14px;line-height:1.5;margin:8px 0';
    p.textContent = WORKS_WITH;
    box.appendChild(p);
    return p;
  }

  function forResult(box, json) {
    if (!box || !json) return null;
    if (json.action === 'aerial' && json.video) {
      var v = box.querySelector('video');
      if (v) aerialCaption(v, json.place);
    }
    return dataChip(box, { brand: json.attribution || 'Google Maps' });
  }

  window.GoogleAttributionKit = { dataChip: dataChip, aerialCaption: aerialCaption, groundedChip: groundedChip, worksWithStrip: worksWithStrip, forResult: forResult, WORKS_WITH: WORKS_WITH };
})();
