window.Tripmate = window.Tripmate || {};

(() => {
  const { $, $$, state, timers } = Tripmate;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pick = (list) => list[(Math.random() * list.length) | 0];

  const INK = '#2a1710';
  const NOSE = '#4a2a1e';
  const OUT = '#a8774d';
  const FUR = 'url(#hFur)';

  const FACES = [
    'happy', 'love', 'wow', 'sleep', 'wink', 'think', 'sad',
    'cheer', 'dizzy', 'cool', 'giggle', 'listen', 'cold',
  ];

  const DEFS = `<svg id="hdefs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="hFur" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#fff3da"/><stop offset=".6" stop-color="#f3d9ae"/><stop offset="1" stop-color="#dcb583"/></radialGradient>
    <radialGradient id="hBelly" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f8e6c6"/></radialGradient>
    <linearGradient id="hHat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7448"/><stop offset="1" stop-color="#6b4a2c"/></linearGradient>
    <linearGradient id="hPack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b98156"/><stop offset="1" stop-color="#7d4f30"/></linearGradient>
  </defs></svg>`;

  const mouthLine = `<path d="M50 54.500V58" stroke="${NOSE}" stroke-width="1.4" stroke-linecap="round" fill="none"/>`;
  const smile = (d, extra = '') =>
    `<path class="mouth" d="${d}" fill="#c9475b" stroke="${NOSE}" stroke-width="1.2" stroke-linejoin="round"/>${extra}`;
  const brow = (d) => `<path d="${d}" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  const bigEyes = (dy = 0) => `
    <ellipse cx="39" cy="${44 + dy}" rx="5" ry="6" fill="#fff" stroke="${INK}" stroke-width="1.3"/>
    <ellipse cx="61" cy="${44 + dy}" rx="5" ry="6" fill="#fff" stroke="${INK}" stroke-width="1.3"/>`;
  const pupils = `<g class="look">
      <circle cx="39" cy="44.500" r="2.700" fill="${INK}"/><circle cx="61" cy="44.500" r="2.700" fill="${INK}"/>
      <circle cx="40" cy="43.400" r=".9" fill="#fff"/><circle cx="62" cy="43.400" r=".9" fill="#fff"/></g>`;

  const FACE_SVG = `
    <g class="f f-happy">
      <g class="look">
        <ellipse class="blink" cx="39" cy="43" rx="3.400" ry="4.400" fill="${INK}"/><ellipse class="blink" cx="61" cy="43" rx="3.400" ry="4.400" fill="${INK}"/>
        <circle cx="40.300" cy="41.300" r="1.300" fill="#fff"/><circle cx="62.300" cy="41.300" r="1.300" fill="#fff"/>
      </g>
      ${mouthLine}${smile('M43.500 58Q50 67 56.500 58Q50 61 43.500 58Z')}
    </g>
    <g class="f f-love">
      <path class="beat" d="M39 49C31.500 43 34 37.500 39 41.500C44 37.500 46.500 43 39 49Z" fill="#ff4f7a"/>
      <path class="beat" d="M61 49C53.500 43 56 37.500 61 41.500C66 37.500 68.500 43 61 49Z" fill="#ff4f7a"/>
      ${mouthLine}${smile('M43 58Q50 69 57 58Q50 61 43 58Z')}
    </g>
    <g class="f f-wow">
      ${brow('M32 36Q39 31.500 46 36M54 36Q61 31.500 68 36')}${bigEyes()}${pupils}
      <ellipse cx="50" cy="62" rx="3.400" ry="4.400" fill="#7a2036" stroke="${NOSE}" stroke-width="1.200"/>
    </g>
    <g class="f f-sleep">
      <path d="M33 45Q39 50 45 45M55 45Q61 50 67 45" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${mouthLine}<path d="M46.500 59.500Q50 62 53.500 59.500" stroke="${NOSE}" stroke-width="1.500" fill="none" stroke-linecap="round"/>
    </g>
    <g class="f f-wink">
      <ellipse cx="39" cy="43" rx="3.400" ry="4.400" fill="${INK}"/><circle cx="40.300" cy="41.300" r="1.300" fill="#fff"/>
      <path d="M55 44Q61 38.500 67 44" stroke="${INK}" stroke-width="2.200" fill="none" stroke-linecap="round"/>
      ${mouthLine}${smile('M43.500 58Q50 67 56.500 58Q50 61 43.500 58Z', '<ellipse cx="54" cy="63.500" rx="2.800" ry="3" fill="#ff7f95"/>')}
    </g>
    <g class="f f-think">
      ${brow('M32 37Q38 33.500 45 36.500M55 34Q61 30.500 68 34')}${bigEyes()}
      <circle cx="37" cy="42" r="2.600" fill="${INK}"/><circle cx="59" cy="42" r="2.600" fill="${INK}"/>
      <circle cx="37.900" cy="41" r=".9" fill="#fff"/><circle cx="59.900" cy="41" r=".9" fill="#fff"/>
      ${mouthLine}<path d="M44 61Q49 58.500 57 61.500" stroke="${NOSE}" stroke-width="1.600" fill="none" stroke-linecap="round"/>
    </g>
    <g class="f f-sad">
      <path d="M32 39L45 42.500M68 39L55 42.500" stroke="${INK}" stroke-width="1.800" stroke-linecap="round"/>
      <ellipse cx="39" cy="46" rx="3.600" ry="4.600" fill="${INK}"/><ellipse cx="61" cy="46" rx="3.600" ry="4.600" fill="${INK}"/>
      <circle cx="40.400" cy="44.200" r="1.700" fill="#fff"/><circle cx="62.400" cy="44.200" r="1.700" fill="#fff"/>
      <path d="M31 50Q28.500 55 31 57.500Q33.500 55 31 50Z" fill="#8fd3ff"/>
      ${mouthLine}<path d="M44 63Q50 56.500 56 63" stroke="${NOSE}" stroke-width="1.800" fill="none" stroke-linecap="round"/>
    </g>
    <g class="f f-cheer">
      <path d="M33 46Q39 37.500 45 46M55 46Q61 37.500 67 46" stroke="${INK}" stroke-width="2.400" fill="none" stroke-linecap="round"/>
      ${mouthLine}${smile('M41.500 57.500Q50 74 58.500 57.500Z', '<path d="M45.500 65Q50 70 54.500 65Q50 62.500 45.500 65Z" fill="#ff8aa0"/>')}
    </g>
    <g class="f f-dizzy">
      <g class="spiral"><path d="M39 43.500a1 1 0 1 1 2 0a3 3 0 1 1-6 0a5 5 0 1 1 10 0" fill="none" stroke="${INK}" stroke-width="1.500" stroke-linecap="round"/></g>
      <g class="spiral"><path d="M61 43.500a1 1 0 1 1 2 0a3 3 0 1 1-6 0a5 5 0 1 1 10 0" fill="none" stroke="${INK}" stroke-width="1.500" stroke-linecap="round"/></g>
      ${mouthLine}<path d="M43.500 61Q46 58 48.500 61T53.500 61T58 60" stroke="${NOSE}" stroke-width="1.600" fill="none" stroke-linecap="round"/>
    </g>
    <g class="f f-cool">
      <rect x="29.500" y="37.500" width="19" height="12" rx="5.500" fill="#1d1a2a"/><rect x="51.500" y="37.500" width="19" height="12" rx="5.500" fill="#1d1a2a"/>
      <path d="M48.500 41H51.500M30 40L24 38M70 40L76 38" stroke="#1d1a2a" stroke-width="1.900" stroke-linecap="round"/>
      <path d="M33 40.500l5-1.500M55 40.500l5-1.500" stroke="#fff" stroke-width="1.500" opacity=".55" stroke-linecap="round"/>
      ${mouthLine}<path d="M43 59Q50 64.500 58 57.500" fill="none" stroke="${NOSE}" stroke-width="1.800" stroke-linecap="round"/>
    </g>
    <g class="f f-giggle">
      <path d="M33 39.500L45 44L33 48.500M67 39.500L55 44L67 48.500" stroke="${INK}" stroke-width="2.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      ${mouthLine}${smile('M42 57.500Q50 71 58 57.500Z')}
    </g>
    <g class="f f-listen">
      ${brow('M33 36Q39 32.500 45 35.500M55 34.500Q61 31 67 34')}${bigEyes()}${pupils}
      ${mouthLine}<path d="M45 60.500Q50 63.500 55 60.500" stroke="${NOSE}" stroke-width="1.700" fill="none" stroke-linecap="round"/>
    </g>
    <g class="f f-cold">
      <path d="M33 43H45M55 43H67" stroke="${INK}" stroke-width="2.200" stroke-linecap="round"/>
      <path d="M32 37.500L44 40M68 37.500L56 40" stroke="${INK}" stroke-width="1.600" stroke-linecap="round"/>
      ${mouthLine}<path d="M43 62L45.500 59.500L48 62L50.500 59.500L53 62L55.500 59.500L58 62" stroke="${NOSE}" stroke-width="1.500" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="28" cy="52" r="5" fill="#9fd0ff" opacity=".55"/><circle cx="72" cy="52" r="5" fill="#9fd0ff" opacity=".55"/>
    </g>`;

  const SVG = `<svg viewBox="0 0 100 120" aria-hidden="true">
    <ellipse cx="50" cy="115" rx="27" ry="4" fill="#3a1d10" opacity=".2"/>
    <g class="h-fig">
      <!-- backpack -->
      <rect x="20" y="54" width="60" height="52" rx="16" fill="url(#hPack)" stroke="#5b3a22" stroke-width="1.300"/>
      <path d="M25 58Q50 48 75 58" stroke="#d3a273" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect x="13" y="78" width="9" height="18" rx="4.500" fill="#6d4528" stroke="#4a2d18" stroke-width="1"/>
      <!-- feet -->
      <ellipse cx="37" cy="106" rx="12" ry="8" fill="${FUR}" stroke="${OUT}" stroke-width="1.200"/>
      <ellipse cx="63" cy="106" rx="12" ry="8" fill="${FUR}" stroke="${OUT}" stroke-width="1.200"/>
      <ellipse cx="37" cy="108" rx="6" ry="3.800" fill="#ebbba5"/><ellipse cx="63" cy="108" rx="6" ry="3.800" fill="#ebbba5"/>
      <!-- body -->
      <ellipse cx="50" cy="84" rx="24" ry="25" fill="${FUR}" stroke="${OUT}" stroke-width="1.200"/>
      <ellipse cx="50" cy="88" rx="15" ry="16" fill="url(#hBelly)"/>
      <path d="M33 66Q31 84 35 102M67 66Q69 84 65 102" stroke="#7a4f30" stroke-width="4.500" fill="none" stroke-linecap="round"/>
      <rect x="31" y="80" width="6" height="5" rx="1.500" fill="#d9a84a"/><rect x="63" y="80" width="6" height="5" rx="1.500" fill="#d9a84a"/>
      <!-- arms -->
      <g class="h-arm l"><ellipse cx="25" cy="87" rx="8" ry="14" transform="rotate(10 25 87)" fill="${FUR}" stroke="${OUT}" stroke-width="1.200"/></g>
      <g class="h-arm r"><ellipse cx="75" cy="87" rx="8" ry="14" transform="rotate(-10 75 87)" fill="${FUR}" stroke="${OUT}" stroke-width="1.200"/></g>
      <!-- props -->
      <g class="acc acc-map">
        <path d="M30 80L44 76L56 80L70 76V100L56 104L44 100L30 104Z" fill="#fff4d6" stroke="#8a6a45" stroke-width="1.200" stroke-linejoin="round"/>
        <path d="M44 76V100M56 80V104" stroke="#d8c08a" stroke-width="1"/>
        <path d="M35 91Q41 85 47 91T61 91" stroke="#c0504d" stroke-width="1.200" fill="none" stroke-dasharray="2 2"/>
        <path d="M60 83l5 5M65 83l-5 5" stroke="#c0504d" stroke-width="1.600" stroke-linecap="round"/>
        <circle cx="31" cy="93" r="5.500" fill="${FUR}" stroke="${OUT}" stroke-width="1.100"/><circle cx="69" cy="91" r="5.500" fill="${FUR}" stroke="${OUT}" stroke-width="1.100"/>
      </g>
      <g class="acc acc-cam">
        <path d="M38 70Q50 96 62 70" stroke="#4a3220" stroke-width="2" fill="none"/>
        <rect x="38" y="86" width="24" height="16" rx="4" fill="#2d2a33" stroke="#111" stroke-width="1"/>
        <rect x="43" y="82.500" width="9" height="4.500" rx="1.500" fill="#2d2a33"/>
        <circle cx="50" cy="94" r="5.600" fill="#7482a8" stroke="#111" stroke-width="1.200"/><circle cx="48.500" cy="92.500" r="1.600" fill="#fff" opacity=".7"/>
        <circle cx="31" cy="95" r="5.500" fill="${FUR}" stroke="${OUT}" stroke-width="1.100"/><circle cx="69" cy="95" r="5.500" fill="${FUR}" stroke="${OUT}" stroke-width="1.100"/>
      </g>
      <g class="acc acc-umb">
        <path d="M86 98V6" stroke="#5b3a22" stroke-width="2.400" stroke-linecap="round"/>
        <g transform="translate(0 -14)"><path d="M12 20Q50 -34 94 20Q84 12 73 20Q62 11 50 20Q38 11 27 20Q19 13 12 20Z" fill="#7b5cd6" stroke="#3d2a8a" stroke-width="1.400" stroke-linejoin="round"/></g>
        <circle cx="85" cy="94" r="6" fill="${FUR}" stroke="${OUT}" stroke-width="1.200"/>
      </g>

      <!-- head -->
      <g class="h-head">
        <g class="ear l"><circle cx="22" cy="22" r="11" fill="${FUR}" stroke="${OUT}" stroke-width="1.200"/><circle cx="22" cy="23" r="6" fill="#f0b9a0"/></g>
        <g class="ear r"><circle cx="78" cy="22" r="11" fill="${FUR}" stroke="${OUT}" stroke-width="1.200"/><circle cx="78" cy="23" r="6" fill="#f0b9a0"/></g>
        <ellipse cx="50" cy="42" rx="33" ry="29" fill="${FUR}" stroke="${OUT}" stroke-width="1.200"/>
        <circle cx="28" cy="52" r="5" fill="#f3a39a" opacity=".55"/><circle cx="72" cy="52" r="5" fill="#f3a39a" opacity=".55"/>
        <ellipse cx="50" cy="55" rx="14" ry="10.500" fill="#fff3dc"/>
        <path d="M45.500 49Q50 46 54.500 49Q54 53 50 54Q46 53 45.500 49Z" fill="${NOSE}"/>
        ${FACE_SVG}
        <!-- explorer hat -->
        <ellipse cx="50" cy="24" rx="35" ry="7.500" fill="#7a5b3a" stroke="#4a3220" stroke-width="1.300"/>
        <path d="M27 24Q27 3 50 3Q73 3 73 24Z" fill="url(#hHat)" stroke="#4a3220" stroke-width="1.300"/>
        <path d="M27 20Q50 27 73 20L73 24Q50 31 27 24Z" fill="#3f2a1e"/>
        <circle cx="50" cy="25" r="3.200" fill="#f6c453" stroke="#a87a1c" stroke-width=".9"/>
        <path d="M56 8Q64 4 70 9" stroke="#c4a06a" stroke-width="2" opacity=".6" fill="none" stroke-linecap="round"/>
      </g>
    </g>

    <g class="fx fx-sleep"><text x="76" y="24">z</text><text x="83" y="13">Z</text></g>
    <g class="fx fx-love"><text x="78" y="30">💗</text><text x="8" y="26">💗</text></g>
    <g class="fx fx-dizzy"><g class="orbit"><text x="44" y="6">⭐</text><text x="62" y="22">⭐</text><text x="28" y="22">⭐</text></g></g>
    <g class="fx fx-think"><text x="78" y="14">💭</text></g>
    <g class="fx fx-cheer"><text x="6" y="22">✨</text><text x="82" y="16">🎉</text></g>
    <g class="fx fx-cold"><text x="6" y="44">❄️</text><text x="86" y="36">❄️</text></g>
    <g class="fx fx-sad"><text x="78" y="26">💧</text></g>
  </svg>`;

  /* ---------- Mounting ---------- */
  const all = () => $$('.hero:not(.static)');

  function mount(el) {
    if (el.dataset.mounted) return;
    el.dataset.mounted = '1';
    el.innerHTML = `<div class="h-float">${SVG}</div>`;
    el.dataset.e = state.curEmotion;
    if (state.curAcc) el.dataset.acc = state.curAcc;
    if (el.classList.contains('static')) {
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', 'Hero the bear');
    } else {
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.setAttribute('aria-label', 'Hero the bear. Tap to play.');
    }
  }

  function hydrate(root = document) {
    if (!document.getElementById('hdefs')) document.body.insertAdjacentHTML('afterbegin', DEFS);
    root.querySelectorAll('[data-hero]').forEach(mount);
  }

  /* ---------- State setters ---------- */
  function setEmotion(name, ms) {
    if (!FACES.includes(name)) name = 'happy';
    state.curEmotion = name;
    all().forEach((h) => (h.dataset.e = name));
    clearTimeout(timers.emotion);
    if (ms) timers.emotion = setTimeout(() => setEmotion(state.baseEmo || 'happy'), ms);
    resetIdle();
  }

  function setBase(name) {
    state.baseEmo = name;
    setEmotion(name);
  }

  const ANIM_MS = { jump: 800, squish: 600, spin: 950, shake: 800, nod: 650, cheer: 1300, wobble: 2600, shiver: 2200, sway: 2400, hug: 1600 };

  function act(name, ms) {
    all().forEach((h) => h.removeAttribute('data-a'));
    clearTimeout(timers.act);
    if (!name) return;
    void document.body.offsetWidth;
    all().forEach((h) => (h.dataset.a = name));
    const dur = ms === undefined ? ANIM_MS[name] : ms;
    if (dur) timers.act = setTimeout(() => all().forEach((h) => h.removeAttribute('data-a')), dur);
  }

  function arms(name, ms) {
    all().forEach((h) => (name ? (h.dataset.arms = name) : h.removeAttribute('data-arms')));
    clearTimeout(timers.arms);
    if (name && ms) timers.arms = setTimeout(() => arms(null), ms);
  }

  function setAcc(name, ms) {
    state.curAcc = name || null;
    all().forEach((h) => (name ? (h.dataset.acc = name) : h.removeAttribute('data-acc')));
    clearTimeout(timers.acc);
    if (name && ms) timers.acc = setTimeout(() => setAcc(state.baseAcc || null), ms);
  }

  function setBaseAcc(name) {
    state.baseAcc = name || null;
    setAcc(name);
  }

  /* ---------- Speech ---------- */
  function bubbleEl() {
    const id = { home: '#bubble', route: '#routeSay', view3d: '#v3Say' }[state.screen];
    return id ? $(id) : null;
  }

  function talking(on) {
    all().forEach((h) => h.classList.toggle('talking', on));
  }

  function say(text, opts = {}) {
    if (typeof opts === 'boolean') opts = { keep: opts };
    const el = bubbleEl();
    if (!el) return;
    $$('.bubble.on').forEach((b) => b !== el && b.classList.remove('on'));
    clearInterval(timers.type);
    clearTimeout(timers.bubble);
    el.classList.add('on');
    if (reduce) {
      el.textContent = text;
    } else {
      el.textContent = '';
      let i = 0;
      talking(true);
      timers.type = setInterval(() => {
        i += 1;
        el.textContent = text.slice(0, i);
        if (i >= text.length) {
          clearInterval(timers.type);
          talking(false);
        }
      }, 16);
    }
    if (!opts.keep) {
      timers.bubble = setTimeout(() => el.classList.remove('on'), 3500 + text.length * 55);
    }
  }

  function hideBubble() {
    $$('.bubble.on').forEach((b) => b.classList.remove('on'));
  }

  /* ---------- Particles ---------- */
  function visibleHero() {
    const sel = ['#home.on .hero.home', '#chat.on #chatHero', '#route.on .hero.walker', '#view3d.on .hero.v3'];
    for (const s of sel) {
      const el = $(s);
      if (el) return el;
    }
    return null;
  }

  function burst(target, emoji, n = 6) {
    if (!target || reduce) return;
    const app = $('#app').getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const set = Array.isArray(emoji) ? emoji : [emoji];
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'pt';
      p.textContent = set[i % set.length];
      p.style.cssText = `
        left:${r.left - app.left + r.width / 2}px;
        top:${r.top - app.top + r.height * 0.25}px;
        --dx:${((Math.random() - 0.5) * 120).toFixed(0)}px;
        --dy:${(-50 - Math.random() * 70).toFixed(0)}px;
        --rot:${((Math.random() - 0.5) * 80).toFixed(0)}deg;
        animation-delay:${i * 60}ms;`;
      $('#app').appendChild(p);
      setTimeout(() => p.remove(), 1700);
    }
  }

  /* ---------- Reactions ---------- */
  const STOPS = {
    nets: { e: 'wink', acc: 'camera', m: 'Chinese fishing nets! Best at sunset.', fx: '📸' },
    boat: { e: 'cheer', a: 'cheer', m: 'Houseboat time! Wave to the paddy fields.', fx: '🛶' },
    cliff: { e: 'cool', m: 'Sunset cliffs. Shades on!', fx: '🌅' },
  };

  const SCRIPT = {
    greet: () => ({ e: 'wink', arms: 'wave', armsMs: 2200, a: 'jump', m: 'Where shall we go today? ✨', ms: 2600 }),
    tap: () =>
      pick([
        { e: 'love', a: 'squish', m: 'Aww, you’re my favourite travel buddy! 💚', fx: '💗', ms: 2300 },
        { e: 'wow', a: 'jump', m: 'Whoa! You surprised me!', fx: '❗', ms: 2000 },
        { e: 'wink', arms: 'wave', armsMs: 1600, a: 'nod', m: 'Psst… I know the best spots 😉', fx: '✨', ms: 2300 },
        { e: 'giggle', a: 'squish', m: 'Hehe!', fx: '💦', ms: 1600 },
      ]),
    tickle: () => ({ e: 'giggle', a: 'wobble', ams: 1500, m: 'Hehe, that tickles!', fx: '😆', ms: 1800 }),
    dizzy: () => ({ e: 'dizzy', a: 'wobble', ams: 2600, m: 'Okay, okay… the world is spinning!', ms: 2800 }),
    hug: () => ({ e: 'love', arms: 'hug', armsMs: 1800, a: 'hug', m: 'Big hug! Where to next?', fx: '💗', n: 8, ms: 2400 }),
    lift: () => ({ e: 'wow', arms: 'up', armsMs: 8000, ms: 8000 }),
    drop: () => ({ e: 'giggle', arms: null, a: 'squish', m: 'Wheee! Again?', ms: 1600 }),
    wake: () => ({ e: 'wow', a: 'jump', m: 'I’m up! I’m up!', ms: 1200 }),
    globeTap: (tip) => ({ e: 'wow', a: 'nod', m: tip, ms: 1800 }),
    globeSpin: () => ({ e: 'dizzy', a: 'wobble', ams: 1800, m: 'Whoa, that’s fast!', ms: 2000 }),
    send: () => ({ e: 'wink', a: 'nod', ms: 1200 }),
    missing: (m) => ({ e: 'sad', a: 'shake', m, ms: 2400 }),
    planReady: () => ({ e: 'cheer', a: 'cheer', arms: 'up', armsMs: 1300, fx: ['🎉', '✨', '🧳'], n: 10, ms: 2400 }),
    stop: (scene) => ({ ...(STOPS[scene] || { e: 'wow', m: 'Look at that view!' }), ms: 1800 }),
    weatherSun: () => ({ e: 'cool', m: 'Sunny skies. Shades on!', ms: 2400 }),
    weatherRain: () => ({ e: 'think', acc: 'umbrella', m: 'Rain is coming. Umbrella ready!', ms: 3200, accMs: 3200 }),
    back: () => ({ e: 'happy', arms: 'wave', armsMs: 1200, ms: 1400 }),
  };

  function react(key, arg) {
    const make = SCRIPT[key];
    if (!make) return;
    play(typeof make === 'function' ? make(arg) : make);
  }

  function play(r) {
    if (r.e) setEmotion(r.e, r.ms === undefined ? 2000 : r.ms);
    if (r.a) act(r.a, r.ams);
    if (r.arms !== undefined) arms(r.arms, r.armsMs);
    if (r.acc) setAcc(r.acc, r.accMs);
    if (r.m) say(r.m, { keep: r.keep });
    if (r.fx) burst(visibleHero(), r.fx, r.n);
  }

  /* ---------- Idle life ---------- */
  function resetIdle() {
    clearTimeout(timers.idle);
    timers.idle = setTimeout(() => {
      if (['intro', 'plan'].includes(state.screen) || state.busy) return;
      if (state.curEmotion !== 'sleep') setEmotion('sleep');
    }, 25000);
  }

  function idleLoop() {
    clearTimeout(timers.idleAct);
    timers.idleAct = setTimeout(() => {
      const calm = ['home', 'route', 'view3d'].includes(state.screen) && !state.busy && !document.hidden;
      if (calm && !['sleep', 'dizzy'].includes(state.curEmotion)) {
        const k = pick(['look', 'look', 'wave', 'hop', 'blink']);
        if (k === 'look') {
          state.lookLock = true;
          all().forEach((h) => {
            h.style.setProperty('--lx', ((Math.random() - 0.5) * 4.4).toFixed(1));
            h.style.setProperty('--ly', ((Math.random() - 0.5) * 2.6).toFixed(1));
          });
          setTimeout(() => (state.lookLock = false), 1500);
        } else if (k === 'wave') arms('wave', 1900);
        else if (k === 'hop') act('jump');
        else setEmotion('sleep', 700);
      }
      idleLoop();
    }, 4500 + Math.random() * 4500);
  }

  /* ---------- Eye tracking ---------- */
  function track(cx, cy) {
    if (state.lookLock) return;
    all().forEach((h) => {
      const r = h.getBoundingClientRect();
      if (!r.width) return;
      const dx = cx - (r.left + r.width / 2);
      const dy = cy - (r.top + r.height * 0.38);
      const d = Math.hypot(dx, dy) || 1;
      const m = Math.min(1, d / 180);
      h.style.setProperty('--lx', ((dx / d) * m * 2.4).toFixed(2));
      h.style.setProperty('--ly', ((dy / d) * m * 1.8).toFixed(2));
      if (!h.classList.contains('walking')) {
        h.style.setProperty('--lean', Math.max(-7, Math.min(7, dx / 26)).toFixed(1));
      }
    });
  }

  /* ---------- Pointer interactions ---------- */
  function initHeroInteractions() {
    hydrate();

    let g = null;
    let taps = 0;
    let tapTimer = null;

    const tap = () => {
      taps += 1;
      clearTimeout(tapTimer);
      tapTimer = setTimeout(() => (taps = 0), 1300);
      if (taps >= 6) {
        taps = 0;
        react('dizzy');
      } else if (taps >= 3) react('tickle');
      else react('tap');
    };

    document.addEventListener('pointermove', (e) => track(e.clientX, e.clientY), { passive: true });

    document.addEventListener(
      'pointerdown',
      (e) => {
        track(e.clientX, e.clientY);
        if (state.curEmotion === 'sleep') react('wake');
        else resetIdle();
      },
      true
    );

    document.addEventListener('pointerdown', (e) => {
      const h = e.target.closest('.hero:not(.static)');
      if (!h) return;
      g = { h, id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: h._ox || 0, oy: h._oy || 0, drag: false, hug: false };
      clearTimeout(timers.press);
      timers.press = setTimeout(() => {
        if (g && !g.drag) {
          g.hug = true;
          react('hug');
        }
      }, 650);
    });

    document.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.sx;
      const dy = e.clientY - g.sy;
      const canDrag = g.h.matches('.home, .v3');
      if (!g.drag && canDrag && Math.hypot(dx, dy) > 8) {
        g.drag = true;
        clearTimeout(timers.press);
        g.h.classList.add('dragging');
        g.h.style.transition = 'none';
        state.busy = true;
        react('lift');
      }
      if (g.drag) {
        g.h._ox = g.ox + dx;
        g.h._oy = g.oy + dy;
        g.h.style.translate = `${g.h._ox}px ${g.h._oy}px`;
      }
    });

    const end = (e) => {
      if (!g || e.pointerId !== g.id) return;
      clearTimeout(timers.press);
      const { h } = g;
      if (g.drag) {
        h.classList.remove('dragging');
        h.style.transition = 'translate 0.8s cubic-bezier(.3,1.5,.4,1), rotate .35s';
        h._ox = 0;
        h._oy = 0;
        h.style.translate = '0px 0px';
        setTimeout(() => {
          h.style.transition = '';
          state.busy = false;
        }, 850);
        react('drop');
      } else if (!g.hug) {
        tap();
      }
      g = null;
    };
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);

    document.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.hero')) {
        e.preventDefault();
        tap();
      }
    });

    // Listening pose while the person types
    [['#msg', '#msg2']].flat().forEach((sel) => {
      const input = $(sel);
      if (!input) return;
      let last = 0;
      input.addEventListener('focus', () => setEmotion('listen'));
      input.addEventListener('blur', () => state.curEmotion === 'listen' && setEmotion(state.baseEmo || 'happy'));
      input.addEventListener('input', () => {
        const now = performance.now();
        if (now - last > 700) {
          last = now;
          act('nod', 500);
        }
      });
    });

    setBaseAcc('map');
    resetIdle();
    idleLoop();
  }

  Tripmate.hero = {
    FACES,
    hydrate,
    setEmotion,
    setBase,
    setAcc,
    setBaseAcc,
    act,
    arms,
    say,
    hideBubble,
    burst,
    react,
    play,
    visibleHero,
    resetIdle,
    initHeroInteractions,
  };
})();
