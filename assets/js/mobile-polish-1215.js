/* TAP TO WATCH WITH SOUND (Dec 15 2026 · 1215a). The 35-second card loops muted with its poster painted
   underneath (never a black box on iPhone). One tap plays it from the start with sound and controls;
   at the end it goes back to the silent loop. Hidden while the 45-second live call film is playing. */
(function () {
  var f = document.querySelector('[data-xv]');
  var pill = f && f.querySelector('[data-xv-sound]');
  if (!pill) return;
  var v = f.querySelector('video'), live = f.querySelector('[data-xv-live]');
  function quiet() {
    delete v.dataset.snd; v.muted = true; v.loop = true; v.controls = false;
    pill.hidden = !!v.dataset.live;
  }
  pill.addEventListener('click', function () {
    if (v.dataset.live && live) live.click();
    v.dataset.snd = '1'; v.loop = false; v.muted = false; v.controls = true;
    try { v.currentTime = 0; } catch (e) {}
    var p = v.play(); if (p && p.catch) p.catch(function () { v.controls = true; });
    pill.hidden = true;
    if (window.va) window.va('event', { name: 'xv_sound_play' });
  });
  v.addEventListener('ended', function () { if (v.dataset.snd) { quiet(); var p = v.play(); if (p && p.catch) p.catch(function () {}); } });
  if (live) live.addEventListener('click', function () { setTimeout(function () { if (v.dataset.live) { delete v.dataset.snd; v.controls = false; pill.hidden = true; } else quiet(); }, 0); });
})();
