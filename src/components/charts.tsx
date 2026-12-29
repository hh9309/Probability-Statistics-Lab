import React, { useState } from 'react'
import { fmt } from '../lib/stats'

export const PALETTE = ['#2563eb', '#0d9488', '#7c3aed', '#e11d48', '#d97706', '#0891b2', '#16a34a']

export function Legend({ items }: { items: { name: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
      {items.map((it, i) => (
        <span key={i} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 rounded" style={{
            background: it.dashed ? `repeating-linear-gradient(90deg,${it.color} 0 4px,transparent 4px 7px)` : it.color,
            height: it.dashed ? 2 : 3,
          }} />
          {it.name}
        </span>
      ))}
    </div>
  )
}

export interface CurveSeries {
  name: string
  color: string
  points: [number, number][]
  dashed?: boolean
  area?: boolean
  fillOpacity?: number
  strokeWidth?: number
}

export interface CurveOptions {
  width?: number
  height?: number
  xDomain?: [number, number]
  yDomain?: [number, number]
  xLabel?: string
  yLabel?: string
  bands?: { x0: number; x1: number; color?: string; opacity?: number }[]
  vLines?: { x: number; label?: string; color?: string; dashed?: boolean }[]
  hLines?: { y: number; label?: string; color?: string; dashed?: boolean }[]
  markers?: { x: number; y: number; color?: string; label?: string; r?: number }[]
  zeroLine?: boolean
  bars?: { x: number; y: number; width?: number; color: string; opacity?: number }[]
  showGrid?: boolean
  formatX?: (v: number) => string
  formatY?: (v: number) => string
}

