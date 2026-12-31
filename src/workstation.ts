// Native pixel coordinates. The origin is the middle of the desktop.
const suits = [
  ['#74b6ed', '#3d77b7'],
  ['#a598ef', '#6e60b5'],
  ['#ff9453', '#db6444'],
  ['#ff9eaf', '#cb657f'],
  ['#76d9a8', '#409370'],
  ['#61c5cd', '#368a97'],
  ['#ffdb74', '#c99327'],
]
const ink = '#303f66',
  cream = '#f5faff'
export function brushes(c: CanvasRenderingContext2D) {
  const p = (color: string, x: number, y: number, w = 1, h = 1) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  const box = (x: number, y: number, w: number, h: number, color: string, border = ink, n = 2) => {
    p(border, x + n, y, w - n * 2, h)
    p(border, x, y + n, w, h - n * 2)
    p(color, x + n, y + n, w - n * 2, h - n * 2)
  }
  return { p, box }
}

export function furniture(c: CanvasRenderingContext2D, suit: number) {
  const { p, box } = brushes(c)
  const [light, shade] = suits[suit]
  box(-47, -18, 95, 48, '#b2cafa', '#819ccc')
  p('#c4d8ff', -43, -14, 87, 40)
  for (let k = 0; k < 10; k++) p('#8babe0', -42 + k * 9, 21, 5)
  box(-32, -17, 32, 28, shade)
  box(-27, -16, 23, 20, light)
  for (const u of [-36, 31]) box(u, 4, 7, 18, '#9aaed5')
  box(-41, -6, 83, 20, '#93a9d1')
  p('#f8fcff', -39, -4, 79, 11)
  p('#c9ddf7', -39, 7, 79, 3)
  p('#ffffff', -35, -4, 72, 2)
  box(8, -23, 29, 22, '#6379a1')
  p(ink, 20, -1, 5, 4)
  p(ink, 15, 3, 15, 2)
  box(-38, -6, 8, 10, cream, ink, 1)
  p('#456aad', -37, -5, 6, 2)
}

type Brush = ReturnType<typeof brushes>
function spark({ p }: Brush, x: number, y: number, color: string) {
  p(color, x - 2, y, 5)
  p(color, x, y - 2, 1, 5)
  p(cream, x, y)
}

// Each monitor stays legible when motion is paused.
function display(tools: Brush, kind: string, t: number) {
  const { p, box } = tools
  p('#213857', 11, -20, 23, 16)
  if (kind === 'working') {
    const lines = [12, 6, 14, 9, 11, 5]
    const step = Math.floor(t / 7)
    for (let i = 0; i < 4; i++) {
      const len = lines[(step + i) % lines.length]
      const width = i === 3 ? Math.max(1, Math.ceil(((t % 7) * len) / 7)) : len
      const x = 13 + ((step + i) % 2) * 3
      p(i === 0 ? '#ffcc82' : '#6bf1c6', x, -18 + i * 4, width, 2)
      if (i === 3) p(cream, x + width + 1, -7, 1, 3)
    }
    p('#50ebbe', 31, -3, 3, 1)
  } else if (kind === 'needs_you') {
    p('#ffc26b', 17, -17, 3, 10)
    p('#ffc26b', 24, -17, 3, 10)
  } else if (kind === 'delivered') {
    box(15, -17, 15, 10, '#92c7ff', '#d5eaff', 1)
    for (let i = 0; i < 4; i++) {
      p('#345ea7', 16 + i * 2, -16 + i, 2, 1)
      p('#345ea7', 27 - i * 2, -16 + i, 2, 1)
    }
  } else if (kind === 'idle') {
    box(17, -17, 10, 10, '#a6c0e5', '#a6c0e5')
    box(20, -19, 10, 10, '#213857', '#213857')
    p('#99b5e0', 28, -15, 2, 2)
    p('#99b5e0', 14, -18)
  } else {
    p('#8a99b4', 17, -13, 11, 2)
  }
}

