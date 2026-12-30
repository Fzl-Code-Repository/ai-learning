import { describe, expect, it } from 'vitest'
import { UNITS } from '../data'
import { defaultState } from '../store'
import {
  addDays,
  applyCheckin,
  applyRedeem,
  balanceOf,
  collectGapItems,
  currentStreak,
  isRealDateStr,
  localDateStr,
  maxStreak,
  toggleGapItem,
  validateCheckin,
  validateGithubUrl,
  validateReward,
  type CheckinForm,
} from './logic'
import type { AppState } from '../types'

const TODAY = '2026-12-30'
const NOW = '2026-12-30T10:00:00.000Z'
let seq = 0
const makeId = () => `id-${++seq}`

function form(partial: Partial<CheckinForm> = {}): CheckinForm {
  return { date: TODAY, durationMin: 60, status: 'done', summary: '学到了', blocker: '', ...partial }
}

function save(state: AppState, unitIdx: number, f: CheckinForm) {
  return applyCheckin(state, UNITS[unitIdx], f, TODAY, NOW, makeId)
}

describe('本地日期', () => {
  it('localDateStr 用本地日历日期，跨午夜不差一天', () => {
    // 本地时间 2026-12-30 00:30，无论时区都应得到 2026-12-30
    expect(localDateStr(new Date(2026, 11, 30, 0, 30))).toBe('2026-12-30')
    expect(localDateStr(new Date(2026, 11, 29, 23, 59))).toBe('2026-12-29')
  })
  it('isRealDateStr 拒绝不存在的日期', () => {
    expect(isRealDateStr('2026-02-30')).toBe(false)
    expect(isRealDateStr('2026-13-01')).toBe(false)
    expect(isRealDateStr('2026-12-30')).toBe(true)
    expect(isRealDateStr('30/12/2026')).toBe(false)
  })
  it('addDays 跨月跨年', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  })
})

describe('打卡校验', () => {
  it('未来日期、负时长、超上限、非整数都拒绝', () => {
    expect(validateCheckin(form({ date: '2027-01-01' }), TODAY)).toMatch(/晚于今天/)
    expect(validateCheckin(form({ durationMin: -42 }), TODAY)).toMatch(/负数/)
    expect(validateCheckin(form({ durationMin: 1441 }), TODAY)).toMatch(/1440/)
    expect(validateCheckin(form({ durationMin: 1.5 }), TODAY)).toMatch(/整数/)
    expect(validateCheckin(form({ durationMin: Number.NaN }), TODAY)).toMatch(/整数/)
    expect(validateCheckin(form({ date: '2026-02-30' }), TODAY)).toMatch(/不合法/)
    expect(validateCheckin(form(), TODAY)).toBeNull()
    expect(validateCheckin(form({ durationMin: 0, status: 'partial', summary: '' }), TODAY)).toBeNull()
  })
  it('校验失败不写记录不发积分', () => {
    const s0 = defaultState()
    const r = save(s0, 0, form({ date: '2027-01-01', durationMin: -42 }))
    expect(r.error).not.toBeNull()
    expect(r.state).toBe(s0)
    expect(balanceOf(r.state.points)).toBe(0)
    expect(Object.keys(r.state.checkins)).toHaveLength(0)
  })
})

describe('积分规则', () => {
  it('完成 +100、总结 +50、重复保存不涨分', () => {
    const r1 = save(defaultState(), 0, form())
    expect(r1.gained).toBe(150)
    const r2 = save(r1.state, 0, form())
    expect(r2.gained).toBe(0)
    expect(balanceOf(r2.state.points)).toBe(150)
  })
  it('进行中无总结不发分，之后补完成和总结再发', () => {
    const r1 = save(defaultState(), 0, form({ status: 'partial', summary: '', durationMin: 0 }))
    expect(r1.gained).toBe(0)
    const r2 = save(r1.state, 0, form())
    expect(r2.gained).toBe(150)
  })
  it('连续里程碑按历史最长计算、补签也算、每档只发一次', () => {
    let s = defaultState()
    // 先打 12-30、12-29、12-27（断一天），再补签 12-28 凑满连续 4 天 → 触发 3 天档 +60
    s = save(s, 0, form({ date: '2026-12-30' })).state
    s = save(s, 1, form({ date: '2026-12-29' })).state
    s = save(s, 2, form({ date: '2026-12-27' })).state
    expect(s.points.some((p) => p.key === 'streak:3')).toBe(false)
    const r = save(s, 3, form({ date: '2026-12-28' }))
    expect(r.state.points.filter((p) => p.key === 'streak:3')).toHaveLength(1)
    expect(r.state.points.find((p) => p.key === 'streak:3')?.amount).toBe(60)
    // 再保存不重复发
    const r2 = save(r.state, 3, form({ date: '2026-12-28' }))
    expect(r2.state.points.filter((p) => p.key === 'streak:3')).toHaveLength(1)
    expect(maxStreak(r2.state.checkins)).toBe(4)
    expect(currentStreak(r2.state.checkins, TODAY)).toBe(4)
  })
  it('同日多单元只算一天连续', () => {
    let s = defaultState()
    s = save(s, 0, form()).state
    s = save(s, 1, form()).state
    expect(currentStreak(s.checkins, TODAY)).toBe(1)
    expect(maxStreak(s.checkins)).toBe(1)
  })
})

