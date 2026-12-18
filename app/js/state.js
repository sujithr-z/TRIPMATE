window.Tripmate = window.Tripmate || {};

Tripmate.$ = (selector) => document.querySelector(selector);

Tripmate.heroSvg = (cls = '') =>
  `<svg class="${cls}" viewBox="0 0 60 64" width="60"><use href="#hero"/></svg>`;

Tripmate.state = {
  dest: 'Kerala',
  date: null,
  budget: null,
  who: null,
  plans: null,
  curEmotion: 'happy',
};

Tripmate.timers = {
  slide: null,
  bubble: null,
  emotion: null,
  idle: null,
};