function signal(tools: Brush, kind: string, t: number) {
  const { p, box } = tools
  if (kind === 'needs_you') {
    const y = -42 - ([0, 2, 4, 4, 2, 0, 0, 1, 2, 1][t % 36] ?? 0)
    box(12, y, 17, 16, '#ff993d', '#a74d1f')
    p('#ffce8b', 15, y + 2, 11)
    p('#a74d1f', 15, y + 15, 5, 2)
    p('#a74d1f', 14, y + 17, 3)
    p('#fff', 19, y + 3, 3, 6)
    p('#fff', 19, y + 10, 3, 3)
    if (t % 36 < 9) {
      p('#f5792a', 32, y + 3, 4, 2)
      p('#f5792a', 32, y + 9, 3, 2)
      p('#f5792a', 7, y + 4, 3, 2)
    }
  } else if (kind === 'working') {
    const y = -41 + Math.round(Math.sin((t * Math.PI) / 12))
    box(9, y, 25, 13, '#edfff8', '#238669')
    p('#238669', 13, y + 12, 4, 3)
    for (let i = 0; i < 3; i++) p('#159976', 14 + i * 6, y + (Math.floor(t / 3) % 3 === i ? 3 : 6), 3, 3)
  } else if (kind === 'delivered') {
    // A little paper plane takes off periodically. The check stays visible
    // between flights to distinguish an existing reply from fresh activity.
    const phase = t % 72
    if (phase >= 10 && phase < 28) {
      const u = (phase - 10) / 18
      const x = Math.round(3 + 27 * u)
      const y = Math.round(-29 - 11 * u - 5 * Math.sin(Math.PI * u))
      p('#8aaeff', x - 6, y, 4)
      p('#fff', x - 4, y + 3, 5)
      const paper = [
        '             ##',
        '         ####w#',
        '     ####wwwb# ',
        ' ####wwwwwbb#  ',
        '#wwwwwwwbbww#  ',
        ' ###wwbbwww#   ',
        '    #bbwww#    ',
        '    #b#ww#     ',
        '    ## ##      ',
      ]
      paper.forEach((line, j) =>
        [...line].forEach((ch, i) => {
          if (ch !== ' ') p(ch === '#' ? '#3159ac' : ch === 'b' ? '#7eacff' : cream, x + i, y + j - 6)
        }),
      )
    } else {
      const y = -42 + Math.round(Math.sin((t * Math.PI) / 18))
      box(12, y, 17, 15, '#658fe9', '#3159ac')
      p('#a3c3ff', 15, y + 2, 11)
      for (let i = 0; i < 4; i++) p(cream, 15 + i, y + 6 + i, 2, 2)
      for (let i = 0; i < 7; i++) p(cream, 19 + i, y + 9 - i, 2, 2)
      if (phase >= 28 && phase < 36) spark(tools, 33, y + 4, '#477ce9')
    }
  } else if (kind === 'idle') {
    for (let i = 0; i < 2; i++) {
      const phase = (t + i * 18) % 36
      const x = 7 + Math.round(phase * 0.57),
        y = -32 - Math.round(phase * 0.42)
      const size = phase < 10 ? 5 : 7
      const color = phase > 29 ? '#95acd3' : '#546c9e'
      p(color, x, y, size, 2)
      p(color, x, y + size - 2, size, 2)
      for (let j = 1; j < size - 1; j++) p(color, x + size - 1 - j, y + j, 2)
    }
  }
}

