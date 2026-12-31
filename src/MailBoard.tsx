import { useEffect, useRef, useState } from 'react'
import {
  Tray,
  Clock,
  SpinnerGap,
  CheckCircle,
  Moon,
  Robot,
  Monitor,
  SortAscending,
  MagnifyingGlass,
  X,
  ListDashes,
  SquaresFour,
  FolderSimple,
  WarningCircle,
} from '@phosphor-icons/react'
import { age, display, fullTime, preview, reason, request, scope, stage, type Session } from './data'
import { Avatar } from './art'
import { MovingLanes } from './Carry'
import { CarryPreview } from './CarryPreview'
import { Badge, Link } from './Detail'
import {
  grouped,
  chatKey,
  Select,
  Empty,
  useReader,
  kindGroup,
  groups,
  moreGroups,
  type View,
} from './Shared'

export function MailBoard({
  v,
  page,
  initialDevice,
  archiveVersion,
}: {
  v: View
  page: 'A' | 'B' | 'history'
  initialDevice: string
  archiveVersion: number
}) {
  const { machines } = v
  const inbox = page === 'A'
  const history = page === 'history'
  const [group, setGroup] = useState('all')
  const [query, setQuery] = useState('')
  const [device, setDevice] = useState(initialDevice)
  const [chat, setChat] = useState('')
  const [bot, setBot] = useState('')
  const [sort, setSort] = useState(history ? 'recent' : 'priority')
  const [demo, setDemo] = useState(false)
  const [compact, setCompact] = useState(() => localStorage.getItem('density') === 'compact')
  const [list, setList] = useState(() => history || localStorage.getItem('layout') === 'list')
  const [archived, setArchived] = useState<Session[] | null>(null)
  const [archiveError, setArchiveError] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!history) return
    let cancelled = false
    request<Session[]>('/api/archive')
      .then((r) => {
        if (!cancelled) {
          setArchived(r)
          setArchiveError(false)
        }
      })
      .catch(() => {
        if (!cancelled) setArchiveError(true)
      })
    return () => {
      cancelled = true
    }
  }, [history, archiveVersion])
  function reset() {
    setGroup('all')
    setQuery('')
    setBot('')
    setDevice('')
    setChat('')
  }
  const rows = history ? (archived || []).filter((s) => v.machine(s)) : v.rows
  const bots = new Map(rows.map((s) => [s.larkAppId, s.bot]))
  if (bot && !bots.has(bot)) bots.set(bot, '机器人已离线')
  const options = [...bots.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const kind = (s: Session) => (history ? (s.missing ? 'missing' : s.kind) : v.kind(s))
  const base = rows.filter(
    (s) =>
      (!device || s.machine === device) &&
      (!bot || s.larkAppId === bot) &&
      (!query.trim() ||
        [
          s.name,
          s.title,
          s.bot,
          s.summary,
          s.repo,
          s.cli,
          s.sessionId,
          scope(s),
          reason(s),
          v.machine(s).name,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase())),
  )
  const chats = grouped(base, chatKey)
  const matches = base.filter((s) => !chat || chatKey(s) === chat)
  const counts = new Map<string, number>([['all', matches.length]])
  for (const s of matches) {
    const k = kindGroup(kind(s))
    counts.set(k, (counts.get(k) || 0) + 1)
  }
  const metrics = [...groups, ...moreGroups.filter(([k]) => counts.has(k) || k === group)]
  const visible = matches.filter((s) => group === 'all' || kindGroup(kind(s)) === group)
  if (sort === 'recent') visible.sort((a, b) => b.activity - a.activity)
  if (sort === 'name') visible.sort((a, b) => display(a).localeCompare(display(b), 'zh-CN'))
  const { selected, reader, open, modal, inline } = useReader(history ? { ...v, rows } : v, visible, inbox)
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === '/' && !modal && document.activeElement !== search.current) {
        e.preventDefault()
        search.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [modal])
  useEffect(() => {
    if (inline) document.querySelector('.letter[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }, [selected?.id, inline])
  const filters = (
    <div className="toolbar">
      <div className="search">
        <MagnifyingGlass size={17} />
        <input
          aria-label="搜索"
          placeholder="搜索会话、机器人或摘要"
          value={query}
          ref={search}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setQuery('')
          }}
        />
        {query ? (
          <button onClick={() => setQuery('')} aria-label="清空搜索">
            <X size={16} />
          </button>
        ) : (
          <kbd>/</kbd>
        )}
      </div>
      <div className="filters">
        <Select
          icon={<Monitor />}
          label="设备"
          value={device}
          set={setDevice}
          options={[['', '全部设备'], ...machines.map((m) => [m.id, m.name])]}
        />
        <Select
          icon={<Robot />}
          label="机器人"
          value={bot}
          set={setBot}
          options={[['', '全部机器人'], ...options]}
        />
        <Select
          icon={<SortAscending />}
          label="排序"
          value={sort}
          set={setSort}
          options={[
            ...(history ? [] : [['priority', '状态优先']]),
            ['recent', '最近活动'],
            ['name', '会话名称'],
          ]}
        />
      </div>
      {!inbox && (
        <div className="views">
          {[SquaresFour, ListDashes].map((Icon, i) => (
            <button
              key={i}
              aria-label={i ? '列表视图' : '卡片视图'}
              title={i ? '列表视图' : '卡片视图'}
              aria-pressed={list === !!i}
              onClick={() => {
                setList(!!i)
                localStorage.setItem('layout', i ? 'list' : 'grid')
              }}
            >
              <Icon size={18} weight={list === !!i ? 'fill' : 'regular'} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
  const statusFilters = (
    <div className="metrics">
      {metrics.map(([k, name], i) => {
        const Icon = [Tray, Clock, SpinnerGap, CheckCircle, Moon][i] || WarningCircle
        return (
          <button
            key={k}
            className={k}
            aria-pressed={group === k}
            onClick={() => setGroup(group === k ? 'all' : k)}
          >
            <Icon size={17} />
            {name}
            <strong>{counts.get(k) || 0}</strong>
          </button>
        )
      })}
    </div>
  )
  const note = (group !== 'all' || device || chat || bot || query) && (
    <div className="filter-note">
      <span className="ell">
        {chats.find((c) => c.id === chat)?.name} {visible.length} 条会话
      </span>
      <button className="text-btn" onClick={reset}>
        清除筛选
      </button>
    </div>
  )
  function card(s: Session) {
    const k = kind(s)
    const brief = k === 'offline' ? '上次同步 · ' + fullTime(v.machine(s).success) : stage(s)
    return (
      <article className={'card ' + k} key={s.id} data-task={s.id} data-cli={s.cli}>
        <button className="cover" aria-label={'查看 ' + display(s) + ' · ' + s.bot} onClick={() => open(s)} />
        <div className="meta">
          <span>
            {scope(s)}
            {s.threadId ? ' · ' + s.threadId.slice(-6) : ''}
          </span>
          <time title={fullTime(s.activity)}>{age(s.activity)}</time>
        </div>
        <h2 className="ell" title={display(s)}>
          {display(s)}
        </h2>
        <div className="description">
          {brief && <b>{brief} · </b>}
          {preview(s)}
        </div>
        <footer>
          <Avatar cli={s.cli} />
          <span className="ell">{s.bot}</span>
          <span className="deviceName ell">{v.machine(s).name}</span>
          {(list || history) && <Badge kind={k} />}
          <Link s={s} compact />
        </footer>
      </article>
    )
  }
  if (inbox)
    return (
      <div className="mail">
        <aside className="rail">
          {statusFilters}
          <div className="chatlist">
            <h3>会话分组</h3>
            {chats.map(({ id, rows, name, first }) => (
              <button
                key={id}
                title={name + ' · ' + scope(first)}
                aria-pressed={chat === id}
                onClick={() => {
                  setGroup('all')
                  setChat(chat === id ? '' : id)
                }}
              >
                <i />
                <span className="ell">{name}</span>
                <small>{rows.length}</small>
              </button>
            ))}
          </div>
        </aside>
        <section className="inbox">
          <div className="inhead">
            <div className="line">
              <h1>
                {metrics.find(([k]) => k === group)?.[1]} <small>{visible.length}</small>
              </h1>
              <Select
                label="会话分组"
                icon={<FolderSimple />}
                value={chat}
                set={setChat}
                options={[['', '全部分组'], ...chats.map((c) => [c.id, c.name])]}
              />
            </div>
            {filters}
            {note}
          </div>
          <div className="letters">
            {visible.map((s) => (
              <button
                className={'letter ' + kind(s)}
                key={s.id}
                aria-pressed={selected?.id === s.id}
                onClick={() => open(s)}
              >
                <span className="sender">
                  <Avatar cli={s.cli} />
                  <span className="ell">
                    {s.bot}{' '}
                    <small>
                      {' '}
                      / {scope(s)}
                      {s.threadId ? ' · ' + s.threadId.slice(-6) : ''}
                    </small>
                  </span>
                  <time title={fullTime(s.activity)}>{age(s.activity)}</time>
                </span>
                <b className="ell">{display(s)}</b>
                <span className="ell">{preview(s)}</span>
                <span className="line">
                  <Badge kind={kind(s)} />
                  <small className="ell">{kind(s) === 'offline' ? '' : stage(s)}</small>
                </span>
              </button>
            ))}
            {!visible.length && <Empty />}
          </div>
        </section>
        {reader || (inline && <Empty>选择会话查看进展</Empty>)}
      </div>
    )
  const lanes = metrics.slice(1).filter(([k]) => group === 'all' || group === k)
  return (
    <>
      <div className={'page board ' + (history ? 'archive' : '') + (compact && !list ? ' compact' : '')}>
        <div className="line heading">
          <h1>
            {history ? '历史会话' : '状态看板'} <small>{visible.length}</small>
          </h1>
          {filters}
        </div>
        <div className="line subhead">
          {!history ? statusFilters : <span>已关闭或未再返回的会话</span>}
          {note}
          {!history && !list && (
            <div className="carry-tools">
              <button className="plain density" onClick={() => setDemo(true)}>
                <Robot size={16} />
                预览动画
              </button>
              <button
                className="plain density"
                aria-pressed={compact}
                onClick={() => {
                  setCompact(!compact)
                  localStorage.setItem('density', compact ? 'regular' : 'compact')
                }}
              >
                <ListDashes size={16} />
                {compact ? '展开' : '紧凑'}
              </button>
            </div>
          )}
        </div>
        {archiveError ? (
          <Empty>历史会话读取失败，请刷新</Empty>
        ) : history && !archived ? (
          <Empty>正在读取…</Empty>
        ) : !visible.length ? (
          <Empty />
        ) : list || history ? (
          <div className={'cards ' + (list ? 'list' : '')}>{visible.map(card)}</div>
        ) : (
          <MovingLanes
            columns={new Map(visible.map((s) => [s.id, kindGroup(kind(s))]))}
            single={lanes.length === 1}
            layout={JSON.stringify([query, group, bot, device, compact, sort])}
            disabled={modal || demo || v.disconnected}
          >
            {lanes.map(([k, name]) => {
              const own = visible.filter((s) => kindGroup(kind(s)) === k)
              return (
                <section className={'lane ' + k} key={k}>
                  <h3>
                    <i />
                    {name}
                    <small>{own.length}</small>
                  </h3>
                  <div className="pile">
                    {own.map(card)}
                    {!own.length && <Empty>暂无会话</Empty>}
                  </div>
                </section>
              )
            })}
          </MovingLanes>
        )}
        {reader}
      </div>
      {demo && <CarryPreview close={() => setDemo(false)} />}
    </>
  )
}
