import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  CaretLeft,
  CaretRight,
  ClockCounterClockwise,
  X,
  ArrowSquareOut,
} from '@phosphor-icons/react'
import { Avatar } from './art'
import {
  age,
  display,
  fullTime,
  label,
  online,
  reason,
  request,
  scope,
  type Change,
  type Machine,
  type Session,
} from './data'

export function Badge({ kind }: { kind: string }) {
  return (
    <span className={'badge ' + kind}>
      <i />
      {label(kind)}
    </span>
  )
}
export function Link({ s, compact = false }: { s: Session; compact?: boolean }) {
  const name = '打开飞书' + (s.scope === 'thread' ? '话题' : scope(s))
  return s.link ? (
    <a
      href={s.link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={name}
      title={name}
      className={compact ? 'jump' : 'primary'}
    >
      {compact ? (
        <ArrowUpRight size={17} weight="bold" />
      ) : (
        <>
          {name}
          <ArrowSquareOut size={17} />
        </>
      )}
    </a>
  ) : null
}

type Project = {
  title: string
  status: string
  goal: string
  phase: string
  focus: string
  remaining: string
  next: string
  blockers: string[]
  progress: number | null
  tasks: {
    title: string
    status: string
    progress: number | null
    report: string
    remaining: string
    blocker: string
    owners: string[]
  }[]
}
const phases: Record<string, string> = {
  active: '进行中',
  paused: '已暂停',
  completed: '已完成',
  pending: '待启动',
  in_progress: '执行中',
  blocked: '受阻',
  failed: '失败',
}
function ProjectCard({ s }: { s: Session }) {
  const [project, setProject] = useState<Project | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let stopped = false
    async function read() {
      if (document.hidden) return
      try {
        const data = await request<Project | null>('/api/project?' + new URLSearchParams({ id: s.id }))
        if (!stopped) {
          setProject(data)
          setFailed(false)
        }
      } catch {
        if (!stopped) setFailed(true)
      }
    }
    read()
    const timer = setInterval(read, 30000)
    document.addEventListener('visibilitychange', read)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', read)
    }
  }, [s.id, s.kind, s.at])
  if (failed) return <small>群项目卡暂时无法读取</small>
  if (!project) return null
  const p = project
  return (
    <section className="project">
      <h3>
        {p.title} · {phases[p.status] || p.status} {p.progress !== null && p.progress + '%'}
      </h3>
      <dl>
        {Object.entries({
          目标: p.goal,
          阶段: p.phase,
          当前重点: p.focus,
          阻塞: p.blockers.join('、'),
          剩余工作: p.remaining,
          下一节点: p.next,
        })
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      {p.tasks.map((task, i) => (
        <div className="subtask" key={i}>
          <b>
            {task.title} · {phases[task.status] || task.status}{' '}
            {task.progress !== null && task.progress + '%'}
          </b>
          {task.owners.length > 0 && <p>负责人　{task.owners.join('、')}</p>}
          {task.report && <p>{task.report}</p>}
          {task.blocker && <p className="error">阻塞　{task.blocker}</p>}
          {task.remaining && <p>剩余　{task.remaining}</p>}
        </div>
      ))}
    </section>
  )
}

function Timeline({ s }: { s: Session }) {
  const [events, setEvents] = useState<Change[]>([])
  const [next, setNext] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const seq = useRef(0)
  async function load(before?: number) {
    const ticket = ++seq.current
    setBusy(true)
    const params = new URLSearchParams({ id: s.id })
    if (before) params.set('before', String(before))
    try {
      const page = await request<{ items: Change[]; next: number | null }>('/api/history?' + params)
      if (seq.current !== ticket) return
      setEvents((list) => (before ? [...list, ...page.items] : page.items))
      setNext(page.next)
      setFailed(false)
    } catch {
      if (seq.current === ticket) setFailed(true)
    } finally {
      if (seq.current === ticket) setBusy(false)
    }
  }
  useEffect(() => {
    load()
    return () => {
      seq.current++
    }
  }, [s.id, s.kind, s.at, s.summary, s.reason, s.detail, s.remaining, s.queue, s.background, retry])
  return (
    <section>
      <h3>
        <ClockCounterClockwise size={18} /> 进展记录
      </h3>
      <div className="timeline">
        {events.map((e, i) => (
          <div className={'step ' + e.kind} key={e.seq}>
            <b>
              {label(e.kind)}
              {e.reason ? ' · ' + reason(e) : ''}
            </b>
            <time title={'采集于 ' + fullTime(e.seen)}>
              {e.at ? (e.kind === 'working' ? '开始于 ' : '') + fullTime(e.at) : '采集于 ' + fullTime(e.seen)}
            </time>
            {e.summary && (i !== 0 || e.summary !== s.summary) && <p>{e.summary}</p>}
            {e.detail && e.detail !== reason(e) && <p>{e.detail}</p>}
            {(e.remaining || e.queue || e.background) > 0 && (
              <p>
                剩余 {e.remaining} 项 · 排队 {e.queue} 项 · 后台 {e.background} 项
              </p>
            )}
          </div>
        ))}
        {failed ? (
          <button className="text-btn" onClick={() => setRetry((n) => n + 1)}>
            记录读取失败，重试
          </button>
        ) : next ? (
          <button className="text-btn" disabled={busy} onClick={() => load(next)}>
            更早的记录
          </button>
        ) : null}
      </div>
      <small>从本机首次采集开始记录状态变化。已回复只表示本轮回复已送达，验收结果请在原会话确认。</small>
    </section>
  )
}
type Props = {
  s: Session
  device: Machine
  rows: Session[]
  related: Session[]
  open: (s: Session) => void
  close: () => void
  disconnected: boolean
}
export function Detail(props: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label="会话详情"
      onCancel={props.close}
      onClick={(e) => {
        if (e.target === ref.current) props.close()
      }}
    >
      <Panel {...props} />
    </dialog>
  )
}

