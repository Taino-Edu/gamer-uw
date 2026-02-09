import Phaser from 'phaser'
import { HexGrid } from '../hex/HexGrid'
import type { Axial } from '../hex/Hex'
import { hexDistance } from '../hex/Hex'
import { missionsMvp } from '../data/missionsMvp'
import { UNIT_DEFS } from '../defs/units' // se não existir, me fala que eu te mando versão sem isso

type Faction = 'PLAYER' | 'AI'
type Mode = 'MOVE' | 'ATTACK'

type AccuracyModel = 'ALWAYS_HIT' | 'NORMAL'

type Unit = {
  id: string
  faction: Faction
  defKey: string

  pos: Axial
  maxHp: number
  hp: number
  atk: number
  range: number
  move: number
  accuracy: AccuracyModel

  entrenched: boolean

  // “pelotão” visual
  maxMen: number
  men: number

  // visuals
  container: Phaser.GameObjects.Container
  shadow: Phaser.GameObjects.Image
  menSprites: Phaser.GameObjects.Image[]
  entrenchBadge: Phaser.GameObjects.Text
  hpGfx: Phaser.GameObjects.Graphics

  acted: boolean
}

const axialDirs: Axial[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
]

function addAxial(a: Axial, b: Axial): Axial {
  return { q: a.q + b.q, r: a.r + b.r }
}

export class TacticalScene extends Phaser.Scene {
  private grid!: HexGrid
  private hovered: Axial | null = null

  private gridGfx!: Phaser.GameObjects.Graphics
  private cursorGfx!: Phaser.GameObjects.Graphics
  private rangeGfx!: Phaser.GameObjects.Graphics
  private selectGfx!: Phaser.GameObjects.Graphics

  private units: Unit[] = []
  private selected: Unit | null = null

  private mode: Mode = 'MOVE'
  private isPlayerTurn = true

  private hudText!: Phaser.GameObjects.Text
  private modeText!: Phaser.GameObjects.Text
  private debugText!: Phaser.GameObjects.Text

  // camera pan
  private isPanning = false
  private panStart = { x: 0, y: 0 }
  private camStart = { x: 0, y: 0 }

  private missionId = 'kyiv'
  private mapRadius = 7
  private missionName = ''
  private battleEnded = false

  constructor() {
    super('Tactical')
  }

  init(data: { missionId?: string }) {
    if (data?.missionId) this.missionId = data.missionId
  }

  create() {
    this.battleEnded = false
    this.isPlayerTurn = true
    this.mode = 'MOVE'
    this.input.enabled = true
    this.input.mouse?.disableContextMenu()

    const w = this.scale.width
    const h = this.scale.height
    this.grid = new HexGrid(36, w / 2, h / 2)

    const mission = missionsMvp[this.missionId] ?? missionsMvp.kyiv
    this.missionName = mission.name
    this.mapRadius = mission.mapRadius

    // HUD
    this.hudText = this.add.text(16, 12, '', {
      fontFamily: 'Arial',
      fontSize: '16px',
      color: '#ffffff',
    }).setScrollFactor(0)

    this.modeText = this.add.text(16, 34, '', {
      fontFamily: 'Arial',
      fontSize: '13px',
      color: '#b8c0cc',
    }).setScrollFactor(0)

    this.debugText = this.add.text(16, 56, '', {
      fontFamily: 'Consolas',
      fontSize: '12px',
      color: '#a7b0bf',
    }).setScrollFactor(0)

    this.updateHud()

    // layers
    this.gridGfx = this.add.graphics().setDepth(0)
    this.rangeGfx = this.add.graphics().setDepth(1)
    this.selectGfx = this.add.graphics().setDepth(6)
    this.cursorGfx = this.add.graphics().setDepth(7)

    this.drawGrid(this.mapRadius)

    // spawn
    this.units = []
    mission.player.forEach((s, i) => this.units.push(this.spawnUnit(`P${i}`, 'PLAYER', s.unit, s.pos)))
    mission.enemy.forEach((s, i) => this.units.push(this.spawnUnit(`E${i}`, 'AI', s.unit, s.pos)))

    this.selected = this.units.find((u) => u.faction === 'PLAYER') ?? null
    this.refreshOverlays()

    // zoom
    this.cameras.main.setZoom(1)
    this.input.on('wheel', (_p, _go, _dx, dy) => {
      if (this.battleEnded) return
      const cam = this.cameras.main
      cam.setZoom(Phaser.Math.Clamp(cam.zoom - dy * 0.001, 0.6, 1.8))
    })

    // keys
    this.input.keyboard?.on('keydown-M', () => this.setMode('MOVE'))
    this.input.keyboard?.on('keydown-A', () => this.setMode('ATTACK'))
    this.input.keyboard?.on('keydown-E', () => this.endPlayerTurn())
    this.input.keyboard?.on('keydown-T', () => this.toggleEntrench())
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('Macro'))

