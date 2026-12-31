import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ArrowsOutSimple,
  BookOpenText,
  CaretDown,
  Columns,
  Desktop,
  DeviceMobile,
  GridFour,
  Stack,
} from '@phosphor-icons/react'
import { ideas } from './data'
import { Board, Inbox, Mock } from './components'
import { Digest, Graph, Ops, Pixel } from './views'
const views = [Inbox, Board, Ops, Digest, Pixel, Graph]
function Sample({ num, interactive = false }: { num: number; interactive?: boolean }) {
  const frame = useRef<HTMLDivElement>(null)
  const [scale, set] = useState(0.4)
  useLayoutEffect(() => {
    const el = frame.current!
    const measure = () => set(el.getBoundingClientRect().width / 1280)
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    measure()
    return () => watch.disconnect()
  }, [])
  return (
    <div ref={frame} className="sample">
      <div className="scale" inert={!interactive} style={{ transform: 'scale(' + scale + ')' }}>
        <Mock View={views[num]} code={ideas[num].id} />
      </div>
    </div>
  )
}
function Links({ num }: { num: number }) {
  return (
    <div className="refLinks">
      {ideas[num].refs.map(([name, tip, url]) => (
        <a key={name} href={url} target="_blank" rel="noopener noreferrer">
          <span>
            {name}
            <ArrowUpRight size={14} weight="bold" />
          </span>
          <small>{tip}</small>
        </a>
      ))}
    </div>
  )
}
function Wall() {
  return (
    <main className="wall">
      {ideas.map((a, i) => (
        <section key={i}>
          <Sample num={i} />
          <h3>
            <b style={{ color: a.color }}>{a.id}</b>
            {a.name}
            <small>{a.use}</small>
          </h3>
        </section>
      ))}
    </main>
  )
}
function Gallery() {
  return (
    <main className="gallery">
      <div className="statement">
        <div>
          <h1>六种看任务的方式</h1>
          <p>同一组演示数据，3 台设备、6 个机器人、12 条会话。点进任意一版试用。</p>
        </div>
        <a className="call" href="#A+B">
          <Columns />
          并排比较
        </a>
      </div>
      <div className="shelf">
        {ideas.map((a, i) => (
          <section key={i}>
            <a href={'#' + a.id} className="openIdea" aria-label={'查看 ' + a.name}>
              <Sample num={i} />
              <span className="openHint">
                <ArrowsOutSimple size={17} />
                打开原型
              </span>
            </a>
            <div className="caption">
              <a href={'#' + a.id}>
                <span className="code" style={{ color: a.color }}>
                  {a.id}
                </span>
                <h2>{a.name}</h2>
                {i === 0 && <span className="rec">推荐首页</span>}
              </a>
              <a href={'#' + a.id + '+' + ideas[(i + 1) % 6].id}>
                比较
                <Columns size={16} />
              </a>
            </div>
            <p>{a.line}</p>
          </section>
        ))}
      </div>
      <div className="bottomLink">
        <a href="#refs">
          <BookOpenText size={19} />
          打开 18 个设计参考 <ArrowRight />
        </a>
      </div>
    </main>
  )
}
function References() {
  return (
    <main className="gallery library">
      <div className="statement">
        <div>
          <h1>界面参考库</h1>
          <p>18 个公开页面。每组展示一个交互问题，点击来源看产品原图或设计作品。</p>
        </div>
      </div>
      {ideas.map((a, i) => (
        <section key={i}>
          <div>
            <a href={'#' + a.id}>
              <b style={{ color: a.color }}>{a.id}</b>
              {a.name}
              <ArrowRight size={15} />
            </a>
            <p>{a.use}</p>
          </div>
          <Links num={i} />
        </section>
      ))}
    </main>
  )
}
function DesktopChoice({ num, other, swap = false }: { num: number; other: number; swap?: boolean }) {
  return (
    <label className="choice">
      {ideas[num].id}　{ideas[num].name}
      <CaretDown size={14} />
      <select
        aria-label={swap ? '右侧方案' : '左侧方案'}
        value={num}
        onChange={(e) => {
          const code = ideas[+e.target.value].id,
            side = ideas[other].id
          location.hash = swap ? side + '+' + code : code + '+' + side
        }}
      >
        {ideas.map(({ id, name }, i) => (
          <option key={id} value={i} disabled={i === other}>
            {id} · {name}
          </option>
        ))}
      </select>
    </label>
  )
}
function Comparison({ a, b }: { a: number; b: number }) {
  return (
    <main className="compare">
      <div className="compareHead">
        <h1>并排比较</h1>
        <p>两边可独立筛选和打开任务。用下拉框换方案。</p>
      </div>
      <div className="sideBySide">
        {[a, b].map((n, i) => (
          <section key={n}>
            <div className="compareTools">
              <DesktopChoice num={n} other={i ? a : b} swap={!!i} />
              <a href={'#' + ideas[n].id}>
                <ArrowsOutSimple />
                单独看
              </a>
            </div>
            <Sample num={n} interactive />
            <h3>{ideas[n].use}</h3>
            <p>{ideas[n].try}</p>
            <p className="limitation">{ideas[n].cost}</p>
          </section>
        ))}
      </div>
    </main>
  )
}
function Focus({ num }: { num: number }) {
  const [mobile, set] = useState(false)
  const item = ideas[num]
  return (
    <main className="focus">
      <div className="focusNav">
        <a href="#gallery" aria-label="返回总览">
          <ArrowLeft size={18} />
        </a>
        <div className="tabs">
          {ideas.map((v, i) => (
            <a href={'#' + v.id} key={i} aria-current={i === num ? 'page' : undefined}>
              <b>{v.id}</b>
              <span>{v.name}</span>
            </a>
          ))}
        </div>
        <button
          className="toggleSize"
          onClick={() => set(!mobile)}
          aria-label={mobile ? '查看桌面版' : '查看手机版'}
        >
          {mobile ? <Desktop /> : <DeviceMobile />}
          {mobile ? '桌面' : '手机'}
        </button>
      </div>
      <section className={'screen ' + (mobile ? 'phone' : '')} key={num}>
        <Mock View={views[num]} code={item.id} />
      </section>
      <div className="context">
        <div>
          <h2>
            {item.id}　{item.name}
          </h2>
          <p>{item.try}</p>
          <p>{item.cost}</p>
        </div>
        <a className="call" href={'#' + item.id + '+' + ideas[(num + 1) % 6].id}>
          <Columns />
          对比其他方案
        </a>
      </div>
      <Links num={num} />
    </main>
  )
}
const getRoute = () => location.hash.slice(1) || 'gallery'
function Studio() {
  const [route, set] = useState(getRoute)
  useEffect(() => {
    const changed = () => {
      set(getRoute())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [])
  if (route === 'wall') return <Wall />
  const [a, b] = route.split('+').map((id) => ideas.findIndex((i) => i.id === id))
  const refs = route === 'refs',
    two = a >= 0 && b >= 0 && a !== b
  return (
    <>
      <div className="studioBar">
        <a className="studioName" href="#gallery">
          <span>
            <Stack size={19} weight="fill" />
          </span>
          Botmux <span className="muted">/　设计提案</span>
        </a>
        <nav>
          <a href="#gallery" aria-current={a < 0 && !refs ? 'page' : undefined}>
            <GridFour />
            六套方案
          </a>
          <a
            href={two ? '#' + route : a >= 0 ? '#' + ideas[a].id + '+' + ideas[(a + 1) % 6].id : '#A+B'}
            aria-current={two ? 'page' : undefined}
          >
            <Columns />
            对比
          </a>
          <a href="#refs" aria-current={refs ? 'page' : undefined}>
            <BookOpenText />
            参考库 <small>18</small>
          </a>
        </nav>
        <div className="demo">
          <span />
          演示数据
          {location.hostname === '127.0.0.1' && (
            <a
              href={'http://127.0.0.1:4391/#' + (a >= 0 ? ideas[a].id : 'A')}
              target="_blank"
              rel="noopener noreferrer"
            >
              打开实时看板 ↗
            </a>
          )}
        </div>
      </div>
      {refs ? <References /> : two ? <Comparison a={a} b={b} /> : a >= 0 ? <Focus num={a} /> : <Gallery />}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<Studio />)