describe('卡点与查漏', () => {
  it('初始无学习记录时查漏为 0 条，不误报未解锁单元', () => {
    expect(collectGapItems(defaultState(), UNITS)).toHaveLength(0)
  })
  it('卡点 A 解决后改写为 B，B 是新条目未解决', () => {
    let s = save(defaultState(), 0, form({ blocker: '卡点A' })).state
    const itemA = collectGapItems(s, UNITS).find((i) => i.text === '卡点A')!
    s = toggleGapItem(s, itemA)
    expect(collectGapItems(s, UNITS).find((i) => i.text === '卡点A')?.resolved).toBe(true)
    s = save(s, 0, form({ blocker: '卡点B' })).state
    const items = collectGapItems(s, UNITS)
    expect(items.find((i) => i.text === '卡点B')?.resolved).toBe(false)
    expect(items.some((i) => i.text === '卡点A')).toBe(false)
  })
  it('一行一条、文本未变保留 resolved', () => {
    let s = save(defaultState(), 0, form({ blocker: '甲\n乙' })).state
    expect(s.blockers).toHaveLength(2)
    const jia = collectGapItems(s, UNITS).find((i) => i.text === '甲')!
    s = toggleGapItem(s, jia)
    s = save(s, 0, form({ blocker: '甲\n乙\n丙' })).state
    const items = collectGapItems(s, UNITS)
    expect(items.find((i) => i.text === '甲')?.resolved).toBe(true)
    expect(items.find((i) => i.text === '丙')?.resolved).toBe(false)
  })
  it('查漏仅已解锁单元生成，toggle 后单一状态源一致且保留可恢复', () => {
    const s = save(defaultState(), 0, form()).state // u1 已解锁
    const gaps = collectGapItems(s, UNITS).filter((i) => i.kind === '查漏')
    expect(gaps.length).toBe(UNITS[0].gapChecklist.length)
    expect(gaps.every((g) => g.unitId === 'u1')).toBe(true)
    const s2 = toggleGapItem(s, gaps[0])
    const after = collectGapItems(s2, UNITS).find((i) => i.id === gaps[0].id)!
    expect(after.resolved).toBe(true) // 已解决仍保留在列表
    const s3 = toggleGapItem(s2, after)
    expect(collectGapItems(s3, UNITS).find((i) => i.id === gaps[0].id)?.resolved).toBe(false)
  })
})

describe('兑换', () => {
  function richState(): AppState {
    return save(defaultState(), 0, form()).state // 150 分
  }
  it('余额不足不扣分不生成记录', () => {
    const s = richState()
    const r = applyRedeem(s, 'r1', TODAY, makeId) // 300 分商品
    expect(r.error).toMatch(/积分不足/)
    expect(r.state).toBe(s)
    expect(r.state.redemptions).toHaveLength(0)
  })
  it('兑换成功扣分留记录，连点第二次余额不足不产生负余额', () => {
    let s = richState()
    s = { ...s, rewards: [{ id: 'x', name: '小奖励', cost: 100, note: '' }] }
    const r1 = applyRedeem(s, 'x', TODAY, makeId)
    expect(r1.error).toBeNull()
    expect(balanceOf(r1.state.points)).toBe(50)
    expect(r1.state.redemptions).toHaveLength(1)
    const r2 = applyRedeem(r1.state, 'x', TODAY, makeId)
    expect(r2.error).toMatch(/积分不足/)
    expect(balanceOf(r2.state.points)).toBe(50)
    expect(r2.state.redemptions).toHaveLength(1)
  })
  it('商品积分必须正整数', () => {
    expect(validateReward('奶茶', 0)).toMatch(/正整数/)
    expect(validateReward('奶茶', -5)).toMatch(/正整数/)
    expect(validateReward('奶茶', 2.5)).toMatch(/正整数/)
    expect(validateReward('', 100)).toMatch(/商品名/)
    expect(validateReward('奶茶', 100)).toBeNull()
    const s = { ...richState(), rewards: [{ id: 'bad', name: '坏商品', cost: -10, note: '' }] }
    expect(applyRedeem(s, 'bad', TODAY, makeId).error).toMatch(/不合法/)
  })
})

describe('GitHub URL 校验', () => {
  it('只允许 https://github.com/owner/repo', () => {
    expect(validateGithubUrl('https://github.com/Fzl-Code-Repository/ai-learning')).toBeNull()
    expect(validateGithubUrl('http://github.com/a/b')).not.toBeNull()
    expect(validateGithubUrl('https://evil.com/a/b')).not.toBeNull()
    expect(validateGithubUrl('https://github.com/onlyowner')).not.toBeNull()
    expect(validateGithubUrl('javascript:alert(1)')).not.toBeNull()
    expect(validateGithubUrl('')).not.toBeNull()
  })
})
