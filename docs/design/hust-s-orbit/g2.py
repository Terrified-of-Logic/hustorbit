"""把已经平滑的 logo 路径升到 G2（曲率连续）：用最小范数牛顿步微调各段手柄长度。

只动内部节点两侧的手柄长度，方向和节点都不动；笔画末端（尖角）保留。
用法: python g2.py <输入.svg> <输出.svg> <输出目录>
"""

import re
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from smooth_logo import cubic, parse_path  # noqa: E402

CORNERS = {0, 7, 13}
MAX_RATIO = 0.25  # 手柄长度相对原值最多改 25%


def cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def kappa_start(p0, c1, c2):
    v = np.array(c1) - np.array(p0)
    a = np.array(c2) - 2 * np.array(c1) + np.array(p0)
    return (2 / 3) * cross(v, a) / max(np.linalg.norm(v) ** 3, 1e-12)


def kappa_end(c1, c2, p3):
    v = np.array(p3) - np.array(c2)
    a = np.array(p3) - 2 * np.array(c2) + np.array(c1)
    return (2 / 3) * cross(v, a) / max(np.linalg.norm(v) ** 3, 1e-12)


def to_d(segs):
    def f(p):
        return f"{p[0]:.3f},{p[1]:.3f}"

    parts = [f"M{f(segs[0][1])}"]
    for s in segs:
        if s[0] == "C":
            parts.append(f"C{f(s[2])} {f(s[3])} {f(s[4])}")
        else:
            parts.append(f"L{f(s[4])}")
    return "".join(parts)


def main():
    src, dst, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    svg = src.read_text(encoding="utf-8")
    i = svg.index('id="S-T-swoosh"')
    s = svg.rindex("<path", 0, i)
    e = svg.index("/>", i)
    segs = parse_path(re.search(r'\sd="([^"]+)"', svg[s:e]).group(1))
    n = len(segs)

    # 每段：起点、两个方向的单位向量、两个长度
    def geom(sg):
        p0, c1, c2, p3 = (np.array(v, float) for v in (sg[1], sg[2], sg[3], sg[4]))
        return p0, np.linalg.norm(c1 - p0), (c1 - p0) / max(np.linalg.norm(c1 - p0), 1e-12), \
            np.linalg.norm(p3 - c2), (c2 - p3) / max(np.linalg.norm(p3 - c2), 1e-12), p3

    G = [geom(sg) if sg[0] == "C" else None for sg in segs]
    base = [(g[1], g[3]) if g else None for g in G]
    nodes = [sg[1] for sg in segs]
    nodes.append(segs[-1][4])

    def rebuild(lengths):
        out_segs = []
        for k, sg in enumerate(segs):
            if G[k] is None:
                out_segs.append(sg)
                continue
            p0, l1, d1, l2, d2, p3 = G[k]
            a1, a2 = lengths[k]
            out_segs.append(("C", tuple(p0), tuple(p0 + a1 * d1), tuple(p3 + a2 * d2), tuple(p3)))
        return out_segs

    def curvs(lengths):
        ss = rebuild(lengths)
        ks = []
        for k, sg in enumerate(ss):
            if sg[0] != "C":
                ks.append((0.0, 0.0))
            else:
                ks.append((kappa_start(sg[1], sg[2], sg[3]), kappa_end(sg[2], sg[3], sg[4])))
        return ks

    lengths = [list(b) if b else None for b in base]
    for it in range(30):
        ks = curvs(lengths)
        eq = []
        rows = []
        for k in range(n):
            if k in CORNERS:
                continue
            a, b = lengths[k - 1], lengths[k]
            if a is None or b is None:
                continue
            eq.append(ks[k][0] - ks[k - 1][1])
            rows.append((k - 1, k))
        eq = np.array(eq)
        if np.abs(eq).max() < 1e-4:
            break
        # 数值雅可比：对每个手柄长度求导
        vars_ = [v for v in range(2 * n) if (v // 2) < n and lengths[v // 2] is not None]
        J = np.zeros((len(eq), len(vars_)))
        for col, v in enumerate(vars_):
            span, which = v // 2, v % 2
            lp = [list(x) if x else None for x in lengths]
            h = 1e-4 * max(1.0, lp[span][which])
            lp[span][which] += h
            ks2 = curvs(lp)
            for r, (i1, i2) in enumerate(rows):
                J[r, col] = ((ks2[i2][0] - ks2[i1][1]) - eq[r]) / h
        lam = 1e-6
        A = J @ J.T + lam * np.eye(len(eq))
        y = np.linalg.solve(A, -eq)
        delta = J.T @ y
        for col, v in enumerate(vars_):
            span, which = v // 2, v % 2
            lo, hi = base[span][which] * (1 - MAX_RATIO), base[span][which] * (1 + MAX_RATIO)
            lengths[span][which] = min(hi, max(lo, lengths[span][which] + delta[col]))

    ks = curvs(lengths)
    print("剩余曲率跳变:", [f"{ks[k][0] - ks[k - 1][1]:+.4f}" for k in range(1, n) if k not in CORNERS])
    new_segs = rebuild(lengths)
    print("最大手柄变化:",
          f"{max(abs(lengths[k][w] / base[k][w] - 1) for k in range(n) if base[k] for w in (0, 1)) * 100:.1f}%")
    dst.write_text(svg.replace(re.search(r'\sd="[^"]+"', svg[s:e]).group(0), f' d="{to_d(new_segs)}"'), encoding="utf-8")
    print("写出", dst)


if __name__ == "__main__":
    main()
