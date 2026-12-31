import { existsSync, readFileSync } from 'node:fs'
import { lookup } from 'node:dns/promises'
import { isIPv4 } from 'node:net'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createParser } from 'eventsource-parser'
import { normalize, observe } from './collect.mjs'

const zone = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Shanghai',
  hour: '2-digit',
  hourCycle: 'h23',
})
export function platformInterval(now) {
  const hour = Number(zone.format(now))
  return hour >= 10 && hour < 22 ? 60_000 : 900_000
}

export function machineConfigs(dir) {
  const file = join(dir, 'machines.json')
  const portFile = join(process.env.BOTMUX_HOME || join(homedir(), '.botmux'), '.dashboard-port')
  const port =
    process.env.BOTMUX_DASHBOARD_PORT ||
    (existsSync(portFile) && readFileSync(portFile, 'utf8').trim()) ||
    '7891'
  const local = {
    id: 'local',
    name: '本机',
    url: 'http://127.0.0.1:' + port,
  }
  const configs = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [{ id: 'local' }]
  if (!Array.isArray(configs) || !configs.length) throw Error('机器配置为空')
  const ids = new Set()
  return configs.map((config) => {
    if (!/^[\w-]{1,64}$/.test(config.id || '') || ids.has(config.id)) throw Error('请检查机器 ID')
    ids.add(config.id)
    const m = config.id === 'local' ? { ...local, ...config } : { ...config }
    if (!m.name || (!m.url && !m.platform)) throw Error('缺少机器名或连接地址')
    if (m.lanReadOnly !== undefined && typeof m.lanReadOnly !== 'boolean') throw Error('局域网选项无效')
    if (m.lanReadOnly && (m.id === 'local' || m.tokenEnv || !m.url))
      throw Error('局域网只读连接必须是无凭据的远端 Dashboard')
    for (const target of [m, m.platform].filter((t) => t?.url)) {
      const endpoint = target.url
      const u = new URL(endpoint)
      const lan = target === m && m.lanReadOnly
      const allowed = lan
        ? u.protocol === 'http:' && /^[a-z0-9][a-z0-9-]{0,62}\.local$/i.test(u.hostname)
        : u.protocol === 'https:' ||
          (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname))
      if (!allowed || u.username || u.password || u.search || u.hash || u.pathname !== '/')
        throw Error('请检查机器地址协议、局域网只读选项和凭据')
    }
    if (
      m.platform &&
      (!m.platform.url || !/^[\w-]+$/.test(m.platform.machineId || '') || !m.platform.tokenEnv)
    )
      throw Error('平台配置不完整')
    m.local = m.id === 'local' && m.url === local.url
    return m
  })
}

// Resolve once per connection so that a DHCP address change is picked up on
// reconnect. Fetch the checked IP directly, with no second name lookup.
export async function lanEndpoint(url, resolve = lookup) {
  const endpoint = new URL(url)
  const { address } = await resolve(endpoint.hostname, { family: 4 })
  if (!isIPv4(address) || !/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(address))
    throw Error('notPrivateAddress')
  endpoint.hostname = address
  return endpoint
}

function auth(env, platform) {
  if (!env) return {}
  const token = process.env[env]
  if (!token || /[;\s]/.test(token)) throw Error('missingToken')
  return platform ? { Authorization: 'Bearer ' + token } : { Cookie: 'botmux_dashboard_token=' + token }
}

async function request(config, path, platform, signal) {
  const target = platform ? config.platform : config
  const lan = !platform && config.lanReadOnly
  if (lan && !['/api/sessions?include=taskStatus', '/events'].includes(path)) throw Error('readOnly')
  const base = lan ? await lanEndpoint(target.url) : target.url
  const res = await fetch(new URL(path, base), {
    headers: lan ? {} : auth(target.tokenEnv, platform),
    signal,
    redirect: 'error',
  })
  if (!res.ok) {
    await res.body?.cancel()
    throw Error('HTTP ' + res.status)
  }
  return res
}

function message(error) {
  if (error.message === 'notPrivateAddress') return '设备未解析到局域网私有 IPv4 地址'
  if (error.message === 'missingToken') return '未配置访问凭据'
  if (/^HTTP \d{3}$/.test(error.message)) return error.message
  if (error.name === 'TimeoutError') return '请求超时'
  if (
    error instanceof SyntaxError ||
    ['invalidSession', 'duplicateSession', 'invalidSnapshot'].includes(error.message)
  )
    return '快照格式异常'
  return '无法连接'
}

