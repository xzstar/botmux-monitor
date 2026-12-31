import { useEffect, useRef, useState } from 'react'
import { TreeStructure, Plus, Minus, FolderSimple, ChatCircleDots } from '@phosphor-icons/react'
import { Avatar } from './art'
import { Badge } from './Detail'
import { age, fullTime, preview, scope, type Session } from './data'
import { grouped, Empty, chatKey, Select, threadKey, useReader, type View } from './Shared'

function branch(s: Session) {
  return threadKey(s) || (s.scope === 'chat' ? 'main' : s.id)
}
export function Graph({ v }: { v: View }) {
  const [group, setGroup] = useState('')
  const chats = grouped(v.rows, chatKey).sort((a, b) => b.rows.length - a.rows.length)
  const chat = chats.find((c) => c.id === group) || chats[0]
  if (!chat) return <Empty />
  return (
    <div className="graph">
      <div className="graphbar">
        <div className="tabs">
          {chats.slice(0, 4).map((c) => (
            <button key={c.id} title={c.name} aria-pressed={chat.id === c.id} onClick={() => setGroup(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
        <Select
          label="选择会话分组"
          icon={<FolderSimple />}
          value={chat.id}
          set={setGroup}
          options={chats.map((c) => [c.id, c.name + ' · ' + c.rows.length])}
        />
      </div>
      <GroupMap key={chat.id} name={chat.name} rows={chat.rows} v={v} />
    </div>
  )
}

function GroupMap({ v, rows, name }: { v: View; rows: Session[]; name: string }) {
  const [zoom, setZoom] = useState(1)
  const branches = grouped(rows, branch)
  const { reader, open, selected } = useReader(
    v,
    branches.flatMap((b) => b.rows),
    true,
  )
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current
      ?.querySelector('.node[aria-pressed=true]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected?.id, zoom])
  return (
    <>
      <section className="canvas">
        <div className="canvashead">
          <span>连线表示群聊与话题归属</span>
          <div className="views">
            <button
              className="icon"
              disabled={zoom <= 0.6}
              onClick={() => setZoom(+(zoom - 0.1).toFixed(1))}
              aria-label="缩小"
            >
              <Minus />
            </button>
            <button onClick={() => setZoom(1)} title="恢复原始大小">
              {Math.round(100 * zoom)}%
            </button>
            <button
              className="icon"
              disabled={zoom >= 1.5}
              onClick={() => setZoom(+(zoom + 0.1).toFixed(1))}
              aria-label="放大"
            >
              <Plus />
            </button>
          </div>
        </div>
        <div className="pan" ref={ref}>
          <div className="map" style={{ zoom }}>
            <h2>
              <TreeStructure size={19} />
              <span className="ell">{name}</span>
            </h2>
            <div className="branches">
              {branches.map((b) => (
                <div className="branch" key={b.id}>
                  <div className="limb">
                    <ChatCircleDots size={16} />
                    {threadKey(b.first) ? '话题 · ' + b.first.threadId.slice(-6) : scope(b.first)}{' '}
                    <small>{b.rows.length}</small>
                  </div>
                  <div className="members">
                    {b.rows.map((s) => (
                      <button
                        className="node"
                        key={s.id}
                        onClick={() => open(s)}
                        aria-pressed={selected?.id === s.id}
                      >
                        <span className="line">
                          <Avatar cli={s.cli} />
                          <b className="ell">{s.bot}</b>
                          <Badge kind={v.kind(s)} />
                        </span>
                        <span className="description">{preview(s)}</span>
                        <small className="line">
                          <span className="ell">{v.machine(s).name}</span>
                          <time title={fullTime(s.activity)}>{age(s.activity)}</time>
                        </small>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      {reader}
    </>
  )
}
