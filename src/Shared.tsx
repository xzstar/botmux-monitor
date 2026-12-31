import { useEffect, useState, type ReactNode } from 'react'
import { CaretDown, Desktop, Tray } from '@phosphor-icons/react'
import { online, scope, display, fullTime, type Session, type Machine } from './data'
import { Detail, Panel } from './Detail'

export const groups = [
  ['all', '全部会话'],
  ['needs_you', '待处理'],
  ['working', '执行中'],
  ['delivered', '已回复'],
  ['idle', '空闲 / 休眠'],
]
export const moreGroups = [
  ['unfinished', '未完成'],
  ['queued', '排队中'],
  ['unknown', '未知'],
  ['offline', '离线快照'],
]
export const priority = [
  'needs_you',
  'working',
  'queued',
  'unfinished',
  'delivered',
  'idle',
  'dormant',
  'unknown',
  'offline',
]
export const kindGroup = (k: string) => (k === 'dormant' ? 'idle' : priority.includes(k) ? k : 'unknown')
const botCount = (rows: Session[]) => new Set(rows.map((r) => r.larkAppId)).size
export function Select({
  value,
  set,
  options,
  icon,
  label,
}: {
  value: string
  set: (s: string) => void
  options: string[][]
  icon: ReactNode
  label: string
}) {
  const name = options.find(([id]) => id === value)?.[1] || options[0][1]
  return (
    <label className="control" title={name}>
      {icon}
      <span>{name}</span>
      <CaretDown size={12} weight="bold" />
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {options.map(([id, n]) => (
          <option key={id} value={id}>
            {n}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Devices({
  machines,
  rows,
  select,
}: {
  machines: Machine[]
  rows: Session[]
  select: (id: string) => void
}) {
  return (
    <>
      <h1>设备连接</h1>
      <div className="devices">
        {machines.map((m) => {
          const own = rows.filter((r) => r.machine === m.id)
          const mode = {
            direct: m.live ? 'Dashboard 直连 · SSE' : 'Dashboard 轮询',
            platform: '平台轮询',
            offline: '连接中断',
            connecting: '正在连接',
          }[m.mode]
          return (
            <section className="device" key={m.id}>
              <h2>
                <Desktop size={24} />
                {m.name}{' '}
                <span className={'connection ' + (online(m) ? '' : 'down')}>
                  <i />
                  {mode}
                </span>
              </h2>
              <p>
                {botCount(own)} 个机器人 · {own.length} 条未关闭会话
              </p>
              <p>
                上次同步　{fullTime(m.success)}
                {m.summaries && '　·　已接入本机摘要'}
              </p>
              {m.error && <p className="error">{m.error}</p>}
              <button className="text-btn" onClick={() => select(m.id)}>
                查看会话 →
              </button>
            </section>
          )
        })}
      </div>
      <details className="help">
        <summary>如何接入其他机器</summary>
        <p>
          在项目的 .data/machines.json 中添加设备并重启监控服务。可使用 HTTPS、转发到本机的 Dashboard 端口，或在可信局域网使用 .local 设备的公开只读接口。配置示例见项目 README。
        </p>
        <p>只有已配置且成功同步的设备计入在线数。断线时保留上次快照，监控不会唤醒或重启机器人。</p>
      </details>
    </>
  )
}

export interface View {
  rows: Session[]
  machines: Machine[]
  machine: (s: Session) => Machine
  kind: (s: Session) => string
  disconnected: boolean
  revision: number
  now: number
}
export const botKey = (s: Session) => JSON.stringify([s.machine, s.larkAppId])
export function chatKey(s: Session) {
  return s.chatId && s.chatType === 'group' && scope(s) !== '无群' ? 'group:' + s.chatId : 'single:' + s.id
}
export function threadKey(s: Session) {
  return s.scope === 'thread' && s.chatId && s.threadId ? JSON.stringify([s.chatId, s.threadId]) : ''
}
export const shortBot = (s: Session) =>
  s.bot.replace(/^botmux[-_]?/i, '').replace(/智能助手$/, '') || s.cli || s.bot
export function grouped(list: Session[], key: (s: Session) => string) {
  const map = new Map<string, Session[]>()
  for (const s of list) {
    const k = key(s)
    if (!map.has(k)) map.set(k, [])
    map.get(k)!.push(s)
  }
  const groups = [...map].map(([id, rows]) => ({ id, rows, first: rows[0], name: display(rows[0]) }))
  if (key === chatKey) {
    const names = new Map<string, number>()
    for (const g of groups) names.set(g.name, (names.get(g.name) || 0) + 1)
    for (const g of groups)
      if (names.get(g.name)! > 1) g.name += ' · ' + (g.first.chatId || g.first.sessionId).slice(-5)
  }
  return groups
}
export function Empty({ children = '没有匹配的会话' }: { children?: ReactNode }) {
  return (
    <div className="empty">
      <Tray size={28} />
      {children}
    </div>
  )
}
export function useWide() {
  const [wide, setWide] = useState(() => matchMedia('(min-width: 960px)').matches)
  useEffect(() => {
    const query = matchMedia('(min-width: 960px)')
    const handler = () => setWide(query.matches)
    query.addEventListener('change', handler)
    return () => query.removeEventListener('change', handler)
  }, [])
  return wide
}
// Keep the open session available when a live status change removes it from a filter.
export function useReader(v: View, pool: Session[], embedded = false) {
  const [selection, set] = useState<Session | null>(null)
  const [modal, setModal] = useState(false)
  const wide = useWide()
  const inline = embedded && wide
  const current =
    selection && (v.rows.find((r) => r.id === selection.id) || pool.find((r) => r.id === selection.id))
  const selected =
    inline && !modal
      ? pool.find((s) => s.id === selection?.id) || pool[0]
      : modal
        ? current || (selection && { ...selection, missing: true })
        : null
  function open(s: Session) {
    set(s)
    setModal(!inline || !pool.some((r) => r.id === s.id))
  }
  function close() {
    setModal(false)
    set(null)
  }
  let reader = null
  if (selected && v.machine(selected)) {
    const key = threadKey(selected)
    const related = key ? v.rows.filter((r) => r.id !== selected.id && threadKey(r) === key) : []
    const props = {
      s: selected,
      device: v.machine(selected),
      rows: pool,
      related,
      open,
      close,
      disconnected: v.disconnected,
    }
    reader = modal ? <Detail {...props} /> : <Panel {...props} inline />
  }
  return { reader, selected, open, close, modal, inline }
}
