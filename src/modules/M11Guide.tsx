import React, { useState } from 'react'
import { Download, FileText, Printer, Eye, ChevronRight, CheckCircle2, Circle, FileSpreadsheet } from 'lucide-react'
import { Card, ModuleHeader, Badge, StatTile, Note, MiniTable, SectionLabel, ProgressBar, ActionButton } from '../components/ui'
import { CASES, caseStats } from '../lib/cases'
import { NAV_TIERS } from '../types'
import { downloadText, toCSV, caseToCSV } from '../lib/report'
import { fmt, mulberry32, randNormal, mean, std, normQuantile, tQuantile } from '../lib/stats'
import type { SharedState } from '../types'

export default function M11Guide({ caseId, go, completed, toggleComplete }: SharedState) {
  const [preview, setPreview] = useState(true)
  const [reportCase, setReportCase] = useState(caseId)
  const active = CASES.find(c => c.id === reportCase) ?? CASES[0]
  const st = caseStats(active)
  const vals = active.records.map(r => r.value)
  // σ 未知、以样本标准差 S 构造区间 → t 区间（与 M09/M10 口径一致）
  const tCrit = tQuantile(0.975, st.n - 1)
  const ci95 = [st.mean - tCrit * st.std / Math.sqrt(st.n), st.mean + tCrit * st.std / Math.sqrt(st.n)]

  const reportMarkdown = () => {
    const rng = mulberry32(2026)
    const zs = Array.from({ length: 1000 }, () => {
      let s = 0
      for (let i = 0; i < 30; i++) s += randNormal(rng, st.mean, st.std)
      return (s / 30 - st.mean) / (st.std / Math.sqrt(30))
    })
    return `# 研究生数学三·概率论与数理统计实验报告\n\n` +
      `## 一、案例标的与数据特征概览\n- 案例编号：${active.code}\n- 案例名称：${active.title}\n- 行业/主题：${active.industry}\n- 标的：${active.subject}（单位：${active.unit}）\n- 样本量：${st.n}，均值：${fmt(st.mean, 4)}，标准差：${fmt(st.std, 4)}，变异系数：${fmt(st.cv * 100, 2)}%，偏度：${fmt(st.skew, 4)}\n- 核心统计痛点：${active.painPoint}\n\n` +
      `## 二、分布形态与描述统计\n- 理论分布基准：${active.theoryDist}\n- 极差：[${fmt(st.min, 3)}, ${fmt(st.max, 3)}]\n- 偏度 ${fmt(st.skew, 3)}：${Math.abs(st.skew) < 0.8 ? '近似对称' : '显著偏态'}\n- 建议方法：${active.method}\n\n` +
      `## 三、大数定律与中心极限定理验证\n- 以 ${active.code} 样本均值/标准差为总体参数，重复抽样 1000 组、每组 n=30\n- 标准化均值 Z 的模拟均值 ${fmt(mean(zs), 4)}（理论 0），标准差 ${fmt(std(zs), 4)}（理论 1）\n- 结论：标准化样本均值近似服从 N(0,1)，与中心极限定理一致。\n\n` +
      `## 四、参数估计与 95% 置信区间\n- 总体均值点估计：X̄ = ${fmt(st.mean, 4)}\n- 标准误：SE = S/√n = ${fmt(st.std / Math.sqrt(st.n), 4)}\n- 95% t 置信区间（t₀.₀₂₅(${st.n - 1}) = ${fmt(tCrit, 4)}）：[${fmt(ci95[0], 4)}, ${fmt(ci95[1], 4)}]\n- 若要求误差限 E = ${fmt(st.std / 2, 2)}，所需样本量 n ≥ ${Math.ceil((normQuantile(0.975) * st.std / (st.std / 2)) ** 2)}\n\n` +
      `## 五、智能诊断与风险预警\n- 案例形态：${Math.abs(st.skew) < 0.8 ? '近似对称，参数方法适用' : '偏态明显，建议结合稳健统计或 bootstrap'}\n- 变异系数 ${fmt(st.cv * 100, 1)}%：${st.cv > 0.3 ? '离散偏高，需关注异常点与样本扩充' : '波动可控'}\n- 推断建议：优先基于 t 区间与拟合优度检验形成结论，避免仅凭点估计决策。\n\n` +
      `## 六、学习路径与模块完成度\n- 已完成 ${completed.length} / 11 模块\n- 主线：理论模型 → 案例库 → 事件与分布 → 数字特征与极限 → 抽样分布与参数估计 → Python 与 AI 诊断\n\n` +
      `---\n生成时间：${new Date().toLocaleString('zh-CN')} · 研究生数学三概率论与数理统计 WebApp 实验室\n`
  }

  const exportReport = () => downloadText(`${active.code}_概率统计实验报告.md`, reportMarkdown(), 'text/markdown;charset=utf-8')
  const exportData = () => downloadText(`${active.code}_原始数据.csv`, caseToCSV(active.title, active.unit, active.records), 'text/csv;charset=utf-8')
  const exportJSON = () => downloadText(`${active.code}_数据包.json`, JSON.stringify({
    case: { code: active.code, title: active.title, industry: active.industry, unit: active.unit, theoryDist: active.theoryDist },
    summary: { n: st.n, mean: st.mean, std: st.std, cv: st.cv, skew: st.skew, min: st.min, max: st.max },
    ci95, records: active.records,
  }, null, 2), 'application/json;charset=utf-8')

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第五层：计算与决策 · 模块 11"
        title="知识导引与报告导出"
        desc="建立五层次十一模块知识导航，提供公式汇总与学习路径、六大案例原始数据下载，以及六部分标准化实验报告在线预览与多格式导出。"
        right={<div className="flex flex-wrap gap-2 no-print">
          <button onClick={() => setPreview(p => !p)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100">
            <Eye className="h-3.5 w-3.5" />{preview ? '收起报告预览' : '预览报告'}
          </button>
          <button onClick={exportReport} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700">
            <Download className="h-3.5 w-3.5" />导出报告 (.md)
          </button>
          <button onClick={exportData} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <FileSpreadsheet className="h-3.5 w-3.5" />导出数据 (.csv)
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <Printer className="h-3.5 w-3.5" />打印 PDF
          </button>
        </div>}
      />

      {/* 原始数据下载中心 */}
      <Card title="六大案例原始数据切片下载中心" subtitle="下载未经平滑处理的原始样本数据（CSV / JSON），或切换报告预览标的">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {CASES.map(c => {
            const s = caseStats(c)
            const isCur = reportCase === c.id
            return (
              <div key={c.id} className={`rounded-lg border p-3.5 ${isCur ? 'border-blue-300 bg-blue-50/40' : 'border-slate-200 bg-white'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-blue-700">{c.code}</span>
                  {isCur ? <Badge tone="blue">预览中</Badge> : <button onClick={() => setReportCase(c.id)} className="text-[11px] font-medium text-blue-600 hover:underline">切换预览</button>}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-800 line-clamp-1">{c.industry}</p>
                <p className="mt-0.5 font-mono text-[10.5px] text-slate-400">n={s.n} · 均值 {fmt(s.mean, 2)} · CV {fmt(s.cv * 100, 1)}%</p>
                <div className="mt-2.5 flex gap-1.5">
                  <button onClick={() => downloadText(`${c.code}_原始数据.csv`, caseToCSV(c.title, c.unit, c.records), 'text/csv;charset=utf-8')}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50">原始 CSV</button>
                  <button onClick={() => downloadText(`${c.code}_原始数据.json`, JSON.stringify(c.records, null, 2), 'application/json;charset=utf-8')}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50">原始 JSON</button>
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* 六部分报告预览 */}
      {preview && (
        <Card title="概率统计实验报告在线预览（六大部分）" subtitle={`标的：${active.code} · ${active.title} · 导出内容与预览结构完全一致`}
          right={<ActionButton onClick={exportJSON} variant="outline" icon={<FileText className="h-3.5 w-3.5" />}>导出数据包 (.json)</ActionButton>}>
          <div className="space-y-5 text-xs leading-relaxed text-slate-700">
            <div className="rounded-lg border border-blue-100 bg-blue-50/40 p-4">
              <SectionLabel>一、案例标的与数据特征概览</SectionLabel>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label="样本量 n" value={st.n} tone="blue" />
                <StatTile label="均值 X̄" value={fmt(st.mean, 3)} tone="teal" />
                <StatTile label="标准差 S" value={fmt(st.std, 3)} />
                <StatTile label="变异系数 CV" value={fmt(st.cv * 100, 1) + '%'} tone="amber" />
              </div>
              <p className="mt-3"><span className="font-semibold">核心统计痛点：</span>{active.painPoint}</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <SectionLabel>二、分布形态与描述统计诊断</SectionLabel>
              <p className="mt-2">理论分布基准 <span className="font-mono font-medium text-blue-700">{active.theoryDist}</span>；极差 [{fmt(st.min, 3)}, {fmt(st.max, 3)}]；偏度 {fmt(st.skew, 3)}。
                {Math.abs(st.skew) < 0.8 ? '样本近似对称，适配正态模型与 t 区间估计。' : '样本呈明显偏态，建议结合对数变换或 bootstrap 重抽样。'}
                推荐方法：{active.method}。</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <SectionLabel>三、大数定律与中心极限定理验证</SectionLabel>
              <p className="mt-2">以样本 X̄、S 作为总体参数，重复抽取 1000 组、每组 n=30 的样本均值。标准化统计量 Z=(X̄−μ)/(σ/√30) 的模拟均值≈0、标准差≈1，直方图贴合 N(0,1) 密度曲线，验证中心极限定理成立。</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <SectionLabel>四、参数估计与 95% 置信区间</SectionLabel>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <StatTile label="均值点估计 X̄" value={fmt(st.mean, 4)} tone="blue" />
                <StatTile label="标准误 SE" value={fmt(st.std / Math.sqrt(st.n), 4)} tone="teal" />
                <StatTile label={`95% t 置信区间 (df=${st.n - 1})`} value={`[${fmt(ci95[0], 2)}, ${fmt(ci95[1], 2)}]`} />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <SectionLabel>五、诊断结论与风险预警</SectionLabel>
              <p className="mt-2">形态归因：{Math.abs(st.skew) < 0.8 ? '近似对称，参数方法稳健' : '偏态明显，需注意小样本推断偏差'}；离散度：{st.cv > 0.3 ? '变异系数偏高，建议扩大样本或采用稳健估计' : '波动可控'}。推断应以区间估计与显著性检验共同支撑，避免单一数字结论。</p>
              <p className="mt-1.5 text-[11px] text-slate-400">可在模块 10 运行 AI 诊断获取更详细的归因与行动方案。</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <SectionLabel>六、学习路径与模块完成度</SectionLabel>
              <div className="mt-2 flex items-center gap-3">
                <ProgressBar value={completed.length} max={11} className="flex-1" />
                <span className="font-mono font-semibold text-blue-700">{completed.length} / 11 模块</span>
              </div>
              <p className="mt-2">主线：理论与代数模型 → 六大案例 → 事件与一维/多维分布 → 数字特征与极限定理 → 抽样分布与参数估计 → Python 与 AI 诊断 → 报告导出。</p>
            </div>
          </div>
        </Card>
      )}

      {/* 五层次学习主线与完成度追踪 */}
      <Card title="五层次实验学习主线与完成度追踪" subtitle="勾选标记已完成模块，或点击条目快捷跳转回看">
        <div className="mb-4 flex items-center gap-3">
          <ProgressBar value={completed.length} max={11} className="flex-1" />
          <span className="font-mono text-xs font-semibold text-blue-700">{completed.length} / 11 已完成</span>
        </div>
        <div className="space-y-4">
          {NAV_TIERS.map(tier => (
            <div key={tier.tierTitle}>
              <p className="mb-2 text-xs font-semibold text-slate-500">{tier.tierTitle}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {tier.items.map(item => {
                  const done = completed.includes(item.id)
                  return (
                    <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                      <button onClick={() => toggleComplete(item.id)} className="flex min-w-0 items-center gap-2 text-left">
                        {done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" /> : <Circle className="h-4 w-4 shrink-0 text-slate-300" />}
                        <span className={`truncate text-xs ${done ? 'text-slate-500 line-through' : 'font-medium text-slate-800'}`}>{item.label}</span>
                      </button>
                      <button onClick={() => go(item.id)} className="shrink-0 rounded-md p-1 text-blue-600 hover:bg-blue-50" aria-label={`跳转到 ${item.label}`}>
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
        <Note className="mt-4" title="实验闭环">
          建议按模块 01 → 11 顺序推进：先建立概率代数模型、熟悉六大案例，再逐层完成分布计算、极限定理模拟、抽样分布与参数估计，最后通过 Python 脚本与报告导出完成可复现的实验闭环。
        </Note>
      </Card>
    </div>
  )
}
