"""把 hustvisual 宏包里校徽的 TikZ 路径转成 SVG，并单独拆出中心的简标（HUST 艺术字）。

只做几何提取和测量，不改动任何坐标。
用法: python extract_s.py <hustvisual-vi.dtx> <输出目录>
"""

import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

NUM = r"[-+]?\d*\.?\d+"
COORD = rf"\(\s*(?P<x>{NUM})\s*,\s*(?P<y>{NUM})\s*\)"
TOKEN = re.compile(rf"(?P<pt>{COORD})|(?P<kw>controls|and|--|\.\.|cycle)")
CM = re.compile(
    rf"cm=\{{\s*({NUM})\s*,\s*({NUM})\s*,\s*({NUM})\s*,\s*({NUM})\s*,\s*\(\s*({NUM})\s*,\s*({NUM})\s*\)\s*\}}"
)


def parse_tikz_path(body: str):
    """返回子路径列表；每个子路径是 M/L/C/Z 指令序列。"""
    cur_all, pending, state = [], [], None

    def commit(p):
        if not cur_all or cur_all[-1][0] == "Z":
            cur_all.append(("M", p))
            return
        last = cur_all[-1][-1]
        if last == p:
            return  # 曲线起点已经由上一条指令落到这里，不再重复
        cur_all.append(("L", p))

    for m in TOKEN.finditer(body):
        if m.group("pt"):
            p = (float(m.group("x")), float(m.group("y")))
            if state == "end":
                # TikZ 语法：起点 .. controls c1 and c2 .. 终点，终点在第二个 ".." 之后
                if len(pending) == 2:
                    cur_all.append(("C", pending[0], pending[1], p))
                elif len(pending) == 1:
                    cur_all.append(("C", pending[0], p, p))
                pending, state = [p], None
            else:
                pending.append(p)
            continue
        kw = m.group("kw")
        if kw == "controls":
            if pending:
                commit(pending.pop())
            pending, state = [], "ctrl"
        elif kw == "and":
            pass
        elif kw == "--":
            commit(pending.pop())
            pending = []
        elif kw == "..":
            if state == "ctrl":
                state = "end"
        elif kw == "cycle":
            if pending:
                commit(pending.pop())
                pending = []
            cur_all.append(("Z",))
    if pending:
        commit(pending[0])

    out, cur = [], []
    for cmd in cur_all:
        if cmd[0] == "M" and cur:
            out.append(cur)
            cur = []
        cur.append(cmd)
    if cur:
        out.append(cur)
    return out


def flatten(sub, n=24):
    pts, pen = [], None
    for cmd in sub:
        if cmd[0] in ("M", "L"):
            pen = np.array(cmd[1])
            pts.append(pen)
        elif cmd[0] == "C":
            p0, c1, c2, p3 = pen, np.array(cmd[1]), np.array(cmd[2]), np.array(cmd[3])
            for t in np.linspace(0, 1, n + 1)[1:]:
                pts.append((1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t ** 2 * c2 + t ** 3 * p3)
            pen = p3
    return np.array(pts)


def to_svg_d(sub, tx):
    def f(p):
        x, y = tx(p)
        return f"{x:.3f},{y:.3f}"

    d = []
    for cmd in sub:
        if cmd[0] == "M":
            d.append("M" + f(cmd[1]))
        elif cmd[0] == "L":
            d.append("L" + f(cmd[1]))
        elif cmd[0] == "C":
            d.append("C" + f(cmd[1]) + " " + f(cmd[2]) + " " + f(cmd[3]))
        elif cmd[0] == "Z":
            d.append("Z")
    return "".join(d)


def load_emblem(dtx: Path):
    """解析校徽的全部路径，并换算到同一个坐标系（已含 y 翻转）。"""
    text = dtx.read_text(encoding="utf-8", errors="replace")
    blocks = re.findall(r"\\path\[(.*?)\]\n(.*?);", text, flags=re.S)
    paths = []
    for opts, body in blocks:
        cm = CM.search(opts)
        if not cm:
            continue
        a, b, c, d, e, f = (float(v) for v in cm.groups())
        rule = "evenodd" if "even" in opts else "nonzero"
        color = "red" if "hustred" in opts else "gray" if "hustspacegray" in opts else "blue"
        subs = parse_tikz_path(body)
        paths.append({"cm": (a, b, c, d, e, f), "rule": rule, "color": color, "subs": subs})
    return paths


def bbox_of(path):
    pts = np.vstack([flatten(s) for s in path["subs"]])
    a, b, c, d, e, f = path["cm"]
    x = a * pts[:, 0] + c * pts[:, 1] + e
    y = b * pts[:, 0] + d * pts[:, 1] + f
    return x.min(), y.min(), x.max(), y.max()


def main():
    dtx, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    paths = load_emblem(dtx)
    print("路径数", len(paths))
    boxes = [bbox_of(p) for p in paths]
    for i, (p, bb) in enumerate(zip(paths, boxes)):
        print(f"{i:3d} {p['color']:5s} {p['rule']:7s} x {bb[0]:7.3f}..{bb[2]:7.3f}  y {bb[1]:7.3f}..{bb[3]:7.3f}  子路径 {len(p['subs'])}")

    # 简标 = 落在校徽中心、整体宽高比约 1.95 的那几条路径。先看包围盒再定。
    np.save(out / "emblem_boxes.npy", np.array(boxes))


if __name__ == "__main__":
    main()
