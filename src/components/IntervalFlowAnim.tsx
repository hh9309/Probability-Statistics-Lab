import React, { useEffect, useMemo, useState } from 'react'

/* ============================================================
 * 区间估计流程演示动画（自动循环，6 个步骤）
 * ① 总体与真值 μ → ② 随机抽样 → ③ 计算统计量 X̄
 *   → ④ 构造置信区间 → ⑤ 覆盖判定 → ⑥ 重复抽样收敛
 * ============================================================ */

const PHASES = [
  { label: '① 总体分布与真值 μ', dur: 1500 },
  { label: '② 随机抽样 X₁ … Xₙ', dur: 1500 },
  { label: '③ 计算样本均值 X̄', dur: 1400 },
  { label: '④ 构造置信区间', dur: 1700 },
  { label: '⑤ 覆盖判定', dur: 1600 },
  { label: '⑥ 重复抽样 · 覆盖率收敛', dur: 3200 },
]

const MU = 5
const SAMPLE = [3.8, 5.9, 4.2, 6.3, 5.1, 3.4, 5.6, 4.6]
const XBAR = SAMPLE.reduce((a, b) => a + b, 0) / SAMPLE.length // 4.86
const E = 1.39 // 误差限 ≈ z_{α/2}·σ/√n
const LO = XBAR - E
const HI = XBAR + E

// 重复抽样 12 条区间（11 条覆盖真值，1 条未覆盖）
const ROWS = [4.9, 5.3, 4.4, 5.8, 4.1, 5.6, 4.7, 5.1, 3.2, 5.0, 4.3, 5.4].map(xbar => ({
  xbar,
  lo: xbar - E,
  hi: xbar + E,
  covered: xbar - E <= MU && MU <= xbar + E,
}))

const X = (v: number) => 26 + v * 27.4 // 值域 0..10 → 像素 26..300

