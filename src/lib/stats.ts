/* ============================================================
 * 概率论与数理统计 · 浏览器端数值计算引擎
 * 覆盖分布 PDF/PMF/CDF、分位数、抽样、数字特征与统计推断
 * ============================================================ */

export const SQRT2PI = Math.sqrt(2 * Math.PI)
export const SQRT2 = Math.sqrt(2)

/* ---------- 基础特殊函数 ---------- */
export function logGamma(z: number): number {
  const g = [
    676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012,
    9.9843695780195716e-6, 1.5056327351493116e-7,
  ]
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z)
  z -= 1
  let x = 0.99999999999980993
  for (let i = 0; i < g.length; i++) x += g[i] / (z + i + 1)
  const t = z + g.length - 0.5
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x)
}

export function gamma(z: number): number {
  return Math.exp(logGamma(z))
}

export function comb(n: number, k: number): number {
  if (k < 0 || k > n) return 0
  if (k === 0 || k === n) return 1
  return Math.exp(logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1))
}

// 正则化不完全贝塔函数 I_x(a,b) — 连分式法 (Numerical Recipes)
export function betacf(a: number, b: number, x: number): number {
  const MAXIT = 200, EPS = 3e-12, FPMIN = 1e-30
  const qab = a + b, qap = a + 1, qam = a - 1
  let c = 1, d = 1 - (qab * x) / qap
  if (Math.abs(d) < FPMIN) d = FPMIN
  d = 1 / d
  let h = d
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < EPS) break
  }
  return h
}

export function betai(a: number, b: number, x: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x))
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a
  return 1 - (bt * betacf(b, a, 1 - x)) / b
}

// 正则化下不完全伽马 P(a,x)
export function gammap(a: number, x: number): number {
  if (x <= 0) return 0
  if (x < a + 1) {
    let ap = a, sum = 1 / a, del = sum
    for (let n = 1; n <= 300; n++) {
      ap += 1
      del *= x / ap
      sum += del
      if (Math.abs(del) < Math.abs(sum) * 1e-13) break
    }
    return sum * Math.exp(-x + a * Math.log(x) - logGamma(a))
  }
  let b = x + 1 - a, c = 1 / 1e-30, d = 1 / b, h = d
  for (let i = 1; i <= 300; i++) {
    const an = -i * (i - a)
    b += 2
    d = an * d + b
    if (Math.abs(d) < 1e-30) d = 1e-30
    c = b + an / c
    if (Math.abs(c) < 1e-30) c = 1e-30
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < 1e-13) break
  }
  return 1 - Math.exp(-x + a * Math.log(x) - logGamma(a)) * h
}

/* ---------- 随机数生成 ---------- */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type RNG = () => number

export function randNormal(rng: RNG = Math.random, mu = 0, sigma = 1): number {
  const u1 = Math.max(1e-12, rng()), u2 = rng()
  const z = SQRT2 * Math.sqrt(-Math.log(u1)) * Math.cos(2 * Math.PI * u2)
  // 限制极端值
  return mu + sigma * Math.max(-8, Math.min(8, z))
}

export function randGamma(rng: RNG, shape: number, scale = 1): number {
  // Marsaglia-Tsang
  if (shape < 1) return randGamma(rng, shape + 1, scale) * Math.pow(rng(), 1 / shape)
  const d = shape - 1 / 3
  const c = 1 / Math.sqrt(9 * d)
  for (;;) {
    let x, v
    do {
      x = randNormal(rng)
      v = 1 + c * x
    } while (v <= 0)
    v = v * v * v
    const u = rng()
    if (u < 1 - 0.0331 * x * x * x * x) return d * v * scale
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * scale
  }
}

export function randChisq(rng: RNG, df: number): number {
  return randGamma(rng, df / 2, 2)
}

export function randT(rng: RNG, df: number): number {
  return randNormal(rng) / Math.sqrt(randChisq(rng, df) / df)
}

