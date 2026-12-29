import { mean, std, mulberry32, randNormal, randExponential, randPoisson, randBinomial, skewness } from './stats'

export interface CaseRecord {
  period: number
  value: number
  group: string
  note?: string
}

export interface ProbCase {
  id: string
  code: string
  industry: string
  title: string
  subject: string
  unit: string
  description: string
  features: string[]
  painPoint: string
  theoryDist: string
  method: string
  seed: number
  slices: string[]
  records: CaseRecord[]
  params: { n: number; mu: number; sigma: number; lambda: number; p: number; slice: string }
}

interface CaseSeed {
  id: string
  code: string
  industry: string
  title: string
  subject: string
  unit: string
  description: string
  features: string[]
  painPoint: string
  theoryDist: string
  method: string
  seed: number
  slices: string[]
  params: ProbCase['params']
}

const CASE_SEEDS: CaseSeed[] = [
  {
    id: 'CASE-01', code: 'CASE-01', industry: '重复试验 · 伯努利',
    title: '硬币抛掷与伯努利试验：频率稳定性的大数定律',
    subject: '均匀硬币连续抛掷 200 次的正面计数',
    unit: '次 / 组',
    description: '以 20 组、每组 100 次独立伯努利试验构造二项样本，观察样本频率随试验次数增加向理论概率 p=0.5 收敛的规律，并验证 De Moivre–Laplace 中心极限定理的正态近似。',
    features: ['独立重复试验', '二项分布 B(n,p)', '频率收敛', '正态近似'],
    painPoint: '如何定量刻画“频率稳定于概率”的收敛速度，并给出样本比例置信区间？',
    theoryDist: 'B(100, 0.5)', method: '大数定律 + 中心极限定理',
    seed: 202601, slices: ['全部切片', '前10组', '后10组', '偶数组'],
    params: { n: 100, mu: 50, sigma: 5, lambda: 50, p: 0.5, slice: '全部切片' },
  },
  {
    id: 'CASE-02', code: 'CASE-02', industry: '保险精算 · 泊松',
    title: '车险理赔次数：泊松过程与稀有事件建模',
    subject: '某财险公司 36 个月月度车险理赔件数',
    unit: '件 / 月',
    description: '月度理赔次数服从参数 λ≈18 的泊松分布，具备 E(X)=Var(X)=λ 的等离散特征；通过极大似然估计 λ̂=X̄，并检验实际数据是否存在过度离散。',
    features: ['计数过程', '等离散特征', '极大似然估计', '泊松逼近'],
    painPoint: '当索赔次数出现过度离散时，纯泊松假设是否仍适用？如何评估 λ̂ 的精度？',
    theoryDist: 'P(18)', method: '矩估计 / MLE + χ² 拟合优度',
    seed: 202602, slices: ['全部切片', '上半年', '下半年', '季度切片'],
    params: { n: 36, mu: 18, sigma: 4.24, lambda: 18, p: 0.18, slice: '全部切片' },
  },
  {
    id: 'CASE-03', code: 'CASE-03', industry: '工业质量 · 正态',
    title: '精密轴件直径误差：正态过程与 3σ 质量控制',
    subject: '数控车床加工 80 批抽检轴件直径偏差',
    unit: 'μm / 批',
    description: '加工误差由大量微小独立随机因素叠加而成，近似服从 N(0, 4²)。利用 3σ 原则设定控制上下限，并通过 t 区间估计总体均值是否发生系统性漂移。',
    features: ['中心极限定理', '3σ 原则', 't 分布', '过程能力'],
    painPoint: '如何区分随机波动与系统性偏置，并在小样本下估计均值漂移？',
    theoryDist: 'N(0, 4²)', method: 't 检验 + 置信区间',
    seed: 202603, slices: ['全部切片', '白班', '夜班', '设备A', '设备B'],
    params: { n: 80, mu: 0, sigma: 4, lambda: 12, p: 0.9973, slice: '全部切片' },
  },
  {
    id: 'CASE-04', code: 'CASE-04', industry: '排队服务 · 指数',
    title: '客服中心通话间隔：指数分布与无记忆性检验',
    subject: '呼叫中心 60 通来电的到达时间间隔',
    unit: '分钟 / 次',
    description: '在平稳泊松到达假设下，相邻来电间隔服从指数分布 E(λ)，均值 1/λ。利用无记忆性 P(X>s+t | X>s)=P(X>t) 与 KS 统计量检验指数性。',
    features: ['等待时间', '无记忆性', '泊松流', '尾部概率'],
    painPoint: '长尾等待事件是否违背无记忆性？如何对 λ 做区间估计？',
    theoryDist: 'E(0.4)', method: 'MLE + 分位数检验',
    seed: 202604, slices: ['全部切片', '工作日', '周末', '高峰时段'],
    params: { n: 60, mu: 2.5, sigma: 2.5, lambda: 0.4, p: 0.63, slice: '全部切片' },
  },
  {
    id: 'CASE-05', code: 'CASE-05', industry: '医学诊断 · 贝叶斯',
    title: '疾病筛检假阳性悖论：贝叶斯后验概率推演',
    subject: '1 000 人筛查中金标准阳/阴性与检测试剂结果',
    unit: '人 / 筛查批次',
    description: '患病率仅 1% 时，即使灵敏度 95%、特异度 90%，阳性预测值仍显著低于直觉预期。通过全概率公式与贝叶斯公式拆解先验、似然与后验的传导关系。',
    features: ['低患病率', '假阳性悖论', '全概率公式', '后验概率'],
    painPoint: '为何“准确率 90%”的试剂阳性后真实患病概率远不足 90%？',
    theoryDist: 'Bernoulli(0.01)', method: '全概率 + 贝叶斯公式',
    seed: 202605, slices: ['全部切片', '男性组', '女性组', '高危人群'],
    params: { n: 1000, mu: 10, sigma: 3.15, lambda: 10, p: 0.01, slice: '全部切片' },
  },
  {
    id: 'CASE-06', code: 'CASE-06', industry: '抽样调查 · 估计',
    title: '居民可支配收入抽样：点估计与置信区间',
    subject: '某地区 100 户居民月可支配收入抽样',
    unit: '百元 / 户',
    description: '总体右偏且方差未知，依据中心极限定理，样本均值 X̄ 近似正态；在重复抽样下比较多组样本构造的 95% 置信区间对真值的覆盖率。',
    features: ['右偏总体', '未知方差', 't 区间估计', '覆盖率验证'],
    painPoint: '右偏总体下小样本均值是否仍可靠？如何确定满足精度要求的样本量？',
    theoryDist: '对数正态近似', method: '样本量确定 + t 区间',
    seed: 202606, slices: ['全部切片', '城镇', '乡村', '高收入层'],
    params: { n: 100, mu: 62, sigma: 24, lambda: 62, p: 0.95, slice: '全部切片' },
  },
]

