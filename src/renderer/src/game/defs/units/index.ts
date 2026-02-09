import type { UnitDef } from './types'
import { INFANTRY } from './infantry'
import { MECH } from './mechanized'

export const UNIT_DEFS: Record<string, UnitDef> = {
  ...INFANTRY,
  ...MECH,
}
