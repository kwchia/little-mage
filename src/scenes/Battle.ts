import Phaser from 'phaser';
import { ENEMIES, ITEMS, SPELLS, WIN_TOKENS, type EnemyKind, type ItemId, type SpellId } from '../data';
import { Battle as Fight, rollDice, sum, type Step } from '../rules/battle';
import { rules, run, saveRun } from '../rules/run';
import { addIcon, addPart, boil, setPart } from '../view/sheets';
import { Puppet } from '../view/puppet';
import { RELEASE } from '../view/poses';
import { SOUND } from '../view/sound';
import { HALO, LifeBar, PLUM, RED, SOFT, VIEW, announce, button, heading, paper, words, type Button } from '../view/ui';

const GROUND = 622, MAGE_X = 430, ENEMY_X = 1190;
type Side = 'you' | 'enemy';

export class Battle extends Phaser.Scene {
  private fight!: Fight;
  private place!: { id: string; kind: EnemyKind };
  private mage!: Puppet;
  private enemy!: Puppet;
  private crowd?: Phaser.GameObjects.Image;
  private bars!: Record<Side, LifeBar>;
  private shown = { you: 0, enemy: 0 }; // life as drawn: the rules settle a whole turn at once, the picture catches up hit by hit
  private guarded = false;
  private message!: Phaser.GameObjects.Text;
  private shield!: Phaser.GameObjects.Image;
  private menu: Button[] = [];
  private tabs: Button[] = [];
  private tab: 'spells' | 'items' = 'spells';
  private choosing = false;
  private onKey?: () => void;

  constructor() { super('battle'); }

  create(place: { id: string; kind: EnemyKind }) {
    this.place = place;
    this.menu = []; this.tabs = []; this.tab = 'spells'; this.choosing = false; this.crowd = this.onKey = undefined;
    const foe = ENEMIES[place.kind], big = place.kind === 'army';
    this.fight = new Fight(place.kind, run.life, run.bag, rules);
    this.shown = { you: this.fight.life, enemy: this.fight.enemyLife };
    this.guarded = false;
    this.time.timeScale = this.tweens.timeScale = rules.speed;

    this.add.image(0, 0, foe.scene).setOrigin(0);
    if (big) this.crowd = addPart(this, ENEMY_X - 330, 28, 'crowd0', 'crowd', .58);
    this.enemy = new Puppet(this, place.kind, ENEMY_X, GROUND, big ? .52 : .47, true);
    this.mage = new Puppet(this, 'mage', MAGE_X, GROUND, .47);
    this.shield = addPart(this, MAGE_X, 455, 'mage0', 'fx_shield', .55).setAlpha(0);
    heading(this, 60, 24, 'You', 32, HALO);
    heading(this, VIEW.w - 60, 24, foe.name, 32, HALO).setOrigin(1, 0);
    this.bars = {
      you: new LifeBar(this, 62, 76, 560, 36, this.fight.fullLife, this.fight.life, 0x6ba869),
      enemy: new LifeBar(this, VIEW.w - 622, 76, 560, 36, this.fight.enemyFullLife, this.fight.enemyLife, 0x7d5fa0, true),
    };
    this.message = words(this, VIEW.w / 2, 166, '', 40, { ...HALO, align: 'center', wordWrap: { width: 900 } }).setOrigin(.5);

    paper(this, VIEW.w / 2, 790, 1560, 214);
    this.tabs = (['spells', 'items'] as const).map((tab, i) => button(this, 140 + i * 206, 676, 196, 58, tab === 'spells' ? 'Spells (Q)' : 'Items (E)', () => this.openTab(tab), { size: 30 }));
    this.buildMenu();

    const kb = this.input.keyboard!;
    kb.on('keydown-Q', () => this.openTab('spells'));
    kb.on('keydown-E', () => this.openTab('items'));
    kb.on('keydown', (e: KeyboardEvent) => { if (this.choosing) this.menu[+e.key - 1]?.press(); });
    for (const k of ['SPACE', 'ENTER']) kb.on(`keydown-${k}`, () => this.onKey?.());
    this.events.once('shutdown', () => kb.removeAllListeners());

    this.cameras.main.fadeIn(350, 253, 249, 238);
    void this.play();
  }

