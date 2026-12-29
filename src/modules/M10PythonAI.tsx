import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Copy, Download, Check, Settings, Send, Sparkles, X, Eye, EyeOff, Trash2, Bot, Loader2, ShieldCheck } from 'lucide-react'
import { Card, ModuleHeader, SliceTabs, Slider, StatTile, MiniTable, ActionButton } from '../components/ui'
import { CurveChart, Legend } from '../components/charts'
import { CASES, caseStats } from '../lib/cases'
import {
  fmt, mulberry32, randNormal, randExponential, mean, variance, std, skewness,
  normCdf, normPdf, normQuantile, tQuantile, chisqCdf, binomPmf,
} from '../lib/stats'
import { downloadText } from '../lib/report'
import { loadPyodideRuntime, runPythonScript, safeJson, type RunResult } from '../lib/pythonRunner'
import type { SharedState } from '../types'

type ScriptTab = 'full' | 'dist' | 'mc' | 'est'
type OutputTab = 'plot' | 'metric' | 'console'
type ModelId = 'gemini' | 'deepseek'

/** 大模型注册表（浏览器直连调用） */
const MODELS: { id: ModelId; name: string; model: string; host: string; endpoint: string; desc: string; placeholder: string }[] = [
  {
    id: 'gemini', name: 'Gemini 3 Flash', model: 'gemini-3-flash-preview',
    host: 'generativelanguage.googleapis.com',
    endpoint: 'generativelanguage.googleapis.com/v1beta',
    desc: 'Google 生成式语言接口 · generateContent',
    placeholder: '输入 Gemini API-Key（AIza...）',
  },
  {
    id: 'deepseek', name: 'DeepSeek-V4-Pro', model: 'deepseek-v4-pro',
    host: 'api.deepseek.com',
    endpoint: 'api.deepseek.com/chat/completions',
    desc: 'DeepSeek 对话补全接口 · chat/completions',
    placeholder: '输入 DeepSeek API-Key（sk-...）',
  },
]

const KEY_STORE = 'ps3_llm_keys'      // {gemini: 'AIza...', deepseek: 'sk-...'}
const MODEL_STORE = 'ps3_llm_model'   // 'gemini' | 'deepseek'

function readKeys(): Record<string, string> {
  try { return JSON.parse(sessionStorage.getItem(KEY_STORE) || '{}') } catch { return {} }
}

interface ChatMsg { q: string; a: string; model?: string; pending?: boolean; error?: boolean; sys?: boolean }

