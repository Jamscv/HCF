export interface HcfVoxel {
  dx: number
  dy: number
  dz: number
  block?: 'primary' | 'accent' | 'roof' | string
}

export interface HcfBaseBlueprint {
  id: string
  name: string
  dimensions: string
  summary: string
  primaryDefault: string
  accentDefault: string
  roofDefault: string
  voxels: HcfVoxel[]
}

function buildBoxShell (
  halfX: number,
  halfZ: number,
  height: number,
  opts: {
    doorFront?: boolean
    slitsY?: number[]
    secondFloorY?: number
    battlements?: boolean
  } = {}
): HcfVoxel[] {
  const voxels: HcfVoxel[] = []
  const seen = new Set<string>()
  const push = (dx: number, dy: number, dz: number, block: 'primary' | 'accent' | 'roof') => {
    const k = `${dx},${dy},${dz}`
    if (seen.has(k)) return
    seen.add(k)
    voxels.push({ dx, dy, dz, block })
  }

  // Piso base (dy = 0)
  for (let x = -halfX; x <= halfX; x++) {
    for (let z = -halfZ; z <= halfZ; z++) {
      const isCorner = Math.abs(x) === halfX && Math.abs(z) === halfZ
      push(x, 0, z, isCorner ? 'accent' : 'primary')
    }
  }

  // Muros (dy = 1 .. height - 2)
  for (let y = 1; y <= height - 2; y++) {
    for (let x = -halfX; x <= halfX; x++) {
      for (let z = -halfZ; z <= halfZ; z++) {
        const onEdgeX = Math.abs(x) === halfX
        const onEdgeZ = Math.abs(z) === halfZ
        if (!onEdgeX && !onEdgeZ) {
          if (opts.secondFloorY && y === opts.secondFloorY) {
            // Dejar hueco 2x2 en una esquina interior para subir
            if (!(x >= -1 && x <= 0 && z >= -1 && z <= 0)) {
              push(x, y, z, 'primary')
            }
          }
          continue
        }
        // Puerta frontal en z = -halfZ, x = 0, y = 1..2
        if (opts.doorFront && z === -halfZ && x === 0 && (y === 1 || y === 2)) continue
        // Mirillas para arqueros
        if (opts.slitsY && opts.slitsY.includes(y) && (x === 0 || z === 0) && !(onEdgeX && onEdgeZ)) continue
        const isCorner = onEdgeX && onEdgeZ
        push(x, y, z, isCorner ? 'accent' : 'primary')
      }
    }
  }

  // Techo (dy = height - 1)
  const roofY = height - 1
  for (let x = -halfX; x <= halfX; x++) {
    for (let z = -halfZ; z <= halfZ; z++) {
      const onEdge = Math.abs(x) === halfX || Math.abs(z) === halfZ
      push(x, roofY, z, onEdge ? 'accent' : 'roof')
    }
  }

  // Almenas opcionales arriba
  if (opts.battlements) {
    for (let x = -halfX; x <= halfX; x++) {
      for (let z = -halfZ; z <= halfZ; z++) {
        const onEdge = Math.abs(x) === halfX || Math.abs(z) === halfZ
        if (!onEdge) continue
        if ((Math.abs(x) + Math.abs(z)) % 2 === 0) {
          push(x, roofY + 1, z, 'accent')
        }
      }
    }
  }

  return voxels
}

function buildArcherTower (): HcfVoxel[] {
  const voxels: HcfVoxel[] = []
  // Torre 3x3x6 con plataforma superior 5x5 y almenas
  for (let y = 0; y <= 4; y++) {
    for (let x = -1; x <= 1; x++) {
      for (let z = -1; z <= 1; z++) {
        if (y === 0) {
          voxels.push({ dx: x, dy: y, dz: z, block: Math.abs(x) === 1 && Math.abs(z) === 1 ? 'accent' : 'primary' })
        } else if (Math.abs(x) === 1 || Math.abs(z) === 1) {
          if (z === -1 && x === 0 && (y === 1 || y === 2)) continue
          voxels.push({ dx: x, dy: y, dz: z, block: Math.abs(x) === 1 && Math.abs(z) === 1 ? 'accent' : 'primary' })
        }
      }
    }
  }
  // Plataforma 5x5 en y = 5 y parapeto en y = 6
  for (let x = -2; x <= 2; x++) {
    for (let z = -2; z <= 2; z++) {
      const onEdge = Math.abs(x) === 2 || Math.abs(z) === 2
      voxels.push({ dx: x, dy: 5, dz: z, block: onEdge ? 'accent' : 'roof' })
      if (onEdge && (Math.abs(x) + Math.abs(z)) % 2 === 0) {
        voxels.push({ dx: x, dy: 6, dz: z, block: 'accent' })
      }
    }
  }
  return voxels
}

function buildDefensiveWall (): HcfVoxel[] {
  const voxels: HcfVoxel[] = []
  for (let x = -5; x <= 5; x++) {
    for (let y = 0; y <= 3; y++) {
      const isPillar = Math.abs(x) === 5 || x === 0
      if (y === 3 && Math.abs(x) % 2 === 1) continue
      voxels.push({ dx: x, dy: y, dz: 0, block: isPillar ? 'accent' : 'primary' })
    }
    if (Math.abs(x) === 5 || Math.abs(x) === 2) {
      voxels.push({ dx: x, dy: 0, dz: 1, block: 'accent' })
      voxels.push({ dx: x, dy: 1, dz: 1, block: 'accent' })
    }
  }
  return voxels
}

