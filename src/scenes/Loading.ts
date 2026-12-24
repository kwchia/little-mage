import Phaser from 'phaser';
import { LEVEL } from '../rules/level';
import { SHEETS, addFrames } from '../view/sheets';

export const TILE = 900;

export class Loading extends Phaser.Scene {
  constructor() { super('loading'); }

  preload() {
    const bar = document.getElementById('progress') as HTMLProgressElement | null;
    this.load.on('progress', (done: number) => { if (bar) bar.value = done; });
    this.load.on('loaderror', () => { document.getElementById('loading')!.textContent = 'Some pictures did not load. Check your connection and reload the page.'; });
    this.load.setPath('art/');
    for (const name of [...Object.keys(SHEETS), 'title', 'title-bg', 'battle-road', 'battle-camp']) this.load.image(name, `${name}.webp`);
    for (let x = 0; x < LEVEL.width / TILE; x++) for (let y = 0; y < LEVEL.height / TILE; y++) this.load.image(`map-${x}-${y}`, `map-${x}-${y}.webp`);
  }

  async create() {
    addFrames(this.textures);
    await Promise.allSettled([document.fonts.load('700 30px Gaegu'), document.fonts.load('30px "Chelsea Market"')]);
    document.getElementById('loading')?.remove();
    this.scene.start('title');
  }
}
