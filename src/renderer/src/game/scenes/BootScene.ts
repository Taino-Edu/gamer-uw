import Phaser from 'phaser'

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot')
  }

  create() {
    this.makeRings()
    this.makeIcons()
    this.scene.start('Macro')
  }

  private makeRings() {
    this.makeRing('ring_player', 0x0f1720, 0x7fd3ff)
    this.makeRing('ring_enemy', 0x0f1720, 0xff8a8a)
  }

  private makeRing(key: string, fill: number, stroke: number) {
    if (this.textures.exists(key)) return
    const g = this.add.graphics()
    g.fillStyle(fill, 1)
    g.fillCircle(32, 32, 24)
    g.lineStyle(3, stroke, 1)
    g.strokeCircle(32, 32, 24)
    g.generateTexture(key, 64, 64)
    g.destroy()
  }

  private makeIcons() {
    this.makeIcon('icon_inf', (g) => {
      g.lineStyle(3, 0xffffff, 1)
      g.strokeRoundedRect(10, 16, 44, 32, 6)
      g.lineStyle(2, 0xffffff, 1)
      g.lineBetween(16, 22, 48, 42)
      g.lineBetween(48, 22, 16, 42)
    })

    this.makeIcon('icon_inf_eng', (g) => {
      g.lineStyle(3, 0xffffff, 1)
      g.strokeRoundedRect(10, 16, 44, 32, 6)
      g.lineStyle(2, 0xffffff, 1)
      g.strokeCircle(32, 32, 10)
      g.lineBetween(32, 22, 32, 42)
      g.lineBetween(22, 32, 42, 32)
    })

    this.makeIcon('icon_inf_at', (g) => {
      g.lineStyle(3, 0xffffff, 1)
      g.strokeRoundedRect(10, 16, 44, 32, 6)
      g.lineStyle(2, 0xffffff, 1)
      g.lineBetween(18, 38, 46, 26)
      g.strokeTriangle(46, 26, 52, 24, 52, 30)
    })

    this.makeIcon('icon_inf_snp', (g) => {
      g.lineStyle(3, 0xffffff, 1)
      g.strokeRoundedRect(10, 16, 44, 32, 6)
      g.lineStyle(2, 0xffffff, 1)
      g.strokeCircle(32, 32, 10)
      g.strokeCircle(32, 32, 4)
    })

    this.makeIcon('icon_ifv', (g) => {
      g.lineStyle(3, 0xffffff, 1)
      g.strokeRoundedRect(10, 22, 44, 24, 6)
      g.lineBetween(34, 26, 52, 26)
      g.strokeCircle(22, 48, 2)
      g.strokeCircle(32, 48, 2)
      g.strokeCircle(42, 48, 2)
    })

    this.makeIcon('icon_mbt', (g) => {
      g.lineStyle(3, 0xffffff, 1)
      g.strokeRoundedRect(10, 24, 44, 22, 6)
      g.strokeRoundedRect(20, 18, 24, 12, 5)
      g.lineBetween(34, 22, 56, 22)
      g.strokeCircle(22, 48, 2)
      g.strokeCircle(32, 48, 2)
      g.strokeCircle(42, 48, 2)
    })

    this.makeIcon('icon_arty', (g) => {
      g.lineStyle(3, 0xffffff, 1)
      g.strokeRoundedRect(12, 28, 40, 18, 6)
      g.lineBetween(24, 30, 58, 18)
      g.strokeCircle(22, 48, 2)
      g.strokeCircle(32, 48, 2)
      g.strokeCircle(42, 48, 2)
    })
  }

  private makeIcon(key: string, draw: (g: Phaser.GameObjects.Graphics) => void) {
    if (this.textures.exists(key)) return
    const g = this.add.graphics()
    draw(g)
    g.generateTexture(key, 64, 64)
    g.destroy()
  }
}
