'use client';

import { useEffect, useRef, useState } from 'react';

export type HeroEmotion =
  | 'happy' | 'love' | 'wow' | 'sleep' | 'wink' | 'think' | 'sad'
  | 'cheer' | 'dizzy' | 'cool' | 'giggle' | 'listen' | 'cold';
export type HeroAction = 'jump' | 'squish' | 'spin' | 'shake' | 'nod' | 'cheer' | 'wobble' | 'sway' | 'hug';
export type HeroArms = 'up' | 'hug' | 'wave';
export interface HeroMood { e: HeroEmotion; a?: HeroAction; arms?: HeroArms; ms?: number; say?: string }

// Task-based reactions: what Hero does while the user does something.
export const MOODS = {
  focus: { e: 'listen', say: 'I’m all ears. Where to?' },
  typing: { e: 'listen', a: 'nod' },
  send: { e: 'wink', a: 'nod', arms: 'wave', ms: 1400 },
  askDate: { e: 'think', a: 'sway', ms: 4000 },
  askBudget: { e: 'wow', a: 'nod' },
  planning: { e: 'think', a: 'sway', ms: 60000 },
  ready: { e: 'cheer', a: 'cheer', arms: 'up', ms: 2600 },
  openPlan: { e: 'wink', arms: 'wave', a: 'nod' },
  photos: { e: 'wow', a: 'jump' },
  fav: { e: 'love', a: 'squish' },
  error: { e: 'sad', a: 'shake', ms: 2800 },
  cat: { e: 'wink', a: 'nod', ms: 1500 },
  welcome: { e: 'happy', a: 'cheer', arms: 'wave', ms: 2200 },
} satisfies Record<string, HeroMood>;
export type HeroTask = keyof typeof MOODS;

const INK = '#12302f';
const E = (x: number, y: number, r = 2.6) =>
  `<ellipse class="blink" cx="${x}" cy="${y}" rx="${r}" ry="${r + 0.8}" fill="${INK}"/><circle cx="${x + 0.8}" cy="${y - 1.2}" r=".9" fill="#fff"/>`;
const ARC = (x: number, up: boolean) =>
  `<path d="M${x - 3} 34 Q${x} ${up ? 29.5 : 38} ${x + 3} 34" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
const SMILE = `<path d="M25 40 Q30 45.5 35 40" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
const OPEN = (w = 5) => `<path class="mouth" d="M${30 - w} 39.5 Q30 47 ${30 + w} 39.5Z" fill="${INK}"/>`;
const HEART = (x: number) =>
  `<g transform="translate(${x} 33)"><path class="beat" d="M0 -1.5C-3 -4.5 -5.5 0 0 3.5 5.5 0 3 -4.5 0 -1.5Z" fill="#f0566a"/></g>`;
const T = (x: number, y: number, s: string, c = INK) => `<text x="${x}" y="${y}" fill="${c}">${s}</text>`;
const SPIRAL = (x: number) =>
  `<g class="spiral"><path d="M${x} 33 m-3 0 a3 3 0 1 1 3 3 a1.8 1.8 0 1 1 -1.8 -1.8" fill="none" stroke="${INK}" stroke-width="1.3"/></g>`;

const FACES: Record<HeroEmotion, string> = {
  happy: E(23, 33) + E(37, 33) + OPEN(),
  love: HEART(23) + HEART(37) + SMILE,
  wow: `<circle cx="23" cy="33" r="3.6" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle cx="37" cy="33" r="3.6" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle cx="23" cy="33" r="1.6" fill="${INK}"/><circle cx="37" cy="33" r="1.6" fill="${INK}"/><ellipse class="mouth" cx="30" cy="42" rx="2.6" ry="3.4" fill="${INK}"/>`,
  sleep: ARC(23, false) + ARC(37, false) + `<ellipse class="mouth" cx="30" cy="42" rx="1.8" ry="1.4" fill="${INK}"/>`,
  wink: E(23, 33) + ARC(37, true) + OPEN(),
  think: E(25, 31) + E(39, 31) + `<path d="M26 41.5 L34 40" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,
  sad: E(23, 34) + E(37, 34) + `<path d="M19 29 L26 31M41 29 L34 31" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/><path d="M25 43 Q30 38.5 35 43" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><path d="M40 38 q1.5 3 0 4 q-1.5 -1 0 -4Z" fill="#6ec3f0"/>`,
  cheer: ARC(23, true) + ARC(37, true) + OPEN(6),
  dizzy: SPIRAL(23) + SPIRAL(37) + `<path d="M25 42 q2.5 -3 5 0 t5 0" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`,
  cool: `<rect x="17" y="29" width="11" height="7.5" rx="3.2" fill="${INK}"/><rect x="32" y="29" width="11" height="7.5" rx="3.2" fill="${INK}"/><path d="M28 31.5 h4" stroke="${INK}" stroke-width="1.6"/><path d="M25 41 Q31 45 36 40" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,
  giggle: ARC(23, true) + ARC(37, true) + `<path class="mouth" d="M24 39 Q30 48 36 39Z" fill="${INK}"/>`,
  listen: E(22, 33, 3.1) + E(38, 33, 3.1) + `<path d="M19 27 Q23 24.5 27 27M33 27 Q37 24.5 41 27" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/><ellipse class="mouth" cx="30" cy="42" rx="2" ry="2.2" fill="${INK}"/>`,
  cold: `<path d="M20 33 h6M34 33 h6" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><path d="M25 42 q2.5 -3 5 0 t5 0" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><circle cx="20" cy="38" r="3" fill="#8fd6ff" opacity=".6"/><circle cx="40" cy="38" r="3" fill="#8fd6ff" opacity=".6"/>`,
};

