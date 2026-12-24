// The battle rules, with no drawing in them. Each turn returns a list of steps for the battle view to act out.
import { ENEMIES, ITEMS, SPELLS, type EnemyKind, type ItemId, type Rules, type SpellId } from '../data';

export type Random = () => number;
export type Bag = Partial<Record<ItemId, number>>;

export type Step =
  | { kind: 'cast'; by: 'you' | 'enemy'; spell: SpellId; dice: number[]; damage: number; softened: boolean }
  | { kind: 'tokens'; amount: number; dice: number[] }
  | { kind: 'shield' }
  | { kind: 'steal'; from: 'you' | 'enemy'; item?: ItemId }
  | { kind: 'cheered' }
  | { kind: 'skipped' }
  | { kind: 'heal'; item: ItemId; dice: number[]; amount: number }
  | { kind: 'boost'; item: ItemId };

export class Battle {
  life: number;
  readonly fullLife: number;
  enemyLife: number;
  readonly enemyFullLife: number;
  tokens = 0; // won during the battle with Joyful
  turns = 0;
  shield = false; // Air: the enemy's next attack does half
  skip = false; // Cheer: the enemy misses its next turn
  boost = 0; // extra dice on your next attack
  itemUsed = false;
  private wait: Partial<Record<SpellId, number>> = {};

  constructor(readonly enemy: EnemyKind, life: number, readonly bag: Bag, private rules: Rules, private random: Random = Math.random) {
    this.fullLife = rules.yourLife;
    this.life = Math.min(life, rules.yourLife);
    this.enemyLife = this.enemyFullLife = enemy === 'army' ? rules.armyLife : rules.soldierLife;
  }

  get over(): 'won' | 'lost' | null {
    return this.enemyLife <= 0 ? 'won' : this.life <= 0 ? 'lost' : null;
  }

  recharge(id: SpellId) {
    return id === 'cheer' ? this.rules.cheerRecharge : SPELLS[id].recharge;
  }

  /** Turns until you can cast this again. 0 means ready. */
  turnsLeft(id: SpellId) {
    return this.wait[id] ?? 0;
  }

  canUse(id: ItemId) {
    return (this.bag[id] ?? 0) > 0 && !this.itemUsed && !(ITEMS[id].heal && this.life >= this.fullLife) && !(ITEMS[id].boost && this.boost);
  }

  cast(id: SpellId): Step[] {
    if (this.turnsLeft(id) > 0) throw new Error(`${id} is still recharging`);
    const spell = SPELLS[id];
    const steps: Step[] = [];
    if (spell.effect === 'gamble') this.gamble(id, steps);
    else this.attack(id, this.roll(spell.dice), steps);

    if (spell.effect === 'shield') {
      this.shield = true;
      steps.push({ kind: 'shield' });
    }
    if (spell.effect === 'steal') this.steal(steps);
    if (spell.effect === 'skip' && this.enemyLife > 0) {
      this.skip = true;
      steps.push({ kind: 'cheered' });
    }
    this.endTurn(id);
    return steps;
  }

  /** Use an item. Under the "uses up your turn" rule this also ends your turn. */
  use(id: ItemId): Step[] {
    if (!this.canUse(id)) throw new Error(`${id} cannot be used now`);
    const item = ITEMS[id];
    this.bag[id]!--;
    this.itemUsed = true;
    const steps: Step[] = [];
    if (item.heal) {
      const dice = this.roll(item.heal);
      const amount = Math.min(sum(dice), this.fullLife - this.life);
      this.life += amount;
      steps.push({ kind: 'heal', item: id, dice, amount });
    }
    if (item.boost) {
      this.boost += item.boost;
      steps.push({ kind: 'boost', item: id });
    }
    if (this.rules.itemCost === 'turn') this.endTurn();
    return steps;
  }

  enemyTurn(): Step[] {
    this.itemUsed = false;
    if (this.skip) {
      this.skip = false;
      return [{ kind: 'skipped' }];
    }
    const known = ENEMIES[this.enemy].spells;
    const spell = known[Math.floor(this.random() * known.length)];
    const dice = this.roll(SPELLS[spell].dice);
    const softened = this.shield;
    const damage = softened ? Math.ceil(sum(dice) / 2) : sum(dice);
    this.shield = false;
    this.life = Math.max(0, this.life - damage);
    return [{ kind: 'cast', by: 'enemy', spell, dice, damage, softened }];
  }

  private roll(n: number) {
    return rollDice(n, this.random);
  }

  private attack(spell: SpellId, dice: number[], steps: Step[]) {
    let damage = SPELLS[spell].half ? Math.ceil(sum(dice) / 2) : sum(dice);
    if (this.boost) {
      const extra = this.roll(this.boost);
      dice = [...dice, ...extra];
      damage += sum(extra);
      this.boost = 0;
    }
    this.enemyLife = Math.max(0, this.enemyLife - damage);
    steps.push({ kind: 'cast', by: 'you', spell, dice, damage, softened: false });
  }

  private gamble(spell: SpellId, steps: Step[]) {
    const first = this.roll(1);
    if (first[0] % 2 === 0) return this.win(first, steps);
    this.attack(spell, first, steps);
    if (this.enemyLife <= 0) return;
    const second = this.roll(1);
    if (this.rules.joyfulSecond === 'gamble' && second[0] % 2 === 0) this.win(second, steps);
    else this.attack(spell, second, steps);
  }

  private win(dice: number[], steps: Step[]) {
    this.tokens += 5;
    steps.push({ kind: 'tokens', amount: 5, dice });
  }

  private steal(steps: Step[]) {
    if (this.rules.surpriseTakes === 'enemy') { // enemies carry no items yet, so this always costs a life
      if (this.enemyLife <= 0) return;
      this.enemyLife--;
      steps.push({ kind: 'steal', from: 'enemy' });
      return;
    }
    const held = (Object.keys(this.bag) as ItemId[]).filter(id => this.bag[id]! > 0);
    const item = held[Math.floor(this.random() * held.length)];
    if (item) this.bag[item]!--;
    else this.life = Math.max(1, this.life - 1); // your own spell never knocks you out
    steps.push({ kind: 'steal', from: 'you', item });
  }

  private endTurn(cast?: SpellId) {
    this.turns++;
    for (const id of Object.keys(this.wait) as SpellId[]) this.wait[id] = Math.max(0, this.wait[id]! - 1);
    if (cast) this.wait[cast] = this.recharge(cast);
  }
}

export const sum = (dice: number[]) => dice.reduce((a, b) => a + b, 0);
export const rollDice = (n: number, random: Random = Math.random) => Array.from({ length: n }, () => 1 + Math.floor(random() * 6));