  update(_t: number, ms: number) {
    const dt = ms / 1000 * rules.speed;
    this.mage.update(dt);
    this.enemy.update(dt);
    if (this.crowd) setPart(this.crowd, `crowd${boil(this.time.now / 1000)}`, 'crowd').setY(28 + 3 * Math.sin(this.time.now / 500));
    const s = this.guarded ? 1 : 0;
    this.shield.setAlpha(this.shield.alpha + (s * .4 - this.shield.alpha) * Math.min(1, dt * 6)).setAngle(3 * Math.sin(this.time.now / 700));
  }

  // ---------- the flow of a battle
  private async play() {
    this.say(ENEMIES[this.place.kind].hello);
    await this.wait(1300);
    if (rules.first === 'enemy') await this.enemyTurn();
    while (!this.fight.over) {
      this.say('Your turn! Pick a spell.');
      const steps = await this.yourTurn();
      await this.act(steps);
      if (!this.fight.over) await this.enemyTurn();
    }
    await (this.fight.over === 'won' ? this.won() : this.lost());
  }

  private async enemyTurn() {
    await this.act(this.fight.enemyTurn());
  }

  private pick?: (steps: Step[]) => void;
  private yourTurn() {
    this.choosing = true;
    this.buildMenu();
    return new Promise<Step[]>(ok => { this.pick = ok; });
  }

  private async use(id: ItemId) {
    this.choosing = false;
    this.buildMenu();
    const steps = this.fight.use(id);
    if (rules.itemCost === 'turn') return this.pick!(steps);
    await this.act(steps);
    this.choosing = true;
    this.tab = 'spells';
    this.buildMenu();
    this.say('Now pick a spell.');
  }

  private cast(id: SpellId) {
    this.choosing = false;
    const steps = this.fight.cast(id);
    this.buildMenu();
    this.pick!(steps);
  }

  // ---------- acting out what the rules decided
  private async act(steps: Step[]) {
    for (const s of steps) {
      if (s.kind === 'cast') {
        const spell = SPELLS[s.spell], total = sum(s.dice);
        this.say(`${s.by === 'you' ? 'You cast' : `${ENEMIES[this.place.kind].name} casts`} ${spell.name}!`);
        const note = s.softened ? `${total}, halved to ${s.damage}` : spell.half ? `Half of ${total} is ${s.damage}` : s.dice.length > 1 ? `${s.dice.join(' + ')} = ${s.damage}` : `${s.damage}`;
        await this.dice(s.dice, s.by, note);
        await this.strike(s.spell, s.by, s.damage, s.softened);
      } else if (s.kind === 'tokens') {
        await this.dice(s.dice, 'you', `${s.dice[0]} is even: 5 tokens!`);
        void this.mage.play('lift');
        this.burst(MAGE_X, 330, 'coin', 9);
        SOUND.coin();
        await this.wait(900);
      } else if (s.kind === 'shield') {
        this.say('The next attack on you only does half.');
        this.guarded = true;
        SOUND.shield();
        await this.wait(800);
      } else if (s.kind === 'cheered') {
        this.say(`${ENEMIES[this.place.kind].name} will miss a turn!`);
        await this.wait(700);
      } else if (s.kind === 'skipped') {
        this.say(`${ENEMIES[this.place.kind].name} is too busy celebrating to attack.`);
        this.burst(ENEMY_X, 300, 'spark3', 10);
        await this.enemy.play('cheer');
      } else if (s.kind === 'steal') {
        const from = s.from === 'enemy';
        this.say(from ? 'Surprise! It takes one more life.' : s.item ? `Surprise costs you a ${ITEMS[s.item].name.toLowerCase()}.` : 'Surprise costs you one life.');
        if (!s.item) { this.number(from ? ENEMY_X : MAGE_X, '-1', RED); this.change(from ? 'enemy' : 'you', -1); }
        await this.wait(900);
      } else if (s.kind === 'heal') {
        this.say(`You use a ${ITEMS[s.item].name.toLowerCase()}.`);
        void this.mage.play('lift');
        await this.dice(s.dice, 'you', s.amount < sum(s.dice) ? `+${s.amount}, back to full life` : `+${s.amount} life`);
        SOUND.heal();
        this.burst(MAGE_X, 400, 'spark3', 8);
        this.number(MAGE_X, `+${s.amount}`, '#3f7d46');
        this.change('you', s.amount);
        await this.wait(600);
      } else {
        this.say('Strength tea! Your next attack rolls one more die.');
        void this.mage.play('lift');
        SOUND.heal();
        this.burst(MAGE_X, 400, 'spark', 8);
        await this.wait(1200);
      }
    }
  }

