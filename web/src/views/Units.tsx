import { useEffect, useRef, useState } from 'react'
import { UNITS } from '../data'
import { gapKey, localDateStr, type CheckinForm } from '../lib/logic'
import type { AppState, CheckinStatus, Unit } from '../types'
import { btn, card, input } from '../ui'
import MindMap from '../components/MindMap'

interface Props {
  state: AppState
  selected: Unit
  dark: boolean
  onSelect: (id: string) => void
  /** 返回错误信息；null 表示保存成功 */
  onSave: (unit: Unit, form: CheckinForm) => string | null
  commit: (next: AppState | ((prev: AppState) => AppState)) => boolean
  showToast: (msg: string) => void
}

export default function Units({ state, selected, dark, onSelect, onSave, commit, showToast }: Props) {
  const existing = state.checkins[selected.id]
  const blockerText = state.blockers.filter((b) => b.unitId === selected.id).map((b) => b.text).join('\n')
  const [date, setDate] = useState(existing?.date ?? localDateStr())
  const [duration, setDuration] = useState(existing?.durationMin ?? 0)
  const [status, setStatus] = useState<CheckinStatus>(existing?.status ?? 'partial')
  const [summary, setSummary] = useState(existing?.summary ?? '')
  const [blocker, setBlocker] = useState(blockerText)
  const [formError, setFormError] = useState('')
  const formRef = useRef<HTMLElement>(null)
  const firstRender = useRef(true)

  useEffect(() => {
    const c = state.checkins[selected.id]
    setDate(c?.date ?? localDateStr())
    setDuration(c?.durationMin ?? 0)
    setStatus(c?.status ?? 'partial')
    setSummary(c?.summary ?? '')
    setBlocker(state.blockers.filter((b) => b.unitId === selected.id).map((b) => b.text).join('\n'))
    setFormError('')
    // 选中单元后定位到录入表单（手机上不用滚一千多像素）；首次进入不滚动
    if (firstRender.current) {
      firstRender.current = false
    } else {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.id])

  const unlocked = Boolean(existing?.summary.trim())

  const save = () => {
    const error = onSave(selected, { date, durationMin: duration, status, summary, blocker })
    setFormError(error ?? '')
  }
  const saveRef = useRef(save)
  saveRef.current = save

  // Ctrl/Cmd+S 快捷保存
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        saveRef.current()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return (
    <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
      <div className="space-y-2.5">
        <button
          onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="w-full rounded-2xl bg-indigo-600 px-4 py-3 font-semibold text-white shadow transition hover:bg-indigo-500"
        >
          ⚡ 快速打卡「{selected.title}」
        </button>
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
          <p className="mt-2 text-xs text-slate-400">视频链接由 Merlin 提供并核实（2026-12-30）。</p>
        </section>

        <section ref={formRef} className={`${card} scroll-mt-24 animate-[fadeUp_.45s_ease_both]`}>
          <h3 className="font-semibold">快速录入学习成果</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="text-sm">日期<input type="date" value={date} max={localDateStr()} onChange={(e) => setDate(e.target.value)} className={`${input} mt-1`} /></label>
            <label className="text-sm">时长（分钟）<input type="number" min={0} max={1440} step={1} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={`${input} mt-1`} /></label>
            <label className="text-sm">完成情况
              <select value={status} onChange={(e) => setStatus(e.target.value as CheckinStatus)} className={`${input} mt-1`}>
                <option value="done">已完成</option>
                <option value="partial">进行中 / 部分完成</option>
                <option value="todo">未开始</option>
              </select>
            </label>
          </div>
          <label className="mt-3 block text-sm">学习总结（提交后解锁 Merlin 总结与思维导图，+50 分）
            <textarea rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="今天学到了什么？用自己的话写下来…" className={`${input} mt-1`} />
          </label>
          <label className="mt-3 block text-sm">卡点 / 没搞懂的地方（一行一条，每条独立跟踪）
            <textarea rows={2} value={blocker} onChange={(e) => setBlocker(e.target.value)} placeholder={'例如：条件边的状态合并还不清楚\n例如：SSE 中断续传没想通'} className={`${input} mt-1`} />
          </label>
          {formError && (
            <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-950 dark:text-rose-300">{formError}</p>
          )}
          <div className="mt-4 flex items-center gap-3">
            <button className={btn} onClick={save}>保存打卡</button>
            <span className="text-sm text-slate-500">或按 Ctrl/Cmd + S</span>
          </div>
        </section>

        <section className={`${card} animate-[fadeUp_.45s_ease_both]`}>
          <h3 className="font-semibold">Merlin 总结与思维导图 <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-normal text-amber-700 dark:bg-amber-950 dark:text-amber-300">学习参考</span></h3>
          {!unlocked ? (
            <div className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500 dark:border-slate-600">
              🔒 提交本单元学习总结后解锁：Merlin 总结（学习参考）、查漏补缺清单和可编辑思维导图都在这里等你。
            </div>
          ) : (
            <div className="mt-3 space-y-4 animate-[fadeUp_.6s_ease_both]">
              <ul className="list-inside list-disc text-slate-700 dark:text-slate-200">
                {selected.merlinSummary.map((x) => <li key={x}>{x}</li>)}
              </ul>
              <div>
                <h4 className="mb-1.5 font-medium">查漏补缺清单</h4>
                {selected.gapChecklist.map((g) => {
                  const key = gapKey(selected.id, g)
                  const checked = Boolean(state.gapResolved[key])
                  return (
                    <label key={key} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => commit((prev) => ({ ...prev, gapResolved: { ...prev.gapResolved, [key]: !prev.gapResolved[key] } }))}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span className={checked ? 'text-slate-400 line-through' : ''}>{g}</span>
                    </label>
                  )
                })}
              </div>
              <MindMap
                unit={selected}
                saved={state.mindmaps[selected.id]}
                dark={dark}
                onSave={(data) => commit((prev) => ({ ...prev, mindmaps: { ...prev.mindmaps, [selected.id]: data } }))}
                onError={showToast}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
