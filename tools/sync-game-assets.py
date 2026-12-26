"""Refresh just the game entry and classic scripts used by the Pages build."""
import csv
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
META = ROOT / "_meta"
manifest = META / "manifest.json"
data = json.loads(manifest.read_text(encoding="utf-8"))
html = (ROOT / "index.html").read_text(encoding="utf-8")
scripts = re.findall(r'<script src="(game/[^"?]+\.js)', html)
modules = {p.relative_to(ROOT).as_posix() for p in (ROOT / "game").rglob("*.js")}
if set(scripts) != modules or len(scripts) != len(modules):
    raise SystemExit(f"检查 index.html 的重复、缺失或未加载模块 {set(scripts) ^ modules}")

files = [item for item in data["files"] if not item["path"].startswith("game/")]
entry = next(i for i, item in enumerate(files) if item["path"] == "game.js")
files[entry]["note"] = "离线游戏启动入口，按 index.html 声明的依赖顺序加载 game/ 下的经典脚本。"
files[entry+1:entry+1] = [
    dict(path=path, scope="game-static", media="JS 脚本", bytes=0, sha256="",
         content_type=files[entry]["content_type"], status="offline-added",
         source_url=None, note="离线游戏模块")
    for path in sorted(modules)
]
for item in files:
    path = item["path"]
    if path in modules or path in ("index.html", "game.js"):
        content = (ROOT / path).read_bytes()
        item.update(bytes=len(content), sha256=hashlib.sha256(content).hexdigest())


def totals(items):
    return {"files": len(items), "bytes": sum(item["bytes"] for item in items)}


data["files"] = files
data["total_bytes"] = totals(files)["bytes"]
data["counts"]["total_resources"] = len(files)
for name in data["scopes"]:
    subset = [item for item in files if item["scope"] == name]
    data["scopes"][name] = totals(subset)
    if name == "game-static":
        data["counts"]["game_static"] = len(subset)
        for media in data["game_static_by_media"]:
            data["game_static_by_media"][media] = totals([item for item in subset if item["media"] == media])

manifest.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
with (META / "resources.csv").open("w", newline="", encoding="utf-8-sig") as stream:
    columns = "path scope status media bytes sha256 content_type source_url note".split()
    writer = csv.DictWriter(stream, fieldnames=columns, lineterminator="\n")
    writer.writeheader()
    writer.writerows(files)
(META / "SHA256SUMS").write_text(
    "".join(f"{item['sha256']}  {item['path']}\n" for item in files), encoding="utf-8"
)
print(data["scopes"], data["game_static_by_media"]["JS 脚本"], totals(files))
