# 研究生数学三

理论与模拟驱动的交互式概率统计学习平台：11 个功能模块覆盖从随机事件到统计推断的完整知识链，所有图表自研 SVG 渲染，计算引擎纯前端实现，构建后可直接静态部署。

## 技术栈

Vite 8 + React 19 + TypeScript + Tailwind CSS 4，自研 SVG 图表库与统计计算引擎（分布/分位数/特殊函数），无后端依赖。

## 快速开始

```bash
npm install
npm run dev        # 开发模式
npm run build      # 生产构建 → dist/
npm run preview    # 本地预览构建产物
npm run typecheck  # 类型检查
```

## 部署

`vite.config.ts` 已设 `base: './'`，`dist/` 可托管于任意静态服务。发布 GitHub Pages：

```bash
npm run deploy
```

## 亮点

- **浏览器内 Python 真实执行**：Pyodide 加载 numpy/scipy/matplotlib，网络不可用时自动降级内置 JS 引擎
- **大模型智能问答**：支持 Gemini 3 Flash / DeepSeek-V4-Pro 浏览器直连调用（API-Key 仅存 sessionStorage）
- **可复现计算**：固定随机种子，跨模块结果一致；置信区间统一 t 口径
- **学习追踪**：模块进度、参数状态自动保存至 localStorage
