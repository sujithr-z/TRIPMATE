window.Tripmate = window.Tripmate || {};

// Home screen: banner carousel, category pills, destination cards.
(() => {
  const { $, $$, state, data, timers } = Tripmate;
  let cat = 'all';
  let slide = 0;

  const inr = (n) => '₹' + n.toLocaleString('en-IN');

  function renderCats() {
    $('#cats').innerHTML = data.categories
      .map((c) => `<button class="cat ${c.k === cat ? 'on' : ''}" data-k="${c.k}"><span>${c.e}</span>${c.t}</button>`)
      .join('');
    $$('#cats .cat').forEach((b) => {
      b.onclick = () => {
        cat = b.dataset.k;
        Tripmate.hero.react('cat');
        renderCats();
        renderGrid(true);
      };
    });
  }

  function renderGrid(animate) {
    const list = data.destinations.filter((d) => cat === 'all' || d.cat === cat);
    const label = data.categories.find((c) => c.k === cat).t;
    $('#gridTitle').textContent = cat === 'all' ? 'Popular in Kerala' : label + ' in Kerala';
    const g = $('#grid');
    g.innerHTML = list
      .map(
        (d, i) => `
      <article class="card ${animate ? 'pop' : ''}" style="--c:${i}">
        <button class="fav ${state.favs.has(d.n) ? 'on' : ''}" data-n="${d.n}" aria-label="Save ${d.n}" aria-pressed="${state.favs.has(d.n)}">
          <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/></svg>
        </button>
        <div class="ph" role="img" aria-label="${d.n}"><span>${d.e}</span></div>
        <div class="cf">
          <div><b>${d.n}</b><small>From ${inr(d.p)}</small></div>
          <button class="add" data-n="${d.n}" data-e="${d.e}" aria-label="Plan ${d.n}">
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
          </button>
        </div>
      </article>`
      )
      .join('');

    $$('#grid .fav').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const on = !state.favs.has(b.dataset.n);
        on ? state.favs.add(b.dataset.n) : state.favs.delete(b.dataset.n);
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
        if (on) {
          Tripmate.hero.react('fav', `${b.dataset.n} saved! Great pick 💚`);
          Tripmate.hero.burst(b, '💚', 4);
        }
      };
    });

    $$('#grid .add').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        planPlace(b.dataset.n, b, b.dataset.e);
      };
    });
  }

  function planPlace(name, fromEl, emoji) {
    state.focus = name;
    state.dest = name;
    $('#hint').textContent = name;
    Tripmate.hero.feed(fromEl, emoji, `${name}! Let’s plan it.`);
    setTimeout(() => Tripmate.chat.advanceFlow(), 1100);
  }

  // ---------- Banner ----------
  function goSlide(i) {
    slide = (i + 3) % 3;
    $('#bTrack').style.transform = `translateX(${-slide * 100}%)`;
    $$('#bDots button').forEach((d, j) => d.classList.toggle('on', j === slide));
  }

  function initBanner() {
    $$('#bDots button').forEach((d, i) => (d.onclick = () => (goSlide(i), restart())));
    $$('.bcta').forEach((b) => (b.onclick = () => planPlace(b.dataset.plan, b, b.dataset.plan === 'Munnar' ? '🍃' : '🛶')));
    const restart = () => {
      clearInterval(timers.bnr);
      timers.bnr = setInterval(() => goSlide(slide + 1), 4800);
    };
    let sx = null;
    const bn = $('#banner');
    bn.addEventListener('pointerdown', (e) => (sx = e.clientX));
    bn.addEventListener('pointerup', (e) => {
      if (sx == null) return;
      const dx = e.clientX - sx;
      sx = null;
      if (Math.abs(dx) > 40 && !e.target.closest('#globe')) (goSlide(slide + (dx < 0 ? 1 : -1)), restart());
    });
    restart();
  }

  function initHome() {
    renderCats();
    renderGrid(false);
    initBanner();

    const msg = $('#msg');
    msg.addEventListener('focus', () => Tripmate.hero.react('focus'));
    let t;
    msg.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => Tripmate.hero.react('typing'), 250);
    });
    $('#filterBtn').onclick = () => (Tripmate.chat.openPanel('bw'), Tripmate.hero.react('askBudget', 'Set a budget and who’s coming.'));
    $('#bellBtn').onclick = () => {
      Tripmate.hero.react('wow');
      Tripmate.modals.openModal(
        `<h2>Notifications</h2><div class="list">${data.notices.map((n) => `<div>${n[0]} ${n[1]}</div>`).join('')}</div>`
      );
      $('#bellBtn .dot').style.display = 'none';
    };
    $('#avatar').onclick = () => Tripmate.hero.react('welcome', 'Hi, I’m Hero! Tap, hold or drag me.');
    $('#catMore').onclick = $('#gridMore').onclick = () => {
      cat = 'all';
      renderCats();
      renderGrid(true);
      Tripmate.hero.react('cat', 'Here’s everything!');
    };
  }

  Tripmate.home = { initHome };
})();
