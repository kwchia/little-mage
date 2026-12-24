// One playthrough: what you own, where you are and what you have beaten. Kept in the browser between visits.
import { STARTING_SPELLS, defaultRules, type EnemyKind, type Rules, type SpellId } from '../data';
import type { Bag } from './battle';
import { LEVEL } from './level';

export interface Fight { enemy: EnemyKind; won: boolean; turns: number }
export interface Run {
  x: number; y: number; life: number; tokens: number; spells: SpellId[]; bag: Bag;
  beaten: string[]; hidden: string[]; opened: string[]; fights: Fight[]; seconds: number; done: boolean;
}

const RUN = 'little-mage-run-1', RULES_KEY = 'little-mage-rules-1';

const read = <T>(key: string): T | null => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window: play on without saving */ }
};

export const rules: Rules = { ...defaultRules(), ...read<Rules>(RULES_KEY) };
export const saveRules = () => write(RULES_KEY, rules);

export const newRun = (): Run => ({
  x: LEVEL.start[0], y: LEVEL.start[1], life: rules.yourLife, tokens: rules.startTokens, spells: [...STARTING_SPELLS], bag: {},
  beaten: [], hidden: [], opened: [], fights: [], seconds: 0, done: false,
});

export const savedRun = () => read<Run>(RUN);
export let run: Run = savedRun() ?? newRun();
export const startRun = (from: Run) => { run = from; saveRun(); };
export const saveRun = () => write(RUN, run);
