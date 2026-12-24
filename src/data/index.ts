import enemies from './enemies.json';
import items from './items.json';
import rules from './rules.json';
import spells from './spells.json';

export type SpellId = keyof typeof spells;
export type ItemId = keyof typeof items;
export type EnemyKind = keyof typeof enemies;
export type RuleId = keyof typeof rules;

export interface Spell {
  name: string; icon: string; dice: number; recharge: number; short: string; text: string;
  half?: boolean; effect?: 'shield' | 'steal' | 'skip' | 'gamble'; price?: number;
}
export interface Item { name: string; icon: string; price: number; short: string; text: string; heal?: number; boost?: number }
export interface Enemy { name: string; spells: SpellId[]; scene: string; hello: string }
export interface Rules {
  yourLife: number; soldierLife: number; armyLife: number; startTokens: number;
  first: 'you' | 'enemy'; cheerRecharge: number; surpriseTakes: 'enemy' | 'you'; joyfulSecond: 'hits' | 'gamble';
  itemCost: 'free' | 'turn'; beatenReturn: 'no' | 'yes'; speed: number;
}

export const SPELLS = spells as Record<SpellId, Spell>;
export const ITEMS = items as Record<ItemId, Item>;
export const ENEMIES = enemies as Record<EnemyKind, Enemy>;
export const RULES = rules as Record<RuleId, { value: string | number; label: string; options: (string | number)[]; names?: string[]; open?: boolean }>;

export const defaultRules = () => Object.fromEntries(Object.entries(RULES).map(([id, r]) => [id, r.value])) as unknown as Rules;
export const STARTING_SPELLS: SpellId[] = ['water', 'fire', 'air', 'surprise', 'cheer', 'joyful'];
export const WIN_TOKENS = 20;