  private change(who: Side, by: number) {
    this.shown[who] = Math.max(0, this.shown[who] + by);
    this.bars[who].set(this.shown[who]);
  }

  /** Tumbles the dice, then shows what they add up to. */
  private async dice(faces: number[], who: Side, note: string, y = 330) {
    const set = who === 'you' ? 'you' : 'foe', gap = 124, x0 = VIEW.w / 2 - (faces.length - 1) * gap / 2;
    SOUND.dice();
    const dice = faces.map((_, i) => addPart(this, x0 + i * gap + (who === 'you' ? -420 : 420), y - 190, 'dice0', `${set}1`, .86));
    dice.forEach((d, i) => {
      this.tweens.add({ targets: d, x: x0 + i * gap, duration: 620 + i * 90, ease: 'Quad.out' });
      this.tweens.add({ targets: d, y, duration: 620 + i * 90, ease: 'Bounce.out' });
      this.tweens.add({ targets: d, angle: who === 'you' ? 540 : -540, duration: 620 + i * 90, ease: 'Quad.out' });
    });
    const tumble = this.time.addEvent({ delay: 70, loop: true, callback: () => dice.forEach(d => setPart(d, 'dice0', `${set}${Phaser.Math.Between(1, 6)}`)) });
    await this.wait(560 + faces.length * 70);
    tumble.remove();
    dice.forEach((d, i) => { setPart(d, 'dice0', `${set}${faces[i]}`).setAngle(-6 + i * 6); });
    SOUND.land();
    const text = heading(this, VIEW.w / 2, y + 100, note, 42, HALO).setOrigin(.5).setScale(.6);
    this.tweens.add({ targets: text, scale: 1, duration: 200, ease: 'Back.out' });
    announce(`Rolled ${faces.join(' and ')}. ${note}`);
    await this.wait(850);
    this.tweens.add({ targets: [...dice, text], alpha: 0, duration: 200, onComplete: () => { dice.forEach(d => d.destroy()); text.destroy(); } });
  }

