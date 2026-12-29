import React, { useState } from 'react'
import { Check, ArrowUpRight, Layers, Sparkles } from 'lucide-react'
import { Card, ModuleHeader, Badge, StatTile, Note, ActionButton, SectionLabel } from '../components/ui'
import { CurveChart } from '../components/charts'
import { CASES, caseStats } from '../lib/cases'
import { fmt } from '../lib/stats'
import type { SharedState } from '../types'

export default function M02Cases({ caseId, go }: SharedState) {
  const [loaded, setLoaded] = useState(caseId)
  const active = CASES.find(c => c.id === loaded) ?? CASES[0]
  const stats = caseStats(active)

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第一层：理论与案例 · 模块 02"
        title="六大实战案例库"
        desc="通过六个经典概率统计场景展示概率计算、随机模拟与统计分析方法。选择任意案例一键载入实验工作台，后续的理论推导、分布拟合与统计推断将自动围绕所选案例展开。"
        nextLabel="开始随机事件与概率计算"
        onNext={() => go('03')}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CASES.map((c, idx) => {
          const st = caseStats(c)
          const isLoaded = loaded === c.id
          return (
            <div key={c.id} className={`relative flex flex-col rounded-xl border bg-white p-5 transition-all ${isLoaded
              ? 'border-blue-400 ring-2 ring-blue-100 shadow-sm'
              : 'border-slate-200 hover:border-blue-200 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-blue-700">{c.code} · {c.industry}</span>
                {isLoaded ? <Badge tone="blue"><Check className="mr-1 h-3 w-3" />当前载入</Badge>
                  : <span className="font-mono text-[11px] text-slate-400">{c.records.length} 期样本</span>}
              </div>
              <h3 className="mt-2.5 text-[15px] font-semibold leading-snug text-slate-900">{c.title}</h3>
              <p className="mt-1.5 text-[11.5px] text-slate-500">标的：{c.subject}（单位：{c.unit}）</p>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 line-clamp-3">{c.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {c.features.map(f => <Badge key={f} tone="slate">{f}</Badge>)}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2.5">
                <div>
                  <p className="text-[10px] text-slate-400">样本均值</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-800">{fmt(st.mean, 2)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">标准差</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-800">{fmt(st.std, 2)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">变异系数</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-800">{fmt(st.cv * 100, 1)}%</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>理论分布：<span className="font-mono font-medium text-slate-700">{c.theoryDist}</span></span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-400">{c.method}</span>
                <button onClick={() => setLoaded(c.id)} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  isLoaded ? 'bg-blue-50 text-blue-700' : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}>
                  {isLoaded ? '已载入实验台' : '载入案例数据'} <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
              {idx === 0 && <span className="pointer-events-none absolute -top-2 right-4 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-medium text-white">推荐起点</span>}
            </div>
          )
        })}
      </div>

      {/* 当前载入案例工作台探查 */}
      <Card
        title={`当前实验标的：${active.code} · ${active.industry}`}
        subtitle={`核心统计痛点：${active.painPoint}`}
        right={<ActionButton onClick={() => go('04')} variant="outline" icon={<Layers className="h-3.5 w-3.5" />}>探查数据分布</ActionButton>}
      >
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="mb-2 flex items-center justify-between">
              <SectionLabel>样本观测序列切片</SectionLabel>
              <span className="text-[11px] text-slate-400">横轴：样本序号 · 纵轴：{active.unit}</span>
            </div>
            <CurveChart
              series={[{ name: '观测值', color: '#2563eb', points: active.records.map(r => [r.period, r.value]), area: true, fillOpacity: 0.08 }]}
              options={{ height: 230, xLabel: '样本序号', yLabel: active.unit, hLines: [{ y: stats.mean, label: `X̄=${fmt(stats.mean, 2)}`, color: '#0d9488' }] }}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:col-span-4">
            <StatTile label="样本量 n" value={stats.n} tone="blue" />
            <StatTile label="样本均值 X̄" value={fmt(stats.mean, 2)} tone="teal" />
            <StatTile label="样本标准差 S" value={fmt(stats.std, 2)} tone="violet" />
            <StatTile label="偏度 Skewness" value={fmt(stats.skew, 2)} tone="amber" />
            <div className="col-span-2">
              <Note title="案例命题映射" tone="teal">
                适用方法：<strong>{active.method}</strong>；理论分布 <span className="font-mono">{active.theoryDist}</span>。可前往模块 04–09 对该案例执行分布拟合、极限定理模拟与区间估计。
              </Note>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            所有案例数据由固定随机种子生成，跨模块结果完全可复现
          </div>
          <button onClick={() => go('03')} className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700">
            进入随机事件与概率计算 →
          </button>
        </div>
      </Card>
    </div>
  )
}
