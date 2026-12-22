<p align="center"><img src="docs/pinchy.jpg" width="100%" alt="Pinchy turns your phone into a trackpad, keyboard, presentation remote and file drop for your Mac"></p>

<p align="center"><a href="README.md">简体中文</a>　·　<b>English</b>　·　<a href="https://github.com/jingjingtu/Pinchy/releases/latest">Release notes</a>　·　<a href="https://github.com/jingjingtu/Pinchy/issues">Report an issue</a></p>
<p align="center"><a href="https://github.com/jingjingtu/Pinchy/releases/latest/download/Pinchy-macOS-arm64.dmg"><img width="272" src="docs/download.svg" alt="Download Pinchy for Mac"></a></p>
<p align="center"><a href="https://github.com/jingjingtu/Pinchy/releases/latest/download/Pinchy-macOS-arm64.dmg"><b>Download DMG</b></a>　 · 　<a href="https://github.com/jingjingtu/Pinchy/releases/latest/download/Pinchy-macOS-arm64.zip">ZIP archive</a>　 · 　<a href="https://github.com/jingjingtu/Pinchy/releases/latest/download/SHA256SUMS.txt">Checksums</a><br><sub>Apple Silicon　·　macOS 14 or later　·　Mobile browser</sub></p>

## Your Mac, within thumb’s reach

Walk away from the lectern and advance slides with your phone. Scroll through a recipe without touching the laptop. Send a PDF to your phone on your way out.

**Pinchy** lives in the Mac menu bar. Scan a QR code on the same trusted Wi-Fi network to start controlling your Mac. No phone app, cloud account or API key required. Remote controls and file transfers run over local HTTPS.

<p align="center">
  <img src="docs/pad.png" width="24%" alt="Trackpad gestures">
  <img src="docs/type.png" width="24%" alt="Keyboard and translation">
  <img src="docs/slides.png" width="24%" alt="Slide controls and timer">
  <img src="docs/transfer.png" width="24%" alt="Two-way file transfers">
</p>

| Tool | What you can do |
| --- | --- |
| **Trackpad · 触控板** | Move with one finger, tap to click, hold to drag, scroll with two fingers or tap with two fingers to right-click. Adjust pointer speed. |
| **Keyboard · 键盘** | Focus a field on your Mac and type Chinese, English or emoji on your phone. Send Enter, arrows, Backspace and Esc separately. |
| **Translation · 中英互译** | Translate Chinese ↔ English in the phone keyboard or the Mac’s “Send to phone” panel. Review the translation before replacing or sending text. |
| **Slides · 翻页** | Advance, go back, exit and track elapsed time. Works with slides and PDFs that respond to arrow keys. |
| **Files · 文件** | Send files in either direction. Up to 100 MB each and eight pending files. Temporary copies expire in ten minutes. The latest text or link from your Mac stays available for five minutes. |
| **Media & links** | Adjust system volume, open supported links, search Bilibili movies or watch Apple trailers. Control playback in Pinchy’s own player. |
| **Tencent Meeting** | Create or join meetings on your signed-in Mac. Pinchy reports progress and asks you to handle passwords or waiting rooms on the Mac. |

**Language support.** The interface and task phrases are primarily in Chinese. Both guides are available in English and Chinese. Browsers that support the [Translator API](https://developer.chrome.com/docs/ai/translator-api) can translate text locally after downloading a language pack. On other browsers, choose **Google 翻译 ↗** to view a translation in a new tab and copy it back. Only that explicit action sends the entered text to Google. Keep private text out of the external service.

## From download to your first slide

1. **Install.** Open the [DMG](https://github.com/jingjingtu/Pinchy/releases/latest/download/Pinchy-macOS-arm64.dmg), drag **Pinchy 小钳** to Applications and launch it. The runtime is included. The claw icon in the menu bar reopens the dashboard.
2. **Pair.** Keep the Mac awake and unlocked. Connect both devices to the same trusted Wi-Fi. Scan the dashboard QR code with your phone, or enter the displayed HTTPS address and six-digit code. Codes rotate every five minutes.
3. **Verify.** Pinchy creates a local self-signed certificate. If your browser warns about it, compare the address and SHA-256 fingerprint against **HTTPS · 查看本机证书指纹** in the dashboard. Stop if either differs or cannot be verified.
4. **Allow input.** Choose **开启鼠标与键盘权限** from the menu bar. Enable Pinchy in **System Settings → Privacy & Security → Accessibility**. File sharing works without this permission.
5. **Present.** Start the slideshow and keep its window in front. On your phone, tap **翻页 → 下一页** to advance. The timer runs on the phone.

> **Distribution note**　The current build is ad hoc signed and has not been signed with an Apple Developer ID or notarized by Apple. macOS may block a downloaded copy. Verify the source and checksum, review [Apple’s safety guidance](https://support.apple.com/en-us/102445) or build from source. Keep system protections enabled.

<details>
<summary><b>Home Screen and reconnection</b></summary>

Open the iPhone setup guide under **安装到 iPhone**. In Safari, use **Share → Add to Home Screen** and pair from the new icon. Safari and the Home Screen web app may have separate sessions.

Pinchy trusts one browser for up to 30 days. To switch browsers or repair a connection after an address change, choose **撤销信任并重新配对** and scan again. Guest Wi-Fi may isolate devices.

</details>

<details>
<summary><b>Optional dependencies</b></summary>

Links and movies require Google Chrome and an internet connection. Availability depends on region and account access. A short preview does not count as verified movie playback. Regular browser tabs use the website’s controls.

Tencent Meeting requires its signed-in desktop client, Accessibility and Screen Recording permission. Check audio and video settings before joining. Input and slide controls do not need Screen Recording. Local rules parse commands. Website or desktop client updates can affect automation.

</details>

## Mac dashboard

![Pinchy dashboard with connection status, permissions and file transfers](docs/mac.png)

## Privacy and control

- The Mac dashboard listens on loopback at `127.0.0.1:8765`. The phone connects over LAN HTTPS on port `8766`. Do not expose these ports to the public internet.
- The paired browser can control an unlocked Mac. Revoke trust if you lose or lend your phone. Select **退出并断开连接** to stop the service. Never type passwords through the remote keyboard.
- The Mac persists a digest of the pairing credential. Temporary files expire automatically. Downloaded copies remain on the receiving device. The Mac retains up to 300 task summaries in `~/Library/Application Support/Pinchy`.
- Movie charts and third-party websites use the internet. Redact QR codes, pairing codes, meeting IDs, filenames and local addresses from issue reports.

## Built with

| Layer | Implementation |
| --- | --- |
| macOS | Swift, AppKit, Core Graphics, Accessibility and Vision for meeting UI recognition |
| Local service | Node.js, HTTPS, secure HTTP-only cookies, QR pairing and streamed file transfers |
| Browser | Vanilla JavaScript, CSS, Pointer Events, Web App Manifest and browser translation |
| Automation | Playwright Core drives Chrome and checks video duration, frames and playback progress |

<details>
<summary><b>Run and build from source</b></summary>

Install Node.js 22+ and Xcode Command Line Tools on an Apple Silicon Mac.

```sh
git clone https://github.com/jingjingtu/Pinchy.git
cd Pinchy
npm ci --ignore-scripts
npm test
swiftc mac/Input.swift -o mac/input
swiftc mac/bridge.swift -o mac/bridge
npm start
```

Open the [local dashboard](http://127.0.0.1:8765/admin). Source builds use `private/` for local data. Run `npm run build:mac` to create the app and ZIP in `dist/`.

</details>

No open-source license has been selected. The logo and character artwork are separate brand assets. Third-party components retain their own licenses.
