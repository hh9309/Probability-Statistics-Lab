import React, { useMemo, useState } from 'react'
import { Card, ModuleHeader, SliceTabs, Slider, Formula, StatTile, Badge, Note, MiniTable, SectionLabel } from '../components/ui'
import { CurveChart, Legend } from '../components/charts'
import { binomPmf, poissonPmf, normPdf, expPdf, normCdf, fmt, DIST_META } from '../lib/stats'
import type { SharedState } from '../types'

const CHAIN = [
  { step: '01', name: '随机事件', sym: 'A, B ∈ F', expr: 'P(A) ≥ 0, P(Ω)=1', desc: '样本空间 Ω 上事件域的测度，满足可数可加性', color: '#2563eb' },
  { step: '02', name: '随机变量', sym: 'X: Ω → ℝ', expr: 'F(x) = P(X ≤ x)', desc: '把随机试验结果数值化，统一处理离散与连续情形', color: '#0d9488' },
  { step: '03', name: '概率分布', sym: 'pₖ / f(x)', expr: '∑pₖ = 1, ∫f(x)dx = 1', desc: '描述取值概率结构；分布函数 F(x) 单调不减右连续', color: '#7c3aed' },
  { step: '04', name: '数字特征', sym: 'E(X), D(X)', expr: 'ρ = Cov(X,Y)/(σxσy)', desc: '期望、方差、协方差刻画位置、离散与线性相关', color: '#d97706' },
  { step: '05', name: '统计推断', sym: 'X̄, S², θ̂', expr: 'θ̂ ± z_{α/2}·σ/√n', desc: '由样本反推总体：点估计、区间估计与假设检验', color: '#e11d48' },
]

const FORMULA_BOOK: Record<string, { title: string; items: { name: string; expr: string; note: string }[] }> = {
  axioms: {
    title: '概率公理与事件运算恒等式',
    items: [
      { name: '非负性与规范性', expr: '0 ≤ P(A) ≤ 1,  P(Ω) = 1,  P(∅) = 0', note: '概率测度的基本约束' },
      { name: '可数可加性', expr: 'Aᵢ 互不相容 ⇒ P(∪Aᵢ) = ∑P(Aᵢ)', note: '由有限可加性扩展到可数' },
      { name: '加法公式', expr: 'P(A∪B) = P(A) + P(B) − P(AB)', note: '一般两事件并集概率' },
      { name: '对立事件', expr: 'P(Ā) = 1 − P(A)', note: '正难则反的常用技巧' },
      { name: '条件概率', expr: 'P(B|A) = P(AB) / P(A),  P(A) > 0', note: '缩小样本空间后的概率' },
      { name: '全概率公式', expr: 'P(B) = ∑ᵢ P(Aᵢ)P(B|Aᵢ),  ∪Aᵢ = Ω', note: '完备事件组划分样本空间' },
      { name: '贝叶斯公式', expr: 'P(Aⱼ|B) = P(Aⱼ)P(B|Aⱼ) / ∑ᵢ P(Aᵢ)P(B|Aᵢ)', note: '由结果反推原因的后验概率' },
    ],
  },
  dist: {
    title: '常见分布与分布函数关系',
    items: [
      { name: '分布函数性质', expr: 'F(x) = P(X≤x); 0≤F≤1, 单调不减, 右连续', note: 'F(+∞)=1, F(−∞)=0' },
      { name: '离散与连续对应', expr: 'P(X=xₖ)=F(xₖ)−F(xₖ⁻);  f(x)=F′(x)', note: '密度是分布函数的导数' },
      { name: '二项分布', expr: 'X ~ B(n,p):  P(X=k) = C(n,k)pᵏ(1−p)ⁿ⁻ᵏ', note: 'n 次独立伯努利试验成功次数' },
      { name: '泊松分布', expr: 'X ~ P(λ):  P(X=k) = λᵏe^{−λ}/k!', note: '二项分布的稀有事件极限 np→λ' },
      { name: '指数分布', expr: 'X ~ E(λ):  f(x)=λe^{−λx}, F(x)=1−e^{−λx}', note: '无记忆性；与泊松过程对偶' },
      { name: '正态分布', expr: 'X ~ N(μ,σ²):  Z=(X−μ)/σ ~ N(0,1)', note: '标准化与 Φ(x) 查表' },
    ],
  },
  moments: {
    title: '数字特征与不等式',
    items: [
      { name: '数学期望', expr: 'E(X)=∑xₖpₖ / ∫xf(x)dx', note: '加权平均，线性性质 E(aX+bY)=aE(X)+bE(Y)' },
      { name: '方差', expr: 'D(X)=E(X²)−[E(X)]²', note: 'D(aX+b)=a²D(X)' },
      { name: '协方差', expr: 'Cov(X,Y)=E(XY)−E(X)E(Y)', note: 'Cov(X,Y)=0 ⇔ 不相关' },
      { name: '相关系数', expr: 'ρXY = Cov(X,Y)/√(D(X)D(Y)) ∈ [−1,1]', note: '|ρ|=1 ⇔ 几乎处处线性关系' },
      { name: '切比雪夫不等式', expr: 'P(|X−E(X)| ≥ ε) ≤ D(X)/ε²', note: '不依赖分布形态的普适界' },
      { name: '条件期望', expr: 'E(X|Y=y)=∑x·P(X=x|Y=y)', note: '全期望公式 E[E(X|Y)]=E(X)' },
    ],
  },
  inference: {
    title: '抽样分布与参数估计',
    items: [
      { name: '样本均值与方差', expr: 'X̄=∑Xᵢ/n,  S²=∑(Xᵢ−X̄)²/(n−1)', note: 'E(X̄)=μ, D(X̄)=σ²/n, E(S²)=σ²' },
      { name: '正态总体均值', expr: 'σ 已知: (X̄−μ)/(σ/√n) ~ N(0,1)', note: 'σ 未知: ~ t(n−1)' },
      { name: '正态总体方差', expr: '(n−1)S²/σ² ~ χ²(n−1)', note: 'X̄ 与 S² 相互独立' },
      { name: '两总体方差比', expr: 'S₁²/S₂² ~ F(n₁−1, n₂−1)', note: '方差齐性检验基础' },
      { name: '矩估计', expr: '令样本矩 Âₖ = 总体矩 E(Xᵏ)', note: '以样本矩替代理论矩' },
      { name: '极大似然估计', expr: 'θ̂ = argmax L(θ)=∏ f(Xᵢ;θ)', note: '求导解似然方程 ∂lnL/∂θ=0' },
    ],
  },
}

