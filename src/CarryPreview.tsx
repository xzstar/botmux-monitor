import { useEffect, useRef, useState } from 'react'
import { ArrowCounterClockwise, Robot, X } from '@phosphor-icons/react'
import { Avatar } from './art'
import { MovingLanes } from './Carry'
import { label } from './data'

// This example has its own card and no access to the live feed.
export function CarryPreview({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [run, setRun] = useState(0)
  const [arrived, setArrived] = useState(false)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  useEffect(() => {
    const timer = setTimeout(() => setArrived(true), 550)
    return () => clearTimeout(timer)
  }, [run])
  const lane = arrived ? 'delivered' : 'working'
  return (
    <dialog
      ref={ref}
      className="carry-demo"
      aria-label="搬运动画预览"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <div className="line">
          <h2>
            <Robot size={21} />
            搬运动画预览
          </h2>
          <button className="icon" aria-label="关闭预览" onClick={close}>
            <X />
          </button>
        </div>
        <MovingLanes key={run} layout="demo" columns={new Map([['sample', lane]])}>
          {['working', 'delivered'].map((k) => (
            <section className={'lane ' + k} key={k}>
              <h3>
                <i />
                {label(k)} <small>{k === lane ? 1 : 0}</small>
              </h3>
              <div className="pile">
                {k === lane && (
                  <article className={'card ' + k} data-task="sample" data-cli="codex">
                    <div className="meta">
                      <span>演示任务</span>
                      <time>刚刚</time>
                    </div>
                    <h2 className="ell">整理今日工作日报</h2>
                    <div className="description">
                      {arrived ? '日报已整理好，已发送本轮回复。' : '正在汇总两台设备上的任务进展。'}
                    </div>
                    <footer>
                      <Avatar cli="codex" />
                      <span>Codex</span>
                      <span className="deviceName">Atlas</span>
                    </footer>
                  </article>
                )}
              </div>
            </section>
          ))}
        </MovingLanes>
        <div className="line">
          <small>
            {matchMedia('(prefers-reduced-motion: reduce)').matches
              ? '系统已开启减少动态效果，仅切换状态。'
              : '仅作演示，不会改变真实会话。'}
          </small>
          <button
            className="plain"
            onClick={() => {
              setArrived(false)
              setRun((n) => n + 1)
            }}
          >
            <ArrowCounterClockwise />
            重播
          </button>
        </div>
      </section>
    </dialog>
  )
}