export class Machine {
  constructor(config, store, publish) {
    this.config = config
    this.store = store
    this.publish = publish
    const { rows, success } = store.load(config.id)
    this.rows = rows
    this.info = {
      id: config.id,
      name: config.name,
      success,
      mode: 'connecting',
      live: false,
      error: '',
      summaries: false,
    }
    this.nextPlatform = 0
    this.lastTry = 0
    this.closed = false
  }

  start() {
    if (this.config.url) this.listen()
    return this.refresh(true)
  }

  // Consume hints only. A patch is not a complete row, and may omit taskStatus.
  async listen() {
    if (this.closed) return
    const controller = new AbortController()
    this.stream = controller
    let timer
    const watch = (ms) => {
      clearTimeout(timer)
      timer = setTimeout(() => controller.abort(), ms)
    }
    try {
      watch(8000)
      const res = await request(this.config, '/events', false, controller.signal)
      if (!res.headers.get('content-type')?.startsWith('text/event-stream')) throw Error('notSSE')
      this.info.live = true
      this.publish(this)
      this.hint()
      const parser = createParser({
        onEvent: ({ event }) => {
          if (!event || event.startsWith('session.') || event.startsWith('bot.') || event === 'bots.roster')
            this.hint()
        },
      })
      watch(90000)
      for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
        watch(90000)
        parser.feed(chunk)
      }
    } catch {
      /* Keep polling when SSE is unavailable. */
    } finally {
      controller.abort()
      clearTimeout(timer)
      if (!this.closed) {
        this.info.live = false
        this.publish(this)
        this.reconnect = setTimeout(() => this.listen(), 15000)
      }
    }
  }

  hint() {
    if (this.scheduled || this.closed) return
    this.scheduled = setTimeout(
      () => {
        this.scheduled = null
        if (this.running) this.hint()
        else this.refresh()
      },
      Math.max(400, this.lastTry + 2500 - Date.now()),
    )
  }

  refresh(force = false) {
    if (this.closed || this.running) return this.running
    clearTimeout(this.poll)
    this.lastTry = Date.now()
    this.running = this.collect(force)
      .catch(() => {
        this.info.mode = 'offline'
        this.info.error = '本地存储失败'
        this.publish(this)
      })
      .finally(() => {
        this.running = null
        if (this.closed) return
        let delay = this.info.mode === 'direct' ? (this.info.live ? 30000 : 12000) : 60000
        if (!this.config.url) delay = Math.max(1000, this.nextPlatform - Date.now())
        this.poll = setTimeout(() => this.refresh(), delay)
      })
    return this.running
  }

  async collect(force) {
    const m = this.config
    let rows,
      error = '',
      summaries = false
    if (m.url) {
      try {
        const res = await request(m, '/api/sessions?include=taskStatus', false, AbortSignal.timeout(7000))
        const payload = await res.json()
        const tasks = m.local ? await observe().catch(() => null) : null
        summaries = !!tasks
        rows = normalize(m.id, payload, tasks || new Map(), this.rows)
      } catch (e) {
        error = '直连' + message(e)
      }
    }
    let mode = 'direct'
    if (!rows && m.platform) {
      if (!force && Date.now() < this.nextPlatform) return
      this.nextPlatform = Date.now() + platformInterval(Date.now())
      try {
        const path = '/api/machines/' + m.platform.machineId + '/sessions'
        const res = await request(m, path, true, AbortSignal.timeout(9000))
        rows = normalize(m.id, await res.json(), new Map(), this.rows)
        mode = 'platform'
      } catch (e) {
        error = [error, '平台' + message(e)].filter(Boolean).join(' · ')
      }
    } else if (rows) this.nextPlatform = 0

    if (this.closed) return
    if (!rows) {
      Object.assign(this.info, { mode: 'offline', error, summaries: false })
      this.publish(this)
      return
    }
    const success = Date.now()
    const delta = this.store.save(m.id, this.rows, rows, success)
    this.rows = rows
    Object.assign(this.info, { mode, success, error, summaries })
    this.publish(this, delta)
  }

  stop() {
    this.closed = true
    for (const timer of [this.poll, this.reconnect, this.scheduled]) clearTimeout(timer)
    this.stream?.abort()
  }
}