export function randF(rng: RNG, d1: number, d2: number): number {
  return (randChisq(rng, d1) / d1) / (randChisq(rng, d2) / d2)
}

export function randPoisson(rng: RNG, lambda: number): number {
  const L = Math.exp(-lambda)
  let k = 0, p = 1
  do { k++; p *= rng() } while (p > L)
  return k - 1
}

export function randBinomial(rng: RNG, n: number, p: number): number {
  let s = 0
  for (let i = 0; i < n; i++) if (rng() < p) s++
  return s
}

export function randGeometric(rng: RNG, p: number): number {
  return Math.floor(Math.log(Math.max(1e-12, 1 - rng())) / Math.log(1 - p)) + 1
}

export function randExponential(rng: RNG, lambda: number): number {
  return -Math.log(Math.max(1e-12, rng())) / lambda
}

export function randUniform(rng: RNG, a: number, b: number): number {
  return a + (b - a) * rng()
}

/* ---------- PDF / PMF / CDF ---------- */
export function normPdf(x: number, mu = 0, sigma = 1): number {
  return Math.exp(-0.5 * Math.pow((x - mu) / sigma, 2)) / (sigma * SQRT2PI)
}

export function normCdf(x: number, mu = 0, sigma = 1): number {
  return 0.5 * (1 + erf((x - mu) / (sigma * SQRT2)))
}

// Abramowitz-Stegun erf 近似 (精度 1.5e-7)
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1
  x = Math.abs(x)
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741,
    a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911
  const t = 1 / (1 + p * x)
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x)
  return sign * y
}

