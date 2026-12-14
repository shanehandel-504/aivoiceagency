/* Daylight | Obsidian pill. Phones default to Daylight, desktops (1024px+) to Obsidian.
   One tap switches and saves the pick as localStorage "ava_theme_mode". No layout change. */
(function () {
  var KEY = 'ava_theme_mode', html = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(min-width:1024px)') : null;
  function saved() { try { var m = localStorage.getItem(KEY); return (m === 'daylight' || m === 'obsidian') ? m : null; } catch (e) { return null; } }
  function auto() { return mq && mq.matches ? 'obsidian' : 'daylight'; }
  function paint(m) {
    html.setAttribute('data-theme', m);
    var pills = document.querySelectorAll('[data-theme-pill]');
    for (var i = 0; i < pills.length; i++) {
      pills[i].setAttribute('aria-pressed', m === 'obsidian' ? 'true' : 'false');
      var ls = pills[i].querySelectorAll('.tm-l');
      for (var j = 0; j < ls.length; j++) ls[j].classList.toggle('on', ls[j].getAttribute('data-m') === m);
    }
  }
  function current() { return saved() || auto(); }
  paint(current());
  if (mq) { var on = function () { if (!saved()) paint(auto()); }; if (mq.addEventListener) mq.addEventListener('change', on); else if (mq.addListener) mq.addListener(on); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-theme-pill]') : null;
    if (!b) return;
    var next = html.getAttribute('data-theme') === 'obsidian' ? 'daylight' : 'obsidian';
    try { localStorage.setItem(KEY, next); } catch (err) {}
    paint(next);
  });
})();
