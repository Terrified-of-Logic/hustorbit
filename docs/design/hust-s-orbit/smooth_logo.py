"""平滑 Hustorbit-logo.svg 里标记的两条曲线（新月弧那条、右下那条），文字和行星不动。

做法和 HUST-S 一样：保留节点、把每个节点两侧的切线统一成一条，再按原曲线采样做手柄
长度的最小二乘拟合；右端那个很小的回转尖点合并掉，换成一整段圆弧状收口。

用法: python smooth_logo.py <输入.svg> <输出.svg> <输出目录>
"""

import math
import re
import sys
from pathlib import Path

import numpy as np

NUM = r"[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?"
CMDS = "MmLlCcZz"


def cubic(p0, c1, c2, p3, n=80):
    t = np.linspace(0, 1, n + 1)[:, None]
    p0, c1, c2, p3 = (np.array(v, float) for v in (p0, c1, c2, p3))
    pts = (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t ** 2 * c2 + t ** 3 * p3
    d1 = 3 * (1 - t) ** 2 * (c1 - p0) + 6 * (1 - t) * t * (c2 - c1) + 3 * t ** 2 * (p3 - c2)
    d2 = 6 * (1 - t) * (c2 - 2 * c1 + p0) + 6 * t * (p3 - 2 * c2 + c1)
    return pts, d1, d2


def sample_targets(seg_list, n=70):
    pts = []
    for seg in seg_list:
        if seg[0] == "C":
            p, _, _ = cubic(seg[1], seg[2], seg[3], seg[4])
        else:
            p = np.array([seg[1], seg[4]], float)
        pts.append(p if not pts else p[1:])
    pts = np.vstack(pts)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    s = np.linspace(0, d[-1], n)
    return np.stack([np.interp(s, d, pts[:, 0]), np.interp(s, d, pts[:, 1])], axis=1)


def fit_handles(p0, p3, t0, t1, target):
    p0, p3 = np.array(p0, float), np.array(p3, float)
    t = np.linspace(0, 1, len(target))[:, None]
    b0, b1, b2, b3 = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3
    base = (b0 + b1) * p0 + (b2 + b3) * p3
    r = target - base
    b1, b2 = b1[:, 0], b2[:, 0]
    A = np.array(
        [
            [np.sum(b1 ** 2), -np.sum(b1 * b2) * float(np.dot(t0, t1))],
            [-np.sum(b1 * b2) * float(np.dot(t0, t1)), np.sum(b2 ** 2)],
        ]
    )
    rhs = np.array([np.sum(b1 * (r @ t0)), -np.sum(b2 * (r @ t1))])
    a1, a2 = np.linalg.solve(A, rhs)
    ch = np.linalg.norm(p3 - p0)
    return max(0.2, min(a1, 0.62 * ch)), max(0.2, min(a2, 0.62 * ch))


def parse_path(d):
    """只处理 m/l/c/z（这两个路径只用到这些），返回绝对坐标段。"""
    toks = re.findall(rf"[MmLlCcZz]|{NUM}", d)
    i, cmd = 0, None
    cur = (0.0, 0.0)
    start = None
    segs = []
    while i < len(toks):
        t = toks[i]
        if t in list(CMDS):
            cmd = t
            i += 1
            if cmd in "Zz":
                if start is not None and math.dist(cur, start) > 1e-6:
                    segs.append(("L", cur, None, None, start))
                cur = start
            continue
        if cmd in "Mm":
            x, y = float(toks[i]), float(toks[i + 1])
            i += 2
            if cmd == "m":
                x, y = cur[0] + x, cur[1] + y
            cur = (x, y)
            start = cur
            cmd = "l" if cmd == "m" else "L"
            continue
        if cmd in "Ll":
            x, y = float(toks[i]), float(toks[i + 1])
            i += 2
            if cmd == "l":
                x, y = cur[0] + x, cur[1] + y
            segs.append(("L", cur, None, None, (x, y)))
            cur = (x, y)
            continue
        if cmd in "Cc":
            v = [float(toks[i + k]) for k in range(6)]
            i += 6
            pts = [(v[0], v[1]), (v[2], v[3]), (v[4], v[5])]
            if cmd == "c":
                pts = [(cur[0] + p[0], cur[1] + p[1]) for p in pts]
            segs.append(("C", cur, pts[0], pts[1], pts[2]))
            cur = pts[2]
            continue
        raise SystemExit(f"unexpected token {t}")
    return segs


def tangents(segs):
    tin, tout = [], []
    for k, s in enumerate(segs):
        prev = segs[k - 1] if k else segs[-1]
        n = np.array(s[1], float)
        vin = n - np.array(prev[3] if prev[0] == "C" else prev[1], float)
        nv = np.linalg.norm(vin)
        if nv < 1e-9:  # 手柄退化时退回弦方向
            vin = n - np.array(prev[1], float)
            nv = np.linalg.norm(vin)
        vin = vin / nv if nv > 1e-12 else np.array([1.0, 0.0])
        vout = (np.array(s[2], float) if s[0] == "C" else np.array(s[4], float)) - n
        nv = np.linalg.norm(vout)
        if nv < 1e-9:
            vout = np.array(s[4], float) - n
            nv = np.linalg.norm(vout)
        vout = vout / nv if nv > 1e-12 else np.array([1.0, 0.0])
        tin.append(vin)
        tout.append(vout)
    return tin, tout


def report(name, segs):
    tin, tout = tangents(segs)
    print(f"--- {name}: {len(segs)} 段")
    for k, s in enumerate(segs):
        a = math.degrees(math.atan2(tin[k][0] * tout[k][1] - tin[k][1] * tout[k][0],
                                    tin[k][0] * tout[k][0] + tin[k][1] * tout[k][1]))
        if abs(a) > 1.0:
            print(f"  node {k:2d} ({s[1][0]:8.2f},{s[1][1]:8.2f}) 拐 {a:+7.1f}")
    mx, at = 0, None
    for k, s in enumerate(segs):
        if s[0] != "C":
            continue
        pts, d1, d2 = cubic(s[1], s[2], s[3], s[4], 200)
        sp = np.linalg.norm(d1, axis=1)
        kk = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]) / np.maximum(sp, 1e-9) ** 3
        j = int(np.argmax(kk))
        if kk[j] > mx:
            mx, at = kk[j], (k, round(pts[j][0], 2), round(pts[j][1], 2))
    print(f"  κ max {mx:.3f}（半径 {1/mx:.2f}）在段 {at[0]} ({at[1]},{at[2]})")


