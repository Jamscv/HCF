import { useEffect, useRef } from 'react'

export interface Vec3Pos {
  x: number
  y: number
  z: number
}

export interface KothPosInfo {
  x: number
  y: number
  z: number
  capRadius?: number
  name?: string
}

export interface RadarBotItem {
  account: string
  slotIndex: number
  status: string
  profile?: { name?: string } | null
  companion: {
    botPos: Vec3Pos | null
    botYaw: number
    masterPos: Vec3Pos | null
    masterYaw: number | null
    walkTarget: Vec3Pos | null
    attackTarget: string | null
    effectiveHcfClass?: string
    hcfMode?: string
    kothPos?: KothPosInfo | null
    hcfHomePos?: Vec3Pos | null
    campPos?: Vec3Pos | null
  }
}

export interface RadarEntity {
  rid: string
  label: string
  kind: 'player' | 'mob'
  pos: Vec3Pos | null
}

interface FormationRadarProps {
  bots: RadarBotItem[]
  masterName: string
  entities: RadarEntity[]
}

const U_SLOTS = [
  { b: 2.0, s: 0.0 },
  { b: 2.3, s: -1.6 },
  { b: 2.3, s: 1.6 },
  { b: 1.4, s: -2.9 },
  { b: 1.4, s: 2.9 }
]

const CLASS_STYLE: Record<string, { tag: string; color: string }> = {
  diamond: { tag: 'D', color: '#38bdf8' },
  archer: { tag: 'A', color: '#fbbf24' },
  rogue: { tag: 'R', color: '#fb7185' },
  bard: { tag: 'B', color: '#c084fc' }
}

