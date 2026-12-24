import { describe, expect, it } from 'vitest';
import { defaultRules, type Rules, type SpellId } from '../src/data';
import { Battle, type Bag } from '../src/rules/battle';

/** Dice that land on the given faces, in order. */
const faces = (...n: number[]) => () => (n.shift()! - 1) / 6 + .01;
const fight = (dice: number[], rules: Partial<Rules> = {}, bag: Bag = {}, life = 18) =>
  new Battle('soldier', life, bag, { ...defaultRules(), ...rules }, faces(...dice));

describe('your spells', () => {
  it('Water does one die and is always ready', () => {
    const b = fight([4]);
    b.cast('water');
    expect(b.enemyLife).toBe(10);
    expect(b.turnsLeft('water')).toBe(0);
  });
  it('Fire does two dice, then sits out exactly one turn', () => {
    const b = fight([3, 4, 1]);
    b.cast('fire');
    expect(b.enemyLife).toBe(7);
    expect(() => b.cast('fire')).toThrow();
    b.cast('water');
    expect(b.turnsLeft('fire')).toBe(0);
  });
  it('Air does half a die rounded up, and halves only the next attack', () => {
    const b = fight([3, /* breeze */ 6, 5, /* breeze */ 6, 5]);
    b.cast('air');
    expect(b.enemyLife).toBe(12);
    b.enemyTurn();
    expect(b.life).toBe(15);
    b.enemyTurn();
    expect(b.life).toBe(10);
  });
  it('Cheer makes the enemy skip one turn and recharges for two', () => {
    const b = fight([2, 1, 1]);
    b.cast('cheer');
    expect(b.enemyTurn()).toEqual([{ kind: 'skipped' }]);
    b.cast('water');
    expect(b.turnsLeft('cheer')).toBe(1);
    b.cast('water');
    expect(b.turnsLeft('cheer')).toBe(0);
  });
  it('Joyful: even wins tokens, odd hits twice', () => {
    const even = fight([4]);
    even.cast('joyful');
    expect([even.enemyLife, even.tokens]).toEqual([14, 5]);
    const odd = fight([3, 4]);
    odd.cast('joyful');
    expect([odd.enemyLife, odd.tokens]).toEqual([7, 0]);
    const gamble = fight([3, 4], { joyfulSecond: 'gamble' });
    gamble.cast('joyful');
    expect([gamble.enemyLife, gamble.tokens]).toEqual([11, 5]);
  });
  it('Surprise takes a life from the enemy, or an item from you', () => {
    const theirs = fight([1, 1]);
    theirs.cast('surprise');
    expect(theirs.enemyLife).toBe(11);
    const yours = fight([1, 1, 1], { surpriseTakes: 'you' }, { bun: 1 });
    yours.cast('surprise');
    expect([yours.enemyLife, yours.bag.bun, yours.life]).toEqual([12, 0, 18]);
    const broke = fight([1, 1, 1], { surpriseTakes: 'you' });
    broke.cast('surprise');
    expect(broke.life).toBe(17);
  });
});

describe('items', () => {
  it('heals no further than full life, once a turn', () => {
    const b = fight([6, 1, /* breeze */ 6, 1], {}, { bun: 3 }, 15);
    b.use('bun');
    expect(b.life).toBe(18);
    expect(b.canUse('bun')).toBe(false);
    b.cast('water');
    b.enemyTurn();
    expect(b.canUse('bun')).toBe(true);
    expect(b.bag.bun).toBe(2);
  });
  it('Strength tea adds a die to the next attack only', () => {
    const b = fight([2, 5, 1], {}, { tea: 1 });
    b.use('tea');
    b.cast('water');
    expect(b.enemyLife).toBe(7);
    b.cast('water');
    expect(b.enemyLife).toBe(6);
  });
});

/** A sensible player: heal when low, protect before a hit, otherwise the biggest spell that is ready. */
export function winRate(enemy: 'soldier' | 'army', spells: SpellId[], bag: Bag, n = 20000) {
  let won = 0;
  for (let i = 0; i < n; i++) {
    const b = new Battle(enemy, 18, { ...bag }, defaultRules());
    while (!b.over) {
      for (const id of ['potion', 'bun', 'tea'] as const) if (b.canUse(id) && (id === 'tea' ? !b.turnsLeft('fire') : b.life <= (id === 'potion' ? 10 : 13))) b.use(id);
      const id = (['thunder', 'cheer', 'surprise', 'fire', 'joyful', 'air', 'water'] as SpellId[]).find(s => spells.includes(s) && !b.turnsLeft(s))!;
      b.cast(b.enemyLife <= 1 ? 'water' : id === 'joyful' ? 'air' : id);
      if (!b.over) b.enemyTurn();
    }
    if (b.over === 'won') won++;
  }
  return won / n;
}

describe('how hard the fights are', () => {
  const basic: SpellId[] = ['water', 'fire', 'air'], all: SpellId[] = [...basic, 'surprise', 'cheer'];
  it('matches the odds in the PRD for the starting spells', () => {
    expect(winRate('soldier', basic, {})).toBeGreaterThan(.88);
    expect(winRate('soldier', basic, {})).toBeLessThan(.97);
    expect(winRate('army', basic, {})).toBeLessThan(.24);
  });
  it('makes the army beatable after a shopping trip', () => {
    const rate = { bare: winRate('army', all, {}), healing: winRate('army', all, { potion: 3 }), thunder: winRate('army', [...all, 'thunder'], { potion: 1 }) };
    console.log('soldier, all spells', winRate('soldier', all, {}), 'army', rate);
    expect(rate.healing).toBeGreaterThan(rate.bare);
    expect(rate.thunder).toBeGreaterThan(rate.bare);
  });
});
