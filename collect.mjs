import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const ms = (value) => (Number.isSafeInteger(value) && value > 0 ? value : 0)
const clean = (value, limit = 256) =>
  typeof value === 'string'
    ? value
        .trim()
        .slice(0, limit)
        .replace(/([?&](?:t|token|access_token|key|secret)=)[^\s&#]+/gi, '$1•••')
        .replace(/(Bearer\s+|(?:api[_-]?key|password|secret|token)\s*[:=]\s*)\S+/gi, '$1•••')
    : ''

// The dashboard can omit summaries in public read-only mode. Local IPC supplies
// these without opening any terminals or using a dashboard administrator token.
export async function observe() {
  const { stdout } = await exec(process.env.BOTMUX_BIN || 'botmux', ['observe', '--include-task'], {
    timeout: 5000,
    maxBuffer: 16 * 1024 * 1024,
  })
  const { daemons } = JSON.parse(stdout)
  const tasks = new Map()
  for (const daemon of daemons) {
    if (daemon.probe?.status !== 'ok') continue
    for (const s of daemon.sessions) {
      if (s.probe?.status === 'ok' && s.task) tasks.set(identity(s.identity), s.task)
    }
  }
  return tasks
}

function identity(s) {
  if (
    !s ||
    typeof s.larkAppId !== 'string' ||
    !s.larkAppId ||
    typeof s.sessionId !== 'string' ||
    !s.sessionId
  )
    throw new Error('invalidSession')
  return [s.larkAppId, s.sessionId].map(encodeURIComponent).join('/')
}

function taskOf(row, ipc) {
  const status = row.status
  if (status === 'closed') return { kind: 'closed', at: row.closedAt }
  if (row.restoreFailed) return { kind: 'needs_you', reason: 'restore_failed' }
  if (row.taskStatus?.kind) {
    const task = row.taskStatus
    // Two reads can straddle a turn change. Only enrich the identical result.
    if (
      task.kind === 'delivered' &&
      !task.summary &&
      ipc?.kind === task.kind &&
      task.at &&
      ipc.at === task.at
    )
      return { ...task, summary: ipc.summary }
    return task
  }
  if (ipc?.kind) return ipc
  // Platform proxies can return the basic session schema. Keep weak signals
  // such as "waiting for input" separate from explicit requests for help.
  if (row.permissionPromptActive || row.tuiPromptActive) return { kind: 'needs_you', reason: 'tui_prompt' }
  if (row.pendingRepo) return { kind: 'needs_you', reason: 'pending_repo' }
  if (row.attention?.reason) return { kind: 'needs_you', reason: 'attention', detail: row.attention.reason }
  if (['limited', 'stalled', 'interrupted'].includes(status)) return { kind: 'needs_you', reason: status }
  if (['starting', 'working', 'analyzing', 'active'].includes(status) && !row.backgroundOnly)
    return { kind: 'working', since: row.busySinceAt }
  if (row.lastTurn?.outcome === 'delivered' && row.lastTurn.at >= (row.lastMessageAt || 0))
    return { kind: 'delivered', at: row.lastTurn.at, summary: row.lastTurn.summary }
  if (row.openTodos?.remaining > 0) return { kind: 'unfinished', remaining: row.openTodos.remaining }
  return { kind: ['idle', 'dormant', 'waiting'].includes(status) ? 'idle' : 'unknown' }
}

function feishuLink(row, thread) {
  const value = thread ? row.feishuThreadLink : row.feishuChatLink
  if (!value) return ''
  try {
    const url = new URL(value)
    if (url.origin !== 'https://applink.feishu.cn' || url.username || url.password) return ''
    if (url.pathname !== (thread ? '/client/thread/open' : '/client/chat/open')) return ''
    const chatId = url.searchParams.get('open_chat_id') || url.searchParams.get('openChatId')
    const threadId = url.searchParams.get('open_thread_id')
    if (!chatId || chatId !== row.chatId || (thread && (!threadId || threadId !== row.threadId))) return ''
    const query = thread
      ? {
          open_chat_id: chatId,
          open_thread_id: threadId,
          openchatid: chatId,
          openthreadid: threadId,
          thread_position: '-1',
        }
      : { openChatId: chatId }
    return url.origin + url.pathname + '?' + new URLSearchParams(query)
  } catch {
    return ''
  }
}

export function normalize(machine, payload, tasks = new Map(), previous = new Map()) {
  const rows = Array.isArray(payload) ? payload : payload?.sessions
  if (!Array.isArray(rows)) throw new Error('invalidSnapshot')
  const result = new Map()
  for (const row of rows) {
    const key = identity(row)
    const id = machine + '/' + key
    if (result.has(id)) throw new Error('duplicateSession')
    const old = previous.get(id)
    const task = taskOf(row, tasks.get(key))
    const sameChat = !row.chatId || row.chatId === old?.chatId
    const last = sameChat ? old : undefined
    const scope = row.scope || (row.threadId ? 'thread' : last?.scope) || 'unknown'
    const thread = scope === 'thread'
    const sameTarget = scope === last?.scope && (!row.threadId || row.threadId === last?.threadId)
    const chatId = clean(row.chatId) || last?.chatId || ''
    const threadId = thread ? clean(row.threadId) || last?.threadId || '' : ''
    let kind = clean(task.kind)
    if (kind === 'idle' && row.status === 'dormant') kind = 'dormant'
    if (kind === 'idle' && row.queued) kind = 'queued'
    const at = ms(task.at) || ms(task.since)
    const sameResult = at && at === old?.at && kind === old.kind
    const summary = clean(task.summary, 4000) || (sameResult ? old.summary : '')
    result.set(id, {
      id,
      machine,
      sessionId: row.sessionId,
      larkAppId: row.larkAppId,
      bot: clean(row.botName) || old?.bot || row.larkAppId,
      cli: clean(row.cliId) || old?.cli || '',
      chatId,
      threadId,
      scope,
      chatType: clean(row.chatType) || last?.chatType || 'unknown',
      rootMessageId: clean(row.rootMessageId) || (sameTarget ? last.rootMessageId : ''),
      link:
        scope === 'unknown'
          ? ''
          : feishuLink({ ...row, chatId, threadId }, thread) || (sameTarget ? last.link : ''),
      name: clean(row.chatDisplayName) || last?.name || '',
      title: clean(row.title, 1500) || old?.title || '',
      repo: clean(row.repoName),
      rawStatus: clean(row.status),
      kind,
      reason: clean(task.reason),
      detail: clean(task.detail, 2000),
      remaining: ms(task.remaining),
      background: ms(task.background),
      queue: ms(row.queueState?.pendingCount),
      summary,
      at,
      started: ms(row.spawnedAt),
      activity: Math.max(ms(row.lastActivityAt), ms(row.lastMessageAt), at, ms(row.spawnedAt)),
      lastTurnStart: kind === 'delivered' && row.lastTurn?.at === at ? ms(row.lastTurn.startedAt) : 0,
      inferred: !row.taskStatus?.kind && !tasks.has(key),
    })
  }
  return result
}

// Fetch project state only for a currently selected local coordinator, not
// every bot on every poll. Project cards and session statuses are independent.
export function projectFields(data, s) {
  const p = data?.project ?? data?.state ?? data
  if (!p || p.chatId !== s.chatId || p.larkAppId !== s.larkAppId || p.coordinatorSessionId !== s.sessionId)
    return null
  const percent = (n) => (typeof n === 'number' && n >= 0 && n <= 100 ? n : null)
  const text = (value) => clean(value, 1200)
  const items = (value) => (Array.isArray(value) ? value.slice(0, 200) : [])
  return {
    title: text(p.title),
    status: clean(p.status),
    goal: text(p.goal),
    phase: text(p.phase),
    focus: text(p.focus),
    remaining: text(p.remaining),
    next: text(p.nextMilestone),
    progress: percent(p.manualProgress),
    blockers: items(p.blockers).map(text).filter(Boolean),
    tasks: items(p.workstreams).map((w) => ({
      title: text(w.title),
      status: clean(w.status),
      progress: percent(w.progress),
      remaining: text(w.remaining),
      report: text(w.lastReport),
      blocker: text(w.blocker),
      owners: items(w.owners).map(text).filter(Boolean),
    })),
  }
}

const cache = new Map()
export async function readProject(s) {
  if (
    !s ||
    s.kind === 'closed' ||
    s.scope !== 'chat' ||
    s.chatType !== 'group' ||
    !s.chatId.startsWith('oc_') ||
    !/^[a-zA-Z0-9_-]+$/.test(s.sessionId)
  )
    return null
  const now = Date.now()
  for (const [key, item] of cache) if (item.until <= now) cache.delete(key)
  const key = JSON.stringify([s.id, s.chatId, s.kind, s.at])
  if (!cache.has(key)) {
    const pending = exec(
      process.env.BOTMUX_BIN || 'botmux',
      ['project', 'status', '--session-id', s.sessionId, '--json'],
      { timeout: 5000, maxBuffer: 2048 * 1024 },
    )
      .then(({ stdout }) => projectFields(JSON.parse(stdout), s))
      .catch((e) => {
        if (/project_not_found|project_mode_disabled|project_coordinator_required/.test(e.stderr)) return null
        throw e
      })
    cache.set(key, { until: now + 15000, pending })
  }
  return cache.get(key).pending
}
