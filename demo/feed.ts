// Only the offline HTML build redirects ./data here. Reuse the app's formatters,
// but keep all reads and changes in memory, including session history.
import { useEffect, useState } from 'react'
import type { Session, Snapshot } from '../src/data'
import { team, events } from './scenario'
export * from '../src/data'

const hosts = [...new Set(team(0).map((p) => p.host))]
const results = [events[0].note, events[1].note, '24 项测试，23 项通过。在手机上，键盘挡住了登录按钮。']
const summaries = [
  '',
  '正在对比索引调整前后的查询耗时。',
  '更新日志已整理好，包含 3 个修复和 2 个新功能。',
  '首页插图已导出。',
  '深色模式用深蓝还是纯黑？',
  '接口示例已更新。',
]
function sessions(step: number, now: number): Session[] {
  return team(step).map(({ id, cli, host, name, label, suit, kind }) => {
    const at = now - suit * 8 * 60000
    const group = ['', '', '发布文档', '界面设计', '界面设计', '发布文档'][suit]
    return {
      id,
      cli,
      kind,
      bot: name,
      machine: host,
      sessionId: id,
      name: group || label,
      title: label,
      scope: group ? 'thread' : 'chat',
      chatType: 'group',
      chatId: 'group-' + (group || id),
      larkAppId: 'bot-' + id,
      threadId: group ? label : '',
      rootMessageId: '',
      link: '',
      repo: '',
      rawStatus: kind === 'working' ? 'running' : 'idle',
      activity: at,
      at,
      started: at - 7 * 86400000,
      lastTurnStart: kind === 'working' ? at : at - 600000,
      inferred: false,
      reason: kind === 'needs_you' ? 'attention' : '',
      summary: suit === 0 ? results[step] : summaries[suit],
      detail: '',
      remaining: 0,
      background: 0,
      queue: 0,
    }
  })
}
type Entry = Session & { seq: number; seen: number; stamp: number }
let log: Entry[] = []
let peers: Session[] = []
let step = 0
function record(s: Session) {
  log.push({ ...s, seq: log.length + 1, seen: s.at, stamp: s.at })
}
// Give the seven-day timeline a few previous turns on each device.
function resetHistory(rows: Session[]) {
  log = []
  peers = rows.slice(1)
  peers.forEach((s, i) => {
    for (let day = 1; day <= 6; day++) {
      if ((day + i) % 4 === 0) continue
      const at = s.at - (24 * day - ((day * 3 + i * 5) % 13)) * 3600000
      const lastTurnStart = at - (15 + ((day + i) % 5) * 11) * 60000
      const base = { ...s, lastTurnStart, reason: '', summary: '' }
      record({ ...base, kind: 'working', at: lastTurnStart, activity: lastTurnStart })
      record({
        ...base,
        kind: 'delivered',
        at,
        activity: at,
        summary: s.title + ' · 第 ' + (7 - day) + ' 轮反馈已发送。',
      })
    }
    const at = s.lastTurnStart
    if (s.kind !== 'working') record({ ...s, kind: 'working', at, activity: at, summary: '', reason: '' })
    record(s)
  })
}
function advance(n: number): Snapshot {
  const now = Date.now()
  const rows = sessions(n, now)
  if (n === 0) resetHistory(rows)
  step = n
  const current = rows[0]
  current.started = log.find((e) => e.id === current.id)?.started ?? current.started
  if (n === 2) current.lastTurnStart = log.at(-1)!.at
  record(current)
  log.sort((a, b) => a.stamp - b.stamp)
  return {
    machines: hosts.map((id) => ({
      id,
      name: id,
      live: true,
      success: now,
      mode: 'direct',
      error: '',
      summaries: true,
    })),
    sessions: [current, ...peers],
  }
}
let snapshot = advance(0)
export async function request(url: string) {
  const [path, query] = url.split('?')
  const params = new URLSearchParams(query)
  const recent = log.slice().reverse()
  if (path === '/api/project') return null
  if (path === '/api/archive') return []
  if (path === '/api/history') return { items: recent.filter((e) => e.id === params.get('id')), next: null }
  if (path === '/api/activity')
    return {
      sessions: snapshot.sessions,
      truncated: false,
      items: recent.filter(
        (e) => e.stamp >= Number(params.get('from')) && e.stamp < Number(params.get('to')),
      ),
    }
  throw Error('Unknown demo request')
}
export function useFeed() {
  const [revision, update] = useState(0)
  useEffect(() => {
    const text = document.querySelector('#chapter')!
    const pause = document.querySelector<HTMLButtonElement>('#pause')!
    const next = document.querySelector<HTMLButtonElement>('#next')!
    let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
    let timer: number | undefined
    function sync() {
      clearTimeout(timer)
      text.textContent = ['Codex 等待确认测试范围', 'Codex 正在测试全站', 'Codex 已回复测试结果'][step]
      next.textContent = step === 2 ? '重播' : '下一步'
      pause.textContent = playing ? '暂停' : '播放'
      if (playing) timer = window.setTimeout(move, 6000)
    }
    function move() {
      snapshot = advance((step + 1) % 3)
      update((x) => x + 1)
      sync()
    }
    function toggle() {
      playing = !playing
      sync()
    }
    pause.addEventListener('click', toggle)
    next.addEventListener('click', move)
    sync()
    return () => {
      clearTimeout(timer)
      pause.removeEventListener('click', toggle)
      next.removeEventListener('click', move)
    }
  }, [])
  return {
    data: snapshot,
    onlineFeed: true,
    refreshing: false,
    failed: false,
    revision,
    archiveVersion: 0,
    refresh: () => update((x) => x + 1),
  }
}