// 标准正态分位数 (Acklam 近似)
export function normQuantile(p: number): number {
  if (p <= 0) return -Infinity
  if (p >= 1) return Infinity
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02,
    1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00]
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02,
    6.680131188771972e+01, -1.328068155288572e+01]
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00,
    -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00]
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00]
  const plow = 0.02425, phigh = 1 - plow
  let q, r
  if (p < plow) {
    q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  if (p > phigh) {
    q = Math.sqrt(-2 * Math.log(1 - p))
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  q = p - 0.5
  r = q * q
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}

export function expPdf(x: number, lambda: number): number {
  return x >= 0 ? lambda * Math.exp(-lambda * x) : 0
}
export function expCdf(x: number, lambda: number): number {
  return x >= 0 ? 1 - Math.exp(-lambda * x) : 0
}
export function expQuantile(p: number, lambda: number): number {
  return -Math.log(1 - p) / lambda
}
export function unifPdf(x: number, a: number, b: number): number {
  return x >= a && x <= b ? 1 / (b - a) : 0
}
export function unifCdf(x: number, a: number, b: number): number {
  return x < a ? 0 : x > b ? 1 : (x - a) / (b - a)
}
export function binomPmf(k: number, n: number, p: number): number {
  if (k < 0 || k > n || !Number.isInteger(k)) return 0
  return comb(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k)
}
export function binomCdf(k: number, n: number, p: number): number {
  let s = 0
  for (let i = 0; i <= Math.floor(k); i++) s += binomPmf(i, n, p)
  return Math.min(1, s)
}
export function poissonPmf(k: number, lambda: number): number {
  if (k < 0 || !Number.isInteger(k)) return 0
  return Math.exp(-lambda + k * Math.log(lambda) - logGamma(k + 1))
}
export function poissonCdf(k: number, lambda: number): number {
  let s = 0
  for (let i = 0; i <= Math.floor(k); i++) s += poissonPmf(i, lambda)
  return Math.min(1, s)
}
export function geomPmf(k: number, p: number): number {
  return k >= 1 && Number.isInteger(k) ? Math.pow(1 - p, k - 1) * p : 0
}
export function geomCdf(k: number, p: number): number {
  return k >= 1 ? 1 - Math.pow(1 - p, Math.floor(k)) : 0
}
export function chisqPdf(x: number, df: number): number {
  if (x <= 0) return 0
  return Math.exp((df / 2 - 1) * Math.log(x) - x / 2 - logGamma(df / 2) - (df / 2) * Math.log(2))
}
export function chisqCdf(x: number, df: number): number {
  return gammap(df / 2, x / 2)
}
export function tPdf(x: number, df: number): number {
  return Math.exp(logGamma((df + 1) / 2) - logGamma(df / 2)) / Math.sqrt(df * Math.PI) *
    Math.pow(1 + x * x / df, -(df + 1) / 2)
}
export function tCdf(x: number, df: number): number {
  const p = betai(df / 2, 0.5, df / (df + x * x)) / 2
  return x >= 0 ? 1 - p : p
}
export function fPdf(x: number, d1: number, d2: number): number {
  if (x <= 0) return 0
  const logv = 0.5 * (d1 * Math.log(d1 / d2) + (d1 - 2) * Math.log(x) - (d1 + d2) * Math.log(1 + (d1 / d2) * x)) +
    logGamma((d1 + d2) / 2) - logGamma(d1 / 2) - logGamma(d2 / 2)
  return Math.exp(logv)
}
export function fCdf(x: number, d1: number, d2: number): number {
  if (x <= 0) return 0
  return betai(d1 / 2, d2 / 2, (d1 * x) / (d1 * x + d2))
}

// 二分法求分位数
function invertCdf(cdf: (x: number) => number, lo: number, hi: number, p: number): number {
  let a = lo, b = hi
  for (let i = 0; i < 80; i++) {
    const m = (a + b) / 2
    if (cdf(m) < p) a = m
    else b = m
  }
  return (a + b) / 2
}
export function tQuantile(p: number, df: number): number {
  return invertCdf(x => tCdf(x, df), -100, 100, p)
}
export function chisqQuantile(p: number, df: number): number {
  return invertCdf(x => chisqCdf(x, df), 0, Math.max(200, df * 8), p)
}
export function fQuantile(p: number, d1: number, d2: number): number {
  return invertCdf(x => fCdf(x, d1, d2), 0, 200, p)
}

/* ---------- 描述性统计 ---------- */
export function mean(a: number[]): number {
  return a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0
}
export function variance(a: number[], sample = false): number {
  if (a.length < 2) return 0
  const m = mean(a)
  return a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - (sample ? 1 : 0))
}
export function std(a: number[], sample = false): number {
  return Math.sqrt(variance(a, sample))
}
export function covariance(x: number[], y: number[], sample = false): number {
  const n = Math.min(x.length, y.length)
  if (n < 2) return 0
  const mx = mean(x.slice(0, n)), my = mean(y.slice(0, n))
  let s = 0
  for (let i = 0; i < n; i++) s += (x[i] - mx) * (y[i] - my)
  return s / (n - (sample ? 1 : 0))
}
export function correlation(x: number[], y: number[]): number {
  const sx = std(x), sy = std(y)
  return sx && sy ? covariance(x, y) / (sx * sy) : 0
}
export function quantile(a: number[], p: number): number {
  if (!a.length) return 0
  const s = [...a].sort((u, v) => u - v)
  const pos = (s.length - 1) * p
  const lo = Math.floor(pos), hi = Math.ceil(pos)
  return s[lo] + (s[hi] - s[lo]) * (pos - lo)
}
export function median(a: number[]): number { return quantile(a, 0.5) }
export function skewness(a: number[]): number {
  const n = a.length
  if (n < 3) return 0
  const m = mean(a), s = std(a)
  if (!s) return 0
  return (a.reduce((sum, v) => sum + ((v - m) / s) ** 3, 0) * n) / ((n - 1) * (n - 2))
}
export function kurtosis(a: number[]): number {
  const n = a.length
  if (n < 4) return 0
  const m = mean(a), s = std(a)
  if (!s) return 0
  const g2 = a.reduce((sum, v) => sum + ((v - m) / s) ** 4, 0) / n - 3
  return g2
}
export function histogram(data: number[], bins: number, fixedMin?: number, fixedMax?: number) {
  const lo = fixedMin ?? Math.min(...data)
  const hi = fixedMax ?? Math.max(...data)
  const width = (hi - lo) / bins || 1
  const counts = new Array(bins).fill(0)
  for (const v of data) {
    let idx = Math.floor((v - lo) / width)
    idx = Math.max(0, Math.min(bins - 1, idx))
    counts[idx]++
  }
  return counts.map((c, i) => ({
    x0: lo + i * width,
    x1: lo + (i + 1) * width,
    x: lo + (i + 0.5) * width,
    count: c,
    density: c / (data.length * width),
    freq: c / data.length,
  }))
}

