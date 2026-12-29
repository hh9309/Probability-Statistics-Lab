import React, { useMemo, useState } from 'react'
import { Card, ModuleHeader, SliceTabs, Slider, Formula, StatTile, Badge, Note, MiniTable, SectionLabel, ActionButton } from '../components/ui'
import { CurveChart, IntervalChart, Legend } from '../components/charts'
import IntervalFlowAnim from '../components/IntervalFlowAnim'
import {
  fmt, mulberry32, randNormal, randExponential, randUniform, mean, variance, normQuantile, tQuantile, normPdf,
} from '../lib/stats'
import type { SharedState } from '../types'

type Tab = 'point' | 'evaluate' | 'interval' | 'size'

export default function M09Estimation({ go }: SharedState) {
  const [tab, setTab] = useState<Tab>('point')
  // 点估计
  const [pDist, setPDist] = useState<'exponential' | 'uniform' | 'poisson'>('exponential')
  const [pN, setPN] = useState(30)
  const [pTrue, setPTrue] = useState(0.5) // λ for exp, θ for uniform(0,θ), λ for poisson
  // 估计量评价
  const [eN, setEN] = useState(8)
  const [eReps, setEReps] = useState(2000)
  // 区间估计
  const [conf, setConf] = useState(0.95)
  const [iN, setIN] = useState(16)
  const [iSigmaKnown, setISigmaKnown] = useState(true)
  const [iReps, setIReps] = useState(24)
  const [seed, setSeed] = useState(42)
  // 样本量
  const [sSigma, setSSigma] = useState(12)
  const [sMargin, setSMargin] = useState(3)
  const [sConf, setSConf] = useState(0.95)

  const point = useMemo(() => {
    const rng = mulberry32(1001)
    const sample: number[] = []
    for (let i = 0; i < pN; i++) {
      if (pDist === 'exponential') sample.push(randExponential(rng, pTrue === 0 ? 0.5 : pTrue))
      else if (pDist === 'uniform') sample.push(randUniform(rng, 0, pTrue * 4))
      else {
        let k = 0, L = Math.exp(-pTrue * 4), p = 1
        do { k++; p *= rng() } while (p > L)
        sample.push(k - 1)
      }
    }
    const xbar = mean(sample)
    const theta = pDist === 'uniform' ? pTrue * 4 : pTrue * 4
    if (pDist === 'exponential') {
      return { sample, xbar, theta, mom: 1 / xbar, mle: 1 / xbar, target: pTrue,
        momExpr: 'λ̂_MM = 1/X̄', mleExpr: 'ℓ(λ)=n lnλ − λ∑Xᵢ ⇒ λ̂_MLE = 1/X̄', same: true }
    }
    if (pDist === 'uniform') {
      const max = Math.max(...sample)
      return { sample, xbar, theta, mom: 2 * xbar, mle: max, target: theta,
        momExpr: 'θ̂_MM = 2X̄（因 E(X)=θ/2）', mleExpr: 'L(θ)=θ⁻ⁿ·1{θ≥max Xᵢ} ⇒ θ̂_MLE = max Xᵢ', same: false }
    }
    return { sample, xbar, theta, mom: xbar, mle: xbar, target: pTrue,
      momExpr: 'λ̂_MM = X̄（因 E(X)=λ）', mleExpr: 'ℓ(λ)=−nλ+∑Xᵢlnλ−∑ln(Xᵢ!) ⇒ λ̂_MLE = X̄', same: true }
  }, [pDist, pN, pTrue])

  const evalData = useMemo(() => {
    const rng = mulberry32(2024)
    const mu = 5, sigma2 = 4
    let s1 = 0, s2 = 0, sq1 = 0, sq2 = 0, m1 = 0, m2 = 0
    for (let r = 0; r < eReps; r++) {
      const xs = Array.from({ length: eN }, () => randNormal(rng, mu, Math.sqrt(sigma2)))
      const v1 = variance(xs, true)   // 无偏 1/(n-1)
      const v2 = variance(xs, false)  // 有偏 1/n
      m1 += v1; m2 += v2
      sq1 += (v1 - sigma2) ** 2; sq2 += (v2 - sigma2) ** 2
      s1 += v1; s2 += v2
    }
    return {
      e1: m1 / eReps, e2: m2 / eReps,
      bias1: m1 / eReps - sigma2, bias2: m2 / eReps - sigma2,
      mse1: sq1 / eReps, mse2: sq2 / eReps,
      sigma2,
    }
  }, [eN, eReps])

  const interval = useMemo(() => {
    const rng = mulberry32(seed)
    const mu = 5, sigma = 4
    const crit = iSigmaKnown ? normQuantile(1 - (1 - conf) / 2) : tQuantile(1 - (1 - conf) / 2, iN - 1)
    const intervals: { lo: number; hi: number; center: number; covered: boolean; label: string }[] = []
    let cover = 0
    for (let r = 0; r < iReps; r++) {
      const xs = Array.from({ length: iN }, () => randNormal(rng, mu, sigma))
      const xbar = mean(xs)
      const s = variance(xs, true) ** 0.5
      const half = crit * (iSigmaKnown ? sigma / Math.sqrt(iN) : s / Math.sqrt(iN))
      const lo = xbar - half, hi = xbar + half
      const covered = lo <= mu && mu <= hi
      if (covered) cover++
      intervals.push({ lo, hi, center: xbar, covered, label: `#${r + 1}` })
    }
    return { intervals, mu, sigma, crit, coverRate: cover / iReps, avgWidth: mean(intervals.map(i => i.hi - i.lo)) }
  }, [conf, iN, iSigmaKnown, iReps, seed])

  const reqN = Math.ceil((normQuantile(1 - (1 - sConf) / 2) * sSigma / sMargin) ** 2)

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第四层：数理统计与推断 · 模块 09"
        title="参数估计与统计应用"
        desc="研究矩估计与极大似然估计的构造、估计量无偏性与有效性评价，以及正态总体均值的置信区间构建与覆盖率验证。"
        nextLabel="进入 Python 统计计算与 AI 诊断"
        onNext={() => go('10')}
      />

      <SliceTabs value={tab} onChange={setTab} items={[
        { id: 'point', label: '点估计：矩估计与 MLE' },
        { id: 'evaluate', label: '估计量评价准则' },
        { id: 'interval', label: '区间估计与覆盖率' },
        { id: 'size', label: '样本量确定' },
      ]} />

      {tab === 'point' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="点估计方法对照沙盘" subtitle="对同一随机样本分别构造矩估计量与极大似然估计量"
            right={<SliceTabs value={pDist} onChange={setPDist} items={[
              { id: 'exponential', label: '指数 E(λ)' }, { id: 'uniform', label: '均匀 U(0,θ)' }, { id: 'poisson', label: '泊松 P(λ)' },
            ]} />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Slider label="样本量 n" value={pN} min={5} max={80} step={1} onChange={setPN} display={String(pN)} />
              <Slider label={pDist === 'uniform' ? '真值 θ（U 上界=4θ）' : '真值 λ'} value={pTrue} min={0.3} max={2} step={0.1} onChange={setPTrue} display={fmt(pTrue, 1)} />
            </div>
            <div className="mt-4 space-y-2.5">
              <div className="rounded-lg border border-blue-100 bg-blue-50/50 px-3.5 py-2.5">
                <Badge tone="blue">矩估计 MM</Badge>
                <p className="mt-1.5 font-mono text-xs text-slate-800">{point.momExpr}</p>
              </div>
              <div className="rounded-lg border border-teal-100 bg-teal-50/50 px-3.5 py-2.5">
                <Badge tone="teal">极大似然 MLE</Badge>
                <p className="mt-1.5 font-mono text-xs text-slate-800">{point.mleExpr}</p>
              </div>
            </div>
            <div className="mt-4">
              <SectionLabel>样本观测切片（前 40 项）</SectionLabel>
              <CurveChart series={[{ name: '样本值', color: '#2563eb', points: point.sample.slice(0, 40).map((v, i) => [i + 1, v]) }]}
                options={{ height: 150, xLabel: '样本序号', yLabel: 'Xᵢ', hLines: [{ y: point.xbar, label: `X̄=${fmt(point.xbar, 2)}`, color: '#0d9488' }] }} />
            </div>
          </Card>
          <div className="space-y-4 lg:col-span-5">
            <Card title="估计结果输出">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="参数真值" value={fmt(point.target, 4)} tone="rose" />
                <StatTile label="样本均值 X̄" value={fmt(point.xbar, 4)} />
                <StatTile label="矩估计 θ̂_MM" value={fmt(point.mom, 4)} tone="blue" />
                <StatTile label="极大似然 θ̂_MLE" value={fmt(point.mle, 4)} tone="teal" />
                <StatTile label="MM 误差" value={fmt(Math.abs(point.mom - point.target), 4)} tone="amber" />
                <StatTile label="MLE 误差" value={fmt(Math.abs(point.mle - point.target), 4)} tone="amber" />
              </div>
              <Note className="mt-4" title="两法对比">
                {point.same
                  ? '本分布下矩估计与极大似然估计形式一致，且均为无偏、相合、有效的估计量。'
                  : 'U(0,θ) 的 MLE = max Xᵢ 系统性地低估 θ（有偏），但方差更小；矩估计 2X̄ 无偏但可能超出参数空间（如 2X̄>θ）。MLE 通过似然最大化直接利用样本边界信息。'}
              </Note>
            </Card>
            <Card title="估计量构造流程">
              <MiniTable
                headers={['步骤', '矩估计', '极大似然']}
                rows={[
                  ['① 建立方程', '令 Â₁ = E(X)', '写似然 L(θ)=∏f(Xᵢ;θ)'],
                  ['② 求解', '解出参数表达式', '取对数 ℓ=lnL 并求导'],
                  ['③ 依据', '大数定律（样本矩收敛）', ' likelihood 达最大'],
                ]}
              />
            </Card>
          </div>
        </div>
      )}

      {tab === 'evaluate' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" title="方差估计量无偏性与有效性蒙特卡洛检验" subtitle="总体 N(5, 2²)，真方差 σ²=4，重复抽样比较 S₁²=1/(n−1)∑ 与 S₂²=1/n∑">
            <div className="grid gap-4 sm:grid-cols-2">
              <Slider label="样本量 n" value={eN} min={2} max={30} step={1} onChange={setEN} display={String(eN)} />
              <Slider label="重复次数" value={eReps} min={500} max={5000} step={500} onChange={setEReps} display={String(eReps)} />
            </div>
            <div className="mt-4">
              <CurveChart
                series={[
                  { name: 'S₁² 无偏估计均值', color: '#2563eb', points: [[0, evalData.e1], [1, evalData.e1]] },
                  { name: 'S₂² 有偏估计均值', color: '#e11d48', points: [[0, evalData.e2], [1, evalData.e2]] },
                ]}
                options={{
                  height: 170, xDomain: [0, 1], yDomain: [0, Math.max(5, evalData.e1 * 1.4)],
                  xLabel: '', yLabel: '估计均值',
                  bars: [
                    { x: 0.25, y: evalData.e1, width: 0.22, color: '#2563eb', opacity: 0.78 },
                    { x: 0.75, y: evalData.e2, width: 0.22, color: '#e11d48', opacity: 0.78 },
                  ],
                  hLines: [{ y: evalData.sigma2, label: '真值 σ²=4', color: '#0d9488', dashed: false }],
                  formatX: () => '',
                }}
              />
              <div className="mt-1 flex justify-center gap-8 text-xs text-slate-600">
                <span>S₁² = 1/(n−1)∑(Xᵢ−X̄)²</span>
                <span>S₂² = 1/n∑(Xᵢ−X̄)²</span>
              </div>
            </div>
          </Card>
          <Card className="lg:col-span-5" title="偏差与均方误差">
            <MiniTable
              headers={['估计量', '期望 E(θ̂)', '偏差 Bias', '均方误差 MSE']}
              rows={[
                [<span key="a" className="font-semibold text-blue-700">S₁² (n−1)</span>, fmt(evalData.e1, 4), fmt(evalData.bias1, 4), fmt(evalData.mse1, 4)],
                [<span key="b" className="font-semibold text-rose-600">S₂² (n)</span>, fmt(evalData.e2, 4), fmt(evalData.bias2, 4), fmt(evalData.mse2, 4)],
              ]}
            />
            <div className="mt-4 space-y-2 text-xs">
              <Formula className="text-[11px]">Bias(θ̂) = E(θ̂) − θ</Formula>
              <Formula className="text-[11px]">MSE(θ̂) = D(θ̂) + [Bias(θ̂)]²</Formula>
            </div>
            <Note className="mt-3" title="评价三准则">
              <strong>无偏性</strong>：E(θ̂)=θ；<strong>有效性</strong>：同无偏类中方差更小者更优；<strong>相合性</strong>：n→∞ 时 θ̂ →P θ。小样本下 S₂² 虽偏差为 −σ²/n，但 MSE 可能更小，体现偏差–方差权衡。
            </Note>
          </Card>
        </div>
      )}

      {tab === 'interval' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8" title="正态总体均值 μ 的置信区间覆盖实验" subtitle="重复抽样构造多条区间，红色表示未覆盖真值 μ=5"
            right={<ActionButton onClick={() => setSeed(s => s + 1)} variant="outline">重新抽样</ActionButton>}>
            <div className="grid gap-4 sm:grid-cols-3">
              <Slider label="置信水平 1−α" value={conf} min={0.8} max={0.99} step={0.01} onChange={setConf} display={fmt(conf * 100, 0) + '%'} />
              <Slider label="样本量 n" value={iN} min={4} max={50} step={1} onChange={setIN} display={String(iN)} />
              <Slider label="区间条数" value={iReps} min={8} max={40} step={2} onChange={setIReps} display={String(iReps)} />
            </div>
            <div className="mt-3">
              <SliceTabs value={iSigmaKnown ? 'z' : 't'} onChange={v => setISigmaKnown(v === 'z')}
                items={[{ id: 'z', label: 'σ 已知 → Z 区间' }, { id: 't', label: 'σ 未知 → t 区间' }]} />
            </div>
            <div className="mt-3 max-h-[360px] overflow-y-auto">
              <IntervalChart intervals={interval.intervals} trueValue={interval.mu} xDomain={[0, 10]} height={Math.max(210, iReps * 15 + 40)} />
            </div>
          </Card>
          <div className="space-y-4 lg:col-span-4">
            <Card title="覆盖率与精度输出">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="名义置信水平" value={fmt(conf * 100, 0) + '%'} tone="blue" />
                <StatTile label="实际覆盖率" value={fmt(interval.coverRate * 100, 1) + '%'} tone="teal" />
                <StatTile label={iSigmaKnown ? '临界值 z_{α/2}' : '临界值 t_{α/2}(n−1)'} value={fmt(interval.crit, 4)} tone="violet" />
                <StatTile label="平均区间宽度" value={fmt(interval.avgWidth, 3)} tone="amber" />
              </div>
              <Formula className="mt-3 text-[11px]">
                {iSigmaKnown
                  ? 'X̄ ± z_{α/2} · σ/√n'
                  : 'X̄ ± t_{α/2}(n−1) · S/√n'}
              </Formula>
              <Note className="mt-3" title="置信水平与宽度权衡">
                提高置信水平会增大临界值、拓宽区间；增大样本量 n 按 1/√n 缩窄区间。重复抽样中约 {fmt(conf * 100, 0)}% 的区间包含真值 μ，而非“参数以 {fmt(conf * 100, 0)}% 概率落入某个固定区间”。
              </Note>
            </Card>
          </div>
        </div>
      )}

      {tab === 'size' && (
        <Card title="给定允许误差的样本量确定" subtitle="估计正态总体均值时，使 |X̄−μ| ≤ E 的置信水平达到 1−α">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-4">
              <Slider label="总体标准差 σ" value={sSigma} min={1} max={30} step={1} onChange={setSSigma} display={String(sSigma)} />
              <Slider label="允许误差限 E" value={sMargin} min={0.5} max={10} step={0.5} onChange={setSMargin} display={fmt(sMargin, 1)} />
              <Slider label="置信水平" value={sConf} min={0.8} max={0.99} step={0.01} onChange={setSConf} display={fmt(sConf * 100, 0) + '%'} />
              <Formula className="text-[11px]">{'n ≥ (z_'} {fmt((1 + sConf) / 2, 3)} {' · σ / E)²'}</Formula>
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3">
                <p className="text-xs text-blue-700">所需最小样本量</p>
                <p className="mt-1 font-mono text-3xl font-bold text-blue-800">n = {reqN}</p>
              </div>
            </div>
            <div className="lg:col-span-7">
              <SectionLabel>样本量 n 对允许误差的影响（σ={sSigma}，置信 {fmt(sConf * 100, 0)}%）</SectionLabel>
              <CurveChart
                series={[{ name: '最大允许误差 E(n)', color: '#0d9488', points: Array.from({ length: 60 }, (_, i) => {
                  const nn = 5 + i * 3
                  return [nn, normQuantile(1 - (1 - sConf) / 2) * sSigma / Math.sqrt(nn)]
                }) }]}
                options={{ height: 260, xLabel: '样本量 n', yLabel: '允许误差 E', yDomain: [0, sSigma * 1.5],
                  hLines: [{ y: sMargin, label: `目标 E=${fmt(sMargin, 1)}`, color: '#e11d48' }],
                  vLines: [{ x: reqN, color: '#2563eb', label: `n=${reqN}` }] }}
              />
              <Note className="mt-3" title="精度成本">
                误差限缩小为原来的 1/2，所需样本量扩大为 4 倍；σ 越大（总体越离散）所需样本越多。实际调研可在预调查估计 σ 后确定正式抽样规模。
              </Note>
            </div>
          </div>
        </Card>
      )}

      {/* 区间估计流程演示动画（常驻界面最底部，全切片可见） */}
      <Card
        title="区间估计流程演示"
        subtitle="抽样 → 统计量 → 构造区间 → 覆盖判定 → 重复收敛"
        right={<span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-500" />自动循环
        </span>}
      >
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <IntervalFlowAnim />
          </div>
          <div className="lg:col-span-5">
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">思想精髓 · 200 字诠释</p>
            <p className="mt-2 text-[12px] leading-[2.05] text-slate-600">
              参数估计的精髓，是以有限样本推断无限总体，把「未知」转化为「有界的未知」。
              点估计给出最像的答案，区间估计则进一步给出答案的可信范围。
              其哲学根基在频率学派的重复抽样视角：置信区间度量的不是参数的随机性，而是<strong className="font-semibold text-slate-800">方法的可靠性</strong>——
              反复抽样构造的区间中，约 95% 将覆盖真值。样本量 n 控制精度，置信水平 1−α 权衡把握与宽度。
              至此，不确定性不再令人焦虑，而成为可度量、可控制的决策依据。
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {['有限推无限', '答案→可信范围', '方法可靠性', 'n 控精度', '1−α 权衡'].map(t => (
                <span key={t} className="rounded-full bg-slate-50 px-2.5 py-1 text-[10px] text-slate-500">{t}</span>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
