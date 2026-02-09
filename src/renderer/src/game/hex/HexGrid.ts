import type { Axial } from './Hex'
import { cubeRound, cubeToAxial } from './Hex'

export class HexGrid {
  constructor(
    public readonly size: number, // raio do hex em pixels
    public readonly originX: number,
    public readonly originY: number,
  ) {}

  axialToPixel(a: Axial): { x: number; y: number } {
    // pointy-top axial -> pixel
    const x = this.size * Math.sqrt(3) * (a.q + a.r / 2)
    const y = this.size * (3 / 2) * a.r
    return { x: x + this.originX, y: y + this.originY }
  }

  pixelToAxial(p: { x: number; y: number }): Axial {
    const px = p.x - this.originX
    const py = p.y - this.originY

    // pixel -> fractional axial (pointy-top)
    const q = (Math.sqrt(3) / 3 * px - 1 / 3 * py) / this.size
    const r = (2 / 3 * py) / this.size

    const cube = cubeRound({ x: q, y: -q - r, z: r })
    return cubeToAxial(cube)
  }

  hexCorners(center: { x: number; y: number }): { x: number; y: number }[] {
    const pts: { x: number; y: number }[] = []
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i - 30) // pointy-top
      pts.push({
        x: center.x + this.size * Math.cos(angle),
        y: center.y + this.size * Math.sin(angle),
      })
    }
    return pts
  }
}
