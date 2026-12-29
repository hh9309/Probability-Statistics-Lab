import React, { useEffect, useMemo, useState } from 'react'
import { Menu, X, Download, Sparkles, BookOpen, GraduationCap, ChevronRight } from 'lucide-react'
import { NAV_TIERS } from './types'
import { CASES } from './lib/cases'
import M01Theory from './modules/M01Theory'
import M02Cases from './modules/M02Cases'
import M03Events from './modules/M03Events'
import M04Univariate from './modules/M04Univariate'
import M05Multivariate from './modules/M05Multivariate'
import M06Moments from './modules/M06Moments'
import M07Limits from './modules/M07Limits'
import M08Sampling from './modules/M08Sampling'
import M09Estimation from './modules/M09Estimation'
import M10PythonAI from './modules/M10PythonAI'
import M11Guide from './modules/M11Guide'

const MODULES: Record<string, React.ComponentType<any>> = {
  '01': M01Theory,
  '02': M02Cases,
  '03': M03Events,
  '04': M04Univariate,
  '05': M05Multivariate,
  '06': M06Moments,
  '07': M07Limits,
  '08': M08Sampling,
  '09': M09Estimation,
  '10': M10PythonAI,
  '11': M11Guide,
}

export default function App() {
  const [active, setActive] = useState<string>(() => localStorage.getItem('ps3_lab_module') || '01')
  const [caseId, setCaseId] = useState<string>(() => localStorage.getItem('ps3_lab_case') || CASES[0].id)
  const [completed, setCompleted] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('ps3_lab_completed') || '["01"]') } catch { return ['01'] }
  })
  const [drawer, setDrawer] = useState(false)
  const [about, setAbout] = useState(false)

  useEffect(() => { localStorage.setItem('ps3_lab_module', active) }, [active])
  useEffect(() => { localStorage.setItem('ps3_lab_case', caseId) }, [caseId])
  useEffect(() => { localStorage.setItem('ps3_lab_completed', JSON.stringify(completed)) }, [completed])

  const current = useMemo(() => {
    for (const t of NAV_TIERS) {
      const it = t.items.find(x => x.id === active)
      if (it) return { tierTitle: t.tierTitle, itemLabel: it.label }
    }
    return { tierTitle: '', itemLabel: '' }
  }, [active])

  const go = (id: string) => {
    setActive(id)
    setDrawer(false)
    setCompleted(c => c.includes(id) ? c : [...c, id])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const toggleComplete = (id: string) => setCompleted(c => c.includes(id) ? c.filter(x => x !== id) : [...c, id])

  const shared = { caseId, go, completed, toggleComplete }
  const ActiveModule = MODULES[active] ?? M01Theory

  return (
    <div className="flex min-h-screen bg-[#F7F9FB] text-slate-900">
      {drawer && <div className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={() => setDrawer(false)} />}

      {/* 左侧导航栏 */}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[264px] shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${drawer ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-teal-500 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-slate-900">Probability &amp; Statistics Lab</h1>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">数学三 · 概率论与数理统计实验室</p>
            </div>
          </div>
          <button onClick={() => setDrawer(false)} className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="关闭导航">
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_TIERS.map(tier => (
            <div key={tier.tierTitle}>
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold text-slate-400">{tier.tierTitle}</p>
              <div className="space-y-0.5">
                {tier.items.map(item => {
                  const isActive = active === item.id
                  const isDone = completed.includes(item.id)
                  return (
                    <button key={item.id} onClick={() => go(item.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                        isActive ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}>
                      <span className="truncate">{item.label}</span>
                      {isDone && !isActive && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>学习进度</span>
            <span className="font-mono font-semibold tabular-nums text-slate-800">{completed.length} / 11 模块</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-blue-600 transition-all duration-500" style={{ width: `${(completed.length / 11) * 100}%` }} />
          </div>
          <button onClick={() => setAbout(true)} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100">
            <BookOpen className="h-3.5 w-3.5" />平台定位与核心主线说明
          </button>
        </div>
      </aside>

      {/* 右侧主区域 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setDrawer(true)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden" aria-label="打开导航菜单">
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 text-xs text-slate-500">
              <span className="hidden sm:inline">{current.tierTitle}</span>
              <span className="mx-1.5 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">{current.itemLabel}</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs">
              <span className="text-slate-400">当前案例</span>
              <select value={caseId} onChange={e => setCaseId(e.target.value)}
                className="max-w-[240px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-400">
                {CASES.map(c => <option key={c.id} value={c.id}>{c.code} · {c.industry}</option>)}
              </select>
            </div>
            <button onClick={() => go('10')} className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100">
              <Sparkles className="h-3.5 w-3.5" />智能诊断
            </button>
            <button onClick={() => go('11')} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700">
              <Download className="h-3.5 w-3.5" />导出报告
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-7 lg:px-8">
          <ActiveModule key={active} {...shared} />
        </main>

        <footer className="border-t border-slate-200 bg-white/70 px-4 py-4 text-center text-[11px] text-slate-400 lg:px-8">
          研究生数学三 · 概率论与数理统计 WebApp 实验室 · 理论与模拟驱动的交互式学习平台
        </footer>
      </div>

      {/* 平台定位弹窗 */}
      {about && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => setAbout(false)}>
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">平台定位与核心学习主线</h3>
                <p className="mt-1 text-xs text-slate-500">Supply Chain → Probability &amp; Statistics · 11 模块交互式实验体系</p>
              </div>
              <button onClick={() => setAbout(false)} className="rounded-md p-1 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-600">
              概率论与数理统计是研究生数学三的重要组成部分，主要研究随机现象的数量规律、随机变量的分布特征以及统计推断方法。
              本实验室围绕概率统计核心理论与考研重点，设置 11 个功能模块，将数学概念、公式推导、概率计算、随机模拟和典型题型有机结合。
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {[
                ['第一层 · 理论与案例', '概率统计代数模型 + 六大实战案例库'],
                ['第二层 · 概率与分布', '随机事件与概率 + 一维/多维随机变量分布'],
                ['第三层 · 数字特征与极限', '期望方差协方差 + 大数定律与中心极限定理'],
                ['第四层 · 数理统计与推断', '抽样分布 + 点估计、区间估计与样本量'],
                ['第五层 · 计算与决策', 'Python 统计计算与 AI 诊断 + 知识导引与报告'],
              ].map(([t, d]) => (
                <div key={t} className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                  <p className="text-xs font-semibold text-blue-700">{t}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <span className="text-[11px] text-slate-400">Vite + React + TypeScript + Tailwind CSS · 纯静态部署</span>
              <button onClick={() => { setAbout(false); go('01') }} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700">
                返回实验室起点 <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
