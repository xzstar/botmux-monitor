import { DailyArt } from './DailyArt'
import { useEffect, useState } from 'react'
import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Monitor,
  Pulse,
  BellRinging,
  FolderSimple,
  Sun,
} from '@phosphor-icons/react'
import {
  type Session,
  type Progress,
  request,
  fullTime,
  time,
  age,
  online,
  reason,
  display,
  label,
} from './data'
import { Avatar } from './art'
import { Badge } from './Detail'
import { chatKey, grouped, Empty, useReader, type View } from './Shared'

type RecordItem = Progress & { id: string; seq: number; stamp: number; lastTurnStart: number }
type Log = { items: RecordItem[]; sessions: Session[]; truncated: boolean }
type Entry = { s: Session; e: RecordItem }
const hour = 3600000
const dateLabel = (t: number) => new Date(t).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
const duration = (ms: number) =>
  ms < 60000
    ? Math.ceil(ms / 1000) + ' 秒'
    : ms < 3600000
      ? Math.floor(ms / 60000) + ' 分 ' + Math.floor((ms / 1000) % 60) + ' 秒'
      : Math.floor(ms / hour) + ' 时 ' + Math.floor((ms / 60000) % 60) + ' 分'
function bounds(now: number, days: number) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  const start = d.setDate(d.getDate() - days)
  return [start, d.setDate(d.getDate() + 1)]
}
function useLog(from: number, to: number, revision: number) {
  const [log, setLog] = useState<Log>()
  const [error, setError] = useState(false)
  const [retry, bump] = useState(0)
  useEffect(() => {
    let cancelled = false
    request<Log>('/api/activity?' + new URLSearchParams({ from: String(from), to: String(to) }))
      .then((data) => {
        if (!cancelled) {
          setLog(data)
          setError(false)
        }
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [from, to, revision, retry])
  return {
    log,
    notice: error ? (
      <button className="text-btn" onClick={() => bump((n) => n + 1)}>
        读取失败，点击重试
      </button>
    ) : !log ? (
      '正在加载…'
    ) : log.truncated ? (
      '仅显示最近 2000 条记录'
    ) : null,
  }
}
export function Activity({ v, daily }: { v: View; daily: boolean }) {
  const [days, setDays] = useState(0)
  const [hrs, setHours] = useState(168)
  const [start, end] = bounds(v.now, days)
  const hourEnd = (Math.floor(v.now / hour) + 1) * hour
  const { log, notice } = useLog(
    daily ? start : hourEnd - (hrs + 1) * hour,
    daily ? end : hourEnd,
    v.revision,
  )
  const sessions = new Map([...(log?.sessions || []), ...v.rows].map((s) => [s.id, s]))
  const items: Entry[] = []
  const now = Math.max(Date.now(), v.now)
  const from = daily ? start : now - hrs * hour
  for (const e of log?.items || []) {
    const s = sessions.get(e.id)
    if (s && v.machine(s) && e.stamp >= from && e.stamp < (daily ? end : now + 1)) items.push({ s, e })
  }
  return (
    <div className={'page ' + (daily ? 'daily' : 'ops')}>
      {notice && <div className="notice">{notice}</div>}
      {daily ? (
        <Digest v={v} items={items} start={start} days={days} change={setDays} />
      ) : (
        <Ops v={v} items={items} now={now} from={from} hrs={hrs} change={setHours} />
      )}
    </div>
  )
}
function Spark({ events, from, now }: { events: Entry[]; from: number; now: number }) {
  const bins = Array(48).fill(0)
  for (const { e } of events) bins[Math.min(47, Math.floor(((e.stamp - from) / (now - from)) * 48))]++
  const peak = Math.max(1, ...bins)
  return (
    <svg className="spark" viewBox="0 0 240 48" role="img" aria-label="时间段内的事件分布">
      {bins.map((n, i) => (
        <rect
          key={i}
          x={i * 5}
          y={45 - (40 * n) / peak}
          width={3.5}
          height={3 + (40 * n) / peak}
          rx="1.5"
          fill={n ? '#698cea' : '#d8e0ee'}
        />
      ))}
    </svg>
  )
}
const unique = (list: Session[]) => [...new Map(list.map((s) => [s.id, s])).values()]
function Ops({
  v,
  items,
  now,
  from,
  hrs,
  change,
}: {
  v: View
  items: Entry[]
  now: number
  from: number
  hrs: number
  change: (n: number) => void
}) {
  const [mac, setMac] = useState('')
  const active = v.rows.filter((s) => s.kind === 'working')

  const chart = items
    .filter(({ s, e }) => e.kind !== 'working' || !active.some((a) => a.id === s.id && a.at === e.at))
    .map(({ s, e }) => ({
      s,
      k: e.kind === 'working' ? 'started' : e.kind,
      start: e.lastTurnStart,
      end: e.stamp,
      key: e.seq,
    }))
  for (const s of active) {
    const k = v.kind(s)
    const end = !s.at ? s.activity : k === 'offline' ? v.machine(s).success : now
    if (end >= from) chart.push({ s, k, start: s.at, end, key: -chart.length - 1 })
  }
  const visible = chart.filter((r) => !mac || r.s.machine === mac).sort((a, b) => b.end - a.end)
  const { open, reader } = useReader(v, unique(visible.map((r) => r.s)))
  const x = (t: number) => Math.min(100, Math.max(0, (100 * (t - from)) / (now - from)))
  return (
    <>
      <div className="line heading">
        <h1>设备时间线</h1>
        <div className="views">
          {[1, 2, 4, 24, 168, 720].map((h) => (
            <button key={h} aria-pressed={hrs === h} onClick={() => change(h)}>
              {h < 48 ? h + ' 小时' : h / 24 + ' 天'}
            </button>
          ))}
        </div>
      </div>
      <div className="macs">
        {v.machines.map((m) => {
          const own = items.filter((r) => r.s.machine === m.id)
          const live = !v.disconnected && online(m)
          return (
            <button
              key={m.id}
              className="mac"
              aria-pressed={mac === m.id}
              onClick={() => setMac(mac === m.id ? '' : m.id)}
            >
              <div className="line">
                <Monitor size={18} />
                <b className="ell">{m.name}</b>
                <span className={'connection ' + (!live ? 'down' : '')}>
                  <i />
                  {live ? '在线' : '离线'}
                </span>
              </div>
              <div className="line">
                <div>
                  <strong>{live ? active.filter((s) => s.machine === m.id).length : '–'}</strong> 执行中　·　
                  {own.length} 条动态
                </div>
                <Spark events={own} from={from} now={now} />
              </div>
            </button>
          )
        })}
      </div>
      <section className="chart">
        <div className="line">
          <h3>
            <Pulse size={19} />
            会话活动 <small>{visible.length}</small>
          </h3>
          <div className="legend">
            {['working', 'needs_you', 'delivered', 'idle'].map((k) => (
              <Badge key={k} kind={k} />
            ))}
          </div>
        </div>
        <div className="chartscroll">
          <div className="plot">
            <div className="plotline ticks">
              <span>会话 / 机器人</span>
              <span>设备</span>
              <div>
                {Array.from({ length: 5 }, (_, i) => {
                  const t = from + ((now - from) * i) / 4
                  return (
                    <time key={i} title={fullTime(t)}>
                      {i === 4 ? '现在' : hrs > 24 ? dateLabel(t) : time(t).slice(0, 5)}
                    </time>
                  )
                })}
              </div>
              <span>用时 / 时刻</span>
            </div>
            {visible.map(({ s, start, end, k, key }) => {
              const measured = start > 0 && end > start
              const tip = label(k) + ' · ' + (measured ? fullTime(start) + ' — ' : '') + fullTime(end)
              return (
                <button className={'plotline ' + k} key={key} title={tip} onClick={() => open(s)}>
                  <span className="ell">
                    <i />
                    {display(s)} <small>{s.bot}</small>
                  </span>
                  <span className="ell">
                    <span className="plotstatus">{label(k)}</span> · {v.machine(s).name}
                  </span>
                  <div className="track">
                    <span
                      className={measured ? 'interval' : 'point'}
                      style={{
                        left: x(measured ? start : end) + '%',
                        width: measured ? x(end) - x(start) + '%' : undefined,
                      }}
                    />
                  </div>
                  <time>{measured ? duration(end - start) : time(end)}</time>
                </button>
              )
            })}
          </div>
        </div>
        {!visible.length && <Empty>这个时段没有记录，可以切换到更长的时间范围</Empty>}
        <p className="hint">
          横条表示有起止时间的执行记录，圆点只标记事件时间。离线记录截至最后同步。点击会话查看最新状态和进展记录。
        </p>
      </section>
      {reader}
    </>
  )
}
function Digest({
  v,
  items,
  start,
  days,
  change,
}: {
  v: View
  items: Entry[]
  start: number
  days: number
  change: (n: number) => void
}) {
  const [group, setGroup] = useState('')
  const [chat, setChat] = useState('')
  const pending = v.rows.filter((s) => v.kind(s) === 'needs_you')
  const chats = grouped(
    items.map((r) => r.s),
    chatKey,
  )
  const visible = items.filter(({ e, s }) => (!group || group === e.kind) && (!chat || chat === chatKey(s)))
  const { reader, open } = useReader(v, unique(visible.map((r) => r.s)))
  function move(n: number) {
    change(n)
    setChat('')
    setGroup('')
  }
  return (
    <>
      <div className="line heading">
        <h1>工作日报</h1>
        <div className="views">
          <button className="icon" aria-label="前一天" onClick={() => move(days + 1)}>
            <CaretLeft />
          </button>
          <button disabled={!days} onClick={() => move(0)} title="回到今天">
            <CalendarBlank size={17} />
            {new Date(start).toLocaleDateString('zh-CN', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              weekday: 'short',
            })}
          </button>
          <button className="icon" aria-label="后一天" disabled={!days} onClick={() => move(days - 1)}>
            <CaretRight />
          </button>
        </div>
      </div>
      <div className="digestHero">
        <div>
          <span className="inline">
            <Sun size={18} /> {days ? '每日回顾' : '今天 · ' + time(v.now).slice(0, 5)}
          </span>
          <h2>{days ? dateLabel(start) + '的进展' : '今天的进展'}</h2>
          <p>
            {chats.length} 个分组有动态，收到 {items.filter((r) => r.e.kind === 'delivered').length} 条回复
          </p>
        </div>
        <DailyArt />
      </div>
      <div className="digestBody">
        <section>
          <div className="tabs">
            {[
              ['', '全部动态'],
              ['needs_you', '待处理'],
              ['delivered', '已回复'],
              ['working', '开始执行'],
            ].map(([k, name]) => (
              <button key={k} aria-pressed={k === group} onClick={() => setGroup(k)}>
                {name}
              </button>
            ))}
          </div>
          {chat && (
            <button className="text-btn" onClick={() => setChat('')}>
              清除分组筛选
            </button>
          )}
          {visible.map(({ s, e }) => (
            <button key={e.seq} className="event" onClick={() => open(s)}>
              <time title={fullTime(e.stamp)}>{time(e.stamp).slice(0, 5)}</time>
              <Avatar cli={s.cli} />
              <div>
                <div className="line">
                  <span className="ell">
                    {s.bot} · {v.machine(s).name}
                  </span>
                  <Badge kind={e.kind === 'working' ? 'started' : e.kind} />
                </div>
                <h3 className="ell">{display(s)}</h3>
                <p>
                  {e.summary || reason(e) || e.detail || (e.kind === 'working' ? '开始执行本轮任务' : '')}
                </p>
              </div>
              <CaretRight />
            </button>
          ))}
          {!visible.length && <Empty>当天没有符合条件的记录</Empty>}
        </section>
        <aside>
          <h3>
            <BellRinging size={18} />
            当前待处理 <small>{pending.length}</small>
          </h3>
          {pending.map((s) => (
            <button key={s.id} onClick={() => open(s)}>
              <i className="needs_you" />
              <span className="ell">
                {display(s)} · {reason(s)}
              </span>
              <small>{age(s.activity)}</small>
            </button>
          ))}
          {!pending.length && <small>暂无待处理请求</small>}
          <h3>
            <FolderSimple size={18} />
            按分组浏览
          </h3>
          {chats.map((c) => (
            <button
              key={c.id}
              aria-pressed={chat === c.id}
              onClick={() => setChat(chat === c.id ? '' : c.id)}
            >
              <i />
              <span className="ell">{c.name}</span>
              <small>{c.rows.length}</small>
            </button>
          ))}
          {!chats.length && <small>当天没有动态</small>}
        </aside>
      </div>
      {reader}
    </>
  )
}
