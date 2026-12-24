import Phaser from 'phaser';
import { ENEMIES, ITEMS, SPELLS, type EnemyKind, type ItemId, type SpellId } from '../data';
import { LEVEL, keepOut } from '../rules/level';
import { rules, run, saveRun } from '../rules/run';
import { addIcon, addPart, boil, setPart } from '../view/sheets';
import { Walker } from '../view/puppet';
import { SOUND, muted, toggleMute } from '../view/sound';
import { HALO, LifeBar, PLUM, RED, SOFT, VIEW, announce, button, heading, paper, words, type Button } from '../view/ui';
import { TILE } from './Loading';

const SIZE = .36; // the mage's hat is about 40% as wide as a big tree
const WALK = 265, RUN = 450;

type Person = (typeof LEVEL.people)[number];
type Thing = (typeof LEVEL.things)[number];
type Spot = { x: number; y: number; reach: number; person?: Person; thing?: Thing };
interface Foe { id: string; kind: EnemyKind; x: number; y: number; sees: number; image: Phaser.GameObjects.Image; shade: Phaser.GameObjects.Ellipse }

/** Keeps something still while the camera moves, along with everything inside it, so clicks land where it is drawn. */
function pin(o: Phaser.GameObjects.GameObject) {
  (o as Phaser.GameObjects.Image).setScrollFactor(0);
  if (o instanceof Phaser.GameObjects.Container) o.list.forEach(pin);
}

export class Walk extends Phaser.Scene {
  private mage!: Walker;
  private foes: Foe[] = [];
  private folk: { image: Phaser.GameObjects.Image; look: string; face: number }[] = [];
  private spots: Spot[] = [];
  private near?: Spot;
  private ask!: Button;
  private bar!: LifeBar;
  private tokens!: Phaser.GameObjects.Text;
  private open: Phaser.GameObjects.Container[] = []; // whatever panel is on screen: dialog, shop, list or ending
  private busy = false;
  private next?: () => void;
  private choose?: (key: string) => void;
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'W' | 'A' | 'S' | 'D' | 'shift', Phaser.Input.Keyboard.Key>;
  private goal?: { x: number; y: number };
  private footfall = 0;

  constructor() { super('walk'); }

