import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch()
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const errors = [],
    requests = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => requests.push(r.url()))
  page.setDefaultTimeout(3000)
  const url = new URL('index.html', import.meta.url).href
  const get = (q) => page.locator(q)
  const go = async (id) => {
    await page.goto(url + '#' + id)
    await get('.screen .ui' + id).waitFor()
  }
  await page.goto(url)
  await get('.openIdea').first().click()
  await get('.uiA .inbox aside').waitFor()
  await get('.inbox aside nav').first().getByText('待处理').click()
  assert.equal(await get('.mail').count(), 3)
  await get('button[aria-label="下一项"]').click()
  assert.match(await get('.reading h2').innerText(), /深色配色/)
  await get('.reading .readTabs button').nth(1).click()
  await get('.siblings button').first().click()
  await get('.messages input').fill('全站回归')
  assert.equal(await get('.mail').count(), 3)
  await go('B')
  await get('.machineSelect select').selectOption('0')
  assert.equal(await get('.paper').count(), 4)
  await get('.density').click()
  await get('.paper').first().click()
  await get('.over .reading').waitFor()
  await page.keyboard.press('Escape')
  await go('C')
  await get('.servers button').nth(1).click()
  assert.equal(await get('.opsRow').count(), 5)
  await get('.opsTitle button').first().click()
  assert.equal(await get('.opsRow').count(), 4)
  await get('.opsRow').first().click()
  await get('.over .reading').waitFor()
  await go('D')
  await get('.edition button').click()
  assert.equal(await get('.feed>button').count(), 3)
  await get('.feed>button').first().click()
  await get('.over .reading').waitFor()
  await go('E')
  await get('.seat').first().click()
  assert.equal(await get('.notes>button').count(), 2)
  await get('.notes>button').last().click()
  await get('.over .reading').waitFor()
  await go('F')
  await get('.gMain>nav button').nth(2).click()
  await get('.node').last().click()
  assert.match(await get('.reading h2').innerText(), /搜索耗时/)
  await get('.zoom button').last().click()
  assert.equal(await get('.zoom button').nth(1).innerText(), '110%')
  await get('.focusNav .toggleSize').click()
  await get('.node').last().click()
  await get('.over .reading').waitFor()
  await page.goto(url + '#A+E')
  await get('.sideBySide').waitFor()
  await get('.seat').nth(1).click()
  await page.getByLabel('右侧方案').selectOption('1')
  await get('.paper').first().click()
  await get('.over .reading').waitFor()
  await page.goto(url + '#refs')
  assert.equal(await get('.library .refLinks a').count(), 18)
  const out = []
  for (const width of [320, 390, 768, 920, 1120, 1440]) {
    await page.setViewportSize({ width, height: 820 })
    for (const id of 'ABCDEF') {
      await go(id)
      const sizes = await page.evaluate(() => {
        const els = [
          document.documentElement,
          ...document.querySelectorAll(
            '.view>div,.readBody,.boardTop,.opsRow,.graphArt,.node,.author,.gMain nav,.servers button,.totals,.messages,.toolbar,.lanes,.paper footer,.who,.readHead,.papers,.servers',
          ),
        ]
        return els
          .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2)
          .map((el) => [el.className || 'page', el.clientWidth, el.scrollWidth])
      })
      if (sizes.length) out.push({ width, id, sizes: sizes.slice(0, 4) })
    }
  }
  assert.deepEqual(out, [])
  assert.deepEqual(errors, [])
  assert.equal(requests.filter((r) => !r.startsWith('file:')).length, 0)
  console.log(
    'Passed 6 prototypes, detail navigation, phone, compare mode, 18 sources and offline isolation.',
  )
} finally {
  await b.close()
}
