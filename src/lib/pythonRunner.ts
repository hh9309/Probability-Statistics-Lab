/* ============================================================
 * 浏览器内 Python 运行时（Pyodide）+ 全链路 JSON 安全解析
 *
 * 关键设计：
 * 1. 所有网络响应先校验 content-type 再解析 JSON，
 *    彻底杜绝 "Unexpected token '<', "<!DOCTYPE"... is not valid JSON"
 * 2. Pyodide CDN 加载失败（断网/被墙/返回 HTML）时自动降级
 *    到内置 JS 统计引擎，保证部署后「运行代码」始终可用
 * ============================================================ */

export interface RunResult {
  ok: boolean
  engine: 'pyodide' | 'builtin-js'
  stdout: string
  stderr: string
  /** base64 PNG（matplotlib 渲染结果） */
  figures: string[]
  metrics: Record<string, number>
  elapsedMs: number
  error?: string
}

export type LoadStatus = (msg: string) => void

/** 安全 JSON 解析：响应必须是 2xx 且 content-type 含 json，否则抛出可读错误 */
export async function safeJson(res: Response, what: string): Promise<any> {
  const ct = (res.headers.get('content-type') || '').toLowerCase()
  const text = await res.text().catch(() => '')
  if (!res.ok) {
    throw new Error(`${what} 返回 HTTP ${res.status}${text ? `：${text.slice(0, 120)}` : ''}`)
  }
  // 关键防护：HTML/纯文本误当 JSON
  if (ct && !ct.includes('json')) {
    const head = text.trimStart().slice(0, 30).toUpperCase()
    if (head.startsWith('<!DOCTYPE') || head.startsWith('<HTML')) {
      throw new Error(`${what} 返回了 HTML 页面而非 JSON（通常是网络被拦截、CDN 不可达或路径回退到 index.html），请检查网络或稍后重试`)
    }
    throw new Error(`${what} 返回了非 JSON 内容（content-type: ${ct}），请检查接口地址是否正确`)
  }
  try {
    return JSON.parse(text)
  } catch (e: any) {
    const head = text.trimStart().slice(0, 30).toUpperCase()
    if (head.startsWith('<!DOCTYPE') || head.startsWith('<HTML')) {
      throw new Error(`${what} 返回了 HTML 页面而非 JSON（通常是网络被拦截或 CDN 不可达），请检查网络后重试`)
    }
    throw new Error(`${what} 返回的 JSON 解析失败：${String(e?.message || e).slice(0, 120)}`)
  }
}

/* ---------------- Pyodide 加载 ---------------- */

const PYODIDE_VERSION = '0.26.4'
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`
const LOAD_TIMEOUT_MS = 120_000

let pyodidePromise: Promise<any> | null = null

function loadScript(src: string, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script')
    const timer = setTimeout(() => {
      el.remove()
      reject(new Error(`加载 ${src} 超时（${Math.round(timeoutMs / 1000)}s）`))
    }, timeoutMs)
    el.src = src
    el.async = true
    el.onload = () => { clearTimeout(timer); resolve() }
    el.onerror = () => {
      clearTimeout(timer)
      el.remove()
      reject(new Error(`无法从 CDN 加载 ${src}，请检查网络连接后重试`))
    }
    document.head.appendChild(el)
  })
}

/** 加载 Pyodide + numpy/scipy/matplotlib；失败时抛出可读错误（不带裸 JSON 异常） */
export async function loadPyodideRuntime(onStatus?: LoadStatus): Promise<any> {
  if (pyodidePromise) return pyodidePromise

  pyodidePromise = (async () => {
    onStatus?.('正在加载浏览器内 Python 运行环境（首次约需 30-60 秒）')
    const w = window as any
    if (typeof w.loadPyodide !== 'function') {
      await loadScript(`${PYODIDE_BASE}pyodide.js`, LOAD_TIMEOUT_MS)
    }
    onStatus?.('正在初始化 Python 内核')
    const py = await w.loadPyodide({ indexURL: PYODIDE_BASE })

    // 逐包加载 + 网络抖动自动重试（jsdelivr 偶发 Failed to fetch）
    const loadWithRetry = async (name: string, retries = 3) => {
      for (let i = 1; i <= retries; i++) {
        try {
          await py.loadPackage(name)
          return
        } catch (e: any) {
          if (i === retries) throw new Error(`加载 ${name} 失败：${String(e?.message || e).slice(0, 80)}`)
          onStatus?.(`正在重试加载 ${name}（${i}/${retries - 1}）`)
          await new Promise(r => setTimeout(r, 1200 * i))
        }
      }
    }

    onStatus?.('正在装载 numpy / scipy / pandas')
    await loadWithRetry('numpy')
    await loadWithRetry('scipy')

    // pandas / matplotlib 依赖较多，单独容错：失败时注入轻量 stub，
    // 保证脚本数值部分照常执行，图表由内置 JS 引擎补渲染
    let pandasOk = true
    try {
      await loadWithRetry('pandas')
      await py.runPythonAsync('import pandas')
    } catch {
      pandasOk = false
    }
    if (!pandasOk) {
      await py.runPythonAsync(`
