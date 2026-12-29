export interface SharedState {
  caseId: string
  go: (id: string) => void
  completed: string[]
  toggleComplete: (id: string) => void
}

export interface NavTier {
  tierTitle: string
  items: { id: string; label: string; short: string }[]
}

export const NAV_TIERS: NavTier[] = [
  {
    tierTitle: '第一层 · 理论与案例',
    items: [
      { id: '01', label: '01 概率统计理论与代数模型', short: '理论与代数模型' },
      { id: '02', label: '02 六大实战案例库', short: '六大实战案例库' },
    ],
  },
  {
    tierTitle: '第二层 · 概率与分布',
    items: [
      { id: '03', label: '03 随机事件与概率计算', short: '随机事件与概率' },
      { id: '04', label: '04 一维随机变量及其分布', short: '一维随机变量与分布' },
      { id: '05', label: '05 多维随机变量及其分布', short: '多维随机变量与分布' },
    ],
  },
  {
    tierTitle: '第三层 · 数字特征与极限',
    items: [
      { id: '06', label: '06 数学期望、方差与数字特征', short: '期望、方差与数字特征' },
      { id: '07', label: '07 大数定律与中心极限定理', short: '大数定律与中心极限定理' },
    ],
  },
  {
    tierTitle: '第四层 · 数理统计与推断',
    items: [
      { id: '08', label: '08 数理统计与抽样分布', short: '数理统计与抽样分布' },
      { id: '09', label: '09 参数估计与统计应用', short: '参数估计与统计应用' },
    ],
  },
  {
    tierTitle: '第五层 · 计算与决策',
    items: [
      { id: '10', label: '10 Python统计计算与AI诊断', short: 'Python计算与AI诊断' },
      { id: '11', label: '11 知识导引与报告导出', short: '知识导引与报告导出' },
    ],
  },
]
