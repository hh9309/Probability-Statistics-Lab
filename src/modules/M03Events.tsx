import React, { useMemo, useState } from 'react'
import { Play, RotateCcw } from 'lucide-react'
import { Card, ModuleHeader, SliceTabs, Slider, Formula, StatTile, Badge, Note, MiniTable, SectionLabel, ActionButton } from '../components/ui'
import { VennDiagram, ProbTree, CurveChart } from '../components/charts'
import { comb, fmt, mulberry32 } from '../lib/stats'
import type { SharedState } from '../types'

type Tab = 'venn' | 'bayes' | 'total' | 'classical'

export default function M03Events({ go }: SharedState) {
  const [tab, setTab] = useState<Tab>('venn')
  // Venn
  const [pa, setPa] = useState(0.55)
  const [pb, setPb] = useState(0.45)
  const [pabRaw, setPabRaw] = useState(0.2)
  const pab = Math.max(0, Math.min(pa, pb, Math.min(pa, pb) - Math.max(0, pa + pb - 1), pabRaw))
  // Bayes / 医学筛查
  const [prior, setPrior] = useState(0.01)
  const [sens, setSens] = useState(0.95)   // P(+|D)
  const [spec, setSpec] = useState(0.90)   // P(-|~D)
  const fpr = 1 - spec
  const pPos = prior * sens + (1 - prior) * fpr
  const posterior = (prior * sens) / (pPos || 1)
  // 全概率
  const [weights, setWeights] = useState([0.5, 0.3, 0.2])
  const [likes, setLikes] = useState([0.02, 0.05, 0.12])
  const totalP = weights.reduce((s, w, i) => s + w * likes[i], 0)
  // 古典概型 超几何
  const [N, setN] = useState(10)
  const [K, setK] = useState(4)
  const [nn, setNn] = useState(3)
  const [kk, setKk] = useState(2)
  const hyperP = comb(K, kk) * comb(N - K, nn - kk) / (comb(N, nn) || 1)
  // 蒙特卡洛
  const [trials, setTrials] = useState(5000)
  const [mcResult, setMcResult] = useState<{ freq: number; theory: number; series: [number, number][] } | null>(null)

  const bayesCurve = useMemo(() => {
    const pts: [number, number][] = []
    for (let pr = 0.001; pr <= 0.2; pr += 0.002) {
      const denom = pr * sens + (1 - pr) * fpr
      pts.push([pr, denom ? (pr * sens) / denom : 0])
    }
    return pts
  }, [sens, fpr])

  const runMC = () => {
    const rng = mulberry32(1234 + trials)
    let hit = 0
    const series: [number, number][] = []
    const theory = hyperP
    for (let i = 1; i <= trials; i++) {
      // 无放回抽取 nn 件，命中 kk 件红球
      const pool = Array.from({ length: N }, (_, j) => j < K)
      let red = 0
      for (let t = 0; t < nn; t++) {
        const idx = Math.floor(rng() * pool.length)
        if (pool[idx]) red++
        pool.splice(idx, 1)
      }
      if (red === kk) hit++
      if (i % Math.max(1, Math.floor(trials / 80)) === 0) series.push([i, hit / i])
    }
    setMcResult({ freq: hit / trials, theory, series })
  }

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第二层：概率与分布 · 模块 03"
        title="随机事件与概率计算"
        desc="研究事件关系与运算、条件概率、全概率公式及贝叶斯公式，通过韦恩图、概率树与蒙特卡洛频率模拟直观验证概率逻辑。"
        nextLabel="进入一维随机变量及其分布"
        onNext={() => go('04')}
      />

      <SliceTabs
        value={tab} onChange={setTab}
        items={[
          { id: 'venn', label: '事件关系与运算' },
          { id: 'bayes', label: '条件概率与贝叶斯' },
          { id: 'total', label: '全概率公式' },
          { id: 'classical', label: '古典概型与随机模拟' },
        ]}
      />

      {tab === 'venn' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="事件关系韦恩图切片" subtitle="拖动概率参数，观察并、交、差与对立事件的联动">
            <VennDiagram pa={pa} pb={pb} pab={pab} />
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Slider label="P(A)" value={pa} min={0.05} max={0.95} step={0.01} onChange={setPa} display={fmt(pa, 2)} />
              <Slider label="P(B)" value={pb} min={0.05} max={0.95} step={0.01} onChange={setPb} display={fmt(pb, 2)} />
              <Slider label="P(A∩B) 目标" value={pabRaw} min={0} max={0.9} step={0.01} onChange={setPabRaw} display={fmt(pab, 2)} />
            </div>
            <p className="mt-2 text-[11px] text-slate-400">交集自动受 P(A∩B) ≤ min(P(A),P(B)) 与 P(A∪B) ≤ 1 约束，当前有效交集 = {fmt(pab, 3)}</p>
          </Card>
          <div className="space-y-4 lg:col-span-5">
            <Card title="事件运算概率输出">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="并集 P(A∪B)" value={fmt(pa + pb - pab, 4)} tone="blue" />
                <StatTile label="交集 P(AB)" value={fmt(pab, 4)} tone="teal" />
                <StatTile label="差集 P(A−B)" value={fmt(pa - pab, 4)} tone="violet" />
                <StatTile label="对立 P(Ā∩B̄)" value={fmt(1 - pa - pb + pab, 4)} tone="amber" />
                <StatTile label="条件 P(B|A)" value={pa ? fmt(pab / pa, 4) : '—'} />
                <StatTile label="独立判定" value={Math.abs(pab - pa * pb) < 1e-6 ? '独立' : '不独立'} tone={Math.abs(pab - pa * pb) < 1e-6 ? 'teal' : 'rose'} />
              </div>
            </Card>
            <Card title="核心运算恒等式">
              <div className="space-y-2.5">
                <Formula>P(A∪B) = P(A) + P(B) − P(AB)</Formula>
                <Formula>P(A−B) = P(A) − P(AB)</Formula>
                <Formula>P(B|A) = P(AB) / P(A)</Formula>
                <Note title="独立性判别">
                  A、B 独立 ⇔ P(AB) = P(A)P(B)。当 P(A)&gt;0 时等价于 P(B|A)=P(B)。注意<strong>互斥 ≠ 独立</strong>：若 P(A),P(B)&gt;0 且互斥，则 P(AB)=0≠P(A)P(B)。
                </Note>
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'bayes' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7" title="贝叶斯后验概率推演（CASE-05 医学筛查）" subtitle="低患病率下假阳性悖论的定量拆解">
              <ProbTree prior={prior} likA={sens} likNotA={fpr} labelA="D" labelB="+" />
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <Slider label="先验患病率 P(D)" value={prior} min={0.001} max={0.3} step={0.001} onChange={setPrior} display={fmt(prior * 100, 1) + '%'} />
                <Slider label="灵敏度 P(+|D)" value={sens} min={0.5} max={0.999} step={0.001} onChange={setSens} display={fmt(sens * 100, 1) + '%'} />
                <Slider label="特异度 P(−|D̄)" value={spec} min={0.5} max={0.999} step={0.001} onChange={setSpec} display={fmt(spec * 100, 1) + '%'} />
              </div>
            </Card>
            <Card className="lg:col-span-5" title="后验诊断输出">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="阳性总概率 P(+)" value={fmt(pPos * 100, 2) + '%'} tone="blue" />
                <StatTile label="后验 P(D|+)" value={fmt(posterior * 100, 2) + '%'} tone="rose" />
                <StatTile label="阴性后验 P(D|−)" value={fmt((prior * (1 - sens)) / ((prior * (1 - sens) + (1 - prior) * spec) || 1) * 100, 2) + '%'} tone="teal" />
                <StatTile label="假阳性占比" value={fmt(((1 - prior) * fpr) / (pPos || 1) * 100, 1) + '%'} tone="amber" />
              </div>
              <div className="mt-4">
                <Formula>P(D|+) = P(D)P(+|D) / [P(D)P(+|D) + P(D̄)P(+|D̄)]</Formula>
              </div>
              <Note className="mt-3" title="假阳性悖论">
                即使灵敏度 {fmt(sens * 100, 0)}%、特异度 {fmt(spec * 100, 0)}%，当患病率仅 {fmt(prior * 100, 1)}% 时，检出阳性后真实患病概率只有 <strong>{fmt(posterior * 100, 1)}%</strong>——健康人群基数庞大导致假阳性数量远超真阳性。
              </Note>
            </Card>
          </div>
          <Card title="先验患病率 → 阳性预测值（PPV）敏感性曲线" subtitle="切片观察不同人群患病率下同一试剂的诊断价值">
            <CurveChart
              series={[{ name: 'P(D|+)', color: '#e11d48', points: bayesCurve, area: true, fillOpacity: 0.1 }]}
              options={{
                height: 210, xDomain: [0, 0.2],
                formatX: v => fmt(v * 100, 0) + '%', formatY: v => fmt(v * 100, 0) + '%',
                xLabel: '先验患病率 P(D)', yLabel: '阳性预测值 P(D|+)',
                markers: [{ x: prior, y: posterior, color: '#2563eb', label: '当前' }],
              }}
            />
          </Card>
        </div>
      )}

      {tab === 'total' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="完备事件组与全概率公式沙盘" subtitle="三个互斥完备原因 A₁, A₂, A₃ 共同导致结果 B">
            <div className="space-y-4">
              {[0, 1, 2].map(i => (
                <div key={i} className="rounded-lg border border-slate-100 bg-slate-50/70 px-4 py-3">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>原因 A{i + 1}</span>
                    <span className="font-mono text-blue-700">P(A{i + 1})P(B|A{i + 1}) = {fmt(weights[i] * likes[i], 4)}</span>
                  </div>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <Slider label="P(Aᵢ)" value={weights[i]} min={0} max={1} step={0.01} onChange={v => {
                      const w = [...weights]; w[i] = v
                      const s = w.reduce((a, b) => a + b, 0) || 1
                      setWeights(w.map(x => x / s))
                    }} display={fmt(weights[i], 2)} />
                    <Slider label="P(B|Aᵢ)" value={likes[i]} min={0} max={1} step={0.01} onChange={v => {
                      const l = [...likes]; l[i] = v; setLikes(l)
                    }} display={fmt(likes[i], 2)} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <Formula>P(B) = ∑ᵢ₌₁³ P(Aᵢ)P(B|Aᵢ) = {fmt(totalP, 4)}</Formula>
            </div>
          </Card>
          <Card className="lg:col-span-5" title="各原因后验贡献切片" subtitle="由贝叶斯公式反推结果 B 来自各原因的概率">
            <div className="space-y-3">
              {[0, 1, 2].map(i => {
                const post = (weights[i] * likes[i]) / (totalP || 1)
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700">P(A{i + 1}|B)</span>
                      <span className="font-mono font-semibold text-slate-800">{fmt(post * 100, 2)}%</span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full" style={{ width: `${post * 100}%`, background: ['#2563eb', '#0d9488', '#7c3aed'][i] }} />
                    </div>
                  </div>
                )
              })}
            </div>
            <Note className="mt-5" title="公式结构">
              全概率公式是<strong>由因求果</strong>的加权平均；贝叶斯公式是<strong>由果溯因</strong>的后验更新。二者共享同一分子 P(Aᵢ)P(B|Aᵢ)，分母即全概率 P(B)。
            </Note>
          </Card>
        </div>
      )}

      {tab === 'classical' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="古典概型 · 超几何分布计算器" subtitle="袋中 N 个球含 K 个红球，无放回取 n 个恰有 k 个红球">
            <div className="grid gap-4 sm:grid-cols-2">
              <Slider label="总球数 N" value={N} min={6} max={20} step={1} onChange={v => setN(v)} display={String(N)} />
              <Slider label="红球数 K" value={K} min={1} max={N} step={1} onChange={v => setK(v)} display={String(K)} />
              <Slider label="抽取数 n" value={nn} min={1} max={Math.min(6, N)} step={1} onChange={v => setNn(v)} display={String(nn)} />
              <Slider label="目标红球数 k" value={kk} min={0} max={Math.min(K, nn)} step={1} onChange={v => setKk(v)} display={String(kk)} />
            </div>
            <div className="mt-4 space-y-2">
              <Formula>P(X = k) = C(K,k)·C(N−K, n−k) / C(N,n) = {fmt(hyperP, 5)}</Formula>
              <div className="flex flex-wrap gap-2">
                <ActionButton onClick={runMC} icon={<Play className="h-3.5 w-3.5" />}>运行 {trials.toLocaleString()} 次蒙特卡洛模拟</ActionButton>
                <ActionButton onClick={() => setMcResult(null)} variant="outline" icon={<RotateCcw className="h-3.5 w-3.5" />}>清空</ActionButton>
              </div>
              <Slider label="模拟次数" value={trials} min={500} max={20000} step={500} onChange={setTrials} display={trials.toLocaleString()} />
            </div>
          </Card>
          <div className="space-y-4 lg:col-span-5">
            <Card title="频率收敛验证">
              {mcResult ? <>
                <div className="grid grid-cols-3 gap-2">
                  <StatTile label="理论概率" value={fmt(mcResult.theory, 4)} tone="blue" />
                  <StatTile label="模拟频率" value={fmt(mcResult.freq, 4)} tone="teal" />
                  <StatTile label="绝对误差" value={fmt(Math.abs(mcResult.freq - mcResult.theory), 4)} tone="amber" />
                </div>
                <div className="mt-3">
                  <CurveChart
                    series={[
                      { name: '累计频率', color: '#2563eb', points: mcResult.series },
                      { name: '理论概率', color: '#0d9488', points: [[mcResult.series[0]?.[0] ?? 0, mcResult.theory], [mcResult.series[mcResult.series.length - 1]?.[0] ?? trials, mcResult.theory]], dashed: true },
                    ]}
                    options={{ height: 185, yDomain: [0, Math.max(0.2, mcResult.theory * 1.8)], xLabel: '模拟次数', yLabel: '频率' }}
                  />
                </div>
              </> : <div className="flex h-40 items-center justify-center text-xs text-slate-400">点击左侧运行蒙特卡洛模拟，观察频率依大数定律逼近理论概率</div>}
            </Card>
            <Card title="几何概型速览">
              <MiniTable
                headers={['模型', '样本空间度量', '概率表达']}
                rows={[
                  ['会面问题', '时间正方形 [0,T]²', 'P(|x−y|≤t) = 1−(1−t/T)²'],
                  ['蒲丰投针', '角度 × 距离', 'P = 2l/(πd) ⇒ π̂ = 2l/(d·P)'],
                  ['随机点落圆', '面积比', 'P = S_A / S_Ω'],
                ]}
              />
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
