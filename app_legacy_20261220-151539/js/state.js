window.Tripmate = window.Tripmate || {};

Tripmate.$ = (selector) => document.querySelector(selector);
Tripmate.$$ = (selector) => [...document.querySelectorAll(selector)];
Tripmate.wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

Tripmate.state = {
  screen: 'home', // home | chat | route | view3d
  dest: 'Kerala',
  days: 3,
  start: null, // Date, set by chat.js
  budget: null,
  who: null,
  curEmotion: 'happy',
  baseEmo: 'happy',
  curAcc: null,
  baseAcc: 'map',
  busy: false,
  lookLock: false,
  stopIdx: null,
};

Tripmate.timers = {
  bubble: null,
  emotion: null,
  idle: null,
  idleAct: null,
  act: null,
  arms: null,
  acc: null,
  type: null,
  press: null,
};