const EXAM_WEIGHTS = [
  { name: '随机事件与概率', pct: 9, color: '#2563eb' },
  { name: '一维随机变量与分布', pct: 21, color: '#0d9488' },
  { name: '多维随机变量与分布', pct: 20, color: '#0891b2' },
  { name: '数字特征', pct: 16, color: '#7c3aed' },
  { name: '大数定律与 CLT', pct: 6, color: '#d97706' },
  { name: '数理统计与参数估计', pct: 28, color: '#e11d48' },
]

export default function M01Theory({ go }: SharedState) {
  const [tab, setTab] = useState<'axioms' | 'dist' | 'moments' | 'inference'>('axioms')
  const [dist, setDist] = useState<'binomial' | 'poisson' | 'normal' | 'exponential'>('normal')
  const [p, setP] = useState(0.45)
  const [n, setN] = useState(12)
  const [lambda, setLambda] = useState(5)
  const [mu, setMu] = useState(0)
  const [sigma, setSigma] = useState(1.5)
  const [cut, setCut] = useState(1)

  const sandbox = useMemo(() => {
    if (dist === 'binomial') {
      const pts: [number, number][] = []
      for (let k = 0; k <= n; k++) pts.push([k, binomPmf(k, n, p)])
      let cdf = 0
      for (let k = 0; k <= Math.floor(cut); k++) cdf += binomPmf(k, n, p)
      return {
        pts, yLabel: 'P(X=k)', xMin: -0.4, xMax: n + 0.4,
        exp: n * p, var: n * p * (1 - p), prob: cdf,
        formula: 'P(X=k) = C(n,k)·pᵏ(1−p)ⁿ⁻ᵏ',
        shaded: [-0.4, Math.floor(cut) + 0.5],
      }
    }
    if (dist === 'poisson') {
      const hi = Math.max(15, Math.ceil(lambda * 2.2))
      const pts: [number, number][] = []
      for (let k = 0; k <= hi; k++) pts.push([k, poissonPmf(k, lambda)])
      let cdf = 0
      for (let k = 0; k <= Math.floor(cut); k++) cdf += poissonPmf(k, lambda)
      return {
        pts, yLabel: 'P(X=k)', xMin: -0.4, xMax: hi + 0.4,
        exp: lambda, var: lambda, prob: cdf,
        formula: 'P(X=k) = λᵏe^{−λ}/k!',
        shaded: [-0.4, Math.floor(cut) + 0.5],
      }
    }
    if (dist === 'exponential') {
      const pts: [number, number][] = []
      for (let x = 0; x <= 10; x += 0.1) pts.push([x, expPdf(x, lambda / 5)])
      return {
        pts, yLabel: 'f(x)', xMin: 0, xMax: 10,
        exp: 5 / lambda, var: (5 / lambda) ** 2,
        prob: 1 - Math.exp(-(lambda / 5) * Math.max(0, cut)),
        formula: 'f(x) = λe^{−λx},  x ≥ 0',
        shaded: [0, cut],
      }
    }
    const pts: [number, number][] = []
    for (let x = mu - 4.5 * sigma; x <= mu + 4.5 * sigma; x += 0.08) pts.push([x, normPdf(x, mu, sigma)])
    return {
      pts, yLabel: 'f(x)', xMin: mu - 4.5 * sigma, xMax: mu + 4.5 * sigma,
      exp: mu, var: sigma * sigma, prob: normCdf(cut, mu, sigma),
      formula: 'f(x) = (1/√(2π)σ)·exp{−(x−μ)²/(2σ²)}',
      shaded: [mu - 4.5 * sigma, cut],
    }
  }, [dist, p, n, lambda, mu, sigma, cut])

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第一层：理论与案例 · 模块 01"
        title="概率统计理论与代数模型"
        desc="建立从随机事件、随机变量、概率分布到数字特征与统计推断的严密数学模型，通过实时交互参数沙盘直观理解分布形态、概率累积与数字特征的联动机制。"
        nextLabel="进入六大实战案例库"
        onNext={() => go('02')}
      />

      {/* 概念主线 */}
      <div>
        <SectionLabel>概念代数主线 · 从随机性到统计推断</SectionLabel>
        <div className="mt-3 grid gap-3 md:grid-cols-5">
          {CHAIN.map((c, i) => (
            <div key={c.step} className="relative rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold" style={{ color: c.color }}>{c.step}</span>
                <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
              </div>
              <h4 className="mt-2 text-sm font-semibold text-slate-900">{c.name}</h4>
              <p className="mt-1 font-mono text-[11px] text-slate-500">{c.sym}</p>
              <div className="mt-2.5 rounded-md bg-slate-50 px-2 py-1.5 font-mono text-[10.5px] text-slate-700">{c.expr}</div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{c.desc}</p>
              {i < 4 && <span className="absolute -right-2.5 top-1/2 hidden -translate-y-1/2 rounded-full bg-white px-1 text-slate-300 md:block">›</span>}
            </div>
          ))}
        </div>
      </div>

      {/* 交互沙盘 + 核心公式切片 */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card
          className="lg:col-span-7"
          title="代数分布交互沙盘"
          subtitle="切换分布族并拖动参数，实时观察密度/分布律与 E(X)、D(X)、累积概率的联动"
          right={<SliceTabs
            value={dist}
            onChange={v => { setDist(v); setCut(v === 'binomial' ? n / 2 : v === 'poisson' ? lambda : v === 'exponential' ? 3 : 0) }}
            items={[
              { id: 'normal', label: '正态' },
              { id: 'binomial', label: '二项' },
              { id: 'poisson', label: '泊松' },
              { id: 'exponential', label: '指数' },
            ]}
          />}
        >
          <div className="grid gap-5 md:grid-cols-12">
            <div className="space-y-4 md:col-span-5">
              {dist === 'normal' && <>
                <Slider label="均值 μ" value={mu} min={-3} max={3} step={0.1} onChange={setMu} display={fmt(mu, 1)} />
                <Slider label="标准差 σ" value={sigma} min={0.3} max={3} step={0.1} onChange={setSigma} display={fmt(sigma, 1)} />
              </>}
              {dist === 'binomial' && <>
                <Slider label="试验次数 n" value={n} min={2} max={30} step={1} onChange={v => { setN(v); setCut(v / 2) }} display={String(n)} />
                <Slider label="成功概率 p" value={p} min={0.05} max={0.95} step={0.01} onChange={setP} display={fmt(p, 2)} />
              </>}
              {dist === 'poisson' && <Slider label="强度 λ" value={lambda} min={0.5} max={15} step={0.5} onChange={setLambda} display={fmt(lambda, 1)} />}
              {dist === 'exponential' && <Slider label="失效率 λ" value={lambda} min={0.5} max={6} step={0.1} onChange={setLambda} display={fmt(lambda, 1)} hint="图中采用 λ/5 以保证横轴尺度统一" />}
              <div className="border-t border-slate-100 pt-3">
                <Slider label="累积截点 x / k" value={cut} min={dist === 'normal' ? mu - 4 * sigma : dist === 'binomial' ? 0 : dist === 'poisson' ? 0 : 0}
                  max={dist === 'normal' ? mu + 4 * sigma : dist === 'binomial' ? n : dist === 'poisson' ? Math.max(15, Math.ceil(lambda * 2.2)) : 10}
                  step={dist === 'binomial' || dist === 'poisson' ? 1 : 0.1}
                  onChange={setCut} display={fmt(cut, dist === 'binomial' || dist === 'poisson' ? 0 : 1)} />
              </div>
              <Formula>{sandbox.formula}</Formula>
            </div>
            <div className="md:col-span-7">
              <CurveChart
                series={[{ name: dist === 'binomial' || dist === 'poisson' ? '分布律 pₖ' : '概率密度 f(x)', color: '#2563eb', points: sandbox.pts, area: true, fillOpacity: 0.1 }]}
                options={{
                  height: 225, xDomain: [sandbox.xMin, sandbox.xMax], yLabel: sandbox.yLabel,
                  xLabel: dist === 'binomial' || dist === 'poisson' ? 'k' : 'x',
                  bands: [{ x0: sandbox.shaded[0], x1: sandbox.shaded[1], color: '#2563eb', opacity: 0.14 }],
                  vLines: [{ x: cut, color: '#e11d48', label: '截点' }],
                }}
              />
              <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-blue-500/20" />阴影面积 = 累积概率</span>
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <StatTile label="数学期望 E(X)" value={fmt(sandbox.exp, 3)} tone="blue" />
            <StatTile label="方差 D(X)" value={fmt(sandbox.var, 3)} tone="teal" />
            <StatTile label={dist === 'binomial' || dist === 'poisson' ? 'P(X ≤ k)' : 'P(X ≤ x)'} value={fmt(sandbox.prob, 4)} tone="violet" />
          </div>
        </Card>

        <Card className="lg:col-span-5" title="核心公式与代数符号释义" subtitle="按考研数学三大知识块切片速查">
          <SliceTabs
            className="mb-3"
            value={tab}
            onChange={setTab}
            items={[
              { id: 'axioms', label: '概率公理' },
              { id: 'dist', label: '分布族' },
              { id: 'moments', label: '数字特征' },
              { id: 'inference', label: '抽样推断' },
            ]}
          />
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-800">{FORMULA_BOOK[tab].title}</p>
            {FORMULA_BOOK[tab].items.map((it, i) => (
              <div key={i} className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-700">{it.name}</span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-blue-800">{it.expr}</div>
                <div className="mt-0.5 text-[10.5px] text-slate-400">{it.note}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 常见分布谱系 + 考纲权重 */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7" title="七大核心分布谱系" subtitle="离散型 4 类 · 连续型 3 类，构成概率论计算的完整工具箱"
          right={<Badge tone="blue">分布速查</Badge>}>
          <MiniTable
            headers={['分布', '类型', '参数', 'E(X)', 'D(X)']}
            rows={DIST_META.map(d => [
              <span key="n" className="font-medium text-slate-800">{d.name}</span>,
              <Badge key="t" tone={d.type === '离散型' ? 'teal' : 'blue'}>{d.type}</Badge>,
              <span key="p" className="font-mono text-[11px]">{d.params}</span>,
              <span key="e" className="font-mono text-[11px] text-blue-700">{d.expectation}</span>,
              <span key="v" className="font-mono text-[11px] text-teal-700">{d.variance}</span>,
            ])}
          />
        </Card>
        <Card className="lg:col-span-5" title="考研数学三 · 概率统计考查权重" subtitle="基于历年真题考点分布的复习重心参考">
          <div className="space-y-3">
            {EXAM_WEIGHTS.map(w => (
              <div key={w.name}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700">{w.name}</span>
                  <span className="font-mono font-semibold text-slate-800">{w.pct}%</span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full" style={{ width: `${w.pct * 3}%`, background: w.color }} />
                </div>
              </div>
            ))}
          </div>
          <Note className="mt-4" title="复习建议">
            概率论与数理统计在数学三满分 150 分中通常占 30–35 分。其中<strong>多维随机变量分布</strong>与<strong>参数估计</strong>是解答题高频命题区，建议优先打通条件分布与极大似然估计两条主线。
          </Note>
        </Card>
      </div>
    </div>
  )
}
