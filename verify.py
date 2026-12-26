#!/usr/bin/env python3
"""校验本地镜像：清单中的文件都存在，大小与 SHA-256 和提取时一致。"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MANIFEST = ROOT / "_meta" / "manifest.json"


def digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    if not MANIFEST.exists():
        print(f"清单不存在：{MANIFEST}", file=sys.stderr)
        return 2
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    files = manifest.get("files", [])
    missing, wrong_size, wrong_hash = [], [], []
    for item in files:
        path = ROOT / item["path"]
        if not path.is_file():
            missing.append(item["path"])
            continue
        if path.stat().st_size != item["bytes"]:
            wrong_size.append(item["path"])
            continue
        if digest(path) != item["sha256"]:
            wrong_hash.append(item["path"])
    total = len(files)
    ok = total - len(missing) - len(wrong_size) - len(wrong_hash)
    print(f"清单文件：{total}，通过：{ok}")
    for label, rows in (("缺失", missing), ("大小不符", wrong_size), ("SHA-256 不符", wrong_hash)):
        if rows:
            print(f"{label}（{len(rows)}）：")
            for row in rows[:20]:
                print(f"  {row}")
    if missing or wrong_size or wrong_hash:
        return 1
    print("校验通过。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
