import { useMemo, useState } from 'react'
import { UNITS } from '../data'
import { collectGapItems, toggleGapItem } from '../lib/logic'
import type { AppState } from '../types'
import { card, ghost, input } from '../ui'

interface Props {
  state: AppState
  commit: (next: AppState | ((prev: AppState) => AppState)) => boolean
  onJump: (id: string) => void
}

export default function Gaps({ state, commit, onJump }: Props) {
  const [query, setQuery] = useState('')
  const [unitFilter, setUnitFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('open')

  const items = useMemo(() => collectGapItems(state, UNITS), [state])

  const visible = items.filter((it) => {
    if (statusFilter === 'open' && it.resolved) return false
    if (statusFilter === 'resolved' && !it.resolved) return false
    if (unitFilter !== 'all' && it.unitId !== unitFilter) return false
    if (query && !`${it.text}${it.unitTitle}`.includes(query)) return false
    return true
  })

  return (
    <div className="space-y-4">
      <div className={`${card} flex flex-wrap items-center gap-3 animate-[fadeUp_.45s_ease_both]`}>
        <h2 className="font-semibold">问题定位</h2>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索卡点或知识点…" className={`${input} max-w-xs`} />
        <select value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)} className={`${input} w-auto`}>
          <option value="all">全部单元</option>
          {UNITS.map((u) => <option key={u.id} value={u.id}>{u.day} {u.title}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className={`${input} w-auto`}>
          <option value="open">未解决</option>
          <option value="resolved">已解决</option>
          <option value="all">全部状态</option>
        </select>
        <span className="ml-auto text-sm text-slate-500">共 {visible.length} 条</span>
      </div>
      {visible.length === 0 ? (
        <div className={`${card} text-center text-slate-500 animate-[fadeUp_.45s_ease_both]`}>
          {items.length === 0
            ? '还没有卡点。学完单元、写下卡点并提交总结后，问题会自动汇总到这里。'
            : '🎉 这个筛选下没有问题了。'}
        </div>
      ) : (
        visible.map((it, i) => (
          <div key={it.id} className={`${card} flex flex-wrap items-center gap-3 animate-[fadeUp_.45s_ease_both]`} style={{ animationDelay: `${i * 0.04}s` }}>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${it.kind === '卡点' ? 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'}`}>{it.kind}</span>
            <button onClick={() => onJump(it.unitId)} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-300">{it.unitTitle}</button>
            <span className={`flex-1 ${it.resolved ? 'text-slate-400 line-through' : ''}`}>{it.text}</span>
            <button className={ghost} onClick={() => commit((prev) => toggleGapItem(prev, it))}>
              {it.resolved ? '恢复未解决' : '标记已解决'}
            </button>
          </div>
        ))
      )}
    </div>
  )
}