/** 通用折线 / 面积 / 柱状 / 区间带 SVG 图表 */
export function CurveChart({ series, options = {} }: { series: CurveSeries[]; options?: CurveOptions }) {
  const W = options.width ?? 720
  const H = options.height ?? 290
  const pad = { l: 50, r: 18, t: 18, b: 36 }
  const iw = W - pad.l - pad.r
  const ih = H - pad.t - pad.b
  const allPts = series.flatMap(s => s.points).concat((options.bars ?? []).map(b => [b.x, b.y] as [number, number]))
  const xs = allPts.map(p => p[0])
  const ys = allPts.map(p => p[1])
  let xmin = options.xDomain?.[0] ?? (xs.length ? Math.min(...xs) : 0)
  let xmax = options.xDomain?.[1] ?? (xs.length ? Math.max(...xs) : 1)
  if (xmax === xmin) xmax = xmin + 1
  const yRawMin = options.yDomain?.[0] ?? (ys.length ? Math.min(0, ...ys) : 0)
  const yRawMax = options.yDomain?.[1] ?? (ys.length ? Math.max(...ys) * 1.12 : 1)
  const ymin = yRawMin
  const ymax = yRawMax === ymin ? ymin + 1 : yRawMax

  const sx = (x: number) => pad.l + ((x - xmin) / (xmax - xmin)) * iw
  const sy = (y: number) => pad.t + ih - ((y - ymin) / (ymax - ymin)) * ih
  const fx = options.formatX ?? ((v: number) => fmt(v, Math.abs(v) < 10 ? 1 : 0))
  const fy = options.formatY ?? ((v: number) => fmt(v, Math.abs(v) < 10 ? 2 : 1))
  const xTicks = Array.from({ length: 6 }, (_, i) => xmin + (i / 5) * (xmax - xmin))
  const yTicks = Array.from({ length: 5 }, (_, i) => ymin + (i / 4) * (ymax - ymin))
  const [hover, setHover] = useState<number | null>(null)

  const pathOf = (pts: [number, number][]) => pts.length
    ? pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join(' ')
    : ''

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" onMouseLeave={() => setHover(null)}
        onMouseMove={e => {
          const rect = e.currentTarget.getBoundingClientRect()
          const xPx = ((e.clientX - rect.left) / rect.width) * W
          setHover(Math.max(pad.l, Math.min(W - pad.r, xPx)))
        }}>
        {/* 网格 */}
        {options.showGrid !== false && (
          <g>
            {yTicks.map((t, i) => <line key={`y${i}`} x1={pad.l} y1={sy(t)} x2={W - pad.r} y2={sy(t)} stroke="#eef2f7" strokeWidth={1} />)}
            {xTicks.map((t, i) => <line key={`x${i}`} x1={sx(t)} y1={pad.t} x2={sx(t)} y2={pad.t + ih} stroke="#f1f5f9" strokeWidth={1} />)}
          </g>
        )}
        {/* 阴影区间 */}
        {(options.bands ?? []).map((b, i) => (
          <rect key={`b${i}`} x={sx(Math.max(xmin, b.x0))} y={pad.t}
            width={Math.max(0, sx(Math.min(xmax, b.x1)) - sx(Math.max(xmin, b.x0)))}
            height={ih} fill={b.color ?? '#3b82f6'} opacity={b.opacity ?? 0.08} />
        ))}
        {/* 零线 / 参考线 */}
        {options.zeroLine && ymin < 0 && ymax > 0 && (
          <line x1={pad.l} y1={sy(0)} x2={W - pad.r} y2={sy(0)} stroke="#94a3b8" strokeWidth={1} strokeDasharray="4 3" />
        )}
        {(options.hLines ?? []).map((l, i) => (
          <g key={`h${i}`}>
            <line x1={pad.l} y1={sy(l.y)} x2={W - pad.r} y2={sy(l.y)} stroke={l.color ?? '#94a3b8'} strokeWidth={1} strokeDasharray={l.dashed === false ? undefined : '4 3'} />
            {l.label && <text x={W - pad.r - 2} y={sy(l.y) - 4} textAnchor="end" fontSize={9.5} fill={l.color ?? '#64748b'}>{l.label}</text>}
          </g>
        ))}
        {(options.vLines ?? []).map((l, i) => (
          <g key={`v${i}`}>
            <line x1={sx(l.x)} y1={pad.t} x2={sx(l.x)} y2={pad.t + ih} stroke={l.color ?? '#94a3b8'} strokeWidth={1} strokeDasharray={l.dashed === false ? undefined : '4 3'} />
            {l.label && <text x={sx(l.x) + 3} y={pad.t + 11} fontSize={9.5} fill={l.color ?? '#64748b'}>{l.label}</text>}
          </g>
        ))}
        {/* 柱状 */}
        {(options.bars ?? []).map((b, i) => {
          const bw = b.width ?? Math.max(2, (iw / Math.max(1, (options.bars?.length ?? 1))) * 0.72)
          const y0 = sy(Math.max(ymin, 0)), y1 = sy(Math.min(ymax, b.y))
          return <rect key={`bar${i}`} x={sx(b.x) - bw / 2} y={Math.min(y0, y1)} width={bw}
            height={Math.max(0, Math.abs(y1 - y0))} rx={2} fill={b.color} opacity={b.opacity ?? 0.8} />
        })}
        {/* 曲线 */}
        {series.map((s, i) => {
          const d = pathOf(s.points)
          if (!d) return null
          const areaD = `${d} L${sx(s.points[s.points.length - 1][0]).toFixed(1)},${sy(Math.max(ymin, 0)).toFixed(1)} L${sx(s.points[0][0]).toFixed(1)},${sy(Math.max(ymin, 0)).toFixed(1)} Z`
          return (
            <g key={`s${i}`}>
              {s.area && <path d={areaD} fill={s.color} opacity={s.fillOpacity ?? 0.12} />}
              <path d={d} fill="none" stroke={s.color} strokeWidth={s.strokeWidth ?? 2.1}
                strokeDasharray={s.dashed ? '5 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />
            </g>
          )
        })}
        {/* 标记点 */}
        {(options.markers ?? []).map((m, i) => (
          <g key={`m${i}`}>
            <circle cx={sx(m.x)} cy={sy(m.y)} r={m.r ?? 3.5} fill={m.color ?? '#e11d48'} stroke="#fff" strokeWidth={1.5} />
            {m.label && <text x={sx(m.x) + 7} y={sy(m.y) - 6} fontSize={10} fill={m.color ?? '#e11d48'} fontWeight={600}>{m.label}</text>}
          </g>
        ))}
        {/* 悬停十字线 */}
        {hover !== null && (
          <line x1={hover} y1={pad.t} x2={hover} y2={pad.t + ih} stroke="#64748b" strokeWidth={0.8} strokeDasharray="3 3" opacity={0.55} />
        )}
        {/* 坐标轴 */}
        <line x1={pad.l} y1={pad.t + ih} x2={W - pad.r} y2={pad.t + ih} stroke="#cbd5e1" strokeWidth={1.1} />
        <line x1={pad.l} y1={pad.t} x2={pad.l} y2={pad.t + ih} stroke="#cbd5e1" strokeWidth={1.1} />
        {yTicks.map((t, i) => <text key={`yt${i}`} x={pad.l - 8} y={sy(t) + 3.5} textAnchor="end" fontSize={10} fill="#94a3b8" className="font-mono">{fy(t)}</text>)}
        {xTicks.map((t, i) => <text key={`xt${i}`} x={sx(t)} y={pad.t + ih + 16} textAnchor="middle" fontSize={10} fill="#94a3b8" className="font-mono">{fx(t)}</text>)}
        {options.xLabel && <text x={pad.l + iw / 2} y={H - 3} textAnchor="middle" fontSize={10.5} fill="#64748b">{options.xLabel}</text>}
        {options.yLabel && <text x={12} y={pad.t + ih / 2} textAnchor="middle" fontSize={10.5} fill="#64748b" transform={`rotate(-90, 12, ${pad.t + ih / 2})`}>{options.yLabel}</text>}
      </svg>
      {hover !== null && series.some(s => s.points.length) && (
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 px-2 text-[10.5px] font-mono text-slate-500">
          <span>x ≈ {fx(xmin + ((hover - pad.l) / iw) * (xmax - xmin))}</span>
          {series.map((s, i) => {
            if (!s.points.length) return null
            const x = xmin + ((hover - pad.l) / iw) * (xmax - xmin)
            let best = s.points[0]
            for (const p of s.points) if (Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p
            return <span key={i} style={{ color: s.color }}>{s.name}: {fy(best[1])}</span>
          })}
        </div>
      )}
    </div>
  )
}

/** 散点图 + 回归线 */
export function ScatterChart({
  points, xDomain, yDomain, color = '#2563eb', line, xLabel = 'X', yLabel = 'Y',
  width = 520, height = 280, ellipse = false,
}: {
  points: [number, number][]
  xDomain: [number, number]
  yDomain: [number, number]
  color?: string
  line?: { slope: number; intercept: number; color?: string }
  xLabel?: string
  yLabel?: string
  width?: number
  height?: number
  ellipse?: boolean
}) {
  const pad = { l: 44, r: 16, t: 16, b: 34 }
  const iw = width - pad.l - pad.r, ih = height - pad.t - pad.b
  const sx = (x: number) => pad.l + ((x - xDomain[0]) / (xDomain[1] - xDomain[0] || 1)) * iw
  const sy = (y: number) => pad.t + ih - ((y - yDomain[0]) / (yDomain[1] - yDomain[0] || 1)) * ih
  const xt = Array.from({ length: 5 }, (_, i) => xDomain[0] + (i / 4) * (xDomain[1] - xDomain[0]))
  const yt = Array.from({ length: 5 }, (_, i) => yDomain[0] + (i / 4) * (yDomain[1] - yDomain[0]))
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
      <rect x={pad.l} y={pad.t} width={iw} height={ih} fill="#f8fafc" rx={4} />
      {yt.map((t, i) => <line key={`y${i}`} x1={pad.l} y1={sy(t)} x2={width - pad.r} y2={sy(t)} stroke="#e2e8f0" />)}
      {xt.map((t, i) => <line key={`x${i}`} x1={sx(t)} y1={pad.t} x2={sx(t)} y2={pad.t + ih} stroke="#e2e8f0" />)}
      {ellipse && (
        <ellipse cx={sx((xDomain[0] + xDomain[1]) / 2)} cy={sy((yDomain[0] + yDomain[1]) / 2)}
          rx={iw * 0.28} ry={ih * 0.28} fill={color} opacity={0.07} stroke={color} strokeOpacity={0.28} strokeDasharray="4 3" />
      )}
      {line && (
        <line x1={sx(xDomain[0])} y1={sy(line.slope * xDomain[0] + line.intercept)}
          x2={sx(xDomain[1])} y2={sy(line.slope * xDomain[1] + line.intercept)}
          stroke={line.color ?? '#e11d48'} strokeWidth={2} strokeDasharray="6 3" />
      )}
      {points.map((p, i) => (
        <circle key={i} cx={sx(p[0])} cy={sy(p[1])} r={3.4} fill={color} opacity={0.72} stroke="#fff" strokeWidth={0.6} />
      ))}
      <line x1={pad.l} y1={pad.t + ih} x2={width - pad.r} y2={pad.t + ih} stroke="#cbd5e1" />
      <line x1={pad.l} y1={pad.t} x2={pad.l} y2={pad.t + ih} stroke="#cbd5e1" />
      {xt.map((t, i) => <text key={`xt${i}`} x={sx(t)} y={pad.t + ih + 15} textAnchor="middle" fontSize={9.5} fill="#94a3b8" className="font-mono">{fmt(t, 1)}</text>)}
      {yt.map((t, i) => <text key={`yt${i}`} x={pad.l - 6} y={sy(t) + 3} textAnchor="end" fontSize={9.5} fill="#94a3b8" className="font-mono">{fmt(t, 1)}</text>)}
      <text x={pad.l + iw / 2} y={height - 3} textAnchor="middle" fontSize={10} fill="#64748b">{xLabel}</text>
      <text x={12} y={pad.t + ih / 2} textAnchor="middle" fontSize={10} fill="#64748b" transform={`rotate(-90, 12, ${pad.t + ih / 2})`}>{yLabel}</text>
    </svg>
  )
}

