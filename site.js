/* ============================================================
   AI Voice Agency — shared site.js
   Mobile menu · hero gate · CTA glow · counters · sticky CTA
   ============================================================ */

if ('scrollRestoration' in history) { history.scrollRestoration = 'manual'; }

// Land on the hero and HOLD it. A persisted #live-call hash (left in the URL
// after tapping "GET CALLED NOW") used to make the browser smooth-scroll past
// the hero straight to the form on every reload — too fast to read the hero.
// Strip any hash and pin to the top before paint; in-page CTAs smooth-scroll
// on click instead (see the anchor handler below). No auto-scroll on load.
if (window.location.hash) {
  history.replaceState(null, '', window.location.pathname + window.location.search);
}
window.scrollTo(0, 0);
window.addEventListener('load', function() { window.scrollTo(0, 0); });

(function() {
  'use strict';

  // Mobile nav toggle
  var menuToggle = document.getElementById('menuToggle');
  var navLinks = document.getElementById('navLinks');
  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', function() {
      navLinks.classList.toggle('open');
      menuToggle.textContent = navLinks.classList.contains('open') ? 'Close ✕' : 'Menu →';
    });
    navLinks.querySelectorAll('a').forEach(function(a) {
      a.addEventListener('click', function() {
        navLinks.classList.remove('open');
        menuToggle.textContent = 'Menu →';
      });
    });
  }

  // Smooth-scroll in-page anchors ("GET CALLED NOW" → live-call form, nav
  // sections, etc.) to their target WITHOUT writing the hash to the URL. That
  // keeps the hero landing clean on every reload — no auto-scroll to the form.
  var NAV_OFFSET = 72; // fixed nav (56px) + breathing room
  document.addEventListener('click', function(e) {
    var link = e.target.closest('a[href^="#"]');
    if (!link) return;
    var id = link.getAttribute('href').slice(1);
    if (!id) return;
    var target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    var y = window.scrollY + target.getBoundingClientRect().top - NAV_OFFSET;
    window.scrollTo({ top: y < 0 ? 0 : y, behavior: 'smooth' });
  }, false);

  // Hero line rise + cyan flicker — once per session, motion-safe
  // ONE RUN v1 (2026-11-02): reduced motion never gets hero-animate. With it, styles.css held every .hero-line at
  // opacity 0 while its reduced-motion rule killed the rise, so the first page of a session showed no headline.
  if (!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      && !sessionStorage.getItem('avaHeroAnimated')) {
    document.body.classList.add('hero-animate');
    setTimeout(function() {
      var cyan = document.querySelector('.hero-line-cyan');
      if (cyan) cyan.classList.add('flicker');
    }, 700);
    sessionStorage.setItem('avaHeroAnimated', '1');
  }

  // Haptic feedback + visual tap fallback on primary CTAs (PR #27).
  // pointerdown (not click) so iOS Safari fires it; vibrate is feature-
  // detected and silently no-ops on unsupported platforms. Visual fallback
  // (.tap-feedback class) works everywhere via CSS keyframe; if a Signal
  // Stack V2 sits near the button, it gets a one-shot sweep.
  var HAPTIC_SELECTOR = 'a[href*="leadconnectorhq.com"], a[href^="/book"], a[href^="tel:"], .cta-primary, .btn-primary, .btn-ghost, .contact-cta-btn, .demo-phone';
  document.addEventListener('pointerdown', function(e) {
    var btn = e.target.closest(HAPTIC_SELECTOR);
    if (!btn) return;
    if ('vibrate' in navigator) {
      try { navigator.vibrate(15); } catch (_) {}
    }
    btn.classList.add('tap-feedback');
    var nearbyStack = btn.querySelector('.signal-stack-v2') ||
                      (btn.parentElement && btn.parentElement.querySelector('.signal-stack-v2'));
    if (nearbyStack) {
      nearbyStack.classList.add('active-sweep');
      setTimeout(function() { nearbyStack.classList.remove('active-sweep'); }, 600);
    }
    setTimeout(function() { btn.classList.remove('tap-feedback'); }, 220);
  }, { passive: true });

  if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.cta-primary').forEach(function(btn) {
      btn.addEventListener('mousemove', function(e) {
        var rect = btn.getBoundingClientRect();
        var x = ((e.clientX - rect.left) / rect.width) * 100;
        var y = ((e.clientY - rect.top) / rect.height) * 100;
        btn.style.setProperty('--glow-x', x + '%');
        btn.style.setProperty('--glow-y', y + '%');
        btn.style.setProperty('--glow-opacity', '1');
      });
      btn.addEventListener('mouseleave', function() {
        btn.style.setProperty('--glow-opacity', '0');
      });
    });
  }

  // Stats count-up on scroll-into-view (once per session, motion-safe)
  // Supports data-target (required), data-prefix, data-suffix, data-duration
  if (!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      && !sessionStorage.getItem('avaStatsAnimated')) {
    var stats = document.querySelectorAll('.stat-number');
    if (stats.length && 'IntersectionObserver' in window) {
      var statsObserver = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          var target = parseInt(el.getAttribute('data-target'), 10);
          var prefix = el.getAttribute('data-prefix') || '';
          var suffix = el.getAttribute('data-suffix') || '';
          var duration = parseInt(el.getAttribute('data-duration'), 10) || 1500;
          var start = null;
          el.textContent = prefix + '0' + suffix;
          function step(ts) {
            if (!start) start = ts;
            var progress = Math.min((ts - start) / duration, 1);
            var eased = 1 - Math.pow(1 - progress, 3);
            el.textContent = prefix + Math.floor(eased * target) + suffix;
            if (progress < 1) requestAnimationFrame(step);
            else el.textContent = prefix + target + suffix;
          }
          requestAnimationFrame(step);
          statsObserver.unobserve(el);
        });
      }, { threshold: 0.4 });
      stats.forEach(function(s) { statsObserver.observe(s); });
      sessionStorage.setItem('avaStatsAnimated', '1');
    }
  }

  // $126K BLEED COUNTER — hero centerpiece animation
  // Count up $0 → $126,000 over ~3s, then slow creep (~$1-3/sec) while visible.
  (function bleedCounter() {
    var module = document.getElementById('bleed-counter');
    if (!module) return;
    var value = document.getElementById('bleed-value');
    var liveDot = module.querySelector('.counter-live-dot');
    if (!value) return;

    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var FINAL = 126000;
    var formatted = '$' + FINAL.toLocaleString('en-US');

    function format(n) { return '$' + n.toLocaleString('en-US'); }

    function reveal() {
      value.classList.remove('alarm');
      value.classList.add('locked');
      module.classList.add('locked-border');
      if (liveDot) liveDot.classList.add('on');
    }

    if (reduced) {
      value.textContent = formatted;
      reveal();
      startCreep(FINAL);
      return;
    }

    value.classList.add('alarm');
    value.textContent = '$0';

    function startCountUp() {
      var t0 = performance.now();
      var DURATION = 3000;
      function tick(ts) {
        var elapsed = ts - t0;
        var p = Math.min(elapsed / DURATION, 1);
        // easeOutCubic — fast start, settled end so the slam feels intentional
        var eased = 1 - Math.pow(1 - p, 3);
        var current = Math.floor(eased * FINAL);
        value.textContent = format(current);
        if (p < 1) {
          requestAnimationFrame(tick);
          return;
        }
        value.textContent = formatted;
        value.classList.add('slam');
        setTimeout(function() {
          value.classList.remove('alarm');
          value.classList.add('locked');
          module.classList.add('locked-border');
        }, 150);
        setTimeout(function() { value.classList.add('pulse'); }, 350);
        setTimeout(function() {
          if (liveDot) liveDot.classList.add('on');
          startCreep(FINAL);
        }, 900);
      }
      requestAnimationFrame(tick);
    }

    // Slow creep — adds $1-3 every ~1s while the counter is visible. Visibility
    // gate prevents the number from running off-screen when the user scrolls away.
    function startCreep(startVal) {
      var current = startVal;
      var visible = true;
      if ('IntersectionObserver' in window) {
        var visIo = new IntersectionObserver(function(entries) {
          visible = entries[0].isIntersecting;
        }, { threshold: 0.1 });
        visIo.observe(module);
      }
      setInterval(function() {
        if (!visible) return;
        current += Math.floor(Math.random() * 3) + 1;
        value.textContent = format(current);
        value.classList.remove('creep');
        // force reflow so the animation restarts each tick
        void value.offsetWidth;
        value.classList.add('creep');
      }, 1000);
    }

    // Fire only when the counter actually enters viewport.
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function(entries, obs) {
        if (entries[0].isIntersecting) {
          startCountUp();
          obs.disconnect();
        }
      }, { threshold: 0.5 });
      io.observe(module);
    } else {
      startCountUp();
    }
  })();

  // Live timestamp on system status badge
  function updateBadge() {
    var badges = document.querySelectorAll('#status-badge');
    if (!badges.length) return;
    var now = new Date();
    var hours = now.getHours();
    var minutes = String(now.getMinutes()).padStart(2, '0');
    var ampm = hours >= 12 ? 'PM' : 'AM';
    var h12 = hours % 12 || 12;
    var tz = 'LOCAL';
    try {
      var resolvedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (resolvedTz.indexOf('Chicago') !== -1) tz = 'CDT';
    } catch (e) {}
    var timeStr = h12 + ':' + minutes + ' ' + ampm + ' ' + tz;
    badges.forEach(function(b) {
      b.textContent = '// SYSTEM ONLINE — CALL LINE ACTIVE — ' + timeStr;
    });
  }
  updateBadge();
  setInterval(updateBadge, 60000);

  // H2 underline draw on scroll-into-view
  if ('IntersectionObserver' in window) {
    var headings = document.querySelectorAll('.section-title');
    if (headings.length) {
      var headingObserver = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            headingObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.5 });
      headings.forEach(function(h) { headingObserver.observe(h); });
    }
  }

  // HEAR AVA ANSWER — audio sample cards (homepage)
  // Click plays sample; pauses any other playing card; 404 falls back to "Audio coming soon" tag.
  (function audioCards() {
    var cards = document.querySelectorAll('.audio-card[data-src]');
    if (!cards.length) return;
    var current = null;

    function checkExists(src) {
      return fetch(src, { method: 'HEAD' }).then(function(r) {
        return r.ok;
      }).catch(function() {
        return false;
      });
    }

    cards.forEach(function(card) {
      var audio = null;
      card.addEventListener('click', function() {
        var src = card.getAttribute('data-src');

        // Pause whatever's currently playing
        if (current && current.card !== card) {
          current.audio.pause();
          current.audio.currentTime = 0;
          current.card.classList.remove('playing');
          current = null;
        }

        // Toggle off if this card was already playing
        if (audio && !audio.paused) {
          audio.pause();
          audio.currentTime = 0;
          card.classList.remove('playing');
          current = null;
          return;
        }

        // Lazily check + load
        if (card.classList.contains('coming-soon')) return;
        if (audio) {
          card.classList.add('playing');
          audio.play().catch(function() {});
          current = { card: card, audio: audio };
          return;
        }

        checkExists(src).then(function(ok) {
          if (!ok) {
            card.classList.add('coming-soon');
            return;
          }
          audio = new Audio(src);
          audio.addEventListener('ended', function() {
            card.classList.remove('playing');
            current = null;
          });
          card.classList.add('playing');
          audio.play().catch(function() {
            card.classList.remove('playing');
            card.classList.add('coming-soon');
          });
          current = { card: card, audio: audio };
        });
      });
    });
  })();

  // Mobile sticky CTA visibility — always-on past 50% of viewport
  var stickyCta = document.getElementById('mobile-cta');
  if (stickyCta) {
    function updateStickyCta() {
      var scrolled = window.scrollY > window.innerHeight * 0.5;
      if (scrolled) stickyCta.classList.add('visible');
      else stickyCta.classList.remove('visible');
    }
    window.addEventListener('scroll', updateStickyCta, { passive: true });
    updateStickyCta();

    // Block T: where the page has BOTH the sticky bar and the live-call form,
    // hide the bar whenever any part of the form is in view so its own submit
    // button can't be mistaken for the floating CTA. Restores on exit. The CSS
    // (.form-hidden) uses a 200ms opacity fade, instant under reduced-motion.
    var liveCallForm = document.getElementById('live-call');
    if (liveCallForm && 'IntersectionObserver' in window) {
      var formIo = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          if (entry.isIntersecting) stickyCta.classList.add('form-hidden');
          else stickyCta.classList.remove('form-hidden');
        });
      }, { threshold: 0 });
      formIo.observe(liveCallForm);
    }
  }

  // PUSH TO CALL (2026-10-08). No page asks for a number and nothing in this
  // file posts anywhere: the call-me form and its webhook are gone. The live
  // pages ship the call block in their own HTML. This only covers a page that
  // still carries the old widget markup (the archived copies under /legacy),
  // so a visitor there gets the same one tap instead of a dead form.
  (function pushToCall() {
    var widgets = document.querySelectorAll('[data-live-call-widget]');
    if (!widgets.length) return;
    widgets.forEach(function(widget) {
      widget.removeAttribute('data-live-call-widget');
      widget.innerHTML =
        '<div class="lcw-header"><div class="lcw-status">Hear AVA answer. Call from your phone.</div></div>' +
        '<a class="lcw-submit" style="text-decoration:none" href="tel:+14142408930" data-event="tel_tap_widget">Call AVA</a>' +
        '<a href="tel:+14142408930" data-event="tel_tap_widget_number" aria-label="Call 414-240-8930" ' +
        'style="display:inline-flex;align-items:center;min-height:44px;margin-top:12px;font-size:28px;font-weight:600;letter-spacing:.02em;color:inherit;text-decoration:none">414-240-8930</a>';
    });
  })();
})();
