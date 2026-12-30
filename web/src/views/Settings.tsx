import { useRef, useState } from 'react'
import { localDateStr, validateGithubUrl } from '../lib/logic'
import { exportBackup, parseBackup } from '../store'
import type { AppState } from '../types'
import { btn, card, ghost, input } from '../ui'

interface Props {
  state: AppState
  commit: (next: AppState | ((prev: AppState) => AppState)) => boolean
  showToast: (msg: string) => void
}

export default function Settings({ state, commit, showToast }: Props) {
  const [githubUrl, setGithubUrl] = useState(state.githubUrl)
  const [codexNotes, setCodexNotes] = useState(state.codexNotes)
  const [urlError, setUrlError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const save = () => {
    const error = validateGithubUrl(githubUrl)
    setUrlError(error ?? '')
    if (error) return
    if (commit((p) => ({ ...p, githubUrl: githubUrl.trim(), codexNotes }))) showToast('设置已保存')
  }

  const doExport = () => {
    const blob = new Blob([exportBackup(state)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ai-learning-backup-${localDateStr()}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('备份已导出')
  }

  const doImport = async (file: File) => {
    try {
      // 先深层校验，非法备份直接拒绝、不覆盖现有数据
      const imported = parseBackup(await file.text())
      if (!window.confirm('导入备份将覆盖当前全部学习数据。覆盖前会自动下载一份当前数据备份，确定继续吗？')) return
      doExport()
      if (commit(imported)) {
        setGithubUrl(imported.githubUrl)
        setCodexNotes(imported.codexNotes)
        showToast('备份导入成功')
      }
    } catch (e) {
      showToast(`导入失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div className={`${card} animate-[fadeUp_.45s_ease_both]`}>
        <h2 className="font-semibold">项目设置</h2>
        <label className="mt-4 block text-sm">GitHub 项目地址
          <input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} className={`${input} mt-1`} placeholder="https://github.com/owner/repo" />
        </label>
        {urlError && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-300">{urlError}</p>}
        {!validateGithubUrl(state.githubUrl) && (
          <a href={state.githubUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-indigo-600 hover:underline dark:text-indigo-300">
            打开仓库 ↗
          </a>
        )}
        <label className="mt-4 block text-sm">Codex 协作说明
          <textarea rows={4} value={codexNotes} onChange={(e) => setCodexNotes(e.target.value)} className={`${input} mt-1`} />
        </label>
        <button className={`${btn} mt-4`} onClick={save}>保存设置</button>
      </div>

      <div className={`${card} animate-[fadeUp_.45s_ease_both]`}>
        <h2 className="font-semibold">数据备份</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          数据保存在浏览器 localStorage，按设备、浏览器和站点源隔离，<strong>不跨手机/电脑同步</strong>，清缓存也可能丢失。
          请定期导出 JSON 备份；换设备时在新设备导入即可恢复。之后接 FastAPI 后端可实现账号同步。
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className={btn} onClick={doExport}>导出备份 JSON</button>
          <button className={ghost} onClick={() => fileRef.current?.click()}>导入备份 JSON</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void doImport(f)
              e.target.value = ''
            }}
          />
        </div>
      </div>
    </div>
  )
}
