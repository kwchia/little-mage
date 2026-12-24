import Phaser from 'phaser';
import './style.css';
import { setUpPlaytest } from './playtest';
import { Battle } from './scenes/Battle';
import { Loading } from './scenes/Loading';
import { Title } from './scenes/Title';
import { Walk } from './scenes/Walk';
import { wakeSound } from './view/sound';
import { VIEW } from './view/ui';

const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: 'game',
  width: VIEW.w,
  height: VIEW.h,
  backgroundColor: '#9cc78c',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [Loading, Title, Walk, Battle],
});

addEventListener('pointerdown', wakeSound);
addEventListener('keydown', wakeSound);
setUpPlaytest(game);
if (import.meta.env.DEV || location.hash === '#test') Object.assign(window, { game });
