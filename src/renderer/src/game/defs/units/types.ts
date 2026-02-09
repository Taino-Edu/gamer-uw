export type UnitDomain = 'INFANTRY' | 'MECH' | 'AIR' | 'SUPPORT'
export type AccuracyModel = 'ALWAYS_HIT' | 'RNG'

export type UnitDef = {
  key: string
  name: string
  domain: UnitDomain

  maxHp: number
  atk: number
  range: number
  move: number

  cost: number // macro/spawn (depois)
  accuracy: AccuracyModel

  icon: string // texture key (gerada no BootScene)
  tags?: string[]
}
