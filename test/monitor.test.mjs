import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { normalize } from '../collect.mjs'
import { Machine, machineConfigs, platformInterval, lanEndpoint } from '../sync.mjs'
import { Store } from '../monitor.mjs'

const base = {
  sessionId: 's',
  larkAppId: 'app',
  botName: 'Bee',
  chatType: 'group',
  status: 'idle',
  chatId: 'oc_a',
  scope: 'chat',
  lastMessageAt: 10,
}
const row = (patch = {}, tasks) => [...normalize('a', [{ ...base, ...patch }], tasks).values()][0]

test('use taskStatus, not a live process or an ordinary input wait, to classify work', () => {
  assert.equal(row({ status: 'idle', waiting: 'user' }).kind, 'idle')
  assert.equal(row({ status: 'dormant' }).kind, 'dormant')
  assert.equal(row({ status: 'limited' }).kind, 'needs_you')
  assert.equal(row({ status: 'active', permissionPromptActive: true }).reason, 'tui_prompt')
  assert.equal(row({ status: 'closed', taskStatus: { kind: 'working' } }).kind, 'closed')
  assert.equal(row({ status: 'starting' }).kind, 'working')
  assert.equal(row({ status: 'active', taskStatus: { kind: 'delivered', at: 13 } }).kind, 'delivered')
  assert.equal(row({ status: 'other' }).kind, 'unknown')
  assert.equal(row({ taskStatus: { kind: 'unfinished', remaining: 5 } }).remaining, 5)
  assert.equal(row({ status: 'idle', lastTurn: { outcome: 'delivered', at: 2 } }).kind, 'idle')
})

test('do not merge sessions by title or bot and never borrow a different turn summary', () => {
  const task = { kind: 'delivered', at: 22 }
  const ipc = new Map([['app/s', { ...task, summary: 'done' }]])
  const a = { ...base, taskStatus: task }
  const all = normalize('one', { sessions: [a, { ...a, larkAppId: 'app2' }, { ...a, sessionId: 's2' }] }, ipc)
  assert.equal(all.size, 3)
  assert.deepEqual(
    [...all.values()].map((s) => s.summary),
    ['done', '', ''],
  )
  assert.ok(!normalize('two', [a]).has([...all.keys()][0]))
  assert.equal(row({ taskStatus: { ...task, at: 25 } }, ipc).summary, '')
  assert.equal(row({ taskStatus: { kind: 'working' } }, ipc).summary, '')
  assert.equal(normalize('one', [a], undefined, all).get('one/app/s').summary, 'done')
})

test('a missing thread field preserves a known target, never falls back to the main chat', () => {
  const thread = {
    ...base,
    scope: 'thread',
    threadId: 'omt_a',
    rootMessageId: 'om_a',
    feishuThreadLink:
      'https://applink.feishu.cn/client/thread/open?open_chat_id=oc_a&open_thread_id=omt_a&t=secret',
  }
  const first = normalize('a', [thread])
  const next = normalize('a', [{ ...base, scope: undefined }], new Map(), first).get('a/app/s')
  assert.equal(next.scope, 'thread')
  assert.equal(next.threadId, 'omt_a')
  assert.equal(next.rootMessageId, 'om_a')
  assert.match(next.link, /thread\/open/)
  assert.doesNotMatch(next.link, /secret/)
  const changed = normalize('a', [{ ...base, scope: undefined, chatId: 'oc_b' }], new Map(), first).get(
    'a/app/s',
  )
  assert.equal(changed.link, '')
  assert.equal(changed.scope, 'unknown')
  const chat = 'https://applink.feishu.cn/client/chat/open?openChatId=oc_a'
  assert.equal(row({ scope: 'thread', feishuChatLink: chat }).link, '')
  assert.equal(row({ feishuChatLink: chat.replace('applink.feishu.cn', 'invalid.example') }).link, '')
  assert.equal(row({ feishuChatLink: chat }).link, chat)
  assert.equal(row({ feishuChatLink: chat.replace('oc_a', 'oc_b') }).link, '')
  assert.doesNotMatch(
    JSON.stringify(row({ workingDir: 'PRIVATE', token: 'PRIVATE', title: 'Bearer PRIVATE' })),
    /PRIVATE/,
  )
})

