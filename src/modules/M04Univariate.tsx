import React, { useMemo, useState } from 'react'
import { Card, ModuleHeader, SliceTabs, Slider, Formula, StatTile, Badge, Note, MiniTable, SectionLabel } from '../components/ui'
import { CurveChart, Legend } from '../components/charts'
import {
  DIST_META, binomPmf, binomCdf, poissonPmf, poissonCdf, geomPmf, geomCdf,
  normPdf, normCdf, expPdf, expCdf, unifPdf, unifCdf, normQuantile, fmt,
  type DistId,
} from '../lib/stats'
import type { SharedState } from '../types'

type Tab = 'discrete' | 'continuous' | 'cdf'

export default function M04Univariate({ go }: SharedState) {
  const [tab, setTab] = useState<Tab>('discrete')
  // 离散参数
  const [dDist, setDDist] = useState<'binomial' | 'poisson' | 'geometric'>('binomial')
  const [bn, setBn] = useState(10)
  const [bp, setBp] = useState(0.4)
  const [pl, setPl] = useState(4)
  const [gp, setGp] = useState(0.3)
  // 连续参数
  const [cDist, setCDist] = useState<'normal' | 'exponential' | 'uniform'>('normal')
  const [mu, setMu] = useState(2)
  const [sigma, setSigma] = useState(1)
  const [el, setEl] = useState(0.5)
  const [ua, setUa] = useState(0)
  const [ub, setUb] = useState(6)
  // 区间
  const [lo, setLo] = useState(3)
  const [hi, setHi] = useState(6)
  // 正态标准化
  const [zx, setZx] = useState(1.96)

  const disc = useMemo(() => {
    let pmf: [number, number][] = [], cdfPts: [number, number][] = [], exp = 0, varianceVal = 0, xmax = 10
    const cdf = (k: number) => {
      if (dDist === 'binomial') return binomCdf(k, bn, bp)
      if (dDist === 'poisson') return poissonCdf(k, pl)
      return geomCdf(k, gp)
    }
    if (dDist === 'binomial') { xmax = bn; exp = bn * bp; varianceVal = bn * bp * (1 - bp) }
    else if (dDist === 'poisson') { xmax = Math.max(14, Math.ceil(pl * 2.2)); exp = pl; varianceVal = pl }
    else { xmax = 15; exp = 1 / gp; varianceVal = (1 - gp) / (gp * gp) }
    let acc = 0
    for (let k = dDist === 'geometric' ? 1 : 0; k <= xmax; k++) {
      const v = dDist === 'binomial' ? binomPmf(k, bn, bp) : dDist === 'poisson' ? poissonPmf(k, pl) : geomPmf(k, gp)
      pmf.push([k, v])
      acc += v
      cdfPts.push([k, Math.min(1, acc)])
    }
    const cdfLo = dDist === 'geometric' ? (lo >= 1 ? geomCdf(Math.floor(lo), gp) : 0) : cdf(Math.floor(lo))
    const cdfHi = dDist === 'geometric' ? (hi >= 1 ? geomCdf(Math.floor(hi), gp) : 0) : cdf(Math.floor(hi))
    return { pmf, cdfPts, exp, varianceVal, xmax, prob: Math.max(0, cdfHi - cdfLo), cdfLo, cdfHi }
  }, [dDist, bn, bp, pl, gp, lo, hi])

  const cont = useMemo(() => {
    const xmin = cDist === 'normal' ? mu - 4 * sigma : cDist === 'exponential' ? 0 : ua - 1
    const xmax = cDist === 'normal' ? mu + 4 * sigma : cDist === 'exponential' ? Math.max(8, 6 / el) : ub + 1
    const pdf: [number, number][] = [], cdfPts: [number, number][] = []
    const step = (xmax - xmin) / 200
    for (let x = xmin; x <= xmax + step; x += step) {
      const v = cDist === 'normal' ? normPdf(x, mu, sigma) : cDist === 'exponential' ? expPdf(x, el) : unifPdf(x, ua, ub)
      const c = cDist === 'normal' ? normCdf(x, mu, sigma) : cDist === 'exponential' ? expCdf(x, el) : unifCdf(x, ua, ub)
      pdf.push([x, v]); cdfPts.push([x, c])
    }
    const F = (x: number) => cDist === 'normal' ? normCdf(x, mu, sigma) : cDist === 'exponential' ? expCdf(x, el) : unifCdf(x, ua, ub)
    const exp = cDist === 'normal' ? mu : cDist === 'exponential' ? 1 / el : (ua + ub) / 2
    const varianceVal = cDist === 'normal' ? sigma * sigma : cDist === 'exponential' ? 1 / (el * el) : (ub - ua) ** 2 / 12
    return { pdf, cdfPts, exp, varianceVal, xmin, xmax, prob: Math.max(0, F(hi) - F(lo)), cdfLo: F(lo), cdfHi: F(hi) }
  }, [cDist, mu, sigma, el, ua, ub, lo, hi])

  const stdNormal = useMemo(() => {
    const pts: [number, number][] = []
    for (let z = -4; z <= 4; z += 0.04) pts.push([z, normPdf(z)])
    return pts
  }, [])

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第二层：概率与分布 · 模块 04"
        title="一维随机变量及其分布"
        desc="系统分析离散型与连续型随机变量的分布律、概率密度与分布函数 F(x)，交互调节分布参数并计算任意区间概率与分位数。"
        nextLabel="进入多维随机变量及其分布"
        onNext={() => go('05')}
      />

      <SliceTabs value={tab} onChange={setTab} items={[
        { id: 'discrete', label: '离散型分布' },
        { id: 'continuous', label: '连续型分布' },
        { id: 'cdf', label: '分布函数与正态标准化' },
      ]} />

      {tab === 'discrete' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8" title="离散型分布律 pₖ 与累积分布 F(k)" subtitle="点击分布族切换，拖动参数观察概率质量迁移"
            right={<SliceTabs value={dDist} onChange={v => { setDDist(v); setLo(v === 'geometric' ? 2 : 2); setHi(v === 'geometric' ? 5 : 6) }}
              items={[{ id: 'binomial', label: '二项 B(n,p)' }, { id: 'poisson', label: '泊松 P(λ)' }, { id: 'geometric', label: '几何 G(p)' }]} />}>
            <div className="grid gap-4 sm:grid-cols-3">
              {dDist === 'binomial' && <>
                <Slider label="n（试验数）" value={bn} min={2} max={25} step={1} onChange={setBn} display={String(bn)} />
                <Slider label="p（成功率）" value={bp} min={0.05} max={0.95} step={0.01} onChange={setBp} display={fmt(bp, 2)} />
              </>}
              {dDist === 'poisson' && <Slider label="λ（平均发生率）" value={pl} min={0.5} max={14} step={0.5} onChange={setPl} display={fmt(pl, 1)} />}
              {dDist === 'geometric' && <Slider label="p（成功率）" value={gp} min={0.05} max={0.9} step={0.01} onChange={setGp} display={fmt(gp, 2)} />}
              <Slider label="区间下界 k₁" value={lo} min={dDist === 'geometric' ? 1 : 0} max={disc.xmax} step={1} onChange={setLo} display={String(lo)} />
              <Slider label="区间上界 k₂" value={hi} min={lo} max={disc.xmax} step={1} onChange={setHi} display={String(hi)} />
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <SectionLabel>分布律 P(X = k)</SectionLabel>
                <CurveChart
                  series={[{ name: 'pₖ', color: '#2563eb', points: disc.pmf }]}
                  options={{
                    height: 190, xDomain: [dDist === 'geometric' ? 0.5 : -0.5, disc.xmax + 0.5], yLabel: 'P(X=k)',
                    bars: disc.pmf.map(([x, y]) => ({ x, y, color: x >= lo && x <= hi ? '#2563eb' : '#cbd5e1', width: 0.62 })),
                    formatX: v => fmt(v, 0),
                  }}
                />
              </div>
              <div>
                <SectionLabel>分布函数 F(x) = P(X ≤ x)（阶梯函数）</SectionLabel>
                <CurveChart
                  series={[{ name: 'F(x)', color: '#0d9488', points: disc.cdfPts }]}
                  options={{ height: 165, xDomain: [dDist === 'geometric' ? 0.5 : -0.5, disc.xmax + 0.5], yDomain: [0, 1.05], yLabel: 'F(x)', formatX: v => fmt(v, 0) }}
                />
              </div>
            </div>
          </Card>
          <div className="space-y-4 lg:col-span-4">
            <Card title="区间概率与数字特征">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="期望 E(X)" value={fmt(disc.exp, 3)} tone="blue" />
                <StatTile label="方差 D(X)" value={fmt(disc.varianceVal, 3)} tone="teal" />
                <StatTile label="P(X ≤ k₁)" value={fmt(disc.cdfLo, 4)} />
                <StatTile label="P(X ≤ k₂)" value={fmt(disc.cdfHi, 4)} />
              </div>
              <Formula className="mt-3">P({lo} ≤ X ≤ {hi}) = F({hi}) − F({lo}⁻) = {fmt(disc.prob, 5)}</Formula>
              <Note className="mt-3" title="离散型要点">
                分布函数 F(x) 在 xₖ 处发生跳跃，跳跃高度恰为 pₖ = P(X=xₖ)；且 F(x) 为右连续阶梯函数。
              </Note>
            </Card>
            <Card title="离散分布对照">
              <MiniTable
                headers={['分布', 'E(X)', 'D(X)']}
                rows={DIST_META.filter(d => d.type === '离散型').map(d => [
                  <span key="a" className="font-medium">{d.name}</span>,
                  <span key="b" className="font-mono text-blue-700">{d.expectation}</span>,
                  <span key="c" className="font-mono text-teal-700">{d.variance}</span>,
                ])}
              />
            </Card>
          </div>
        </div>
      )}

      {tab === 'continuous' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8" title="连续型概率密度 f(x) 与分布函数 F(x)" subtitle="阴影面积即区间概率 P(a ≤ X ≤ b)，F′(x) = f(x)"
            right={<SliceTabs value={cDist} onChange={v => { setCDist(v); setLo(v === 'normal' ? mu - 1 : 1); setHi(v === 'normal' ? mu + 1 : 3) }}
              items={[{ id: 'normal', label: '正态 N(μ,σ²)' }, { id: 'exponential', label: '指数 E(λ)' }, { id: 'uniform', label: '均匀 U(a,b)' }]} />}>
            <div className="grid gap-4 sm:grid-cols-3">
              {cDist === 'normal' && <>
                <Slider label="均值 μ" value={mu} min={-3} max={5} step={0.1} onChange={setMu} display={fmt(mu, 1)} />
                <Slider label="标准差 σ" value={sigma} min={0.3} max={3} step={0.1} onChange={setSigma} display={fmt(sigma, 1)} />
              </>}
              {cDist === 'exponential' && <Slider label="参数 λ" value={el} min={0.1} max={2} step={0.05} onChange={setEl} display={fmt(el, 2)} />}
              {cDist === 'uniform' && <>
                <Slider label="下端点 a" value={ua} min={-3} max={3} step={0.5} onChange={setUa} display={fmt(ua, 1)} />
                <Slider label="上端点 b" value={ub} min={ua + 0.5} max={10} step={0.5} onChange={setUb} display={fmt(ub, 1)} />
              </>}
              <Slider label="积分下界 a" value={lo} min={cont.xmin} max={cont.xmax} step={0.1} onChange={setLo} display={fmt(lo, 2)} />
              <Slider label="积分上界 b" value={hi} min={lo} max={cont.xmax} step={0.1} onChange={setHi} display={fmt(hi, 2)} />
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <SectionLabel>概率密度 f(x)</SectionLabel>
                <CurveChart
                  series={[{ name: 'f(x)', color: '#2563eb', points: cont.pdf, area: true, fillOpacity: 0.08 }]}
                  options={{
                    height: 195, xDomain: [cont.xmin, cont.xmax], yLabel: 'f(x)',
                    bands: [{ x0: lo, x1: hi, color: '#0d9488', opacity: 0.22 }],
                    vLines: [{ x: lo, color: '#0d9488' }, { x: hi, color: '#0d9488' }],
                  }}
                />
              </div>
              <div>
                <SectionLabel>累积分布函数 F(x)</SectionLabel>
                <CurveChart
                  series={[{ name: 'F(x)', color: '#7c3aed', points: cont.cdfPts }]}
                  options={{ height: 155, xDomain: [cont.xmin, cont.xmax], yDomain: [0, 1.05], yLabel: 'F(x)',
                    markers: [{ x: lo, y: cont.cdfLo, color: '#0d9488' }, { x: hi, y: cont.cdfHi, color: '#0d9488' }] }}
                />
              </div>
            </div>
          </Card>
          <div className="space-y-4 lg:col-span-4">
            <Card title="连续型积分输出">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="期望 E(X)" value={fmt(cont.exp, 3)} tone="blue" />
                <StatTile label="方差 D(X)" value={fmt(cont.varianceVal, 3)} tone="teal" />
                <StatTile label="F(a)" value={fmt(cont.cdfLo, 4)} />
                <StatTile label="F(b)" value={fmt(cont.cdfHi, 4)} />
              </div>
              <Formula className="mt-3">P({fmt(lo, 2)} ≤ X ≤ {fmt(hi, 2)}) = ∫ₐᵇ f(x)dx = <strong>{fmt(cont.prob, 5)}</strong></Formula>
              {cDist === 'normal' && <div className="mt-3 text-xs text-slate-600">
                上侧 α=0.05 分位数：x₀.₉₅ = {fmt(mu + sigma * normQuantile(0.95), 3)}<br/>
                双侧 95% 区间：[{fmt(mu - 1.96 * sigma, 3)}, {fmt(mu + 1.96 * sigma, 3)}]
              </div>}
              <Note className="mt-3" title="连续型要点">
                对任意单点 c，P(X=c)=0；因此 P(a≤X≤b)=P(a&lt;X&lt;b)=F(b)−F(a)，端点是否取等不影响概率。
              </Note>
            </Card>
            <Card title="连续分布对照">
              <MiniTable
                headers={['分布', 'E(X)', 'D(X)']}
                rows={DIST_META.filter(d => d.type === '连续型').map(d => [
                  <span key="a" className="font-medium">{d.name}</span>,
                  <span key="b" className="font-mono text-blue-700">{d.expectation}</span>,
                  <span key="c" className="font-mono text-teal-700">{d.variance}</span>,
                ])}
              />
            </Card>
          </div>
        </div>
      )}

      {tab === 'cdf' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="标准正态分布 N(0,1) 与 Φ(z) 查表" subtitle="任意正态变量经 Z=(X−μ)/σ 标准化后均可查 Φ(z)">
            <div className="space-y-3">
              <Slider label="标准化值 z" value={zx} min={-3.5} max={3.5} step={0.01} onChange={setZx} display={fmt(zx, 2)} />
              <CurveChart
                series={[{ name: 'φ(z)', color: '#2563eb', points: stdNormal, area: true, fillOpacity: 0.08 }]}
                options={{
                  height: 225, xDomain: [-4, 4], xLabel: 'z', yLabel: 'φ(z)',
                  bands: [{ x0: -4, x1: zx, color: '#2563eb', opacity: 0.18 }],
                  vLines: [{ x: zx, color: '#e11d48', label: `z=${fmt(zx, 2)}` }],
                }}
              />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <StatTile label="Φ(z) = P(Z ≤ z)" value={fmt(normCdf(zx), 5)} tone="blue" />
              <StatTile label="P(Z > z)" value={fmt(1 - normCdf(zx), 5)} tone="rose" />
              <StatTile label="P(|Z| ≤ |z|)" value={fmt(2 * normCdf(Math.abs(zx)) - 1, 5)} tone="teal" />
            </div>
          </Card>
          <Card className="lg:col-span-5" title="分布函数 F(x) 的四条性质">
            <div className="space-y-3 text-xs text-slate-700">
              {[
                ['单调不减', 'x₁ < x₂ ⇒ F(x₁) ≤ F(x₂)'],
                ['有界性', '0 ≤ F(x) ≤ 1, F(−∞)=0, F(+∞)=1'],
                ['右连续性', 'lim_{x→x₀⁺} F(x) = F(x₀)'],
                ['概率计算', 'P(a < X ≤ b) = F(b) − F(a)'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                  <div className="flex items-center gap-2 font-semibold text-slate-800"><Badge tone="blue">{k}</Badge></div>
                  <p className="mt-1.5 font-mono text-[11px] text-blue-800">{v}</p>
                </div>
              ))}
            </div>
            <Note className="mt-4" title="正态对称性">
              Φ(−z) = 1 − Φ(z)；常用分位数：z₀.₉₀=1.645，z₀.₉₅=1.960，z₀.₉₉₅=2.576。
            </Note>
          </Card>
        </div>
      )}
    </div>
  )
}