def smooth(segs, drops, corner_idx):
    """segs 是闭合轮廓（首尾相接）。drops 要合并掉的节点；corner_idx 保留尖角的节点。"""
    n0 = len(segs)
    anchors = [i for i in range(n0) if i not in drops]
    n = len(anchors)
    nodes = [segs[i][1] for i in anchors]
    tin, tout = tangents(segs)

    tans = []
    for i in anchors:
        if i in corner_idx:
            tans.append(("corner", tin[i], tout[i]))
        else:
            v = tin[i] + tout[i]
            tans.append(v / np.linalg.norm(v))

    spans = []
    for k in range(n):
        k2 = (k + 1) % n
        p0, p3 = np.array(nodes[k], float), np.array(nodes[k2], float)
        tk, tk2 = tans[k], tans[k2]
        t0 = np.array(tk[2] if isinstance(tk, tuple) else tk, float)
        t1 = np.array(tk2[1] if isinstance(tk2, tuple) else tk2, float)
        # 该段覆盖的原线段
        cur = anchors[k]
        grp = [segs[cur]]
        while (cur + 1) % n0 != anchors[k2]:
            cur = (cur + 1) % n0
            grp.append(segs[cur])
        if all(s[0] == "L" for s in grp):
            spans.append(("L", p0, None, None, p3))
            continue
        pts = sample_targets(grp)
        a1, a2 = fit_handles(p0, p3, t0, t1, pts)
        spans.append(("C", p0, p0 + a1 * t0, p3 - a2 * t1, p3))
    return spans


def to_d(spans):
    def f(p):
        return f"{p[0]:.3f},{p[1]:.3f}"

    parts = [f"M{f(spans[0][1])}"]
    for s in spans:
        if s[0] == "C":
            parts.append(f"C{f(s[2])} {f(s[3])} {f(s[4])}")
        else:
            parts.append(f"L{f(s[4])}")
    return "".join(parts)


def replace_d(svg, elem_id, new_d):
    i = svg.index(f'id="{elem_id}"')
    s = svg.rindex("<path", 0, i)
    e = svg.index("/>", i)
    elem = svg[s:e]
    m = re.search(r'\sd="([^"]+)"', elem)
    new_elem = elem.replace(m.group(0), f' d="{new_d}"')
    return svg[:s] + new_elem + svg[e:]


def main():
    src, dst, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    text = src.read_text(encoding="utf-8")

    def get_d(elem_id):
        i = text.index(f'id="{elem_id}"')
        s = text.rindex("<path", 0, i)
        e = text.index("/>", i)
        return re.search(r'\sd="([^"]+)"', text[s:e]).group(1)

    new_svg = text
    for elem_id, drops, corners in (
        ("S-T-swoosh", {4}, {0, 8, 14}),  # 8 = 右端小尖，0/14 = 底部平切口两端
    ):
        segs = parse_path(get_d(elem_id))
        # 开放填充的路径：首尾连一条线（S 那条的连线就是下面的平切口）
        closed_by_line = math.dist(segs[-1][4], segs[0][1]) > 1e-6
        if closed_by_line:
            segs = segs + [("L", segs[-1][4], None, None, segs[0][1])]
        report(elem_id, segs)
        spans = smooth(segs, drops, corners)
        new_svg = replace_d(new_svg, elem_id, to_d(spans))
        print(f"  -> {elem_id}: {len(segs)} 段 → {len(spans)} 段")

    dst.write_text(new_svg, encoding="utf-8")
    print("写出", dst)


if __name__ == "__main__":
    main()

