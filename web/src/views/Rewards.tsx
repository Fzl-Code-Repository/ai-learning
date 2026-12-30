import { useState } from 'react'
import { uid, validateReward } from '../lib/logic'
import type { AppState, Reward } from '../types'
import { btn, card, ghost, input } from '../ui'

interface Props {
  state: AppState
  balance: number
  commit: (next: AppState | ((prev: AppState) => AppState)) => boolean
  onRedeem: (rewardId: string) => void
  showToast: (msg: string) => void
}

export default function Rewards({ state, balance, commit, onRedeem, showToast }: Props) {
  const [name, setName] = useState('')
  const [cost, setCost] = useState(300)
  const [note, setNote] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editCost, setEditCost] = useState(0)
  const [editNote, setEditNote] = useState('')

  const add = () => {
    const error = validateReward(name, cost)
    if (error) return showToast(error)
    if (commit((p) => ({ ...p, rewards: [...p.rewards, { id: uid(), name: name.trim(), cost, note: note.trim() }] }))) {
      setName('')
      setNote('')
      showToast('已添加到兑换清单')
    }
  }

  const startEdit = (r: Reward) => {
    setEditingId(r.id)
    setEditName(r.name)
    setEditCost(r.cost)
    setEditNote(r.note)
  }

  const saveEdit = () => {
    const error = validateReward(editName, editCost)
    if (error) return showToast(error)
    if (
      commit((p) => ({
        ...p,
        rewards: p.rewards.map((r) => (r.id === editingId ? { ...r, name: editName.trim(), cost: editCost, note: editNote.trim() } : r)),
      }))
    ) {
      setEditingId(null)
      showToast('商品已更新（已有兑换记录不受影响）')
    }
  }

  return (
    <div className="space-y-5">
      <div className={`${card} animate-[fadeUp_.45s_ease_both]`}>
        <h2 className="font-semibold">积分兑换 <span className="ml-2 text-sm font-normal text-slate-500">当前余额 {balance} 分</span></h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {state.rewards.map((r) =>
            editingId === r.id ? (
              <div key={r.id} className="space-y-2 rounded-xl border border-indigo-300 p-4 dark:border-indigo-700">
                <input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="商品名" className={input} />
                <input type="number" min={1} step={1} value={editCost} onChange={(e) => setEditCost(Number(e.target.value))} placeholder="积分（正整数）" className={input} />
                <input value={editNote} onChange={(e) => setEditNote(e.target.value)} placeholder="备注（可选）" className={input} />
                <div className="flex gap-2">
                  <button className={btn} onClick={saveEdit}>保存</button>
                  <button className={ghost} onClick={() => setEditingId(null)}>取消</button>
                </div>
              </div>
            ) : (
              <div key={r.id} className="rounded-xl border border-slate-200 p-4 transition hover:border-indigo-300 hover:shadow dark:border-slate-700">
                <div className="font-medium">{r.name}</div>
                <div className="text-sm text-slate-500">{r.note || '—'}</div>
                <div className="mt-2 text-lg font-bold text-indigo-600 dark:text-indigo-300">{r.cost} 分</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button className={btn} onClick={() => onRedeem(r.id)}>兑换</button>
                  <button className={ghost} onClick={() => startEdit(r)}>编辑</button>
                  <button className={ghost} onClick={() => commit((p) => ({ ...p, rewards: p.rewards.filter((x) => x.id !== r.id) }))}>删除</button>
                </div>
              </div>
            ),
          )}
          {state.rewards.length === 0 && <p className="text-sm text-slate-500">兑换清单是空的，在下面添加你的奖励吧。</p>}
        </div>
        <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_140px_1fr_auto] dark:border-slate-800">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="商品名，如：奶茶一杯" className={input} />
          <input type="number" min={1} step={1} value={cost} onChange={(e) => setCost(Number(e.target.value))} placeholder="积分" className={input} />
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
