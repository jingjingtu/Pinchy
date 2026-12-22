import { readFileSync } from 'node:fs'
import { isIPv4 } from 'node:net'
const readIcon=()=>readFileSync(new URL('../public/icon-180.png',import.meta.url)).toString('base64')

// The URL contains only a LAN location. Pairing always happens in the installed web clip.
export function webClip(ip,port){
 if (!isIPv4(ip)||!Number.isInteger(port)||port<1||port>65535) throw Error('无效的局域网地址')
 const url='https://'+ip+':'+port+'/'
 return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
 <key>PayloadType</key><string>Configuration</string>
 <key>PayloadIdentifier</key><string>local.pinchy.remote</string>
 <key>PayloadUUID</key><string>BB4FCE47-D6BC-420D-B52A-75343F85506F</string>
 <key>PayloadVersion</key><integer>1</integer>
 <key>PayloadDisplayName</key><string>Pinchy 小钳 · 主屏幕快捷方式</string>
 <key>PayloadDescription</key><string>只添加一个可移除的 Pinchy 小钳网页图标。打开后连接 Mac 的局域网地址 ${url}，需要在手机上输入配对码。</string>
 <key>PayloadRemovalDisallowed</key><false/>
 <key>PayloadContent</key>
 <array>
  <dict>
   <key>PayloadType</key><string>com.apple.webClip.managed</string>
   <key>PayloadIdentifier</key><string>local.pinchy.remote.webclip</string>
   <key>PayloadUUID</key><string>37703B26-24A9-4EF4-B716-41A4DD443CD1</string>
   <key>PayloadVersion</key><integer>1</integer>
   <key>PayloadDisplayName</key><string>Pinchy 小钳</string>
   <key>Label</key><string>Pinchy 小钳</string>
   <key>URL</key><string>${url}</string>
   <key>IsRemovable</key><true/>
   <key>FullScreen</key><true/>
   <key>Precomposed</key><true/>
   <key>Icon</key><data>${readIcon()}</data>
  </dict>
 </array>
</dict>
</plist>
`
}