/* ---------- 分布元数据 ---------- */
export type DistId = 'bernoulli' | 'binomial' | 'poisson' | 'geometric' | 'uniform' | 'exponential' | 'normal'

export interface DistMeta {
  id: DistId
  name: string
  en: string
  type: '离散型' | '连续型'
  params: string
  support: string
  expectation: string
  variance: string
  color: string
  note: string
}

export const DIST_META: DistMeta[] = [
  { id: 'bernoulli', name: '0-1 分布（伯努利）', en: 'Bernoulli B(1,p)', type: '离散型', params: 'p ∈ (0,1)', support: '{0, 1}', expectation: 'p', variance: 'p(1−p)', color: '#2563eb', note: '一次伯努利试验成功次数的分布，是二项分布的基石。' },
  { id: 'binomial', name: '二项分布', en: 'Binomial B(n,p)', type: '离散型', params: 'n ∈ ℕ⁺, p ∈ (0,1)', support: '{0,1,…,n}', expectation: 'np', variance: 'np(1−p)', color: '#0d9488', note: 'n 次独立重复试验中成功次数；np≥5 时可用正态近似。' },
  { id: 'poisson', name: '泊松分布', en: 'Poisson P(λ)', type: '离散型', params: 'λ > 0', support: '{0,1,2,…}', expectation: 'λ', variance: 'λ', color: '#7c3aed', note: '稀有事件在固定时间/空间内发生次数，E(X)=Var(X)=λ。' },
  { id: 'geometric', name: '几何分布', en: 'Geometric G(p)', type: '离散型', params: 'p ∈ (0,1)', support: '{1,2,3,…}', expectation: '1/p', variance: '(1−p)/p²', color: '#d97706', note: '独立试验中首次成功所需试验次数，具有无记忆性。' },
  { id: 'uniform', name: '均匀分布', en: 'Uniform U(a,b)', type: '连续型', params: 'a < b', support: '[a, b]', expectation: '(a+b)/2', variance: '(b−a)²/12', color: '#0891b2', note: '区间上等可能取值，密度恒定，是随机数生成的基础。' },
  { id: 'exponential', name: '指数分布', en: 'Exponential E(λ)', type: '连续型', params: 'λ > 0', support: '[0, +∞)', expectation: '1/λ', variance: '1/λ²', color: '#e11d48', note: '泊松过程的等待时间间隔，具备无记忆性 P(X>s+t|X>s)=P(X>t)。' },
  { id: 'normal', name: '正态分布', en: 'Normal N(μ,σ²)', type: '连续型', params: 'μ ∈ ℝ, σ > 0', support: '(−∞, +∞)', expectation: 'μ', variance: 'σ²', color: '#2563eb', note: '中心极限定理的极限分布；标准化 Z=(X−μ)/σ ~ N(0,1)。' },
]

export const NORMAL_CRITICAL: Record<number, number> = {
  0.90: 1.6449, 0.95: 1.9600, 0.99: 2.5758,
}

export function fmt(v: number, digits = 3): string {
  if (!Number.isFinite(v)) return '—'
  if (Math.abs(v) < 1e-10) return '0'
  if (Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-3 && v !== 0)) return v.toExponential(2)
  return v.toFixed(digits)
}