test('SQLite deduplicates snapshots, paginates changes, keeps missing rows distinct from closed', (t) => {
  const store = new Store(':memory:')
  t.after(() => store.close())
  const initial = normalize('a', [base])
  store.save('a', new Map(), initial, 1)
  const { rows } = store.load('a')
  assert.deepEqual(store.save('a', rows, initial, 2), { upsert: [], remove: [] })
  let previous = rows
  for (let at = 11; at < 44; at++) {
    const result = normalize('a', [{ ...base, taskStatus: { kind: 'delivered', at, summary: 'v' + at } }])
    store.save('a', previous, result, at + 1)
    previous = result
  }
  const page = store.history('a/app/s')
  assert.equal(page.items.length, 30)
  assert.equal(page.items[0].summary, 'v43')
  assert.equal(store.history('a/app/s', page.next).items.length, 4)
  const closed = normalize('a', [{ ...base, status: 'closed', sessionId: 'old' }])
  assert.deepEqual(store.save('a', previous, closed, 50).remove, ['a/app/s'])
  assert.deepEqual(
    store
      .archived(['a'])
      .map((s) => s.missing)
      .sort(),
    [false, true],
  )
  assert.equal(store.archived(['b']).length, 0)
})

test('platform schedule honors Shanghai clock even under UTC', () => {
  for (const [utc, seconds] of [
    ['01:59', 900],
    ['02:00', 60],
    ['13:59', 60],
    ['14:00', 900],
  ]) {
    assert.equal(platformInterval(Date.parse('2024-01-01T' + utc + ':00Z')), seconds * 1000)
  }
})
test('the local display name is generic unless the user sets an alias', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'botmux-display-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  assert.equal(machineConfigs(dir)[0].name, '本机')
  writeFileSync(join(dir, 'machines.json'), JSON.stringify([{ id: 'local', name: 'Atlas' }]))
  assert.equal(machineConfigs(dir)[0].name, 'Atlas')
})

test('reject duplicate IDs, credentials in URLs and plain HTTP outside loopback', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'botmux-test-'))
  t.after(() => rmSync(dir, { recursive: true }))
  for (const url of ['http://example.org', 'https://example.org/?t=x', 'https://user@example.org']) {
    writeFileSync(join(dir, 'machines.json'), JSON.stringify([{ id: 'r', name: 'r', url }]))
    assert.throws(() => machineConfigs(dir))
  }
  writeFileSync(join(dir, 'machines.json'), '[{"id":"local"},{"id":"local"}]')
  assert.throws(() => machineConfigs(dir))
})

test('LAN access requires explicit opt-in, a .local host, a private IPv4 address and no credentials', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'monitor-lan-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const base = { id: 'node-b', name: 'node-b', url: 'http://test-node-b.local:7891', lanReadOnly: true }
  function parse(config) {
    writeFileSync(join(dir, 'machines.json'), JSON.stringify([{ ...base, ...config }]))
    return machineConfigs(dir)[0]
  }
  const remote = parse({})
  assert.equal(remote.local, false)
  for (const change of [
    { lanReadOnly: false },
    { tokenEnv: 'SECRET' },
    { id: 'local' },
    { url: 'http://example.org' },
    { url: 'http://192.168.1.2' },
    { url: 'http://user:test@node-b.local' },
    { url: 'http://node-b.local/admin' },
    { platform: { url: base.url, tokenEnv: 'TOKEN', machineId: 'node-b' } },
  ])
    assert.throws(() => parse(change))
  for (const address of ['10.0.1.1', '172.16.5.4', '192.168.1.13']) {
    const url = await lanEndpoint(remote.url, async () => ({ address }))
    assert.equal(url.href, 'http://' + address + ':7891/')
  }
  for (const address of ['127.0.0.1', '172.32.1.1', '169.254.169.254', '203.0.113.1', '::1', '192.168.2.999'])
    await assert.rejects(
      lanEndpoint(remote.url, async () => ({ address })),
      /notPrivateAddress/,
    )
})

test('direct → platform → offline → direct retains snapshots without leaking credentials or creating duplicate history', async (t) => {
  let direct = true,
    fallback = true,
    platformReads = 0
  const requests = []
  const http = createServer((req, res) => {
    const api = req.url.startsWith('/api/machines/')
    requests.push([req.method, req.url, req.headers.authorization, req.headers.cookie])
    if (api) platformReads++
    if (api ? !fallback : !direct) {
      res.writeHead(503)
      res.end()
      return
    }
    res.end(JSON.stringify({ sessions: [base] }))
  }).listen(0, '127.0.0.1')
  await once(http, 'listening')
  const url = 'http://127.0.0.1:' + http.address().port
  process.env.MONITOR_TEST_PLATFORM = 'device'
  process.env.MONITOR_TEST_COOKIE = 'dashboard'
  const store = new Store(':memory:')
  const machine = new Machine(
    {
      id: 'a',
      name: 'mac',
      url,
      tokenEnv: 'MONITOR_TEST_COOKIE',
      platform: { url, machineId: 'remote', tokenEnv: 'MONITOR_TEST_PLATFORM' },
    },
    store,
    () => {},
  )
  t.after(() => {
    machine.stop()
    http.close()
    store.close()
    delete process.env.MONITOR_TEST_PLATFORM
    delete process.env.MONITOR_TEST_COOKIE
  })
  await machine.refresh()
  assert.equal(machine.info.mode, 'direct')
  direct = false
  await machine.refresh()
  assert.equal(machine.info.mode, 'platform')
  const previous = machine.info.success
  await machine.refresh()
  assert.equal(platformReads, 1)
  fallback = false
  await machine.refresh(true)
  assert.equal(machine.info.mode, 'offline')
  assert.equal(machine.info.success, previous)
  assert.equal(machine.rows.size, 1)
  direct = true
  await machine.refresh()
  assert.equal(machine.info.mode, 'direct')
  assert.equal(store.history('a/app/s').items.length, 1)
  for (const [method, path, bearer, cookie] of requests) {
    assert.equal(method, 'GET')
    if (path === '/api/machines/remote/sessions') {
      assert.equal(cookie, undefined)
      assert.equal(bearer, 'Bearer device')
    } else {
      assert.equal(path, '/api/sessions?include=taskStatus')
      assert.equal(bearer, undefined)
      assert.equal(cookie, 'botmux_dashboard_token=dashboard')
    }
  }
})

