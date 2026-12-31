import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const bundle = await build({
  absWorkingDir: process.cwd(),
  entryPoints: ['studio.tsx'],
  bundle: true,
  minify: true,
  jsx: 'automatic',
  write: false,
})
const css = ['studio', 'common', 'layouts'].map((x) => readFileSync(x + '.css', 'utf8')).join('\n')
const js = bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')
writeFileSync(
  'index.html',
  `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>Botmux Monitor · 六套界面提案</title>
<style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`,
)
