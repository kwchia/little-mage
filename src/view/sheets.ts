// Painted cutouts. Each sheet has up to three redrawn versions ("boils") that take turns, so the ink line shimmers.
import Phaser from 'phaser';
import frames from '../data/sheets.json';

export type Frame = [x: number, y: number, w: number, h: number, left: number, top: number];
export const SHEETS = frames as unknown as Record<string, Record<string, Frame>>;

export const boil = (seconds: number) => Math.floor(seconds * 6) % 3;

export function addFrames(textures: Phaser.Textures.TextureManager) {
  for (const [sheet, parts] of Object.entries(SHEETS))
    for (const [part, [x, y, w, h]] of Object.entries(parts)) textures.get(sheet).add(part, 0, x, y, w, h);
}

/** Shows one cutout, placed by the origin it was drawn around. */
export function setPart(image: Phaser.GameObjects.Image, sheet: string, part: string) {
  const [, , w, h, left, top] = SHEETS[sheet][part];
  return image.setTexture(sheet, part).setOrigin(-left / w, -top / h);
}
export const addPart = (scene: Phaser.Scene, x: number, y: number, sheet: string, part: string, size = 1) =>
  setPart(scene.add.image(x, y, sheet, part), sheet, part).setScale(size);

const FX: Record<string, string> = { drop: 'mage0', fire: 'mage0', wind: 'mage0', gust: 'mage0' };
/** Spell and item icons live on two sheets. */
export const iconAt = (name: string): [string, string] => (FX[name] ? ['mage0', `fx_${name}`] : ['props0', name]);

/** An icon centred on x, y and shrunk to fit a square of the given size. */
export function addIcon(scene: Phaser.Scene, x: number, y: number, name: string, size: number) {
  const [sheet, part] = iconAt(name), [, , w, h] = SHEETS[sheet][part];
  return scene.add.image(x, y, sheet, part).setScale(size / Math.max(w, h));
}
