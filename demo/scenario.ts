import { CheckCircle, HourglassSimple, MoonStars, PlayCircle } from '@phosphor-icons/react'

// A standalone set. No app bootstrap, feed, device configuration or session history.
const en = document.documentElement.lang === 'en'
export const copy = (zh: string, english: string) => (en ? english : zh)
export const states = [
  { kind: 'needs_you', title: copy('待处理', 'Needs you'), Icon: HourglassSimple },
  { kind: 'working', title: copy('执行中', 'Working'), Icon: PlayCircle },
  { kind: 'delivered', title: copy('已回复', 'Replied'), Icon: CheckCircle },
  { kind: 'idle', title: copy('空闲', 'Idle'), Icon: MoonStars },
]
const cast = [
  ['Codex', 'codex', 'Atlas', 0, copy('回归测试', 'Regression tests'), copy('确认测试范围', 'Confirm scope')],
  [
    'DeepSeek',
    'dsh',
    'Nova',
    1,
    copy('搜索性能优化', 'Search speed'),
    copy('分析慢查询', 'Profiling queries'),
  ],
  ['Claude', 'claude-code', 'Luna', 2, copy('更新日志', 'Release notes'), copy('草稿已发出', 'Draft sent')],
  ['Pi', 'pi', 'Nova', 3, copy('首页插图', 'Homepage art'), copy('等待新任务', 'Standing by')],
  ['Trae', 'traex', 'Luna', 0, copy('深色模式', 'Dark mode'), copy('选择配色方案', 'Pick a palette')],
  ['OpenCode', 'other', 'Atlas', 3, copy('接口文档', 'API docs'), copy('等待新任务', 'Standing by')],
] as const
export const events = [
  {
    at: 0,
    time: '14:26',
    title: copy('Codex 在等你确认测试范围', 'Codex needs your input'),
    note: copy('只测登录页，还是测全站？', 'Login page or the whole site?'),
  },
  {
    at: 5.5,
    time: '14:27',
    title: copy('你在飞书回复「测全站」', 'You reply in chat, “Test the whole site.”'),
    note: copy('开始全站回归测试', 'Full regression suite started'),
  },
  {
    at: 9.2,
    time: '14:30',
    title: copy('Codex 发来了测试结果', 'Codex sent the results'),
    note: copy('已回复测试结果', 'Test results sent'),
  },
]
export function team(step: number) {
  return cast.map(([name, cli, host, state, label, note], suit) => {
    const kind = states[suit === 0 ? step : state].kind
    const info =
      suit !== 0 || step === 0
        ? note
        : step === 1
          ? copy('正在测试全站', 'Testing all pages')
          : copy('发现 1 个问题', '1 issue found')
    return { id: cli, cli, name, host, label, suit, kind, info }
  })
}
