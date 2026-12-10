// LoopVet tour page: shows the app screen that matches the step being read,
// replays its animation, and scales the fixed-size screens to fit.
(function () {
  const steps = Array.from(document.querySelectorAll('.step'));
  const screens = Array.from(document.querySelectorAll('.screen'));
  const stage = document.querySelector('.stage');
  const lang = document.documentElement.lang === 'es' ? 'es-MX' : 'en-US';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = -1;

  // Dates relative to today, so the made-up clinic always looks current
  document.querySelectorAll('[data-days]').forEach((el) => {
    const d = new Date();
    d.setDate(d.getDate() + Number(el.dataset.days));
    const opts = el.dataset.fmt === 'iso'
      ? null
      : el.dataset.fmt === 'short'
        ? { month: 'short', day: 'numeric' }
        : { month: 'short', day: 'numeric', year: 'numeric' };
    el.textContent = opts
      ? d.toLocaleDateString('en-US', opts)
      : `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
  });

  // Fit each fixed-size frame inside the stage
  function fit() {
    const w = stage.clientWidth;
    // Leave room for the note at the bottom of the stage (desktop only)
    const note = parseFloat(getComputedStyle(stage).getPropertyValue('--note-h')) || 0;
    const h = stage.clientHeight - note - 8;
    screens.forEach((s) => {
      const fw = s.offsetWidth;
      const fh = s.offsetHeight;
      const scale = Math.min(w / fw, h / fh, 1.1);
      s.style.transform = `translate(-50%, -50%) scale(${scale})`;
    });
  }

  function countUp(screen) {
    screen.querySelectorAll('[data-count]').forEach((el) => {
      const end = Number(el.dataset.count);
      if (reduce) { el.textContent = end.toLocaleString(lang); return; }
      const start = performance.now();
      const dur = 1200;
      el.textContent = '0';
      function tick(now) {
        const t = Math.min((now - start) / dur, 1);
        el.textContent = Math.round(end * (1 - Math.pow(1 - t, 3))).toLocaleString(lang);
        if (t < 1 && screen.classList.contains('is-active')) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function show(i) {
    if (i === current || i < 0) return;
    current = i;
    steps.forEach((s, j) => s.classList.toggle('active', j === i));
    const target = steps[i].dataset.screen;
    screens.forEach((s) => {
      const on = s.dataset.screen === target;
      if (on && !s.classList.contains('is-active')) {
        // Restart this screen's animations from the beginning
        s.classList.remove('is-active');
        void s.offsetWidth;
        s.classList.add('is-active');
        countUp(s);
      } else if (!on) {
        s.classList.remove('is-active');
      }
    });
  }

  // Desktop: the step closest to the middle of the window is the active one.
  // Phones: the step just below the app screen (which sits at the top) is.
  const stageCol = document.querySelector('.stage-col');
  function pick() {
    const mid = window.innerWidth > 900
      ? window.innerHeight / 2
      : stageCol.getBoundingClientRect().bottom + window.innerHeight * 0.12;
    if (window.innerWidth <= 900) {
      const hit = steps.findIndex((s) => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
      if (hit >= 0) { show(hit); return; }
    }
    let best = 0;
    let bestDist = Infinity;
    steps.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - mid);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    show(best);
  }

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { pick(); ticking = false; });
  }, { passive: true });
  window.addEventListener('resize', () => { fit(); pick(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  fit();
  pick();

  // Header menu on small screens (same as the rest of the site)
  const b = document.querySelector('.menu-toggle');
  const n = document.getElementById('nav');
  if (b && n) b.addEventListener('click', () => { const o = n.classList.toggle('open'); b.setAttribute('aria-expanded', o); });
})();
