import type { Axial } from '../hex/Hex'

export type MissionUnitSpawn = { unit: string; pos: Axial }

export type MissionDef = {
  id: string
  name: string
  mapRadius: number
  player: MissionUnitSpawn[]
  enemy: MissionUnitSpawn[]
}

export const missionsMvp: Record<string, MissionDef> = {
  kyiv: {
    id: 'kyiv',
    name: 'Kyiv — Escaramuça',
    mapRadius: 7,
    player: [
      { unit: 'INF_RIFLE', pos: { q: -2, r: 1 } },
      { unit: 'INF_ENGINEER', pos: { q: -1, r: 0 } },
    ],
    enemy: [
      { unit: 'INF_RIFLE', pos: { q: 3, r: -1 } },
      { unit: 'INF_AT', pos: { q: 2, r: 0 } },
    ],
  },
}