test('only show project progress bound to the coordinator, preserving zero and absent values', async () => {
  const { projectFields } = await import('../collect.mjs')
  const project = {
    chatId: 'oc_a',
    larkAppId: 'app',
    coordinatorSessionId: 's',
    title: 'site',
    manualProgress: 0,
    blockers: ['pending review'],
    workstreams: [
      {
        title: 'review',
        progress: 45,
        owners: ['codex'],
        status: 'in_progress',
        lastReport: 'ok',
        attachment: { secret: 'private' },
      },
    ],
  }
  const result = projectFields({ project }, base)
  assert.equal(result.progress, 0)
  assert.equal(result.tasks[0].progress, 45)
  assert.equal(result.tasks[0].report, 'ok')
  assert.equal(projectFields({ ...project, manualProgress: undefined }, base).progress, null)
  assert.equal(projectFields(project, { ...base, sessionId: 'other' }), null)
  assert.equal(projectFields(project, { ...base, chatId: 'other' }), null)
  assert.doesNotMatch(JSON.stringify(result), /private/)
})

test('worker activity refreshes the card without flooding the timeline, including legacy heartbeats', (t) => {
  const store = new Store(':memory:')
  t.after(() => store.close())
  let previous = new Map()
  for (let n = 1; n <= 50; n++) {
    const rows = normalize('a', [
      { ...base, taskStatus: { kind: 'working', since: 20 }, lastActivityAt: 20 + n },
    ])
    store.save('a', previous, rows, 100 + n)
    previous = rows
  }
  const id = 'a/app/s'
  assert.equal(store.load('a').rows.get(id).activity, 70)
  assert.equal(store.db.prepare('SELECT count(*) AS n FROM changes').get().n, 1)
  const legacy = JSON.parse(store.db.prepare('SELECT data FROM changes').get().data)
  for (let i = 0; i < 45; i++)
    store.addChange.run(id, 151 + i, JSON.stringify({ ...legacy, activity: 71 + i }))
  const done = normalize('a', [{ ...base, taskStatus: { kind: 'delivered', at: 200, summary: 'one' } }])
  store.save('a', previous, done, 203)
  assert.deepEqual(
    store.history(id).items.map((e) => [e.kind, e.seen]),
    [
      ['delivered', 203],
      ['working', 101],
    ],
  )
})

test('activity uses upstream time, preserves measured durations and isolates machines', () => {
  const db = new Store(':memory:')
  let prev = new Map()
  function save(patch, seen) {
    const next = normalize('a', [{ ...base, ...patch }])
    db.save('a', prev, next, seen)
    prev = next
  }
  save({}, 500)
  assert.equal(db.activity(['a'], 400, 600).items.length, 0)
  save({ taskStatus: { kind: 'working', since: 501 }, lastActivityAt: 501 }, 502)
  save({ taskStatus: { kind: 'working', since: 501 }, lastActivityAt: 503 }, 504)
  const turn = { taskStatus: { kind: 'delivered', at: 530 }, lastTurn: { at: 530, startedAt: 501 } }
  save(turn, 531)
  save({ ...turn, taskStatus: { ...turn.taskStatus, summary: '补全摘要' } }, 532)
  save({ taskStatus: { kind: 'working', since: 550 } }, 551)
  assert.equal(db.activity(['b'], 1, 600).items.length, 0)
  const { items, sessions } = db.activity(['a'], 500, 550)
  assert.equal(sessions.length, 1)
  assert.deepEqual(
    items.map((x) => [x.kind, x.stamp, x.lastTurnStart, x.summary]),
    [
      ['delivered', 530, 501, '补全摘要'],
      ['working', 501, 0, ''],
    ],
  )
  db.close()
})
