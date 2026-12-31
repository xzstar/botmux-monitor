import { useState } from 'react'
import {
  ArrowUpRight,
  BellRinging,
  CalendarBlank,
  CaretRight,
  Desktop,
  Folder,
  GitBranch,
  List,
  Minus,
  Plus,
  Pulse,
  SquaresFour,
  Sun,
  TreeStructure,
  X,
} from '@phosphor-icons/react'
import { Face, Logo, Reading, State, type ViewProps } from './components'
import {
  lastReport,
  bots,
  categories,
  clock,
  count,
  machines,
  now,
  projects,
  recent,
  tasks,
  type Task,
} from './data'
import { OfficeScene } from './office'

function Spark({ list, start }: { list: Task[]; start: number }) {
  const y = (x: number) => 39 - list.filter((t) => t.start <= x && t.end > x).length * 8
  const points = [
    start,
    ...[...new Set(list.flatMap((t) => [t.start, t.end]))]
      .sort((a, b) => a - b)
      .filter((a) => a > start && a < now),
    now - 0.1,
  ]
  const coords = points.map((point, i) => [(100 * (point - start)) / (now - start), y(point)])
  const path = coords.map(([x, v], i) => (i ? 'H' + x + ' V' + v : 'M0 ' + v)).join(' ')
  return (
    <svg viewBox="0 0 100 42" aria-hidden preserveAspectRatio="none">
      <path d={path + ' L100 42 H0 Z'} fill="currentColor" opacity={0.11} />
      <path d={path} stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" fill="none" />
    </svg>
  )
}
export function Ops({ pick }: ViewProps) {
  const [mac, set] = useState(-1)
  const [hrs, hours] = useState(4)
  const start = now - hrs * 60
  const list = tasks
    .filter((t) => (t.machine === mac || mac === -1) && t.end >= start)
    .sort((a, b) => a.start - b.start)
  return (
    <div className="ops">
      <header>
        <Logo />
        <span className="crumb">/</span>
        <span>运行监控</span>
        <div className="space" />
        <small className="live">●　3 / 3 在线</small>
        <time>16:48:00</time>
      </header>
      <div className="opsBody">
        <div className="opsTitle">
          <h1>设备活动</h1>
          <span>并发会话数</span>
          <div className="space" />
          <nav>
            {[1, 2, 4].map((n) => (
              <button aria-pressed={n === hrs} key={n} onClick={() => hours(n)}>
                {n}h
              </button>
            ))}
          </nav>
        </div>
        <div className="servers">
          {machines.map((name, i) => {
            const own = tasks.filter((t) => t.machine === i)
            return (
              <button key={i} onClick={() => set(mac === i ? -1 : i)} aria-pressed={mac === i}>
                <div>
                  <Desktop size={18} />
                  {name}
                  <i />
                </div>
                <section>
                  <b>{count(1, own)}</b> 运行中 <span>/</span> {count(0, own)} 待处理
                </section>
                <Spark list={own} start={start} />
              </button>
            )
          })}
        </div>
        <div className="waterfall">
          <header>
            <Pulse size={21} />
            <h3>{machines[mac] || '所有设备'} · 执行时间线</h3>
            <div className="space" />
            {mac >= 0 && (
              <button onClick={() => set(-1)}>
                清除筛选
                <X />
              </button>
            )}
            <span className="legend">
              {[1, 0, 2, 3].map((n) => (
                <span className={'st' + n} key={n}>
                  <i />
                  {categories[n]}
                </span>
              ))}
            </span>
          </header>
          <section className="wtGrid labels">
            <span>任务 / 机器人</span>
            <span>设备</span>
            <div className="clockLabels">
              {Array.from({ length: 5 }, (_, i) => (
                <time key={i}>{clock(start + hrs * 15 * i)}</time>
              ))}
            </div>
            <span>本轮用时</span>
          </section>
          {list.map((t) => {
            const from = Math.max(start, t.start)
            return (
              <button className={'wtGrid opsRow st' + t.state} key={t.id} onClick={() => pick(t, list)}>
                <span>
                  <i />
                  {t.title} <small>{bots[t.bot][0]}</small>
                </span>
                <span>{machines[t.machine]}</span>
                <div className="track">
                  <div
                    style={{
                      left: (100 * (from - start)) / (now - start) + '%',
                      width: (100 * (t.end - from)) / (now - start) + '%',
                    }}
                  />
                </div>
                <time>{t.end - t.start}m</time>
              </button>
            )
          })}
          {!list.length && <div className="empty">这段时间没有执行记录</div>}
        </div>
      </div>
    </div>
  )
}