const faces = Object.entries(FACES).map(([k, v]) => `<g class="f f-${k}">${v}</g>`).join('');

const BODY = `<svg viewBox="0 0 60 66" aria-hidden="true"><g class="h-fig">
<ellipse cx="30" cy="63.5" rx="15" ry="2.4" fill="#0a3a3c22"/>
<g class="sprout"><path d="M30 18 Q30 12 31 8" stroke="#2e8a52" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M31 9 Q38 4 41 9 Q36 13 31 9Z" fill="#86e07a" stroke="#2e8a52" stroke-width="1.2"/><path d="M30.5 10 Q24 5 21 9.5 Q26 13 30.5 10Z" fill="#a9ee94" stroke="#2e8a52" stroke-width="1.2"/></g>
<g class="h-arm l"><ellipse cx="10" cy="45" rx="4" ry="8" fill="#8fd0da" stroke="#247b7d" stroke-width="1.5"/></g>
<g class="h-arm r"><ellipse cx="50" cy="45" rx="4" ry="8" fill="#8fd0da" stroke="#247b7d" stroke-width="1.5"/></g>
<ellipse cx="22" cy="61" rx="5.5" ry="3" fill="#247b7d"/><ellipse cx="38" cy="61" rx="5.5" ry="3" fill="#247b7d"/>
<ellipse cx="30" cy="39" rx="19.5" ry="21.5" fill="#8fd0da" stroke="#247b7d" stroke-width="1.8"/>
<ellipse cx="30" cy="47" rx="11" ry="10" fill="#e4f3f6" opacity=".85"/>
<circle cx="19" cy="39" r="3" fill="#f08a5d" opacity=".45"/><circle cx="41" cy="39" r="3" fill="#f08a5d" opacity=".45"/>
<g class="look">${faces}</g>
<g class="fx fx-sleep">${T(44, 16, 'z', '#164f52')}${T(49, 10, 'Z', '#164f52')}</g>
<g class="fx fx-love">${T(42, 14, '💚')}${T(14, 12, '💗')}</g>
<g class="fx fx-think">${T(44, 14, '?', '#164f52')}</g>
<g class="fx fx-cheer">${T(42, 12, '✨')}${T(10, 14, '🎉')}</g>
<g class="fx fx-cold">${T(44, 18, '❄')}${T(10, 20, '❄')}</g>
<g class="fx fx-sad">${T(44, 16, '…', '#164f52')}</g>
<g class="fx fx-dizzy"><g class="orbit">${T(24, 12, '★', '#f2b33d')}${T(36, 12, '★', '#f2b33d')}</g></g>
</g></svg>`;

const ONCE: Partial<Record<HeroAction, number>> = { jump: 800, squish: 600, spin: 950, shake: 800, nod: 650, cheer: 1300, hug: 1600 };
const pick = <T,>(a: T[]) => a[(Math.random() * a.length) | 0];

interface Props {
  emotion?: HeroEmotion;
  action?: HeroAction | null;
  actionKey?: number; // change to replay the same action
  arms?: HeroArms | null;
  talking?: boolean;
  size?: number;
  className?: string;
  onSay?: (text: string) => void;
}

