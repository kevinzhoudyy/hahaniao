#!/usr/bin/env bash
# 启动本地开发服务器。用法: ./tools/serve.sh [端口]
set -euo pipefail
cd "$(dirname "$0")/../src"
PORT="${1:-8766}"
echo "哈哈鸟已启动: http://localhost:${PORT}/"
exec python3 -m http.server "$PORT"