import { DailyArt } from '../src/DailyArt'
export function Digest({ pick }: ViewProps) {
  const [filter, set] = useState(-1)
  const [project, focus] = useState(-1)
  const feed = recent.filter(
    (t) => (filter === -1 || filter === t.state) && (project === -1 || project === t.project),
  )
  return (
    <div className="digest">
      <header>
        <Logo />
        <div className="space" />
        <span>
          <CalendarBlank />
          示例日报 · 星期一
        </span>
      </header>
      <div className="journal">
        <section className="edition">
          <div className="dateline">
            <Sun weight="duotone" />
            下午简报 <i /> 16:48
          </div>
          <h1>今天的进展</h1>
          <p>
            4 个项目有新动态，
            <button
              onClick={() => {
                set(0)
                focus(-1)
              }}
            >
              3 件事等你确认
              <ArrowUpRight weight="bold" />
            </button>
          </p>
          <DailyArt />
        </section>
        <div className="digestLayout">
          <div>
            <nav>
              {[
                [-1, '全部动态'],
                [0, '等我处理'],
                [2, '最新回复'],
                [1, '进行中'],
              ].map(([v, label]) => (
                <button key={v} aria-pressed={filter === v} onClick={() => set(Number(v))}>
                  {label}
                </button>
              ))}
            </nav>
            <div className="feed">
              {feed.map((t) => (
                <button key={t.id} onClick={() => pick(t, feed)}>
                  <time>{clock(lastReport(t))}</time>
                  <div className="feedAvatar">
                    <Face index={t.bot} />
                  </div>
                  <div>
                    <div className="author">
                      <b>{bots[t.bot][0]}</b>
                      <small>{projects[t.project]}</small>
                      <State n={t.state} mini />
                    </div>
                    <h4>{t.title}</h4>
                    <p>{t.text}</p>
                  </div>
                  <CaretRight size={16} />
                </button>
              ))}
              {!feed.length && (
                <button
                  className="empty"
                  onClick={() => {
                    set(-1)
                    focus(-1)
                  }}
                >
                  没有匹配动态，查看全部
                </button>
              )}
            </div>
          </div>
          <aside>
            <h3>
              <BellRinging weight="duotone" />
              等我处理
            </h3>
            {tasks
              .filter((t) => !t.state)
              .map((t) => (
                <button
                  key={t.id}
                  onClick={() =>
                    pick(
                      t,
                      tasks.filter((s) => !s.state),
                    )
                  }
                >
                  <i />
                  {t.title}
                  <ArrowUpRight size={14} />
                </button>
              ))}
            <h3>
              <Folder weight="duotone" />
              按项目浏览
            </h3>
            {projects.map((p, i) => (
              <button key={p} aria-pressed={project === i} onClick={() => focus(project === i ? -1 : i)}>
                <i className={'square project' + i} />
                {p}
                <span>{tasks.filter((t) => t.project === i).length}</span>
              </button>
            ))}
          </aside>
        </div>
      </div>
    </div>
  )
}

