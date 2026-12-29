import React, { useMemo, useState } from 'react'
import { Card, ModuleHeader, SliceTabs, Slider, Formula, StatTile, Badge, Note, MiniTable, SectionLabel } from '../components/ui'
import { Heatmap, ScatterChart, CurveChart, Legend } from '../components/charts'
import { fmt, mulberry32, randNormal, comb, poissonPmf } from '../lib/stats'
import type { SharedState } from '../types'

type Tab = 'joint' | 'conditional' | 'independence' | 'bivariate'

const XVALS = [0, 1, 2]
const YVALS = [0, 1, 2]

function normalize(m: number[][]) {
  const s = m.flat().reduce((a, b) => a + Math.max(0, b), 0) || 1
  return m.map(r => r.map(v => Math.max(0, v) / s))
}

export default function M05Multivariate({ go }: SharedState) {
  const [tab, setTab] = useState<Tab>('joint')
  const [preset, setPreset] = useState<'independent' | 'dependent' | 'custom'>('dependent')
  const [rho, setRho] = useState(0.65)
  const [condY, setCondY] = useState(1)
  const [conv, setConv] = useState<'poisson' | 'binomial'>('poisson')
  const [lam1, setLam1] = useState(2)
  const [lam2, setLam2] = useState(3)
  const [bn, setBn] = useState(6)
  const [custom, setCustom] = useState<number[][]>([
    [0.18, 0.10, 0.04],
    [0.10, 0.20, 0.08],
    [0.04, 0.08, 0.18],
  ])

  const joint = useMemo(() => {
    if (preset === 'custom') return normalize(custom)
    if (preset === 'independent') {
      const px = [0.2, 0.5, 0.3], py = [0.3, 0.4, 0.3]
      return normalize(px.map(a => py.map(b => a * b)))
    }
    return normalize([
      [0.22, 0.12, 0.03],
      [0.10, 0.16, 0.10],
      [0.02, 0.10, 0.15],
    ])
  }, [preset, custom])

  const rowMarg = joint.map(r => r.reduce((a, b) => a + b, 0))
  const colMarg = YVALS.map((_, j) => joint.reduce((s, r) => s + r[j], 0))
  const ex = XVALS.reduce((s, x, i) => s + x * rowMarg[i], 0)
  const ey = YVALS.reduce((s, y, j) => s + y * colMarg[j], 0)
  const exy = XVALS.reduce((s, x, i) => s + YVALS.reduce((t, y, j) => t + x * y * joint[i][j], 0), 0)
  const cov = exy - ex * ey
  const vx = XVALS.reduce((s, x, i) => s + x * x * rowMarg[i], 0) - ex * ex
  const vy = YVALS.reduce((s, y, j) => s + y * y * colMarg[j], 0) - ey * ey
  const corr = vx && vy ? cov / Math.sqrt(vx * vy) : 0
  const chi2Indep = joint.reduce((s, r, i) => s + YVALS.reduce((t, _, j) => {
    const e = rowMarg[i] * colMarg[j]
    return t + (e > 1e-9 ? (r[j] - e) ** 2 / e : 0)
  }, 0), 0)

  const bivar = useMemo(() => {
    const rng = mulberry32(9876)
    const pts: [number, number][] = []
    for (let i = 0; i < 380; i++) {
      const u = randNormal(rng), v = randNormal(rng)
      pts.push([u, rho * u + Math.sqrt(1 - rho * rho) * v])
    }
    const grid: number[][] = []
    for (let i = 0; i < 7; i++) {
      const row: number[] = []
      for (let j = 0; j < 7; j++) {
        const x = -2.4 + i * 0.8, y = -2.4 + j * 0.8
        row.push(Math.exp(-(x * x - 2 * rho * x * y + y * y) / (2 * (1 - rho * rho))) / (2 * Math.PI * Math.sqrt(1 - rho * rho)))
      }
      grid.push(row)
    }
    return { pts, grid }
  }, [rho])

  const convPts = useMemo(() => {
    const pts: [number, number][] = []
    const maxK = conv === 'poisson' ? Math.ceil(lam1 + lam2 + 12) : 2 * bn
    for (let k = 0; k <= maxK; k++) {
      let v = 0
      if (conv === 'poisson') {
        for (let i = 0; i <= k; i++) v += poissonPmf(i, lam1) * poissonPmf(k - i, lam2)
      } else {
        const p = 0.5
        for (let i = 0; i <= k; i++) v += comb(bn, i) * p ** bn * comb(bn, k - i) * p ** bn
      }
      pts.push([k, v])
    }
    return pts
  }, [conv, lam1, lam2, bn])

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第二层：概率与分布 · 模块 04"
        title="多维随机变量及其分布"
        desc="研究二维随机变量的联合分布、边缘分布、条件分布与独立性判定，通过联合概率矩阵、二维散点密度与卷积和分布直观呈现变量间的相依结构。"
        nextLabel="进入期望、方差与数字特征"
        onNext={() => go('06')}
      />

      <SliceTabs value={tab} onChange={setTab} items={[
        { id: 'joint', label: '联合分布矩阵' },
        { id: 'conditional', label: '边缘与条件分布' },
        { id: 'independence', label: '独立性与卷积' },
        { id: 'bivariate', label: '二维正态分布' },
      ]} />

      {tab === 'joint' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="二维离散联合分布律 pᵢⱼ = P(X=xᵢ, Y=yⱼ)" subtitle="联合分布热力图与边缘和切片"
            right={<SliceTabs value={preset} onChange={setPreset} items={[
              { id: 'dependent', label: '正相关样例' },
              { id: 'independent', label: '独立样例' },
              { id: 'custom', label: '自定义' },
            ]} />}>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <SectionLabel>联合分布热力矩阵</SectionLabel>
                <Heatmap rows={XVALS.map(x => `X=${x}`)} cols={YVALS.map(y => `Y=${y}`)} matrix={joint} color="#2563eb" />
              </div>
              <div>
                <SectionLabel>联合概率明细表（含边缘分布）</SectionLabel>
                <div className="overflow-x-auto">
                  <table className="w-full text-center text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="px-2 py-2">X \ Y</th>
                        {YVALS.map(y => <th key={y} className="px-2 py-2 font-mono">{y}</th>)}
                        <th className="px-2 py-2 font-semibold text-blue-700">pₓ(i)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {XVALS.map((x, i) => (
                        <tr key={x}>
                          <td className="px-2 py-2 font-mono text-slate-600">{x}</td>
                          {joint[i].map((v, j) => <td key={j} className="px-2 py-2 font-mono text-slate-800">{fmt(v, 3)}</td>)}
                          <td className="px-2 py-2 font-mono font-semibold text-blue-700">{fmt(rowMarg[i], 3)}</td>
                        </tr>
                      ))}
                      <tr className="border-t border-slate-200 font-semibold">
                        <td className="px-2 py-2 text-teal-700">pᵧ(j)</td>
                        {colMarg.map((v, j) => <td key={j} className="px-2 py-2 font-mono text-teal-700">{fmt(v, 3)}</td>)}
                        <td className="px-2 py-2 font-mono text-slate-900">1.000</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            {preset === 'custom' && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <SectionLabel>自定义 9 项联合概率（自动归一化）</SectionLabel>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {joint.flat().map((_, k) => {
                    const i = Math.floor(k / 3), j = k % 3
                    return <div key={k} className="rounded-md border border-slate-100 px-2 py-1.5">
                      <span className="text-[10px] text-slate-400">p({XVALS[i]},{YVALS[j]})</span>
                      <input type="number" min={0} max={1} step={0.01}
                        value={Number(custom[i][j].toFixed(2))}
                        onChange={e => {
                          const c = custom.map(r => [...r]); c[i][j] = parseFloat(e.target.value) || 0; setCustom(c)
                        }}
                        className="mt-0.5 w-full bg-transparent font-mono text-xs text-slate-800 outline-none" />
                    </div>
                  })}
                </div>
              </div>
            )}
          </Card>
          <div className="space-y-4 lg:col-span-5">
            <Card title="联合分布三大性质">
              <div className="space-y-2.5 text-xs">
                <Formula>∑ᵢ∑ⱼ pᵢⱼ = 1,  pᵢⱼ ≥ 0</Formula>
                <Formula>pₓ(i) = ∑ⱼ pᵢⱼ,  pᵧ(j) = ∑ᵢ pᵢⱼ</Formula>
                <Formula>∑ᵢ pₓ(i) = ∑ⱼ pᵧ(j) = 1</Formula>
              </div>
              <Note className="mt-3" title="二维连续型对照">
                联合密度 f(x,y) ≥ 0，∫∫f(x,y)dxdy = 1；边缘密度 fₓ(x)=∫f(x,y)dy，fᵧ(y)=∫f(x,y)dx。
              </Note>
            </Card>
            <Card title="当前分布矩摘要">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="E(X)" value={fmt(ex, 3)} tone="blue" />
                <StatTile label="E(Y)" value={fmt(ey, 3)} tone="teal" />
                <StatTile label="D(X)" value={fmt(vx, 3)} />
                <StatTile label="D(Y)" value={fmt(vy, 3)} />
                <StatTile label="E(XY)" value={fmt(exy, 3)} tone="violet" />
                <StatTile label="Cov(X,Y)" value={fmt(cov, 4)} tone="amber" />
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'conditional' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="条件分布切片 P(X = xᵢ | Y = yⱼ)" subtitle="选择条件 Y=yⱼ，观察 X 的条件概率分布如何变化">
            <SliceTabs className="mb-4" value={String(condY)} onChange={v => setCondY(Number(v))}
              items={YVALS.map(y => ({ id: String(y), label: `Y = ${y}` }))} />
            <CurveChart
              series={[{ name: `P(X|Y=${condY})`, color: '#7c3aed', points: XVALS.map((x, i) => [x, colMarg[condY] ? joint[i][condY] / colMarg[condY] : 0]) }]}
              options={{
                height: 220, xDomain: [-0.5, 2.5], yDomain: [0, 1.05], xLabel: 'X', yLabel: '条件概率',
                bars: XVALS.map((x, i) => ({ x, y: colMarg[condY] ? joint[i][condY] / colMarg[condY] : 0, color: '#7c3aed', width: 0.55 })),
                formatX: v => fmt(v, 0),
              }}
            />
            <div className="mt-3 space-y-1.5">
              {XVALS.map((x, i) => (
                <div key={x} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-1.5 text-xs">
                  <span className="font-mono text-slate-600">P(X={x} | Y={condY}) = p({x},{condY}) / pᵧ({condY})</span>
                  <span className="font-mono font-semibold text-violet-700">{fmt(colMarg[condY] ? joint[i][condY] / colMarg[condY] : 0, 4)}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card className="lg:col-span-5" title="边缘分布对比">
            <div className="space-y-4">
              <div>
                <SectionLabel>X 的边缘分布 pₓ(i)</SectionLabel>
                <CurveChart series={[{ name: 'pₓ', color: '#2563eb', points: XVALS.map((x, i) => [x, rowMarg[i]]) }]}
                  options={{ height: 145, xDomain: [-0.5, 2.5], yLabel: '概率', formatX: v => fmt(v, 0), bars: XVALS.map((x, i) => ({ x, y: rowMarg[i], color: '#2563eb', width: 0.5 })) }} />
              </div>
              <div>
                <SectionLabel>Y 的边缘分布 pᵧ(j)</SectionLabel>
                <CurveChart series={[{ name: 'pᵧ', color: '#0d9488', points: YVALS.map((y, j) => [y, colMarg[j]]) }]}
                  options={{ height: 145, xDomain: [-0.5, 2.5], yLabel: '概率', formatX: v => fmt(v, 0), bars: YVALS.map((y, j) => ({ x: y, y: colMarg[j], color: '#0d9488', width: 0.5 })) }} />
              </div>
              <Formula>E(X|Y=yⱼ) = ∑ᵢ xᵢ·P(X=xᵢ|Y=yⱼ)</Formula>
              <Note title="全期望公式">E[E(X|Y)] = E(X)，条件期望的期望等于无条件期望。</Note>
            </div>
          </Card>
        </div>
      )}

      {tab === 'independence' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6" title="独立性判定控制台" subtitle="检验 pᵢⱼ = pₓ(i)·pᵧ(j) 与 ρ = 0 的一致性">
            <div className="grid grid-cols-2 gap-3">
              <StatTile label="最大偏差 max|pᵢⱼ−pₓpᵧ|" value={fmt(Math.max(...joint.flatMap((r, i) => r.map((v, j) => Math.abs(v - rowMarg[i] * colMarg[j])))), 4)} tone="blue" />
              <StatTile label="χ² 独立性统计近似" value={fmt(chi2Indep, 4)} tone="teal" />
              <StatTile label="相关系数 ρ" value={fmt(corr, 4)} tone="violet" />
              <StatTile label="独立性结论" value={Math.abs(cov) < 1e-6 ? '独立' : '不独立'} tone={Math.abs(cov) < 1e-6 ? 'teal' : 'rose'} />
            </div>
            <Formula className="mt-4">Cov(X,Y) = E(XY) − E(X)E(Y) = {fmt(cov, 4)}</Formula>
            <Note className="mt-3" title="重要辨析">
              <strong>独立 ⇒ 不相关</strong>，但<strong>不相关 ⇏ 独立</strong>（仅对二维正态总体二者等价）。Cov(X,Y)=0 只说明无线性相关，可能存在非线性相依。
            </Note>
          </Card>
          <Card className="lg:col-span-6" title="独立随机变量和的卷积分布" subtitle="验证独立泊松/二项变量之和仍属同一分布族"
            right={<SliceTabs value={conv} onChange={setConv} items={[{ id: 'poisson', label: '泊松和可加性' }, { id: 'binomial', label: '二项可加性' }]} />}>
            <div className="grid gap-3 sm:grid-cols-2">
              {conv === 'poisson' ? <>
                <Slider label="λ₁" value={lam1} min={0.5} max={8} step={0.5} onChange={setLam1} display={fmt(lam1, 1)} />
                <Slider label="λ₂" value={lam2} min={0.5} max={8} step={0.5} onChange={setLam2} display={fmt(lam2, 1)} />
              </> : <>
                <Slider label="n₁ = n₂ = n" value={bn} min={2} max={12} step={1} onChange={setBn} display={String(bn)} />
                <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">p = 0.5，X+Y ~ B({2 * bn}, 0.5)</div>
              </>}
            </div>
            <div className="mt-3">
              <CurveChart series={[{ name: 'P(X+Y=k)', color: '#0d9488', points: convPts }]}
                options={{
                  height: 195, yLabel: '概率', xLabel: 'k', formatX: v => fmt(v, 0),
                  bars: convPts.map(([x, y]) => ({ x, y, color: '#0d9488', width: 0.65 })),
                }} />
            </div>
            <Formula className="mt-2">
              {conv === 'poisson'
                ? `X~P(${fmt(lam1,1)}), Y~P(${fmt(lam2,1)}) 独立 ⇒ X+Y ~ P(${fmt(lam1+lam2,1)})`
                : `X~B(${bn},0.5), Y~B(${bn},0.5) 独立 ⇒ X+Y ~ B(${2*bn},0.5)`}
            </Formula>
          </Card>
        </div>
      )}

      {tab === 'bivariate' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="二维正态散点切片与等高密度" subtitle="拖动相关系数 ρ，观察椭圆主轴旋转与离散形态">
            <Slider label="相关系数 ρ" value={rho} min={-0.95} max={0.95} step={0.05} onChange={setRho} display={fmt(rho, 2)} />
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <div>
                <SectionLabel>随机样本散点 (n=380)</SectionLabel>
                <ScatterChart points={bivar.pts} xDomain={[-3.5, 3.5]} yDomain={[-3.5, 3.5]} color="#2563eb" ellipse xLabel="X" yLabel="Y" />
              </div>
              <div>
                <SectionLabel>联合密度等高热力</SectionLabel>
                <Heatmap rows={['-2.4','-1.6','-0.8','0','0.8','1.6','2.4']} cols={['-2.4','-1.6','-0.8','0','0.8','1.6','2.4']}
                  matrix={bivar.grid} color="#0d9488" height={280} width={340} />
              </div>
            </div>
          </Card>
          <Card className="lg:col-span-5" title="二维正态 N(μ₁,μ₂,σ₁²,σ₂²,ρ)">
            <div className="space-y-2.5">
              <Formula>{'f(x,y) = exp{−Q/2(1−ρ²)} / (2πσ₁σ₂√(1−ρ²))'}</Formula>
              <Formula>Q = ((x−μ₁)/σ₁)² − 2ρ((x−μ₁)/σ₁)((y−μ₂)/σ₂) + ((y−μ₂)/σ₂)²</Formula>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <StatTile label="相关系数 ρ" value={fmt(rho, 2)} tone="blue" />
                <StatTile label="判定" value={Math.abs(rho) < 0.001 ? '独立' : '相关'} tone={Math.abs(rho) < 0.001 ? 'teal' : 'amber'} />
              </div>
              <Note title="二维正态独有性质">
                对二维正态分布，X 与 Y 相互独立 <strong>⇔</strong> ρ = 0（不相关）。其边缘分布仍为正态：X~N(μ₁,σ₁²)，Y~N(μ₂,σ₂²)。
              </Note>
              <MiniTable
                headers={['ρ 取值', '散点形态', '相关性']}
                rows={[
                  ['ρ → 1', '强正线性', '高度正相关'],
                  ['ρ = 0', '圆形对称散布', '独立（正态情形）'],
                  ['ρ → −1', '强负线性', '高度负相关'],
                ]}
              />
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
