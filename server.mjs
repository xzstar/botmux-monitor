import { createServer } from 'node:http'
import { mkdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readProject } from './collect.mjs'
import { Store } from './monitor.mjs'
import { machineConfigs, Machine } from './sync.mjs'

process.umask(0o077)
const root = dirname(fileURLToPath(import.meta.url))
const dir = process.env.MONITOR_DATA_DIR || join(root, '.data')
mkdirSync(dir, { recursive: true, mode: 0o700 })
const port = Number(process.env.PORT || 4391)
const hosts = new Set(['127.0.0.1:' + port, 'localhost:' + port])
const staticFiles = {
  '/': ['public/index.html', 'text/html'],
  '/main.js': ['dist/main.js', 'text/javascript'],
  '/main.css': ['dist/main.css', 'text/css'],
  '/bot.svg': ['public/bot.svg', 'image/svg+xml'],
}
const clients = new Set()
const store = new Store(join(dir, 'monitor.sqlite'))
const machines = machineConfigs(dir).map((config) => new Machine(config, store, publish))
const active = (s) => s.kind !== 'closed'
const snapshot = () => ({
  machines: machines.map((m) => m.info),
  sessions: machines.flatMap((m) => [...m.rows.values()].filter(active)),
})
const event = (name, data) => 'event: ' + name + '\ndata: ' + JSON.stringify(data) + '\n\n'
function broadcast(data) {
  for (const client of clients) {
    if (client.writableLength > 2_000_000) client.destroy()
    else client.write(data)
  }
}
function publish(machine, { upsert = [], remove = [] } = {}) {
  const closed = upsert.filter((s) => !active(s)).map((s) => s.id)
  broadcast(
    event('patch', { machine: machine.info, upsert: upsert.filter(active), remove: [...remove, ...closed] }),
  )
}
const heartbeat = setInterval(() => broadcast(': keepalive\n\n'), 15000)
let lastManual = 0
async function handle(req, res) {
  const host = req.headers.host
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
  )
  const json = (data, code = 200) => {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(data))
  }
  const navigation = req.method === 'GET' && req.url === '/' && req.headers['sec-fetch-mode'] === 'navigate'
  if (
    !hosts.has(host) ||
    (req.headers.origin && req.headers.origin !== 'http://' + host) ||
    (!navigation && ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']))
  )
    return json({ error: 'forbidden' }, 403)
  const { pathname, searchParams } = new URL(req.url, 'http://' + host)
  if (pathname === '/api/refresh' && req.method === 'POST' && req.headers['x-monitor'] === 'refresh') {
    if (Date.now() - lastManual > 2500) {
      lastManual = Date.now()
      await Promise.all(machines.map((m) => m.refresh(true)))
    }
    return json(snapshot())
  }
  if (req.method !== 'GET') return json({ error: 'method' }, 405)
  if (Object.hasOwn(staticFiles, pathname)) {
    const [file, type] = staticFiles[pathname]
    const content = readFileSync(join(root, file))
    res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' })
    return res.end(content)
  }
  if (pathname === '/api/health') return json({ service: 'botmux-monitor' })
  if (pathname === '/api/state') return json(snapshot())
  if (pathname === '/api/activity') {
    const from = Number(searchParams.get('from'))
    const to = Number(searchParams.get('to'))
    if (
      !Number.isSafeInteger(from) ||
      !Number.isSafeInteger(to) ||
      from <= 0 ||
      to <= from ||
      to - from > 31 * 86400000
    )
      return json({ error: 'range' }, 400)
    return json(
      store.activity(
        machines.map((m) => m.info.id),
        from,
        to,
      ),
    )
  }
  if (pathname === '/api/archive') return json(store.archived(machines.map((m) => m.info.id)))
  if (pathname === '/api/project') {
    const local = machines.find((m) => m.config.local && m.info.mode === 'direct')
    const session = local?.rows.get(searchParams.get('id'))
    try {
      return json(await readProject(session))
    } catch {
      return json({ error: 'project unavailable' }, 503)
    }
  }
  if (pathname === '/api/history') {
    const id = searchParams.get('id') || ''
    const before = Number(searchParams.get('before') || Number.MAX_SAFE_INTEGER)
    if (!machines.some((m) => id.startsWith(m.info.id + '/')) || !Number.isSafeInteger(before))
      return json({ error: 'history' }, 400)
    return json(store.history(id, before))
  }
  if (pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' })
    res.write(event('snapshot', snapshot()))
    clients.add(res)
    res.on('close', () => clients.delete(res))
    return
  }
  return json({ error: 'not found' }, 404)
}
const server = createServer((req, res) =>
  handle(req, res).catch(() => {
    if (!res.headersSent) res.writeHead(500)
    res.end()
  }),
)
server.listen(port, '127.0.0.1', () => {
  console.log('Botmux Monitor   http://127.0.0.1:' + port + '/')
  for (const m of machines) m.start()
})
function close() {
  clearInterval(heartbeat)
  for (const m of machines) m.stop()
  for (const c of clients) c.end()
  server.close()
  store.close()
}
process.once('SIGTERM', close)
process.once('SIGINT', close)
