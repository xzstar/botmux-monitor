import { Component, createRef, type ReactNode } from 'react'
import { drawCarrier } from './art'
import './carry.css'

type BoardProps = {
  children: ReactNode
  columns: Map<string, string>
  layout: string
  disabled?: boolean
  single?: boolean
}

type Point = { x: number; y: number; scale: number }
type Slot = { element: HTMLElement; rect: DOMRect; grip: Point; visible: boolean }
type Positions = Map<string, Slot>
type Snapshot = { before: Positions; moved: string[] } | null
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const duration = 1520

function positions(board: HTMLElement): Positions {
  const slots: Positions = new Map()
  const top = board.closest('main')?.getBoundingClientRect().top ?? 0
  for (const lane of board.querySelectorAll<HTMLElement>('.lane')) {
    const pile = lane.querySelector<HTMLElement>('.pile')!
    const bounds = pile.getBoundingClientRect()
    const header = lane.querySelector('h3')!.getBoundingClientRect()
    for (const element of pile.querySelectorAll<HTMLElement>('[data-task]')) {
      const rect = element.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const inColumn = cx > 0 && cx < innerWidth
      const visible =
        inColumn &&
        rect.top >= Math.max(top, bounds.top) - 2 &&
        rect.top + 35 < Math.min(innerHeight, bounds.bottom)
      // A busy column may be scrolled far past this card. Use its label
      // as the pickup/drop point, leaving the reader's scroll position alone.
      const grip = visible
        ? { x: cx, y: rect.top - 22, scale: 1 }
        : {
            x: clamp(header.left + header.width / 2, 55, innerWidth - 55),
            y: clamp(header.bottom - 14, top + 42, innerHeight - 42),
            scale: 0.32,
          }
      slots.set(element.dataset.task!, { element, rect, grip, visible })
    }
  }
  return slots
}

function child(parent: HTMLElement, name: string) {
  const el = document.createElement('div')
  el.className = name
  parent.append(el)
  return el
}

function carry(parent: HTMLElement, from: Slot, to: Slot, delay: number, animations: Animation[]) {
  const a = from.grip,
    b = to.grip
  const dx = b.x - a.x,
    dy = b.y - a.y
  const sign = Math.sign(dx) || 1
  const width = from.rect.width
  const height = from.rect.height
  const scale = (b.scale * to.rect.width) / width
  const lift = clamp(Math.hypot(dx, dy) * 0.19, 38, 96)
  const pivot = child(parent, 'carrier')
  const load = child(pivot, 'cargo')
  load.style.width = width + 'px'
  load.style.left = -width / 2 + 'px'
  const handle = child(load, 'grip')
  const card = from.element.cloneNode(true) as HTMLElement
  card.removeAttribute('data-task')
  card.classList.add('in-transit')
  card.style.height = height + 'px'
  const avatar = from.element.querySelector('canvas')
  if (avatar) card.querySelector('canvas')?.getContext('2d')?.drawImage(avatar, 0, 0)
  load.append(card)

  const bot = child(pivot, 'courier')
  const robot = document.createElement('canvas')
  robot.width = 28
  robot.height = 22
  drawCarrier(robot, to.element.dataset.cli || '')
  bot.append(robot)
  const play = (el: HTMLElement, frames: Keyframe[]) => {
    const animation = el.animate(frames, { duration, delay, fill: 'both' })
    animations.push(animation)
    return animation
  }
  const path = (offset: number, progress: number, rise: number, easing = 'ease-in-out') => {
    const x = a.x + dx * progress
    const y = a.y + dy * progress
    return { offset, transform: 'translate3d(' + x + 'px,' + Math.max(67, y - rise) + 'px,0)', easing }
  }
  // Ease out of the pickup, cruise through the apex, brake and settle.
  play(pivot, [
    path(0, 0, 0),
    path(0.15, 0, 0),
    path(0.19, 0, -3, 'cubic-bezier(.32,0,.65,.68)'),
    path(0.36, 0.12, lift * 0.66, 'cubic-bezier(.32,.34,.68,.66)'),
    path(0.54, 0.51, lift, 'cubic-bezier(.32,.34,.68,.66)'),
    path(0.71, 0.9, lift * 0.61, 'cubic-bezier(.3,.5,.4,1)'),
    path(0.83, 1, -3),
    path(0.875, 1, 1),
    path(0.91, 1, 0),
    path(1, 1, 0),
  ])
  const sway = (offset: number, angle: number, s: number) => ({
    offset,
    transform: 'rotate(' + angle * sign + 'deg) scale(' + s + ')',
    easing: 'ease-in-out',
  })
  const flying = clamp((Math.min(width, to.rect.width) / width) * 0.79, 0.57, 0.86)
  play(load, [
    sway(0, 0, a.scale),
    sway(0.17, 0, a.scale),
    sway(0.37, 6, flying),
    sway(0.53, 2, flying),
    sway(0.7, -5.5, flying),
    sway(0.83, 1.3, scale),
    sway(0.89, 0, scale),
    sway(1, 0, scale),
  ])
  play(handle, [
    { offset: 0, transform: 'scaleY(.12)', opacity: 0 },
    { offset: 0.115, transform: 'scaleY(1)', opacity: 1 },
    { offset: 0.83, transform: 'scaleY(1)', opacity: 1 },
    { offset: 0.91, transform: 'scaleY(.1)', opacity: 0 },
    { transform: 'scaleY(.1)', opacity: 0 },
  ])
  const hover = (offset: number, y: number, angle: number, s: number, opacity = 1) => ({
    offset,
    transform: 'translateY(' + y + 'px) rotate(' + angle * sign + 'deg) scale(' + s + ')',
    opacity,
    easing: 'ease-in-out',
  })
  play(bot, [
    hover(0, -32, -7, 0.52, 0),
    hover(0.07, -12, -4, 1),
    hover(0.145, 1, 0, 1),
    hover(0.2, 0, 0, 0.98),
    hover(0.38, 0, 5, 0.92),
    hover(0.56, 0, 2, 0.92),
    hover(0.74, 0, -4, 0.96),
    hover(0.845, 0, 0, 1),
    hover(0.925, -16, 3, 1),
    hover(1, -42, 0, 0.5, 0),
  ])
  // Swap the copy for the updated card only after the load has stopped
  // swinging, so two different lines of text never overlap during flight.
  play(card, [
    { opacity: a.scale },
    { opacity: 1, offset: 0.26 },
    { opacity: 1, offset: to.visible ? 0.89 : 0.77 },
    { opacity: 0, offset: to.visible ? 0.891 : 0.9 },
    { opacity: 0 },
  ])
  if (to.visible) {
    play(to.element, [
      { opacity: 0 },
      { offset: 0.89, opacity: 0 },
      { offset: 0.891, opacity: 1 },
      { opacity: 1 },
    ])
    const color = getComputedStyle(to.element).getPropertyValue('--dot')
    play(to.element, [
      { boxShadow: 'none' },
      { offset: 0.83, boxShadow: 'none' },
      { offset: 0.9, boxShadow: '0 0 0 2px ' + color + ', 0 5px 20px #466aca25' },
      { boxShadow: 'none' },
    ])
  }
  // Pixel flecks at release, tinted to match the receiving lane.
  for (const side of [-1, 1]) {
    const flash = child(pivot, 'release')
    flash.style.color = getComputedStyle(to.element).getPropertyValue('--dot')
    flash.style.left = side * Math.min(62, to.rect.width * 0.32) + 'px'
    play(flash, [
      { opacity: 0 },
      { offset: 0.81, opacity: 0, transform: 'translate(0,0) scale(.2)' },
      { offset: 0.89, opacity: 1, transform: 'translate(' + side * 7 + 'px,-7px) scale(1)' },
      { opacity: 0, transform: 'translate(' + side * 18 + 'px,-17px) scale(.5)' },
    ])
  }
}

