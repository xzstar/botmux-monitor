import { memo, useEffect, useRef } from 'react'

// A small indexed-colour sprite sheet, drawn at an integer resolution.
const designs: Record<string, [string, string, string, string[]]> = {
  'claude-code': [
    '#ffefe1',
    '#ff8844',
    '#c35629',
    [
      '       ##       ',
      '       #x       ',
      '       ##       ',
      '        #       ',
      '   ##########   ',
      '  #++++++++++#  ',
      '  #+xxxxxxxxx#  ',
      ' ##x########x## ',
      '#x#x#o####o#x#x#',
      '#d#x#o####o#x#d#',
      ' ##x########x## ',
      '  #dxxxxxxxxd#  ',
      '   ##########   ',
      '    ##    ##    ',
    ],
  ],
  codex: [
    '#e9f1fc',
    '#6aa9eb',
    '#3e75b9',
    [
      '  ##        ##  ',
      '  #x#      #x#  ',
      '  #xx######xx#  ',
      '  #++++++++++#  ',
      ' #+xxxxxxxxxxx# ',
      ' #x##########x# ',
      '##x#oo####oo#x##',
      '#dx#oo####oo#xd#',
      '#dx##########xd#',
      ' ##xxxxxxxxxx## ',
      '  #dx######xd#  ',
      '   ##dddddd##   ',
      '     ######     ',
    ],
  ],
  dsh: [
    '#eeeafe',
    '#a699ed',
    '#7461be',
    [
      '      ####      ',
      '   ###++++###   ',
      '  #++xxxxxxx+#  ',
      ' #+xxxxxxxxxxx# ',
      ' #xx########xx# ',
      '##x##########x##',
      '#x##oo####oo##x#',
      '#d##oo####oo##d#',
      ' ##d########d## ',
      '  #xxddddddxx#  ',
      '   ##########   ',
      '   #dx#  #xd#   ',
      '    ##    ##    ',
    ],
  ],
  pi: [
    '#fce9ee',
    '#ee859c',
    '#bd5579',
    [
      '   ##     ##    ',
      '  #+x#   #+x#   ',
      '   #x#   #x#    ',
      '   ##########   ',
      '  #++++++++++#  ',
      ' #+xxxxxxxxxxx# ',
      ' #xx########xx# ',
      ' #x##o####o##x# ',
      ' #x##o####o##x# ',
      ' #xd########dx# ',
      '  #dxxxxxxxxd#  ',
      '   ##########   ',
      '    ##    ##    ',
    ],
  ],
  antigravity: ['#f8f0d4', '#efc646', '#be8c2a', []],
  traex: ['#def4eb', '#67c9a1', '#42947d', []],
  other: [
    '#dfefef',
    '#66bcc5',
    '#418b97',
    [
      '  #          #  ',
      '  ##        ##  ',
      '  #x########x#  ',
      '  #++++++++++#  ',
      ' #+xxxxxxxxxxx# ',
      ' #x##########x# ',
      ' #x#oo####oo#x# ',
      ' #x#oo####oo#x# ',
      ' #xd########dx# ',
      '  #dxxxxxxxxd#  ',
      '   ##########   ',
      '    #x#  #x#    ',
      '    ###  ###    ',
    ],
  ],
}
type Ctx = CanvasRenderingContext2D
function pixel(c: Ctx, color: string, x: number, y: number, w = 1, h = 1) {
  c.fillStyle = color
  c.fillRect(Math.floor(x), Math.floor(y), w, h)
}
function sprite(c: Ctx, rows: string[], colors: Record<string, string>, x: number, y: number) {
  rows.forEach((row, b) =>
    [...row].forEach((ch, a) => {
      if (ch !== ' ') pixel(c, colors[ch], x + a, y + b)
    }),
  )
}
export const Avatar = memo(({ cli }: { cli: string }) => {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!.getContext('2d')!
    const [bg, main, dark, shape] = Object.hasOwn(designs, cli) ? designs[cli] : designs.other
    const rows = shape.length ? shape : designs.other[3]
    pixel(c, bg, 0, 0, 24, 24)
    sprite(
      c,
      rows,
      { '#': '#352f32', x: main, d: dark, '+': '#fff7da', o: '#fffef7' },
      4,
      (24 - rows.length) / 2,
    )
  }, [cli])
  return <canvas className="avatar" width={24} height={24} aria-hidden ref={ref} />
})

// Transparent, full-size version of the session sprite. The last row of the
// two grippers straddles the bar at the bottom of the canvas.
export function drawCarrier(canvas: HTMLCanvasElement, cli: string) {
  const c = canvas.getContext('2d')!
  const [, main, dark, shape] = Object.hasOwn(designs, cli) ? designs[cli] : designs.other
  const rows = shape.length ? shape : designs.other[3]
  const ink = '#232e48'
  const light = '#fbfdff'
  const p = (color: string, x: number, y: number, w = 1, h = 1) => pixel(c, color, x, y, w, h)
  // Side motors, shoulder pivots and telescoping arms sit behind the head.
  for (const x of [2, 21]) {
    p(ink, x, 8, 5, 7)
    p(dark, x + 1, 9, 3, 5)
    p(main, x + 1, 9, 3, 3)
    p(light, x + 1, 9, 2)
    p(ink, x + 1, 15, 3, 2)
    p('#64dbfb', x + 2, 15)
  }
  for (const x of [7, 17]) {
    p(ink, x, 13, 4, 6)
    p('#b4cbe5', x + 1, 15, 2, 4)
    p(ink, x - 1, 18, 6, 4)
    p(main, x, 19, 4, 2)
    p(light, x, 19, 2)
    p(dark, x + 2, 20, 2)
  }
  sprite(c, rows, { '#': ink, x: main, d: dark, '+': light, o: '#e6ffff' }, 6, 16 - rows.length)
}
