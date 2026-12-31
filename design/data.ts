export const machines = ['Atlas', 'Nova', 'Luna']
export const bots = [
  ['Codex', 'codex', '#4577db'],
  ['DeepSeek', 'dsh', '#5766ae'],
  ['Claude', 'claude-code', '#d57646'],
  ['Pi', 'pi', '#c65b88'],
  ['Trae', 'traex', '#299b82'],
  ['OpenCode', 'other', '#558796'],
]
export const categories = ['待处理', '执行中', '已回复', '空闲']
export const projects = ['全站回归', '界面设计', '搜索服务', '开发文档']
export const now = 16 * 60 + 48
export const clock = (minute: number) =>
  String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
export type Task = {
  id: number
  project: number
  title: string
  bot: number
  machine: number
  state: number
  start: number
  end: number
  reason: string
  text: string
  next: string
  detail: string
}
export const tasks: Task[] = [
  [
    0,
    '确认测试范围',
    0,
    0,
    0,
    961,
    1006,
    '等待确认',
    '只测试登录页，还是运行全站回归测试？',
    '选择本轮要覆盖的页面范围。',
    '登录页改动涉及公共导航。单页测试约需 1 分钟，全站 24 项用例约需 4 分钟。',
  ],
  [
    1,
    '选择深色配色',
    1,
    1,
    0,
    948,
    999,
    '等待选择',
    '深蓝和深灰两版首页都可以预览了。',
    '选择一种配色作为默认主题。',
    '两版都保留了浅色模式。深蓝版强调导航，深灰版突出内容卡片。',
  ],
  [
    3,
    '核对接口示例',
    2,
    2,
    0,
    916,
    989,
    '等待确认',
    '接口有两种分页方式，入门示例采用哪一种？',
    '确认先介绍页码还是游标。',
    '两种方式的示例都已通过模拟请求验证。页码适合列表，游标适合连续加载。',
  ],
  [
    0,
    '检查移动端布局',
    4,
    1,
    1,
    978,
    1008,
    '检查中',
    '正在对照手机和桌面端的页面截图。',
    '标记小屏幕下被遮挡的按钮。',
    '重点检查输入框获得焦点后，键盘是否遮住登录按钮。',
  ],
  [
    2,
    '对比搜索耗时',
    0,
    2,
    1,
    893,
    1008,
    '运行中',
    '索引已更新，正在对比常用查询的耗时。',
    '汇总两版索引的响应时间。',
    '使用相同的模拟文档和查询列表，分别记录首次查询与重复查询的耗时。',
  ],
  [
    1,
    '检查文字对比度',
    3,
    0,
    1,
    992,
    1008,
    '检查中',
    '导航栏文字已检查，正在核对禁用状态。',
    '标记对比度偏低的颜色组合。',
    '对照两种深色主题下的正文、辅助文字和按钮标签。',
  ],
  [
    3,
    '验证示例代码',
    5,
    1,
    1,
    923,
    1008,
    '运行中',
    '安装示例已通过，正在测试分页读取。',
    '把结果整理成示例清单。',
    '示例只访问本地模拟接口，检查空列表、最后一页和重试提示。',
  ],
  [
    0,
    '整理回归用例',
    1,
    1,
    2,
    870,
    956,
    '已回复',
    '已整理 24 项用例，覆盖登录、搜索和设置。',
    '确认本轮测试范围。',
    '每个用例都附有操作步骤、预期画面和适用的屏幕尺寸。',
  ],
  [
    1,
    '生成主题预览',
    2,
    0,
    2,
    854,
    935,
    '已回复',
    '两种深色主题的预览图已生成。',
    '选择配色并检查文字对比度。',
    '首页、导航栏和表单使用同一组组件，方便逐项比较。',
  ],
  [
    2,
    '构建搜索索引',
    3,
    1,
    2,
    840,
    881,
    '已回复',
    '模拟文档已导入，两版索引均可查询。',
    '运行同一组查询进行对比。',
    '索引使用同一批样例数据，差异仅在分词配置。',
  ],
  [
    2,
    '准备搜索样本',
    5,
    2,
    3,
    795,
    837,
    '空闲',
    '已生成样例文档和 50 条常用查询。',
    '等待新任务。',
    '样例覆盖中英文关键词、组合查询和无匹配结果的情况。',
  ],
  [
    3,
    '整理入门目录',
    4,
    0,
    3,
    788,
    809,
    '空闲',
    '快速开始、接口示例和常见问题已分组。',
    '等待新任务。',
    '目录包含新手安装步骤和按主题浏览的示例入口。',
  ],
].map(([project, title, bot, machine, state, start, end, reason, text, next, detail], id) => ({
  id,
  project,
  title,
  bot,
  machine,
  state,
  start,
  end,
  reason,
  text,
  next,
  detail,
})) as Task[]
export const byState = (state: number, list = tasks) => list.filter((t) => t.state === state)
export const count = (state: number, list = tasks) => byState(state, list).length
// The live execution interval and the last report are distinct in the sample.
export const lastReport = (t: Task) =>
  (({ 3: 1007, 4: 980, 5: 1003, 6: 992 }) as Record<number, number>)[t.id] ?? t.end
export const recent = [...tasks].sort((a, b) => lastReport(b) - lastReport(a) || a.id - b.id)
export const duration = (n: number) =>
  n < 60 ? n + ' 分钟' : Math.floor(n / 60) + ' 小时' + (n % 60 ? ' ' + (n % 60) + ' 分钟' : '')
