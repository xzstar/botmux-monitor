import { useRef, useLayoutEffect } from 'react'
import { act, brushes, furniture } from './workstation'

function paintRoom(c: CanvasRenderingContext2D) {
  const { width, height } = c.canvas
  const { p, box } = brushes(c)
  const ink = '#303f66',
    brown = '#728ab4',
    cream = '#f5faff',
    green = '#39877c'
  let seed = 873
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  p('#e8efff', 0, 0, width, height)
  for (let x = 0; x < width; x += 15) p('#dbe5fb', x, 0, 1, 70)
  for (let y = 62; y < height; y += 12) {
    for (let x = -(y % 24 ? 26 : 0); x < width; x += 52) {
      p('#adc1e3', x, y, 52, 12)
      p(['#d4e1f7', '#cedaef', '#dbe6fc'][Math.floor(rnd() * 3)], x + 1, y + 1, 51, 11)
      p('#eaf2ff', x + 1, y + 1, 51)
      p('#bfceea', x + Math.floor(rnd() * 32), y + 7, 9)
    }
  }
  p(brown, 0, 52, width, 11)
  p('#91a8d1', 0, 53, width, 8)
  p('#b4cdf3', 0, 53, width, 2)
  p('#788eb5', 0, 62, width, 3)
  function window(x: number) {
    box(x, 5, 86, 45, '#99b0d6', brown)
    p('#a6d9fc', x + 5, 9, 76, 36)
    p('#d6f0ff', x + 5, 20, 76, 20)
    for (let i = 0; i < 3; i++) {
      const s = x + 8 + i * 24,
        y = 16 + (i === 1 ? 8 : 0)
      p('#ffffff', s, y, 20, 2)
      p('#ffffff', s + 5, y - 3, 9, 3)
    }
    for (let u = 0; u < 76; u++) {
      const h = Math.round(12 + 6 * Math.sin(u * 0.133 + x))
      p('#94dccc', x + 5 + u, 45 - h, 1, h)
      const h2 = Math.round(6 + 4 * Math.cos(u * 0.13))
      p('#65b4b7', x + 5 + u, 45 - h2, 1, h2)
    }
    p('#ffffff', x + 40, 9, 4, 36)
    p('#ffffff', x + 5, 26, 76, 3)
    p('#647baa', x - 3, 46, 92, 5)
    p('#c2dcff', x - 3, 46, 92, 2)
  }
  window(43)
  window(width - 131)
  function plant(x: number, y: number, n = 1) {
    box(x - 5 * n, y - 8 * n, 11 * n, 9 * n, '#7896df', ink, n)
    p('#c7d7ff', x - 5 * n, y - 7 * n, 11 * n, 2 * n)
    p(green, x, y - 19 * n, n, 11 * n)
    for (const [a, b, w] of [
      [-5, -19, 5],
      [0, -21, 4],
      [-8, -15, 6],
      [2, -16, 6],
      [-5, -12, 5],
      [1, -13, 5],
    ]) {
      p(green, x + a * n, y + b * n, w * n, n * 3)
      p('#65c9ae', x + a * n, y + (b - 1) * n, (w - 1) * n, n * 2)
    }
  }
  for (const x of [9, width - 42]) {
    box(x, 38, 34, 27, '#8ea3c5', ink)
    for (let u = 0; u < 2; u++) {
      p('#dceaff', x + 3, 41 + u * 11, 28, 9)
      p('#4e68a1', x + 15, 44 + u * 11, 6, 2)
    }
    plant(x + 16, 38, 1)
  }
  c.save()
  c.translate((width - 384) / 2, 0)
  box(146, 9, 90, 40, '#9caecf', ink)
  for (let i = 0; i < 2; i++) {
    p('#485e89', 149, 12 + 18 * i, 84, 15)
    for (let j = 0; j < 14; j++) {
      const h = 6 + Math.floor(rnd() * 9)
      p(
        ['#86b4ee', '#e4a085', '#75bba0', '#f2cd87', '#a798dd'][Math.floor(rnd() * 5)],
        151 + j * 5,
        27 + i * 18 - h,
        4,
        h,
      )
      p(cream, 151 + j * 5, 26 + i * 18 - h + 3, 4)
    }
    p('#c8d4ef', 147, 27 + 18 * i, 88)
  }
  plant(224, 45)
  c.restore()
  for (let i = 0; i < 48; i++)
    p('#a6bfe5', Math.floor(rnd() * width), Math.floor(70 + rnd() * (height - 80)), 3)
  for (const x of [9, width - 34]) {
    for (let y = 149; y < height; y += 85) plant(x + 11, y, 2)
  }
}

