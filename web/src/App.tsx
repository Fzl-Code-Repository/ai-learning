import { useEffect, useMemo, useRef, useState } from 'react'
import { UNITS } from './data'
import { applyCheckin, applyRedeem, balanceOf, currentStreak, localDateStr, type CheckinForm } from './lib/logic'
import { dataAdapter } from './store'
import type { AppState, ThemeMode, Unit } from './types'
import Overview from './views/Overview'
import Units from './views/Units'
import Gaps from './views/Gaps'
import Rewards from './views/Rewards'
import Settings from './views/Settings'

type View = 'overview' | 'units' | 'gaps' | 'rewards' | 'settings'

export default function App() {
  const [initial] = useState(() => dataAdapter.load())
  const [state, setState] = useState<AppState>(initial.state)
  const [view, setView] = useState<View>('overview')
  const [selectedId, setSelectedId] = useState(UNITS[0].id)
  const [celebrate, setCelebrate] = useState<number | null>(null)
  const [toast, setToast] = useState('')
  const [systemDark, setSystemDark] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches,
  )
  const stateRef = useRef(state)
  stateRef.current = state
  const redeemingRef = useRef(false)

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(''), 3200)
  }

  /**
   * 唯一写入口：先落盘成功才更新界面状态。
   * 保存失败显式报错并返回 false，绝不显示成功庆祝、不假装已保存。
   */
  const commit = (next: AppState | ((prev: AppState) => AppState)): boolean => {
    const resolved = typeof next === 'function' ? (next as (p: AppState) => AppState)(stateRef.current) : next
    try {
      dataAdapter.save(resolved)
    } catch (e) {
      showToast(`保存失败，数据未写入：${e instanceof Error ? e.message : String(e)}。请导出备份或清理浏览器存储后重试。`)
      return false
    }
    stateRef.current = resolved
    setState(resolved)
    return true
  }

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  const dark = state.theme === 'dark' || (state.theme === 'system' && systemDark)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  const balance = useMemo(() => balanceOf(state.points), [state.points])
  const earned = useMemo(() => state.points.filter((p) => p.amount > 0).reduce((s, p) => s + p.amount, 0), [state.points])
  const doneCount = UNITS.filter((u) => state.checkins[u.id]?.status === 'done').length
  const totalMin = Object.values(state.checkins).reduce((s, c) => s + (c.durationMin || 0), 0)
  const streak = currentStreak(state.checkins, localDateStr())
  const selected = UNITS.find((u) => u.id === selectedId) ?? UNITS[0]

  const saveCheckin = (unit: Unit, form: CheckinForm): string | null => {
    const result = applyCheckin(stateRef.current, unit, form, localDateStr(), new Date().toISOString())
    if (result.error) return result.error
    if (!commit(result.state)) return '保存失败，数据未写入（见顶部提示）'
    if (result.gained > 0) {
      setCelebrate(result.gained)
      window.setTimeout(() => setCelebrate(null), 2400)
    } else {
      showToast('已保存（该单元积分已发放，不重复刷分）')
    }
    return null
  }

  const redeem = (rewardId: string) => {
    if (redeemingRef.current) return
    redeemingRef.current = true
    try {
      const result = applyRedeem(stateRef.current, rewardId, localDateStr())
      if (result.error) {
        showToast(result.error)
        return
      }
      if (commit(result.state)) {
        const name = result.state.redemptions[0]?.name
        showToast(`兑换成功：${name ?? ''}`)
      }
    } finally {
      redeemingRef.current = false
    }
  }

  const jumpToUnit = (unitId: string) => {
    setSelectedId(unitId)
    setView('units')
  }

  const tabs: { key: View; label: string }[] = [
    { key: 'overview', label: '总览' },
    { key: 'units', label: '学习单元' },
    { key: 'gaps', label: '卡点定位' },
    { key: 'rewards', label: '积分兑换' },
    { key: 'settings', label: '项目设置' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-teal-50 text-slate-800 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/80 backdrop-blur dark:border-slate-700/70 dark:bg-slate-900/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <h1 className="bg-gradient-to-r from-indigo-600 via-fuchsia-500 to-teal-500 bg-[length:200%_auto] bg-clip-text text-xl font-bold text-transparent animate-[gradientShift_6s_ease_infinite]">
            AI Agent 学习打卡
          </h1>
          <span className="rounded-full bg-indigo-100 px-3 py-1 text-sm font-medium text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
            积分 {balance} · 连续 {streak} 天
          </span>
          <nav className="ml-auto flex flex-wrap items-center gap-1">
            {tabs.map((t) => (
              <button key={t.key} onClick={() => setView(t.key)} className={`rounded-lg px-3 py-1.5 text-sm transition ${view === t.key ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                {t.label}
              </button>
            ))}
            <label className="ml-1 text-sm">
              <span className="sr-only">主题</span>
              <select
                aria-label="主题"
                value={state.theme}
                onChange={(e) => commit((p) => ({ ...p, theme: e.target.value as ThemeMode }))}
                className="rounded-lg border border-slate-300 bg-transparent px-2 py-1.5 text-sm dark:border-slate-600 dark:bg-slate-900"
              >
                <option value="system">跟随系统</option>
                <option value="light">浅色</option>
                <option value="dark">深色</option>
              </select>
            </label>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {initial.error && (
          <div role="alert" className="mb-5 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
            {initial.error}
            {initial.backupKey && <div className="mt-1">原始备份位置：localStorage「{initial.backupKey}」</div>}
          </div>
        )}
        {view === 'overview' && (
          <Overview state={state} doneCount={doneCount} totalMin={totalMin} streak={streak} balance={balance} earned={earned} onJump={jumpToUnit} />
        )}
        {view === 'units' && (
          <Units state={state} selected={selected} dark={dark} onSelect={setSelectedId} onSave={saveCheckin} commit={commit} showToast={showToast} />
        )}
        {view === 'gaps' && <Gaps state={state} commit={commit} onJump={jumpToUnit} />}
        {view === 'rewards' && <Rewards state={state} balance={balance} commit={commit} onRedeem={redeem} showToast={showToast} />}
        {view === 'settings' && <Settings state={state} commit={commit} showToast={showToast} />}
      </main>

      {celebrate !== null && <Celebration points={celebrate} />}
      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-30 max-w-[92vw] -translate-x-1/2 rounded-2xl bg-slate-900 px-5 py-2.5 text-center text-white shadow-lg animate-[popIn_.3s_ease_both] dark:bg-white dark:text-slate-900">
          {toast}
        </div>
      )}
    </div>
  )
}

function Celebration({ points }: { points: number }) {
  const colors = ['#6366f1', '#d946ef', '#14b8a6', '#f59e0b', '#38bdf8']
  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {Array.from({ length: 36 }).map((_, i) => (
        <span
          key={i}
          className="celebrate-particle"
          style={{ left: `${(i * 97) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 12) * 0.08}s` }}
        />
      ))}
      <div className="absolute left-1/2 top-1/3 -translate-x-1/2 text-center animate-[popIn_.45s_ease_both]">
        <div className="text-5xl font-extrabold text-indigo-600 drop-shadow dark:text-indigo-300">+{points} 分</div>
        <div className="mt-1 text-slate-600 dark:text-slate-300">打卡成功，继续保持</div>
        <div className="text-2xl font-bold text-fuchsia-500 animate-[floatUp_1.6s_ease_forwards]">+{points}</div>
      </div>
    </div>
  )
}