/** 韦恩图（事件关系可视化） */
export function VennDiagram({
  pa, pb, pab, labelA = 'A', labelB = 'B',
}: { pa: number; pb: number; pab: number; labelA?: string; labelB?: string }) {
  const union = pa + pb - pab
  return (
    <svg viewBox="0 0 420 240" className="w-full h-auto max-w-[440px] mx-auto select-none">
      <rect x="10" y="10" width="400" height="220" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
      <text x="24" y="30" fontSize="10.5" fill="#94a3b8" className="font-mono">Ω : P(Ω) = 1</text>
      <circle cx="165" cy="128" r="78" fill="#2563eb" opacity={0.16} stroke="#2563eb" strokeWidth={1.5} />
      <circle cx="255" cy="128" r="78" fill="#0d9488" opacity={0.16} stroke="#0d9488" strokeWidth={1.5} />
      <text x="128" y="118" textAnchor="middle" fontSize="13" fontWeight={700} fill="#1d4ed8">{labelA}</text>
      <text x="128" y="136" textAnchor="middle" fontSize="11" className="font-mono" fill="#1d4ed8">P(A)={fmt(pa, 2)}</text>
      <text x="292" y="118" textAnchor="middle" fontSize="13" fontWeight={700} fill="#0f766e">{labelB}</text>
      <text x="292" y="136" textAnchor="middle" fontSize="11" className="font-mono" fill="#0f766e">P(B)={fmt(pb, 2)}</text>
      <text x="210" y="127" textAnchor="middle" fontSize="10.5" fontWeight={700} className="font-mono" fill="#475569">A∩B</text>
      <text x="210" y="143" textAnchor="middle" fontSize="11" className="font-mono" fill="#1e293b">{fmt(pab, 2)}</text>
      <text x="210" y="218" textAnchor="middle" fontSize="10.5" className="font-mono" fill="#64748b">
        P(A∪B) = {fmt(union, 3)}   |   P(Ā∩B̄) = {fmt(1 - union, 3)}
      </text>
    </svg>
  )
}

