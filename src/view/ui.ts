// Paper panels, buttons, words and life bars shared by every scene.
import Phaser from 'phaser';
import { SHEETS } from './sheets';
import { SOUND } from './sound';

export const VIEW = { w: 1600, h: 900 };
export const INK = '#2f2733', SOFT = '#6a5c70', RED = '#b8393c', PLUM = '#6b4288';
const HAND = 'Gaegu, "Comic Sans MS", cursive', TITLE = '"Chelsea Market", "Comic Sans MS", cursive';

type Scene = Phaser.Scene;
type TextStyle = Phaser.Types.GameObjects.Text.TextStyle;

export const words = (scene: Scene, x: number, y: number, text: string, size = 30, style: TextStyle = {}) =>
  scene.add.text(x, y, text, { fontFamily: HAND, fontSize: `${size}px`, fontStyle: 'bold', color: INK, ...style });
export const heading = (scene: Scene, x: number, y: number, text: string, size = 44, style: TextStyle = {}) =>
  scene.add.text(x, y, text, { fontFamily: TITLE, fontSize: `${size}px`, color: INK, ...style });
/** Words with a pale edge, to read over the scenery. */
export const HALO: TextStyle = { stroke: '#fdf9ee', strokeThickness: 10 };

/** A paper rectangle of any size. The corners keep their shape. */
export function paper(scene: Scene, x: number, y: number, w: number, h: number, part: 'panel' | 'button' | 'plum' = 'panel') {
  const [, , , fh] = SHEETS.ui0[part], k = part === 'panel' ? 1 : Math.min(1, h / fh); // small buttons shrink as a whole, so their corners stay round
  return scene.add.nineslice(x, y, 'ui0', part, w / k, h / k, 48, 48, 48, 48).setScale(k);
}

export interface Button extends Phaser.GameObjects.Container { setEnabled(on: boolean): Button; press(): void; enabled: boolean }

export function button(scene: Scene, x: number, y: number, w: number, h: number, label: string | Phaser.GameObjects.GameObject[], onPress: () => void, o: { plum?: boolean; size?: number; onHover?: (over: boolean) => void } = {}): Button {
  const back = paper(scene, 0, 0, w, h, o.plum ? 'plum' : 'button');
  const inside = typeof label === 'string' ? [words(scene, 0, 0, label, o.size ?? 32, { color: o.plum ? '#fff' : INK }).setOrigin(.5)] : label;
  const b = scene.add.container(x, y, [back, ...inside]) as Button;
  b.enabled = true;
  back.setInteractive({ useHandCursor: true });
  back.on('pointerover', () => { if (b.enabled) { back.setTint(o.plum ? 0xe8d4ff : 0xffeebb); b.setScale(1.03); } o.onHover?.(true); });
  back.on('pointerout', () => { back.clearTint(); b.setScale(1); o.onHover?.(false); });
  back.on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); b.press(); });
  b.press = () => { if (!b.enabled || !b.visible) return; SOUND.click(); onPress(); };
  b.setEnabled = on => { b.enabled = on; b.setAlpha(on ? 1 : .5); if (!on) { back.clearTint(); b.setScale(1); } return b; };
  return b;
}

/** A life bar with one notch for every point of life. */
export class LifeBar {
  private art: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private shown: number;

  constructor(private scene: Scene, private x: number, private y: number, private w: number, private h: number, private full: number, life: number, private colour: number, private backward = false) {
    this.art = scene.add.graphics();
    this.label = words(scene, x + w / 2, y + h / 2, '', Math.round(h * .92), { ...HALO, strokeThickness: 7 }).setOrigin(.5);
    this.shown = life;
    this.draw();
  }
  set(life: number, ms = 450) {
    this.scene.tweens.addCounter({ from: this.shown, to: life, duration: ms, ease: 'Sine.out', onUpdate: t => { this.shown = t.getValue() ?? life; this.draw(); }, onComplete: () => { this.shown = life; this.draw(); } });
  }
  resize(full: number, life: number) { this.full = full; this.shown = life; this.draw(); }
  fix() { this.art.setScrollFactor(0); this.label.setScrollFactor(0); return this; }
  depth(d: number) { this.art.setDepth(d); this.label.setDepth(d); return this; }
  private draw() {
    const { art: g, x, y, w, h, full, shown } = this, cell = w / full, low = shown / full <= .28;
    g.clear().fillStyle(0xf6efdc, .95).fillRoundedRect(x - 5, y - 5, w + 10, h + 10, 9);
    g.fillStyle(low ? 0xc9474d : this.colour, 1);
    if (shown > 0) g.fillRect(this.backward ? x + w * (1 - shown / full) : x, y, w * shown / full, h);
    g.lineStyle(2, 0x2f2733, .45);
    for (let i = 1; i < full; i++) g.lineBetween(x + i * cell, y, x + i * cell, y + h);
    g.lineStyle(5, 0x2f2733, 1).strokeRoundedRect(x - 4, y - 4, w + 8, h + 8, 8);
    this.label.setText(`${Math.round(shown)} / ${full}`);
  }
}

/** Speaks for people using a screen reader, since the game itself is one big picture. */
export const announce = (text: string) => { const e = document.getElementById('spoken'); if (e) e.textContent = text; };
