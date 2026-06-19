import Phaser from 'phaser';
import { createActionState, keyBindings, type ActionState } from '../game/actions';
import { restartGame, startGame, stepSimulation, togglePause } from '../game/simulation';
import type { Drone, GameState } from '../game/state';
import { toHudSnapshot } from '../game/events';

export class GameScene extends Phaser.Scene {
  private state: GameState = startGame();
  private actions: ActionState = createActionState();
  private player!: Phaser.GameObjects.Sprite;
  private pulse!: Phaser.GameObjects.Sprite;
  private drones = new Map<number, Phaser.GameObjects.Sprite>();
  private grid!: Phaser.GameObjects.TileSprite;
  private warningRings!: Phaser.GameObjects.Graphics;
  private lastPauseDown = false;
  private restartQueued = false;
  private lastPulseId = 0;
  private lastPhase: GameState['phase'] = 'menu';
  private lastDashInvulnerable = 0;

  constructor() {
    super('GameScene');
  }

  create(): void {
    this.createTextures();
    this.grid = this.add.tileSprite(480, 300, 960, 600, 'grid').setAlpha(0.58);
    this.add.rectangle(480, 300, 960, 600, 0x071018, 0.48).setStrokeStyle(2, 0x39ffbf, 0.28);
    this.warningRings = this.add.graphics().setDepth(1);
    this.pulse = this.add.sprite(this.state.pulse.x, this.state.pulse.y, 'pulse');
    this.player = this.add.sprite(this.state.player.x, this.state.player.y, 'runner');
    this.player.setDepth(3);
    this.lastPulseId = this.state.pulse.id;
    this.lastPhase = this.state.phase;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('signal-run:start', this.onStart);
    window.addEventListener('signal-run:restart', this.onRestart);
    window.addEventListener('signal-run:pause', this.onPause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.dispose, this);
    this.publishHud();
  }

  update(_: number, delta: number): void {
    if (this.actions.pause && !this.lastPauseDown) this.state = togglePause(this.state);
    this.lastPauseDown = this.actions.pause;
    if (this.restartQueued) {
      this.state = restartGame();
      this.restartQueued = false;
    }

    const previousPulseId = this.state.pulse.id;
    const previousPhase = this.state.phase;
    const previousDashInvulnerable = this.state.player.dashInvulnerable;

    this.state = stepSimulation(this.state, this.actions, delta / 1000);
    this.triggerFeedback(previousPulseId, previousPhase, previousDashInvulnerable);
    this.syncSprites(delta);
    this.publishHud();
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    const action = keyBindings[event.code];
    if (action) {
      event.preventDefault();
      this.actions[action] = true;
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    const action = keyBindings[event.code];
    if (action) {
      event.preventDefault();
      this.actions[action] = false;
    }
  };

  private onStart = (): void => {
    this.state = startGame();
  };

  private onRestart = (): void => {
    this.restartQueued = true;
  };

  private onPause = (): void => {
    this.state = togglePause(this.state);
  };

  private dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('signal-run:start', this.onStart);
    window.removeEventListener('signal-run:restart', this.onRestart);
    window.removeEventListener('signal-run:pause', this.onPause);
  }

  private syncSprites(delta: number): void {
    this.grid.tilePositionX += delta * 0.008;
    this.grid.tilePositionY += delta * 0.006;
    this.player.setPosition(this.state.player.x, this.state.player.y);
    this.player.setRotation(Math.sin(this.state.elapsed * 6) * 0.08);
    this.player.setAlpha(this.state.player.dashInvulnerable > 0 ? 0.74 : 1);
    this.pulse.setPosition(this.state.pulse.x, this.state.pulse.y);
    this.pulse.setScale(1 + Math.sin(this.state.elapsed * 5) * 0.07);
    this.syncWarningRings();

    const liveIds = new Set(this.state.drones.map((drone) => drone.id));
    for (const [id, sprite] of this.drones) {
      if (!liveIds.has(id)) {
        sprite.destroy();
        this.drones.delete(id);
      }
    }

    for (const drone of this.state.drones) this.syncDrone(drone);
  }

  private syncDrone(drone: Drone): void {
    let sprite = this.drones.get(drone.id);
    if (!sprite) {
      sprite = this.add.sprite(drone.x, drone.y, 'drone').setDepth(2);
      this.drones.set(drone.id, sprite);
    }
    sprite.setPosition(drone.x, drone.y);
    sprite.setRotation(this.state.elapsed * 2.5 + drone.wobble);
  }

