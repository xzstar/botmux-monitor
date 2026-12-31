import { useState, useRef, useEffect, type ComponentType } from 'react'
import {
  ArrowRight,
  BellRinging,
  CaretDown,
  CaretLeft,
  CaretRight,
  CheckCircle,
  CloudCheck,
  Code,
  Cpu,
  Desktop,
  Folder,
  Lightning,
  MagnifyingGlass,
  Moon,
  Pulse,
  Robot,
  SpinnerGap,
  Stack,
  Tray,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { Avatar } from '../src/art'
import {
  lastReport,
  bots,
  categories,
  clock,
  count,
  duration,
  machines,
  projects,
  records,
  tasks,
  type Task,
} from './data'
export type Pick = (t: Task, pool?: Task[]) => void
export type ViewProps = { pick: Pick }
export const statusIcons = [WarningCircle, SpinnerGap, CheckCircle, Moon]
export function Logo({ caption = '', pixel = false }: { caption?: string; pixel?: boolean }) {
  return (
    <div className="logo">
      {pixel ? (
        <Avatar cli="claude-code" />
      ) : (
        <span>
          <Stack size={20} weight="fill" />
        </span>
      )}
      Botmux {caption && <small>{caption}</small>}
    </div>
  )
}
export function Face({ index, pixel = false }: { index: number; pixel?: boolean }) {
  const [name, cli, color] = bots[index]
  const Icon = [Code, Lightning, SpinnerGap, Robot, Pulse, Cpu][index]
  return pixel ? (
    <Avatar cli={cli} />
  ) : (
    <span className="face" style={{ background: color + '18', color }} title={name}>
      <Icon weight="bold" />
    </span>
  )
}
export function State({ n, word, mini = false }: { n: number; word?: string; mini?: boolean }) {
  const Icon = statusIcons[n]
  return (
    <span className={'status st' + n + (mini ? ' mini' : '')}>
      <Icon size={15} weight={n === 1 ? 'bold' : 'fill'} />
      {word || categories[n]}
    </span>
  )
}
export function MachineSelect({ value, set }: { value: number; set: (i: number) => void }) {
  return (
    <label className="machineSelect">
      <Desktop size={17} />
      {machines[value] || '全部设备'}
      <CaretDown size={12} />
      <select value={value} aria-label="按设备筛选" onChange={(e) => set(+e.target.value)}>
        <option value={-1}>全部设备</option>
        {machines.map((n, i) => (
          <option key={n} value={i}>
            {n}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Pager({ task, list, choose }: { task: Task; list: Task[]; choose: (t: Task) => void }) {
  const i = list.indexOf(task)
  return (
    <div className="pager">
      <small>
        {i + 1} / {list.length}
      </small>
      <button aria-label="上一项" disabled={i <= 0} onClick={() => choose(list[i - 1])}>
        <CaretLeft />
      </button>
      <button aria-label="下一项" disabled={i === list.length - 1} onClick={() => choose(list[i + 1])}>
        <CaretRight />
      </button>
    </div>
  )
}
export function Reading({
  t,
  choose,
  list,
  close,
}: {
  t: Task
  choose: (t: Task) => void
  list: Task[]
  close?: () => void
}) {
  const area = useRef<HTMLDivElement>(null)
  useEffect(() => {
    area.current?.scrollTo(0, 0)
  }, [t])
  const [history, showHistory] = useState(false)
  return (
    <div className="reading">
      <div className="readHead">
        <span className="pair">
          <Folder size={16} weight="duotone" />
          {projects[t.project]}
        </span>
        <Pager task={t} list={list} choose={choose} />
        {close && (
          <button className="dismiss" onClick={close} aria-label="关闭">
            <X size={17} />
          </button>
        )}
      </div>
      <div className="readBody" ref={area}>
        <State n={t.state} word={t.reason} />
        <h2>{t.title}</h2>
        <div className="who">
          <Face index={t.bot} />
          <b>{bots[t.bot][0]}</b>
          <i /> {machines[t.machine]} <i /> {clock(lastReport(t))}
        </div>
        <p className="lead">{t.text}</p>
        {t.state === 1 && (
          <p className="elapsed">
            已运行 {duration(t.end - t.start)} · 最近汇报于 {clock(lastReport(t))}
          </p>
        )}
        <p>{t.detail}</p>
        <div className={'question st' + t.state}>
          <b>
            {t.state === 0 ? <BellRinging weight="fill" /> : <ArrowRight weight="bold" />}
            {t.state === 0 ? '需要你处理' : '下一步'}
          </b>
          <p>{t.next}</p>
        </div>
        <div className="readTabs">
          <button aria-pressed={!history} onClick={() => showHistory(false)}>
            进展记录
          </button>
          <button aria-pressed={history} onClick={() => showHistory(true)}>
            同项目会话
          </button>
        </div>
        {history ? (
          <div className="siblings">
            {tasks
              .filter((s) => s.project === t.project && s.id !== t.id)
              .map((s) => (
                <button key={s.id} onClick={() => choose(s)}>
                  <Face index={s.bot} />
                  {s.title}
                  <State n={s.state} mini />
                  <CaretRight />
                </button>
              ))}
          </div>
        ) : (
          <div className="records">
            {[...records(t)].reverse().map(([at, action, txt], i) => (
              <div key={i}>
                <time>{clock(at)}</time>
                <i />
                <section>
                  <b>{action}</b>
                  <p>{txt}</p>
                </section>
              </div>
            ))}
          </div>
        )}
        <small className="privacy">演示会话 · 不连接飞书或执行任何操作</small>
      </div>
    </div>
  )
}

export function Mock({ View, code }: { View: ComponentType<ViewProps>; code: string }) {
  const [detail, setDetail] = useState<{ task: Task; list: Task[] } | null>(null)
  const pick: Pick = (task, list = tasks) => setDetail({ task, list })
  const close = () => setDetail(null)
  useEffect(() => {
    if (!detail) return
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [detail])
  return (
    <div className={'ui ui' + code}>
      <div className="view" inert={!!detail}>
        <View pick={pick} />
      </div>
      {detail && (
        <div
          className="over"
          onClick={(e) => {
            if (e.target === e.currentTarget) close()
          }}
        >
          <Reading
            t={detail.task}
            choose={(t) =>
              pick(t, detail.list.includes(t) ? detail.list : tasks.filter((a) => a.project === t.project))
            }
            list={detail.list}
            close={close}
          />
        </div>
      )}
    </div>
  )
}
export function Search({ query, set }: { query: string; set: (s: string) => void }) {
  return (
    <label className="find">
      <MagnifyingGlass size={17} />
      <input
        placeholder="搜索任务或机器人"
        aria-label="搜索任务或机器人"
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      {query && (
        <button aria-label="清空" onClick={() => set('')}>
          <X />
        </button>
      )}
    </label>
  )
}
export const matches = (t: Task, q: string) =>
  [t.title, t.text, projects[t.project], bots[t.bot][0]]
    .join(' ')
    .toLowerCase()
    .includes(q.trim().toLowerCase())

export function Inbox({ pick }: ViewProps) {
  const [chosen, choose] = useState(tasks[0])
  const [filter, setFilter] = useState(-1)
  const [query, setQ] = useState('')
  const [mac, setMac] = useState(-1)
  const list = tasks.filter(
    (t) =>
      matches(t, query) &&
      (mac < 0 || t.machine === mac) &&
      (filter === -1 || (filter < 4 ? t.state === filter : t.project === filter - 4)),
  )
  const active = list.includes(chosen) ? chosen : list[0]
  const labels = ['全部会话', ...categories, ...projects]
  function switchTo(i: number) {
    setFilter(i)
    setQ('')
    setMac(-1)
  }
  const focusList = useRef<HTMLDivElement>(null)
  const select = (t: Task) => {
    if (!list.includes(t)) switchTo(-1)
    choose(t)
  }
  useEffect(() => {
    const area = focusList.current,
      mail = area?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (area && mail) {
      const offset = mail.offsetTop
      if (offset < area.scrollTop || offset + mail.offsetHeight > area.scrollTop + area.clientHeight)
        area.scrollTop = offset
    }
  }, [active])
  const states = [Tray, ...statusIcons]
  return (
    <div className="inbox">
      <aside>
        <Logo />
        <nav>
          {states.map((Icon, i) => (
            <button key={i} aria-pressed={filter === i - 1} onClick={() => switchTo(i - 1)}>
              <Icon weight={filter === i - 1 ? 'fill' : 'regular'} />
              {labels[i]}
              <span>{i ? count(i - 1) : tasks.length}</span>
            </button>
          ))}
        </nav>
        <small>项目</small>
        <nav>
          {projects.map((p, i) => (
            <button key={p} aria-pressed={filter === i + 4} onClick={() => switchTo(i + 4)}>
              <i className={'square project' + i} />
              {p}
            </button>
          ))}
        </nav>
        <div className="asideFoot">
          <CloudCheck size={19} />3 台设备在线
        </div>
      </aside>
      <section className="messages">
        <div className="msgTitle">
          <h2>
            {labels[filter + 1]} <span>{list.length}</span>
          </h2>
          <MachineSelect value={mac} set={setMac} />
        </div>
        <Search query={query} set={setQ} />
        <nav className="mobileTabs">
          {states.map((_, i) => (
            <button key={i} aria-pressed={filter === i - 1} onClick={() => switchTo(i - 1)}>
              {labels[i]}
            </button>
          ))}
        </nav>
        <div className="mails" ref={focusList}>
          {list.map((t) => (
            <button
              className="mail"
              key={t.id}
              onClick={(e) => {
                if (e.currentTarget.closest('.ui')!.clientWidth < 780) pick(t, list)
                else choose(t)
              }}
              aria-pressed={active === t}
            >
              <div className="sender">
                <Face index={t.bot} />
                {bots[t.bot][0]}
                <span> / {projects[t.project]}</span>
                <time>{clock(lastReport(t))}</time>
              </div>
              <b>{t.title}</b>
              <p>{t.text}</p>
              <State n={t.state} word={t.reason} mini />
            </button>
          ))}
          {!list.length && (
            <button className="empty" onClick={() => switchTo(-1)}>
              暂无匹配结果，清除筛选
            </button>
          )}
        </div>
      </section>
      {active ? (
        <Reading t={active} list={list} choose={select} />
      ) : (
        <div className="empty">选择一条会话查看详情</div>
      )}
    </div>
  )
}

export function Board({ pick }: ViewProps) {
  const [mac, device] = useState(-1)
  const [query, set] = useState('')
  const [col, choose] = useState(0)
  const [compact, toggle] = useState(false)
  const list = tasks.filter((t) => (mac === -1 || mac === t.machine) && matches(t, query))
  return (
    <div className={'board ' + (compact ? 'compact' : '')}>
      <div className="boardTop">
        <Logo />
        <span className="crumb">/</span>
        <span>我的工作区</span>
        <div className="space" />
        <Search query={query} set={set} />
      </div>
      <div className="boardHead">
        <h1>
          任务看板 <small>{list.length}</small>
        </h1>
        <div className="space" />
        <MachineSelect value={mac} set={device} />
        <button className="density" aria-pressed={compact} onClick={() => toggle(!compact)}>
          <Stack />
          {compact ? '展开' : '紧凑'}
        </button>
      </div>
      <nav className="mobileTabs">
        {categories.map((name, i) => (
          <button key={name} onClick={() => choose(i)} aria-pressed={col === i}>
            {name} {count(i, list)}
          </button>
        ))}
      </nav>
      <div className="lanes">
        {categories.map((name, i) => (
          <section className={'lane st' + i + (i === col ? ' current' : '')} key={name}>
            <h3>
              <i />
              {name}
              <span>{count(i, list)}</span>
            </h3>
            {list
              .filter((t) => t.state === i)
              .map((t) => (
                <button
                  key={t.id}
                  className="paper"
                  onClick={() =>
                    pick(
                      t,
                      list.filter((x) => x.state === i),
                    )
                  }
                >
                  <div>
                    <span className={'project project' + t.project}>{projects[t.project]}</span>
                    <small>{clock(lastReport(t))}</small>
                  </div>
                  <h4>{t.title}</h4>
                  <p>{t.text}</p>
                  <footer>
                    <Face index={t.bot} />
                    <span>{bots[t.bot][0]}</span>
                    <small>
                      <Desktop size={13} />
                      {machines[t.machine]}
                    </small>
                  </footer>
                </button>
              ))}
            {!count(i, list) && <div className="empty">暂无{categories[i]}会话</div>}
          </section>
        ))}
      </div>
    </div>
  )
}