/** 概率树 / 全概率公式结构图 */
export function ProbTree({
  prior, likA, likNotA, labelA = 'A', labelB = 'B',
}: { prior: number; likA: number; likNotA: number; labelA?: string; labelB?: string }) {
  const W = 560, H = 250
  const x0 = 40, x1 = 230, x2 = 440
  const y0 = 125, yA = 62, yN = 188, yB1 = 32, yB2 = 92, yB3 = 158, yB4 = 218
  const postA = (prior * likA) / (prior * likA + (1 - prior) * likNotA || 1)
  const joint = [prior * likA, prior * (1 - likA), (1 - prior) * likNotA, (1 - prior) * (1 - likNotA)]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none">
      <rect x="4" y="4" width={W - 8} height={H - 8} rx="8" fill="#f8fafc" stroke="#e2e8f0" />
      <circle cx={x0} cy={y0} r="5" fill="#1e293b" />
      <text x={x0 - 2} y={y0 - 12} fontSize="11" fontWeight={600} fill="#334155">Ω</text>
      {/* 第一层 */}
      <path d={`M${x0},${y0} Q${(x0+x1)/2},${y0} ${x1},${yA}`} fill="none" stroke="#2563eb" strokeWidth={2} />
      <path d={`M${x0},${y0} Q${(x0+x1)/2},${y0} ${x1},${yN}`} fill="none" stroke="#94a3b8" strokeWidth={2} />
      <text x="120" y={y0 - 22} fontSize="10.5" className="font-mono" fill="#1d4ed8">P({labelA}) = {fmt(prior, 2)}</text>
      <text x="120" y={y0 + 28} fontSize="10.5" className="font-mono" fill="#64748b">P({labelA}̄) = {fmt(1 - prior, 2)}</text>
      <circle cx={x1} cy={yA} r="4.5" fill="#2563eb" />
      <circle cx={x1} cy={yN} r="4.5" fill="#64748b" />
      <text x={x1 + 8} y={yA + 4} fontSize="11" fontWeight={600} fill="#1d4ed8">{labelA}</text>
      <text x={x1 + 8} y={yN + 4} fontSize="11" fontWeight={600} fill="#475569">{labelA}̄</text>
      {/* 第二层 */}
      <path d={`M${x1},${yA} Q${(x1+x2)/2},${yA} ${x2},${yB1}`} fill="none" stroke="#2563eb" strokeWidth={1.7} />
      <path d={`M${x1},${yA} Q${(x1+x2)/2},${yA} ${x2},${yB2}`} fill="none" stroke="#93c5fd" strokeWidth={1.7} />
      <path d={`M${x1},${yN} Q${(x1+x2)/2},${yN} ${x2},${yB3}`} fill="none" stroke="#5eead4" strokeWidth={1.7} />
      <path d={`M${x1},${yN} Q${(x1+x2)/2},${yN} ${x2},${yB4}`} fill="none" stroke="#cbd5e1" strokeWidth={1.7} />
      <text x="315" y="34" fontSize="10" className="font-mono" fill="#1d4ed8">P({labelB}|{labelA}) = {fmt(likA, 2)}</text>
      <text x="315" y="88" fontSize="10" className="font-mono" fill="#64748b">P({labelB}̄|{labelA}) = {fmt(1 - likA, 2)}</text>
      <text x="315" y="152" fontSize="10" className="font-mono" fill="#0f766e">P({labelB}|{labelA}̄) = {fmt(likNotA, 2)}</text>
      <text x="315" y="212" fontSize="10" className="font-mono" fill="#64748b">P({labelB}̄|{labelA}̄) = {fmt(1 - likNotA, 2)}</text>
      <text x={x2 + 6} y={yB1 + 3} fontSize="10" className="font-mono" fill="#1d4ed8">{fmt(joint[0], 3)}</text>
      <text x={x2 + 6} y={yB2 + 3} fontSize="10" className="font-mono" fill="#64748b">{fmt(joint[1], 3)}</text>
      <text x={x2 + 6} y={yB3 + 3} fontSize="10" className="font-mono" fill="#0f766e">{fmt(joint[2], 3)}</text>
      <text x={x2 + 6} y={yB4 + 3} fontSize="10" className="font-mono" fill="#64748b">{fmt(joint[3], 3)}</text>
      <text x={W / 2} y={H - 3} textAnchor="middle" fontSize="10" fill="#475569">
        后验 P({labelA}|{labelB}) = {fmt(postA, 4)}   （贝叶斯公式）
      </text>
    </svg>
  )
}

