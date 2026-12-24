// Jointed paper puppets. The joints come from the approved animation mockups (concept-art/animations/player/rig.js).
// The soldier and the captain share the mage's proportions, so every pose works on all of them.
import Phaser from 'phaser';
import { SHEETS, boil } from './sheets';
import { POSES, type Pose, type PoseName } from './poses';

const RAD = Math.PI / 180;
type Ctx = CanvasRenderingContext2D;

const put = (c: Ctx, scene: Phaser.Scene, sheet: string, part: string, dx = 0, dy = 0) => {
  const f = SHEETS[sheet][part];
  if (f) c.drawImage(scene.textures.get(sheet).getSourceImage() as CanvasImageSource, f[0], f[1], f[2], f[3], f[4] + dx, f[5] + dy, f[2], f[3]);
};
const joint = (c: Ctx, x: number, y: number, turn: number, sx: number, sy: number, draw: () => void) => {
  c.save(); c.translate(x, y); c.rotate(turn * RAD); c.scale(sx, sy); draw(); c.restore();
};
const shadow = (c: Ctx, x: number, y: number, rx: number, ry: number, a: number) => {
  c.save(); c.translate(x, y); c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, .3, 0, 0, 1);
  g.addColorStop(0, `rgba(74,48,52,${a})`); g.addColorStop(.75, `rgba(74,48,52,${a * .8})`); g.addColorStop(1, 'rgba(74,48,52,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore();
};

const FEET = { x: 565, y: 1085 };
const W = 1200, H = 1260, TOP = 80; // drawing area, with headroom for jumps

/** A battle character seen from the front. x and y are where its feet stand. */
export class Puppet {
  readonly image: Phaser.GameObjects.Image;
  /** Tip of the staff or spear, in scene coordinates. */
  tip = { x: 0, y: 0 };
  private canvas: Phaser.Textures.CanvasTexture;
  private pose: PoseName = 'wait';
  private clock = 0;
  private done?: () => void;

