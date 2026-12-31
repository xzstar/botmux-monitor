import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const root = fileURLToPath(new URL('.', import.meta.url))
const out = join(root, 'previews')
mkdirSync(out, { recursive: true })
const b = await chromium.launch()
const page = await b.newPage({ viewport: { width: 1690, height: 1080 }, reducedMotion: 'reduce' })
page.on('pageerror', (e) => console.log(e.message))
const base = new URL('index.html', import.meta.url).href
await page.goto(base + '#wall')
await page.waitForSelector('.wall .ui')
await page.waitForTimeout(180)
await page.locator('.wall').screenshot({ path: out + '/overview.png' })
if (!process.argv.includes('--quick')) {
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto(base + '#gallery')
  await page.waitForSelector('.shelf')
  await page.waitForTimeout(200)
  await page.screenshot({ path: out + '/gallery.png' })
  for (const id of 'ABCDEF') {
    await page.goto(base + '#' + id)
    await page.waitForSelector('.screen .ui' + id)
    await page.waitForTimeout(100)
    await page.locator('.screen').screenshot({ path: out + '/' + id + '.png' })
    await page.getByLabel('查看手机版').click()
    await page.locator('.phone').waitFor()
    await page.waitForTimeout(120)
    console.log(
      id,
      await page
        .locator('.view>div')
        .evaluate((el) => [el.clientWidth, el.scrollWidth, el.clientHeight, el.scrollHeight]),
    )
    await page.locator('.phone').screenshot({ path: out + '/' + id + '-mobile.png' })
    await page.getByLabel('查看桌面版').click()
  }
}
await b.close()
