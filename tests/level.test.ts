import { describe, expect, it } from 'vitest';
import { LEVEL, isFree } from '../src/rules/level';

const STEP = 12;
/** Every spot you can walk to from the start, without going near the enemies that are still standing. */
function reachable(standing: string[]) {
  const foes = LEVEL.enemies.filter(e => standing.includes(e.id));
  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x <= LEVEL.width && y <= LEVEL.height && isFree(x, y) && !foes.some(e => Math.hypot(e.x - x, e.y - y) < e.sees);
  const seen = new Set<string>(), todo: [number, number][] = [[LEVEL.start[0], LEVEL.start[1]]];
  const near = (x: number, y: number, r: number) => [...seen].some(k => { const [a, b] = k.split(',').map(Number); return Math.hypot(a - x, b - y) < r; });
  while (todo.length) {
    const [x, y] = todo.pop()!, key = `${x},${y}`;
    if (seen.has(key) || !ok(x, y)) continue;
    seen.add(key);
    todo.push([x + STEP, y], [x - STEP, y], [x, y + STEP], [x, y - STEP]);
  }
  return near;
}
const at = (id: string) => LEVEL.enemies.find(e => e.id === id)!;

describe('the road', () => {
  it('lets you reach everyone and everything, and the way out', () => {
    const near = reachable([]);
    for (const t of LEVEL.things) expect(near(t.x, t.y, t.reach), t.id).toBe(true);
    for (const p of LEVEL.people) expect(near(p.x, p.y, 110), p.id).toBe(true);
    for (const e of LEVEL.enemies) expect(near(e.x, e.y, 60), e.id).toBe(true);
    expect(near(LEVEL.exitX + 20, 900, 40)).toBe(true);
  });
  it.each([['soldier1', 'soldier2'], ['soldier3', 'army']])('cannot be walked past %s', (id, next) => {
    expect(reachable([id])(at(next).x, at(next).y, 60)).toBe(false);
  });
  it('keeps the way out behind the army', () => expect(reachable(['army'])(LEVEL.exitX + 20, 900, 60)).toBe(false));
  it('leaves soldier2 and the chest optional', () => {
    const near = reachable(['soldier2']), chest = LEVEL.things.find(t => t.id === 'chest')!;
    expect(near(chest.x, chest.y, chest.reach)).toBe(false);
    expect(near(at('soldier3').x, at('soldier3').y, 60)).toBe(true);
  });
});
