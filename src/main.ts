import Phaser from 'phaser';
import { GameScene } from './phaser/GameScene';
import { bindHud } from './ui/hud';
import './style.css';

bindHud();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-root',
  backgroundColor: '#071018',
  width: 960,
  height: 600,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [GameScene],
  render: {
    pixelArt: false,
    antialias: true
  }
});
