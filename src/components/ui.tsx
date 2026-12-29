import React from 'react'
import { ArrowRight, Info } from 'lucide-react'

export function ModuleHeader({
  tier, title, desc, nextLabel, onNext, right,
}: {
  tier: string
  title: string
  desc: string
  nextLabel?: string
  onNext?: () => void
  right?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500">{tier}</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{title}</h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600">{desc}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {right}
        {nextLabel && onNext && (
          <button onClick={onNext} className="shrink-0 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 shadow-sm">
            {nextLabel} →
          </button>
        )}
      </div>
    </div>
  )
}

export function Card({
  title, subtitle, right, children, className = '', bodyClass = '',
}: {
  title?: React.ReactNode
  subtitle?: React.ReactNode
  right?: React.ReactNode
  children?: React.ReactNode
  className?: string
  bodyClass?: string
}) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${className}`}>
      {(title || right) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            {title && <h3 className="text-sm font-semibold text-slate-900">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{subtitle}</p>}
          </div>
          {right && <div className="shrink-0">{right}</div>}
        </div>
      )}
      <div className={`px-5 py-4 ${bodyClass}`}>{children}</div>
    </section>
  )
}

export function SliceTabs<T extends string>({
  items, value, onChange, className = '',
}: {
  items: { id: T; label: string; icon?: React.ReactNode }[]
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={`inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50/80 p-1 ${className}`}>
      {items.map(it => (
        <button
          key={it.id}
          onClick={() => onChange(it.id)}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
            value === it.id
              ? 'bg-white text-blue-700 shadow-sm ring-1 ring-blue-100'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {it.icon}
          {it.label}
        </button>
      ))}
    </div>
  )
}

export function Slider({
  label, value, min, max, step = 1, onChange, display, hint,
}: {
  label: React.ReactNode
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  display?: string
  hint?: string
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-mono font-semibold tabular-nums text-blue-700">{display ?? value}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-full"
      />
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
    </div>
  )
}

export function StatTile({
  label, value, unit, tone = 'default', hint,
}: {
  label: string
  value: string | number
  unit?: string
  tone?: 'default' | 'blue' | 'teal' | 'rose' | 'amber' | 'violet'
  hint?: string
}) {
  const tones: Record<string, string> = {
    default: 'text-slate-900',
    blue: 'text-blue-700',
    teal: 'text-teal-700',
    rose: 'text-rose-600',
    amber: 'text-amber-600',
    violet: 'text-violet-700',
  }
  return (
    <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 px-3.5 py-3">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p className={`mt-1 font-mono text-lg font-semibold tabular-nums ${tones[tone]}`}>
        {value}<span className="ml-1 text-[11px] font-normal text-slate-400">{unit}</span>
      </p>
      {hint && <p className="mt-0.5 text-[10px] text-slate-400">{hint}</p>}
    </div>
  )
}

export function Badge({ children, tone = 'blue' }: { children: React.ReactNode; tone?: 'blue' | 'teal' | 'amber' | 'rose' | 'slate' | 'violet' }) {
  const t: Record<string, string> = {
    blue: 'border-blue-200 bg-blue-50 text-blue-700',
    teal: 'border-teal-200 bg-teal-50 text-teal-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    rose: 'border-rose-200 bg-rose-50 text-rose-700',
    slate: 'border-slate-200 bg-slate-50 text-slate-600',
    violet: 'border-violet-200 bg-violet-50 text-violet-700',
  }
  return <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${t[tone]}`}>{children}</span>
}

export function Formula({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`math-expr overflow-x-auto rounded-lg border border-blue-100 bg-blue-50/50 px-3.5 py-2.5 text-slate-800 ${className}`}>
      {children}
    </div>
  )
}

export function Note({ children, title = '要点提示', tone = 'blue', className = '' }: { children: React.ReactNode; title?: string; tone?: 'blue' | 'teal' | 'amber'; className?: string }) {
  const t: Record<string, string> = {
    blue: 'border-blue-200 bg-blue-50/60 text-blue-900',
    teal: 'border-teal-200 bg-teal-50/60 text-teal-900',
    amber: 'border-amber-200 bg-amber-50/70 text-amber-900',
  }
  return (
    <div className={`flex gap-2.5 rounded-lg border px-3.5 py-3 text-xs leading-relaxed ${t[tone]} ${className}`}>
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-70" />
      <div><span className="font-semibold">{title}：</span>{children}</div>
    </div>
  )
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{children}</p>
}

export function ProgressBar({ value, max = 100, color = 'bg-blue-600', className = '' }: { value: number; max?: number; color?: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-slate-100 ${className}`}>
      <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function MiniTable({
  headers, rows, className = '',
}: {
  headers: React.ReactNode[]
  rows: React.ReactNode[][]
  className?: string
}) {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            {headers.map((h, i) => <th key={i} className="whitespace-nowrap px-3 py-2 font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-slate-50/70">
              {r.map((c, j) => <td key={j} className="px-3 py-2 text-slate-700">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ActionButton({ onClick, children, variant = 'primary', icon }: {
  onClick: () => void
  children: React.ReactNode
  variant?: 'primary' | 'outline' | 'ghost'
  icon?: React.ReactNode
}) {
  const styles = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 border-blue-600 shadow-sm',
    outline: 'bg-white text-slate-700 hover:bg-slate-50 border-slate-300',
    ghost: 'bg-transparent text-blue-700 hover:bg-blue-50 border-transparent',
  }
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${styles[variant]}`}>
      {icon}{children}
    </button>
  )
}
