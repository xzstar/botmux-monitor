#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
url="http://127.0.0.1:${PORT:-4391}"
is_monitor_ready() {
  curl --max-time 1 -fsS "$url/api/health" 2>/dev/null | grep -q '"service":"botmux-monitor"'
}
if is_monitor_ready; then
  open "$url/"
  exit 0
fi
if [[ ! -d node_modules ]]; then
  npm ci
fi
npm run build
(
  for i in {1..30}; do
    if is_monitor_ready; then
      open "$url/"
      break
    fi
    sleep 0.25
  done
) &
exec node server.mjs
