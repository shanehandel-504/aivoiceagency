/* AI100X preview · rules.js · "Set a rule. Watch it follow it." and the sample-call player.
   Made-up example. Nothing here calls, texts, books or saves anything. DRAFT words. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var box = $('#sr');
  if (box) {
    var say = $('#sr-say'), out = $('#sr-out'), sms = $('#sr-sms');
    var on = function (k) { var i = box.querySelector('[data-rule="' + k + '"]'); return !!(i && i.checked); };
    var draw = function (flash) {
      var r;
      if (on('urgent')) r = ['No heat is urgent. I am getting the owner on the line now.', 'b', 'Live Transfer', 'To you, right now', 'URGENT. No heat. Caller is on the line for you.'];
      else if (on('area')) r = ['That town is outside our area, so I can\'t book it. I will pass your number to the team.', 'n', 'Not booked', 'Message taken', 'Caller outside our area. No heat. Number saved.'];
      else if (on('full')) r = ['Tuesday is full. I have Wednesday at 9. Want it?', 'g', 'Booked', 'Wednesday, 9 AM', 'BOOKED. No heat. Wednesday at 9 AM.'];
      else r = ['Yes. I have Tuesday at 10. Want it?', 'g', 'Booked', 'Tuesday, 10 AM', 'BOOKED. No heat. Tuesday at 10 AM.'];
      say.innerHTML = '<b>AI</b>'; say.appendChild(document.createTextNode(r[0]));
      out.innerHTML = '<span class="sheet-tag ' + r[1] + '"></span><span class="sheet-big"></span>';
      out.firstChild.textContent = r[2]; out.lastChild.textContent = r[3];
      sms.textContent = r[4];
      if (flash) [say, out, sms].forEach(function (e) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); });
    };
    box.addEventListener('change', function () { draw(true); });
    draw(false);
  }

  /* Sample call player. Recorded calls live on aivoiceagency.ai. Loads only on tap. */
  var pl = $('#player');
  if (pl) {
    var SRC = (location.pathname.indexOf('/ai100x/') === 0 ? '' : 'https://aivoiceagency.ai') + '/audio/samples/v4/heating.mp3';
    var a = null, fill = $('#player-fill'), time = $('#player-time');
    var fmt = function (s) { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); };
    var make = function () {
      a = new Audio(SRC); a.preload = 'auto';
      a.addEventListener('timeupdate', function () { if (a.duration) fill.style.width = (a.currentTime / a.duration * 100) + '%'; time.textContent = fmt(a.currentTime); });
      a.addEventListener('ended', function () { pl.classList.remove('on'); });
      a.addEventListener('pause', function () { pl.classList.remove('on'); });
      a.addEventListener('play', function () { pl.classList.add('on'); });
      a.addEventListener('error', function () { time.textContent = 'Call 414-240-8930'; });
    };
    pl.querySelector('[data-play]').addEventListener('click', function () { if (!a) make(); if (a.paused) a.play().catch(function () {}); else a.pause(); });
    pl.querySelector('[data-seek]').addEventListener('click', function (e) { if (!a || !a.duration) return; var r = this.getBoundingClientRect(); a.currentTime = (e.clientX - r.left) / r.width * a.duration; });
  }
})();
