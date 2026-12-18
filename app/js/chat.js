window.Tripmate = window.Tripmate || {};

(() => {
  const { $, state, data } = Tripmate;

  function runIntro() {
    const intro = $('#intro');
    setTimeout(() => intro.classList.add('s1'), 150);
    setTimeout(() => intro.classList.add('s2'), 2000);
    setTimeout(() => {
      intro.classList.add('s3');
      $('#home').classList.add('on');
      Tripmate.hero.say('Hi, I’m Hero! Tell me where you want to go.');
    }, 4100);
    setTimeout(() => intro.remove(), 5000);
  }

  function closePanel() {
    $('#panel').classList.remove('on');
    document.body.classList.remove('panel');
  }

  function openPanel(kind) {
    const panel = $('#panel');
    document.body.classList.add('panel');
    panel.classList.add('on');

    if (kind === 'date') {
      const firstDay = new Date(2027, 0, 1).getDay();
      let html =
        '<h3>Pick a date (January 2027)</h3><div class="cal">' +
        ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<b>${d}</b>`).join('') +
        '<span></span>'.repeat(firstDay);

      for (let d = 1; d <= 31; d++) {
        html += `<button data-d="${d}">${d}</button>`;
      }
      panel.innerHTML = html + '</div>';

      panel.querySelectorAll('[data-d]').forEach((btn) => {
        btn.onclick = () => {
          state.date = 'Jan ' + btn.dataset.d;
          btn.classList.add('sel');
          setTimeout(advanceFlow, 250);
        };
      });
    } else {
      const travelStyles = [
        { key: 'friends', label: '👯 Friends' },
        { key: 'couple', label: '💑 Couple' },
        { key: 'family', label: '👪 Family' },
        { key: 'alone', label: '🎒 Alone' },
      ];

      panel.innerHTML = `
        <h3>Budget (₹) and who’s coming?</h3>
        <input id="bud" inputmode="numeric" placeholder="e.g. 25000" value="${state.budget || ''}" aria-label="Budget">
        <div class="row">
          ${travelStyles
            .map(
              (w) =>
                `<button class="chip ${state.who === w.key ? 'sel' : ''}" data-w="${w.key}">${w.label}</button>`
            )
            .join('')}
        </div>
        <button class="cta" id="ok">Plan my trip</button>
      `;

      panel.querySelectorAll('[data-w]').forEach((chip) => {
        chip.onclick = () => {
          state.who = chip.dataset.w;
          panel.querySelectorAll('.chip').forEach((x) => x.classList.toggle('sel', x === chip));
        };
      });

      $('#ok').onclick = () => {
        const val = $('#bud').value.trim();
        if (!val || !state.who) {
          Tripmate.hero.say('I need both a budget and a travel style.');
          Tripmate.hero.setEmotion('sad', 2600);
          return;
        }
        state.budget = val;
        advanceFlow();
      };
    }
  }

  function advanceFlow() {
    if (!state.date) {
      openPanel('date');
      Tripmate.hero.say(`${state.dest}, nice! When are you going?`, true);
    } else if (!state.budget || !state.who) {
      openPanel('bw');
      Tripmate.hero.say('Two more things: your budget, and who’s coming?', true);
    } else {
      closePanel();
      Tripmate.map.startPlanning();
    }
  }

  function handleMessage(input) {
    const lower = input.toLowerCase();
    Tripmate.hero.setEmotion('wink', 1400);

    const destMatch = input.match(
      /(?:for|to|in|visit)\s+([A-Za-z ]{3,30}?)(?:\s+(?:with|on|in|next|from|for|budget)\b|[.,!?]|$)/i
    );
    if (destMatch) {
      state.dest = destMatch[1].trim().replace(/^\w/, (c) => c.toUpperCase());
    } else if (input.split(' ').length <= 3) {
      state.dest = input.replace(/^\w/, (c) => c.toUpperCase());
    }

    if (data.months.some((m) => lower.includes(m)) || /tomorrow|weekend|next week/.test(lower)) {
      state.date =
        input.match(/\b(\d{1,2}\s?\w{3,}|\w{3,}\s?\d{1,2}|tomorrow|weekend|next week)\b/i)?.[0] ||
        'soon';
    }

    const budgetMatch = lower.match(
      /(?:₹|rs\.?|\$|inr)\s?([\d,]+k?)|([\d,]+k?)\s?(?:rupees|rs|inr)|budget\D{0,6}([\d,]+k?)/
    );
    if (budgetMatch) {
      state.budget = budgetMatch[1] || budgetMatch[2] || budgetMatch[3];
    }

    const whoMatch = ['friends', 'couple', 'family', 'alone'].find(
      (x) => lower.includes(x) || (x === 'alone' && /solo|myself/.test(lower))
    );
    if (whoMatch) {
      state.who = whoMatch;
    }

    $('#hint').textContent = state.dest;
    advanceFlow();
  }

  function initChat() {
    $('#form').onsubmit = (e) => {
      e.preventDefault();
      const val = $('#msg').value.trim();
      if (!val) return;
      $('#msg').value = '';
      handleMessage(val);
    };
  }

  Tripmate.chat = {
    runIntro,
    initChat,
  };
})();