type Place = { x: number; y: number; suit: number; kind: string }
type StageProps = { places: Place[]; width: number; height: number; paused: boolean; sample?: boolean }
export function Stage({ places, width, height, paused, sample = false }: StageProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const frame = useRef(0)
  // Feed heartbeats and clicks change parent props, not the drawing.
  const scene = JSON.stringify(places)
  useLayoutEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const desks: Place[] = JSON.parse(scene)
    const background = document.createElement('canvas')
    background.width = width
    background.height = height
    const base = background.getContext('2d')!
    if (!sample) paintRoom(base)
    for (const { x, y, suit } of desks) {
      base.save()
      base.translate(x, y)
      furniture(base, suit)
      base.restore()
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let inView = false
    let timer: number | undefined
    function draw() {
      if (sample) ctx.clearRect(0, 0, width, height)
      ctx.drawImage(background, 0, 0)
      desks.forEach(({ x, y, suit, kind }, i) => {
        const tick = reduced.matches ? 0 : (frame.current + i * 29) % 144
        ctx.save()
        ctx.translate(x, y)
        act(ctx, suit, kind, tick)
        ctx.restore()
      })
    }
    function sync() {
      window.clearInterval(timer)
      draw()
      if (
        inView &&
        !document.hidden &&
        !paused &&
        !reduced.matches &&
        desks.some((d) => ['working', 'needs_you', 'delivered', 'idle'].includes(d.kind))
      ) {
        timer = window.setInterval(() => {
          frame.current = (frame.current + 1) % 144
          draw()
        }, 1000 / 12)
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      sync()
    })
    observer.observe(canvas)
    document.addEventListener('visibilitychange', sync)
    reduced.addEventListener('change', sync)
    sync()
    return () => {
      observer.disconnect()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
      reduced.removeEventListener('change', sync)
    }
  }, [scene, width, height, paused, sample])
  return <canvas ref={ref} width={width} height={height} aria-hidden />
}

export type Seat = { id: string; name: string; label: string; suit: number; kind: string; motion?: string }
export function Room({
  people,
  selected,
  select,
  columns = 3,
  paused = false,
}: {
  people: Seat[]
  selected: string
  select: (id: string) => void
  columns?: number
  paused?: boolean
}) {
  const width = columns === 4 ? 480 : 384
  const height = 244 + 85 * Math.max(0, Math.ceil(people.length / columns) - 2)
  const seats = people.map(({ suit, kind, motion }, i) => {
    const row = Math.floor(i / columns)
    const count = Math.min(columns, people.length - row * columns)
    const x = width / 2 + ((i % columns) - (count - 1) / 2) * (columns === 4 ? 108 : 116)
    return { x, y: 110 + row * 85, suit, kind: motion || (kind === 'dormant' ? 'idle' : kind) }
  })
  return (
    <div className="room">
      <Stage width={width} height={height} places={seats} paused={paused} />
      {people.map(({ id, name, label, kind }, i) => (
        <button
          key={id}
          className={'seat ' + kind}
          title={label}
          aria-label={label}
          aria-pressed={selected === id}
          onClick={() => select(selected === id ? '' : id)}
          style={{
            left: (seats[i].x * 100) / width + '%',
            top: ((seats[i].y - 4) * 100) / height + '%',
            width: ((columns === 4 ? 100 : 106) * 100) / width + '%',
            height: (82 * 100) / height + '%',
          }}
        >
          <span>
            <i />
            {name}
          </span>
        </button>
      ))}
    </div>
  )
}
