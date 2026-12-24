import Phaser from 'phaser';
import { newRun, savedRun, startRun } from '../rules/run';
import { Puppet } from '../view/puppet';
import { HALO, VIEW, button, words } from '../view/ui';

export class Title extends Phaser.Scene {
  private mage!: Puppet;
  constructor() { super('title'); }

  create() {
    this.add.image(0, 0, 'title-bg').setOrigin(0);
    const logo = this.add.image(VIEW.w / 2, 205, 'title');
    this.tweens.add({ targets: logo, scale: { from: .6, to: 1 }, duration: 700, ease: 'Back.out' });
    this.mage = new Puppet(this, 'mage', 330, 850, .5);
    void this.mage.play('cheer');
    const old = savedRun();
    const go = (run = newRun()) => { startRun(run); this.cameras.main.fadeOut(350, 47, 39, 51); this.time.delayedCall(360, () => this.scene.start('walk', { fresh: run.seconds === 0 })); };
    const main = old && !old.done && old.seconds > 0 ? () => go(old) : () => go();
    if (old && !old.done && old.seconds > 0) {
      button(this, VIEW.w / 2, 520, 380, 92, 'Keep playing', main, { plum: true, size: 42 });
      button(this, VIEW.w / 2, 630, 380, 78, 'New game', () => go());
    } else button(this, VIEW.w / 2, 560, 380, 100, 'Start', main, { plum: true, size: 46 });
    words(this, VIEW.w / 2, 846, 'Level 1 playtest: the road out of Whazzoldoo', 30, HALO).setOrigin(.5);
    this.input.keyboard!.addCapture('UP,DOWN,LEFT,RIGHT,SPACE'); // or the page scrolls
    this.input.keyboard!.once('keydown-ENTER', main);
    this.input.keyboard!.once('keydown-SPACE', main);
  }

  update(_t: number, ms: number) { this.mage.update(ms / 1000); }
}
