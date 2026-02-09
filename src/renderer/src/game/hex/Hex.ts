export type Axial = { q: number; r: number } // axial coords (q,r)
export type Cube = { x: number; y: number; z: number }

export function axialToCube(a: Axial): Cube {
  const x = a.q
  const z = a.r
  const y = -x - z
  return { x, y, z }
}

export function cubeToAxial(c: Cube): Axial {
  return { q: c.x, r: c.z }
}

export function cubeRound(frac: { x: number; y: number; z: number }): Cube {
  let rx = Math.round(frac.x)
  let ry = Math.round(frac.y)
  let rz = Math.round(frac.z)

  const x_diff = Math.abs(rx - frac.x)
  const y_diff = Math.abs(ry - frac.y)
  const z_diff = Math.abs(rz - frac.z)

  if (x_diff > y_diff && x_diff > z_diff) rx = -ry - rz
  else if (y_diff > z_diff) ry = -rx - rz
  else rz = -rx - ry

  return { x: rx, y: ry, z: rz }
}

export function hexDistance(a: Axial, b: Axial): number {
  const ac = axialToCube(a)
  const bc = axialToCube(b)
  return Math.max(
    Math.abs(ac.x - bc.x),
    Math.abs(ac.y - bc.y),
    Math.abs(ac.z - bc.z),
  )
}