  create(data: { fresh?: boolean }) {
    this.foes = []; this.folk = []; this.open = []; this.busy = false; this.near = this.goal = this.next = this.choose = undefined;
    for (let x = 0; x < LEVEL.width / TILE; x++) for (let y = 0; y < LEVEL.height / TILE; y++) this.add.image(x * TILE, y * TILE, `map-${x}-${y}`).setOrigin(0);
    this.spots = [
      ...LEVEL.people.map(person => ({ x: person.x, y: person.y, reach: 145, person })),
      ...LEVEL.things.map(thing => ({ x: thing.x, y: thing.y, reach: thing.reach, thing })),
    ];
    for (const t of LEVEL.things) if (t.art) this.folk.push({ image: addPart(this, t.x, t.y, 'above0', t.art, SIZE * 1.05), look: t.art, face: 0 });
    for (const p of LEVEL.people) {
      this.add.ellipse(p.x + 8, p.y + 10, 110, 96, 0x4a3034, .28);
      this.folk.push({ image: addPart(this, p.x, p.y, 'above0', p.look, SIZE), look: p.look, face: p.face });
    }
    for (const e of LEVEL.enemies) {
      const kind = e.kind as EnemyKind, big = kind === 'army';
      const shade = this.add.ellipse(e.x + 10, e.y + 12, big ? 210 : 110, big ? 210 : 100, 0x4a3034, .3);
      this.foes.push({ ...e, kind, shade, image: addPart(this, e.x, e.y, 'above0', e.kind, big ? .48 : SIZE).setAngle(-90) });
    }
    for (const f of this.foes) this.showFoe(f, !run.beaten.includes(f.id) && !run.hidden.includes(f.id));

    this.mage = new Walker(this, run.x, run.y, SIZE);
    this.cameras.main.setBounds(0, 0, LEVEL.width, LEVEL.height).startFollow(this.mage.image, true, .12, .12).centerOn(run.x, run.y).fadeIn(400, 47, 39, 51);
    this.hud();

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys({ up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', W: 'W', A: 'A', S: 'S', D: 'D', shift: 'SHIFT' }) as Walk['keys'];
    for (const k of ['SPACE', 'ENTER', 'E']) kb.on(`keydown-${k}`, () => this.press());
    kb.on('keydown-L', () => (this.busy ? this.choose?.('Escape') : this.list()));
    kb.on('keydown-M', () => this.flipSound());
    kb.on('keydown', (e: KeyboardEvent) => this.choose?.(e.key));
    this.input.on('pointerdown', () => { if (this.next) this.next(); });
    this.events.on('wake', (_s: unknown, back: { id: string; won: boolean }) => this.comeBack(back));
    this.events.once('shutdown', () => { this.events.off('wake'); kb.removeAllListeners(); });

    this.time.addEvent({ delay: 4000, loop: true, callback: saveRun });
    if (run.done) this.finish();
    else if (data.fresh) this.talk('King Whazzol', ['Off you go, my most exceptional mage! Take these 150 tokens and three of my own spells.'.replace('150', `${rules.startTokens}`), 'Follow the road through the village, past the evil mage\'s soldiers, and all the way to the swamp.', 'Walk with the arrow keys or WASD, and hold Shift to run. You can also hold the mouse button to walk toward it.']);
  }

  // ---------- every frame
  update(_time: number, ms: number) {
    const dt = Math.min(ms, 50) / 1000, t = this.time.now / 1000, b = boil(t);
    for (const f of this.folk) setPart(f.image, `above${f.look === 'sign' || f.look === 'chest' || f.look === 'basket' ? 0 : b}`, f.look).setAngle(f.face + (f.face || f.look === 'villager' ? 5 * Math.sin(t * 1.3 + f.face) : 0));
    for (const f of this.foes) if (f.image.visible) setPart(f.image, `above${b}`, f.kind);

    let dx = 0, dy = 0, running = false;
    if (!this.busy) {
      run.seconds += dt;
      const k = this.keys, p = this.input.activePointer;
      dx = +(k.right.isDown || k.D.isDown) - +(k.left.isDown || k.A.isDown);
      dy = +(k.down.isDown || k.S.isDown) - +(k.up.isDown || k.W.isDown);
      running = k.shift.isDown;
      if (!dx && !dy && p.isDown && this.goal) {
        const to = this.cameras.main.getWorldPoint(p.x, p.y), d = Math.hypot(to.x - run.x, to.y - run.y);
        if (d > 24) { dx = (to.x - run.x) / d; dy = (to.y - run.y) / d; running = d > 430; }
      }
    }
    const size = Math.hypot(dx, dy), moving = size > 0;
    if (moving) {
      const go = (running ? RUN : WALK) * dt / size, to = keepOut(run.x + dx * go, run.y + dy * go);
      run.x = to.x; run.y = to.y;
      this.footfall += dt * (running ? 5 : 3);
      if (this.footfall > 1) { this.footfall = 0; SOUND.step(); if (running) this.dust(); }
    }
    this.mage.image.setPosition(run.x, run.y);
    this.mage.update(dt, moving ? (running ? 2 : 1) : 0, moving ? Math.atan2(dx, -dy) * 180 / Math.PI : undefined);

    this.respawn();
    if (this.busy) return;
    for (const f of this.foes) {
      const d = Math.hypot(f.x - run.x, f.y - run.y);
      if (!f.image.visible) continue;
      if (d < f.sees * 2) f.image.setRotation(Phaser.Math.Angle.RotateTo(f.image.rotation, Math.atan2(run.x - f.x, f.y - run.y), dt * 4));
      if (d < f.sees) return void this.spotted(f);
    }
    if (run.x > LEVEL.exitX) return this.finish();
    this.near = this.spots.filter(s => Math.hypot(s.x - run.x, s.y - run.y) < s.reach).sort((a, c) => Math.hypot(a.x - run.x, a.y - run.y) - Math.hypot(c.x - run.x, c.y - run.y))[0];
    this.ask.setVisible(!!this.near);
    if (this.near) this.ask.setPosition(this.near.x, this.near.y - 108);
  }

  private dust() {
    const puff = addPart(this, run.x + Phaser.Math.Between(-14, 14), run.y + 18, 'mage0', 'fx_puff', .16).setAlpha(.8);
    this.tweens.add({ targets: puff, scale: .4, alpha: 0, duration: 420, onComplete: () => puff.destroy() });
  }

  // ---------- enemies
  private showFoe(f: Foe, on: boolean) { f.image.setVisible(on); f.shade.setVisible(on); }

  /** Enemies you lost to come back once their spot is off the screen. Beaten ones only do if the playtest rule says so. */
  private respawn() {
    const view = this.cameras.main.worldView;
    if (!view.width) return;
    for (const f of this.foes) {
      const gone = run.hidden.includes(f.id) || (rules.beatenReturn === 'yes' && run.beaten.includes(f.id));
      if (!gone || Phaser.Geom.Rectangle.Contains(Phaser.Geom.Rectangle.Inflate(Phaser.Geom.Rectangle.Clone(view), 110, 110), f.x, f.y)) continue;
      run.hidden = run.hidden.filter(id => id !== f.id);
      run.beaten = run.beaten.filter(id => id !== f.id);
      this.showFoe(f, true);
    }
  }

  private spotted(f: Foe) {
    this.busy = true;
    this.goal = undefined;
    this.ask.setVisible(false);
    saveRun();
    SOUND.spotted();
    announce(ENEMIES[f.kind].hello);
    const bang = addPart(this, f.x, f.y - (f.kind === 'army' ? 150 : 95), 'mage0', 'fx_bang', 0);
    this.tweens.add({ targets: bang, scale: .5, duration: 260, ease: 'Back.out' });
    this.tweens.add({ targets: this.mage, lift: 90, duration: 170, yoyo: true, ease: 'Quad.out' });
    const cam = this.cameras.main;
    this.time.delayedCall(650, () => { cam.zoomTo(1.7, 480, 'Quad.easeIn'); cam.fadeOut(480, 253, 249, 238); });
    this.time.delayedCall(1160, () => {
      bang.destroy();
      cam.zoomTo(1, 0);
      this.scene.sleep();
      this.scene.run('battle', { id: f.id, kind: f.kind });
    });
  }

  private comeBack({ id, won }: { id: string; won: boolean }) {
    const f = this.foes.find(q => q.id === id);
    this.input.keyboard!.resetKeys();
    this.cameras.main.setZoom(1).resetFX();
    this.cameras.main.fadeIn(400, 253, 249, 238);
    if (f) this.showFoe(f, false);
    (won ? run.beaten : run.hidden).push(id);
    this.busy = false;
    this.refresh();
    saveRun();
    if (!won) this.talk('You', [`Ouch. You are back on your feet with ${run.life} life.`, 'The way is clear for now, so you can walk on. The enemy comes back once this spot is out of sight.']);
  }

  // ---------- talking and touching
  private press() {
    if (this.next) return this.next();
    if (!this.busy && this.near) this.interact(this.near);
  }

  private interact(s: Spot) {
    if (s.person) {
      if (s.person.shop) return this.shop();
      return this.talk(s.person.name, s.person.lines);
    }
    const t = s.thing!;
    if (!t.gives) return this.talk(t.name, t.lines);
    if (run.opened.includes(t.id)) return this.talk(t.name, t.after!);
    run.opened.push(t.id);
    for (const [id, n] of Object.entries(t.gives)) run.bag[id as ItemId] = (run.bag[id as ItemId] ?? 0) + n!;
    run.tokens += t.tokens ?? 0;
    SOUND.coin();
    this.refresh();
    saveRun();
    this.talk(t.name, t.lines);
  }

  private show(...things: Phaser.GameObjects.GameObject[]) {
    this.busy = true;
    this.goal = undefined;
    this.ask.setVisible(false);
    const box = this.add.container(0, 0, things).setDepth(50);
    pin(box);
    this.open.push(box);
    return box;
  }
  private close() {
    this.open.forEach(b => b.destroy());
    this.open = [];
    this.next = this.choose = undefined;
    // stay busy until the next frame, so the key that closed this does not open it again
    this.time.delayedCall(60, () => { if (!this.open.length) this.busy = false; });
  }

  private talk(name: string, lines: string[]) {
    let line = 0, typing: Phaser.Time.TimerEvent | undefined;
    const body = words(this, 250, 742, '', 36, { wordWrap: { width: 1090 }, lineSpacing: 4 });
    const hint = words(this, 1372, 838, '', 26, { color: SOFT }).setOrigin(1, .5);
    this.show(paper(this, VIEW.w / 2, 772, 1240, 200), heading(this, 250, 690, name, 34, { color: PLUM }), body, hint);
    const say = () => {
      const text = lines[line];
      announce(`${name}: ${text}`);
      hint.setText('');
      let n = 0;
      typing = this.time.addEvent({ delay: 18, repeat: text.length - 1, callback: () => { body.setText(text.slice(0, ++n)); if (n === text.length) done(); } });
    };
    const done = () => { typing?.remove(); typing = undefined; body.setText(lines[line]); hint.setText(line < lines.length - 1 ? 'Space or click: next' : 'Space or click: close'); };
    this.next = () => {
      if (typing) return done();
      SOUND.click();
      if (++line < lines.length) say(); else this.close();
    };
    say();
  }

  private shop() {
    this.open.forEach(b => b.destroy());
    this.open = [];
    const goods: { id: SpellId | ItemId; spell: boolean }[] = [...(Object.keys(ITEMS) as ItemId[]).map(id => ({ id, spell: false })), ...(Object.keys(SPELLS) as SpellId[]).filter(id => SPELLS[id].price).map(id => ({ id, spell: true }))];
    const box = this.show(paper(this, VIEW.w / 2, 440, 1120, 700), heading(this, 290, 124, 'Village shop', 46, { color: PLUM }), addIcon(this, 1090, 152, 'coin', 50), words(this, 1124, 152, `${run.tokens} tokens`, 38).setOrigin(0, .5));
    const rows: Button[] = [];
    goods.forEach(({ id, spell }, i) => {
      const it = spell ? SPELLS[id as SpellId] : ITEMS[id as ItemId], y = 250 + i * 118;
      const owned = spell ? run.spells.includes(id as SpellId) : false, count = spell ? 0 : run.bag[id as ItemId] ?? 0;
      const own = owned ? 'You know this spell' : spell ? 'New spell' : count ? `You have ${count}` : '';
      const buy = button(this, 1220, y, 210, 74, owned ? 'Learned' : `${it.price} tokens`, () => {
        run.tokens -= it.price!;
        if (spell) run.spells.push(id as SpellId); else run.bag[id as ItemId] = count + 1;
        SOUND.coin();
        this.refresh();
        saveRun();
        announce(`Bought ${it.name}. ${run.tokens} tokens left.`);
        this.shop();
      }).setEnabled(!owned && run.tokens >= it.price!);
      rows.push(buy);
      box.add([addIcon(this, 330, y, it.icon, 82), words(this, 392, y - 42, `${i + 1}. ${it.name}`, 36), words(this, 392 + 400, y - 34, own, 26, { color: PLUM }), words(this, 392, y + 2, `${spell ? it.short + '. ' : ''}${it.text}`, 27, { color: SOFT, wordWrap: { width: 700 } }), buy]);
    });
    box.add([button(this, VIEW.w / 2, 736, 300, 70, 'Leave the shop', () => this.close(), { plum: true }), words(this, 290, 736, 'Items only work in battles.', 26, { color: SOFT }).setOrigin(0, .5)]);
    pin(box);
    this.choose = key => { if (key === 'Escape') this.close(); else rows[+key - 1]?.press(); };
    announce(`Village shop. You have ${run.tokens} tokens.`);
  }

  /** The one list that holds your tokens, items and spells. */
  private list() {
    if (this.busy) return;
    const box = this.show(paper(this, VIEW.w / 2, 440, 1240, 740), heading(this, 230, 104, 'Your list', 46, { color: PLUM }), addIcon(this, 256, 206, 'coin', 48), words(this, 296, 206, `${run.tokens} tokens`, 36).setOrigin(0, .5));
    const held = (Object.keys(ITEMS) as ItemId[]).filter(id => run.bag[id]);
    box.add([heading(this, 230, 256, 'Items', 34), heading(this, 640, 104, 'Spells', 34)]);
    if (!held.length) box.add(words(this, 230, 316, 'Nothing yet. Try the village shop.', 28, { color: SOFT, wordWrap: { width: 340 } }));
    held.forEach((id, i) => box.add([addIcon(this, 266, 350 + i * 104, ITEMS[id].icon, 66), words(this, 320, 314 + i * 104, `${ITEMS[id].name} × ${run.bag[id]}`, 32), words(this, 320, 350 + i * 104, ITEMS[id].short, 26, { color: SOFT })]));
    run.spells.forEach((id, i) => {
      const s = SPELLS[id], wait = id === 'cheer' ? rules.cheerRecharge : s.recharge, y = 194 + i * 74;
      box.add([addIcon(this, 670, y, s.icon, 54), words(this, 722, y - 32, s.name, 32), words(this, 880, y - 27, `${s.dice === 1 ? (s.half ? 'half a die' : '1 die') : s.dice + ' dice'}${wait ? `, recharges ${wait} turn${wait > 1 ? 's' : ''}` : ''}`, 27, { color: PLUM }), words(this, 722, y + 2, s.text, 25, { color: SOFT })]);
    });
    box.add(button(this, 420, 736, 300, 70, 'Close', () => this.close(), { plum: true }));
    pin(box);
    this.choose = key => { if (key === 'Escape') this.close(); };
  }

  private finish() {
    run.done = true;
    saveRun();
    SOUND.win();
    const won = run.fights.filter(f => f.won), mean = (kind: EnemyKind) => { const q = run.fights.filter(f => f.enemy === kind); return q.length ? `${q.filter(f => f.won).length} won, ${q.length - q.filter(f => f.won).length} lost, ${(q.reduce((a, f) => a + f.turns, 0) / q.length).toFixed(1)} turns each` : 'none'; };
    const box = this.show(paper(this, VIEW.w / 2, 440, 1000, 640), heading(this, VIEW.w / 2, 190, 'You reached the swamp!', 56, { color: PLUM }).setOrigin(.5));
    [['Battles won', `${won.length} of ${run.fights.length}`], ['Against soldiers', mean('soldier')], ['Against the army', mean('army')], ['Tokens left', `${run.tokens}`], ['Time', `${Math.floor(run.seconds / 60)} min ${Math.floor(run.seconds % 60)} s of walking`]]
      .forEach(([a, b], i) => box.add([words(this, 380, 270 + i * 62, a, 36, { color: SOFT }), words(this, 720, 270 + i * 62, b, 36)]));
    box.add([words(this, VIEW.w / 2, 612, 'That is the end of level 1. Something with a lot of teeth is waiting…', 30, { color: RED }).setOrigin(.5), button(this, VIEW.w / 2, 690, 320, 78, 'Play again', () => this.scene.start('title'), { plum: true })]);
    pin(box);
    announce('You reached the swamp! That is the end of level 1.');
  }

  // ---------- always on screen
  private hud() {
    const fix = <T extends Phaser.GameObjects.GameObject & { setDepth(d: number): unknown }>(o: T) => { pin(o); o.setDepth(40); return o; };
    this.bar = new LifeBar(this, 38, 34, 400, 32, rules.yourLife, run.life, 0x6ba869).fix().depth(40);
    fix(addIcon(this, 482, 50, 'coin', 46));
    this.tokens = fix(words(this, 514, 50, '', 40, HALO).setOrigin(0, .5));
    fix(button(this, 1480, 54, 180, 64, 'List (L)', () => this.list(), { size: 30 }));
    this.soundButton = fix(button(this, 1296, 54, 164, 64, '', () => this.flipSound(), { size: 28 }));
    this.soundLabel();
    this.ask = button(this, 0, 0, 220, 70, 'Interact?', () => this.near && !this.busy && this.interact(this.near), { plum: true, size: 36 }).setVisible(false).setDepth(30) as Button;
    // a press on empty ground walks; presses on buttons stop here because buttons swallow them
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (!this.busy) this.goal = { x: p.worldX, y: p.worldY }; });
    this.input.on('pointerup', () => { this.goal = undefined; });
    this.refresh();
  }
  private soundButton!: Button;
  private soundLabel() { (this.soundButton.list[1] as Phaser.GameObjects.Text).setText(muted() ? 'Muted (M)' : 'Sound (M)'); }
  private flipSound() { toggleMute(); this.soundLabel(); }
  private refresh() { this.tokens.setText(`${run.tokens}`); this.bar.resize(rules.yourLife, run.life); }
}
