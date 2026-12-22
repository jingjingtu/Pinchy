#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
umask 077
if curl -fsS --max-time 2 http://127.0.0.1:8765/ready 2>/dev/null | grep -q Pinchy; then
 open http://127.0.0.1:8765/admin
 exit 0
fi
if [[ -d "dist/Pinchy 小钳.app" ]]; then
 open "dist/Pinchy 小钳.app"
 exit 0
fi
if ! command -v node >/dev/null;then echo "请先安装 Node.js 22 或更新版本。";exit 1;fi
if [[ ! -d node_modules/playwright-core || ! -d node_modules/qrcode ]];then
 npm ci --ignore-scripts --no-audit --no-fund
fi
if [[ ! -x mac/input || mac/Input.swift -nt mac/input ]];then swiftc mac/Input.swift -o mac/input;fi
if [[ ! -x mac/bridge || mac/bridge.swift -nt mac/bridge ]];then
 swiftc mac/bridge.swift -o mac/bridge || echo "未编译会议组件，其余功能仍可使用。"
fi
(sleep 1.5;open http://127.0.0.1:8765/admin) &
echo "请保持终端打开。按 Control+C 停止 Pinchy 小钳。"
exec node server.mjs
