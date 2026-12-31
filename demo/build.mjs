import { build } from 'esbuild'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeFile } from 'node:fs/promises'

const dir = fileURLToPath(new URL('.', import.meta.url))
const bundle = await build({
  entryPoints: [join(dir, '../src/main.tsx')],
  bundle: true,
  write: false,
  outdir: dir,
  jsx: 'automatic',
  minify: true,
  plugins: [
    {
      name: 'offline-feed',
      setup(builder) {
        builder.onResolve({ filter: /^\.\/data$/ }, () => ({ path: join(dir, 'feed.ts') }))
      },
    },
  ],
})
const code = (ext) => bundle.outputFiles.find((file) => file.path.endsWith(ext)).text
const js = code('.js').replaceAll('</script', '<\\/script')
if (/\b(?:EventSource|fetch|WebSocket)\s*\(/.test(js)) throw Error('Network code in offline build')
await writeFile(
  join(dir, 'index.html'),
  `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Botmux Monitor · 离线演示</title>
<style>${code('.css')}
.shell{height:calc(100dvh - 44px)}
#demo{display:flex;align-items:center;gap:14px;height:44px;padding:0 clamp(14px,2vw,36px);color:#2947a5;background:#e7eeff;font-size:14px}
#demo b{white-space:nowrap}
#demo span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#demo button{background:white;min-width:66px;line-height:28px;border-radius:8px;box-shadow:0 1px 3px #3154d723;font-weight:550}
#demo button:hover{background:#395ddd;color:white}
@media(max-width:550px){#demo{gap:8px;font-size:12px}#demo button{min-width:48px}}
</style></head>
<body><div id="demo"><b>模拟数据</b><span id="chapter"></span>
<button id="pause" type="button">暂停</button><button id="next" type="button">下一步</button></div>
<div id="root"></div><script>if(!location.hash)location.replace('#E');${js}</script></body></html>`,
)