// Read the outgoing DOM before React moves keyed cards between column parents.
// Reading in a regular effect would lose the original scrolled coordinates.
export class MovingLanes extends Component<BoardProps, object, Snapshot> {
  root = createRef<HTMLDivElement>()
  stop?: () => void

  getSnapshotBeforeUpdate(prev: BoardProps): Snapshot {
    const { columns, layout, disabled } = this.props
    const moved: string[] = []
    let changed = columns.size !== prev.columns.size
    for (const [id, next] of columns) {
      const old = prev.columns.get(id)
      if (old === next) continue
      changed = true
      if (old && old !== 'offline' && next !== 'offline') moved.push(id)
    }
    if (changed || disabled || layout !== prev.layout) this.stop?.()
    if (
      disabled ||
      prev.disabled ||
      layout !== prev.layout ||
      !moved.length ||
      document.hidden ||
      reduce() ||
      !Element.prototype.animate
    )
      return null
    return { moved, before: positions(this.root.current!) }
  }

  componentDidUpdate(_: BoardProps, __: object, snapshot: Snapshot) {
    if (!snapshot) return
    const { before, moved } = snapshot
    const board = this.root.current!
    const after = positions(board)
    const trips = moved
      .filter((id) => before.has(id) && after.has(id) && (before.get(id)?.visible || after.get(id)?.visible))
      .slice(0, 3)
    if (!trips.length) return
    const animations: Animation[] = []
    const layer = child(board.closest('dialog') || document.body, 'carry-layer')
    if (!board.closest('dialog') && board.closest('.compact')) layer.classList.add('compact')
    layer.inert = true
    layer.setAttribute('aria-hidden', 'true')
    const stop = () => {
      if (this.stop !== stop) return
      this.stop = undefined
      for (const a of animations) a.cancel()
      layer.remove()
      window.removeEventListener('resize', stop)
      document.removeEventListener('scroll', stop, true)
      document.removeEventListener('visibilitychange', stop)
      document.removeEventListener('pointerdown', stop, true)
    }
    this.stop = stop
    try {
      for (const [id, slot] of after) {
        const old = before.get(id)
        if (!old?.visible || !slot.visible || old.element !== slot.element) continue
        const dy = old.rect.top - slot.rect.top
        if (Math.abs(dy) > 1 && Math.abs(dy) < innerHeight)
          animations.push(
            slot.element.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], {
              delay: dy > 0 ? 330 : 430,
              duration: 420,
              fill: 'backwards',
              easing: 'cubic-bezier(.22,.8,.25,1)',
            }),
          )
      }
      trips.forEach((id, i) => carry(layer, before.get(id)!, after.get(id)!, i * 145, animations))
      window.addEventListener('resize', stop)
      document.addEventListener('scroll', stop, true)
      document.addEventListener('visibilitychange', stop)
      document.addEventListener('pointerdown', stop, true)
      Promise.all(animations.map((a) => a.finished)).then(stop, stop)
    } catch {
      // Animation support is optional. Restore the live board immediately.
      stop()
    }
  }
  componentWillUnmount() {
    this.stop?.()
  }
  render() {
    return (
      <div ref={this.root} className={'lanes' + (this.props.single ? ' single' : '')}>
        {this.props.children}
      </div>
    )
  }
}
