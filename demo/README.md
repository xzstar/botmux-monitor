# Botmux Monitor 演示

六个机器人分布在 Atlas、Nova 和 Luna 三台虚拟设备上。Codex 举手问要测登录页还是全站。用户在飞书确认后，Codex 开始做回归测试，随后发来一条反馈，指出手机键盘挡住了登录按钮。

| 用途 | 中文 | English |
| --- | --- | --- |
| GitHub README · 960 × 540 循环动图 | [GIF](botmux-monitor.gif) | [GIF](botmux-monitor-en.gif) |
| X · 1920 × 1080，30 fps，无声 | [MP4](botmux-monitor.mp4) | [MP4](botmux-monitor-en.mp4) |

短片把四分钟的模拟进展压缩为 20 秒。画面复用正式版的像素工位和搬卡动画，放大了重点信息，并加上对白与字幕。所有会话、设备、回复和测试结果均为虚构。看板只读，演示不会发送飞书消息。

## 离线试用

下载 [index.html](index.html) 并用浏览器打开，默认进入像素办公室。这个文件包含完整界面和虚拟数据，可单独复制到其他电脑上。六个视图都能切换，不需要安装 Botmux、启动服务或连接网络。

1. 点顶部「暂停」，再点 Codex 的工位和任务，查看它正在等你确认什么。
2. 切到「状态看板」，点「下一步」。等机器人把卡片放下，再点一次「下一步」。
3. 点「已回复」栏里的「回归测试」，查看回复和三条进展记录。按 Esc 退出详情，点「重播」回到第一步。

自动播放时每 6 秒切换一次模拟状态。系统开启减少动态效果时，默认使用手动切换。

## X 配文

**中文**

> 我给跑在几台电脑上的 AI 助手搭了个像素办公室。
>
> 要我拿主意的会举手，正在干活的会敲键盘，发完回复还会放一架纸飞机。最喜欢的小细节是，任务换栏时，机器人会亲自把卡片拎过去。
>
> Botmux Monitor，20 秒虚拟数据演示。

**English**

> I built a pixel office for my AI agents across multiple machines.
>
> They raise a hand when they need me, type while they work, and send a paper plane when they reply.
>
> My favorite detail? They carry their own cards across the board.
>
> Botmux Monitor · 20s demo with sample data.

## 重新生成

在仓库根目录执行 `npm ci`。修改 [scenario.ts](scenario.ts) 可以替换虚拟角色和对白。运行 `npm run demo` 重新生成离线网页，构建过程会将正式版的数据接口替换为内存中的 [模拟数据源](feed.ts)。

录制需要 Playwright Chromium、带 libx264 的 FFmpeg 和中文字体。在项目根目录执行以下命令生成两种语言的 MP4 和 GIF。

```sh
npx playwright install chromium
npm run demo:record
npm run demo:record -- --en
```

设置 `DEMO_OUT` 可以指定输出目录。仅检查关键帧时，可运行 `DEMO_OUT=dist/frames npm run demo:record -- --proof`。录制时浏览器断网，脚本会检查两次搬卡动作是否实际触发。