/** 矩阵热力图 */
export function Heatmap({
  rows, cols, matrix, width = 560, height = 240, color = '#2563eb',
}: {
  rows: string[]
  cols: string[]
  matrix: number[][]
  width?: number
  height?: number
  color?: string
}) {
  const pad = { l: 60, r: 16, t: 22, b: 28 }
  const cw = (width - pad.l - pad.r) / cols.length
  const ch = (height - pad.t - pad.b) / rows.length
  const max = Math.max(1e-9, ...matrix.flat())
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
      {cols.map((c, j) => <text key={`c${j}`} x={pad.l + (j + 0.5) * cw} y={pad.t - 6} textAnchor="middle" fontSize="10" fill="#64748b" className="font-mono">{c}</text>)}
      {rows.map((r, i) => (
        <g key={`r${i}`}>
          <text x={pad.l - 8} y={pad.t + (i + 0.5) * ch + 4} textAnchor="end" fontSize="10" fill="#64748b" className="font-mono">{r}</text>
          {cols.map((_, j) => {
            const v = matrix[i]?.[j] ?? 0
            const t = Math.sqrt(v / max)
            return (
              <g key={`c${j}`}>
                <rect x={pad.l + j * cw + 1} y={pad.t + i * ch + 1} width={cw - 2} height={ch - 2}
                  rx={3} fill={color} opacity={0.06 + 0.78 * t} />
                <text x={pad.l + (j + 0.5) * cw} y={pad.t + (i + 0.5) * ch + 3.5} textAnchor="middle"
                  fontSize="9.5" className="font-mono" fill={t > 0.55 ? '#fff' : '#334155'}>{fmt(v, 2)}</text>
              </g>
            )
          })}
        </g>
      ))}
    </svg>
  )
}

