import React, { useMemo, useState } from 'react'
import { Card, ModuleHeader, SliceTabs, Slider, Formula, StatTile, Badge, Note, MiniTable, SectionLabel } from '../components/ui'
import { CurveChart, ScatterChart, Legend } from '../components/charts'
import { fmt, normCdf, mulberry32, randNormal, mean, covariance, correlation, std } from '../lib/stats'
import { DIST_META } from '../lib/stats'
import type { SharedState } from '../types'

type Tab = 'moments' | 'cov' | 'chebyshev' | 'table'

export default function M06Moments({ go }: SharedState) {
  const [tab, setTab] = useState<Tab>('moments')
  // 自定义离散分布
  const [xs, setXs] = useState([-2, -1, 1, 3])
  const [ps, setPs] = useState([0.15, 0.25, 0.35, 0.25])
  // 协方差
  const [rho, setRho] = useState(0.72)
  const [a, setA] = useState(2)
  const [b, setB] = useState(-1)
  // 切比雪夫
  const [k, setK] = useState(1.5)

  const dist = useMemo(() => {
    const s = ps.reduce((u, v) => u + Math.max(0, v), 0) || 1
    const p = ps.map(v => Math.max(0, v) / s)
    const ex = xs.reduce((u, x, i) => u + x * p[i], 0)
    const ex2 = xs.reduce((u, x, i) => u + x * x * p[i], 0)
    const varx = ex2 - ex * ex
    const m3 = xs.reduce((u, x, i) => u + (x - ex) ** 3 * p[i], 0)
    const m4 = xs.reduce((u, x, i) => u + (x - ex) ** 4 * p[i], 0)
    const skew = varx > 0 ? m3 / varx ** 1.5 : 0
    const kurt = varx > 0 ? m4 / varx ** 2 - 3 : 0
    return { p, ex, ex2, varx, skew, kurt, sigma: Math.sqrt(varx) }
  }, [xs, ps])

  const covData = useMemo(() => {
    const rng = mulberry32(31415)
    const X: number[] = [], Y: number[] = []
    for (let i = 0; i < 600; i++) {
      const u = randNormal(rng), v = randNormal(rng)
      X.push(u)
      Y.push(rho * u + Math.sqrt(1 - rho * rho) * v)
    }
    const mx = mean(X), my = mean(Y)
    const cov = covariance(X, Y), corr = correlation(X, Y)
    const slope = cov / (std(X) ** 2 || 1)
    const intercept = my - slope * mx
    const varComb = a * a * std(X, true) ** 2 + b * b * std(Y, true) ** 2 + 2 * a * b * cov
    return { pts: X.map((x, i) => [x, Y[i]] as [number, number]), slope, intercept, cov, corr, varComb }
  }, [rho, a, b])

  const cheb = useMemo(() => {
    const pts: [number, number, number][] = []
    for (let kk = 0.6; kk <= 3.5; kk += 0.05) {
      pts.push([kk, Math.min(1, 1 / (kk * kk)), 2 * (1 - normCdf(kk))])
    }
    return pts
  }, [])

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第三层：数字特征与极限 · 模块 06"
        title="数学期望、方差与数字特征"
        desc="实现期望、方差、协方差、相关系数、偏度与峰度的计算与分析，理解线性组合方差、切比雪夫不等式与不相关/独立的本质区别。"
        nextLabel="进入大数定律与中心极限定理"
        onNext={() => go('07')}
      />

      <SliceTabs value={tab} onChange={setTab} items={[
        { id: 'moments', label: '期望与方差计算' },
        { id: 'cov', label: '协方差与相关系数' },
        { id: 'chebyshev', label: '切比雪夫不等式' },
        { id: 'table', label: '分布数字特征速查' },
      ]} />

      {tab === 'moments' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="自定义离散分布数字特征计算器" subtitle="编辑取值 xᵢ 与权重 pᵢ（自动归一化），实时追踪各阶矩">
            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="px-2 py-2">i</th>
                    <th className="px-2 py-2">取值 xᵢ</th>
                    <th className="px-2 py-2">概率 pᵢ</th>
                    <th className="px-2 py-2">xᵢ·pᵢ</th>
                    <th className="px-2 py-2">xᵢ²·pᵢ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {xs.map((x, i) => (
                    <tr key={i}>
                      <td className="px-2 py-2 font-mono text-slate-400">{i + 1}</td>
                      <td className="px-2 py-1.5">
                        <input type="number" step={0.5} value={x} onChange={e => {
                          const v = [...xs]; v[i] = parseFloat(e.target.value) || 0; setXs(v)
                        }} className="w-16 rounded border border-slate-200 px-2 py-1 text-center font-mono text-slate-800 outline-none focus:border-blue-400" />
                      </td>
                      <td className="px-2 py-1.5">
                        <input type="number" min={0} step={0.05} value={Number(ps[i].toFixed(2))} onChange={e => {
                          const v = [...ps]; v[i] = parseFloat(e.target.value) || 0; setPs(v)
                        }} className="w-16 rounded border border-slate-200 px-2 py-1 text-center font-mono text-slate-800 outline-none focus:border-blue-400" />
                      </td>
                      <td className="px-2 py-2 font-mono text-blue-700">{fmt(x * dist.p[i], 4)}</td>
                      <td className="px-2 py-2 font-mono text-teal-700">{fmt(x * x * dist.p[i], 4)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 font-semibold">
                    <td className="px-2 py-2 text-slate-500" colSpan={2}>合计 ∑</td>
                    <td className="px-2 py-2 font-mono text-slate-800">{fmt(dist.p.reduce((a, b) => a + b, 0), 3)}</td>
                    <td className="px-2 py-2 font-mono text-blue-700">{fmt(dist.ex, 4)}</td>
                    <td className="px-2 py-2 font-mono text-teal-700">{fmt(dist.ex2, 4)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="mt-4 space-y-2">
              <Formula>E(X) = ∑xᵢpᵢ = {fmt(dist.ex, 4)}</Formula>
              <Formula>D(X) = E(X²) − [E(X)]² = {fmt(dist.ex2, 4)} − ({fmt(dist.ex, 4)})² = <strong>{fmt(dist.varx, 4)}</strong></Formula>
            </div>
          </Card>
          <div className="space-y-4 lg:col-span-5">
            <Card title="各阶数字特征输出">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="期望 E(X)" value={fmt(dist.ex, 4)} tone="blue" />
                <StatTile label="方差 D(X)" value={fmt(dist.varx, 4)} tone="teal" />
                <StatTile label="标准差 σ(X)" value={fmt(dist.sigma, 4)} tone="violet" />
                <StatTile label="二阶原点矩 E(X²)" value={fmt(dist.ex2, 4)} />
                <StatTile label="偏度 Skewness" value={fmt(dist.skew, 3)} tone="amber" />
                <StatTile label="峰度 Kurtosis" value={fmt(dist.kurt, 3)} tone="rose" />
              </div>
              <Note className="mt-4" title="性质速记">
                E(aX+b) = aE(X)+b；D(aX+b) = a²D(X)；D(X) = E(X²) − [E(X)]² 是计算方差最常用的展开式。
              </Note>
            </Card>
            <Card title="分布形态散点示意">
              <CurveChart
                series={[{ name: 'pᵢ', color: '#2563eb', points: xs.map((x, i) => [x, dist.p[i]]) }]}
                options={{ height: 150, yLabel: 'pᵢ', xLabel: 'xᵢ',
                  bars: xs.map((x, i) => ({ x, y: dist.p[i], color: '#2563eb', width: 0.45 })),
                  vLines: [{ x: dist.ex, color: '#e11d48', label: 'E(X)' }] }}
              />
            </Card>
          </div>
        </div>
      )}

      {tab === 'cov' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="二维联合抽样散点与回归趋势" subtitle="样本量 n=600，理论相关系数 ρ 可调">
            <Slider label="理论相关系数 ρ" value={rho} min={-0.95} max={0.95} step={0.05} onChange={setRho} display={fmt(rho, 2)} />
            <div className="mt-3">
              <ScatterChart points={covData.pts} xDomain={[-3.5, 3.5]} yDomain={[-3.5, 3.5]}
                line={{ slope: covData.slope, intercept: covData.intercept }} xLabel="X" yLabel="Y" />
            </div>
            <div className="mt-2"><Legend items={[{ name: '联合样本', color: '#2563eb' }, { name: '最小二乘趋势线', color: '#e11d48', dashed: true }]} /></div>
          </Card>
          <div className="space-y-4 lg:col-span-5">
            <Card title="协方差与相关系数">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="样本 Cov(X,Y)" value={fmt(covData.cov, 4)} tone="blue" />
                <StatTile label="样本相关系数 r" value={fmt(covData.corr, 4)} tone="teal" />
              </div>
              <Formula className="mt-3">Cov(X,Y) = E(XY) − E(X)E(Y)</Formula>
              <Formula>ρXY = Cov(X,Y) / (σxσy) ∈ [−1, 1]</Formula>
            </Card>
            <Card title="线性组合方差的风控意义" subtitle="D(aX + bY) 切片调节">
              <div className="grid gap-3 sm:grid-cols-2">
                <Slider label="权重 a" value={a} min={-3} max={3} step={0.1} onChange={setA} display={fmt(a, 1)} />
                <Slider label="权重 b" value={b} min={-3} max={3} step={0.1} onChange={setB} display={fmt(b, 1)} />
              </div>
              <Formula className="mt-3">D({fmt(a,1)}X {b < 0 ? '−' : '+'} {fmt(Math.abs(b),1)}Y) = a²D(X) + b²D(Y) + 2ab·Cov(X,Y) = <strong>{fmt(covData.varComb, 4)}</strong></Formula>
              <Note className="mt-3" title="资产组合启示">
                当 ρ &lt; 0 时交叉项 2ab·Cov 为负，可有效降低组合方差（对冲）；ρ = 1 时 D(aX+bY) = (aσx+bσy)² 达到最大。
              </Note>
            </Card>
          </div>
        </div>
      )}

      {tab === 'chebyshev' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="切比雪夫不等式上界 vs 正态分布真实尾概率" subtitle="普适上界无需分布信息，但通常较为保守">
            <Slider label="偏离倍数 k（σ）" value={k} min={0.7} max={3.5} step={0.05} onChange={setK} display={fmt(k, 2) + 'σ'} />
            <div className="mt-3">
              <CurveChart
                series={[
                  { name: '切比雪夫上界 1/k²', color: '#e11d48', points: cheb.map(p => [p[0], p[1]] as [number, number]) },
                  { name: '正态真实尾概率', color: '#2563eb', points: cheb.map(p => [p[0], p[2]] as [number, number]), area: true, fillOpacity: 0.1 },
                ]}
                options={{
                  height: 235, xDomain: [0.6, 3.5], xLabel: 'k', yLabel: '概率',
                  vLines: [{ x: k, color: '#94a3b8' }],
                  markers: [{ x: k, y: Math.min(1, 1 / (k * k)), color: '#e11d48' }, { x: k, y: 2 * (1 - normCdf(k)), color: '#2563eb' }],
                }}
              />
            </div>
            <div className="mt-2"><Legend items={[{ name: '切比雪夫上界 min(1,1/k²)', color: '#e11d48' }, { name: 'N(0,1) 真实 P(|Z|≥k)', color: '#2563eb' }]} /></div>
          </Card>
          <Card className="lg:col-span-5" title="当前 k 值对比">
            <div className="grid grid-cols-1 gap-3">
              <StatTile label="切比雪夫上界 P(|X−μ|≥kσ) ≤ 1/k²" value={fmt(Math.min(1, 1 / (k * k)), 4)} tone="rose" />
              <StatTile label="正态分布真实尾概率" value={fmt(2 * (1 - normCdf(k)), 4)} tone="blue" />
              <StatTile label="上界 / 真实值" value={fmt(Math.min(1, 1 / (k * k)) / (2 * (1 - normCdf(k)) || 1), 2) + '×'} tone="amber" />
            </div>
            <Formula className="mt-4">P(|X − E(X)| ≥ ε) ≤ D(X) / ε²</Formula>
            <Note className="mt-3" title="理论价值">
              切比雪夫不等式对<strong>任意分布</strong>成立，是无分布假设下证明<strong>大数定律</strong>的核心工具；代价是上界往往偏宽松（如 k=2 时上界 0.25，而正态真实值仅约 0.0455）。
            </Note>
          </Card>
        </div>
      )}

      {tab === 'table' && (
        <Card title="七大分布期望与方差总览" subtitle="结合分布参数切片快速定位记忆锚点">
          <MiniTable
            headers={['分布', '记号', '参数条件', 'E(X)', 'D(X)', '记忆要点']}
            rows={DIST_META.map(d => [
              <span key="a" className="font-medium text-slate-800">{d.name}</span>,
              <span key="b" className="font-mono text-[11px]">{d.en}</span>,
              <span key="c" className="font-mono text-[11px] text-slate-500">{d.params}</span>,
              <span key="d" className="font-mono text-[11px] font-semibold text-blue-700">{d.expectation}</span>,
              <span key="e" className="font-mono text-[11px] font-semibold text-teal-700">{d.variance}</span>,
              <span key="f" className="text-[11px] text-slate-500">{d.note}</span>,
            ])}
          />
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-blue-100 bg-blue-50/50 px-3.5 py-3 text-xs text-blue-900"><Badge tone="blue">泊松</Badge><p className="mt-1.5">E(X)=D(X)=λ，是判断泊松性的第一特征。</p></div>
            <div className="rounded-lg border border-teal-100 bg-teal-50/50 px-3.5 py-3 text-xs text-teal-900"><Badge tone="teal">指数</Badge><p className="mt-1.5">σ = μ = 1/λ，变异系数恒等于 1。</p></div>
            <div className="rounded-lg border border-violet-100 bg-violet-50/50 px-3.5 py-3 text-xs text-violet-900"><Badge tone="violet">0-1</Badge><p className="mt-1.5">E(X)=p，D(X)=p(1−p)，方差在 p=0.5 取最大。</p></div>
          </div>
        </Card>
      )}
    </div>
  )
}
