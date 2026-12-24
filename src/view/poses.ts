// Poses for the front-view puppets, as keyframes. Angles in degrees, clockwise. x moves toward the opponent.
export interface Pose {
  x?: number; air?: number; lean?: number; down?: number; sq?: number; armL?: number; armR?: number; staff?: number; head?: number;
  headY?: number; hatY?: number; hat?: number; legL?: number; legR?: number; eye?: number; look?: number; shut?: number; fade?: number;
}
type Key = [time: number, pose: Pose];
export interface Act { length: number; loop?: boolean; hold?: boolean; at: (t: number) => Pose }

const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (x: number) => x * x * (3 - 2 * x);
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

/** Smooth steps between keys. A value left out of a key holds its last one. */
function between(keys: Key[], t: number): Pose {
  const out: Pose = {};
  for (const part of new Set(keys.flatMap(k => Object.keys(k[1]) as (keyof Pose)[]))) {
    let a: Key | undefined, b: Key | undefined;
    for (const k of keys) if (part in k[1]) { if (k[0] <= t) a = k; else b ??= k; }
    out[part] = !a ? b![1][part] : !b ? a[1][part] : a[1][part]! + (b[1][part]! - a[1][part]!) * ease(span(t, a[0], b[0]));
  }
  return out;
}
const blink = (t: number, when: number) => { const d = Math.abs(t - when); return d < .09 ? .12 + d / .09 * .88 : 1; };
const STILL: Pose = { x: 0, air: 0, sq: 1, lean: 0, down: 5, armR: 0, armL: 0, staff: 0, head: 0, hat: 0, hatY: 0, legL: 0, legR: 0 };
const acted = (length: number, keys: Key[], extra: (t: number) => Pose = () => ({}), hold = false): Act => ({ length, hold, at: t => ({ ...between(keys, t), ...extra(t) }) });

/** Seconds into each attack when the spell leaves the staff. */
export const RELEASE = { fire: 1.18, water: 1.18, air: 1.36 };

const poses = {
  wait: {
    length: 4.8, loop: true,
    at: (t: number) => { const w = t * Math.PI * 2 / 2.4; return { down: 5 + 5 * Math.sin(w), armL: 2 * Math.sin(w - .6), head: 1.2 * Math.sin(w - .9), hat: 1.2 * Math.sin(w - 1.3), eye: Math.min(blink(t, 1.3), blink(t, 3.7), blink(t, 3.95)), look: 1 }; },
  },
  fire: acted(2.4, [[0, STILL], [.25, STILL], [.8, { x: -35, lean: -7, down: 30, armR: -28, armL: -20, staff: -32, head: -4, hat: -3 }], [1.05, { x: -38, lean: -8, down: 33, armR: -30, staff: -36 }], [1.2, { x: 45, lean: 9, down: 14, armR: -62, armL: 35, staff: 44, head: 5, hat: 8 }], [1.75, { x: 45, lean: 7, down: 14, armR: -58, armL: 30, staff: 40, head: 4, hat: 0 }], [2.4, STILL]], () => ({ look: 1 })),
  water: acted(2.5, [[0, STILL], [.2, STILL], [.85, { air: 0, down: -6, armR: -118, armL: 70, staff: -6, head: -5, lean: -4, hatY: 0 }], [1.02, { air: 60, down: -6, armR: -124, armL: 80, staff: -8, lean: -4, hatY: -8 }], [1.2, { air: 0, down: 46, armR: -22, armL: 20, staff: 10, head: 6, lean: 6, hatY: 0 }], [1.8, { down: 36, armR: -22, armL: 20, staff: 9, head: 4, lean: 5 }], [2.5, STILL]], () => ({ look: 1 })),
  air: acted(2.5, [[0, STILL], [.2, STILL], [.5, { armR: -70, armL: 25, lean: -3, down: 12, hat: -4 }], [1.2, { armR: -74, armL: 30, lean: -5, down: 18, hat: -6, x: -15 }], [1.38, { armR: -80, armL: -28, lean: 9, down: 10, hat: 9, x: 40 }], [1.9, { armR: -78, armL: -24, lean: 7, down: 10, hat: 4, x: 38 }], [2.5, STILL]],
    t => ({ look: 1, staff: t < 1.3 ? 720 * Math.pow(span(t, .35, 1.3), 1.6) : between([[1.3, { staff: 0 }], [1.42, { staff: 38 }], [1.9, { staff: 34 }], [2.5, { staff: 0 }]], t).staff })),
  lift: acted(1.7, [[0, STILL], [.45, { air: 0, down: -6, armR: -112, armL: 74, staff: -4, head: -5 }], [.6, { air: 46, hatY: -14 }], [.78, { air: 0, down: 12, hatY: 0 }], [1.2, { down: 0, armR: -108, armL: 70 }], [1.7, STILL]]),
  hurt: acted(1.75, [[0, STILL], [.15, { x: -45, lean: -13, down: 18, armL: 55, armR: -48, staff: -26, head: -12, hat: -9 }], [.5, { x: -55, lean: -9, down: 36, armL: 18, armR: -14, staff: -10, head: 9, hat: 5 }], [.9, { lean: -2, head: -8, down: 30, hat: -4 }], [1.2, { lean: 2, head: 8, hat: 4, x: -40 }], [1.75, STILL]], t => ({ shut: t < 1.25 ? 1 : 0 })),
  defend: acted(1.6, [[0, STILL], [.15, { x: -38, lean: -9, down: 60, armR: -34, armL: -50, staff: 14, head: 7 }], [.55, { x: -24, lean: -4, down: 52 }], [1, { x: -20, lean: -4, down: 50, armR: -34, armL: -50, staff: 14, head: 7 }], [1.6, STILL]], t => ({ shut: t < .5 ? 1 : 0 })),
  cheer: { // jumps for joy: winning, and enemies charmed by Cheer
    length: 2.4, loop: false,
    at: (t: number) => {
      const u = (t % .8) / .8, j = u < .18 ? 0 : Math.sin(Math.PI * span(u, .18, .88)), s = Math.floor(t / .8) % 2 ? 1 : -1;
      return { air: 105 * j, sq: u < .18 ? 1 - .07 * Math.sin(Math.PI * u / .18) : 1 + .03 * j, down: 8 - 8 * j, armL: 78 + 22 * j, armR: -92 - 22 * j, staff: 6 + 10 * s * j, head: 5 * s * j, hatY: -20 * Math.max(0, Math.sin(Math.PI * span(u, .45, 1))) ** 2, legL: 12 * j, legR: -12 * j };
    },
  },
  fall: acted(1.5, [[0, STILL], [.2, { x: -40, lean: -12, armL: 60, armR: -55, head: -10 }], [.6, { lean: 6, x: -20, down: 50, armL: 10, armR: -6 }], [1.1, { lean: -4, down: 120, head: 16, hat: 12, hatY: 22, staff: 30 }], [1.5, { down: 126 }]], () => ({ shut: 1 }), true),
  poof: acted(1.1, [[0, { ...STILL, fade: 1 }], [.2, { x: -40, lean: -14, armL: 70, armR: -60, head: -12 }], [.5, { fade: 1, down: 40 }], [1.1, { fade: 0, down: 90, lean: 4 }]], () => ({ shut: 1 }), true),
} satisfies Record<string, Act>;
export type PoseName = keyof typeof poses;
export const POSES: Record<PoseName, Act> = poses;