// A cycle is 72 frames at 12 fps. Head, gaze and hands are articulated
// separately; motion never shifts the desk or its button's hit area.
export function act(c: CanvasRenderingContext2D, suit: number, kind: string, t: number) {
  const tools = brushes(c)
  const { p, box } = tools
  const [light, shade] = suits[suit]
  const waiting = kind === 'needs_you',
    busy = kind === 'working',
    sent = kind === 'delivered',
    rest = kind === 'idle'
  const wave = t % 36,
    flight = t % 72
  const breath = Math.round(Math.sin((t * Math.PI) / 24) * 1.5)
  const nod = sent ? ([0, 1, 3, 2, 0, 0, 1, 2, 1][flight - 28] ?? 0) : 0
  const dx = busy ? 3 : waiting ? 2 : sent && flight >= 10 && flight < 28 ? 2 : rest ? -1 : 0
  const dy = rest
    ? 4 + breath
    : busy
      ? 1 + (Math.floor(t / 3) % 2)
      : waiting && wave < 18
        ? -1
        : sent
          ? nod + Math.round(breath * 0.5)
          : 0
  box(-27, -15, 21, 19, shade)
  p(light, -24, -12, 16, 10)
  p(cream, -18, -9, 4, 3)
  c.save()
  c.translate(dx, dy)
  box(-35, -30, 38, 13, shade)
  if (suit === 0 || suit === 5) {
    for (const u of [-30, -7]) {
      box(u, -41, 7, 11, light)
      p(ink, u + 2, -44, 2, 4)
    }
  } else if (suit === 3) {
    for (const u of [-26, -14]) box(u, -46, 8, 16, light)
  } else {
    p(ink, -17, -42, 2, 10)
    box(-20, -46, 8, 8, light)
  }
  box(-32, -36, 32, 23, light)
  p(cream, -28, -34, 23, 2)
  p(shade, -30, -17, 28, 2)
  box(-27, -30, 25, 12, '#263355', ink, 1)
  for (const x of [-22, -12]) {
    if (rest || kind === 'offline' || (t % 48 === 31 && !sent)) {
      p(rest ? '#dbeaff' : '#8397b6', x, -23, 5, 2)
    } else if (sent) {
      // Happy crescent eyes.
      p(cream, x, -25, 2, 3)
      p(cream, x + 2, -27, 3, 2)
      p(cream, x + 5, -25, 2, 3)
    } else if (busy) {
      p('#b9ffe2', x + 1, -25, 4, 4)
      p('#76dfc4', x, -27, 6, 1)
    } else {
      p(cream, x, -27, 4, waiting && wave < 12 ? 7 : 5)
    }
  }
  if (waiting) p(cream, -16, -22, 2, 2)
  p('#ffa674', -27, -20, 4, 2)
  p('#ffa674', -6, -20, 4, 2)
  c.restore()

  box(-19, 0, 25, 6, '#eef4ff', ink, 1)
  for (let j = 0; j < 7; j++) p(busy && j === t % 7 ? '#16b47b' : '#7e92b7', -17 + j * 3, 2, 2, 2)
  const hand = (x: number, y: number) => {
    box(x, y, 9, 7, light)
    p(cream, x + 2, y + 2, 4)
  }
  if (waiting) {
    const lift = Math.min(1, Math.max(0, (23 - wave) / 5, (wave - 30) / 6))
    const swing = wave < 18 ? Math.round(4 * Math.sin((wave * Math.PI) / 4.5)) : 0
    // Raise the left arm above the mug and wave from the elbow.
    const x = -44 + swing,
      y = -14 - Math.round(lift * 18)
    const elbow = -37 - Math.round(lift * 4)
    box(elbow, -11, -23 - elbow, 7, shade)
    // Pixel steps along the forearm keep elbow and palm connected at any angle.
    for (let j = 0; j <= 12; j++) {
      const u = j / 12
      const xx = elbow + 3 + (x - elbow - 3) * u,
        yy = -9 + (y + 11) * u
      p(ink, xx - 3, yy - 3, 7, 6)
      p(shade, xx - 1, yy - 1, 3, 2)
    }
    box(elbow, -12, 8, 8, light)
    box(x - 5, y - 4, 11, 10, light)
    p(cream, x - 3, y - 2, 6)
    for (const tip of [-5, -1, 3]) {
      p(ink, x + tip, y - 7, 3, 6)
      p(light, x + tip + 1, y - 6, 1, 5)
    }
    if (wave < 16) {
      p('#f59039', -51, y - 9, 3, 2)
      p('#f59039', -49, y - 13, 2, 3)
    }
    hand(-10, -6)
  } else if (busy) {
    const left = Math.floor(t / 2) % 2 === 0
    hand(-21 + (Math.floor(t / 7) % 3), left ? -3 : -8)
    hand(-9 + (Math.floor(t / 5) % 3), left ? -8 : -3)
    p('#41bca3', left ? -18 : -4, 4, 4)
    const stroke = left ? -24 : 1
    if (t % 2 === 0) {
      p('#1ba885', stroke, -5, 2, 2)
      p('#1ba885', stroke - 1, -9, 2, 2)
    }
  } else {
    hand(-26, -6)
    const toss =
      sent && flight >= 6 && flight < 16 ? Math.round(11 * Math.sin(((flight - 6) * Math.PI) / 10)) : 0
    if (toss) box(-7, -5 - toss, 6, toss + 5, shade)
    hand(toss ? -5 : -10, -6 - toss)
  }
  display(tools, kind, t)
  signal(tools, kind, t)
}
