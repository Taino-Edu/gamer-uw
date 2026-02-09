import Phaser from 'phaser'

type CityNode = {
  id: string
  name: string
  x: number
  y: number
}

export class MacroScene extends Phaser.Scene {
  private cities: CityNode[] = []
  private edges: [string, string][] = []
  private selected: CityNode | null = null

  constructor() {
    super('Macro')
  }

  create() {
    const w = this.scale.width
    const h = this.scale.height

    // fundo dark (pra nunca ficar “branco”)
    this.add.rectangle(w / 2, h / 2, w, h, 0x0b0f14, 1)

    this.add.text(16, 14, 'MACRO (Grafo) — clique numa cidade pra iniciar a missão', {
      fontFamily: 'Arial',
      fontSize: '16px',
      color: '#ffffff',
    }).setScrollFactor(0)

    this.add.text(16, 36, 'Enter = jogar missão selecionada | ESC = (nada ainda)', {
      fontFamily: 'Arial',
      fontSize: '13px',
      color: '#b8c0cc',
    }).setScrollFactor(0)

    // ✅ grafo MVP (posições simples)
    this.cities = [
      { id: 'kyiv', name: 'Kyiv', x: w * 0.55, y: h * 0.40 },
      { id: 'chernihiv', name: 'Chernihiv', x: w * 0.62, y: h * 0.30 },
      { id: 'kharkiv', name: 'Kharkiv', x: w * 0.78, y: h * 0.44 },
      { id: 'dnipro', name: 'Dnipro', x: w * 0.70, y: h * 0.58 },
      { id: 'kherson', name: 'Kherson', x: w * 0.62, y: h * 0.72 },
    ]

    this.edges = [
      ['chernihiv', 'kyiv'],
      ['kyiv', 'kharkiv'],
      ['kyiv', 'dnipro'],
      ['dnipro', 'kherson'],
      ['kharkiv', 'dnipro'],
    ]

    // desenha arestas
    const g = this.add.graphics()
    g.lineStyle(2, 0x1e2a36, 1)
    for (const [a, b] of this.edges) {
      const A = this.cities.find((c) => c.id === a)!
      const B = this.cities.find((c) => c.id === b)!
      g.lineBetween(A.x, A.y, B.x, B.y)
    }

    // desenha nós
    for (const c of this.cities) {
      const node = this.add.circle(c.x, c.y, 16, 0x0f1720, 1)
      node.setStrokeStyle(2, 0x66ccff, 0.85)
      node.setInteractive({ useHandCursor: true })

      const label = this.add.text(c.x + 22, c.y - 10, c.name, {
        fontFamily: 'Arial',
        fontSize: '14px',
        color: '#cfe7ff',
      })

      node.on('pointerdown', () => {
        this.selected = c
        this.scene.start('Tactical', { missionId: c.id === 'kyiv' ? 'kyiv' : 'kyiv' }) 
        // (MVP) por enquanto só temos kyiv no missionsMvp
        // depois: missionsMvp vai ter missão por cidade
      })

      node.on('pointerover', () => {
        node.setStrokeStyle(2, 0xffaa00, 1)
        label.setColor('#ffe2a8')
      })
      node.on('pointerout', () => {
        node.setStrokeStyle(2, 0x66ccff, 0.85)
        label.setColor('#cfe7ff')
      })
    }

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (!this.selected) return
      this.scene.start('Tactical', { missionId: 'kyiv' })
    })

    // resize: recarrega a cena pra reposicionar tudo certinho
    this.scale.on('resize', () => this.scene.restart())
  }
}
