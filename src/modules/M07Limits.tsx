import React, { useEffect, useMemo, useState } from 'react'
import { Play, Pause, RotateCcw } from 'lucide-react'
import { Card, ModuleHeader, SliceTabs, Slider, Formula, StatTile, Badge, Note, ActionButton, SectionLabel } from '../components/ui'
import { CurveChart, Legend } from '../components/charts'
import {
  fmt, mulberry32, randNormal, randExponential, randUniform, binomPmf, poissonPmf, normPdf, normCdf,
} from '../lib/stats'
import type { SharedState } from '../types'

type Tab = 'lln' | 'clt' | 'demoivre' | 'poisson'

export default function M07Limits({ go }: SharedState) {
  const [tab, setTab] = useState<Tab>('lln')
  // LLN
  const [llnDist, setLlnDist] = useState<'bernoulli' | 'exponential' | 'uniform'>('bernoulli')
  const [llnN, setLlnN] = useState(400)
  const [llnP, setLlnP] = useState(0.35)
  const [llnStep, setLlnStep] = useState(120)
  const [llnPlaying, setLlnPlaying] = useState(false)
  // CLT
  const [cltDist, setCltDist] = useState<'exponential' | 'bernoulli' | 'uniform'>('exponential')
  const [cltN, setCltN] = useState(5)
  const [cltReps, setCltReps] = useState(2000)
  // De Moivre-Laplace
  const [dn, setDn] = useState(30)
  const [dp, setDp] = useState(0.4)
  const [dk1, setDk1] = useState(9)
  const [dk2, setDk2] = useState(15)
  // Poisson 定理
  const [pl, setPl] = useState(6)
  const [pn, setPn] = useState(60)

  useEffect(() => {
    if (!llnPlaying) return
    const id = setInterval(() => setLlnStep(s => {
      if (s >= llnN) { setLlnPlaying(false); return llnN }
      return Math.min(llnN, s + 8)
    }), 45)
    return () => clearInterval(id)
  }, [llnPlaying, llnN])

  const llnMeta = useMemo(() => {
    if (llnDist === 'bernoulli') return { mu: llnP, sigma: Math.sqrt(llnP * (1 - llnP)), label: 'B(1,p)' }
    if (llnDist === 'exponential') return { mu: 2.5, sigma: 2.5, label: 'E(0.4)' }
    return { mu: 3, sigma: Math.sqrt(3), label: 'U(0,6)' }
  }, [llnDist, llnP])

  const llnData = useMemo(() => {
    const rng = mulberry32(24680)
    const samples: number[] = []
    const pts: [number, number][] = []
    const upper: [number, number][] = [], lower: [number, number][] = []
    let sum = 0
    for (let i = 1; i <= llnN; i++) {
      let v = 0
      if (llnDist === 'bernoulli') v = rng() < llnP ? 1 : 0
      else if (llnDist === 'exponential') v = randExponential(rng, 0.4)
      else v = randUniform(rng, 0, 6)
      samples.push(v); sum += v
      const avg = sum / i
      const band = llnMeta.sigma / Math.sqrt(i)
      if (i % 2 === 0 || i === 1) {
        pts.push([i, avg])
        upper.push([i, llnMeta.mu + 1.96 * band])
        lower.push([i, llnMeta.mu - 1.96 * band])
      }
    }
    const shown = pts.filter(p => p[0] <= Math.max(2, llnStep))
    const cur = shown[shown.length - 1]?.[1] ?? llnMeta.mu
    return { pts, upper, lower, shown, cur, finalMean: sum / llnN }
  }, [llnDist, llnP, llnN, llnStep, llnMeta])

  const cltData = useMemo(() => {
    const rng = mulberry32(13579)
    let mu = 0, sigma = 1
    const draw = () => {
      if (cltDist === 'exponential') return randExponential(rng, 0.4) // μ=2.5, σ=2.5
      if (cltDist === 'bernoulli') return rng() < 0.3 ? 1 : 0 // μ=0.3, σ=√0.21
      return randUniform(rng, 0, 6) // μ=3, σ=√3
    }
    if (cltDist === 'exponential') { mu = 2.5; sigma = 2.5 }
    else if (cltDist === 'bernoulli') { mu = 0.3; sigma = Math.sqrt(0.21) }
    else { mu = 3; sigma = Math.sqrt(3) }

    const z: number[] = []
    for (let r = 0; r < cltReps; r++) {
      let s = 0
      for (let i = 0; i < cltN; i++) s += draw()
      z.push((s / cltN - mu) / (sigma / Math.sqrt(cltN)))
    }
    const lo = -4, hi = 4, bins = 34, w = (hi - lo) / bins
    const counts = new Array(bins).fill(0)
    for (const v of z) {
      const idx = Math.max(0, Math.min(bins - 1, Math.floor((v - lo) / w)))
      counts[idx]++
    }
    const densityBars = counts.map((c, i) => ({ x: lo + (i + 0.5) * w, y: c / (cltReps * w), width: w * 0.82, color: '#93c5fd' }))
    const normalPts: [number, number][] = []
    for (let x = -4; x <= 4; x += 0.08) normalPts.push([x, normPdf(x)])
    const zm = z.reduce((a, b) => a + b, 0) / z.length
    const zs = Math.sqrt(z.reduce((a, b) => a + (b - zm) ** 2, 0) / z.length)
    return { densityBars, normalPts, zm, zs, mu, sigma, label: cltDist === 'exponential' ? 'E(0.4)' : cltDist === 'bernoulli' ? 'B(1,0.3)' : 'U(0,6)' }
  }, [cltDist, cltN, cltReps])

  const dmLaplace = useMemo(() => {
    const mu = dn * dp, sd = Math.sqrt(dn * dp * (1 - dp))
    const pts: [number, number][] = []
    const normPts: [number, number][] = []
    for (let k = 0; k <= dn; k++) pts.push([k, binomPmf(k, dn, dp)])
    for (let x = Math.max(0, mu - 4.5 * sd); x <= Math.min(dn, mu + 4.5 * sd); x += 0.1) normPts.push([x, normPdf(x, mu, sd)])
    let exact = 0
    for (let k = Math.ceil(dk1); k <= Math.floor(dk2); k++) exact += binomPmf(k, dn, dp)
    const approx = normCdf((dk2 + 0.5 - mu) / sd) - normCdf((dk1 - 0.5 - mu) / sd)
    return { mu, sd, pts, normPts, exact, approx }
  }, [dn, dp, dk1, dk2])

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第三层：数字特征与极限 · 模块 07"
        title="大数定律与中心极限定理"
        desc="通过浏览器内高频率蒙特卡洛随机模拟，动态展示样本均值的依概率收敛（LLN）与标准化和的分布趋近正态（CLT）两大极限定理。"
        nextLabel="进入数理统计与抽样分布"
        onNext={() => go('08')}
      />

      <SliceTabs value={tab} onChange={setTab} items={[
        { id: 'lln', label: '大数定律 LLN' },
        { id: 'clt', label: '中心极限定理 CLT' },
        { id: 'demoivre', label: '棣莫弗–拉普拉斯' },
        { id: 'poisson', label: '泊松极限定理' },
      ]} />

      {tab === 'lln' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8" title="样本均值收敛轨迹与 95% 置信带" subtitle="样本来自同一总体，随 n 增大 X̄ 依概率收敛于 μ"
            right={<SliceTabs value={llnDist} onChange={v => { setLlnDist(v); setLlnStep(0); setLlnPlaying(true) }}
              items={[{ id: 'bernoulli', label: '0-1 分布' }, { id: 'exponential', label: '指数分布' }, { id: 'uniform', label: '均匀分布' }]} />}>
            <div className="grid gap-4 sm:grid-cols-3">
              <Slider label="总体参数 p（0-1）" value={llnP} min={0.05} max={0.95} step={0.01} onChange={v => { setLlnP(v); setLlnStep(0); setLlnPlaying(true) }} display={fmt(llnP, 2)} />
              <Slider label="最大试验次数 n" value={llnN} min={100} max={1000} step={100} onChange={v => { setLlnN(v); setLlnPlaying(false); setLlnStep(v) }} display={String(llnN)} />
              <Slider label="当前演示进度" value={llnStep} min={1} max={llnN} step={1} onChange={v => { setLlnPlaying(false); setLlnStep(v) }} display={String(llnStep)} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <ActionButton onClick={() => { if (llnStep >= llnN) setLlnStep(0); setLlnPlaying(p => !p) }} icon={llnPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}>
                {llnPlaying ? '暂停推演' : '播放收敛动画'}
              </ActionButton>
              <ActionButton onClick={() => { setLlnPlaying(false); setLlnStep(llnN) }} variant="outline" icon={<RotateCcw className="h-3.5 w-3.5" />}>直接收敛至 n={llnN}</ActionButton>
            </div>
            <div className="mt-3">
              <CurveChart
                series={[
                  { name: '样本均值 X̄ₙ', color: '#2563eb', points: llnData.shown },
                  { name: 'μ + 1.96σ/√n', color: '#94a3b8', points: llnData.upper.filter(p => p[0] <= Math.max(2, llnStep)), dashed: true },
                  { name: 'μ − 1.96σ/√n', color: '#94a3b8', points: llnData.lower.filter(p => p[0] <= Math.max(2, llnStep)), dashed: true },
                ]}
                options={{
                  height: 250, xDomain: [0, llnN], yLabel: '样本均值', xLabel: '试验次数 n',
                  hLines: [{ y: llnMeta.mu, label: `μ=${fmt(llnMeta.mu, 3)}`, color: '#e11d48', dashed: false }],
                }}
              />
            </div>
          </Card>
          <div className="space-y-4 lg:col-span-4">
            <Card title="收敛诊断">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="总体真值 μ" value={fmt(llnMeta.mu, 4)} tone="rose" />
                <StatTile label="总体标准差 σ" value={fmt(llnMeta.sigma, 4)} />
                <StatTile label="当前 X̄ₙ" value={fmt(llnData.cur, 4)} tone="blue" />
                <StatTile label="|X̄ₙ − μ|" value={fmt(Math.abs(llnData.cur - llnMeta.mu), 4)} tone="teal" />
                <StatTile label="标准误 σ/√n" value={fmt(llnMeta.sigma / Math.sqrt(Math.max(1, llnStep)), 4)} tone="violet" />
                <StatTile label="全样本均值" value={fmt(llnData.finalMean, 4)} />
              </div>
            </Card>
            <Card title="辛钦 / 伯努利大数定律">
              <Formula className="text-[11px]">X̄ₙ = (1/n)∑Xᵢ →P μ  (n→∞)</Formula>
              <Formula className="mt-2 text-[11px]">∀ε&gt;0: lim P(|X̄ₙ−μ| &lt; ε) = 1</Formula>
              <Note className="mt-3" title="两种形式">
                <strong>辛钦大数定律</strong>：i.i.d. 且 E(X)=μ 存在即可；<strong>伯努利大数定律</strong>：n 次独立重复试验频率 fₙ/n 依概率收敛于 p，为“频率稳定于概率”提供理论基石。
              </Note>
            </Card>
          </div>
        </div>
      )}

      {tab === 'clt' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8" title="标准化样本均值 (X̄−μ)/(σ/√n) 的抽样分布" subtitle="无论总体是否正态，n 增大时均趋近标准正态 N(0,1)"
            right={<SliceTabs value={cltDist} onChange={setCltDist}
              items={[{ id: 'exponential', label: '强偏态 指数' }, { id: 'bernoulli', label: '离散 0-1' }, { id: 'uniform', label: '对称 均匀' }]} />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Slider label="每组样本量 n" value={cltN} min={1} max={40} step={1} onChange={setCltN} display={String(cltN)} hint="n 越大正态近似越精确" />
              <Slider label="重复抽样组数" value={cltReps} min={500} max={5000} step={500} onChange={setCltReps} display={cltReps.toLocaleString()} />
            </div>
            <div className="mt-3">
              <CurveChart
                series={[
                  { name: 'N(0,1) 理论密度', color: '#2563eb', points: cltData.normalPts },
                  { name: '标准化 X̄ 抽样密度', color: '#93c5fd', points: [] },
                ]}
                options={{
                  height: 250, xDomain: [-4, 4], xLabel: 'z = (X̄−μ)/(σ/√n)', yLabel: '密度',
                  bars: cltData.densityBars, zeroLine: true,
                  vLines: [{ x: 0, color: '#e11d48', label: '0' }],
                }}
              />
            </div>
            <div className="mt-2"><Legend items={[{ name: 'N(0,1) 理论曲线', color: '#2563eb' }, { name: '蒙特卡洛抽样直方图', color: '#93c5fd' }]} /></div>
          </Card>
          <div className="space-y-4 lg:col-span-4">
            <Card title="标准化矩诊断">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="抽样均值（应≈0）" value={fmt(cltData.zm, 3)} tone="blue" />
                <StatTile label="抽样标准差（应≈1）" value={fmt(cltData.zs, 3)} tone="teal" />
                <StatTile label="原总体 μ" value={fmt(cltData.mu, 3)} />
                <StatTile label="原总体 σ" value={fmt(cltData.sigma, 3)} />
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Badge tone={Math.abs(cltData.zs - 1) < 0.12 ? 'teal' : 'amber'}>
                  {Math.abs(cltData.zs - 1) < 0.12 ? '正态近似良好' : '偏态仍明显，建议增大 n'}
                </Badge>
              </div>
            </Card>
            <Card title="林德伯格–莱维定理">
              <Formula className="text-[11px]">∑Xᵢ ~ AN(nμ, nσ²)</Formula>
              <Formula className="mt-2 text-[11px]">(∑Xᵢ − nμ)/(σ√n) →D N(0,1)</Formula>
              <Note className="mt-3" title="为何 n≥30 常用？">
                总体为强偏态（如指数分布）时收敛较慢，n=5 仍可见明显右偏；n 增至 30 以上后偏度按 1/√n 衰减，正态近似即可满足工程与考研精度要求。
              </Note>
            </Card>
          </div>
        </div>
      )}

      {tab === 'demoivre' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8" title="二项分布 B(n,p) 的正态近似与连续性修正" subtitle="np ≥ 5 且 n(1−p) ≥ 5 时可用 N(np, np(1−p)) 近似">
            <div className="grid gap-3 sm:grid-cols-2">
              <Slider label="试验次数 n" value={dn} min={10} max={80} step={2} onChange={setDn} display={String(dn)} />
              <Slider label="成功概率 p" value={dp} min={0.1} max={0.9} step={0.02} onChange={setDp} display={fmt(dp, 2)} />
              <Slider label="区间下界 k₁" value={dk1} min={0} max={dn} step={1} onChange={setDk1} display={String(dk1)} />
              <Slider label="区间上界 k₂" value={dk2} min={dk1} max={dn} step={1} onChange={setDk2} display={String(dk2)} />
            </div>
            <div className="mt-3">
              <CurveChart
                series={[
                  { name: 'B(n,p) 精确分布律', color: '#0d9488', points: dmLaplace.pts },
                  { name: 'N(np,npq) 近似密度', color: '#2563eb', points: dmLaplace.normPts, dashed: true },
                ]}
                options={{
                  height: 225, yLabel: '概率 / 密度', xLabel: 'k',
                  bands: [{ x0: dk1 - 0.5, x1: dk2 + 0.5, color: '#0d9488', opacity: 0.14 }],
                  formatX: v => fmt(v, 0),
                }}
              />
            </div>
          </Card>
          <Card className="lg:col-span-4" title="精确 vs 近似概率">
            <div className="grid grid-cols-1 gap-3">
              <StatTile label="精确 P(k₁ ≤ X ≤ k₂)" value={fmt(dmLaplace.exact, 5)} tone="teal" />
              <StatTile label="正态近似（含连续性修正）" value={fmt(dmLaplace.approx, 5)} tone="blue" />
              <StatTile label="近似误差" value={fmt(Math.abs(dmLaplace.exact - dmLaplace.approx), 5)} tone="amber" />
              <StatTile label="np / n(1−p)" value={`${fmt(dn * dp, 1)} / ${fmt(dn * (1 - dp), 1)}`} />
            </div>
            <Formula className="mt-3 text-[11px]">P(k₁≤X≤k₂) ≈ Φ((k₂+0.5−np)/σ) − Φ((k₁−0.5−np)/σ)</Formula>
            <Note className="mt-3" title="连续性修正">
              离散整数点 k 对应连续区间 [k−0.5, k+0.5]，故右端加 0.5、左端减 0.5，可显著提升边界概率近似精度。
            </Note>
          </Card>
        </div>
      )}

      {tab === 'poisson' && (
        <Card title="泊松极限定理：二项分布的稀有事件极限" subtitle="当 n→∞、p→0 且 np→λ 时，B(n,p) 收敛于 P(λ)">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-4">
              <Slider label="泊松强度 λ = np" value={pl} min={1} max={15} step={0.5} onChange={setPl} display={fmt(pl, 1)} />
              <Slider label="试验次数 n" value={pn} min={10} max={300} step={10} onChange={setPn} display={String(pn)} />
              <StatTile label="对应 p = λ / n" value={fmt(pl / pn, 5)} tone="blue" />
              <Formula className="text-[11px]">{'lim C(n,k)pᵏ(1−p)ⁿ⁻ᵏ = λᵏe^{−λ}/k!'}</Formula>
              <Note title="适用条件">n 较大（≥20）、p 较小（≤0.1）且 λ=np 适中时，用泊松分布近似二项可大幅简化计算。</Note>
            </div>
            <div className="lg:col-span-8">
              <CurveChart
                series={[
                  { name: `P(${fmt(pl, 1)}) 泊松精确`, color: '#7c3aed', points: Array.from({ length: Math.ceil(pl * 2.2) + 2 }, (_, k) => [k, poissonPmf(k, pl)]) },
                  { name: `B(${pn}, ${fmt(pl / pn, 3)}) 二项`, color: '#2563eb', points: Array.from({ length: Math.min(pn, Math.ceil(pl * 2.2) + 2) }, (_, k) => [k, binomPmf(k, pn, pl / pn)]) },
                ]}
                options={{ height: 260, yLabel: '概率', xLabel: 'k', formatX: v => fmt(v, 0) }}
              />
              <div className="mt-2"><Legend items={[{ name: '泊松极限分布', color: '#7c3aed' }, { name: '二项分布', color: '#2563eb' }]} /></div>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
