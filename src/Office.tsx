import { useState } from 'react'
import { SquaresFour, List, X, Pause, Play, Robot } from '@phosphor-icons/react'
import { Avatar } from './art'
import { Room } from './Room'
import { OfficePreview } from './OfficePreview'
import { display, age, label, preview, stage } from './data'
import { Badge } from './Detail'
import {
  grouped,
  Empty,
  botKey,
  useReader,
  shortBot,
  useWide,
  kindGroup,
  type View,
  groups,
  moreGroups,
} from './Shared'

export function Office({ v }: { v: View }) {
  const bots = grouped(v.rows, botKey)
    .map(({ first: s, id, rows }) => {
      const cli = ['codex', 'dsh', 'claude-code', 'pi', 'traex', 'opencode2', 'antigravity'].indexOf(s.cli)
      const kind = v.kind(s)
      return {
        id,
        rows,
        name: shortBot(s),
        label: [s.bot, v.machine(s).name, label(kind), rows.length + ' 条会话'].join(' · '),
        suit: cli < 0 ? 5 : cli,
        kind,
      }
    })
    .sort((a, b) => a.suit - b.suit || a.id.localeCompare(b.id))
  const [id, select] = useState('')
  const [demo, setDemo] = useState(false)
  const [paused, setPaused] = useState(() => localStorage.getItem('office-paused') === 'yes')
  const wide = useWide()
  const person = bots.find((b) => b.id === id)
  const pool = person?.rows || v.rows
  const { reader, open, modal } = useReader(v, pool)
  if (!bots.length) return <Empty>没有可显示的机器人工位</Empty>
  return (
    <div className="office page">
      <section>
        <div className="line heading">
          <h1>
            协作工位 <small>{bots.length} 个机器人</small>
          </h1>
          <div className="office-actions">
            <button className="plain" onClick={() => setDemo(true)}>
              <Robot size={17} />
              动作预览
            </button>
            <button
              className="plain pause"
              aria-label={paused ? '播放工位动画' : '暂停工位动画'}
              title={paused ? '播放工位动画' : '暂停工位动画'}
              onClick={() => {
                localStorage.setItem('office-paused', paused ? 'no' : 'yes')
                setPaused(!paused)
              }}
            >
              {paused ? <Play size={16} weight="fill" /> : <Pause size={16} weight="fill" />}
            </button>
            <button className="plain" aria-pressed={!person} onClick={() => select('')}>
              <SquaresFour size={17} weight="fill" />
              全员
            </button>
          </div>
        </div>
        <div className="roomwrap">
          <Room
            paused={paused || demo || modal}
            columns={wide && bots.length > 6 ? 4 : 3}
            people={bots}
            select={select}
            selected={id}
          />
        </div>
        <div className="totals">
          {[...groups.slice(1), ...moreGroups].map(([k, name], i) => {
            const count = pool.filter((s) => kindGroup(v.kind(s)) === k).length
            return (
              (count > 0 || i < 4) && (
                <span key={k} className={k}>
                  <i />
                  {name} <b>{count}</b>
                </span>
              )
            )
          })}
        </div>
      </section>
      <aside className="notes" key={id}>
        <div className="line">
          <List size={19} />
          <h2 className="ell">
            {person?.rows[0].bot || '任务清单'} <small>{pool.length}</small>
          </h2>
          {person && (
            <button className="icon" aria-label="全部机器人" onClick={() => select('')}>
              <X />
            </button>
          )}
        </div>
        <div>
          {pool.map((s) => (
            <button className="note" key={s.id} onClick={() => open(s)}>
              <span className="line">
                <Avatar cli={s.cli} />
                <span className="ell">{s.bot}</span>
                <Badge kind={v.kind(s)} />
              </span>
              <b className="ell">{display(s)}</b>
              <span className="ell">{(v.kind(s) !== 'offline' && stage(s)) || preview(s)}</span>
              <small>
                {v.machine(s).name} · {age(s.activity)}
              </small>
            </button>
          ))}
        </div>
      </aside>
      {reader}
      {demo && <OfficePreview close={() => setDemo(false)} />}
    </div>
  )
}
