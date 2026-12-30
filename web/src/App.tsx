import { useEffect, useMemo, useState } from 'react'
import { UNITS } from './data'
import { dataAdapter } from './store'
import type { AppState, Checkin, CheckinStatus, PointsEntry, Reward, Unit } from './types'
import MindMap from './components/MindMap'

type View = 'overview' | 'units' | 'gaps' | 'rewards' | 'settings'

const today = () => new Date().toISOString().slice(0, 10)
const uid = () => Math.random().toString(36).slice(2, 10)

function streakDays(checkins: Record<string, Checkin>): number {
  const dates = new Set(Object.values(checkins).filter((c) => c.status === 'done').map((c) => c.date))
  let streak = 0
  const cursor = new Date()
  if (!dates.has(cursor.toISOString().slice(0, 10))) cursor.setDate(cursor.getDate() - 1)
  while (dates.has(cursor.toISOString().slice(0, 10))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-900'
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-indigo-900'
const btn = 'rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white transition hover:bg-indigo-500 active:scale-95'
const ghost = 'rounded-lg border border-slate-300 px-3 py-1.5 transition hover:bg-slate-100 active:scale-95 dark:border-slate-600 dark:hover:bg-slate-800'

export default function App() {
  const [state, setState] = useState<AppState>(() => dataAdapter.load())
  const [view, setView] = useState<View>('overview')
  const [selectedId, setSelectedId] = useState(UNITS[0].id)
  const [celebrate, setCelebrate] = useState<number | null>(null)
  const [toast, setToast] = useState('')

  useEffect(() => dataAdapter.save(state), [state])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark')
  }, [state.theme])

  const balance = useMemo(() => state.points.reduce((s, p) => s + p.amount, 0), [state.points])
  const earned = useMemo(() => state.points.filter((p) => p.amount > 0).reduce((s, p) => s + p.amount, 0), [state.points])
  const doneCount = UNITS.filter((u) => state.checkins[u.id]?.status === 'done').length
  const totalMin = Object.values(state.checkins).reduce((s, c) => s + (c.durationMin || 0), 0)
  const streak = streakDays(state.checkins)
  const selected = UNITS.find((u) => u.id === selectedId) ?? UNITS[0]

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(''), 2600)
  }

  // 保存打卡并按规则发分：同一 key 只发一次，防重复刷分
  const saveCheckin = (unit: Unit, form: Omit<Checkin, 'unitId' | 'updatedAt'>) => {
    setState((prev) => {
      const checkins = { ...prev.checkins, [unit.id]: { ...form, unitId: unit.id, updatedAt: new Date().toISOString() } }
      const points = [...prev.points]
      const grant = (key: string, amount: number, reason: string) => {
        if (!points.some((p) => p.key === key)) points.push({ id: uid(), key, amount, reason, date: form.date })
      }
      if (form.status === 'done') grant(`checkin:${unit.id}`, 100, `完成打卡「${unit.title}」`)
      if (form.summary.trim()) grant(`summary:${unit.id}`, 50, `学习总结「${unit.title}」`)
      const s = streakDays(checkins)
      for (const milestone of [3, 5, 7]) {
        if (s >= milestone) grant(`streak:${milestone}`, milestone * 20, `连续打卡 ${milestone} 天奖励`)
      }
      const gained = points.reduce((a, p) => a + p.amount, 0) - prev.points.reduce((a, p) => a + p.amount, 0)
      if (gained > 0) {
        window.setTimeout(() => {
          setCelebrate(gained)
          window.setTimeout(() => setCelebrate(null), 2400)
        }, 0)
      } else {
        window.setTimeout(() => showToast('已保存（该单元积分已发放，不重复刷分）'), 0)
      }
      return { ...prev, checkins, points }
    })
  }

  const redeem = (reward: Reward) => {
    if (balance < reward.cost) return showToast(`积分不足：还差 ${reward.cost - balance} 分`)
    setState((prev) => ({
      ...prev,
      points: [...prev.points, { id: uid(), key: `redeem:${uid()}`, amount: -reward.cost, reason: `兑换「${reward.name}」`, date: today() }],
      redemptions: [{ id: uid(), rewardId: reward.id, name: reward.name, cost: reward.cost, date: today() }, ...prev.redemptions],
    }))
    showToast(`兑换成功：${reward.name}`)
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
          <nav className="ml-auto flex flex-wrap gap-1">
            {tabs.map((t) => (
              <button key={t.key} onClick={() => setView(t.key)} className={`rounded-lg px-3 py-1.5 text-sm transition ${view === t.key ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                {t.label}
              </button>
            ))}
            <button
              aria-label="切换主题"
              onClick={() => setState((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))}
              className="rounded-lg px-3 py-1.5 text-sm transition hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {state.theme === 'dark' ? '浅色' : '深色'}
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {view === 'overview' && (
          <Overview doneCount={doneCount} totalMin={totalMin} streak={streak} balance={balance} earned={earned} state={state} onJump={jumpToUnit} />
        )}
        {view === 'units' && (
          <Units state={state} selected={selected} onSelect={setSelectedId} onSave={saveCheckin} setState={setState} />
        )}
        {view === 'gaps' && <Gaps state={state} setState={setState} onJump={jumpToUnit} />}
        {view === 'rewards' && <Rewards state={state} setState={setState} balance={balance} onRedeem={redeem} showToast={showToast} />}
        {view === 'settings' && <Settings state={state} setState={setState} showToast={showToast} />}
      </main>

      {celebrate !== null && <Celebration points={celebrate} />}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-full bg-slate-900 px-5 py-2.5 text-white shadow-lg animate-[popIn_.3s_ease_both] dark:bg-white dark:text-slate-900">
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

function Overview({ doneCount, totalMin, streak, balance, earned, state, onJump }: {
  doneCount: number; totalMin: number; streak: number; balance: number; earned: number; state: AppState; onJump: (id: string) => void
}) {
  const pct = Math.round((doneCount / UNITS.length) * 100)
  const maxMin = Math.max(60, ...UNITS.map((u) => state.checkins[u.id]?.durationMin ?? 0))
  const stats = [
    { label: '完成率', value: `${pct}%`, sub: `${doneCount}/${UNITS.length} 单元` },
    { label: '连续打卡', value: `${streak} 天`, sub: '3/5/7 天有奖励' },
    { label: '总学习时长', value: `${Math.floor(totalMin / 60)}h ${totalMin % 60}m`, sub: '按录入累计' },
    { label: '积分', value: `${balance}`, sub: `累计获得 ${earned}` },
  ]
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s, i) => (
          <div key={s.label} className={`${card} animate-[fadeUp_.5s_ease_both]`} style={{ animationDelay: `${i * 0.07}s` }}>
            <div className="text-sm text-slate-500 dark:text-slate-400">{s.label}</div>
            <div className="mt-1 text-3xl font-bold">{s.value}</div>
            <div className="text-sm text-slate-500 dark:text-slate-400">{s.sub}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className={`${card} animate-[fadeUp_.5s_ease_both]`}>
          <h2 className="mb-4 font-semibold">各单元学习时长（分钟）</h2>
          <div className="space-y-2.5">
            {UNITS.map((u) => {
              const min = state.checkins[u.id]?.durationMin ?? 0
              return (
                <button key={u.id} onClick={() => onJump(u.id)} className="flex w-full items-center gap-3 text-left text-sm">
                  <span className="w-28 shrink-0 truncate">{u.day} {u.title}</span>
                  <span className="h-4 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <span className="block h-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-400 transition-all duration-700" style={{ width: `${(min / maxMin) * 100}%` }} />
                  </span>
                  <span className="w-12 text-right text-slate-500">{min}m</span>
                </button>
              )
            })}
          </div>
          {totalMin === 0 && <p className="mt-3 text-sm text-slate-500">还没有学习记录，去「学习单元」完成第一个打卡吧。</p>}
        </div>
        <div className={`${card} animate-[fadeUp_.5s_ease_both]`}>
          <h2 className="mb-4 font-semibold">积分流水</h2>
          {state.points.length === 0 ? (
            <p className="text-sm text-slate-500">暂无积分记录。完成打卡 +100，写总结 +50。</p>
          ) : (
            <ul className="max-h-64 space-y-2 overflow-auto text-sm">
              {[...state.points].reverse().map((p: PointsEntry) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="text-slate-500">{p.date}</span>
                  <span className="flex-1">{p.reason}</span>
                  <span className={p.amount >= 0 ? 'font-semibold text-teal-600' : 'font-semibold text-rose-500'}>
                    {p.amount >= 0 ? '+' : ''}{p.amount}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function Units({ state, selected, onSelect, onSave, setState }: {
  state: AppState
  selected: Unit
  onSelect: (id: string) => void
  onSave: (unit: Unit, form: Omit<Checkin, 'unitId' | 'updatedAt'>) => void
  setState: React.Dispatch<React.SetStateAction<AppState>>
}) {
  const existing = state.checkins[selected.id]
  const [date, setDate] = useState(existing?.date ?? today())
  const [duration, setDuration] = useState(existing?.durationMin ?? 60)
  const [status, setStatus] = useState<CheckinStatus>(existing?.status ?? 'done')
  const [summary, setSummary] = useState(existing?.summary ?? '')
  const [blocker, setBlocker] = useState(existing?.blocker ?? '')

  useEffect(() => {
    const c = state.checkins[selected.id]
    setDate(c?.date ?? today())
    setDuration(c?.durationMin ?? 60)
    setStatus(c?.status ?? 'done')
    setSummary(c?.summary ?? '')
    setBlocker(c?.blocker ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.id])

  const unlocked = Boolean(existing?.summary.trim())

  return (
    <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
      <div className="space-y-2.5">
        {UNITS.map((u, i) => {
          const c = state.checkins[u.id]
          return (
            <button
              key={u.id}
              onClick={() => onSelect(u.id)}
              className={`w-full rounded-2xl border p-4 text-left transition animate-[fadeUp_.5s_ease_both] ${u.id === selected.id ? 'border-indigo-500 bg-indigo-50 shadow dark:bg-indigo-950' : 'border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900'}`}
              style={{ animationDelay: `${i * 0.05}s` }}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-500">{u.day}</span>
                <span className="font-semibold">{u.title}</span>
                <span className="ml-auto text-sm">{c?.status === 'done' ? '✅' : c ? '🟡' : '⚪'}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{u.goal}</p>
            </button>
          )
        })}
      </div>

      <div className="space-y-5" key={selected.id}>
        <section className={`${card} animate-[fadeUp_.45s_ease_both]`}>
          <h2 className="text-lg font-bold">{selected.day} · {selected.title}</h2>
          <p className="mt-1 text-slate-600 dark:text-slate-300">{selected.goal}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div>
              <h3 className="mb-1.5 font-semibold">学习内容</h3>
              <ul className="list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{selected.content.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <div>
              <h3 className="mb-1.5 font-semibold">动手任务</h3>
              <ul className="list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{selected.tasks.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <div>
              <h3 className="mb-1.5 font-semibold">自测问题</h3>
              <ul className="list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{selected.questions.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {selected.videos.map((v) => (
              <a key={v.url} href={v.url} target="_blank" rel="noreferrer" className="rounded-full bg-rose-50 px-3.5 py-1.5 text-sm text-rose-600 transition hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-300">
                ▶ {v.label}
              </a>
            ))}
          </div>
        </section>

        <section className={`${card} animate-[fadeUp_.45s_ease_both]`}>
          <h3 className="font-semibold">快速录入学习成果</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="text-sm">日期<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${input} mt-1`} /></label>
            <label className="text-sm">时长（分钟）<input type="number" min={0} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={`${input} mt-1`} /></label>
            <label className="text-sm">完成情况
              <select value={status} onChange={(e) => setStatus(e.target.value as CheckinStatus)} className={`${input} mt-1`}>
                <option value="done">已完成</option>
                <option value="partial">部分完成</option>
                <option value="todo">未开始</option>
              </select>
            </label>
          </div>
          <label className="mt-3 block text-sm">学习总结（提交后解锁 Merlin 总结与思维导图，+50 分）
            <textarea rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="今天学到了什么？用自己的话写下来…" className={`${input} mt-1`} />
          </label>
          <label className="mt-3 block text-sm">卡点 / 没搞懂的地方
            <textarea rows={2} value={blocker} onChange={(e) => setBlocker(e.target.value)} placeholder="例如：条件边的状态合并还不清楚" className={`${input} mt-1`} />
          </label>
          <button className={`${btn} mt-4`} onClick={() => onSave(selected, { date, durationMin: duration, status, summary, blocker })}>
            保存打卡
          </button>
        </section>

        <section className={`${card} animate-[fadeUp_.45s_ease_both]`}>
          <h3 className="font-semibold">Merlin 总结与思维导图</h3>
          {!unlocked ? (
            <div className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500 dark:border-slate-600">
              🔒 提交本单元学习总结后解锁：Merlin 总结、查漏补缺清单和可编辑思维导图都在这里等你。
            </div>
          ) : (
            <div className="mt-3 space-y-4 animate-[fadeUp_.6s_ease_both]">
              <ul className="list-inside list-disc text-slate-700 dark:text-slate-200">
                {selected.merlinSummary.map((x) => <li key={x}>{x}</li>)}
              </ul>
              <div>
                <h4 className="mb-1.5 font-medium">查漏补缺清单</h4>
                {selected.gapChecklist.map((g) => {
                  const key = `${selected.id}:${g}`
                  return (
                    <label key={key} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                      <input
                        type="checkbox"
                        checked={Boolean(state.gapChecked[key])}
                        onChange={(e) => setState((p) => ({ ...p, gapChecked: { ...p.gapChecked, [key]: e.target.checked } }))}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span className={state.gapChecked[key] ? 'text-slate-400 line-through' : ''}>{g}</span>
                    </label>
                  )
                })}
              </div>
              <MindMap
                unit={selected}
                saved={state.mindmaps[selected.id]}
                dark={state.theme === 'dark'}
                onSave={(data) => setState((p) => ({ ...p, mindmaps: { ...p.mindmaps, [selected.id]: data } }))}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

interface GapItem { id: string; unitId: string; unitTitle: string; text: string; kind: '卡点' | '查漏' }

function Gaps({ state, setState, onJump }: {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
  onJump: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [unitFilter, setUnitFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('open')

  const items: GapItem[] = useMemo(() => {
    const list: GapItem[] = []
    for (const u of UNITS) {
      const blocker = state.checkins[u.id]?.blocker.trim()
      if (blocker) list.push({ id: `blocker:${u.id}`, unitId: u.id, unitTitle: u.title, text: blocker, kind: '卡点' })
      for (const g of u.gapChecklist) {
        if (!state.gapChecked[`${u.id}:${g}`]) list.push({ id: `gap:${u.id}:${g}`, unitId: u.id, unitTitle: u.title, text: g, kind: '查漏' })
      }
    }
    return list
  }, [state])

  const visible = items.filter((it) => {
    const resolved = Boolean(state.gapResolved[it.id])
    if (statusFilter === 'open' && resolved) return false
    if (statusFilter === 'resolved' && !resolved) return false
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
          🎉 这个筛选下没有问题了。学完新单元后，卡点会自动汇总到这里。
        </div>
      ) : (
        visible.map((it, i) => (
          <div key={it.id} className={`${card} flex flex-wrap items-center gap-3 animate-[fadeUp_.45s_ease_both]`} style={{ animationDelay: `${i * 0.04}s` }}>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${it.kind === '卡点' ? 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'}`}>{it.kind}</span>
            <button onClick={() => onJump(it.unitId)} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-300">{it.unitTitle}</button>
            <span className={`flex-1 ${state.gapResolved[it.id] ? 'text-slate-400 line-through' : ''}`}>{it.text}</span>
            <button
              className={ghost}
              onClick={() => setState((p) => ({ ...p, gapResolved: { ...p.gapResolved, [it.id]: !p.gapResolved[it.id] } }))}
            >
              {state.gapResolved[it.id] ? '恢复未解决' : '标记已解决'}
            </button>
          </div>
        ))
      )}
    </div>
  )
}

function Rewards({ state, setState, balance, onRedeem, showToast }: {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
  balance: number
  onRedeem: (r: Reward) => void
  showToast: (m: string) => void
}) {
  const [name, setName] = useState('')
  const [cost, setCost] = useState(300)
  const [note, setNote] = useState('')

  const add = () => {
    if (!name.trim() || cost <= 0) return showToast('请填商品名和大于 0 的积分')
    setState((p) => ({ ...p, rewards: [...p.rewards, { id: uid(), name: name.trim(), cost, note }] }))
    setName(''); setNote('')
    showToast('已添加到兑换清单')
  }

  return (
    <div className="space-y-5">
      <div className={`${card} animate-[fadeUp_.45s_ease_both]`}>
        <h2 className="font-semibold">积分兑换 <span className="ml-2 text-sm font-normal text-slate-500">当前余额 {balance} 分</span></h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {state.rewards.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 p-4 transition hover:border-indigo-300 hover:shadow dark:border-slate-700">
              <div className="font-medium">{r.name}</div>
              <div className="text-sm text-slate-500">{r.note || '—'}</div>
              <div className="mt-2 text-lg font-bold text-indigo-600 dark:text-indigo-300">{r.cost} 分</div>
              <div className="mt-2 flex gap-2">
                <button className={btn} onClick={() => onRedeem(r)}>兑换</button>
                <button className={ghost} onClick={() => setState((p) => ({ ...p, rewards: p.rewards.filter((x) => x.id !== r.id) }))}>删除</button>
              </div>
            </div>
          ))}
          {state.rewards.length === 0 && <p className="text-sm text-slate-500">兑换清单是空的，在下面添加你的奖励吧。</p>}
        </div>
        <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_140px_1fr_auto] dark:border-slate-800">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="商品名，如：奶茶一杯" className={input} />
          <input type="number" min={1} value={cost} onChange={(e) => setCost(Number(e.target.value))} placeholder="积分" className={input} />
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="备注（可选）" className={input} />
          <button className={btn} onClick={add}>添加商品</button>
        </div>
      </div>
      <div className={`${card} animate-[fadeUp_.45s_ease_both]`}>
        <h3 className="font-semibold">兑换记录</h3>
        {state.redemptions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">还没有兑换过，攒够积分奖励一下自己。</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {state.redemptions.map((r) => (
              <li key={r.id} className="flex gap-3"><span className="text-slate-500">{r.date}</span><span className="flex-1">{r.name}</span><span className="font-semibold text-rose-500">-{r.cost}</span></li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function Settings({ state, setState, showToast }: {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
  showToast: (m: string) => void
}) {
  const [githubUrl, setGithubUrl] = useState(state.githubUrl)
  const [codexNotes, setCodexNotes] = useState(state.codexNotes)
  return (
    <div className={`${card} max-w-2xl animate-[fadeUp_.45s_ease_both]`}>
      <h2 className="font-semibold">项目设置</h2>
      <label className="mt-4 block text-sm">GitHub 项目地址
        <input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} className={`${input} mt-1`} placeholder="https://github.com/owner/repo" />
      </label>
      {state.githubUrl && (
        <a href={state.githubUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-indigo-600 hover:underline dark:text-indigo-300">
          打开仓库 ↗
        </a>
      )}
      <label className="mt-4 block text-sm">Codex 协作说明
        <textarea rows={4} value={codexNotes} onChange={(e) => setCodexNotes(e.target.value)} className={`${input} mt-1`} />
      </label>
      <button
        className={`${btn} mt-4`}
        onClick={() => {
          setState((p) => ({ ...p, githubUrl: githubUrl.trim(), codexNotes }))
          showToast('设置已保存')
        }}
      >
        保存设置
      </button>
      <p className="mt-4 text-sm text-slate-500">数据保存在浏览器 localStorage；数据层已预留 API 适配接口，之后可切换到 FastAPI 后端同步。</p>
    </div>
  )
}
