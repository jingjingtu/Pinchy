<p align="center">
  <img src="docs/pinchy.jpg" width="100%" alt="Pinchy 小钳，手机里的 Mac 触控板、键盘、翻页器和文件传输工具">
</p>

<p align="center"><b>简体中文</b>　·　<a href="README.en.md">English</a>　·　<a href="https://github.com/jingjingtu/Pinchy/releases/latest">更新日志</a>　·　<a href="https://github.com/jingjingtu/Pinchy/issues">反馈问题</a></p>
<p align="center"><a href="https://github.com/jingjingtu/Pinchy/releases/latest/download/Pinchy-macOS-arm64.dmg"><img width="272" src="docs/download-zh.svg" alt="下载 Mac 安装包"></a></p>
<p align="center"><a href="https://github.com/jingjingtu/Pinchy/releases/latest/download/Pinchy-macOS-arm64.dmg"><b>下载 DMG</b></a>　 · 　<a href="https://github.com/jingjingtu/Pinchy/releases/latest/download/Pinchy-macOS-arm64.zip">ZIP 便携包</a>　 · 　<a href="https://github.com/jingjingtu/Pinchy/releases/latest/download/SHA256SUMS.txt">校验值</a><br><sub>Apple 芯片 Mac　·　macOS 14 或更新版本　·　手机浏览器扫码连接</sub></p>

## 一部手机，遥控你的 Mac

把 **Pinchy 小钳** 装在 Mac 上。手机和电脑连上同一个可信 Wi-Fi，扫一下菜单栏控制台里的二维码，手机浏览器就能变成遥控器。手机免安装，也不用注册。

演示时，点底栏的 **触控板**，滑动手指指向图表。点 **翻页** 继续讲，结束后切到 **文件**，把讲稿带回手机。打开 **键盘** 输入时，底栏会自动收起。切到别的页面再回来，没发出的文字还在。

<p align="center">
  <img src="docs/home.png" width="19%" alt="首页与快捷指令">
  <img src="docs/pad.png" width="19%" alt="触控板手势">
  <img src="docs/type.png" width="19%" alt="键盘与中英互译">
  <img src="docs/slides.png" width="19%" alt="幻灯片翻页与计时">
  <img src="docs/transfer.png" width="19%" alt="双向文件传输">
</p>

[中文海报](docs/poster.jpg)　·　[英文海报](docs/poster-en.jpg)

| 功能 | 可以怎么用 |
| --- | --- |
| **首页** | 发网页链接、调节 Mac 音量，也可以直接点「热门电影」「创建会议」或「加入会议」。 |
| **触控板** | 单指移动、轻点左键、双击、长按拖动。双指滚动或轻点右键，指针速度随手调。 |
| **键盘** | 在 Mac 选好输入框，用手机输入中文、英文和表情。回车、方向键、退格和 Esc 可单独发送。 |
| **中英互译** | 在手机「键盘」或 Mac「发到手机」输入文字，展开「中英互译」。可切换方向，查看译文后再决定是否使用。 |
| **演示翻页** | 上一页、下一页、退出放映和独立计时器。适用于支持左右方向键的幻灯片和 PDF。 |
| **文件与文字** | 双向传文件，每个最多 100 MB、最多暂存 8 个，10 分钟过期。电脑发来的最新一条文字或链接保留 5 分钟。 |
| **影音与网页** | 调节系统音量，在 Mac 打开支持的网站链接，查找 B 站电影、播放 Apple 预告，控制小钳播放器。 |
| **腾讯会议** | 发送「创建腾讯会议」或「加入腾讯会议，会议号……」。小钳同步执行进度，遇到密码或等候室时提示你在 Mac 处理。 |