export function Panel({
  s,
  device,
  rows,
  related,
  open,
  close,
  disconnected,
  inline,
}: Props & { inline?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const pos = rows.findIndex((r) => r.id === s.id)
  useEffect(() => {
    ref.current?.scrollTo(0, 0)
  }, [s.id])
  const elapsed = s.at - s.lastTurnStart
  return (
    <div className="drawer">
      <div className="drawer-top">
        <strong>会话详情</strong>
        <div className="inline">
          {pos !== -1 && (
            <>
              <span className="position">
                {pos + 1} / {rows.length}
              </span>
              <button
                className="icon"
                aria-label="上一条"
                disabled={pos === 0}
                onClick={() => open(rows[pos - 1])}
              >
                <CaretLeft />
              </button>
              <button
                className="icon"
                aria-label="下一条"
                disabled={pos === rows.length - 1}
                onClick={() => open(rows[pos + 1])}
              >
                <CaretRight />
              </button>
            </>
          )}
          {!inline && (
            <button className="icon close" aria-label="关闭详情" onClick={close}>
              <X />
            </button>
          )}
        </div>
      </div>
      <div className="scroll" ref={ref}>
        <div className="identity">
          <Avatar cli={s.cli} />
          <div>
            <h2>{display(s)}</h2>
            <span>
              {s.bot} · {device.name} · {scope(s)}
            </span>
          </div>
          <Badge kind={s.missing ? 'missing' : s.kind} />
        </div>
        {(!online(device) || disconnected) && (
          <div className="notice">当前显示 {fullTime(device.success)} 的快照</div>
        )}
        {s.kind === 'needs_you' && (
          <div className="callout">
            <b>{reason(s) || '需要你处理'}</b>
            {s.reason === 'limited' && <p>这是 {fullTime(s.activity)} 的记录。请在原会话核对后续回复。</p>}
            {s.detail && reason(s) !== s.detail && <p>{s.detail}</p>}
            {['tui_prompt', 'pending_repo'].includes(s.reason) && <p>请在 Botmux 的终端中确认。</p>}
          </div>
        )}
        {s.machine === 'local' &&
          device.mode === 'direct' &&
          !disconnected &&
          s.chatType === 'group' &&
          s.scope === 'chat' &&
          s.kind !== 'closed' &&
          !s.missing &&
          s.chatId.startsWith('oc_') && <ProjectCard s={s} key={s.id} />}
        {s.summary && (
          <section className="summary">
            <h3>最近回复摘要</h3>
            <p>{s.summary}</p>
          </section>
        )}
        {s.title && s.title !== display(s) && (
          <section>
            <h3>会话标题</h3>
            <p>{s.title}</p>
          </section>
        )}
        <Timeline s={s} key={s.id} />
        <details className="facts" key={'facts-' + s.id}>
          <summary>会话信息 · {age(s.activity)}</summary>
          <dl>
            <dt>最后活动</dt>
            <dd title={fullTime(s.activity)}>
              {fullTime(s.activity)} · {age(s.activity)}
            </dd>
            {s.started > 0 && (
              <>
                <dt>会话建立</dt>
                <dd>{fullTime(s.started)}</dd>
              </>
            )}
            {s.at > 0 && s.kind === 'working' && (
              <>
                <dt>开始执行</dt>
                <dd>{fullTime(s.at)}</dd>
              </>
            )}
            {s.lastTurnStart > 0 && elapsed > 0 && (
              <>
                <dt>本轮用时</dt>
                <dd>{Math.ceil(elapsed / 1000)} 秒</dd>
              </>
            )}
            {s.remaining > 0 && (
              <>
                <dt>剩余待办</dt>
                <dd>{s.remaining} 项</dd>
              </>
            )}
            {s.queue > 0 && (
              <>
                <dt>排队消息</dt>
                <dd>{s.queue} 条</dd>
              </>
            )}
            {s.background > 0 && (
              <>
                <dt>后台任务</dt>
                <dd>{s.background} 项</dd>
              </>
            )}
            <dt>Botmux 状态</dt>
            <dd>
              {s.rawStatus || '未知'} · {s.kind}
              {s.inferred ? '（基础字段推断）' : ''}
            </dd>
            {s.cli && (
              <>
                <dt>客户端</dt>
                <dd>{s.cli}</dd>
              </>
            )}
          </dl>
        </details>
        {related.length > 0 && (
          <section>
            <h3>同一话题的其他会话</h3>
            {related.map((r) => (
              <button className="related" key={r.id} onClick={() => open(r)}>
                <Avatar cli={r.cli} />
                {r.bot}
                <Badge kind={r.kind} />
                <CaretRight />
              </button>
            ))}
          </section>
        )}

        <details key={'id-' + s.id}>
          <summary>会话标识</summary>
          <dl>
            {Object.entries({
              会话: s.sessionId,
              应用: s.larkAppId,
              聊天: s.chatId,
              话题: s.threadId,
              根消息: s.rootMessageId,
            })
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
        </details>
      </div>
      <footer>{s.link ? <Link s={s} /> : <small>未提供有效的飞书{scope(s)}链接</small>}</footer>
    </div>
  )
}
