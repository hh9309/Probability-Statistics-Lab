import React, { useMemo, useState } from 'react'
import { Card, ModuleHeader, SliceTabs, Slider, Formula, StatTile, Badge, Note, MiniTable, SectionLabel } from '../components/ui'
import { CurveChart, Legend } from '../components/charts'
import {
  fmt, mulberry32, randNormal, randExponential, randUniform, mean, variance,
  chisqPdf, chisqCdf, chisqQuantile, tPdf, tCdf, tQuantile, fPdf, fCdf,
  normPdf,
} from '../lib/stats'
import type { SharedState } from '../types'

type Tab = 'sampling' | 'distributions' | 'theorems'
type StatKind = 'mean' | 'chisq' | 't' | 'f'

export default function M08Sampling({ go }: SharedState) {
  const [tab, setTab] = useState<Tab>('sampling')
  const [pop, setPop] = useState<'normal' | 'exponential' | 'uniform'>('normal')
  const [n, setN] = useState(10)
  const [reps, setReps] = useState(1500)
  const [statKind, setStatKind] = useState<StatKind>('mean')
  // 分布密度参数
  const [df, setDf] = useState(6)
  const [d1, setD1] = useState(5)
  const [d2, setD2] = useState(10)
  const [alpha, setAlpha] = useState(0.05)
  const [distTab, setDistTab] = useState<'chisq' | 't' | 'f'>('chisq')

  const popMeta = useMemo(() => {
    if (pop === 'normal') return { mu: 0, sigma: 1, label: 'N(0,1)', draw: (rng: () => number) => randNormal(rng, 0, 1) }
    if (pop === 'exponential') return { mu: 1, sigma: 1, label: 'E(1)', draw: (rng: () => number) => randExponential(rng, 1) }
    return { mu: 3, sigma: Math.sqrt(3), label: 'U(0,6)', draw: (rng: () => number) => randUniform(rng, 0, 6) }
  }, [pop])

  const sampling = useMemo(() => {
    const rng = mulberry32(7777)
    const stats: number[] = []
    for (let r = 0; r < reps; r++) {
      const xs = Array.from({ length: n }, () => popMeta.draw(rng))
      const xbar = mean(xs)
      const s2 = variance(xs, true)
      let v = 0
      if (statKind === 'mean') v = xbar
      else if (statKind === 'chisq') v = (n - 1) * s2 / (popMeta.sigma ** 2)
      else if (statKind === 't') v = (xbar - popMeta.mu) / (Math.sqrt(s2 / n) || 1e-9)
      else {
        const ys = Array.from({ length: n }, () => popMeta.draw(rng))
        v = variance(xs, true) / (variance(ys, true) || 1e-9)
      }
      if (Number.isFinite(v)) stats.push(v)
    }
    const lo = statKind === 'mean' ? popMeta.mu - 3.5 * popMeta.sigma / Math.sqrt(n)
      : statKind === 'chisq' ? 0 : statKind === 't' ? -5 : 0
    const hi = statKind === 'mean' ? popMeta.mu + 3.5 * popMeta.sigma / Math.sqrt(n)
      : statKind === 'chisq' ? Math.max(15, n * 2.2) : statKind === 't' ? 5 : 4.5
    const bins = 32, w = (hi - lo) / bins
    const counts = new Array(bins).fill(0)
    for (const v of stats) {
      const idx = Math.max(0, Math.min(bins - 1, Math.floor((v - lo) / w)))
      counts[idx]++
    }
    const bars = counts.map((c, i) => ({ x: lo + (i + 0.5) * w, y: c / (stats.length * w || 1), width: w * 0.82, color: '#93c5fd' }))
    // 理论曲线
    let theory: [number, number][] = []
    if (statKind === 'mean') for (let x = lo; x <= hi; x += (hi - lo) / 120) theory.push([x, normPdf(x, popMeta.mu, popMeta.sigma / Math.sqrt(n))])
    else if (statKind === 'chisq') for (let x = 0.05; x <= hi; x += hi / 150) theory.push([x, chisqPdf(x, n - 1)])
    else if (statKind === 't') for (let x = lo; x <= hi; x += (hi - lo) / 150) theory.push([x, tPdf(x, n - 1)])
    else for (let x = 0.05; x <= hi; x += hi / 150) theory.push([x, fPdf(x, n - 1, n - 1)])
    return { bars, theory, lo, hi, sampleMean: mean(stats), sampleStd: Math.sqrt(variance(stats, true)) }
  }, [pop, n, reps, statKind, popMeta])

  const distCurve = useMemo(() => {
    const dist = distTab === 'chisq' ? { pdf: (x: number) => chisqPdf(x, df), cdf: (x: number) => chisqCdf(x, df), lo: 0, hi: Math.max(20, df * 3), q: chisqQuantile(1 - alpha, df), name: 'χ²(k)', theory: `χ²(${df})` }
      : distTab === 't' ? { pdf: (x: number) => tPdf(x, df), cdf: (x: number) => tCdf(x, df), lo: -5, hi: 5, q: tQuantile(1 - alpha, df), name: 't(k)', theory: `t(${df})` }
      : { pdf: (x: number) => fPdf(x, d1, d2), cdf: (x: number) => fCdf(x, d1, d2), lo: 0, hi: 5, q: 0, name: 'F(m,n)', theory: `F(${d1},${d2})` }
    const pts: [number, number][] = []
    for (let x = dist.lo + 0.01; x <= dist.hi; x += (dist.hi - dist.lo) / 220) pts.push([x, dist.pdf(x)])
    const q = distTab === 'f' ? 2.5 : dist.q
    const tail = 1 - dist.cdf(q)
    return { ...dist, pts, q, tail }
  }, [distTab, df, d1, d2, alpha])

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第四层：数理统计与推断 · 模块 08"
        title="数理统计与抽样分布"
        desc="从总体与样本出发， montecarlo 复现样本均值、χ²、t 与 F 统计量的抽样分布，并交互查看三大抽样分布的密度曲线与上侧 α 分位数。"
        nextLabel="进入参数估计与统计应用"
        onNext={() => go('09')}
      />

      <SliceTabs value={tab} onChange={setTab} items={[
        { id: 'sampling', label: '总体、样本与统计量模拟' },
        { id: 'distributions', label: '三大抽样分布与分位数' },
        { id: 'theorems', label: '正态总体四大定理' },
      ]} />

      {tab === 'sampling' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8" title="统计量抽样分布蒙特卡洛实验室" subtitle="每轮独立抽取 n 个样本计算统计量，重复 reps 次绘制经验密度"
            right={<SliceTabs value={statKind} onChange={setStatKind} items={[
              { id: 'mean', label: '样本均值 X̄' },
              { id: 'chisq', label: 'χ² 统计量' },
              { id: 't', label: 't 统计量' },
              { id: 'f', label: 'F 统计量' },
            ]} />}>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <SectionLabel>总体分布切片</SectionLabel>
                <div className="mt-1.5"><SliceTabs value={pop} onChange={setPop} items={[
                  { id: 'normal', label: '正态' }, { id: 'exponential', label: '指数' }, { id: 'uniform', label: '均匀' },
                ]} /></div>
              </div>
              <Slider label="样本量 n" value={n} min={2} max={30} step={1} onChange={setN} display={String(n)} />
              <Slider label="重复次数" value={reps} min={300} max={3000} step={300} onChange={setReps} display={String(reps)} />
            </div>
            <div className="mt-4">
              <CurveChart
                series={[
                  { name: '理论渐近/精确密度', color: '#2563eb', points: sampling.theory },
                  { name: '抽样经验密度', color: '#93c5fd', points: [] },
                ]}
                options={{
                  height: 240, xDomain: [sampling.lo, sampling.hi], yLabel: '密度',
                  bars: sampling.bars, zeroLine: true,
                }}
              />
            </div>
            <div className="mt-2"><Legend items={[{ name: '理论密度曲线', color: '#2563eb' }, { name: '蒙特卡洛直方图', color: '#93c5fd' }]} /></div>
          </Card>
          <div className="space-y-4 lg:col-span-4">
            <Card title="统计量理论对照">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="总体 μ" value={fmt(popMeta.mu, 3)} />
                <StatTile label="总体 σ" value={fmt(popMeta.sigma, 3)} />
                <StatTile label="抽样均值" value={fmt(sampling.sampleMean, 3)} tone="blue" />
                <StatTile label="抽样标准差" value={fmt(sampling.sampleStd, 3)} tone="teal" />
              </div>
              <div className="mt-3 space-y-2 text-xs">
                {statKind === 'mean' && <Formula className="text-[11px]">X̄ ~ N(μ, σ²/n)（正态总体精确；一般总体近似）</Formula>}
                {statKind === 'chisq' && <Formula className="text-[11px]">(n−1)S²/σ² ~ χ²(n−1)（正态总体）</Formula>}
                {statKind === 't' && <Formula className="text-[11px]">(X̄−μ)/(S/√n) ~ t(n−1)（正态总体）</Formula>}
                {statKind === 'f' && <Formula className="text-[11px]">S₁²/S₂² ~ F(n−1, n−1)（独立正态总体）</Formula>}
              </div>
              <Note className="mt-3" title="观察提示">
                {pop === 'normal' ? '总体正态时，χ²、t、F 统计量的理论曲线与直方图高度吻合。'
                  : '总体非正态时，X̄ 仍因中心极限定理近似正态；但 χ²、t、F 精确定理依赖正态总体假设，小样本下可见偏离。'}
              </Note>
            </Card>
            <Card title="样本统计量定义">
              <Formula className="text-[11px]">X̄ = (1/n)∑Xᵢ</Formula>
              <Formula className="mt-2 text-[11px]">S² = (1/(n−1))∑(Xᵢ−X̄)²</Formula>
              <p className="mt-2 text-[11px] text-slate-500">分母取 n−1 保证 E(S²)=σ²（无偏估计），自由度损失 1 源于 X̄ 对样本的约束。</p>
            </Card>
          </div>
        </div>
      )}

      {tab === 'distributions' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8" title="卡方 / t / F 分布密度与上侧分位数" subtitle="拖动自由度与显著性水平 α，观察尾部厚度与临界值变化"
            right={<SliceTabs value={distTab} onChange={setDistTab} items={[
              { id: 'chisq', label: 'χ² 分布' }, { id: 't', label: 't 分布' }, { id: 'f', label: 'F 分布' },
            ]} />}>
            <div className="grid gap-4 sm:grid-cols-3">
              {distTab === 'f' ? <>
                <Slider label="第一自由度 m" value={d1} min={1} max={20} step={1} onChange={setD1} display={String(d1)} />
                <Slider label="第二自由度 n" value={d2} min={1} max={30} step={1} onChange={setD2} display={String(d2)} />
              </> : <>
                <Slider label="自由度 k" value={df} min={1} max={30} step={1} onChange={setDf} display={String(df)} />
                <Slider label="显著性水平 α" value={alpha} min={0.005} max={0.2} step={0.005} onChange={setAlpha} display={fmt(alpha, 3)} />
              </>}
            </div>
            <div className="mt-3">
              <CurveChart
                series={[{ name: distCurve.name, color: '#2563eb', points: distCurve.pts, area: true, fillOpacity: 0.09 }]}
                options={{
                  height: 240, xDomain: [distCurve.lo, distCurve.hi],
                  bands: distTab === 't'
                    ? [{ x0: distCurve.lo, x1: -distCurve.q, color: '#e11d48', opacity: 0.14 }, { x0: distCurve.q, x1: distCurve.hi, color: '#e11d48', opacity: 0.14 }]
                    : [{ x0: distCurve.q, x1: distCurve.hi, color: '#e11d48', opacity: 0.14 }],
                  vLines: [{ x: distCurve.q, color: '#e11d48', label: '上侧临界' }],
                  yLabel: '密度',
                }}
              />
            </div>
          </Card>
          <div className="space-y-4 lg:col-span-4">
            <Card title="分位数与尾部概率">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="分布" value={distCurve.theory} tone="blue" />
                <StatTile label="上侧临界值" value={distTab === 'f' ? '约 2.5 (示意)' : fmt(distCurve.q, 4)} tone="rose" />
                <StatTile label="尾部面积" value={fmt(distCurve.tail, 4)} tone="amber" />
                <StatTile label="期望" value={distTab === 'chisq' ? String(df) : distTab === 't' ? (df > 1 ? '0' : '不存在') : fmt(d1 / (d2 - 2), 2)} />
              </div>
              <div className="mt-3 space-y-2">
                {distTab === 'chisq' && <Formula className="text-[11px]">χ²(k) = ∑ᵢ₌₁ᵏ Zᵢ², E=k, D=2k</Formula>}
                {distTab === 't' && <Formula className="text-[11px]">t = Z / √(χ²(k)/k), 对称, k→∞ 时 → N(0,1)</Formula>}
                {distTab === 'f' && <Formula className="text-[11px]">F(m,n) = (χ²(m)/m) / (χ²(n)/n)</Formula>}
              </div>
              <Note className="mt-3" title="临界值查表">
                常用：t₀.₀₂₅(9)=2.262，χ²₀.₀₅(10)=18.307，F₀.₀₅(5,10)=3.326。t 分布较 N(0,1) 尾部更厚，体现 σ 未知带来的额外不确定性。
              </Note>
            </Card>
          </div>
        </div>
      )}

      {tab === 'theorems' && (
        <Card title="正态总体下四大抽样分布定理" subtitle="教材与考研命题的核心引用基准（设 X₁,…,Xₙ i.i.d. ~ N(μ,σ²)）">
          <MiniTable
            headers={['定理', '统计量构造', '分布结论', '关键条件']}
            rows={[
              ['样本均值', 'X̄ = (1/n)∑Xᵢ', 'X̄ ~ N(μ, σ²/n)', '正态总体（精确）'],
              ['样本方差', '(n−1)S²/σ²', '~ χ²(n−1)', 'X̄ 与 S² 独立'],
              ['均值 t 统计量', '(X̄−μ)/(S/√n)', '~ t(n−1)', 'σ 未知'],
              ['两总体方差比', 'S₁²/S₂²', '~ F(n₁−1, n₂−1)', '两独立正态总体'],
            ].map(r => r.map((c, i) => <span key={i} className={i === 2 ? 'font-mono font-semibold text-blue-700' : i === 1 ? 'font-mono text-slate-700' : ''}>{c}</span>))}
          />
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3.5 text-xs text-blue-900">
              <Badge tone="blue">自由度</Badge>
              <p className="mt-2">χ²(n−1) 的自由度 = 样本量 − 1；t(n−1) 与 χ²(n−1) 同源；F 的自由度按分子、分母分别记作 (m, n)。</p>
            </div>
            <div className="rounded-lg border border-teal-100 bg-teal-50/50 p-3.5 text-xs text-teal-900">
              <Badge tone="teal">独立性</Badge>
              <p className="mt-2">正态总体下 <strong>X̄ 与 S² 相互独立</strong>，这是构造 t 统计量与区间估计的关键，非正态总体一般不成立。</p>
            </div>
            <div className="rounded-lg border border-violet-100 bg-violet-50/50 p-3.5 text-xs text-violet-900">
              <Badge tone="violet">极限关系</Badge>
              <p className="mt-2">t(k) → N(0,1)（k→∞）；F(m,n) 与 1/F(n,m) 对称；χ²(k) 近似 N(k, 2k)（k 大时）。</p>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