**翻译怎么处理文字？** 支持 [Translator API](https://developer.chrome.com/docs/ai/translator-api) 的浏览器可在本机翻译，首次使用可能需要下载语言包。手机浏览器没有这项能力时，可点「Google 翻译 ↗」在新页面查看译文，复制后粘贴回来。只有主动点击这个外部入口才会把输入内容交给 Google。请勿提交敏感文字。应用界面和任务指令目前以中文为主，使用指南提供中英双语。

## 从扫码到第一次翻页

1. **安装小钳。** 打开 [DMG](https://github.com/jingjingtu/Pinchy/releases/latest/download/Pinchy-macOS-arm64.dmg)，将「Pinchy 小钳」拖进「应用程序」，双击启动。点菜单栏虾钳可以随时打开控制台。运行时已随包提供。
2. **连接手机。** 保持 Mac 解锁、两端连接同一个可信 Wi-Fi。用手机相机扫控制台二维码，或打开控制台上的 HTTPS 地址，输入六位配对码。配对码每 5 分钟更新。
3. **核对证书。** 手机首次访问时可能提示本地自签证书未受信任。在 Mac 展开「HTTPS · 查看本机证书指纹」，将地址及 SHA-256 指纹与手机浏览器显示的证书逐项比对。无法核实或不一致时停止连接。
4. **开启遥控。** 在菜单栏点「开启鼠标与键盘权限」，在「系统设置 → 隐私与安全性 → 辅助功能」中允许小钳。只传文件可以跳过这步。
5. **试着翻一页。** 在 Mac 开始放映，让演示窗口保持在前台。在手机底栏点「翻页」，再点「下一页」。点「开始计时」可在手机上查看用时。

> **安装提示**　当前发行包使用本地临时签名，尚未通过 Apple Developer ID 签名与公证。macOS 可能阻止打开。请先核实来源与校验值，参阅 [Apple 的应用安全说明](https://support.apple.com/zh-cn/102445)，或按下文从源码构建。无需关闭系统安全保护。

<details>
<summary><b>怎样添加到 iPhone 主屏幕？连接不上怎么办？</b></summary>

在 Mac 展开「安装到 iPhone」，用 Safari 打开引导中的地址，点「共享 → 添加到主屏幕」。从新图标打开并输入六位配对码。主屏幕与 Safari 标签页可能使用独立的登录状态。

一次信任一个浏览器，最长 30 天。切换设备、地址变化或清除浏览器数据后，点 Mac 上的「撤销信任并重新配对」再扫码。请确认两端能互访，访客 Wi-Fi 可能隔离设备。

</details>

<details>
<summary><b>什么时候需要 Chrome、腾讯会议或额外权限？</b></summary>

网页和电影功能需要 Google Chrome 和联网。网站决定片库、会员及地区权限。指定电影若只获得短片或试看，小钳会提示在常用 Chrome 中确认。普通网页由网站控制，手机播放按钮只控制小钳自己的播放窗口。

会议功能需要登录腾讯会议，并授予辅助功能和屏幕录制权限。入会前请核对客户端音视频设置。触控板、键盘、翻页无需屏幕录制。任务指令由本地规则识别，第三方网站与应用改版可能影响自动操作。

</details>

## Mac 控制台

在这里查看手机连接状态和遥控权限。想把网页带走，就把链接粘贴到「发到手机」，点击发送。手机底栏点「首页」，就能[看到 Mac 发来的链接](docs/phone.png)。

![Pinchy 控制台，查看设备、授权状态、文件与任务记录](docs/mac.png)

## 数据与权限

遥控指令和文件通过局域网 HTTPS 传输。

- 控制台只在 Mac 本机的 `127.0.0.1:8765` 开放。手机通过局域网 HTTPS 端口 `8766` 连接。请勿把端口映射到公网。
- 已配对的浏览器能控制解锁的 Mac。手机遗失或转交他人时，请在控制台撤销信任。菜单栏「退出并断开连接」可停止服务。请勿通过遥控键盘输入密码。
- 配对凭据以摘要持久化。临时文件保存在 Mac，过期后从暂存区清除，已下载的副本由接收方管理。本地保留最近 300 条任务摘要。应用数据位于 `~/Library/Application Support/Pinchy`。
- 电影榜单和第三方网页需要联网。反馈问题时请遮住二维码、配对码、会议号、私人文件名和访问地址。

## 技术栈

| 层 | 实现 |
| --- | --- |
| Mac 菜单栏与输入 | Swift、AppKit、Core Graphics。辅助功能负责鼠标与键盘事件，Vision 辅助识别会议界面。 |
| 本地服务 | Node.js、HTTPS、Secure / HttpOnly Cookie、二维码配对与流式文件传输。 |
| 手机与控制台 | 原生 JavaScript、CSS、Pointer Events、Web App Manifest 和浏览器翻译能力。 |
| 浏览器自动化 | Playwright Core 驱动本机 Chrome，检查视频画面、时长与播放进度。 |

<details>
<summary><b>从源码运行与构建</b></summary>

在 Apple 芯片 Mac 安装 Node.js 22+ 和 Xcode Command Line Tools，然后运行以下命令。

```sh
git clone https://github.com/jingjingtu/Pinchy.git
cd Pinchy
npm ci --ignore-scripts
npm test
swiftc mac/Input.swift -o mac/input
swiftc mac/bridge.swift -o mac/bridge
npm start
```

打开 [本机控制台](http://127.0.0.1:8765/admin)。源码版数据在 `private/`。运行 `npm run build:mac` 可构建包含 Node.js 运行时的应用和 ZIP，产物位于 `dist/`。

</details>

目前未指定开源许可证。品牌图标与角色为独立素材，第三方组件遵循各自许可证。
