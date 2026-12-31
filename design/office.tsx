import { bots, tasks } from './data'
import { Room } from '../src/Room'
const people = bots.map(([name], i) => {
  const status = Math.min(...tasks.filter((t) => t.bot === i).map((t) => t.state))
  return {
    id: String(i),
    name,
    label: name,
    suit: i,
    kind: 'st' + status,
    motion: ['needs_you', 'working', 'delivered', 'idle'][status],
  }
})
export function OfficeScene({ active, select }: { active: number; select: (n: number) => void }) {
  return (
    <Room people={people} selected={String(active)} select={(id) => select(id === '' ? -1 : Number(id))} />
  )
}