import sys, types
_pd = types.ModuleType('pandas')
_pd.DataFrame = lambda *a, **k: None
_pd.Series = lambda *a, **k: None
_pd.read_csv = lambda *a, **k: None
sys.modules['pandas'] = _pd
print('###PD_STUB###')
`)
    }

    // matplotlib 依赖较多（fonttools/Pillow/dateutil…），单独容错：
    // 失败时注入轻量 stub，保证脚本数值部分照常执行，图表由内置 JS 引擎补渲染
    onStatus?.('正在装载 matplotlib')
    let matplotlibOk = true
    try {
      await loadWithRetry('matplotlib')
      await py.runPythonAsync('import matplotlib, matplotlib.pyplot')
    } catch {
      matplotlibOk = false
    }
    if (!matplotlibOk) {
      await py.runPythonAsync(`
import sys, types
_stub = types.ModuleType('matplotlib')
_stub.use = lambda *a, **k: None
_sub = types.ModuleType('matplotlib.pyplot')
for _n in ('hist','plot','axvline','axvspan','title','xlabel','ylabel','legend','grid','show','figure','subplots','scatter','bar','pie','savefig','tight_layout','xlim','ylim','xticks','yticks','text','annotate','fill_between','step','errorbar','imshow','contour','twinx','cla','clf','close'):
    setattr(_sub, _n, lambda *a, **k: None)
_sub.gcf = lambda: types.SimpleNamespace(savefig=lambda *a, **k: None)
_sub.get_fignums = lambda: []
_stub.pyplot = _sub
sys.modules['matplotlib'] = _stub
sys.modules['matplotlib.pyplot'] = _sub
print('###PLT_STUB###')
`)
    }
    return { py, matplotlibOk, pandasOk }
  })()

  try {
    return await pyodidePromise
  } catch (e: any) {
    pyodidePromise = null // 允许下次重试
    const msg = String(e?.message || e)
    // 保底：任何底层 JSON/HTML 错误都转换成可读提示
    if (msg.includes('DOCTYPE') || msg.includes('is not valid JSON') || msg.includes('Unexpected token')) {
      throw new Error('无法从 CDN 加载 Python 运行环境（CDN 返回了 HTML 或无效内容），请检查网络连接后重试')
    }
    throw new Error(msg)
  }
}

/* ---------------- 执行 Python 脚本 ---------------- */

/**
 * 在浏览器内真实执行 Python 统计脚本：
 * - 捕获 stdout / stderr
 * - 自动以 Agg 后端渲染 matplotlib 图表并导出 base64 PNG
 * - 从 stdout 中解析 ###METRICS### JSON 标记
 */
export async function runPythonScript(
  runtime: { py: any; matplotlibOk: boolean; pandasOk: boolean },
  userCode: string,
  onStatus?: LoadStatus,
): Promise<{ stdout: string; stderr: string; figures: string[]; metrics: Record<string, number>; matplotlibOk: boolean; pandasOk: boolean }> {
  const { py, matplotlibOk, pandasOk } = runtime
  onStatus?.('正在浏览器内执行 Python 统计脚本')

  // 图表捕获包装：在用户代码后把所有 figure 导出为 base64 PNG
  const wrapper = `
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as _plt
import io as _io, base64 as _b64, json as _json
_plt.show = lambda *a, **k: None   # Agg 下 show() 无操作，图由下方统一导出

${userCode}

# --- 结果导出协议 ---
_figs = []
for _i in _plt.get_fignums():
    _fig = _plt.figure(_i)
    _buf = _io.BytesIO()
    _fig.savefig(_buf, format='png', dpi=110, bbox_inches='tight')
    _buf.seek(0)
    _figs.append('data:image/png;base64,' + _b64.b64encode(_buf.read()).decode())
print('###FIGURES###' + _json.dumps(_figs))
`

  const stdoutChunks: string[] = []
  const stderrChunks: string[] = []
  py.setStdout({ batched: (s: string) => stdoutChunks.push(s) })
  py.setStderr({ batched: (s: string) => stderrChunks.push(s) })

  let pyError = ''
  try {
    await py.runPythonAsync(wrapper)
  } catch (e: any) {
    pyError = String(e?.message || e)
  }

  const rawOut = stdoutChunks.join('')
  const rawErr = stderrChunks.join('')

  // 解析图表协议标记
  let figures: string[] = []
  let stdout = rawOut
  const figIdx = rawOut.indexOf('###FIGURES###')
  if (figIdx >= 0) {
    const jsonStr = rawOut.slice(figIdx + '###FIGURES###'.length).trim()
    stdout = rawOut.slice(0, figIdx)
    try {
      const parsed = JSON.parse(jsonStr)
      if (Array.isArray(parsed)) figures = parsed
    } catch {
      // 图表协议损坏不阻断结果展示
    }
  }

  // 解析指标协议标记（脚本可自行 print("###METRICS###{...}")）
  const metrics: Record<string, number> = {}
  const metIdx = stdout.indexOf('###METRICS###')
  if (metIdx >= 0) {
    const jsonStr = stdout.slice(metIdx + '###METRICS###'.length).trim().split('\n')[0]
    stdout = stdout.slice(0, metIdx)
    try {
      const parsed = JSON.parse(jsonStr)
      if (parsed && typeof parsed === 'object') Object.assign(metrics, parsed)
    } catch { /* 忽略 */ }
  }

  return {
    stdout: stdout.trimEnd(),
    stderr: (rawErr + (pyError ? (rawErr ? '\n' : '') + pyError : '')).trimEnd(),
    figures,
    metrics,
    matplotlibOk,
    pandasOk,
  }
}
