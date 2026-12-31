import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const file = new URL('index.html', import.meta.url)
createServer((req, res) => {
  if (req.url !== '/' || req.method !== 'GET') {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  })
  res.end(readFileSync(file))
}).listen(4392, '127.0.0.1', () => console.log('http://127.0.0.1:4392/'))