function buildRecords(seed: CaseSeed): CaseRecord[] {
  const rng = mulberry32(seed.seed)
  const records: CaseRecord[] = []
  const N = seed.id === 'CASE-01' ? 20 : seed.id === 'CASE-05' ? 24 : seed.id === 'CASE-06' ? 48 : 36
  for (let i = 0; i < N; i++) {
    let value = 0
    switch (seed.id) {
      case 'CASE-01': value = randBinomial(rng, 100, 0.5); break
      case 'CASE-02': value = randPoisson(rng, 18 + 1.5 * Math.sin(i / 5)); break
      case 'CASE-03': value = randNormal(rng, 0.35, 3.9); break
      case 'CASE-04': value = randExponential(rng, 0.4) * 1.02; break
      case 'CASE-05': value = (i % 3 === 0 ? 1 : 0) * 10 + rng() * 6; break
      case 'CASE-06': value = Math.exp(randNormal(rng, Math.log(52), 0.34)); break
    }
    value = Math.round(value * 100) / 100
    const gi = seed.params.slice === '全部切片' ? 0 : i
    records.push({
      period: i + 1,
      value,
      group: seed.slices.length > 1 ? seed.slices[1 + (gi % (seed.slices.length - 1))] : '全部切片',
    })
  }
  return records
}

export const CASES: ProbCase[] = CASE_SEEDS.map(c => {
  const records = buildRecords(c)
  return {
    ...c,
    params: { ...c.params, mu: mean(records.map(r => r.value)) },
    records,
  }
})

export function caseStats(c: ProbCase) {
  const vals = c.records.map(r => r.value)
  const m = mean(vals), s = std(vals, true)
  return {
    n: vals.length,
    mean: m,
    std: s,
    cv: m ? s / Math.abs(m) : 0,
    min: Math.min(...vals),
    max: Math.max(...vals),
    skew: skewness(vals),
  }
}