  constructor(private scene: Phaser.Scene, readonly look: 'mage' | 'soldier' | 'army', public x: number, public y: number, readonly size: number, readonly flip = false) {
    const key = `puppet-${look}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    this.canvas = scene.textures.createCanvas(key, Math.ceil(W * size), Math.ceil(H * size))!;
    this.image = scene.add.image(x, y, key).setOrigin(FEET.x / W, (FEET.y + TOP) / H).setFlipX(flip);
    if (flip) this.image.setOrigin(1 - FEET.x / W, (FEET.y + TOP) / H);
    this.clock = flip ? 1.1 : 0; // so the two do not breathe in step
  }

  /** Plays a pose once, then goes back to waiting. A pose marked `hold` stays on its last frame. */
  play(pose: PoseName) {
    this.done?.();
    this.pose = pose;
    this.clock = 0;
    return new Promise<void>(ok => { this.done = ok; });
  }

  get length() { return POSES[this.pose].length; }

  update(seconds: number) {
    this.clock += seconds;
    const act = POSES[this.pose];
    if (this.clock >= act.length && !act.loop) {
      const done = this.done;
      this.done = undefined;
      if (act.hold) this.clock = act.length;
      else { this.pose = 'wait'; this.clock = 0; }
      done?.();
    }
    this.draw({ ...REST, ...POSES[this.pose].at(POSES[this.pose].loop ? this.clock % POSES[this.pose].length : this.clock) });
  }

  private draw(p: Required<Pose>) {
    const c = this.canvas.getContext(), { scene, size } = this, sheet = this.look + boil(scene.time.now / 1000);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(size, 0, 0, size, 0, TOP * size);
    c.globalAlpha = p.fade;
    shadow(c, 565 + p.x, 1088, 250 * (1 - p.air / 700), 32 * (1 - p.air / 700), .5 * (1 - p.air / 500));
    c.translate(565 + p.x, 1085 - p.air); c.rotate(p.lean * RAD); c.scale(2 - p.sq, p.sq); c.translate(-565, -1085);
    const dn = p.down, k = (197 - dn) / 197, a = p.armR * RAD, gx = 69, gy = 120;
    if (this.look === 'army') joint(c, 565, 716 + dn, -p.lean * .5, 1, (370 - dn) / 370, () => put(c, scene, sheet, 'cape', -565, -716));
    joint(c, 660 + gx * Math.cos(a) - gy * Math.sin(a), 742 + dn + gx * Math.sin(a) + gy * Math.cos(a), p.staff, 1, 1, () => {
      put(c, scene, sheet, 'staff', -729, -862);
      const m = c.getTransform(), hx = this.look === 'mage' ? 69 : 0, hy = this.look === 'mage' ? -302 : -620;
      const px = (m.a * hx + m.c * hy + m.e) - FEET.x * size, py = (m.b * hx + m.d * hy + m.f) - (FEET.y + TOP) * size;
      this.tip = { x: this.x + (this.flip ? -px : px), y: this.y + py };
    });
    joint(c, 530, 888 + dn, p.legL, 1, k, () => put(c, scene, sheet, 'legL', -530, -888));
    joint(c, 617, 877 + dn, p.legR, 1, k, () => put(c, scene, sheet, 'legR', -617, -877));
    joint(c, 462, 742 + dn, p.armL, 1, 1, () => put(c, scene, sheet, 'slvL', -466, -742));
    joint(c, 660, 742 + dn, p.armR, 1, 1, () => put(c, scene, sheet, 'slvR', -656, -734));
    put(c, scene, sheet, 'torso', 0, dn);
    joint(c, 551, 713 + dn + p.headY, p.head, 1, 1, () => {
      c.translate(-551, -713);
      put(c, scene, sheet, 'head');
      this.eyes(c, p);
      joint(c, 541, 560 + p.hatY, p.hat, 1, 1, () => put(c, scene, sheet, 'hat', -541, -560));
    });
    this.canvas.refresh();
  }

  private eyes(c: Ctx, p: Required<Pose>) {
    const mage = this.look === 'mage', ink = mage ? '#1d1a20' : '#c8f07a';
    c.fillStyle = c.strokeStyle = ink; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round';
    for (const [x, y, s] of mage ? [[466, 600, 1], [621, 591, -1]] : [[482, 606, 1], [606, 602, -1]]) {
      c.save(); c.translate(x + p.look * 9, y);
      c.beginPath();
      if (p.shut > .5) { c.moveTo(-9 * s, -9); c.lineTo(8 * s, 0); c.lineTo(-9 * s, 9); c.stroke(); }
      else {
        c.ellipse(0, 0, (p.eye > 1 ? 5.5 + (p.eye - 1) * 9 : 5.5) * (mage ? 1 : 1.5), Math.max(1.6, 10.4 * p.eye * (mage ? 1 : 1.3)), 0, 0, 7); c.fill();
        if (p.eye > 1.25 && mage) { c.fillStyle = '#fff'; c.beginPath(); c.arc(-2.5, -5, 3.2, 0, 7); c.fill(); }
      }
      c.restore();
    }
  }
}

const REST: Required<Pose> = { x: 0, air: 0, lean: 0, down: 0, sq: 1, armL: 0, armR: 0, staff: 0, head: 0, headY: 0, hatY: 0, hat: 0, legL: 0, legR: 0, eye: 1, look: 0, shut: 0, fade: 1 };

/** The mage seen from above. */
export class Walker {
  readonly image: Phaser.GameObjects.Image;
  turn = 90; // 0 is up, 90 is right
  private canvas: Phaser.Textures.CanvasTexture;
  private stride = 0;
  private move = 0; // 0 still, 1 walking, 2 running: eased, so stops look soft
  lift = 0;

  constructor(private scene: Phaser.Scene, x: number, y: number, readonly size: number) {
    if (scene.textures.exists('walker')) scene.textures.remove('walker');
    this.canvas = scene.textures.createCanvas('walker', Math.ceil(640 * size), Math.ceil(640 * size))!;
    this.image = scene.add.image(x, y, 'walker');
  }

  update(seconds: number, pace: 0 | 1 | 2, heading?: number) {
    if (heading !== undefined) this.turn += Phaser.Math.Angle.ShortestBetween(this.turn, heading) * Math.min(1, seconds * 12);
    this.move += (pace - this.move) * Math.min(1, seconds * 10);
    this.stride += seconds * (pace === 2 ? 15.7 : 9.5) * Math.min(1, this.move);
    const { scene, size, move } = this, c = this.canvas.getContext(), sheet = `magetop${boil(scene.time.now / 1000)}`, t = scene.time.now / 1000;
    const go = Math.min(1, move), run = Math.max(0, move - 1), w = Math.sin(this.stride);
    const step = w * (go + .5 * run), arm = go * .8 + run * .8, swing = w * arm + (1 - go) * .12 * Math.sin(t * 3.9);
    const lift = this.lift + Math.abs(Math.cos(this.stride)) * (4 * go + 16 * run);
    const s = 1 + (1 - go) * (.012 + .012 * Math.sin(t * 3.9)) + go * .02 * Math.abs(Math.cos(this.stride)) + lift * .0016;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(size, 0, 0, size, 320 * size, 320 * size);
    shadow(c, 20 + lift * .35, 24 + lift * .5, 135 * (1 - lift / 500), 125 * (1 - lift / 500), .42);
    c.translate(0, -lift * .25); c.rotate(this.turn * RAD); c.scale(s, s); c.translate(-600, -600);
    if (go > .05) for (const [x, f] of [[0, step], [52, -step]]) put(c, scene, sheet, 'footA', x, -62 + f * 46);
    joint(c, 520, 600, -swing * 14, 1, 1, () => put(c, scene, sheet, 'slvL', -520, -600 + swing * 16));
    joint(c, 640, 570, swing * 7, 1, 1, () => {
      put(c, scene, sheet, 'slvR', -640, -570 - swing * 16);
      joint(c, 110, 10, arm * 3 * w, 1, 1, () => put(c, scene, sheet, 'staff', -750, -580 - swing * 16));
    });
    joint(c, 583, 553, go * 3.5 * Math.sin(this.stride + .6) * (1 + run) + (1 - go) * 9 * Math.sin(t * .9), 1, 1, () => put(c, scene, sheet, 'hat', -583, -553));
    this.canvas.refresh();
  }
}