export function HeroMascot({ emotion = 'happy', action, actionKey = 0, arms, talking, size, className = '', onSay }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [local, setLocal] = useState<{ e?: HeroEmotion; a?: HeroAction; arms?: HeroArms }>({});
  const taps = useRef(0);
  const timers = useRef<{ tap?: ReturnType<typeof setTimeout>; press?: ReturnType<typeof setTimeout>; local?: ReturnType<typeof setTimeout>; idle?: ReturnType<typeof setTimeout> }>({});
  const held = useRef(false);
  const [lk, setLk] = useState(0); // bump to replay local action

  const flash = (e: HeroEmotion, a?: HeroAction, ar?: HeroArms, ms = 2000) => {
    setLocal({ e, a, arms: ar });
    setLk((k) => k + 1);
    clearTimeout(timers.current.local);
    timers.current.local = setTimeout(() => setLocal({}), ms);
  };

  const sleepSoon = () => {
    clearTimeout(timers.current.idle);
    timers.current.idle = setTimeout(() => setLocal({ e: 'sleep', a: 'sway' }), 22000);
  };

  // Play the action (prop or local) by restarting the CSS animation
  const act = local.a ?? action ?? null;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.removeAttribute('data-a');
    if (!act) return;
    void el.offsetWidth;
    el.dataset.a = act;
    const d = ONCE[act];
    if (!d) return;
    const t = setTimeout(() => el.removeAttribute('data-a'), d);
    return () => clearTimeout(t);
  }, [act, actionKey, lk]);

  // Eyes follow the pointer; wake on any touch; fall asleep when idle
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 160);
      el.style.setProperty('--lx', ((dx / d) * 2 * k).toFixed(2));
      el.style.setProperty('--ly', ((dy / d) * 1.4 * k).toFixed(2));
      el.style.setProperty('--lean', ((dx / window.innerWidth) * 8).toFixed(1));
    };
    const down = () => {
      setLocal((l) => (l.e === 'sleep' ? { e: 'wow' } : l));
      sleepSoon();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', down);
    sleepSoon();
    const t = timers.current;
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      Object.values(t).forEach((x) => clearTimeout(x));
    };
  }, []);

  const tap = () => {
    clearTimeout(timers.current.tap);
    timers.current.tap = setTimeout(() => (taps.current = 0), 2200);
    taps.current++;
    const n = taps.current;
    if ((local.e ?? emotion) === 'sleep') {
      flash('wow', 'jump', undefined, 1400);
      onSay?.('Zzz… huh? I’m awake, I’m awake!');
    } else if (n >= 7) {
      taps.current = 0;
      flash('dizzy', 'wobble', undefined, 2600);
      onSay?.('Okay okay, I’m dizzy now! 😵');
    } else if (n >= 4) {
      flash('wow', 'spin', undefined, 1500);
      onSay?.(pick(['Wheee!', 'Again, again!', 'I can spin!']));
    } else if (n >= 2) {
      flash('giggle', 'squish', undefined, 1600);
      onSay?.(pick(['Hehe, that tickles!', 'Ha! Stop it 😄', 'You’re silly!']));
    } else {
      const r = pick<HeroEmotion>(['love', 'wink', 'giggle', 'wow']);
      flash(r, pick<HeroAction>(['jump', 'squish', 'nod']));
      onSay?.({ love: 'You’re my favourite travel buddy! 💚', wink: 'Psst… I know the best spots 😉', giggle: 'Hehe! Hi there!', wow: 'Whoa! You surprised me!' }[r as 'love'] ?? 'Hi!');
    }
  };

  const e = local.e ?? emotion;
  const ar = local.arms ?? arms ?? undefined;

  return (
    <div
      ref={ref}
      className={`hero ${talking ? 'talking' : ''} ${className}`}
      style={size ? { width: size, height: Math.round(size * 1.1) } : undefined}
      data-hero
      data-e={e}
      data-arms={ar}
      role="button"
      tabIndex={0}
      aria-label="Hero, your travel buddy. Tap to play."
      onPointerDown={() => {
        held.current = false;
        timers.current.press = setTimeout(() => {
          held.current = true;
          flash('love', 'hug', 'hug', 1800);
          onSay?.('Group hug! 🤗');
        }, 650);
      }}
      onPointerUp={() => {
        clearTimeout(timers.current.press);
        if (!held.current) tap();
      }}
      onPointerLeave={() => clearTimeout(timers.current.press)}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          tap();
        }
      }}
      dangerouslySetInnerHTML={{ __html: `<div class="h-float">${BODY}</div>` }}
    />
  );
}
