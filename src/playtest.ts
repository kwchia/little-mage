// The playtest panel under the game: change a rule, then feel the difference in the next battle.
import type Phaser from 'phaser';
import { RULES, defaultRules, type EnemyKind, type RuleId } from './data';
import { newRun, rules, run, saveRules, startRun } from './rules/run';
import { LEVEL } from './rules/level';

export function setUpPlaytest(game: Phaser.Game) {
  // Phaser holds on to the arrow keys and Space, so let go of them while someone uses this panel.
  const panel = document.getElementById('playtest')!;
  const keys = (on: boolean) => { if (game.input.keyboard) game.input.keyboard.enabled = on; };
  panel.addEventListener('focusin', () => keys(false));
  panel.addEventListener('focusout', () => keys(true));

  const list = document.getElementById('rules')!;
  const draw = () => {
    list.replaceChildren(...Object.entries(RULES).map(([id, rule]) => {
      const row = document.createElement('label'), pick = document.createElement('select'), name = document.createElement('span');
      name.textContent = rule.label;
      if (rule.open) row.className = 'open';
      pick.id = `rule-${id}`;
      rule.options.forEach((value, i) => pick.add(new Option(rule.names?.[i] ?? String(value), String(i), false, rules[id as RuleId] === value)));
      pick.onchange = () => {
        Object.assign(rules, { [id]: rule.options[+pick.value] });
        if (id === 'yourLife') run.life = rules.yourLife;
        saveRules();
      };
      row.append(name, pick);
      return row;
    }));
  };
  draw();

  const restart = (scene: string, data: object) => {
    for (const s of ['title', 'walk', 'battle']) game.scene.stop(s);
    game.scene.start(scene, data);
    document.getElementById('game')!.scrollIntoView({ block: 'start' });
    (document.activeElement as HTMLElement | null)?.blur();
  };
  /** Puts you just outside an enemy's sight, with your tokens and items kept. */
  const meet = (kind: EnemyKind) => {
    const foe = LEVEL.enemies.find(e => e.kind === kind)!;
    run.beaten = run.beaten.filter(id => id !== foe.id);
    run.hidden = run.hidden.filter(id => id !== foe.id);
    Object.assign(run, { x: foe.x - foe.sees - 60, y: foe.y, life: rules.yourLife, done: false });
    restart('walk', { fresh: false }); // Phaser reuses the last data if none is given
  };
  const on = (id: string, act: () => void) => document.getElementById(id)!.addEventListener('click', act);
  on('meet-soldier', () => meet('soldier'));
  on('meet-army', () => meet('army'));
  on('tokens', () => { run.tokens += 100; restart('walk', { fresh: false }); });
  on('again', () => { startRun(newRun()); restart('walk', { fresh: true }); });
  on('reset', () => { Object.assign(rules, defaultRules()); saveRules(); draw(); });
}
