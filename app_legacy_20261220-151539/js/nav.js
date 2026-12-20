window.Tripmate = window.Tripmate || {};

// Cinematic navigation: letterbox bars + iris wipe with the logo mark between screens.
(() => {
  const { $, $$, state, wait } = Tripmate;
  const EASE = 'cubic-bezier(.65,0,.25,1)';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function go(to, opts = {}) {
    if (state.screen === to || state.busy) return;
    state.busy = true;
    const app = $('#app');
    const iris = $('#iris');
    const mark = iris.querySelector('.m');
    const r = app.getBoundingClientRect();
    const ox = opts.x != null ? opts.x - r.left : r.width / 2;
    const oy = opts.y != null ? opts.y - r.top : r.height / 2;
    const at = `${ox}px ${oy}px`;

    app.classList.add('cine');
    if (!reduce) {
      iris.style.display = 'block';
      await iris.animate(
        [{ clipPath: `circle(0px at ${at})` }, { clipPath: `circle(${Math.hypot(r.width, r.height)}px at ${at})` }],
        { duration: 560, easing: EASE, fill: 'forwards' }
      ).finished;
      mark.animate(
        [{ opacity: 0, transform: 'scale(.4) rotate(-25deg)' }, { opacity: 1, transform: 'scale(1) rotate(0)', offset: 0.5 }, { opacity: 0, transform: 'scale(1.6) rotate(12deg)' }],
        { duration: opts.hold || 650, easing: 'ease-out' }
      );
    }

    // Swap screens while covered
    $$('.scr').forEach((s) => s.classList.toggle('on', s.id === to));
    state.screen = to;
    document.body.dataset.screen = to;
    if (opts.onSwap) opts.onSwap();

    if (!reduce) {
      await wait(opts.hold || 650);
      await iris.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: 'ease-out', fill: 'forwards' }).finished;
      iris.getAnimations().forEach((a) => a.cancel());
      iris.style.display = 'none';
    }
    await wait(250);
    app.classList.remove('cine');
    state.busy = false;
    if (opts.onDone) opts.onDone();
  }

  // Slide-over sheets get a soft depth push on the screen behind
  function depth(on) {
    document.body.classList.toggle('depth', on);
  }

  // Subtle parallax tilt of banner art on pointer move
  function initParallax() {
    const app = $('#app');
    app.addEventListener('pointermove', (e) => {
      const r = app.getBoundingClientRect();
      app.style.setProperty('--px', (((e.clientX - r.left) / r.width - 0.5) * 2).toFixed(2));
      app.style.setProperty('--py', (((e.clientY - r.top) / r.height - 0.5) * 2).toFixed(2));
    });
  }

  Tripmate.nav = { go, depth, initParallax };
})();
