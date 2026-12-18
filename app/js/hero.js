window.Tripmate = window.Tripmate || {};

(() => {
  const { $, state, timers } = Tripmate;

  const EMOTIONS = {
    happy: 'hero',
    love: 'heroLove',
    wow: 'heroWow',
    sleep: 'heroSleep',
    wink: 'heroWink',
    think: 'heroThink',
    sad: 'heroSad',
  };

  function say(text, keep = false) {
    document.querySelectorAll('#chat .hero, .heroMap').forEach((heroEl) => {
      heroEl.classList.remove('hop');
      void heroEl.getBoundingClientRect();
      heroEl.classList.add('hop');
    });

    const bubble = $('#bubble');
    bubble.textContent = text;
    clearTimeout(timers.bubble);
    if (!keep) {
      timers.bubble = setTimeout(() => {
        bubble.textContent = '';
      }, 9000);
    }
  }

  function resetIdle() {
    clearTimeout(timers.idle);
    timers.idle = setTimeout(() => {
      if (!document.body.classList.contains('planning')) {
        setEmotion('sleep');
      }
    }, 20000);
  }

  function setEmotion(name, durationMs) {
    state.curEmotion = name;
    document
      .querySelectorAll('#chat .hero use, .heroMap use, #heroThink use')
      .forEach((useEl) => useEl.setAttribute('href', '#' + EMOTIONS[name]));

    clearTimeout(timers.emotion);
    if (durationMs) {
      timers.emotion = setTimeout(() => setEmotion('happy'), durationMs);
    }
    resetIdle();
  }

  function burst(targetEl, emoji) {
    const appRect = $('#app').getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();

    for (let i = 0; i < 6; i++) {
      const particle = document.createElement('span');
      particle.className = 'pt';
      particle.textContent = emoji;
      particle.style.cssText = `
        left: ${targetRect.left - appRect.left + targetRect.width / 2}px;
        top: ${targetRect.top - appRect.top + 10}px;
        --dx: ${(Math.random() - 0.5) * 90}px;
        --dy: ${-50 - Math.random() * 60}px;
        animation-delay: ${i * 60}ms;
      `;
      $('#app').appendChild(particle);
      setTimeout(() => particle.remove(), 1500);
    }
  }

  function initHeroInteractions() {
    document.addEventListener('pointerdown', () => {
      if (state.curEmotion === 'sleep') {
        setEmotion('wow', 1300);
      } else {
        resetIdle();
      }
    });

    document.addEventListener('pointermove', (e) => {
      const appRect = $('#app').getBoundingClientRect();
      const x = ((e.clientX - appRect.left) / appRect.width - 0.5) * 2;
      document
        .querySelectorAll('#chat .hero, .heroMap')
        .forEach((heroEl) => heroEl.style.setProperty('--lean', (x * 9).toFixed(1)));
    });

    document.addEventListener('click', (e) => {
      const heroEl = e.target.closest('.hero, .heroMap');
      if (!heroEl) return;

      const reactions = ['love', 'wow', 'wink', 'love'];
      const reaction = reactions[(Math.random() * 4) | 0];
      setEmotion(reaction, 2300);

      const messages = {
        love: 'Aww, you’re my favourite travel buddy! 💚',
        wow: 'Whoa! You surprised me!',
        wink: 'Psst… I know the best spots 😉',
      };
      say(messages[reaction]);

      heroEl.classList.remove('squish');
      void heroEl.getBoundingClientRect();
      heroEl.classList.add('squish');

      const particleEmoji = reaction === 'love' ? '💚' : reaction === 'wink' ? '✨' : '❗';
      burst(heroEl, particleEmoji);
    });

    resetIdle();
  }

  Tripmate.hero = {
    say,
    setEmotion,
    resetIdle,
    burst,
    initHeroInteractions,
  };
})();