export function Pixel({ pick }: ViewProps) {
  const [person, select] = useState(-1)
  const list = tasks.filter((t) => person === -1 || t.bot === person)
  return (
    <div className="pixel">
      <header>
        <Logo pixel />
        <span>像素办公室</span>
        <div className="space" />
        <span className="sunny">
          <Sun weight="fill" size={19} />
          16:48
        </span>
        <span className="onlineCount">
          <i /> 6 位机器人
        </span>
      </header>
      <div className="workRoom">
        <main>
          <div className="officeHead">
            <h1>协作工位</h1>
            <button onClick={() => select(-1)} aria-pressed={person === -1}>
              <SquaresFour weight="fill" />
              全员
            </button>
            <small>点击工位查看任务</small>
          </div>
          <OfficeScene active={person} select={select} />
          <div className="totals">
            {categories.map((cat, i) => (
              <span key={i} className={'st' + i}>
                <i />
                {cat} <b>{count(i, list)}</b>
              </span>
            ))}
          </div>
        </main>
        <aside>
          <div className="noteHead">
            {person === -1 ? <List size={20} weight="bold" /> : <Face index={person} pixel />}
            <h2>{person === -1 ? '任务清单' : bots[person][0]}</h2>
            <span>{list.length}</span>
            {person !== -1 && (
              <button onClick={() => select(-1)} aria-label="全部机器人">
                <X />
              </button>
            )}
          </div>
          <div className="notes">
            {list.map((t) => (
              <button key={t.id} onClick={() => pick(t, list)}>
                <div>
                  <Face index={t.bot} pixel />
                  <b>{bots[t.bot][0]}</b>
                  <State n={t.state} mini />
                </div>
                <h4>{t.title}</h4>
                <small>
                  {projects[t.project]}　·　{clock(lastReport(t))}
                </small>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}

const maps = [
  [7, 0, 3],
  [8, 1, 5],
  [10, 9, 4],
  [11, 2, 6],
]
export function Graph({ pick }: ViewProps) {
  const [project, change] = useState(0)
  const [index, set] = useState(1)
  const [zoom, scale] = useState(1)
  const list = maps[project].map((i) => tasks[i])
  const active = list[index]
  const fork = project !== 2
  const places = fork
    ? [
        [50, 35],
        [26, 73],
        [74, 73],
      ]
    : [
        [50, 28],
        [50, 55],
        [50, 82],
      ]
  return (
    <div className="graph">
      <header>
        <Logo />
        <span className="crumb">/</span>
        <span>项目协作</span>
        <div className="space" />
        <span className="tag">
          <GitBranch />
          演示派单关系
        </span>
      </header>
      <div className="gBody">
        <div className="gMain">
          <nav>
            {projects.map((p, i) => (
              <button
                key={i}
                aria-pressed={i === project}
                onClick={() => {
                  change(i)
                  set(1)
                  scale(1)
                }}
              >
                {p}
              </button>
            ))}
          </nav>
          <div className="graphArt">
            <div className="drawing" style={{ transform: 'scale(' + zoom + ')' }}>
              <svg width="100%" height="100%" viewBox="0 0 1000 700" preserveAspectRatio="none" aria-hidden>
                <path
                  d={
                    fork
                      ? 'M500 65 V245 M500 245 V355 Q500 379 475 379 H285 Q260 379 260 405 V511 M500 245 V355 Q500 379 525 379 H715 Q740 379 740 405 V511'
                      : 'M500 65 V574'
                  }
                  fill="none"
                  stroke="#a5b4cf"
                  strokeWidth="1.7"
                  vectorEffect="non-scaling-stroke"
                />
                {fork && index !== 0 && (
                  <path
                    d={
                      index === 2
                        ? 'M500 245 V355 Q500 379 525 379 H715 Q740 379 740 405 V511'
                        : 'M500 245 V355 Q500 379 475 379 H285 Q260 379 260 405 V511'
                    }
                    stroke="#5e78c5"
                    strokeWidth="2.5"
                    strokeDasharray="5 4"
                    fill="none"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
              </svg>
              <div className="rootNode">
                <TreeStructure weight="fill" />
                {projects[project]}
              </div>
              {list.map((t, i) => (
                <button
                  key={t.id}
                  className={'node st' + t.state}
                  onClick={(e) => {
                    set(i)
                    if (e.currentTarget.closest('.ui')!.clientWidth < 800) pick(t, list)
                  }}
                  aria-pressed={i === index}
                  style={{ left: places[i][0] + '%', top: places[i][1] + '%' }}
                >
                  <div>
                    <Face index={t.bot} />
                    {bots[t.bot][0]}
                    <State n={t.state} mini />
                  </div>
                  <b>{t.title}</b>
                  <small>
                    <Desktop />
                    {machines[t.machine]}
                    <time>{clock(lastReport(t))}</time>
                  </small>
                </button>
              ))}
            </div>
            <div className="zoom">
              <button aria-label="缩小" disabled={zoom < 0.86} onClick={() => scale(zoom - 0.1)}>
                <Minus />
              </button>
              <button aria-label="还原" onClick={() => scale(1)}>
                {Math.round(zoom * 100)}%
              </button>
              <button aria-label="放大" disabled={zoom > 1.05} onClick={() => scale(zoom + 0.1)}>
                <Plus />
              </button>
            </div>
            <span className="mapNote">3 条会话 · {fork ? '并行处理' : '依次交接'}</span>
          </div>
        </div>
        <Reading list={list} t={active} choose={(t) => set(list.indexOf(t))} />
      </div>
    </div>
  )
}
