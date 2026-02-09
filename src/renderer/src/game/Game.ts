import Phaser from 'phaser'
import { BootScene } from './scenes/BootScene'
import { MacroScene } from './scenes/MacroScene'
import { TacticalScene } from './scenes/TacticalScene'

export function createGame() {
  // garante que o container existe
  if (!document.getElementById('game-root')) {
    const d = document.createElement('div')
    d.id = 'game-root'
    document.body.appendChild(d)
  }

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-root',
    backgroundColor: '#0b0f14',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: window.innerWidth,
      height: window.innerHeight,
    },
    scene: [BootScene, MacroScene, TacticalScene],
  }

  return new Phaser.Game(config)
}
