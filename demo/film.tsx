import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Desktop, PaperPlaneTilt, Robot, Stack } from '@phosphor-icons/react'
import { Room, Stage } from '../src/Room'
import { MovingLanes } from '../src/Carry'
import { Avatar } from '../src/art'
import './film.css'

import { copy, events, states, team } from './scenario'

const suite = copy('全站回归测试', 'Full regression suite')
const ease = (t: number) => {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}
function shot(t: number, start: number, end: number) {
  const enter = ease((t - start) / 0.45),
    leave = ease((t - end) / 0.4)
  return { opacity: enter - leave, transform: 'translateY(' + ((1 - enter) * 30 - leave * 22) + 'px)' }
}
type Team = ReturnType<typeof team>
function Office({ people, t }: { people: Team; t: number }) {
  const intro = t < 10 || t >= 19.65
  const select = t > 1.65 && t < 4
  const headline = intro
    ? [copy('谁在忙，', 'Who’s busy?'), copy('谁在等你？', 'Who needs you?')]
    : [copy('3 台设备，', '3 machines.'), copy('一个看板。', 'One board.')]
  const fade = ease(Math.abs(t - 19.65) / 0.25)
  return (
    <section className="office" style={t < 10 ? shot(t, -1, 2.95) : shot(t, 16.8, 22)}>
      <div className="hero">
        <div className="eyebrow">
          <Desktop size={25} weight="bold" />
          {copy('3 台设备', '3 machines')}
          <span />
          <Robot size={25} weight="bold" />
          {copy('6 个机器人', '6 agents')}
        </div>
        <h1 style={{ opacity: fade, transform: 'translateY(' + (1 - fade) * (intro ? 8 : -8) + 'px)' }}>
          {headline[0]}
          <br />
          <strong>{headline[1]}</strong>
        </h1>
        <div className="legend">
          {states.map(({ kind, title }) => (
            <div key={kind} className={kind}>
              <i />
              {title}
              <b>{people.filter((p) => p.kind === kind).length}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="studio">
        <Room people={people} selected={select ? 'codex' : ''} select={() => {}} />
        <div className="bubble" style={shot(t, 1.25, 3.2)}>
          {events[0].note}
        </div>
      </div>
    </section>
  )
}

function Board({ people, t }: { people: Team; t: number }) {
  return (
    <section className="board" style={shot(t, 3.03, 12.03)}>
      {events.map(({ at, title, time }, i) => (
        <div
          className="caption"
          key={time}
          style={shot(t, i === 0 ? 2.9 : at - 0.18, (events[i + 1]?.at ?? 13.35) - 0.52)}
        >
          <h2>{title}</h2>
          <time>{time}</time>
        </div>
      ))}
      <MovingLanes
        layout="film"
        disabled={t < 3 || t > 12.6}
        columns={new Map(people.map((p) => [p.id, p.kind]))}
      >
        {states.map(({ kind, title, Icon }) => (
          <div className={'lane ' + kind} key={kind}>
            <h3>
              <Icon size={27} weight="fill" />
              {title}
              <b>{people.filter((p) => p.kind === kind).length}</b>
            </h3>
            <div className="pile">
              {people
                .filter((p) => p.kind === kind)
                .map((p) => (
                  <article
                    className={'card ' + kind + (p.suit === 0 ? ' lead' : '')}
                    data-task={p.id}
                    data-cli={p.cli}
                    key={p.id}
                  >
                    <div className="byline">
                      <Avatar cli={p.cli} />
                      <b>{p.name}</b>
                      <span>{p.host}</span>
                    </div>
                    <h4>{p.label}</h4>
                    <div className="info">
                      <i />
                      {p.info}
                      {kind === 'working' && (
                        <span className="typing">
                          {[0, 1, 2].map((j) => (
                            <i key={j} style={{ opacity: 0.58 + 0.42 * Math.cos(t * 8 - j * 1.45) }} />
                          ))}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
            </div>
          </div>
        ))}
      </MovingLanes>
    </section>
  )
}

function Reply({ t }: { t: number }) {
  return (
    <section className="reply" style={shot(t, 12.1, 16.75)}>
      <div className="closeup">
        <Stage
          width={112}
          height={90}
          places={[{ suit: 0, x: 56, y: 54, kind: 'delivered' }]}
          paused={false}
          sample
        />
        <div>
          Codex <span> / </span> Atlas
        </div>
      </div>
      <div className="sheet">
        <div className="result-label">
          <PaperPlaneTilt weight="fill" size={22} />
          {copy('最新回复', 'Latest reply')}
          <time>14:30</time>
        </div>
        <h2>{suite}</h2>
        <p>
          {copy('24 项测试，23 项通过。', '23 of 24 tests passed.')}
          <br />
          {copy('在手机上，键盘挡住了登录按钮。', 'On mobile, the keyboard hides the login button.')}
        </p>
        <div className="history">
          {events.map(({ note, time }, i) => {
            const { kind, Icon } = states[i]
            return (
              <div key={time} className={kind} style={shot(t, 12.6 + i * 0.24, 18)}>
                <Icon weight="fill" size={24} />
                <time>{time}</time>
                {note}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
function Film({ t }: { t: number }) {
  const people = team(t < events[1].at || t >= 19.65 ? 0 : t < events[2].at ? 1 : 2)
  return (
    <>
      <header>
        <div className="logo">
          <Stack size={29} weight="bold" />
        </div>
        Botmux Monitor
        <span className="mode">{copy('模拟数据', 'Sample data')}</span>
      </header>
      {(t < 3.5 || t >= 8) && <Office people={people} t={t} />}
      {t > 2.8 && t < 12.6 && <Board people={people} t={t} />}
      {t > 12 && t < 17.3 && <Reply t={t} />}
    </>
  )
}
const root = createRoot(document.getElementById('root')!)
declare global {
  interface Window {
    renderFrame: (t: number) => void
  }
}
window.renderFrame = (t: number) => {
  flushSync(() => root.render(<Film t={t} />))
}
window.renderFrame(0)
