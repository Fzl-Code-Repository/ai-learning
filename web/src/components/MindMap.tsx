import { useEffect, useRef } from 'react'
import MindElixir from 'mind-elixir'
import type { MindElixirData, MindElixirInstance, NodeObj } from 'mind-elixir'
import type { Unit } from '../types'

let uid = 0
const nextId = () => `n${Date.now().toString(36)}${(uid++).toString(36)}`

export function seedData(unit: Unit): MindElixirData {
  const children: NodeObj[] = unit.mindSeed.map((b) => ({
    topic: b.topic,
    id: nextId(),
    children: b.children.map((c) => ({ topic: c, id: nextId() })),
  }))
  return { nodeData: { topic: unit.title, id: nextId(), children } }
}

interface Props {
  unit: Unit
  saved: unknown
  dark: boolean
  onSave: (data: unknown) => void
  onError: (msg: string) => void
}

// 可编辑思维导图：增删改节点、拖拽、折叠（mind-elixir 内置），
// operation 与 expandNode（折叠/展开）事件都落盘，刷新后恢复；可导出 PNG。
export default function MindMap({ unit, saved, dark, onSave, onError }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const mindRef = useRef<MindElixirInstance | null>(null)
  const saveRef = useRef(onSave)
  saveRef.current = onSave

  useEffect(() => {
    if (!hostRef.current) return
    const mind = new MindElixir({
      el: hostRef.current,
      direction: MindElixir.RIGHT,
      locale: 'zh_CN',
      draggable: true,
      editable: true,
      contextMenu: true,
      toolBar: true,
      keypress: true,
      allowUndo: true,
      theme: dark ? MindElixir.DARK_THEME : MindElixir.THEME,
    })
    const data = (saved as MindElixirData | undefined)?.nodeData ? (saved as MindElixirData) : seedData(unit)
    mind.init(data)
    mindRef.current = mind
    const handler = () => saveRef.current(mind.getData())
    mind.bus.addListener('operation', handler)
    mind.bus.addListener('expandNode', handler)
    return () => {
      mind.bus.removeListener('operation', handler)
      mind.bus.removeListener('expandNode', handler)
      mind.destroy()
      mindRef.current = null
    }
    // 仅在切换单元时重建；saved/dark 变化不重建，避免编辑中被重置
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit.id])

  useEffect(() => {
    mindRef.current?.changeTheme(dark ? MindElixir.DARK_THEME : MindElixir.THEME, true)
  }, [dark])

  const exportPng = async () => {
    try {
      const blob = await mindRef.current?.exportPng()
      if (!blob) throw new Error('导图尚未就绪')
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${unit.title}-思维导图.png`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      onError(`导出图片失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const reset = () => {
    if (!window.confirm('重置为预置导图将覆盖你当前的编辑内容，确定继续吗？')) return
    const data = seedData(unit)
    mindRef.current?.refresh(data)
    onSave(data)
  }

  return (
    <div className="animate-[fadeUp_.5s_ease_both]">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500 dark:text-slate-400">双击改节点，Tab 加子节点，Enter 加同级，拖拽调整，折叠状态与编辑都会自动保存。</span>
        <button onClick={exportPng} className="ml-auto rounded-lg bg-indigo-600 px-3 py-1.5 text-white transition hover:bg-indigo-500">导出图片</button>
        <button onClick={reset} className="rounded-lg border border-slate-300 px-3 py-1.5 transition hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800">重置为预置</button>
      </div>
      <div ref={hostRef} className="h-[420px] w-full overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900" />
    </div>
  )
}