/** 五维能力雷达图 */
export function RadarChart({
  axes, series, size = 300,
}: {
  axes: string[]
  series: { name: string; color: string; values: number[] }[]
  size?: number
}) {
  const cx = size / 2, cy = size / 2 + 4, R = size * 0.34
  const n = axes.length
  const pt = (i: number, r: number) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  }
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-auto max-w-[340px] mx-auto select-none">
      {[0.25, 0.5, 0.75, 1].map((f, k) => (
        <polygon key={k} points={axes.map((_, i) => pt(i, R * f).join(',')).join(' ')}
          fill="none" stroke="#e2e8f0" strokeWidth={1} />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, R)
        const [lx, ly] = pt(i, R + 22)
        return (
          <g key={a}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="#e2e8f0" />
            <text x={lx} y={ly + 3} textAnchor="middle" fontSize="10" fill="#64748b">{a}</text>
          </g>
        )
      })}
      {series.map((s, k) => (
        <g key={s.name}>
          <polygon points={s.values.map((v, i) => pt(i, R * Math.max(0, Math.min(1, v))).join(',')).join(' ')}
            fill={s.color} fillOpacity={0.14} stroke={s.color} strokeWidth={2} />
          {s.values.map((v, i) => {
            const [x, y] = pt(i, R * Math.max(0, Math.min(1, v)))
            return <circle key={i} cx={x} cy={y} r={2.8} fill={s.color} />
          })}
        </g>
      ))}
    </svg>
  )
}