  private triggerFeedback(previousPulseId: number, previousPhase: GameState['phase'], previousDashInvulnerable: number): void {
    if (this.state.pulse.id !== previousPulseId) {
      this.emitPickupBurst(this.player.x, this.player.y);
      this.cameras.main.shake(70, 0.004);
    }

    if (previousDashInvulnerable <= 0 && this.state.player.dashInvulnerable > 0) {
      this.emitDashTrail(this.player.x, this.player.y);
    }

    if (previousPhase !== 'lost' && this.state.phase === 'lost') {
      this.emitLossBurst(this.player.x, this.player.y);
      this.cameras.main.shake(180, 0.01);
      this.cameras.main.flash(180, 255, 79, 123, false);
    }

    this.lastPulseId = this.state.pulse.id;
    this.lastPhase = this.state.phase;
    this.lastDashInvulnerable = this.state.player.dashInvulnerable;
  }

  private emitPickupBurst(x: number, y: number): void {
    for (let i = 0; i < 10; i += 1) {
      const angle = (Math.PI * 2 * i) / 10;
      const spark = this.add.circle(x, y, 4, 0xf7d154, 0.95).setDepth(4);
      this.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * 58,
        y: y + Math.sin(angle) * 58,
        alpha: 0,
        scale: 0.2,
        duration: 330,
        ease: 'Cubic.easeOut',
        onComplete: () => spark.destroy()
      });
    }
  }

  private emitDashTrail(x: number, y: number): void {
    const trail = this.add.sprite(x, y, 'runner').setDepth(2).setAlpha(0.44).setTint(0xf7d154);
    this.tweens.add({
      targets: trail,
      alpha: 0,
      scale: 1.9,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => trail.destroy()
    });
  }

  private emitLossBurst(x: number, y: number): void {
    const ring = this.add.circle(x, y, 18).setDepth(5);
    ring.setStrokeStyle(4, 0xff4f7b, 0.95);
    this.tweens.add({
      targets: ring,
      alpha: 0,
      scale: 4.2,
      duration: 430,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy()
    });
  }

  private syncWarningRings(): void {
    this.warningRings.clear();
    if (this.state.phase !== 'playing') return;

    for (const drone of this.state.drones) {
      const proximity = Phaser.Math.Clamp(1 - Phaser.Math.Distance.Between(drone.x, drone.y, this.state.player.x, this.state.player.y) / 190, 0, 1);
      if (proximity <= 0) continue;

      const radius = 31 + Math.sin(this.state.elapsed * 8 + drone.wobble) * 4;
      this.warningRings.lineStyle(2, 0xff4f7b, 0.18 + proximity * 0.54);
      this.warningRings.strokeCircle(drone.x, drone.y, radius);
    }
  }

  private publishHud(): void {
    window.dispatchEvent(new CustomEvent('signal-run:hud', { detail: toHudSnapshot(this.state) }));
  }

  private createTextures(): void {
    if (this.textures.exists('runner')) return;

    const runner = this.make.graphics({ x: 0, y: 0 });
    runner.fillStyle(0x39ffbf, 1).fillCircle(24, 24, 16);
    runner.lineStyle(4, 0xf7fff7, 1).strokeCircle(24, 24, 12);
    runner.fillStyle(0x071018, 1).fillTriangle(25, 13, 25, 35, 40, 24);
    runner.generateTexture('runner', 48, 48).destroy();

    const pulse = this.make.graphics({ x: 0, y: 0 });
    pulse.fillStyle(0xf7d154, 0.24).fillCircle(28, 28, 26);
    pulse.fillStyle(0xf7d154, 1).fillCircle(28, 28, 13);
    pulse.lineStyle(3, 0xffffff, 0.9).strokeCircle(28, 28, 18);
    pulse.generateTexture('pulse', 56, 56).destroy();

    const drone = this.make.graphics({ x: 0, y: 0 });
    drone.fillStyle(0xff4f7b, 1).fillCircle(24, 24, 17);
    drone.fillStyle(0x071018, 1).fillCircle(24, 24, 7);
    drone.lineStyle(3, 0xffd6df, 0.9).lineBetween(24, 2, 24, 46).lineBetween(2, 24, 46, 24);
    drone.generateTexture('drone', 48, 48).destroy();

    const grid = this.make.graphics({ x: 0, y: 0 });
    grid.fillStyle(0x081823, 1).fillRect(0, 0, 64, 64);
    grid.lineStyle(1, 0x2bf6ff, 0.18).lineBetween(0, 0, 64, 0).lineBetween(0, 0, 0, 64);
    grid.lineStyle(1, 0x39ffbf, 0.1).lineBetween(32, 0, 32, 64).lineBetween(0, 32, 64, 32);
    grid.generateTexture('grid', 64, 64).destroy();
  }
}