  private async strike(spell: SpellId, by: Side, damage: number, softened: boolean) {
    const you = by === 'you', caster = you ? this.mage : this.enemy, target = you ? this.enemy : this.mage, dir = you ? 1 : -1;
    const pose = spell === 'water' || spell === 'thunder' ? 'water' : spell === 'air' || spell === 'breeze' || spell === 'cheer' ? 'air' : 'fire';
    void caster.play(pose);
    await this.wait(RELEASE[pose] * 1000 - 250);
    SOUND.spell();
    await this.wait(250);
    const to = { x: target.x - dir * 60, y: 440 };
    const fly = (sheet: string, part: string, size: number, ms: number, o: { spin?: number; y?: number; grow?: number; tint?: number; late?: number } = {}) => new Promise<void>(ok => {
      const from = { x: caster.tip.x, y: o.y ?? caster.tip.y }, img = addPart(this, from.x, from.y, sheet, part, size).setFlipX(!you);
      if (!you) img.setOrigin(1 - img.originX, img.originY);
      if (o.tint) img.setTint(o.tint);
      this.tweens.add({ targets: img, x: to.x, y: o.y ?? to.y, angle: (o.spin ?? 0) * dir, scale: size * (o.grow ?? 1), duration: ms, delay: o.late ?? 0, ease: 'Quad.in', onComplete: () => { img.destroy(); ok(); } });
    });
    if (spell === 'fire') { void fly('mage0', 'fx_fire', .3, 540, { late: 70 }); await fly('mage0', 'fx_fire', .55, 520, { grow: 1.2 }); this.burst(to.x, to.y, 'spark', 8); }
    else if (spell === 'water') { await fly('mage0', 'fx_wave', .32, 760, { y: GROUND - 90, grow: 1.9 }); this.splash(to.x); }
    else if (spell === 'air' || spell === 'breeze') {
      const tint = you ? undefined : 0xc7a6e8;
      for (let i = 0; i < 3; i++) void fly('mage0', 'fx_gust', .42, 640, { y: 340 + i * 90, late: i * 60, tint });
      await fly('mage0', 'fx_wind', .5, 700, { spin: 620, y: 420, grow: 1.4, tint });
    } else if (spell === 'thunder') {
      const bolt = addPart(this, to.x + 40, 60, 'props0', 'bolt', 1.5).setOrigin(.5, .5);
      this.tweens.add({ targets: bolt, y: 380, duration: 200, ease: 'Quad.in' });
      await this.wait(200);
      this.cameras.main.flash(180, 255, 250, 210);
      this.tweens.add({ targets: bolt, alpha: 0, delay: 200, duration: 220, onComplete: () => bolt.destroy() });
    } else if (spell === 'shadow') { void fly('props0', 'smoke', .32, 600, { late: 80, spin: 90 }); await fly('props0', 'orb', .6, 580, { spin: 420, grow: 1.35 }); this.burst(to.x, to.y, 'smoke', 5, .3); }
    else { await fly('props0', SPELLS[spell].icon, .5, 560, { spin: 360 }); this.burst(to.x, to.y, 'spark', 6); this.burst(to.x, to.y, 'spark2', 6); this.burst(to.x, to.y, 'spark3', 6); }

    const pow = addPart(this, to.x, to.y, 'mage0', 'fx_burst', .2);
    this.tweens.add({ targets: pow, scale: .4 + damage * .035, angle: 25, duration: 190, ease: 'Back.out' });
    this.tweens.add({ targets: pow, alpha: 0, delay: 200, duration: 220, onComplete: () => pow.destroy() });
    SOUND.hit();
    this.cameras.main.shake(140 + damage * 12, .002 + damage * .0006);
    this.number(target.x, `-${damage}`, RED);
    this.change(you ? 'enemy' : 'you', -damage);
    if (softened) this.guarded = false;
    if (this.shown[you ? 'enemy' : 'you'] > 0) void target.play(softened ? 'defend' : 'hurt');
    await this.wait(softened ? 1100 : 1250);
  }

