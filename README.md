# Botmux Monitor

把多台设备上的 Botmux 会话放进一个只读看板。机器人需要你确认时会举手，开始执行或发来回复时会把任务卡搬到对应的栏里。

![Botmux Monitor 虚拟数据演示。Codex 举手询问测试范围，收到确认后把卡片搬到执行中，再搬到已回复，最后展示测试结果。](demo/botmux-monitor.gif)

**试用演示**　下载 [离线交互版](demo/index.html) 后用浏览器打开，就能用虚拟数据试用六个视图，无需安装 Botmux。另有 [中英文动图和视频](demo/README.md)。

**查看真实会话**　[启动服务](#启动与停止)后打开 [http://127.0.0.1:4391/](http://127.0.0.1:4391/)，也可以在 macOS 双击 `打开看板.command`。启动脚本会先检查已有实例。若由脚本新开服务，关闭对应终端会停止它。

## 查看任务

六个视图共用同一批 Botmux 会话。默认打开收件箱，点顶部导航切换，也可以直接收藏对应的地址。

| 视图 | 使用方式 |
| --- | --- |
| [A 任务收件箱](http://127.0.0.1:4391/#A) | 按状态、分组、机器人或设备筛选。按 / 搜索，宽屏右侧直接读详情。 |
| [B 状态看板](http://127.0.0.1:4391/#B) | 会话跨栏时由对应机器人搬运卡片。点「预览动画」可反复观看独立示例。支持紧凑模式和列表。 |
| [C 设备时间线](http://127.0.0.1:4391/#C) | 选择 1 小时到 30 天的范围，点设备单独查看。柱形小图显示事件分布。长条需要可核对的执行起止时间，圆点只表示事件时间。 |
| [D 工作日报](http://127.0.0.1:4391/#D) | 按浏览器本地日期查看事件。点击日期回到今天。「当前待处理」始终显示最新会话状态，独立于回看的日期。 |
| [E 像素办公室](http://127.0.0.1:4391/#E) | 每台设备按机器人应用分配工位，按会话最高优先级显示状态。待处理举手、执行中敲键盘、已回复放飞纸飞机、空闲或休眠打盹。点击「动作预览」可对照[四种动画](design/previews/office-states.gif)。点工位筛选，再点一次看全员。暂停动画不影响实时更新。 |
| [F 协作图](http://127.0.0.1:4391/#F) | 选择分组、缩放、点节点查看详情。按群 ID 和话题 ID 展示归属，私聊与无群会话单列。连线不推断派单和依赖。 |

- [搬运动画演示](design/previews/carry.gif)使用独立示例。实时动画仅在 B 的分栏视图播放，跟踪同一条会话的状态变化。筛选、排序、初次加载、设备离线与重连不会触发搬运。最多同时展示三张卡片，列表、后台页面和系统开启减少动态效果时直接更新。
- 「待处理」包括请求确认、选仓库、限流和中断等情况。结合最后活动时间判断，旧提示可能已经在其他会话解决。
- 详情显示最新会话状态和进展记录。右上角的上一条 / 下一条沿当前筛选顺序切换。Esc 收起抽屉。日报和设备时间线中的历史事件也会打开该会话的最新详情。
- 群主会话如果已有 Botmux 项目卡，打开本机主控会话详情会按需执行只读的 `botmux project status --session-id … --json`。群、应用、主控会话三个标识都匹配后，展示项目阶段、目标、剩余事项、阻塞和子任务。进度百分比只取 Botmux 返回的数值。详情可见时每 30 秒复查。
- 「历史会话」保留已关闭的会话，以及最近一次成功快照中不再出现的会话。「设备连接」展示采集方式、上一次同步时间和故障状态。

**计数单位是会话。** 机器、飞书应用和会话 ID 共同标识一条记录。相同群名、标题或机器人不会导致合并。同一话题可以关联多个机器人，群主会话也可以服务于多件事。已回复表示 Botmux 记录了本轮回复，不代表复审通过或人工验收。普通空闲、等待下一条输入和休眠不计作待处理。

## 启动与停止

需要 Node.js 22.13 或更高版本及 npm，建议使用当前已验证的 Node.js 25。本机 Dashboard 应已开启，可用 `botmux status` 查看。首次从源码运行时执行以下命令。

```sh
cd botmux-monitor
npm ci
npm start
```

前台运行用 Ctrl+C 退出。若使用下方的 tmux 命令启动后台实例，可用以下命令停止它。

```sh
tmux -L botmux-monitor send-keys -t botmux-monitor C-c
```

也可用下列命令重新构建并在独立 tmux 会话启动。每个数据目录只运行一个实例。

```sh
npm run build
tmux -L botmux-monitor new-session -d -s botmux-monitor -c "$PWD" 'exec node server.mjs'
```

## 数据和接口

| 用途 | 取数方式 |
| --- | --- |
| 会话、话题、状态 | 直接读取每台机器的 `GET /api/sessions?include=taskStatus` |
| 自动更新 | 订阅上游 `GET /events`，收到会话变化后合并通知并重读快照，两次自动事件采集通常至少相隔 2.5 秒。另有 30 秒校准，SSE 断开后改为约 12 秒轮询 |
| 本机摘要 | `botmux observe --include-task`，按应用、会话和同一轮结果时间匹配。无摘要时卡片回退到会话标题或目录名 |
| 平台回退 | `GET /api/machines/{machineId}/sessions`。当上游缺少任务字段，按基础状态保守推断，在详情标记来源 |
| 浏览器 | `GET /api/state` 获取未关闭会话，`GET /events` 首次发送快照，随后推送增量和轻量心跳 |
| 详情与历史 | `GET /api/project?id=…`、`GET /api/archive`、`GET /api/history?id=…&before=…`。id 取 state 或 archive 的完整 id 并做 URL 编码，before 为可选的上一页 next 值，每页 30 条 |
| 时间线和日报 | `GET /api/activity?from=…&to=…` 用毫秒时间戳指定左闭右开区间，最多 31 天，最多返回最新 2000 条事件。优先使用 Botmux 状态时间，缺少时使用该条记录的最后活动时间 |
| 强制刷新 | `POST /api/refresh` 需请求头 `X-Monitor: refresh`，仅重读上游 |

进展记录从本机首次采集开始。重复状态和执行心跳不会新增节点。SSE 只触发快照校准，采集间隙或长时间离线期间可能遗漏中间状态。断线会标明上次成功快照，恢复时重新读取。这里没有飞书全量聊天记录、发消息、派单、执行或验收操作。

## 添加机器

只看本机无需配置。默认显示名为「本机」，可以在机器配置中设置别名。默认使用 `BOTMUX_DASHBOARD_PORT`、`~/.botmux/.dashboard-port` 或端口 7891。可设 `BOTMUX_BIN` 指定本机 CLI，`PORT` 改变看板端口，`MONITOR_DATA_DIR` 指定独立数据目录。

增加设备时，在 `.data/machines.json` 写入机器数组并重启服务。以下为示例，假定第二台机器已通过已有的安全隧道映射到 17891。只直连时省略 platform，平台字段仅在已绑定设备且有授权时使用。

```json
[
  { "id": "local", "name": "Atlas" },
  {
    "id": "node-b",
    "name": "Nova",
    "url": "http://127.0.0.1:17891",
    "platform": {
      "url": "https://platform.example.com",
      "machineId": "REPLACE_WITH_MACHINE_ID",
      "tokenEnv": "BOTMUX_REMOTE_DEVICE_TOKEN"
    }
  }
]
```

- 每个 id 唯一且稳定。local 保留给本机。没有直连入口的远端可只配置 platform。默认允许 HTTPS 根地址和本机回环 HTTP 根地址。禁止把凭据放入 URL。
- 可信局域网内，若设备已开放 Dashboard 匿名只读接口，可在数组中加入 `{"id":"node-b","name":"Nova","url":"http://example-node.local:7891","lanReadOnly":true}`。仅接受单个设备名加 `.local` 的域名，每次连接先检查解析结果为私有 IPv4，只读取会话状态和事件流，不允许携带访问凭据或跟随重定向。HTTP 传输未加密，不能验证设备身份。离开可信网络前请停用此连接，或改用 HTTPS 或 SSH 隧道。
- 直连使用 Dashboard 可用的只读接口。若关闭匿名访问，可给该机器增加 `tokenEnv`，值为服务进程环境中的 Dashboard 令牌变量名。平台的 `tokenEnv` 指向独立的设备 Bearer 凭据。看板不会主动创建、轮换或读取磁盘上的管理员令牌。
- 平台在北京时间 10:00 至 22:00 每分钟轮询，其余时间每 15 分钟轮询。配置了直连地址时每分钟尝试恢复直连。设备之间独立刷新。部署前需用实际平台版本核验身份和响应字段。
- 当前服务只监听 127.0.0.1，不提供远程登录。SQLite 位于 `.data/monitor.sqlite`，包含 Botmux 可见的私聊及群会话标题、标识、回复摘要和状态记录。数据未加密，限本机受信任用户使用。不要共享数据目录或向公网转发看板端口。

## 验证

```sh
npm test
npm run build
npx playwright install chromium
npm run test:ui
```

已有匹配的 Chromium 时可跳过浏览器安装。测试使用本地模拟 Dashboard、平台和 CLI，在独立临时目录里验证状态映射、同群多会话、话题保留、历史分页、断线恢复、实时变化和移动布局，不发真实消息。

接口参考见 [Botmux Dashboard](https://deepcoldy.github.io/botmux/dashboard)、[Botmux 3.87.0 任务状态](https://github.com/deepcoldy/botmux/blob/v3.87.0/src/core/session-task-status.ts)、[群项目卡](https://deepcoldy.github.io/botmux/project-card) 和 [Platform 机器接口](https://github.com/botmux-ai/botmux-platform/blob/main/internal/server/apex.go)。


## 界面预览

`design/index.html` 是离线设计样稿，用固定演示数据对比六种布局。可直接打开，也可运行 `node design/serve.mjs`，通过本机的 [设计页](http://127.0.0.1:4392/) 预览。4391 是实时看板，独立于演示页。运行 `node design/build.mjs` 可重建样稿，`node design/test.mjs` 验证交互，`node design/preview.mjs` 更新桌面与手机截图。