export const records = (t: Task) =>
  [
    [t.start, '开始执行', t.title],
    [Math.round((t.start + lastReport(t)) / 2), '进展更新', t.detail],
    [lastReport(t), t.reason, t.text],
  ] as const

export const ideas = [
  {
    id: 'A',
    name: '任务收件箱',
    style: '三栏浏览',
    line: '先看谁在等你，再看它需要什么。',
    use: '连续处理请求',
    try: '点击「待处理」，用详情右上角箭头逐条查看需要确认的事项。',
    cost: '同时看很多任务时，右侧详情会占掉一部分列表空间。',
    color: '#355dd4',
    refs: [
      ['Linear Inbox', '收件箱与详情联动', 'https://linear.app/docs/inbox'],
      ['Codex App', '按项目管理多个会话', 'https://openai.com/index/introducing-the-codex-app/'],
      [
        'Misha Kulkin · Dribbble',
        '消息列表的留白与层级',
        'https://dribbble.com/shots/27816043-AI-Powered-SaaS-Dashboard-Inbox-Task-Management',
      ],
    ],
  },
  {
    id: 'B',
    name: '状态看板',
    style: '柔和分栏',
    line: '把卡住的、运行的、已回复的并排看。',
    use: '扫一眼全局',
    try: '按设备筛选，点开任意卡片，再在详情里翻看下一项。',
    cost: '某一列积压时较长，在手机上需要切换状态。',
    color: '#397865',
    refs: [
      [
        'Asana Views',
        '在同一批任务上切换视图',
        'https://asana.com/features/project-management/project-views',
      ],
      ['Linear Board', '按状态分组和折叠列', 'https://linear.app/docs/board-layout'],
      [
        'Vislume · Dribbble',
        '卡片密度与分栏节奏',
        'https://dribbble.com/shots/26697852-Task-Management-Web-App-UI-Kanban-Board-Timeline-Calendar',
      ],
    ],
  },
  {
    id: 'C',
    name: '设备时间线',
    style: '浅色监控',
    line: '把任务放在同一条时间轴上，看每台机器忙了多久。',
    use: '排查卡顿和并行任务',
    try: '切到任意设备，或点时间条，检查任务开始时间和最新状态。',
    cost: '需要可靠的开始时间和状态记录。缺失时应留空。',
    color: '#4264c7',
    refs: [
      [
        'Grafana State timeline',
        '同一时间轴上的状态区间',
        'https://grafana.com/docs/grafana/latest/visualizations/panels-visualizations/visualizations/state-timeline/',
      ],
      ['Buildkite Waterfall', '并行任务耗时', 'https://buildkite.com/docs/pipelines/insights/waterfall'],
      [
        'Orion · Dribbble',
        '深色监控面板的层次',
        'https://dribbble.com/shots/27329871-Orion-DevOps-Monitoring-Dashboard',
      ],
    ],
  },
  {
    id: 'D',
    name: '工作日报',
    style: '浅蓝阅读',
    line: '离开一会儿回来，按时间读完今天的新进展。',
    use: '每天集中看两三次',
    try: '切到「等我处理」或「最新回复」，只读与你有关的变化。',
    cost: '同一任务的多次更新容易分散，需要详情页串起来。',
    color: '#3f68c8',
    refs: [
      [
        'Basecamp Activity',
        '按日期回顾项目动态',
        'https://basecamp.com/updates/a-better-way-to-catch-up-on-project-activity',
      ],
      ['Things Today', '把当天重点放在前面', 'https://culturedcode.com/things/support/articles/4001304/'],
      [
        'Filip Bohm · Dribbble',
        '个人计划页的版面节奏',
        'https://dribbble.com/shots/25683226-Daily-Task-Management-Dashboard',
      ],
    ],
  },
  {
    id: 'E',
    name: '像素办公室',
    style: '像素场景',
    line: '点一台工位上的机器人，看它手里有哪些事。',
    use: '常驻副屏',
    try: '点击不同机器人的工位，右边会切换到它负责的会话。',
    cost: '机器人多时需要分房间。适合常驻展示，密集处理任务会慢一些。',
    color: '#5372bd',
    refs: [
      ['Pixel Agents', '用像素工位表现会话状态', 'https://github.com/pixel-agents-hq/pixel-agents'],
      ['Gather', '空间布局与工位定位', 'https://www.gather.town/virtual-office'],
      ['Agent Virtual Office', '可视化多个机器人的活动', 'https://github.com/KbWen/agent-virtual-office'],
    ],
  },
  {
    id: 'F',
    name: '项目协作图',
    style: '节点画布',
    line: '沿着一件事往下看，找到哪一步正等你。',
    use: '跨机器人追踪同一事项',
    try: '选择项目，点节点查看前后关系。演示连线表示明确的任务交接。',
    cost: '需要真实任务 ID 或派单关系。普通会话只能单独展示。',
    color: '#5a64ad',
    refs: [
      [
        'GitHub Actions',
        '查看任务依赖与执行状态',
        'https://docs.github.com/en/actions/how-tos/monitor-workflows/use-the-visualization-graph',
      ],
      ['React Flow', '节点、连线与画布导航', 'https://reactflow.dev/ui/templates/workflow-editor'],
      ['Linear Swimlanes', '按项目做第二层分组', 'https://linear.app/changelog/2024-04-03-swimlanes'],
    ],
  },
]