  private burst(x: number, y: number, part: string, n: number, size = .5) {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + .3, r = 120 + (i % 3) * 45, s = addPart(this, x, y, 'props0', part, size);
      this.tweens.add({ targets: s, x: x + r * Math.cos(a), y: y + r * Math.sin(a), angle: 200, alpha: 0, scale: size * .4, duration: 700 + (i % 3) * 120, ease: 'Quad.out', onComplete: () => s.destroy() });
    }
  }
  private splash(x: number) {
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI * (.12 + .76 * i / 11), v = 190 + 60 * (i % 3), d = addPart(this, x, 520, 'mage0', 'fx_drop', .5);
      this.tweens.addCounter({ from: 0, to: 1, duration: 720, onUpdate: t => { const q = t.getValue() ?? 1; d.setPosition(x + v * q * Math.cos(a), 520 + v * 1.9 * q * Math.sin(a) + 420 * q * q).setAlpha(1 - q * q); }, onComplete: () => d.destroy() });
    }
  }
  private number(x: number, text: string, color: string) {
    const n = heading(this, x, 250, text, 76, { ...HALO, color, strokeThickness: 14 }).setOrigin(.5).setScale(.4);
    this.tweens.add({ targets: n, scale: 1, duration: 200, ease: 'Back.out' });
    this.tweens.add({ targets: n, y: 170, alpha: 0, delay: 650, duration: 500, onComplete: () => n.destroy() });
  }

  // ---------- endings
  private keep(won: boolean) {
    run.tokens += this.fight.tokens + (won ? WIN_TOKENS : 0);
    run.fights.push({ enemy: this.place.kind, won, turns: this.fight.turns });
  }

  private async won() {
    this.keep(true);
    run.life = this.fight.fullLife;
    saveRun();
    this.say(`You beat ${this.place.kind === 'army' ? 'the army' : 'the soldier'}!`);
    if (this.crowd) this.tweens.add({ targets: this.crowd, x: VIEW.w + 60, duration: 1300, ease: 'Quad.in' });
    this.burst(ENEMY_X, 420, 'smoke', 7, .45);
    await this.enemy.play('poof');
    SOUND.win();
    void this.mage.play('cheer').then(() => this.mage.play('cheer'));
    this.bars.you.set(this.fight.fullLife, 900);
    const extra = this.fight.tokens;
    await this.ending('You won!', PLUM, [`+${WIN_TOKENS} tokens${extra ? `, and ${extra} more from Joyful` : ''}`, 'Your life is full again.']);
    this.leave(true);
  }

  private async lost() {
    this.keep(false);
    void this.mage.play('fall');
    SOUND.lose();
    this.say('You are out of life!');
    await this.wait(1500);
    const dice = rollDice(3), life = Math.min(sum(dice), this.fight.fullLife);
    run.life = life; // decided before the button, so leaving the page cannot reroll it
    run.hidden.push(this.place.id);
    saveRun();
    run.hidden.pop();
    await this.ending('Out of life!', RED, ['Roll three dice to see how much life you get back.'], 'Roll the dice');
    this.say('');
    await this.dice(dice, 'you', `${dice.join(' + ')} = ${life} life back`);
    this.bars.you.set(life, 700);
    SOUND.heal();
    void this.mage.play('lift');
    await this.wait(1300);
    this.leave(false);
  }

  private ending(title: string, color: string, lines: string[], label = 'Back to the road') {
    this.say('');
    announce(`${title} ${lines.join(' ')}`);
    return new Promise<void>(ok => {
      const box = this.add.container(0, 0, [paper(this, VIEW.w / 2, 380, 860, 330), heading(this, VIEW.w / 2, 280, title, 58, { color }).setOrigin(.5), ...lines.map((l, i) => words(this, VIEW.w / 2, 350 + i * 42, l, 34).setOrigin(.5))]).setDepth(20);
      const go = () => { this.onKey = undefined; box.destroy(); ok(); };
      box.add(button(this, VIEW.w / 2, 476, 340, 78, label, go, { plum: true, size: 36 }));
      this.time.delayedCall(350, () => { this.onKey = go; });
    });
  }

  private leave(won: boolean) {
    this.cameras.main.fadeOut(350, 253, 249, 238);
    this.time.delayedCall(370, () => { this.scene.stop(); this.scene.wake('walk', { id: this.place.id, won }); });
  }

  // ---------- the spell and item list
  private openTab(tab: 'spells' | 'items') { this.tab = tab; this.buildMenu(); }

  private buildMenu() {
    this.menu.forEach(b => b.destroy());
    this.tabs.forEach((b, i) => b.setAlpha((this.tab === 'spells') === (i === 0) ? 1 : .6));
    const cell = (i: number, icon: string, name: string, note: string, tip: string, ready: boolean, go: () => void) => {
      const w = 372, x = 226 + (i % 4) * 383, y = 745 + Math.floor(i / 4) * 92;
      return button(this, x, y, w, 86, [addIcon(this, -146, 0, icon, 60), words(this, -104, -36, `${i + 1}. ${name}`, 32), words(this, -104, 1, note, 24, { color: SOFT })], go, { onHover: over => { if (this.choosing) this.say(over ? tip : 'Your turn! Pick a spell.'); } }).setEnabled(ready && this.choosing);
    };
    if (this.tab === 'spells') {
      this.menu = run.spells.map((id, i) => {
        const s = SPELLS[id], left = this.fight.turnsLeft(id);
        return cell(i, s.icon, s.name, left ? `Ready in ${left} turn${left > 1 ? 's' : ''}` : s.short, s.text, !left, () => this.cast(id));
      });
    } else {
      this.menu = (Object.keys(ITEMS) as ItemId[]).map((id, i) => {
        const it = ITEMS[id], n = run.bag[id] ?? 0;
        return cell(i, it.icon, `${it.name} × ${n}`, n && this.fight.itemUsed ? 'One item each turn' : it.short, it.text, this.fight.canUse(id), () => void this.use(id));
      });
    }
  }

  private say(text: string) { this.message.setText(text); if (text) announce(text); }
  private wait(ms: number) { return new Promise<void>(ok => { this.time.delayedCall(ms, ok); }); }
}