export function FormationRadar ({ bots, masterName, entities }: FormationRadarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr
      canvas.height = h * dpr
    }

    ctx.save()
    ctx.scale(dpr, dpr)

    ctx.fillStyle = '#090507'
    ctx.fillRect(0, 0, w, h)

    const cx = w / 2
    const cy = h / 2
    const scale = 14 // 14px por bloque para mayor vista táctica HCF

    const kothBot = bots.find(b => b.companion.hcfMode === 'koth' && b.companion.kothPos)
    const activeKoth = kothBot?.companion.kothPos || bots.find(b => b.companion.kothPos)?.companion.kothPos || null
    const activeHome = bots.find(b => b.companion.hcfHomePos)?.companion.hcfHomePos || null
    const activeCamp = bots.find(b => b.companion.campPos)?.companion.campPos || null
    const masterBot = bots.find(b => b.companion.masterPos)
    const fallbackBot = bots.find(b => b.companion.botPos)

    const origin: Vec3Pos =
      fallbackBot?.companion.botPos ||
      (kothBot && activeKoth ? { x: activeKoth.x, y: activeKoth.y, z: activeKoth.z } : null) ||
      masterBot?.companion.masterPos ||
      activeHome ||
      activeCamp ||
      { x: 0, y: 64, z: 0 }
    const masterYaw = masterBot?.companion.masterYaw ?? 0

    // Rejilla de 1 bloque y anillos de distancia
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.08)'
    ctx.lineWidth = 1
    const cols = Math.ceil(w / scale)
    const rows = Math.ceil(h / scale)
    for (let i = -cols; i <= cols; i++) {
      const gx = cx + i * scale
      ctx.beginPath()
      ctx.moveTo(gx, 0)
      ctx.lineTo(gx, h)
      ctx.stroke()
    }
    for (let j = -rows; j <= rows; j++) {
      const gy = cy + j * scale
      ctx.beginPath()
      ctx.moveTo(0, gy)
      ctx.lineTo(w, gy)
      ctx.stroke()
    }

    for (const radiusBlocks of [5, 12, 20]) {
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.16)'
      ctx.setLineDash([4, 4])
      ctx.beginPath()
      ctx.arc(cx, cy, radiusBlocks * scale, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#a18b91'
      ctx.font = '11px "JetBrains Mono", monospace'
      ctx.fillText(radiusBlocks + 'b', cx + radiusBlocks * scale + 4, cy - 4)
    }

    const toScreen = (p: Vec3Pos) => ({
      sx: cx + (p.x - origin.x) * scale,
      sy: cy + (p.z - origin.z) * scale
    })

    // Zona KOTH (anillo dorado)
    if (activeKoth && (Math.abs(activeKoth.x) > 0.1 || Math.abs(activeKoth.z) > 0.1 || kothBot)) {
      const kp = toScreen({ x: activeKoth.x, y: activeKoth.y, z: activeKoth.z })
      const capR = Math.max(2, activeKoth.capRadius || 5) * scale
      ctx.fillStyle = 'rgba(251, 191, 36, 0.08)'
      ctx.beginPath()
      ctx.arc(kp.sx, kp.sy, capR, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 1.8
      ctx.setLineDash([6, 4])
      ctx.beginPath()
      ctx.arc(kp.sx, kp.sy, capR, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.moveTo(kp.sx - 6, kp.sy)
      ctx.lineTo(kp.sx + 6, kp.sy)
      ctx.moveTo(kp.sx, kp.sy - 6)
      ctx.lineTo(kp.sx, kp.sy + 6)
      ctx.stroke()
      ctx.fillStyle = '#fde68a'
      ctx.font = '700 11px "JetBrains Mono", monospace'
      ctx.fillText(`${activeKoth.name || 'KOTH'} (${Math.round(activeKoth.x)}, ${Math.round(activeKoth.z)})`, kp.sx + 10, kp.sy - 8)
    }

    // Marcador /f home (Base)
    if (activeHome) {
      const hp = toScreen(activeHome)
      ctx.strokeStyle = '#34d399'
      ctx.lineWidth = 2
      ctx.strokeRect(hp.sx - 7, hp.sy - 7, 14, 14)
      ctx.fillStyle = '#6ee7b7'
      ctx.font = '600 10px "JetBrains Mono", monospace'
      ctx.fillText('BASE /f home', hp.sx + 10, hp.sy + 4)
    }

    // Marcador punto de camp
    if (activeCamp) {
      const cp = toScreen(activeCamp)
      ctx.strokeStyle = '#c084fc'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.arc(cp.sx, cp.sy, 7, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#e9d5ff'
      ctx.font = '600 10px "JetBrains Mono", monospace'
      ctx.fillText('CAMP', cp.sx + 10, cp.sy + 4)
    }

    // Amo y formacion U si esta visible
    if (masterBot?.companion.masterPos) {
      const mp = masterBot.companion.masterPos
      const yawRad = masterYaw * Math.PI / 180
      const fx = -Math.sin(yawRad)
      const fz = Math.cos(yawRad)
      const rx = -fz
      const rz = fx

      U_SLOTS.forEach((slot, idx) => {
        const tx = mp.x - fx * slot.b + rx * slot.s
        const tz = mp.z - fz * slot.b + rz * slot.s
        const { sx, sy } = toScreen({ x: tx, y: mp.y, z: tz })
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(sx, sy, 6, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = '#fca5a5'
        ctx.font = '9px "JetBrains Mono", monospace'
        ctx.fillText('#' + (idx + 1), sx - 5, sy + 3)
      })

      const { sx, sy } = toScreen(mp)
      ctx.fillStyle = '#22c55e'
      ctx.beginPath()
      ctx.arc(sx, sy, 6.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#86efac'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx + fx * 20, sy + fz * 20)
      ctx.stroke()
      ctx.fillStyle = '#e2e8f0'
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif'
      ctx.fillText(masterName || 'Lider', sx + 10, sy - 6)
    }

    // Entidades cercanas
    entities.forEach((ent) => {
      if (!ent.pos) return
      const { sx, sy } = toScreen(ent.pos)
      if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) return
      ctx.fillStyle = ent.kind === 'player' ? '#f59e0b' : '#ef4444'
      ctx.beginPath()
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#cbd5e1'
      ctx.font = '10px "JetBrains Mono", monospace'
      ctx.fillText(ent.label.slice(0, 14), sx + 7, sy + 3)
    })

    // Bots conectados con color de clase HCF
    bots.forEach((b) => {
      const bp = b.companion.botPos
      if (!bp) return
      const { sx, sy } = toScreen(bp)
      const clsKey = (b.companion.effectiveHcfClass || 'diamond').toLowerCase()
      const clsInfo = CLASS_STYLE[clsKey] || CLASS_STYLE.diamond

      if (b.companion.walkTarget) {
        const wt = toScreen(b.companion.walkTarget)
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(wt.sx, wt.sy)
        ctx.stroke()
      }

      const bYaw = (b.companion.botYaw || 0) * Math.PI / 180
      ctx.fillStyle = b.status === 'error' ? '#ef4444' : clsInfo.color
      ctx.beginPath()
      ctx.arc(sx, sy, 6.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#f8fafc'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx - Math.sin(bYaw) * 14, sy + Math.cos(bYaw) * 14)
      ctx.stroke()

      ctx.fillStyle = '#f8fafc'
      ctx.font = '600 11px "JetBrains Mono", monospace'
      ctx.fillText(`[${clsInfo.tag}] ${b.account}`, sx + 9, sy + 4)
    })

    if (!masterBot?.companion.masterPos && !fallbackBot?.companion.botPos && !activeKoth) {
      ctx.fillStyle = '#64748b'
      ctx.font = '13px "Plus Jakarta Sans", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('Conecta al menos un bot para visualizar posiciones y zonas HCF/KOTH en vivo', cx, cy - 12)
    }

    ctx.restore()
  }, [bots, masterName, entities])

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-[460px] rounded-xl border border-white/[0.08] block"
    />
  )
}
