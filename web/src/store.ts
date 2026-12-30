import type { AppState } from './types'
import { EXAMPLE_REWARDS } from './data'

const KEY = 'ai-learning-web-v1'

export function defaultState(): AppState {
  return {
    checkins: {},
    points: [],
    rewards: EXAMPLE_REWARDS,
    redemptions: [],
    gapChecked: {},
    gapResolved: {},
    mindmaps: {},
    githubUrl: 'https://github.com/Fzl-Code-Repository/ai-learning',
    codexNotes: 'Merlin 负责统领：拆任务、定验收标准、审查复盘；Codex 协助写代码。指标只写真实测得的数据，不编造。',
    theme: typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  }
}

// 数据层适配接口：当前为 localStorage 实现。
// 以后接 FastAPI 后端时，实现同一接口的 HttpAdapter 并替换下面的导出即可，组件不用改。
export interface DataAdapter {
  load(): AppState
  save(state: AppState): void
}

class LocalAdapter implements DataAdapter {
  load(): AppState {
    try {
      const raw = localStorage.getItem(KEY)
      if (!raw) return defaultState()
      return { ...defaultState(), ...(JSON.parse(raw) as Partial<AppState>) }
    } catch {
      return defaultState()
    }
  }
  save(state: AppState): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      // 存储不可用时静默降级，页面仍可使用
    }
  }
}

export const dataAdapter: DataAdapter = new LocalAdapter()
