import { useEffect, useRef } from 'react'
import { Robot, X } from '@phosphor-icons/react'
import { Stage } from './Room'
import { label } from './data'
const examples = [
  ['needs_you', 2, '举手提醒'],
  ['working', 4, '敲键盘'],
  ['delivered', 0, '放飞纸飞机'],
  ['idle', 1, '打盹'],
] as const

export function OfficePreview({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className="office-demo"
      aria-label="工位动作预览"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <div className="line">
          <h2>
            <Robot size={22} />
            工位动作预览
          </h2>
          <button className="icon" onClick={close} aria-label="关闭预览">
            <X />
          </button>
        </div>
        <div className="samples">
          {examples.map(([kind, suit, action]) => (
            <div className={kind} key={kind}>
              <h3>
                <i />
                {label(kind)} <small>{action}</small>
              </h3>
              <Stage width={120} height={84} sample places={[{ x: 60, y: 51, suit, kind }]} paused={false} />
            </div>
          ))}
        </div>
        <small>同一机器人有多条会话时，工位优先显示待处理和执行中的状态。</small>
      </section>
    </dialog>
  )
}
