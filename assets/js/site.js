/* Ukrainian East Village v3 · site behaviour. Vanilla JS, no libraries, nothing is sent anywhere.
   Every effect below only adds to content that is already in the HTML: without JS, or with
   reduced motion, the pages read top to bottom as plain, complete documents. */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.remove('no-js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var smooth = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  var range = function (p, a, b) { return smooth((p - a) / (b - a)); };

  /* ---- Split words: wrap each word in a mask so it can rise into place ---- */
  var wordIndex = 0;
  function splitNode(node) {
    [].slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType === 3) {
        var parts = n.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
        parts.forEach(function (w) {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
          var o = document.createElement('span'); o.className = 'sw';
          var i = document.createElement('span'); i.className = 'sw__i'; i.style.setProperty('--i', wordIndex++);
          i.textContent = w; o.appendChild(i); frag.appendChild(o);
        });
        n.parentNode.replaceChild(frag, n);
      } else if (n.nodeType === 1) { splitNode(n); }
    });
  }
  var splits = [].slice.call(document.querySelectorAll('[data-split]'));
  if (!reduce) splits.forEach(function (el) { wordIndex = 0; splitNode(el); });
  var revealNow = function (el) { el.classList.add('is-in'); };

  /* ---- Intro: stitches, wordmark, a held beat, then the cloth lifts (2.85 s). Once per session. ---- */
  var intro = document.querySelector('.intro');
  var nowSplits = splits.filter(function (el) { return el.hasAttribute('data-split-now'); });
  function opening(delay) {
    setTimeout(function () { doc.classList.remove('pre-settle'); }, Math.max(0, delay - 250));
    setTimeout(function () { nowSplits.forEach(revealNow); }, delay);
  }
  if (intro && doc.classList.contains('intro-on')) {
    var done = false, lifted = false;
    var LIFT = reduce ? 700 : 2100;
    var end = function () { if (done) return; done = true; intro.remove(); doc.classList.remove('intro-on'); };
    var liftT = setTimeout(function () { lifted = true; opening(reduce ? 0 : 280); }, LIFT);
    var skip = function (e) {
      if (lifted || done) return;
      if (e && e.type === 'keydown' && e.key !== 'Escape' && e.key !== 'Enter' && e.key !== ' ') return;
      lifted = true; clearTimeout(liftT);
      intro.classList.add('is-skip'); opening(200);
    };
    intro.addEventListener('click', skip);
    window.addEventListener('keydown', skip);
    intro.addEventListener('animationend', function (e) { if (e.target === intro) end(); });
    setTimeout(end, 4200); /* safety net */
  } else {
    if (intro) intro.remove();
    opening(reduce ? 0 : 120);
  }

  /* ---- Reveal headings on scroll ---- */
  var later = splits.filter(function (el) { return !el.hasAttribute('data-split-now'); });
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { revealNow(en.target); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -12% 0px' });
    later.forEach(function (el) { io.observe(el); });
  } else { splits.forEach(revealNow); }

  /* ---- Header: transparent over a dark opening, night over dark sections, paper elsewhere ---- */
  var header = document.querySelector('[data-header]');
  var darks = [].slice.call(document.querySelectorAll('main .dk, .footer'));
  function headerState() {
    if (!header) return;
    var y = window.scrollY, hh = header.offsetHeight, dark = false;
    for (var i = 0; i < darks.length; i++) { var r = darks[i].getBoundingClientRect(); if (r.top <= hh && r.bottom > hh) { dark = true; break; } }
    header.classList.toggle('is-solid', y > 24);
    header.classList.toggle('is-dark', y > 24 && dark);
  }

  /* ---- Mobile navigation ---- */
  var mnav = document.getElementById('mnav');
  var opener = document.querySelector('[data-menu-open]');
  var closer = document.querySelector('[data-menu-close]');
  function setMenu(open) {
    if (!mnav) return;
    mnav.classList.toggle('is-open', open);
    mnav.setAttribute('aria-hidden', String(!open));
    if (opener) opener.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    var f = open ? closer : opener; if (f) f.focus();
  }
  if (opener) opener.addEventListener('click', function () { setMenu(true); });
  if (closer) closer.addEventListener('click', function () { setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mnav && mnav.classList.contains('is-open')) setMenu(false); });

  /* ---- Open now, in New York time. Mon–Fri 4–10 pm, Sat–Sun 12–10 pm. ---- */
  var HOURS = { 0: [12, 22], 1: [16, 22], 2: [16, 22], 3: [16, 22], 4: [16, 22], 5: [16, 22], 6: [12, 22] };
  try {
    var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
    var o = {}; parts.forEach(function (p) { o[p.type] = p.value; });
    var day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday);
    var h = (parseInt(o.hour, 10) % 24) + parseInt(o.minute, 10) / 60;
    var fmt = function (x) { return x === 12 ? '12 noon' : (x > 12 ? (x - 12) + ' pm' : x + ' am'); };
    var today = HOURS[day], open = h >= today[0] && h < today[1], text;
    if (open) text = 'Open now, until ' + fmt(today[1]);
    else if (h < today[0]) text = 'Opens today at ' + fmt(today[0]);
    else text = 'Closed now, opens tomorrow at ' + fmt(HOURS[(day + 1) % 7][0]);
    document.querySelectorAll('[data-status]').forEach(function (el) { el.textContent = text; el.classList.toggle('is-closed', !open); });
    document.querySelectorAll('.hours tr[data-day="' + day + '"]').forEach(function (tr) { tr.classList.add('is-today'); });
  } catch (e) { /* the static text stays */ }

  /* ---- Toast for things the concept does not do ---- */
  var toast = document.querySelector('.toast'), tId;
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-toast]'); if (!b || !toast) return;
    e.preventDefault(); toast.textContent = b.getAttribute('data-toast'); toast.classList.add('is-on');
    clearTimeout(tId); tId = setTimeout(function () { toast.classList.remove('is-on'); }, 3600);
  });

  /* ---- Everything that follows the scroll runs in one rAF ---- */
  var tasks = [], sizers = [], ticking = false;
  function frame() { ticking = false; headerState(); for (var i = 0; i < tasks.length; i++) tasks[i](); }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', function () { sizers.forEach(function (f) { f(); }); request(); });

  /* ---- Events hall: a slideshow that plays itself. Never pins the page ----
     Each slide holds for DUR while the thread under its tab fills (CSS animation); when the thread
     is full the next photo wipes up and settles. Tabs jump straight to a slide. Pauses while hovered,
     while a tab has keyboard focus, off screen and in a hidden browser tab; the pause button stops it.
     Reduced motion: no autoplay at all, the visitor steps through with the tabs. */
  document.querySelectorAll('[data-hall]').forEach(function (sec) {
    var layers = [].slice.call(sec.querySelectorAll('[data-stage]'));
    var tabs = [].slice.call(sec.querySelectorAll('[data-go]'));
    var cap = sec.querySelector('.hall__cap');
    var pauseBtn = sec.querySelector('[data-pause]');
    if (!layers.length || !tabs.length) return;
    var DUR = 6500, cur = 0, z = 1, tidy, stopped = reduce, hover = false, focus = false, seen = true;
    sec.style.setProperty('--hall-dur', DUR + 'ms');
    layers[0].style.zIndex = z;
    if (reduce) { sec.classList.add('is-still', 'is-stopped'); pauseBtn.setAttribute('aria-label', 'Play the slideshow'); }
    /* warm the next photos once the page has settled, so a wipe never reveals an empty frame */
    window.addEventListener('load', function () { layers.forEach(function (l) { var im = l.querySelector('img'); if (im) im.loading = 'eager'; }); });
    var state = function () {
      var paused = stopped || hover || focus || !seen || document.hidden;
      sec.classList.toggle('is-paused', paused);
    };
    var go = function (k, byUser) {
      k = (k + layers.length) % layers.length;
      if (k === cur) return;
      var L = layers[k];
      if (L.classList.contains('is-on')) { L.classList.remove('is-on'); void L.offsetWidth; }
      L.style.zIndex = ++z; L.classList.add('is-on');
      clearTimeout(tidy); /* z stays below the shade (10): it resets to 1 once each wipe lands */
      tidy = setTimeout(function () { layers.forEach(function (l, i) { if (i !== k) { l.classList.remove('is-on'); l.style.zIndex = ''; } }); L.style.zIndex = z = 1; }, 1400);
      tabs.forEach(function (t, i) {
        t.classList.toggle('is-done', i < k);
        t.classList.remove('is-active');
        if (i === k) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
      });
      void tabs[k].offsetWidth; /* restart the thread */
      tabs[k].classList.add('is-active');
      cur = k;
      var d = tabs[k].querySelector('[data-cap]');
      if (cap && d) {
        cap.setAttribute('aria-live', byUser ? 'polite' : 'off');
        cap.style.opacity = 0;
        var t = tabs[k].querySelector('.htab__t');
        setTimeout(function () { cap.innerHTML = ''; var b = document.createElement('span'); b.className = 'hall__capt'; b.textContent = t ? t.textContent : ''; cap.appendChild(b); cap.appendChild(document.createTextNode(d.textContent)); cap.style.opacity = 1; }, byUser ? 0 : 350);
      }
      /* phones: keep the active tab in view inside its row, without moving the page */
      var row = tabs[k].closest('.hall__tabs');
      if (row && row.scrollWidth > row.clientWidth) {
        var li = tabs[k].parentNode;
        row.scrollTo({ left: Math.max(0, li.offsetLeft - row.clientWidth / 2 + li.offsetWidth / 2), behavior: reduce ? 'auto' : 'smooth' });
      }
    };
    if (cap) cap.style.transition = 'opacity 0.35s ease';
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { go(i, true); });
      t.querySelector('.htab__bar i').addEventListener('animationend', function () {
        if (i === cur && !stopped) go(cur + 1, false);
      });
    });
    var rail = sec.querySelector('.hall__rail');
    if (fine) {
      rail.addEventListener('mouseenter', function () { hover = true; state(); });
      rail.addEventListener('mouseleave', function () { hover = false; state(); });
    }
    rail.addEventListener('focusin', function (e) { focus = e.target.matches(':focus-visible'); state(); });
    rail.addEventListener('focusout', function () { focus = false; state(); });
    pauseBtn.addEventListener('click', function () {
      stopped = !stopped;
      sec.classList.toggle('is-stopped', stopped);
      if (!stopped) sec.classList.remove('is-still');
      pauseBtn.setAttribute('aria-label', stopped ? 'Play the slideshow' : 'Pause the slideshow');
      if (!stopped && reduce) { var a = tabs[cur]; a.classList.remove('is-active'); void a.offsetWidth; a.classList.add('is-active'); }
      state();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { seen = en[0].intersectionRatio > 0.35; state(); }, { threshold: [0, 0.35, 0.6] }).observe(sec);
    }
    document.addEventListener('visibilitychange', state);
    state();
  });

  /* ---- Dish reel: pinned horizontal scroll on wide screens ---- */
  document.querySelectorAll('[data-reel]').forEach(function (sec) {
    var track = sec.querySelector('.reel__track'), vp = sec.querySelector('.reel__viewport');
    var thread = sec.querySelector('.reel__thread span');
    var imgs = [].slice.call(sec.querySelectorAll('.plate__img img'));
    var wide = window.matchMedia('(min-width: 900px)');
    var dist = 0, on = false;
    var size = function () {
      on = false; /* v3: the reel is a calm row, not a pinned scroll; one signature move per site */
      doc.classList.toggle('reel-on', on);
      if (!on) { sec.style.height = ''; track.style.transform = ''; imgs.forEach(function (im) { im.style.transform = ''; }); return; }
      dist = Math.max(0, track.scrollWidth - vp.getBoundingClientRect().width);
      sec.style.height = (window.innerHeight + dist) + 'px';
    };
    var update = function () {
      if (!on) return;
      var r = sec.getBoundingClientRect();
      var p = clamp(-r.top / Math.max(1, dist), 0, 1);
      track.style.transform = 'translate3d(' + (-p * dist).toFixed(1) + 'px,0,0)';
      if (thread) thread.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      /* each photo drifts a little against its frame, so the plates feel set back behind glass */
      var vw = window.innerWidth;
      imgs.forEach(function (im) {
        var b = im.parentNode.getBoundingClientRect(), c = (b.left + b.width / 2 - vw / 2) / vw;
        im.style.transform = 'translate3d(' + (-c * 6).toFixed(2) + '%,0,0) scale(1.14)';
      });
    };
    /* keyboard: tabbing to the link in the last card scrolls the page so it is in view */
    track.addEventListener('focusin', function (e) {
      if (!on) return; var li = e.target.closest('.plate'); if (!li) return;
      var top = window.scrollY + sec.getBoundingClientRect().top + clamp(li.offsetLeft - 40, 0, dist);
      window.scrollTo({ top: top, behavior: 'auto' });
    });
    sizers.push(size); tasks.push(update); size(); update();
    window.addEventListener('load', function () { size(); update(); });
  });

  /* ---- Menu spine: the embroidered thread sews itself down the page as you read ---- */
  var bill = document.querySelector('[data-spine]');
  if (bill && !reduce) {
    doc.classList.add('spine-on');
    var spine = bill.querySelector('.bill__spine'), cover = bill.querySelector('.bill__cover'), needle = bill.querySelector('.bill__needle');
    var courses = [].slice.call(bill.querySelectorAll('.course'));
    var knots = courses.map(function (c) { return c.querySelector('.course__knot'); });
    tasks.push(function () {
      var r = spine.getBoundingClientRect();
      var sewn = clamp(window.innerHeight * 0.62 - r.top, 0, r.height);
      cover.style.transform = 'translate3d(0,' + sewn.toFixed(1) + 'px,0)';
      needle.style.transform = 'translate3d(0,' + sewn.toFixed(1) + 'px,0)';
      knots.forEach(function (k, i) { courses[i].classList.toggle('is-tied', k.getBoundingClientRect().top - r.top <= sewn + 8); });
    });
  }

  /* ---- Menu section nav: a stitched line follows the section in view ---- */
  var spy = document.querySelector('[data-spy]');
  if (spy) {
    var links = [].slice.call(spy.querySelectorAll('a'));
    var secs = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var nav = spy.closest('.menunav');
    var line = document.createElement('span'); line.className = 'tabline'; line.setAttribute('aria-hidden', 'true'); spy.appendChild(line);
    var current = -1, lock = -1, lockT;
    var place = function () { var a = links[current]; if (!a) return; line.style.transform = 'translateX(' + a.offsetLeft + 'px) scaleX(' + (a.offsetWidth / 100) + ')'; line.classList.add('is-on'); };
    var setActive = function (i) {
      if (i === current) return; current = i;
      links.forEach(function (a, j) { a.classList.toggle('is-active', j === i); if (j === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      place();
      var a = links[i];
      if (spy.scrollWidth > spy.clientWidth) spy.scrollTo({ left: Math.max(0, a.offsetLeft - (spy.clientWidth - a.offsetWidth) / 2), behavior: reduce ? 'auto' : 'smooth' });
    };
    var compute = function () {
      if (lock > -1) return;
      var off = Math.max(nav.getBoundingClientRect().bottom + 48, window.innerHeight * 0.4), i = -1;
      secs.forEach(function (s, j) { if (s.getBoundingClientRect().top <= off) i = j; });
      if (i > -1 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) i = secs.length - 1;
      if (i < 0) { i = 0; }
      setActive(i);
    };
    window.addEventListener('scroll', function () {
      if (lock > -1) { clearTimeout(lockT); lockT = setTimeout(function () { lock = -1; compute(); }, 160); }
    }, { passive: true });
    tasks.push(compute);
    links.forEach(function (a, i) {
      a.addEventListener('click', function (e) {
        e.preventDefault(); lock = i; setActive(i);
        clearTimeout(lockT); lockT = setTimeout(function () { lock = -1; compute(); }, 1400);
        var y = window.scrollY + secs[i].getBoundingClientRect().top - (parseFloat(getComputedStyle(nav).top) || 0) - nav.offsetHeight - 24;
        window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
        history.replaceState(null, '', '#' + secs[i].id);
      });
    });
    sizers.push(place);
    if (document.fonts) document.fonts.ready.then(place);
    compute();
  }

  /* ---- Mobile bar steps aside where a section has its own buttons ---- */
  var bar = document.querySelector('.mbar');
  var offs = document.querySelectorAll('[data-bar-off], .footer');
  if (bar && 'IntersectionObserver' in window) {
    var visible = new Set();
    var bo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) visible.add(en.target); else visible.delete(en.target); });
      bar.classList.toggle('is-off', visible.size > 0);
    });
    offs.forEach(function (el) { bo.observe(el); });
  }

  // Typing on a phone: hide the bottom bar and keep the focused field visible above the keyboard.
  (function () {
    var root = document.documentElement;
    var isField = function (el) { return el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|range|file|reset|image|color)$/.test(el.type))); };
    document.addEventListener('focusin', function (e) {
      if (!isField(e.target)) return;
      root.classList.add('is-typing');
      var el = e.target;
      var fit = function () {
        var vv = window.visualViewport, r = el.getBoundingClientRect();
        var top = vv ? vv.offsetTop : 0, h = vv ? vv.height : window.innerHeight;
        if (r.top < top + 80 || r.bottom > top + h - 16) window.scrollBy({ top: (r.top + r.height / 2) - (top + h / 2), behavior: 'smooth' }); // centre it in the space above the keyboard
      };
      setTimeout(fit, 350);
      if (window.visualViewport) window.visualViewport.addEventListener('resize', fit, { once: true });
    });
    document.addEventListener('focusout', function () {
      setTimeout(function () { if (!isField(document.activeElement)) root.classList.remove('is-typing'); }, 80);
    });
  })();

  var yr = document.querySelector('[data-year]'); if (yr) yr.textContent = new Date().getFullYear();
  request();
})();
