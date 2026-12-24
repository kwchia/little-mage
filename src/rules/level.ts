// Where you can and cannot walk. Reads the same level file that the map picture is painted from.
import level from '../data/level1.json';

export const LEVEL = level;
export const MAGE_RADIUS = 34;

type Circle = { x: number; y: number; r: number };
type Box = { x: number; y: number; w: number; h: number };
type Oval = { x: number; y: number; rx: number; ry: number };

const river = level.river;
const bridgeTop = river.bridgeY - river.bridgeHeight / 2 + 8, bridgeBottom = river.bridgeY + river.bridgeHeight / 2 - 8;
const [stallX, stallY, stallW, stallH] = level.stall;
const c = level.castle;

const circles: Circle[] = [
  ...level.trees.map(([x, y, r]) => ({ x, y, r: r * .92 })),
  ...level.rocks.map(([x, y, r]) => ({ x, y, r: r * .85 })),
  ...level.tents.map(([x, y, r]) => ({ x, y, r: r * .92 })),
  { x: level.well[0], y: level.well[1], r: level.well[2] },
  { x: level.fire[0], y: level.fire[1] - 190, r: 58 },
  ...level.people.map(p => ({ x: p.x, y: p.y, r: 38 })),
  ...level.things.filter(t => t.art).map(t => ({ x: t.x, y: t.y, r: 34 })),
];
const boxes: Box[] = [
  ...level.houses.map(([x, y, w, h]) => ({ x: +x, y: +y, w: +w, h: +h })),
  { x: stallX - stallW / 2, y: stallY - stallH / 2, w: stallW, h: stallH + 24 },
  { x: c.x - 250 * c.size, y: c.y - 215 * c.size, w: 500 * c.size, h: 430 * c.size },
  { x: river.x, y: 0, w: river.width, h: bridgeTop },
  { x: river.x, y: bridgeBottom, w: river.width, h: level.height - bridgeBottom },
];
const ovals: Oval[] = level.ponds.map(([x, y, rx, ry]) => ({ x, y, rx, ry }));
const top = level.border.top + level.border.radius * .85, bottom = level.border.bottom - level.border.radius * .85;

/** Moves a walker out of anything solid, so it slides along walls and trees. */
export function keepOut(x: number, y: number, r = MAGE_RADIUS) {
  for (let pass = 0; pass < 3; pass++) {
    for (const q of circles) {
      const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy) || 1, need = q.r + r;
      if (d < need) { x = q.x + dx / d * need; y = q.y + dy / d * need; }
    }
    for (const q of ovals) {
      const dx = (x - q.x) / (q.rx + r), dy = (y - q.y) / (q.ry + r), d = Math.hypot(dx, dy) || 1;
      if (d < 1) { x = q.x + dx / d * (q.rx + r); y = q.y + dy / d * (q.ry + r); }
    }
    for (const q of boxes) {
      const nx = Math.max(q.x, Math.min(x, q.x + q.w)), ny = Math.max(q.y, Math.min(y, q.y + q.h));
      const dx = x - nx, dy = y - ny, d = Math.hypot(dx, dy);
      if (d >= r) continue;
      if (d > 0) { x = nx + dx / d * r; y = ny + dy / d * r; continue; }
      const out = [x - q.x, q.x + q.w - x, y - q.y, q.y + q.h - y], side = out.indexOf(Math.min(...out)); // inside: leave by the nearest side
      if (side === 0) x = q.x - r; else if (side === 1) x = q.x + q.w + r; else if (side === 2) y = q.y - r; else y = q.y + q.h + r;
    }
    x = Math.max(r, Math.min(level.width - r, x));
    y = Math.max(top + r, Math.min(bottom - r, y));
  }
  return { x, y };
}

export const isFree = (x: number, y: number, r = MAGE_RADIUS) => {
  const q = keepOut(x, y, r);
  return Math.hypot(q.x - x, q.y - y) < .5;
};