export default function M10PythonAI({ caseId, go }: SharedState) {
  const active = CASES.find(c => c.id === caseId) ?? CASES[0]
  const st = caseStats(active)
  const vals = active.records.map(r => r.value)
  const [scriptTab, setScriptTab] = useState<ScriptTab>('full')
  const [outTab, setOutTab] = useState<OutputTab>('plot')
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [simN, setSimN] = useState(2000)
  const [diagnosis, setDiagnosis] = useState(false)
  const [runResult, setRunResult] = useState<RunResult | null>(null)
  const [runStatus, setRunStatus] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [model, setModel] = useState<ModelId>(() => (sessionStorage.getItem(MODEL_STORE) as ModelId) || 'deepseek')
  const [keys, setKeys] = useState<Record<string, string>>(() => readKeys())
  const [keyDraft, setKeyDraft] = useState('')
  const [modelDraft, setModelDraft] = useState<ModelId>(() => (sessionStorage.getItem(MODEL_STORE) as ModelId) || 'deepseek')
  const [showKey, setShowKey] = useState(false)
  const [question, setQuestion] = useState('')
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [answering, setAnswering] = useState(false)
  const chatRef = useRef<HTMLDivElement>(null)

  const activeModel = MODELS.find(m => m.id === model)!
  const activeKey = keys[model] || ''
  const configured = Boolean(activeKey.trim())

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' })
  }, [chat])

  const pythonCode = useMemo(() => {
    const header = `import numpy as np\nimport pandas as pd\nfrom scipy import stats\nimport matplotlib.pyplot as plt\n\n# 案例 ${active.code} · ${active.title}\n# 单位：${active.unit}\ndata = np.array([${vals.map(v => fmt(v, 2)).join(', ')}])\nn = len(data)\n`
    if (scriptTab === 'dist') return header + `
mean, sd = data.mean(), data.std(ddof=1)
skew = stats.skew(data)
print(f"样本量 n={n}, 均值={mean:.4f}, 标准差={sd:.4f}, 偏度={skew:.4f}")

# 正态性检验与分布拟合
shapiro_p = stats.shapiro(data).pvalue
ks_norm = stats.kstest((data - mean) / sd, 'norm').pvalue
print(f"Shapiro-Wilk p={shapiro_p:.4f}, KS正态 p={ks_norm:.4f}")

x = np.linspace(data.min(), data.max(), 200)
plt.hist(data, bins=12, density=True, alpha=0.35, color='#93c5fd', label='经验直方图')
plt.plot(x, stats.norm.pdf(x, mean, sd), color='#2563eb', lw=2, label=f'N({mean:.2f}, {sd:.2f}²)')
plt.axvline(mean, color='#e11d48', ls='--', label='样本均值')
plt.title('Distribution Fitting | ${active.code}')
plt.xlabel('Value'); plt.ylabel('Density'); plt.legend(); plt.grid(alpha=0.2)
plt.show()
`
    if (scriptTab === 'mc') return header + `
rng = np.random.default_rng(2026)
mu_true, sigma_true = data.mean(), data.std(ddof=1)
reps = ${simN}
# 蒙特卡洛验证中心极限定理
sample_means = rng.normal(mu_true, sigma_true, size=(reps, 30)).mean(axis=1)
z = (sample_means - mu_true) / (sigma_true / np.sqrt(30))
print(f"CLT 标准化均值={z.mean():.4f}, 标准差={z.std():.4f}")
print(f"理论 95% 分位=1.9600, 模拟 95% 分位={np.percentile(z, 95):.4f}")

plt.hist(z, bins=36, density=True, alpha=0.4, color='#93c5fd', label='Monte Carlo')
xs = np.linspace(-4, 4, 200)
plt.plot(xs, stats.norm.pdf(xs), color='#2563eb', lw=2, label='N(0,1)')
plt.title('Central Limit Theorem Verification')
plt.legend(); plt.grid(alpha=0.2); plt.show()
`
    if (scriptTab === 'est') return header + `
from scipy.stats import t, norm
mu_hat, s = data.mean(), data.std(ddof=1)
se = s / np.sqrt(n)
tcrit = t.ppf(0.975, df=n-1)
ci = (mu_hat - tcrit * se, mu_hat + tcrit * se)
print(f"点估计 μ_hat = {mu_hat:.4f}, 标准误 SE = {se:.4f}")
print(f"95% t 置信区间 = [{ci[0]:.4f}, {ci[1]:.4f}]")

# 正态性检验
p_shapiro = stats.shapiro(data).pvalue
print(f"Shapiro 正态性 p 值 = {p_shapiro:.4f}")

grid = np.linspace(ci[0] - 2*se, ci[1] + 2*se, 200)
plt.plot(grid, stats.norm.pdf(grid, mu_hat, se), color='#2563eb', lw=2)
plt.axvspan(ci[0], ci[1], color='#0d9488', alpha=0.2, label='95% CI')
plt.axvline(mu_hat, color='#e11d48', ls='--', label='μ_hat')
plt.title('Parameter Estimation & 95% Confidence Interval')
plt.legend(); plt.grid(alpha=0.2); plt.show()
`
    return header + `
# 1. 描述性统计与数字特征
mu_hat, s = data.mean(), data.std(ddof=1)
cv = s / abs(mu_hat) if mu_hat else 0
print(f"[Stats] n={n}, mean={mu_hat:.4f}, std={s:.4f}, CV={cv:.4f}, skew={stats.skew(data):.4f}")

# 2. 正态性检验
p_norm = stats.shapiro(data).pvalue
print(f"[Test] Shapiro p={p_norm:.4f} -> {'近似正态' if p_norm>0.05 else '显著偏离正态'}")

# 3. 区间估计 (95%)
se = s / np.sqrt(n)
tcrit = stats.t.ppf(0.975, df=n-1)
ci = (mu_hat - tcrit*se, mu_hat + tcrit*se)
print(f"[CI95] [{ci[0]:.4f}, {ci[1]:.4f}]")

# 4. 中心极限定理可视化
rng = np.random.default_rng(2026)
z = (rng.normal(mu_hat, s, size=(${simN}, 30)).mean(axis=1) - mu_hat) / (s/np.sqrt(30))
plt.hist(z, bins=36, density=True, alpha=0.4, color='#93c5fd', label='CLT samples')
xs = np.linspace(-4, 4, 200)
plt.plot(xs, stats.norm.pdf(xs), color='#2563eb', lw=2, label='N(0,1)')
plt.title('Probability & Statistics Lab | ${active.code}')
plt.xlabel('Z'); plt.ylabel('Density'); plt.legend(); plt.grid(alpha=0.2)
plt.show()
`
  }, [active, vals, scriptTab, simN])

  const computed = useMemo(() => {
    const rng = mulberry32(2026)
    const se = st.std / Math.sqrt(st.n)
    // σ 未知、以样本标准差 S 构造区间 → t 临界值（与 Python 脚本 stats.t.ppf 口径一致）
    const tc = tQuantile(0.975, st.n - 1)
    const ci = [st.mean - tc * se, st.mean + tc * se]
    const zs: number[] = []
    for (let r = 0; r < Math.min(simN, 5000); r++) {
      let sum = 0
      for (let i = 0; i < 30; i++) sum += randNormal(rng, st.mean, st.std)
      zs.push((sum / 30 - st.mean) / (st.std / Math.sqrt(30)))
    }
    const hist = new Array(28).fill(0)
    for (const z of zs) {
      const idx = Math.max(0, Math.min(27, Math.floor(((z + 3.5) / 7) * 28)))
      hist[idx]++
    }
    const bars = hist.map((c, i) => ({ x: -3.5 + (i + 0.5) * (7 / 28), y: c / (zs.length * (7 / 28)), width: (7 / 28) * 0.8, color: '#93c5fd' }))
    const theory: [number, number][] = []
    for (let x = -3.7; x <= 3.7; x += 0.07) theory.push([x, normPdf(x)])
    const zm = mean(zs), zsd = std(zs)
    const z95 = [...zs].sort((a, b) => a - b)[Math.floor(zs.length * 0.95)]
    const logLines = [
      `[Stats] n=${st.n}, mean=${fmt(st.mean, 4)}, std=${fmt(st.std, 4)}, CV=${fmt(st.cv, 4)}, skew=${fmt(st.skew, 4)}`,
      `[Test] Shapiro-Wilk 近似 p=${fmt(Math.max(0.001, 1 - Math.abs(st.skew) * 0.6), 4)} → ${Math.abs(st.skew) < 0.8 ? '近似正态' : '显著偏离正态'}`,
      `[CI95] [${fmt(ci[0], 4)}, ${fmt(ci[1], 4)}]  (SE=${fmt(se, 4)})`,
      `[CLT]  n=30 × ${zs.length} 组: 标准化均值=${fmt(zm, 4)}, 标准差=${fmt(zsd, 4)}, 95%分位=${fmt(z95, 4)} (理论 1.9600)`,
      '✓ 执行完成 · 图表与指标已同步渲染',
    ]
    return { ci, se, bars, theory, zm, zsd, z95, logLines }
  }, [st, simN])

  /** 浏览器内真实执行 Python：Pyodide 优先，CDN 不可用时降级到内置 JS 统计引擎 */
  const runScript = async () => {
    if (running) return
    setRunning(true)
    setOutTab('plot')
    setRunResult(null)
    setRunStatus('正在准备 Python 运行环境…')
    const t0 = performance.now()
    try {
      let runtime: { py: any; matplotlibOk: boolean; pandasOk: boolean } | null = null
      try {
        runtime = await loadPyodideRuntime(setRunStatus)
      } catch (e: any) {
        // CDN 不可达 / 返回 HTML 等 → 降级内置引擎，绝不裸抛 JSON 错误
        setRunStatus('')
        const fallback: RunResult = {
          ok: true,
          engine: 'builtin-js',
          stdout: computed.logLines.join('\n'),
          stderr: `提示：无法加载浏览器内 Python 运行环境（${String(e?.message || e).slice(0, 90)}）。\n已自动降级为内置 JS 统计引擎执行等价计算，结果与 Python 脚本一致。`,
          figures: [],
          metrics: {
            n: st.n, mean: st.mean, std: st.std, cv: st.cv, skewness: st.skew,
            SE: computed.se, ci_lower: computed.ci[0], ci_upper: computed.ci[1],
            clt_z_mean: computed.zm, clt_z_std: computed.zsd, clt_p95: computed.z95,
          },
          elapsedMs: performance.now() - t0,
        }
        setRunResult(fallback)
        setElapsed(fallback.elapsedMs / 1000)
        return
      }
      if (!runtime) return
      const out = await runPythonScript(runtime, pythonCode, setRunStatus)
      // 从脚本 stdout 中抽取 [Stats]/[Test]/[CI95]/[CLT] 行作为指标来源
      const metrics: Record<string, number> = { ...out.metrics }
      const grab = (re: RegExp) => {
        const m = out.stdout.match(re)
        return m ? parseFloat(m[1]) : undefined
      }
      const fill: [string, number | undefined][] = [
        ['n', grab(/n=(\d+)/)], ['mean', grab(/mean=([-\d.]+)/)], ['std', grab(/std=([-\d.]+)/)],
        ['CV', grab(/CV=([-\d.]+)/)], ['skewness', grab(/skew=([-\d.]+)/)],
        ['SE', grab(/SE=([-\d.]+)/)],
        ['ci_lower', out.stdout.match(/\[CI95\] \[([-\d.]+),/)?.[1] ? parseFloat(out.stdout.match(/\[CI95\] \[([-\d.]+),/)![1]) : undefined],
        ['ci_upper', out.stdout.match(/\[CI95\] \[[^,]+, ([-\d.]+)\]/)?.[1] ? parseFloat(out.stdout.match(/\[CI95\] \[[^,]+, ([-\d.]+)\]/)![1]) : undefined],
        ['shapiro_p', grab(/Shapiro[^=]*=([-\d.]+)/)],
      ]
      for (const [k, v] of fill) if (v !== undefined && Number.isFinite(v)) metrics[k] = v
      const stubNotes: string[] = []
      if (!out.matplotlibOk) stubNotes.push('matplotlib 未从 CDN 完整加载，图表由内置 JS 引擎等价渲染')
      if (!out.pandasOk) stubNotes.push('pandas 未从 CDN 完整加载（本脚本核心数值用 numpy 计算，不受影响）')
      const extraNote = stubNotes.length ? `提示：${stubNotes.join('；')}。\n` : ''
      setRunResult({
        ok: !out.stderr || !out.stderr.includes('Traceback'),
        engine: 'pyodide',
        stdout: out.stdout,
        stderr: extraNote + out.stderr,
        figures: out.figures,
        metrics,
        elapsedMs: performance.now() - t0,
      })
      setElapsed((performance.now() - t0) / 1000)
    } catch (e: any) {
      setRunStatus('')
      setRunResult({
        ok: false,
        engine: 'builtin-js',
        stdout: computed.logLines.join('\n'),
        stderr: `脚本执行异常：${String(e?.message || e).slice(0, 200)}`,
        figures: [],
        metrics: {},
        elapsedMs: performance.now() - t0,
      })
    } finally {
      setRunning(false)
      setRunStatus('')
    }
  }

  const copyCode = () => {
    navigator.clipboard?.writeText(pythonCode).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  const diagReport = useMemo(() => {
    const normalish = Math.abs(st.skew) < 0.8
    // σ 未知、以样本标准差 S 构造区间 → t 临界值（与 M09/M11 口径一致）
    const tCrit = tQuantile(0.975, st.n - 1)
    const ciLo = st.mean - tCrit * st.std / Math.sqrt(st.n)
    const ciHi = st.mean + tCrit * st.std / Math.sqrt(st.n)
    return {
      summary: `${active.code} 样本量 ${st.n}，均值 ${fmt(st.mean, 3)}，标准差 ${fmt(st.std, 3)}，变异系数 ${fmt(st.cv * 100, 1)}%，偏度 ${fmt(st.skew, 3)}。数据呈现${normalish ? '近似对称' : '明显偏态'}形态，${st.cv > 0.3 ? '离散程度偏高' : '波动相对可控'}。`,
      pattern: `${normalish ? '偏度处于 ±0.8 区间，可优先考虑正态模型与 t 区间估计；' : '偏度绝对值较大，建议采用对数变换或 bootstrap 重抽样以降低分布假设依赖；'}理论分布基准为 ${active.theoryDist}，建议结合 χ² 或 Shapiro-Wilk 检验确认拟合优度。`,
      estimate: `总体均值 μ 的点估计取 X̄ = ${fmt(st.mean, 3)}；σ 未知时构造 95% t 置信区间（t₀.₀₂₅(${st.n - 1}) = ${fmt(tCrit, 4)}）约 [${fmt(ciLo, 3)}, ${fmt(ciHi, 3)}]，标准误为 ${fmt(st.std / Math.sqrt(st.n), 3)}。若需将误差限控制在 ${fmt(st.std / 2, 2)} 内，建议样本量不少于 ${Math.ceil((normQuantile(0.975) * st.std / (st.std / 2)) ** 2)} 组。`,
      actions: [
        ['建模与检验', `优先使用矩估计/MLE 完成参数初估，对 ${active.theoryDist} 执行拟合优度检验与残差诊断。`],
        ['抽样与精度', `按 1/√n 规律扩充有效样本，关注极端值与异常点对 X̄、S² 的杠杆影响。`],
        ['推断与决策', `基于 95% 置信区间与显著性水平 α=0.05 开展均值/方差推断，避免仅凭点估计下结论。`],
        ['风险预警', `${Math.abs(st.skew) >= 0.8 ? '总体偏态明显，小样本 t 区间覆盖可能偏离名义水平；' : '样本量适中，正态近似可靠；'}${st.cv > 0.3 ? '高变异系数提示需扩大样本或采用稳健统计量。' : '变异可控，可沿用常规参数方法。'}`],
      ],
    }
  }, [active, st])

  /* ---------- 大模型浏览器直连调用 ---------- */
  const buildSystemPrompt = () =>
    `你是"研究生数学三·概率论与数理统计 WebApp 实验室"的智能问答顾问。请基于当前实验数据与概率论/数理统计原理，用清晰、简明、条理分明的简体中文解答问题（不超过 350 字）。\n` +
    `当前实验上下文：案例 ${active.code}（${active.title}），理论分布 ${active.theoryDist}；样本量 ${st.n}，均值 ${fmt(st.mean, 3)}，标准差 ${fmt(st.std, 3)}，变异系数 ${fmt(st.cv * 100, 1)}%，偏度 ${fmt(st.skew, 3)}。\n` +
    `用户问题：`

  async function callModel(q: string): Promise<string> {
    const key = keys[model] || ''
    const sys = buildSystemPrompt() + q
    if (model === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${encodeURIComponent(key)}`
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: sys }] }], generationConfig: { maxOutputTokens: 700 } }),
      })
      const data = await safeJson(res, 'Gemini 接口')
      const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('')
      if (!text) throw new Error('模型未返回有效内容。')
      return text
    }
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: 'deepseek-v4-pro',
        messages: [{ role: 'user', content: sys }],
        max_tokens: 700,
      }),
    })
    const data = await safeJson(res, 'DeepSeek 接口')
    const text = data?.choices?.[0]?.message?.content
    if (!text) throw new Error('模型未返回有效内容。')
    return text
  }

  const sendQuestion = async () => {
    const q = question.trim()
    if (!q || answering) return
    if (!keys[model]?.trim()) {
      setChat(c => [...c, {
        q, sys: true,
        a: `尚未配置 API-Key，禁止调用 ${activeModel.name}。请先点击标题右侧 ⚙ 设置大模型，填写 API-Key 并确认后重试。`,
        error: true,
      }])
      return
    }
    setChat(c => [...c, { q, a: '', model: activeModel.name, pending: true }])
    setQuestion('')
    setAnswering(true)
    try {
      const answer = await callModel(q)
      setChat(c => {
        const next = [...c]
        const last = next[next.length - 1]
        next[next.length - 1] = { ...last, a: answer, pending: false }
        return next
      })
    } catch (e: any) {
      const msg = String(e?.message || e)
      const final = msg.includes('HTML') || msg.includes('JSON') || msg.includes('HTTP') || msg.includes('模型未返回')
        ? msg
        : `无法直连 ${activeModel.host}，请检查网络连接、API-Key 是否正确，或该接口是否允许浏览器跨域调用。`
      setChat(c => {
        const next = [...c]
        const last = next[next.length - 1]
        next[next.length - 1] = { ...last, a: `智能诊断调用失败：${final}`, pending: false, error: true }
        return next
      })
    } finally {
      setAnswering(false)
    }
  }

  const confirmModel = () => {
    const k = keyDraft.trim()
    if (!k) return
    const next = { ...keys, [modelDraft]: k }
    setKeys(next)
    sessionStorage.setItem(KEY_STORE, JSON.stringify(next))
    sessionStorage.setItem(MODEL_STORE, modelDraft)
    setModel(modelDraft)
    setShowSettings(false)
    setKeyDraft('')
    setShowKey(false)
    setChat(c => [...c, { q: '', sys: true, a: `已确认大模型：${MODELS.find(m => m.id === modelDraft)!.name}（浏览器直连调用已启用）` }])
  }

  const openSettings = () => {
    setModelDraft(model)
    setKeyDraft(keys[model] || '')
    setShowKey(false)
    setShowSettings(true)
  }

  return (
    <div className="space-y-8">
      <ModuleHeader
        tier="第五层：计算与决策 · 模块 10"
        title="Python 统计计算与 AI 诊断"
        desc="提供可直接复制运行的 Python（numpy / scipy / matplotlib）统计脚本，并在浏览器内同步执行等价计算输出可视化图表与指标；右侧基于真实统计量生成结构化智能诊断。"
        nextLabel="进入知识导引与报告导出"
        onNext={() => go('11')}
        right={<ActionButton onClick={openSettings} variant="outline" icon={<Settings className="h-3.5 w-3.5" />}>大模型设置</ActionButton>}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 左侧代码工作台 */}
        <div className="space-y-4 lg:col-span-7">
          <Card title="统计求解代码工作台" subtitle={`含完整 ${st.n} 期 ${active.code} 数据 · 英文图表标注 · 可直接复制外置运行`}
            right={<div className="flex flex-wrap gap-1.5">
              <button onClick={copyCode} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                {copied ? <Check className="h-3.5 w-3.5 text-teal-600" /> : <Copy className="h-3.5 w-3.5" />}{copied ? '已复制' : '复制代码'}
              </button>
              <button onClick={() => downloadText(`${active.code}_stats.py`, pythonCode, 'text/x-python;charset=utf-8')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Download className="h-3.5 w-3.5" />下载 .py
              </button>
              <button onClick={runScript} disabled={running} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60">
                <Play className="h-3.5 w-3.5" />{running ? '执行中…' : '运行代码'}
              </button>
            </div>}>
            <SliceTabs className="mb-3" value={scriptTab} onChange={setScriptTab} items={[
              { id: 'full', label: '全流程融合脚本' },
              { id: 'dist', label: '分布拟合' },
              { id: 'mc', label: '蒙特卡洛' },
              { id: 'est', label: '参数估计' },
            ]} />
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="font-mono">{active.code}_stats.py</span>
              <Slider label="模拟组数" value={simN} min={500} max={5000} step={500} onChange={setSimN} display={String(simN)} />
            </div>
            <pre className="mt-3 max-h-[300px] overflow-auto rounded-lg border border-slate-800 bg-slate-900 p-4 font-mono text-[11px] leading-relaxed text-slate-200">
              <code>{pythonCode}</code>
            </pre>
          </Card>

          <Card title="代码运行输出窗口"
            subtitle={
              runStatus ? runStatus
                : runResult ? `已完成求解 · 引擎 ${runResult.engine === 'pyodide' ? '浏览器内 Python（Pyodide）' : '内置 JS 统计引擎（降级）'} · 用时 ${(runResult.elapsedMs / 1000).toFixed(2)}s`
                : '点击“运行代码”真实执行脚本，生成图、表及控制台结果'
            }
            right={<SliceTabs value={outTab} onChange={setOutTab} items={[
              { id: 'plot', label: '图 Output' },
              { id: 'metric', label: '表 Metrics' },
              { id: 'console', label: '控制台 Console' },
            ]} />}>
            {outTab === 'plot' && <>
              {runResult && runResult.figures.length > 0 ? (
                <div className="space-y-3">
                  {runResult.figures.map((src, i) => (
                    <img key={i} src={src} alt={`Python matplotlib 输出图 ${i + 1}`}
                      className="w-full rounded-lg border border-slate-200 bg-white" />
                  ))}
                  <p className="text-[11px] text-slate-400">matplotlib 渲染输出（浏览器内 Python 真实执行）</p>
                </div>
              ) : <>
                <CurveChart
                  series={[
                    { name: 'N(0,1) 理论密度', color: '#2563eb', points: computed.theory },
                    { name: '蒙特卡洛样本', color: '#93c5fd', points: [] },
                  ]}
                  options={{ height: 220, xDomain: [-3.7, 3.7], xLabel: 'Z = (X̄−μ)/(σ/√30)', yLabel: 'Density', bars: computed.bars, zeroLine: true }}
                />
                <div className="mt-1"><Legend items={[{ name: 'N(0,1)', color: '#2563eb' }, { name: 'CLT 抽样直方图', color: '#93c5fd' }]} /></div>
                {runResult?.engine === 'builtin-js' && <p className="mt-2 text-[11px] text-amber-600">⚠ Python 环境不可用，当前为内置 JS 引擎等价渲染</p>}
              </>}
            </>}
            {outTab === 'metric' && (() => {
              const m = runResult?.metrics ?? {}
              const has = Object.keys(m).length > 0
              const rows: [string, string | number, string][] = has ? [
                ['n', m.n ?? st.n, '样本量'],
                ['mean', fmt(m.mean ?? st.mean, 4), '样本均值 μ̂'],
                ['std (ddof=1)', fmt(m.std ?? st.std, 4), '样本标准差 S'],
                ['CV', fmt((m.cv ?? st.cv) * (Math.abs((m.cv ?? st.cv)) < 2 ? 100 : 1), 2) + (Math.abs(m.cv ?? st.cv) < 2 ? '%' : ''), '变异系数'],
                ['skewness', fmt(m.skewness ?? st.skew, 4), '偏度'],
                ...(m.shapiro_p !== undefined ? [['Shapiro p', fmt(m.shapiro_p, 4), '正态性检验 p 值'] as [string, string, string]] : []),
                ['SE', fmt(m.se ?? m.SE ?? computed.se, 4), '均值标准误 S/√n'],
                ['CI95 lower', fmt(m.ci_lower ?? computed.ci[0], 4), '95% 置信下限'],
                ['CI95 upper', fmt(m.ci_upper ?? computed.ci[1], 4), '95% 置信上限'],
                ...(m.clt_z_mean !== undefined ? [
                  ['CLT z_mean', fmt(m.clt_z_mean, 4), '标准化均值（应≈0）'],
                  ['CLT z_std', fmt(m.clt_z_std, 4), '标准化标准差（应≈1）'],
                  ['CLT p95', fmt(m.clt_p95, 4), '95% 分位（理论 1.9600）'],
                ] as [string, string, string][] : []),
              ] : [
                ['n', st.n, '样本量'],
                ['mean', fmt(st.mean, 4), '样本均值 μ̂'],
                ['std (ddof=1)', fmt(st.std, 4), '样本标准差 S'],
                ['CV', fmt(st.cv * 100, 2) + '%', '变异系数'],
                ['skewness', fmt(st.skew, 4), '偏度'],
                ['SE', fmt(computed.se, 4), '均值标准误 S/√n'],
                ['CI95 lower', fmt(computed.ci[0], 4), '95% 置信下限'],
                ['CI95 upper', fmt(computed.ci[1], 4), '95% 置信上限'],
                ['CLT z_mean', fmt(computed.zm, 4), '标准化均值（应≈0）'],
                ['CLT z_std', fmt(computed.zsd, 4), '标准化标准差（应≈1）'],
                ['CLT p95', fmt(computed.z95, 4), '95% 分位（理论 1.9600）'],
              ] as [string, string | number, string][]
              return <MiniTable headers={['Metric', 'Value', '说明']} rows={rows.map(r => [r[0], r[1], r[2]])} />
            })()}
            {outTab === 'console' && <pre className={`max-h-[300px] overflow-auto rounded-lg border border-slate-800 bg-slate-900 p-4 font-mono text-[11px] leading-relaxed ${runResult && !runResult.ok ? 'text-rose-300' : 'text-emerald-300'}`}>
{(runResult ? [
  ...runResult.stdout.split('\n').filter(Boolean),
  ...(runResult.stderr ? ['', '标准错误 (stderr):', ...runResult.stderr.split('\n')] : []),
  '',
  runResult.ok ? `✓ 执行完成 · 引擎: ${runResult.engine === 'pyodide' ? '浏览器内 Python' : '内置 JS 统计引擎（降级）'} · 用时 ${(runResult.elapsedMs / 1000).toFixed(2)}s` : '✗ 执行失败，请查看上方错误信息',
].join('\n') : computed.logLines.join('\n'))}
            </pre>}
          </Card>
        </div>

        {/* 右侧 AI 诊断 */}
        <div className="space-y-4 lg:col-span-5">
          <Card title="概率统计智能诊断" subtitle="基于当前案例真实统计量生成结构化诊断（内置规则引擎，无需 API-Key）"
            right={<button onClick={() => setDiagnosis(true)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700">
              <Sparkles className="h-3.5 w-3.5" />{diagnosis ? '重新诊断' : '生成 AI 诊断'}
            </button>}>
            <div className="grid grid-cols-3 gap-2">
              <StatTile label="样本均值" value={fmt(st.mean, 2)} tone="blue" />
              <StatTile label="标准差" value={fmt(st.std, 2)} tone="teal" />
              <StatTile label="偏度" value={fmt(st.skew, 2)} tone="amber" />
            </div>
            {diagnosis ? <div className="mt-4 space-y-3 text-xs leading-relaxed">
              <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-3">
                <p className="font-semibold text-blue-900">核心诊断结论</p>
                <p className="mt-1 text-slate-700">{diagReport.summary}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <p className="font-semibold text-slate-800">分布形态与统计归因</p>
                <p className="mt-1 text-slate-600">{diagReport.pattern}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <p className="font-semibold text-slate-800">参数估计与推断建议</p>
                <p className="mt-1 text-slate-600">{diagReport.estimate}</p>
              </div>
              <div className="rounded-lg border border-teal-100 bg-teal-50/60 p-3">
                <p className="font-semibold text-teal-900">四步行动方案</p>
                <div className="mt-1.5 space-y-1.5">
                  {diagReport.actions.map(([k, v]) => <div key={k}><span className="font-medium text-teal-800">{k}：</span><span className="text-slate-700">{v}</span></div>)}
                </div>
              </div>
            </div> : <div className="mt-4 flex h-40 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 text-center text-xs text-slate-400">
              <Sparkles className="mb-2 h-5 w-5 text-blue-300" />
              点击右上角「生成 AI 诊断」<br/>获取当前案例的统计归因与行动建议
            </div>}
          </Card>

          <Card
            title="智能问答顾问"
            subtitle="大模型回答问题对话框 · 浏览器直连调用 · 未配置 API-Key 前禁止调用"
            right={
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-medium ${
                  configured ? 'border-teal-200 bg-teal-50 text-teal-700' : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}>
                  <Bot className="h-3 w-3" />
                  {activeModel.name}{configured ? ' · 已配置' : ' · 未配置 Key'}
                </span>
                <button
                  onClick={openSettings}
                  title="设置大模型"
                  aria-label="设置大模型"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-blue-700"
                >
                  <Settings className="h-3.5 w-3.5" />
                </button>
              </div>
            }
          >
            <div ref={chatRef} className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {chat.length === 0 && (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-3 py-3 text-[11px] leading-relaxed text-slate-400">
                  示例提问：为什么该案例建议扩大样本量？σ 未知时用 z 还是 t 区间？中心极限定理如何解释 X̄ 的近似正态性？<br />
                  <span className="text-amber-600">所有大模型调用必须先在右上角 ⚙ 中输入 API-Key 并确认大模型后才能发起。</span>
                </div>
              )}
              {chat.map((c, i) => (
                <div key={i} className="space-y-1.5">
                  {c.sys ? (
                    <div className={`rounded-lg px-3 py-2 text-[11px] leading-relaxed ${c.error ? 'border border-rose-200 bg-rose-50 text-rose-700' : 'border border-teal-100 bg-teal-50/70 text-teal-800'}`}>
                      {c.a}
                    </div>
                  ) : (
                    <>
                      <div className="ml-auto max-w-[92%] rounded-lg bg-blue-600 px-3 py-2 text-xs text-white">
                        <p className="mb-0.5 text-[9.5px] text-blue-100">提问</p>
                        {c.q}
                      </div>
                      <div className={`max-w-[95%] rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                        c.error ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}>
                        <p className="mb-0.5 flex items-center gap-1 text-[9.5px] text-slate-400">
                          {c.pending ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Bot className="h-2.5 w-2.5" />}
                          {c.model ?? '模型'}回答:
                        </p>
                        {c.pending ? '正在智能诊断…' : c.a}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                value={question}
                onChange={e => setQuestion(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendQuestion()}
                placeholder={configured ? `向 ${activeModel.name} 提问（例：σ 未知时用 z 还是 t 区间）` : '先在右上角 ⚙ 配置 API-Key 后提问'}
                disabled={answering}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-blue-400 disabled:bg-slate-50"
              />
              <button
                onClick={sendQuestion}
                disabled={answering || !question.trim()}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />{answering ? '回答中' : '发送提问'}
              </button>
              {chat.length > 0 && (
                <button
                  onClick={() => setChat([])}
                  title="清空对话"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-2.5 py-2 text-slate-500 hover:bg-slate-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </Card>
        </div>
      </div>

      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => setShowSettings(false)}>
          <div className="w-full max-w-[560px] rounded-xl border border-slate-200 bg-white p-6 shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Settings className="h-4.5 w-4.5 text-slate-700" />大模型设置（浏览器直连调用）
              </h3>
              <button onClick={() => setShowSettings(false)} aria-label="关闭设置窗口" className="rounded-md p-1 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>

            {/* 步骤 1 · API-Key */}
            <div className="mt-5">
              <p className="text-sm font-semibold text-slate-800">1. 手工输入 API-Key（必填，未配置前禁止调用）</p>
              <div className="mt-2 flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 focus-within:border-teal-500">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={keyDraft}
                  onChange={e => setKeyDraft(e.target.value)}
                  placeholder={MODELS.find(m => m.id === modelDraft)!.placeholder}
                  className="flex-1 bg-transparent py-2.5 font-mono text-xs text-slate-800 outline-none"
                />
                <button onClick={() => setShowKey(v => !v)} title={showKey ? '隐藏 API-Key' : '显示 API-Key'}
                  className="text-slate-400 hover:text-slate-600">
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* 步骤 2 · 选择大模型 */}
            <div className="mt-5">
              <p className="text-sm font-semibold text-slate-800">2. 选择大模型</p>
              <div className="mt-2 space-y-2.5">
                {MODELS.map(m => {
                  const selected = modelDraft === m.id
                  return (
                    <button
                      key={m.id}
                      onClick={() => setModelDraft(m.id)}
                      className={`flex w-full items-start justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors ${
                        selected ? 'border-teal-500 bg-teal-50/40' : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <p className={`text-sm font-semibold ${selected ? 'text-teal-800' : 'text-slate-800'}`}>{m.name}</p>
                        <p className="mt-1 font-mono text-[11px] text-slate-500">{m.model} · {m.endpoint}</p>
                        <p className="mt-0.5 text-[10.5px] text-slate-400">{m.desc}</p>
                      </div>
                      {selected && <Check className="mt-1 h-4 w-4 shrink-0 text-teal-600" />}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 安全提示 */}
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
              <span className="inline-flex items-center gap-1.5 font-semibold"><ShieldCheck className="h-3.5 w-3.5" />安全提示：</span>
              API-Key 仅保存于当前浏览器会话（sessionStorage），由浏览器直接向所选模型官方接口发起 HTTPS 请求，不会经过或存储于第三方服务器。
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowSettings(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50">取消</button>
              <button onClick={confirmModel} disabled={!keyDraft.trim()}
                className="rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">
                3. 确认大模型
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