export default function IntervalFlowAnim() {
  const [phase, setPhase] = useState(0)

  useEffect(() => {
    const id = setTimeout(() => setPhase(p => (p + 1) % PHASES.length), PHASES[phase].dur)
    return () => clearTimeout(id)
  }, [phase])

  const curve = useMemo(() => {
    const sigma = 1.6
    const peak = 1 / (sigma * Math.sqrt(2 * Math.PI))
    const pts: string[] = []
    for (let v = 0; v <= 10.001; v += 0.2) {
      const d = Math.exp(-((v - MU) ** 2) / (2 * sigma * sigma)) / (sigma * Math.sqrt(2 * Math.PI))
      const y = 90 - (d / peak) * 60
      pts.push(`${X(v).toFixed(1)},${y.toFixed(1)}`)
    }
    return 'M' + pts.join(' L')
  }, [])

  const p = phase
  const coveredRows = ROWS.filter(r => r.covered).length
  const runningRate = p === 5 ? Math.round((coveredRows / ROWS.length) * 1000) / 10 : 0

  return (
    <div>
      {/* 步骤标签 + 进度点 */}
      <div className="flex items-center justify-between gap-2">
        <span key={phase} className="fade-in text-[11px] font-semibold text-blue-700">{PHASES[phase].label}</span>
        <div className="flex items-center gap-1">
          {PHASES.map((_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${
              i === phase ? 'w-4 bg-blue-600' : i < phase ? 'w-1.5 bg-blue-300' : 'w-1.5 bg-slate-200'
            }`} />
          ))}
        </div>
      </div>

      <svg viewBox="0 0 320 216" className="mt-1.5 w-full select-none">
        {/* 总体分布曲线 */}
        <path d={curve} fill="#2563eb" fillOpacity={p === 0 ? 0.14 : 0.05} stroke="#2563eb"
          strokeWidth={1.6} strokeOpacity={p === 0 ? 0.9 : 0.3}
          style={{ transition: 'all .55s ease' }} />
        <text x={X(MU)} y={20} textAnchor="middle" fontSize="9.5" fill="#64748b">总体 N(μ, σ²)</text>

        {/* 真值 μ 竖线 */}
        <line x1={X(MU)} y1={24} x2={X(MU)} y2={p === 5 ? 198 : 112} stroke="#e11d48"
          strokeWidth={1.4} strokeDasharray="4 3" style={{ transition: 'all .55s ease' }} />
        <text x={X(MU) + 4} y={36} fontSize="9.5" fontWeight={600} fill="#e11d48">μ = 5.0</text>

        {/* 阶段 2-3：样本点（散开 → 汇聚到 X̄） */}
        <g style={{ transition: 'opacity .5s ease' }} opacity={p >= 1 && p < 5 ? 1 : 0}>
          {SAMPLE.map((v, i) => (
            <circle key={i}
              cx={p >= 2 ? X(XBAR) : X(v)} cy={102}
              r={p >= 2 ? 2.2 : 3.4}
              fill="#2563eb" fillOpacity={0.75}
              style={{ transition: `cx .7s cubic-bezier(.4,0,.2,1) ${i * 0.05}s, r .5s ease, opacity .5s ease` }} />
          ))}
        </g>

        {/* 阶段 3+：样本均值标记 */}
        <g style={{ transition: 'opacity .45s ease' }} opacity={p >= 2 && p < 5 ? 1 : 0}>
          <path d={`M${X(XBAR)},96 l5,6 l-5,6 l-5,-6 Z`} fill="#0d9488" stroke="#fff" strokeWidth={1} />
          <text x={X(XBAR)} y={120} textAnchor="middle" fontSize="9.5" fontWeight={600} fill="#0d9488">X̄ = {XBAR.toFixed(2)}</text>
        </g>

        {/* 阶段 4-5：置信区间条（从中心向两侧展开） */}
        {p < 5 && (
          <g>
            <rect x={p >= 3 ? X(LO) : X(XBAR)} y={126} rx={2.5} height={7}
              width={p >= 3 ? X(HI) - X(LO) : 0}
              fill="#2563eb" fillOpacity={0.85}
              style={{ transition: 'all .75s cubic-bezier(.4,0,.2,1)' }} />
            {p >= 3 && <>
              <line x1={X(LO)} y1={122} x2={X(LO)} y2={137} stroke="#2563eb" strokeWidth={1.5} />
              <line x1={X(HI)} y1={122} x2={X(HI)} y2={137} stroke="#2563eb" strokeWidth={1.5} />
              <text x={(X(LO) + X(HI)) / 2} y={148} textAnchor="middle" fontSize="9" fill="#1d4ed8">
                X̄ ± z₀.₀₂₅·σ/√n = [{LO.toFixed(2)}, {HI.toFixed(2)}]
              </text>
            </>}
          </g>
        )}

        {/* 阶段 5：覆盖判定徽章 */}
        {p === 4 && (
          <g style={{ transition: 'opacity .4s ease' }}>
            <rect x={X(MU) - 32} y={158} width={64} height={17} rx={8.5} fill="#0d9488" />
            <text x={X(MU)} y={170} textAnchor="middle" fontSize="9.5" fontWeight={600} fill="#fff">✓ 本次覆盖 μ</text>
          </g>
        )}

        {/* 阶段 6：重复抽样区间堆叠 */}
        {p === 5 && (
          <g>
            {ROWS.map((r, i) => (
              <g key={i} style={{ transition: `opacity .45s ease ${i * 0.09}s` }}>
                <line x1={X(r.lo)} y1={112 + i * 7.6} x2={X(r.hi)} y2={112 + i * 7.6}
                  stroke={r.covered ? '#2563eb' : '#e11d48'} strokeWidth={2.2} strokeLinecap="round" opacity={0.85} />
                <circle cx={X(r.xbar)} cy={112 + i * 7.6} r={1.7} fill="#fff"
                  stroke={r.covered ? '#2563eb' : '#e11d48'} strokeWidth={1.1} />
              </g>
            ))}
            <text x={160} y={211} textAnchor="middle" fontSize="9.5" fill="#475569">
              覆盖 {coveredRows}/{ROWS.length} 条 · 覆盖率 {runningRate}% → 名义水平 95%
            </text>
          </g>
        )}

        {/* 横轴刻度 */}
        <line x1={26} y1={p === 5 ? 104 : 100} x2={300} y2={p === 5 ? 104 : 100} stroke="#e2e8f0" strokeWidth={1} />
        {[0, 2, 4, 6, 8, 10].map(v => (
          <text key={v} x={X(v)} y={p === 5 ? 101 : 97} textAnchor="middle" fontSize="8" fill="#94a3b8">{v}</text>
        ))}
      </svg>
    </div>
  )
}
