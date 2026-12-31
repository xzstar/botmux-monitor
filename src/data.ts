import { useEffect, useState } from 'react'

export type Machine = {
  id: string
  name: string
  success: number
  mode: 'offline' | 'connecting' | 'direct' | 'platform'
  live: boolean
  error: string
  summaries: boolean
}
export type Progress = {
  kind: string
  activity: number
  summary: string
  at: number
  detail: string
  reason: string
  remaining: number
  background: number
  queue: number
}
export type Session = Progress & {
  id: string
  machine: string
  bot: string
  cli: string
  larkAppId: string
  sessionId: string
  chatId: string
  threadId: string
  rootMessageId: string
  chatType: string
  scope: string
  link: string
  name: string
  title: string
  repo: string
  rawStatus: string
  started: number
  lastTurnStart: number
  inferred: boolean
  missing?: boolean
}
export type Change = Progress & { seen: number; seq: number }
export type Snapshot = { machines: Machine[]; sessions: Session[] }
type Patch = { machine: Machine; upsert: Session[]; remove: string[] }
export const online = (m: Machine) => m.mode === 'direct' || m.mode === 'platform'
export const time = (n: number) =>
  n ? new Date(n).toLocaleTimeString('zh-CN', { hour12: false }) : '尚未同步'
export const fullTime = (n: number) =>
  n ? new Date(n).toLocaleString('zh-CN', { hour12: false }) : '时间未知'
export function age(n: number) {
  if (!n) return '时间未知'
  const s = (Date.now() - n) / 1000
  if (s < -60) return fullTime(n)
  if (s < 60) return '刚刚'
  if (s < 3600) return Math.floor(s / 60) + ' 分钟前'
  if (s < 86400) return Math.floor(s / 3600) + ' 小时前'
  return Math.floor(s / 86400) + ' 天前'
}
const kinds: Record<string, string> = {
  needs_you: '待处理',
  working: '执行中',
  started: '开始执行',
  delivered: '已回复',
  idle: '空闲',
  dormant: '休眠',
  closed: '已关闭',
  queued: '排队中',
  unfinished: '未完成',
  unknown: '状态未知',
  missing: '未再返回',
  offline: '离线快照',
}
const reasons: Record<string, string> = {
  attention: '机器人请求协助',
  tui_prompt: '等待终端确认',
  pending_repo: '等待选择仓库',
  limited: '用量受限',
  stalled: '执行停滞',
  interrupted: '执行中断',
  restore_failed: '会话恢复失败',
}
export const label = (kind: string) => (Object.hasOwn(kinds, kind) ? kinds[kind] : '状态未知')
export const reason = (s: Progress) =>
  Object.hasOwn(reasons, s.reason) ? reasons[s.reason] : s.detail || s.reason
export const display = (s: Session) =>
  s.name || (s.title && !s.title.startsWith('/') ? s.title : s.repo) || '无群会话'
export function scope(s: Session) {
  if (!s.chatId || (!s.link && !s.name && s.chatId.startsWith('headless'))) return '无群'
  if (s.scope === 'thread') return '话题'
  if (s.chatType === 'p2p') return '私聊'
  return s.scope === 'chat' ? '群聊' : '会话'
}
export function elapsed(n: number) {
  const seconds = Math.floor((Date.now() - n) / 1000)
  if (!n || seconds < 0) return ''
  if (seconds < 60) return seconds + ' 秒'
  if (seconds < 3600) return Math.floor(seconds / 60) + ' 分钟'
  return Math.floor(seconds / 3600) + ' 小时 ' + Math.floor((seconds % 3600) / 60) + ' 分钟'
}
export function stage(s: Session) {
  if (s.kind === 'needs_you') return reason(s)
  if (s.kind === 'unfinished') return '剩余 ' + s.remaining + ' 项'
  if (s.kind === 'queued' && s.queue) return s.queue + ' 条消息排队'
  if (s.kind === 'working') {
    const work =
      s.rawStatus === 'starting' ? '正在启动' : s.rawStatus === 'analyzing' ? '正在分析' : '正在执行'
    return [work, elapsed(s.at)].filter(Boolean).join(' ')
  }
  return ''
}
export function preview(s: Session) {
  if (s.summary) return s.summary
  const t = s.title.replace(/^(@[^\s]+\s*)+/, '').trim()
  if (/^\/cd\s+/.test(t)) return '工作目录 · ' + t.split(/\s+/)[1].split('/').filter(Boolean).pop()
  if (t && t !== display(s)) return t
  if (s.kind === 'delivered') return '机器人已回复，未提供摘要'
  if (s.kind === 'working') return s.queue ? '排队消息 ' + s.queue + ' 条' : '等待本轮回复'
  if (s.kind === 'unfinished') return '尚有待办未完成'
  return s.repo || '暂无任务摘要'
}

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) throw Error('请求失败')
  return res.json()
}
export function useFeed() {
  const [data, setData] = useState<Snapshot>({ machines: [], sessions: [] })
  const [onlineFeed, setOnlineFeed] = useState<boolean | null>(null)
  const [archiveVersion, setArchiveVersion] = useState(0)
  const [activityVersion, setActivityVersion] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const source = new EventSource('/events')
    source.addEventListener('snapshot', (e) => {
      setData(JSON.parse(e.data))
      setOnlineFeed(true)
      setFailed(false)
      setArchiveVersion((n) => n + 1)
    })
    source.addEventListener('patch', (e) => {
      const { machine, upsert, remove }: Patch = JSON.parse(e.data)
      if (remove.length) setArchiveVersion((n) => n + 1)
      if (upsert.length) setActivityVersion((n) => n + 1)
      setData((state) => {
        const map = new Map(state.sessions.map((s) => [s.id, s]))
        remove.forEach((id) => map.delete(id))
        upsert.forEach((s) => map.set(s.id, s))
        return {
          sessions: [...map.values()],
          machines: state.machines.map((m) => (m.id === machine.id ? machine : m)),
        }
      })
    })
    source.onerror = () => setOnlineFeed(false)
    return () => source.close()
  }, [])
  async function refresh() {
    setRefreshing(true)
    try {
      const snapshot = await request<Snapshot>('/api/refresh', {
        method: 'POST',
        headers: { 'X-Monitor': 'refresh' },
      })
      setData((state) =>
        state.machines.some((m) => m.success > (snapshot.machines.find((n) => n.id === m.id)?.success || 0))
          ? state
          : snapshot,
      )
      setFailed(false)
      setArchiveVersion((n) => n + 1)
    } catch {
      setFailed(true)
    } finally {
      setRefreshing(false)
    }
  }
  return {
    data,
    refresh,
    onlineFeed,
    refreshing,
    failed,
    archiveVersion,
    revision: archiveVersion + activityVersion,
  }
}