export const HCF_BASE_BLUEPRINTS: HcfBaseBlueprint[] = [
  {
    id: 'bunker5x5',
    name: 'Bunker HCF 5x5x4',
    dimensions: '5x5 · 4 alto',
    summary: 'Piso sellado, esquinas reforzadas, entrada frontal 2b, mirillas y techo cerrado.',
    primaryDefault: 'cobblestone',
    accentDefault: 'obsidian',
    roofDefault: 'cobblestone',
    voxels: buildBoxShell(2, 2, 4, { doorFront: true, slitsY: [2] })
  },
  {
    id: 'skybase7x7',
    name: 'Base Trap / Cofres 7x7x5',
    dimensions: '7x7 · 5 alto',
    summary: 'Base mediana para cofres, pots y defensa de equipo con techo sellado y mirillas.',
    primaryDefault: 'cobblestone',
    accentDefault: 'stone_bricks',
    roofDefault: 'obsidian',
    voxels: buildBoxShell(3, 3, 5, { doorFront: true, slitsY: [3] })
  },
  {
    id: 'fbase9x9',
    name: 'Base HCF 2 Pisos 9x9x6',
    dimensions: '9x9 · 6 alto',
    summary: 'Base grande de facción de 2 plantas con hueco interior, almenas para Archers y techo.',
    primaryDefault: 'stone_bricks',
    accentDefault: 'obsidian',
    roofDefault: 'cobblestone',
    voxels: buildBoxShell(4, 4, 6, { doorFront: true, secondFloorY: 3, battlements: true })
  },
  {
    id: 'archertower',
    name: 'Torre Archer / KOTH 3x3x6',
    dimensions: '3x3 -> 5x5 · 7 alto',
    summary: 'Torre de vigilancia con plataforma 5x5 y almenas para cubrir KOTH con arco.',
    primaryDefault: 'cobblestone',
    accentDefault: 'oak_planks',
    roofDefault: 'cobblestone',
    voxels: buildArcherTower()
  },
  {
    id: 'wall11',
    name: 'Muralla Defensiva 11x4',
    dimensions: '11x2 · 4 alto',
    summary: 'Muralla rápida con pilares y almenas para cerrar entradas de claim o KOTH.',
    primaryDefault: 'cobblestone',
    accentDefault: 'stone_bricks',
    roofDefault: 'cobblestone',
    voxels: buildDefensiveWall()
  }
]

export function parseCustomVoxels (raw: string): { ok: true; voxels: HcfVoxel[] } | { ok: false; error: string } {
  const txt = raw.trim()
  if (!txt) return { ok: false, error: 'Escribe coordenadas o capas primero' }

  if (txt.startsWith('[')) {
    try {
      const parsed = JSON.parse(txt)
      if (!Array.isArray(parsed) || !parsed.length) {
        return { ok: false, error: 'El JSON debe ser un arreglo no vacío de {dx, dy, dz}' }
      }
      const voxels: HcfVoxel[] = []
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue
        const dx = Math.round(Number(item.dx))
        const dy = Math.round(Number(item.dy))
        const dz = Math.round(Number(item.dz))
        if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dz)) continue
        voxels.push({
          dx,
          dy,
          dz,
          block: item.block ? String(item.block).trim() : 'primary'
        })
      }
      if (!voxels.length) return { ok: false, error: 'No se encontraron voxels válidos en el JSON' }
      return { ok: true, voxels: voxels.slice(0, 2400) }
    } catch (e) {
      return { ok: false, error: 'JSON inválido: ' + (e instanceof Error ? e.message : String(e)) }
    }
  }

  // Formato capas ASCII separadas por --- (# = primary, + = accent, = = roof)
  if (txt.includes('#') || txt.includes('---')) {
    const layers = txt.split(/---+/).map(s => s.trim()).filter(Boolean)
    const voxels: HcfVoxel[] = []
    layers.forEach((layer, dy) => {
      const rows = layer.split(/\r?\n/).map(r => r.trim()).filter(Boolean)
      const halfZ = Math.floor(rows.length / 2)
      rows.forEach((row, rIdx) => {
        const halfX = Math.floor(row.length / 2)
        for (let cIdx = 0; cIdx < row.length; cIdx++) {
          const ch = row[cIdx]
          if (ch === '#' || ch === '1' || ch === 'X' || ch === 'x') {
            voxels.push({ dx: cIdx - halfX, dy, dz: rIdx - halfZ, block: 'primary' })
          } else if (ch === '+') {
            voxels.push({ dx: cIdx - halfX, dy, dz: rIdx - halfZ, block: 'accent' })
          } else if (ch === '=') {
            voxels.push({ dx: cIdx - halfX, dy, dz: rIdx - halfZ, block: 'roof' })
          }
        }
      })
    })
    if (!voxels.length) return { ok: false, error: 'No se detectaron caracteres #, + o = en las capas' }
    return { ok: true, voxels: voxels.slice(0, 2400) }
  }

  // Formato líneas: dx dy dz [bloque]
  const voxels: HcfVoxel[] = []
  for (const line of txt.split(/\r?\n/)) {
    const parts = line.trim().split(/[\s,]+/).filter(Boolean)
    if (parts.length < 3) continue
    const dx = Math.round(Number(parts[0]))
    const dy = Math.round(Number(parts[1]))
    const dz = Math.round(Number(parts[2]))
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dz)) continue
    voxels.push({ dx, dy, dz, block: parts[3] || 'primary' })
  }
  if (!voxels.length) {
    return { ok: false, error: 'Formato no reconocido. Usa líneas "dx dy dz [bloque]", capas ASCII (#/+/=) o JSON.' }
  }
  return { ok: true, voxels: voxels.slice(0, 2400) }
}
