// Local, disposable fixtures only. This test never invokes a real bot or IM service.
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const dir = mkdtempSync(join(tmpdir(), 'monitor-ui-'))
const dashboard = createServer()
const host = '127.0.0.1'
let browser, server
const streams = new Set()
const base = {
  chatDisplayName: '联合项目',
  chatId: 'oc_group',
  chatType: 'group',
  scope: 'chat',
  larkAppId: 'cli_a',
  botName: 'Bot Alpha',
  cliId: 'codex',
  sessionId: 'one',
  status: 'idle',
  taskStatus: { kind: 'needs_you', reason: 'pending_repo' },
  title: '第一项工作',
  lastActivityAt: Date.now(),
  feishuChatLink: 'https://applink.feishu.cn/client/chat/open?openChatId=oc_group',
}
const rows = [
  base,
  {
    ...base,
    botName: 'Bot Beta',
    larkAppId: 'cli_b',
    taskStatus: { kind: 'idle' },
    status: 'dormant',
    title: '归档测试',
  },
  {
    ...base,
    chatDisplayName: '另一条任务',
    sessionId: 'two',
    taskStatus: { kind: 'working', since: Date.now() },
  },
  { ...base, sessionId: 'old', chatDisplayName: '已关闭的旧项目', status: 'closed' },
]
let offline = false
dashboard.on('request', (req, res) => {
  if (req.url === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    res.write(': ready\n\n')
    streams.add(res)
    res.on('close', () => streams.delete(res))
    return
  }
  if (offline || req.url !== '/api/sessions?include=taskStatus') {
    res.writeHead(503)
    res.end()
    return
  }
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify({ sessions: rows }))
})
const signal = () => streams.forEach((r) => r.write('event: session.update\ndata: {"body":{"patch":{}}}\n\n'))
try {
  dashboard.listen(0, host)
  await once(dashboard, 'listening')
  const probe = createServer().listen(0, host)
  await once(probe, 'listening')
  const port = probe.address().port
  await new Promise((resolve) => probe.close(resolve))
  const url = 'http://' + host + ':' + port
  const bin = join(dir, 'botmux-fixture')
  writeFileSync(
    bin,
    `#!/bin/sh
if [ "$1" = observe ]; then
  echo '{"daemons":[]}'
elif [ "$1" = project ] && [ "$2" = status ]; then
  echo '{"project":{"coordinatorSessionId":"one","chatId":"oc_group","larkAppId":"cli_a","title":"联调","manualProgress":37,"phase":"复审","workstreams":[{"title":"测试用例","status":"in_progress","progress":45}]}}'
else
  exit 1
fi
`,
    { mode: 0o700 },
  )
  server = spawn(process.execPath, ['server.mjs'], {
    env: {
      ...process.env,
      PORT: String(port),
      BOTMUX_BIN: bin,
      MONITOR_DATA_DIR: dir,
      BOTMUX_DASHBOARD_PORT: String(dashboard.address().port),
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await once(server.stdout, 'data')
  for (let i = 0; i < 50; i++) {
    if ((await (await fetch(url + '/api/state')).json()).sessions.length === 3) break
    await sleep(80)
  }
  assert.equal((await fetch(url + '/api/state', { headers: { Origin: 'https://example.org' } })).status, 403)
  assert.equal((await fetch(url + '/.data/machines.json')).status, 404)
  assert.equal((await fetch(url + '/api/chat/send', { method: 'POST' })).status, 405)
  browser = await chromium.launch()
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 150))
  })
  page.setDefaultTimeout(7500)
  assert.equal((await fetch(url + '/api/activity?from=0&to=100')).status, 400)
  assert.equal((await fetch(url + '/api/activity?from=1&to=3000000000')).status, 400)
  await page.goto(url)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const get = (q) => page.locator(q)
  await get('.letter').first().waitFor()
  assert.equal(await get('.letter').count(), 3)
  await get('.mail .drawer .position').getByText('1 / 3').waitFor()
  await button('下一条').click()
  assert.equal(await get('.mail .position').innerText(), '2 / 3')
  await get('.rail .metrics .needs_you').click()
  assert.equal(await get('.letter').count(), 1)
  await button('状态看板').click()
  const cards = page.locator('.card')
  await page.waitForSelector('.card')
  assert.equal(await cards.count(), 3)
  await button('紧凑').click()
  assert.equal(await get('.description').first().isVisible(), false)
  await button('展开').click()
  assert.equal(await get('.description').first().isVisible(), true)
  for (const width of [1440, 1024, 832, 768, 701, 390, 320]) {
    await page.setViewportSize({ width, height: 820 })
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
      'overflow ' + width,
    )
  }
  await page.setViewportSize({ width: 390, height: 820 })
  await page.locator('.metrics .needs_you').click()
  assert.equal(await cards.count(), 1)
  await page.locator('.card button.cover').first().click()
  await page.getByText(/联调.*37%/).waitFor()
  assert.match(await page.locator('dialog').innerText(), /测试用例.*45%/)
  assert.equal(await page.locator('dialog').evaluate((el) => el.clientWidth), 390)
  assert.match(await page.locator('dialog a').getAttribute('href'), /openChatId=oc_group/)
  base.taskStatus = { kind: 'delivered', summary: '第一轮实测结果', at: Date.now() }
  signal()
  await page.locator('.summary').getByText('第一轮实测结果').waitFor()
  await page.waitForFunction(() => document.querySelectorAll('.step').length === 2)
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({ state: 'hidden' })
  await button('清除筛选').click()
  await page.getByLabel('搜索').fill('实测')
  assert.equal(await cards.count(), 1)
  await button('清空搜索').click()
  await page.getByLabel('机器人', { exact: true }).selectOption('cli_b')
  assert.equal(await cards.count(), 1)
  await button('清除筛选').click()
  await button('列表视图').click()
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.locator('.list .cover').first().click()
  await button('下一条').click()
  assert.match(await page.locator('.position').innerText(), /2 \/ 3/)
  await button('关闭详情').click()
  await button('历史会话').click()
  await page.getByText('已关闭的旧项目', { exact: true }).waitFor()
  assert.equal(await cards.count(), 1)
  await button('设备连接').click()
  await page.getByText(/Dashboard 直连/).waitFor()
  await page.locator('.device button').click()
  await button('卡片视图').click()
  offline = true
  signal()
  await page.locator('.card.offline').first().waitFor()
  assert.equal(await page.locator('.card.offline').count(), 3)
  assert.equal(await get('.carry-layer').count(), 0)
  assert.equal(await page.locator('.metrics .working strong').innerText(), '0')
  offline = false
  signal()
  await page.locator('.card.working').waitFor()
  assert.equal(await page.locator('.card.offline').count(), 0)
  assert.equal(await get('.carry-layer').count(), 0)
  await button('立即刷新').click()
  await button('设备时间线').click()
  await get('button.plotline.delivered').first().waitFor()
  await button('1 小时').click()
  await get('.mac').first().click()
  assert.equal(await get('.mac').first().getAttribute('aria-pressed'), 'true')
  await get('button.plotline.working').first().click()
  await get('dialog').waitFor()
  await page.keyboard.press('Escape')
  await button('工作日报').click()
  await get('.event').first().waitFor()
  await button('前一天').click()
  await get('.digestBody .empty').waitFor()
  await button('后一天').click()
  await button('已回复').click()
  await get('.event').first().getByText('第一轮实测结果').waitFor()
  await get('.event').first().click()
  await get('dialog .summary').getByText('第一轮实测结果').waitFor()
  await button('关闭详情').click()
  await button('像素办公室').click()
  await get('.seat').first().waitFor()
  assert.equal(await get('.seat').count(), 2)
  assert.equal(await get('.seat.working').count(), 1)
  assert.equal(await get('.seat.dormant').count(), 1)
  const frames = (selector) =>
    get(selector).evaluateAll((canvases) => canvases.map((canvas) => canvas.toDataURL()))
  const assertStill = async (selector) => {
    const before = await frames(selector)
    await sleep(350)
    const after = await frames(selector)
    assert.ok(before.length > 0 && before.every((image, i) => image === after[i]), 'expected motion to pause')
  }
  const assertMoving = async (selector) => {
    const before = await frames(selector)
    await page.waitForFunction(
      ({ selector, before }) => {
        const all = document.querySelectorAll(selector)
        return (
          all.length === before.length &&
          all.length > 0 &&
          Array.from(all).every((canvas, i) => canvas.toDataURL() !== before[i])
        )
      },
      { selector, before },
      { timeout: 2800 },
    )
  }
  await assertMoving('.room canvas')
  await button('暂停工位动画').click()
  await assertStill('.room canvas')
  await button('播放工位动画').click()
  await assertMoving('.room canvas')
  await button('动作预览').click()
  await get('.samples').waitFor()
  assert.deepEqual(await get('.samples>div').evaluateAll((els) => els.map((el) => el.className)), [
    'needs_you',
    'working',
    'delivered',
    'idle',
  ])
  await assertMoving('.samples canvas')
  await assertStill('.room canvas')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button('暂停工位动画').waitFor({ state: 'hidden' })
  await sleep(100)
  await assertStill('.samples canvas')
  await button('关闭预览').click()
  await assertStill('.room canvas')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await assertMoving('.room canvas')
  // Changing only the state must repaint a desk even with animation paused.
  await button('暂停工位动画').click()
  let saved = await frames('.room canvas')
  for (const kind of ['needs_you', 'delivered', 'idle']) {
    rows[1].status = 'idle'
    rows[1].taskStatus = kind === 'needs_you' ? { kind, reason: 'pending_repo' } : { kind, at: Date.now() }
    signal()
    await get('.seat.' + kind).waitFor()
    const current = await frames('.room canvas')
    assert.ok(saved[0] !== current[0], 'did not repaint ' + kind)
    saved = current
  }
  await button('播放工位动画').click()
  await get('.seat').first().click()
  assert.equal(await get('.note').count(), 2)
  await button('全员').click()
  assert.equal(await get('.note').count(), 3)
  await get('.note').first().click()
  await button('关闭详情').click()
  await button('协作图').click()
  await get('.node').first().waitFor()
  assert.equal(await get('.node').count(), 3)
  await get('.node').last().click()
  assert.equal(await get('.position').innerText(), '3 / 3')
  await button('放大').click()
  await button('110%').click()
  await page.setViewportSize({ width: 390, height: 840 })
  await get('.node').first().click()
  await button('关闭详情').click()
  rows[0] = { ...base, scope: 'thread', threadId: 't1' }
  rows[1] = { ...rows[1], scope: 'thread', threadId: 't2' }
  rows[2] = { ...rows[2], scope: 'thread', threadId: 't1' }
  signal()
  await page.waitForFunction(() => document.querySelectorAll('.branch').length === 2)
  assert.deepEqual(
    (await get('.branch').evaluateAll((bs) => bs.map((b) => b.querySelectorAll('.node').length))).sort(),
    [1, 2],
  )
  const sizes = []
  for (const [view, selector] of [
    ['任务收件箱', '.letter'],
    ['状态看板', '.card'],
    ['设备时间线', '.chart'],
    ['工作日报', '.digestBody'],
    ['像素办公室', '.room'],
    ['协作图', '.map'],
  ]) {
    await button(view).click()
    await get(selector).first().waitFor()
    for (const width of [320, 390, 768, 960, 1070, 1280, 1440]) {
      await page.setViewportSize({ width, height: 840 })
      const overflow = await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll(
            '.bar,nav,main,.rail,.toolbar,.inhead,.views,.page,.graphbar,.canvashead,.drawer,.ops,.note,.room,.chartscroll,.mac,.event,.card,.sender,.letter',
          ),
        ]
          .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2)
          .map((el) => [el.tagName, el.className, el.clientWidth, el.scrollWidth]),
      )
      if (overflow.length) sizes.push({ view, width, overflow })
    }
  }
  await button('状态看板').click()
  await get('.lane.working .card').waitFor()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  assert.equal(await get('.carrier').count(), 0)
  const initial = await get('.lane.working .card').boundingBox()
  rows[2].taskStatus = { kind: 'delivered', at: Date.now(), summary: '送达新栏' }
  signal()
  await get('.carrier').waitFor({ state: 'attached' })
  const animation = await get('.carrier').evaluate((el) => {
    const motion = el.getAnimations()[0]
    const path = motion.effect.getKeyframes()
    return {
      start: new DOMMatrix(path.at(0).transform).m41,
      end: new DOMMatrix(path.at(-1).transform).m41,
      title: el.querySelector('h2').textContent,
      cli: el.querySelector('article').dataset.cli,
      pixels: el
        .querySelector('.courier canvas')
        .getContext('2d')
        .getImageData(0, 0, 28, 22)
        .data.some((v) => v !== 0),
    }
  })
  assert.equal(animation.title, '另一条任务')
  assert.equal(animation.cli, 'codex')
  assert.ok(animation.pixels)
  assert.ok(Math.abs(animation.start - initial.x - initial.width / 2) < 1)
  const landing = get('.lane.delivered .card').filter({ hasText: '送达新栏' })
  const dest = await landing.boundingBox()
  assert.ok(Math.abs(animation.end - dest.x - dest.width / 2) < 1)
  assert.ok(animation.end > animation.start + 100)
  await get('.carry-layer').waitFor({ state: 'detached' })
  assert.equal(await landing.evaluate((el) => getComputedStyle(el).opacity), '1')
  assert.equal(await cards.count(), 3)
  await button('预览动画').click()
  await get('.carry-demo .courier').waitFor()
  await button('重播').click()
  await get('.carry-demo .courier').waitFor()
  await page.keyboard.press('Escape')
  await get('.carry-demo').waitFor({ state: 'detached' })
  assert.equal(await get('.carry-layer').count(), 0)
  assert.equal(await cards.count(), 3)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  rows[2].taskStatus = { kind: 'working', since: Date.now() }
  signal()
  await get('.lane.working .card').waitFor()
  assert.equal(await get('.carry-layer').count(), 0)
  assert.deepEqual(sizes, [])
  assert.deepEqual(errors, [])
  console.log(
    'Six views, four animated office states, pause, live repaint, SSE card pickup and landing, preview and reduced motion passed: filters, history, daily activity, office, graph, live changes, timeline, filtering, navigation, project, offline/recovery, 320–1440px, access controls',
  )
} finally {
  await browser?.close()
  server?.kill('SIGTERM')
  for (const r of streams) r.end()
  dashboard.close()
  if (server && server.exitCode === null) await Promise.race([once(server, 'exit'), sleep(1500)])
  rmSync(dir, { recursive: true, force: true })
}