    // input
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.battleEnded) return

      if (pointer.rightButtonDown()) {
        this.isPanning = true
        this.panStart = { x: pointer.x, y: pointer.y }
        this.camStart = { x: this.cameras.main.scrollX, y: this.cameras.main.scrollY }
        return
      }

      const clickedHex = this.grid.pixelToAxial({ x: pointer.worldX, y: pointer.worldY })
      this.hovered = clickedHex

      const clickedUnit = this.getUnitAt(clickedHex)

      // selecionar unidade do player
      if (clickedUnit && clickedUnit.faction === 'PLAYER') {
        this.selected = clickedUnit
        this.refreshOverlays()
        return
      }

      if (!this.isPlayerTurn) return
      if (!this.selected) return
      if (this.selected.acted) return

      if (this.mode === 'MOVE') {
        this.tryMoveSelected(clickedHex)
      } else {
        if (clickedUnit && clickedUnit.faction === 'AI') this.tryAttack(this.selected, clickedUnit)
      }
    })

    this.input.on('pointerup', () => (this.isPanning = false))

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.battleEnded) return

      if (this.isPanning) {
        const cam = this.cameras.main
        cam.scrollX = this.camStart.x + (this.panStart.x - pointer.x) / cam.zoom
        cam.scrollY = this.camStart.y + (this.panStart.y - pointer.y) / cam.zoom
        return
      }

      this.hovered = this.grid.pixelToAxial({ x: pointer.worldX, y: pointer.worldY })
      this.drawCursor()
    })
  }

  // ---------- HUD ----------
  private updateHud() {
    const turn = this.isPlayerTurn ? 'JOGADOR' : 'IA'
    this.hudText.setText(`MISSÃO: ${this.missionName} | TURNO: ${turn}`)
    this.modeText.setText(`MODO: ${this.mode} | M=Move A=Attack T=Entrincheirar E=Fim | ESC=Macro`)
  }

  private setDebug(msg: string) {
    this.debugText.setText(msg)
  }

  // ---------- regras ----------
  private isInsideMap(a: Axial) {
    return hexDistance({ q: 0, r: 0 }, a) <= this.mapRadius
  }

  private setMode(m: Mode) {
    if (this.battleEnded) return
    this.mode = m
    this.updateHud()
    this.refreshOverlays()
  }

  private toggleEntrench() {
    if (this.battleEnded) return
    if (!this.isPlayerTurn) return
    if (!this.selected) return
    if (this.selected.acted) return

    this.selected.entrenched = !this.selected.entrenched
    this.selected.entrenchBadge.setVisible(this.selected.entrenched)

    // entrincheirar gasta ação (pra não virar “de graça”)
    this.selected.acted = true
    this.refreshUnitAlpha(this.selected)
    this.refreshOverlays()
  }

  private tryMoveSelected(dest: Axial) {
    const u = this.selected!
    if (!this.isInsideMap(dest)) return
    if (this.getUnitAt(dest)) return

    const dist = hexDistance(u.pos, dest)
    if (dist > u.move) return

    // mover tira entrincheirado
    u.entrenched = false
    u.entrenchBadge.setVisible(false)

    u.pos = dest
    const p = this.grid.axialToPixel(dest)
    u.container.setPosition(p.x, p.y)
    this.drawHp(u)

    u.acted = true
    this.refreshUnitAlpha(u)
    this.refreshOverlays()
  }

  private tryAttack(attacker: Unit, target: Unit) {
    const dist = hexDistance(attacker.pos, target.pos)
    if (dist > attacker.range) {
      this.setDebug(`${attacker.id} tentou atacar ${target.id} dist=${dist} > range=${attacker.range}`)
      return
    }

    // INFANTARIA NÃO ERRA (do jeito que você pediu)
    const hit =
      attacker.accuracy === 'ALWAYS_HIT'
        ? true
        : Phaser.Math.FloatBetween(0, 1) < Phaser.Math.Clamp(0.85 - dist * 0.12, 0.25, 0.85)

    if (!hit) {
      this.setDebug(`${attacker.id} errou ${target.id} (dist=${dist} range=${attacker.range})`)
      this.floatText(target.container.x, target.container.y - 40, 'ERROU')
      attacker.acted = true
      this.refreshUnitAlpha(attacker)
      this.refreshOverlays()
      return
    }

    // dano base
    let dmg = attacker.atk

    // defesa por entrincheiramento
    if (target.entrenched) dmg = Math.max(1, Math.floor(dmg * 0.65))

    // aplica
    const before = target.hp
    target.hp = Math.max(0, target.hp - dmg)

    // “mortes” no pelotão: recalcula men baseado na vida
    this.syncMenFromHp(target)

    // feedback visual
    this.attackAnim(attacker, target)
    this.drawHp(target)
    this.floatText(target.container.x, target.container.y - 40, `-${dmg}`)

    this.setDebug(
      `${attacker.id} -> ${target.id} dist=${dist} range=${attacker.range} dmg=${dmg} hp:${before}=>${target.hp}`
    )

    if (target.hp <= 0) this.killUnit(target)

    attacker.acted = true
    this.refreshUnitAlpha(attacker)
    this.refreshOverlays()
    this.checkBattleEnd()
  }

  private endPlayerTurn() {
    if (this.battleEnded) return

    this.isPlayerTurn = false
    this.updateHud()

    this.time.delayedCall(250, () => this.aiTurn())
  }

  // ---------- IA (mais “viva”) ----------
  private aiTurn() {
    if (this.battleEnded) return

    const enemies = this.units.filter((u) => u.faction === 'AI')

    for (const ai of enemies) {
      const players = this.units.filter((u) => u.faction === 'PLAYER')
      if (!players.length) break

      // alvo: mais perto; desempate: mais fraco
      const target = players
        .map((p) => ({ p, d: hexDistance(ai.pos, p.pos) }))
        .sort((a, b) => a.d - b.d || a.p.hp - b.p.hp)[0].p

      const dNow = hexDistance(ai.pos, target.pos)

      // se pode atirar, atira
      if (dNow <= ai.range) {
        this.tryAttack(ai, target)
        continue
      }

      // tenta mover pra “um ponto bom”: perto do alvo mas evitando threat
      const move = this.pickBestMove(ai, target)
      if (move) {
        ai.entrenched = false
        ai.entrenchBadge.setVisible(false)

        ai.pos = move
        const p = this.grid.axialToPixel(move)
        ai.container.setPosition(p.x, p.y)
        this.drawHp(ai)
      } else {
        // se não conseguiu mover, tenta entrincheirar
        ai.entrenched = true
        ai.entrenchBadge.setVisible(true)
      }
    }

    this.time.delayedCall(250, () => {
      this.checkBattleEnd()
      if (this.battleEnded) return

      this.isPlayerTurn = true
      this.updateHud()

      for (const u of this.units) {
        u.acted = false
        this.refreshUnitAlpha(u)
        this.drawHp(u)
      }

      this.refreshOverlays()
    })
  }

  private pickBestMove(ai: Unit, target: Unit): Axial | null {
    const options = this.getReachable(ai.pos, ai.move).filter((p) => !(p.q === ai.pos.q && p.r === ai.pos.r))
    if (!options.length) return null

    let best: { pos: Axial; score: number } | null = null

    for (const p of options) {
      const distToTarget = hexDistance(p, target.pos)
      const threat = this.threatAt(p, 'PLAYER')

      // quer ficar no range, mas não suicidar
      const wantsShoot = distToTarget <= ai.range ? -12 : 0
      const panic = ai.hp <= ai.maxHp * 0.4 ? 1.7 : 1.0

      const score = distToTarget * 2 + threat * panic + wantsShoot
      if (!best || score < best.score) best = { pos: p, score }
    }

    return best?.pos ?? null
  }

  private getReachable(from: Axial, range: number): Axial[] {
    const r = Number.isFinite(range) ? range : 3
    const res: Axial[] = []
    const key = (p: Axial) => `${p.q},${p.r}`
    const visited = new Set<string>([key(from)])
    const queue: { pos: Axial; d: number }[] = [{ pos: from, d: 0 }]

    while (queue.length) {
      const cur = queue.shift()!
      res.push(cur.pos)
      if (cur.d === r) continue

      for (const dir of axialDirs) {
        const nxt = addAxial(cur.pos, dir)
        const k = key(nxt)
        if (visited.has(k)) continue
        if (!this.isInsideMap(nxt)) continue
        if (this.getUnitAt(nxt)) continue
        visited.add(k)
        queue.push({ pos: nxt, d: cur.d + 1 })
      }
    }
    return res
  }

  private threatAt(pos: Axial, threatenedBy: Faction): number {
    const attackers = this.units.filter((u) => u.faction === threatenedBy)
    let threat = 0
    for (const a of attackers) {
      if (hexDistance(a.pos, pos) <= a.range) threat += a.atk
    }
    return threat
  }

  // ---------- spawn / visual “pelotão” ----------
  private spawnUnit(id: string, faction: Faction, defKey: string, pos: Axial): Unit {
    const def = (UNIT_DEFS as any)[defKey] ?? (UNIT_DEFS as any)['INF_RIFLE'] ?? null

    // fallback blindado (nunca mais undefined)
    const maxHp = Number(def?.maxHp ?? 20)
    const atk = Number(def?.atk ?? 2)
    const range = Number(def?.range ?? 2)
    const move = Number(def?.move ?? 3)

    const accuracy: AccuracyModel =
      String(defKey).startsWith('INF_') ? 'ALWAYS_HIT' : (def?.accuracy ?? 'NORMAL')

    // textura do “soldado”: se você tiver sprites, troca aqui
    const texBase =
      String(def?.sprite ?? '') && this.textures.exists(def.sprite) ? def.sprite : 'soldier_token'

    const p = this.grid.axialToPixel(pos)

    const shadow = this.add.image(0, 18, 'shadow_ellipse').setAlpha(0.55).setScale(0.85)

    // pelotão: 4 “homens” no hex (fica legível e você vê morrer)
    const offsets = [
      { x: -10, y: 0 },
      { x: 10, y: 0 },
      { x: -6, y: 10 },
      { x: 6, y: 10 },
    ]

    const menSprites: Phaser.GameObjects.Image[] = offsets.map((o) => {
      const img = this.add.image(o.x, o.y, texBase).setScale(0.55)
      // diferencia facção sem “ficar igual”
      img.setTint(faction === 'PLAYER' ? 0x9ad7ff : 0xffa2a2)
      return img
    })

    const entrenchBadge = this.add
      .text(0, -30, '⛏', { fontFamily: 'Arial', fontSize: '18px', color: '#ffe2a8' })
      .setOrigin(0.5)
      .setVisible(false)

    const hpGfx = this.add.graphics()

    const container = this.add.container(p.x, p.y, [shadow, ...menSprites, entrenchBadge]).setDepth(3)

    const u: Unit = {
      id,
      faction,
      defKey,
      pos,
      maxHp,
      hp: maxHp,
      atk,
      range,
      move,
      accuracy,
      entrenched: false,

      maxMen: menSprites.length,
      men: menSprites.length,

      container,
      shadow,
      menSprites,
      entrenchBadge,
      hpGfx,
      acted: false,
    }

    this.drawHp(u)
    this.syncMenFromHp(u)
    this.refreshUnitAlpha(u)
    return u
  }

  private syncMenFromHp(u: Unit) {
    const pct = Phaser.Math.Clamp(u.hp / u.maxHp, 0, 1)
    const newMen = u.hp <= 0 ? 0 : Phaser.Math.Clamp(Math.ceil(pct * u.maxMen), 1, u.maxMen)
    u.men = newMen

    for (let i = 0; i < u.menSprites.length; i++) {
      u.menSprites[i].setVisible(i < u.men)
    }

    // se ficar com pouca gente, deixa mais “morto” no visual
    u.container.setAlpha(u.men <= 1 ? 0.85 : 1)
  }

  private refreshUnitAlpha(u: Unit) {
    // “gastou ação”
    if (u.acted) u.container.setAlpha(0.65)
    else u.container.setAlpha(1)

    // entrincheirado fica mais “marcado”
    if (u.entrenched) u.shadow.setAlpha(0.75)
    else u.shadow.setAlpha(0.55)
  }

  private drawHp(u: Unit) {
    const w = 46
    const h = 6
    const x = u.container.x - w / 2
    const y = u.container.y + 32

    const pct = Phaser.Math.Clamp(u.hp / u.maxHp, 0, 1)

    u.hpGfx.clear()
    u.hpGfx.fillStyle(0x0b0f14, 0.95)
    u.hpGfx.fillRect(x - 1, y - 1, w + 2, h + 2)

    const col = u.faction === 'PLAYER' ? 0x66ff99 : 0xff6666
    u.hpGfx.fillStyle(col, 1)
    u.hpGfx.fillRect(x, y, Math.max(0, w * pct), h)
  }

  private attackAnim(attacker: Unit, target: Unit) {
    // recoil nos “homens” vivos
    attacker.menSprites.forEach((m, idx) => {
      if (!m.visible) return
      this.tweens.add({
        targets: m,
        x: m.x + (idx % 2 === 0 ? -2 : 2),
        y: m.y - 1,
        duration: 80,
        yoyo: true,
      })
    })

    // flash simples
    const flash = this.add.circle(attacker.container.x + 18, attacker.container.y - 4, 6, 0xfff2a8, 1).setDepth(10)
    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 120,
      onComplete: () => flash.destroy(),
    })

    // hit feedback no alvo
    const hit = this.add.rectangle(target.container.x, target.container.y, 70, 70, 0xff0000, 0.08).setDepth(9)
    this.tweens.add({
      targets: hit,
      alpha: 0,
      duration: 220,
      onComplete: () => hit.destroy(),
    })
  }

  private floatText(x: number, y: number, msg: string) {
    const t = this.add.text(x, y, msg, {
      fontFamily: 'Arial',
      fontSize: '14px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20)

    this.tweens.add({
      targets: t,
      y: y - 18,
      alpha: 0,
      duration: 650,
      ease: 'Sine.easeOut',
      onComplete: () => t.destroy(),
    })
  }

  private killUnit(u: Unit) {
    u.container.destroy()
    u.hpGfx.destroy()
    this.units = this.units.filter((x) => x !== u)
    if (this.selected === u) this.selected = this.units.find((x) => x.faction === 'PLAYER') ?? null
  }

  private getUnitAt(a: Axial): Unit | null {
    return this.units.find((u) => u.pos.q === a.q && u.pos.r === a.r) ?? null
  }

  // ---------- overlays ----------
  private refreshOverlays() {
    this.drawCursor()
    this.drawRange()
    this.drawSelectedHex()
  }

  private drawGrid(radius: number) {
    this.gridGfx.clear()
    this.gridGfx.lineStyle(1, 0x1e2a36, 1)

    for (let q = -radius; q <= radius; q++) {
      const r1 = Math.max(-radius, -q - radius)
      const r2 = Math.min(radius, -q + radius)
      for (let r = r1; r <= r2; r++) {
        const a: Axial = { q, r }
        const c = this.grid.axialToPixel(a)
        const pts = this.grid.hexCorners(c)
        this.gridGfx.beginPath()
        this.gridGfx.moveTo(pts[0].x, pts[0].y)
        for (let i = 1; i < pts.length; i++) this.gridGfx.lineTo(pts[i].x, pts[i].y)
        this.gridGfx.closePath()
        this.gridGfx.strokePath()
      }
    }
  }

  private drawCursor() {
    this.cursorGfx.clear()
    if (!this.hovered) return
    const c = this.grid.axialToPixel(this.hovered)
    const pts = this.grid.hexCorners(c)
    this.cursorGfx.lineStyle(2, 0x66ccff, 1)
    this.cursorGfx.beginPath()
    this.cursorGfx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) this.cursorGfx.lineTo(pts[i].x, pts[i].y)
    this.cursorGfx.closePath()
    this.cursorGfx.strokePath()
  }

  private drawSelectedHex() {
    this.selectGfx.clear()
    if (!this.selected) return
    const c = this.grid.axialToPixel(this.selected.pos)
    const pts = this.grid.hexCorners(c)
    this.selectGfx.lineStyle(3, 0xffaa00, 0.9)
    this.selectGfx.beginPath()
    this.selectGfx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) this.selectGfx.lineTo(pts[i].x, pts[i].y)
    this.selectGfx.closePath()
    this.selectGfx.strokePath()
  }

  private drawRange() {
    this.rangeGfx.clear()
    if (!this.selected) return
    if (!this.isPlayerTurn) return
    if (this.selected.acted) return

    const center = this.selected.pos
    const radius = this.mapRadius

    const max = this.mode === 'MOVE' ? this.selected.move : this.selected.range
    const color = this.mode === 'MOVE' ? 0x2a9df4 : 0xffaa00

    this.rangeGfx.fillStyle(color, 0.09)

    for (let q = -radius; q <= radius; q++) {
      const r1 = Math.max(-radius, -q - radius)
      const r2 = Math.min(radius, -q + radius)
      for (let r = r1; r <= r2; r++) {
        const a: Axial = { q, r }
        if (hexDistance(center, a) > max) continue
        const c = this.grid.axialToPixel(a)
        const pts = this.grid.hexCorners(c)
        this.rangeGfx.beginPath()
        this.rangeGfx.moveTo(pts[0].x, pts[0].y)
        for (let i = 1; i < pts.length; i++) this.rangeGfx.lineTo(pts[i].x, pts[i].y)
        this.rangeGfx.closePath()
        this.rangeGfx.fillPath()
      }
    }
  }

  // ---------- fim / vitória ----------
  private checkBattleEnd() {
    const playerAlive = this.units.some((u) => u.faction === 'PLAYER')
    const aiAlive = this.units.some((u) => u.faction === 'AI')
    if (!playerAlive) this.endBattle('AI')
    else if (!aiAlive) this.endBattle('PLAYER')
  }

  private endBattle(winner: Faction) {
    if (this.battleEnded) return
    this.battleEnded = true

    const msg = winner === 'PLAYER' ? 'VITÓRIA' : 'DERROTA'
    const w = this.scale.width
    const h = this.scale.height

    const panel = this.add.rectangle(w / 2, h / 2, 520, 260, 0x000000, 0.72).setDepth(999).setScrollFactor(0)

    const title = this.add.text(w / 2, h / 2 - 70, msg, {
      fontFamily: 'Arial',
      fontSize: '34px',
      color: '#ffffff',
    }).setOrigin(0.5).setDepth(1000).setScrollFactor(0)

    const btn1 = this.add.text(w / 2, h / 2 + 10, 'Voltar ao Macro', {
      fontFamily: 'Arial',
      fontSize: '16px',
      color: '#66ccff',
    }).setOrigin(0.5).setDepth(1000).setScrollFactor(0).setInteractive({ useHandCursor: true })

    const btn2 = this.add.text(w / 2, h / 2 + 50, 'Repetir Missão', {
      fontFamily: 'Arial',
      fontSize: '16px',
      color: '#66ccff',
    }).setOrigin(0.5).setDepth(1000).setScrollFactor(0).setInteractive({ useHandCursor: true })

    btn1.on('pointerdown', () => this.scene.start('Macro'))
    btn2.on('pointerdown', () => this.scene.restart({ missionId: this.missionId }))

    // trava input de jogo mas deixa UI
    this.isPanning = false
  }
}
