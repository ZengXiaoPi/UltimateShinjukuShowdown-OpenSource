#!/usr/bin/env python3
"""本地静态服务器：打开已完全离线化的 B 站 Toy 游戏镜像。"""

from __future__ import annotations

import argparse
import http.server
import webbrowser
from functools import partial
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# The page also carries this policy in a meta tag. Sending it as a response header
# keeps the offline guarantee when the bundled server is used.
CSP = (
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; "
    "font-src 'self' data:; frame-src 'none'; worker-src 'self' blob:; object-src 'none'; "
    "base-uri 'self'; form-action 'none'"
)


class Handler(http.server.SimpleHTTPRequestHandler):
    """入口重新验证，静态素材允许条件请求。"""

    def end_headers(self) -> None:
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "private, no-cache")
        super().end_headers()


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve the offline Bilibili Toy mirror locally.")
    parser.add_argument("--host", default="127.0.0.1", help="监听地址，默认 127.0.0.1")
    parser.add_argument("--port", type=int, default=8000, help="监听端口，默认 8000")
    parser.add_argument("--open", action="store_true", help="启动后自动打开浏览器")
    args = parser.parse_args()

    handler = partial(Handler, directory=str(ROOT))
    try:
        server = http.server.ThreadingHTTPServer((args.host, args.port), handler)
    except OSError as exc:
        raise SystemExit(f"端口 {args.port} 启动失败：{exc}")

    url = f"http://{args.host}:{args.port}/"
    print(f"资源目录：{ROOT}")
    print(f"游戏入口：{url}")
    print("离线模式：页面只加载本地资源。")
    print("按 Ctrl+C 停止。")
    if args.open:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
