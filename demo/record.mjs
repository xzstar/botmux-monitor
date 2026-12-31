import { build } from 'esbuild'
import { chromium } from 'playwright'
import { mkdtemp, rm, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const dir = fileURLToPath(new URL('.', import.meta.url))
const lang = process.argv.includes('--en') ? 'en' : 'zh'
const proof = process.argv.includes('--proof')
const name = 'botmux-monitor' + (lang === 'en' ? '-en' : '')
const fps = 30,
  duration = 20
const temp = await mkdtemp(join(tmpdir(), 'botmux-film-'))
const out = process.env.DEMO_OUT || dir
await mkdir(out, { recursive: true })
const bundle = await build({
  entryPoints: [join(dir, 'film.tsx')],
  bundle: true,
  write: false,
  outdir: temp,
  minify: true,
  jsx: 'automatic',
})
const code = (ext) => bundle.outputFiles.find((file) => file.path.endsWith(ext)).text
const html = `<!doctype html><html lang="${lang}"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<style>${code('.css')}</style><div id="root"></div><script>${code('.js').replaceAll('</script', '<\\/script')}</script></html>`

async function capture() {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1.5,
      reducedMotion: 'no-preference',
      offline: true,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => errors.push('Unexpected request: ' + r.url()))
    const start = Date.UTC(2026, 0, 1)
    await page.clock.install({ time: new Date(start) })
    await page.clock.pauseAt(new Date(start + 500))
    await page.setContent(html)
    await page.evaluate(async () => {
      await document.fonts.ready
      // Playwright controls canvas timers. Step the Web Animations clock separately
      // so the carrier follows the same path even on slower capture machines.
      const origins = new WeakMap()
      window.seek = (ms) => {
        window.renderFrame(ms / 1000)
        for (const a of document.getAnimations()) {
          if (!origins.has(a)) {
            origins.set(a, ms)
            a.pause()
          }
          const age = ms - origins.get(a)
          const end = a.effect.getComputedTiming().endTime
          if (age >= end) a.finish()
          else a.currentTime = age
        }
      }
    })
    const samples = [0, 2, 3.8, 5.5, 6.3, 7.5, 9.2, 10, 11.4, 12.5, 13.6, 14.7, 18, 19.5, 19.9]
    const frames = proof ? samples : Array.from({ length: duration * fps }, (_, i) => i / fps)
    let last = 0
    for (const [i, t] of frames.entries()) {
      const ms = Math.round(t * 1000)
      if (ms > last) await page.clock.runFor(ms - last)
      await page.evaluate((ms) => window.seek(ms), ms)
      if (errors.length) throw Error(errors.join('\n'))
      if (t === 6.3 || t === 10) {
        if ((await page.locator('.carrier').count()) !== 1) throw Error('Missing carry at ' + t)
      }
      if (proof || i % 90 === 0) console.log(name, t)
      const path = proof
        ? join(out, name + '-' + t + '.png')
        : join(temp, String(i).padStart(4, '0') + '.png')
      await page.screenshot({ path })
      last = ms
    }
  } finally {
    await browser.close()
  }
}
function encode(...args) {
  execFileSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-framerate', String(fps), '-i', join(temp, '%04d.png'), ...args],
    { stdio: 'inherit' },
  )
}
try {
  await capture()
  if (!proof) {
    encode(
      '-vf',
      'scale=out_color_matrix=bt709,format=yuv420p',
      '-c:v',
      'libx264',
      '-crf',
      '16',
      '-preset',
      'medium',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-movflags',
      '+faststart',
      join(out, name + '.mp4'),
    )
    encode(
      '-filter_complex',
      'fps=12,scale=960:540:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=none',
      '-loop',
      '0',
      join(out, name + '.gif'),
    )
  }
} finally {
  await rm(temp, { recursive: true, force: true })
}