/** 置信区间覆盖图 */
export function IntervalChart({
  intervals, trueValue, ciColor = '#2563eb', width = 680, height = 210, xDomain,
}: {
  intervals: { lo: number; hi: number; center?: number; covered?: boolean; label?: string }[]
  trueValue: number
  ciColor?: string
  width?: number
  height?: number
  xDomain?: [number, number]
}) {
  const pad = { l: 42, r: 18, t: 16, b: 30 }
  const iw = width - pad.l - pad.r, ih = height - pad.t - pad.b
  const los = intervals.map(i => i.lo), his = intervals.map(i => i.hi)
  const xmin = xDomain?.[0] ?? Math.min(trueValue, ...los) - 0.5
  const xmax = xDomain?.[1] ?? Math.max(trueValue, ...his) + 0.5
  const sx = (x: number) => pad.l + ((x - xmin) / (xmax - xmin || 1)) * iw
  const rowH = ih / Math.max(1, intervals.length)
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
      {Array.from({ length: 5 }, (_, i) => {
        const t = xmin + (i / 4) * (xmax - xmin)
        return <g key={i}>
          <line x1={sx(t)} y1={pad.t} x2={sx(t)} y2={pad.t + ih} stroke="#f1f5f9" />
          <text x={sx(t)} y={pad.t + ih + 16} textAnchor="middle" fontSize={9.5} fill="#94a3b8" className="font-mono">{fmt(t, 1)}</text>
        </g>
      })}
      {/* 真值线 */}
      <line x1={sx(trueValue)} y1={pad.t - 4} x2={sx(trueValue)} y2={pad.t + ih} stroke="#e11d48" strokeWidth={1.6} strokeDasharray="5 3" />
      <text x={sx(trueValue) + 4} y={pad.t + 9} fontSize={9.5} fill="#e11d48" fontWeight={600}>μ = {fmt(trueValue, 2)}</text>
      {intervals.map((it, i) => {
        const y = pad.t + (i + 0.5) * rowH
        const c = it.covered === false ? '#e11d48' : ciColor
        return (
          <g key={i}>
            <line x1={sx(it.lo)} y1={y} x2={sx(it.hi)} y2={y} stroke={c} strokeWidth={2.3} strokeLinecap="round" />
            <line x1={sx(it.lo)} y1={y - 4} x2={sx(it.lo)} y2={y + 4} stroke={c} strokeWidth={1.6} />
            <line x1={sx(it.hi)} y1={y - 4} x2={sx(it.hi)} y2={y + 4} stroke={c} strokeWidth={1.6} />
            <circle cx={sx(it.center ?? (it.lo + it.hi) / 2)} cy={y} r={2.6} fill="#fff" stroke={c} strokeWidth={1.6} />
            {it.label && <text x={pad.l - 6} y={y + 3} textAnchor="end" fontSize={9} fill="#94a3b8" className="font-mono">{it.label}</text>}
          </g>
        )
      })}
    </svg>
  )
}

/** 单因素敏感性龙卷风图 */
export function TornadoChart({
  items, width = 560,
}: { items: { name: string; low: number; high: number }[]; width?: number }) {
  const max = Math.max(1, ...items.flatMap(i => [Math.abs(i.low), Math.abs(i.high)]))
  const H = 36 + items.length * 38
  const cx = width / 2, half = width * 0.36
  return (
    <svg viewBox={`0 0 ${width} ${H}`} className="w-full h-auto select-none">
      <line x1={cx} y1={16} x2={cx} y2={H - 12} stroke="#cbd5e1" strokeDasharray="4 3" />
      <text x={cx} y={11} textAnchor="middle" fontSize="9.5" fill="#94a3b8">基准 0</text>
      {items.map((it, i) => {
        const y = 30 + i * 38
        const lw = (Math.abs(it.low) / max) * half
        const rw = (Math.abs(it.high) / max) * half
        return (
          <g key={it.name}>
            <text x={cx} y={y - 5} textAnchor="middle" fontSize="10" fill="#475569" fontWeight={500}>{it.name}</text>
            <rect x={cx - lw} y={y} width={lw} height={17} rx={3} fill="#0d9488" opacity={0.78} />
            <rect x={cx} y={y} width={rw} height={17} rx={3} fill="#2563eb" opacity={0.82} />
            <text x={cx - lw - 4} y={y + 12} textAnchor="end" fontSize="9" className="font-mono" fill="#0f766e">{fmt(it.low, 1)}</text>
            <text x={cx + rw + 4} y={y + 12} fontSize="9" className="font-mono" fill="#1d4ed8">+{fmt(it.high, 1)}</text>
          </g>
        )
      })}
    </svg>
  )
}
