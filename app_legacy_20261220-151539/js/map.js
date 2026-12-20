window.Tripmate = window.Tripmate || {};

(() => {
  const { $, state, data, timers, heroSvg } = Tripmate;

  function buildPlans() {
    const isKerala = /kerala/i.test(state.dest);
    if (isKerala) {
      state.plans = data.keralaPlans;
      data.planNames.splice(0, 3, 'Backwaters & culture', 'Hills & wildlife', 'Coast & trails');
    } else {
      state.plans = [0, 1, 2].map((i) =>
        ['Old town', 'Nature day', 'Local flavours'].map((n, j) => {
          const idx = (i + j) % 3;
          return {
            p: `${state.dest} ${['centre', 'outskirts', 'coast'][idx]}`,
            n: ['Walking tour', 'Viewpoint & trails', 'Food market'][idx],
            e: ['🏙️', '🌄', '🍜'][idx],
            c: [
              ['#f6d38b', '#e89a5b'],
              ['#9bd9a8', '#2e9e5b'],
              ['#a7d8f0', '#4a9ac4'],
            ][idx],
          };
        })
      );
      data.planNames.splice(0, 3, 'Easy classics', 'Outdoors', 'Local flavours');
    }
  }

  async function startPlanning(origin = {}) {
    buildPlans();
    const steps = ['Reading your trip details', `Scouting ${state.dest}`, 'Checking weather and roads', 'Balancing your budget', 'Drawing three plans'];
    $('#planChips').innerHTML = [state.dest, state.date, '₹' + state.budget, state.who]
      .map((c, k) => `<span style="--k:${k}">${c}</span>`)
      .join('');
    $('#progBar').style.width = '0%';
    $('#planStep').textContent = steps[0];
    await Tripmate.nav.go('plan', { ...origin, hold: 450, onSwap: () => Tripmate.hero.react('planning') });

    let i = 0;
    const dotsTimer = setInterval(() => {
      $('#dots').textContent = '.'.repeat((i++ % 3) + 1);
    }, 400);
    for (let s = 0; s < steps.length; s++) {
      $('#planStep').textContent = steps[s];
      $('#progBar').style.width = ((s + 1) / steps.length) * 100 + '%';
      await Tripmate.wait(750);
    }
    clearInterval(dotsTimer);
    Tripmate.hero.act(null);
    Tripmate.hero.react('ready');
    await Tripmate.wait(900);
    await Tripmate.nav.go('mapS', { hold: 500, onSwap: showPlans });
  }

  function showPlans() {
    $('#back').style.display = 'none';
    $('#replay').style.display = 'none';
    $('#planTitle').textContent = `${state.dest} · ${state.date}`;

    $('#mapBody').innerHTML = `
      <div class="say">Here are plans I worked out for ${state.who === 'alone' ? 'you' : state.who}!</div>
      <div id="plans">
        ${state.plans
          .map((p, i) => `<button data-i="${i}"><b>Plan ${i + 1}</b>${data.planNames[i]}</button>`)
          .join('')}
      </div>
    `;

    $('#mapBody').insertAdjacentHTML('afterbegin', heroSvg('heroMap'));
    Tripmate.hero.mount($('#mapBody'));

    document.querySelectorAll('#plans button').forEach((btn) => {
      btn.onclick = () => showPlan(+btn.dataset.i);
    });

    Tripmate.hero.react('ready', 'Pick a plan to see it on the map!');
  }

  function showPlan(index) {
    const plan = state.plans[index];
    const pos = data.dayPositions;
    state.planIdx = index;

    $('#replay').style.display = 'block';
    $('#replay').onclick = () => showPlan(index);
    $('#back').style.display = 'block';
    $('#back').onclick = showPlans;
    $('#planTitle').textContent = `Plan ${index + 1}: ${data.planNames[index]}`;

    const dayCards = plan
      .map(
        (stop, j) => `
        <button class="dayc" style="left:${pos[j][0]}%;top:${pos[j][1]}%" data-j="${j}" aria-label="Day ${j + 1}, ${stop.p}">
          <span class="ph" style="background:linear-gradient(135deg,${stop.c[0]},${stop.c[1]})">${stop.e}</span>
          <span class="l">Day ${j + 1}</span>
          <span class="n">${stop.p}</span>
        </button>`
      )
      .join('');

    $('#mapBody').innerHTML = `
      <svg class="land" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">
        <path class="path" vector-effect="non-scaling-stroke" d="M30 14 Q70 14 ${pos[0][0]} ${pos[0][1]} Q20 40 ${pos[1][0]} ${pos[1][1]} Q95 58 ${pos[2][0]} ${pos[2][1]}"/>
      </svg>
      ${heroSvg('heroMap tour')}
      ${dayCards}
      <button id="wbox">
        <b>Weather</b>
        ${data.weather.slice(0, 3).map((w) => `${w[0]} ${w[3]} ${w[1]}°`).join('<br>')}
      </button>
    `;

    document.querySelectorAll('.dayc').forEach((btn) => {
      btn.onclick = () => showPhotos(plan[+btn.dataset.j]);
    });
    $('#wbox').onclick = showWeather;
    Tripmate.hero.mount($('#mapBody'));
    Tripmate.hero.react('openPlan', `Plan ${index + 1}: ${data.planNames[index]}. Tap a day!`);
  }

  function showPhotos(stop) {
    const slides = [
      [stop.c[0], stop.c[1], stop.e],
      [stop.c[1], stop.c[0], '📸'],
      ['#cfe9ff', '#8fc4a0', '🌴'],
      ['#ffe0b5', stop.c[1], '🌤️'],
    ];
    let idx = 0;
    Tripmate.hero.react('photos', `${stop.p} looks amazing!`);

    Tripmate.modals.openPage(`
      <h2>${stop.p}</h2>
      <div class="slide" id="sl"></div>
      <div class="dots" id="dt">${slides.map(() => '<i></i>').join('')}</div>
      <div class="nav">
        <button id="pv" aria-label="Previous photo">‹</button>
        <button id="nx" aria-label="Next photo">›</button>
      </div>
      <p>${stop.n}. Photos slide on their own; tap the arrows to move yourself.</p>
    `);

    const render = () => {
      const [a, b, emoji] = slides[idx];
      $('#sl').style.background = `linear-gradient(135deg,${a},${b})`;
      $('#sl').textContent = emoji;
      document.querySelectorAll('#dt i').forEach((dot, j) => dot.classList.toggle('on', j === idx));
    };

    const go = (step) => {
      idx = (idx + step + slides.length) % slides.length;
      render();
    };

    render();
    $('#nx').onclick = () => go(1);
    $('#pv').onclick = () => go(-1);
    timers.slide = setInterval(() => go(1), 2500);
  }

  function showWeather() {
    const wx = data.weather;
    const maxTemp = Math.max(...wx.map((w) => w[1]));
    Tripmate.hero.react('rain');

    const bars = wx
      .map((w, i) => {
        const h = (w[1] / maxTemp) * 90;
        return `
          <rect x="${20 + i * 56}" y="${110 - h}" width="38" height="${h}" rx="8" fill="#2e9e5b"/>
          <text x="${39 + i * 56}" y="${104 - h}" text-anchor="middle" font-size="12" fill="currentColor">${w[1]}°</text>
          <text x="${39 + i * 56}" y="130" text-anchor="middle" font-size="12" fill="currentColor">${w[0]}</text>
          <text x="${39 + i * 56}" y="146" text-anchor="middle" font-size="11" fill="currentColor">${w[2]}%</text>
        `;
      })
      .join('');

    Tripmate.modals.openPage(`
      <h2>Weather in ${state.dest}</h2>
      <svg viewBox="0 0 300 150" width="100%" role="img" aria-label="Temperature by day">${bars}</svg>
      <p><b>Report:</b> Warm and humid, 26–29°C. Rain is likely on Wednesday and Friday (bars show high temperature, % under each day is chance of rain). Pack light cotton, a rain jacket and sandals. Plan outdoor stops for Monday and Thursday.</p>
      <div class="list">
        ${wx.map((w) => `<div>${w[0]} ${w[3]}<span>${w[1]}° · ${w[2]}% rain</span></div>`).join('')}
      </div>
    `);
  }

  Tripmate.map = {
    startPlanning,
    showPlans,
  };
})();
