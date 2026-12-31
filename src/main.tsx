import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Stack,
  ArrowsClockwise,
  ClockCounterClockwise,
  Desktop,
  Tray,
  Kanban,
  ChartBarHorizontal,
  CalendarBlank,
  Robot,
  TreeStructure,
} from '@phosphor-icons/react'
import { online, time, useFeed, type Session } from './data'
import { Devices, kindGroup, priority, type View } from './Shared'
import { MailBoard } from './MailBoard'
import { Activity } from './Activity'
import { Office } from './Office'
import { Graph } from './Graph'
import './style.css'
import './views.css'

const pages = [
  ['A', '任务收件箱', Tray],
  ['B', '状态看板', Kanban],
  ['C', '设备时间线', ChartBarHorizontal],
  ['D', '工作日报', CalendarBlank],
  ['E', '像素办公室', Robot],
  ['F', '协作图', TreeStructure],
  ['history', '历史会话', ClockCounterClockwise],
  ['devices', '设备连接', Desktop],
] as const
function route() {
  return pages.find(([id]) => id === location.hash.slice(1))?.[0] || 'A'
}
function App() {
  const {
    data: { sessions, machines },
    onlineFeed,
    refreshing,
    refresh,
    failed,
    archiveVersion,
    revision,
  } = useFeed()
  const [page, setPage] = useState(route)
  const [device, setDevice] = useState('')
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const changed = () => {
      setPage(route())
      window.scrollTo(0, 0)
    }
    const tick = setInterval(() => setNow(Date.now()), 15000)
    window.addEventListener('hashchange', changed)
    return () => {
      clearInterval(tick)
      window.removeEventListener('hashchange', changed)
    }
  }, [])
  useEffect(() => {
    if (page !== 'B') setDevice('')
    document.title = pages.find((p) => p[0] === page)![1] + ' · Botmux Monitor'
  }, [page])
  const lookup = new Map(machines.map((m) => [m.id, m]))
  const machine = (s: Session) => lookup.get(s.machine)!
  const disconnected = onlineFeed === false || failed
  const kind = (s: Session) => (disconnected || !online(machine(s)) ? 'offline' : s.kind)
  const rank = (s: Session) => priority.indexOf(kindGroup(kind(s)))
  const rows = sessions.slice().sort((a, b) => rank(a) - rank(b) || b.activity - a.activity)
  const v: View = { machines, rows, machine, kind, disconnected, revision, now }
  const connected = machines.filter(online)
  const last = Math.max(0, ...machines.map((m) => m.success))
  const loading =
    onlineFeed === null || (onlineFeed && !last && machines.some((m) => m.mode === 'connecting'))
  const warn = disconnected || connected.length < machines.length
  const sync = disconnected
    ? '连接中断'
    : loading
      ? '正在连接'
      : !connected.length
        ? '设备离线'
        : warn
          ? '部分离线'
          : connected.every((m) => m.live && m.mode === 'direct')
            ? '实时同步'
            : '定时同步'
  const nav = pages.map(([id, name, Icon], i) => (
    <button
      key={id}
      aria-label={name}
      aria-current={page === id ? 'page' : undefined}
      title={name}
      className={i >= 6 ? 'icon' : ''}
      onClick={() => (location.hash = id)}
    >
      <Icon size={18} weight={page === id ? 'fill' : 'regular'} />
      {i < 6 && <span>{name}</span>}
    </button>
  ))
  return (
    <div className="shell">
      <header className="bar">
        <a href="#A" className="brand">
          <span>
            <Stack size={21} weight="bold" />
          </span>
          Botmux
        </a>
        <nav aria-label="切换视图">{nav.slice(0, 6)}</nav>
        <div className="tools">
          <span
            className={'connection ' + (warn ? 'down' : '')}
            title={connected.length + ' / ' + machines.length + ' 台设备在线'}
          >
            <i />
            {sync}
            <time>{time(last)}</time>
          </span>
          <button
            className={'icon ' + (refreshing ? 'spin' : '')}
            aria-label="立即刷新"
            title="立即刷新"
            disabled={refreshing}
            onClick={refresh}
          >
            <ArrowsClockwise size={18} />
          </button>
          {nav.slice(6)}
        </div>
      </header>
      {warn && !loading && (
        <div className="notice">
          {disconnected ? '监控连接中断，正在重连。' : '部分设备无法同步。'}离线快照仅供参考。
          <button onClick={() => (location.hash = 'devices')}>查看设备</button>
        </div>
      )}
      <main key={page}>
        {loading ? (
          <div className="empty">正在同步会话…</div>
        ) : page === 'devices' ? (
          <div className="page">
            <Devices
              machines={machines}
              rows={rows}
              select={(id) => {
                setDevice(id)
                location.hash = 'B'
              }}
            />
          </div>
        ) : page === 'C' || page === 'D' ? (
          <Activity v={v} daily={page === 'D'} />
        ) : page === 'E' ? (
          <Office v={v} />
        ) : page === 'F' ? (
          <Graph v={v} />
        ) : (
          <MailBoard v={v} page={page} initialDevice={device} archiveVersion={archiveVersion} />
        )}
      </main>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
