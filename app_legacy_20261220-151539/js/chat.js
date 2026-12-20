window.Tripmate = window.Tripmate || {};

(() => {
  const { $, state, data, wait } = Tripmate;

  async function runIntro() {
    const intro = $('#intro');
    await wait(150);
    intro.classList.add('s1'); // pin draws
    await wait(1200);
    intro.classList.add('s2'); // word + tagline
    await wait(1500);
    intro.classList.add('s3'); // hero hops in
    Tripmate.hero.react('welcome');
    await wait(1700);
    await Tripmate.nav.go('home', {
      hold: 500,
      onSwap: () => {
        Tripmate.hero.react('welcome', 'Hi, I’m Hero! Tell me where you want to go.');
      },
    });
    intro.classList.remove('s1', 's2', 's3');
  }

  function closePanel() {
    $('#panel').classList.remove('on');
    $('#scrim').classList.remove('on');
    document.body.classList.remove('panel');
  }

  function openPanel(kind) {
    const panel = $('#panel');
    document.body.classList.add('panel');
    $('#scrim').classList.add('on');
    $('#scrim').onclick = closePanel;
    panel.classList.add('on');

    if (kind === 'date') {
      const firstDay = new Date(2027, 0, 1).getDay();
      let html =
        '<h3>Pick a date · January 2027</h3><div class="cal">' +
        ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<b>${d}</b>`).join('') +
        '<span></span>'.repeat(firstDay);
      for (let d = 1; d <= 31; d++) html += `<button data-d="${d}">${d}</button>`;
      panel.innerHTML = html + '</div>';

      panel.querySelectorAll('[data-d]').forEach((btn) => {
        btn.onclick = () => {
          state.date = 'Jan ' + btn.dataset.d;
          btn.classList.add('sel');
          Tripmate.hero.react('fav', `Jan ${btn.dataset.d}, perfect!`);
          setTimeout(advanceFlow, 350);
        };
      });
    } else {
      const styles = [
        { key: 'friends', label: '👯 Friends' },
        { key: 'couple', label: '💑 Couple' },
        { key: 'family', label: '👪 Family' },
        { key: 'alone', label: '🎒 Alone' },
      ];
      panel.innerHTML = `
        <h3>Budget (₹) and who’s coming?</h3>
        <input id="bud" inputmode="numeric" placeholder="e.g. 25000" value="${state.budget || ''}" aria-label="Budget">
        <div class="row">${styles
          .map((w) => `<button class="chip ${state.who === w.key ? 'sel' : ''}" data-w="${w.key}">${w.label}</button>`)
          .join('')}</div>
        <button class="cta" id="ok">Plan my trip</button>`;

      panel.querySelectorAll('[data-w]').forEach((chip) => {
        chip.onclick = () => {
          state.who = chip.dataset.w;
          panel.querySelectorAll('.chip').forEach((x) => x.classList.toggle('sel', x === chip));
          Tripmate.hero.react('cat');
        };
      });

      $('#ok').onclick = (e) => {
        const val = $('#bud').value.trim();
        if (!val || !state.who) {
          Tripmate.hero.react('error', 'I need both a budget and a travel style.');
          return;
        }
        state.budget = val;
        advanceFlow(e);
      };
    }
  }

  function advanceFlow(e) {
    if (!state.date) {
      openPanel('date');
      Tripmate.hero.react('askDate', `${state.dest}, nice! When are you going?`);
    } else if (!state.budget || !state.who) {
      openPanel('bw');
      Tripmate.hero.react('askBudget', 'Two more things: your budget, and who’s coming?');
    } else {
      closePanel();
      Tripmate.map.startPlanning(e && e.clientX ? { x: e.clientX, y: e.clientY } : {});
    }
  }

  function handleMessage(input) {
    const lower = input.toLowerCase();
    Tripmate.hero.react('send');

    const destMatch = input.match(
      /(?:for|to|in|visit)\s+([A-Za-z ]{3,30}?)(?:\s+(?:with|on|in|next|from|for|budget)\b|[.,!?]|$)/i
    );
    if (destMatch) state.dest = destMatch[1].trim().replace(/^\w/, (c) => c.toUpperCase());
    else if (input.split(' ').length <= 3) state.dest = input.replace(/^\w/, (c) => c.toUpperCase());

    if (data.months.some((m) => lower.includes(m)) || /tomorrow|weekend|next week/.test(lower)) {
      state.date =
        input.match(/\b(\d{1,2}\s?\w{3,}|\w{3,}\s?\d{1,2}|tomorrow|weekend|next week)\b/i)?.[0] || 'soon';
    }

    const b = lower.match(/(?:₹|rs\.?|\$|inr)\s?([\d,]+k?)|([\d,]+k?)\s?(?:rupees|rs|inr)|budget\D{0,6}([\d,]+k?)/);
    if (b) state.budget = b[1] || b[2] || b[3];

    const who = ['friends', 'couple', 'family', 'alone'].find(
      (x) => lower.includes(x) || (x === 'alone' && /solo|myself/.test(lower))
    );
    if (who) state.who = who;

    $('#hint').textContent = state.dest;
    setTimeout(advanceFlow, 500);
  }

  function initChat() {
    $('#form').onsubmit = (e) => {
      e.preventDefault();
      const val = $('#msg').value.trim();
      if (!val) {
        Tripmate.hero.react('error', 'Type a place first, like “Munnar”.');
        return;
      }
      $('#msg').value = '';
      handleMessage(val);
    };
  }

  Tripmate.chat = { runIntro, initChat, advanceFlow, openPanel, closePanel };
})();
