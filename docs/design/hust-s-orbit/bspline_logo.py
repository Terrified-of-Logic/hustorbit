"""用闭合三次 B 样条（C2）重新拟合 Hustorbit-logo 的曲线，得到更平滑的轮廓。

--n 控制点数（越大越贴合、越小越平滑），--lam 平滑项权重。
用法: python bspline_logo.py <输入.svg> <输出.svg> <输出目录> --n 28 --lam 1e-4
"""

import math
import re
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from smooth_logo import cubic, parse_path  # noqa: E402


def sample_outline(segs, per=80):
    pts = []
    for s in segs:
        if s[0] == "C":
            p, _, _ = cubic(s[1], s[2], s[3], s[4], per)
        else:
            p = np.array([s[1], s[4]], float)
        pts.append(p if not pts else p[1:])
    return np.vstack(pts)


def fair_closed(points, sigma, n=1600):
    """按弧长重采样后做周期高斯平滑，sigma 用路径坐标单位。"""
    if sigma <= 0:
        return points
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    s = np.linspace(0, d[-1], n, endpoint=False)
    pts = np.stack([np.interp(s, d, points[:, 0]), np.interp(s, d, points[:, 1])], axis=1)
    step = d[-1] / n
    half = max(1, int(2.5 * sigma / step))
    x = np.arange(-half, half + 1)
    w = np.exp(-0.5 * (x * step / sigma) ** 2)
    w /= w.sum()
    out = np.zeros_like(pts)
    for i in range(n):
        idx = (i + x) % n
        out[i] = (pts[idx] * w[:, None]).sum(0)
    return out


def fit_closed(points, n, lam):
    M = len(points)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    u = d / d[-1] * n
    A = np.zeros((n, n))
    b = np.zeros((n, 2))
    for k in range(M):
        uk = u[k]
        j = int(math.floor(uk)) % n
        t = uk - math.floor(uk)
        w = np.array([
            (1 - t) ** 3 / 6,
            (3 * t ** 3 - 6 * t ** 2 + 4) / 6,
            (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) / 6,
            t ** 3 / 6,
        ])
        idx = [(j + i) % n for i in range(4)]
        for a in range(4):
            for c in range(4):
                A[idx[a], idx[c]] += w[a] * w[c]
            b[idx[a]] += w[a] * points[k]
    # 平滑项：控制点二阶差分
    L = np.zeros((n, n))
    for i in range(n):
        L[i, i] = 2
        L[i, (i - 1) % n] -= 1
        L[i, (i + 1) % n] -= 1
    A = A + lam * L.T @ L
    A = A + 1e-9 * np.eye(n)
    P = np.linalg.solve(A, b)
    return P, u


def to_beziers(P):
    n = len(P)
    segs = []
    for j in range(n):
        b0, b1, b2, b3 = (P[(j + i) % n] for i in range(4))
        p0 = (b0 + 4 * b1 + b2) / 6
        p1 = (2 * b1 + b2) / 3
        p2 = (b1 + 2 * b2) / 3
        p3 = (b1 + 4 * b2 + b3) / 6
        segs.append(("C", tuple(p0), tuple(p1), tuple(p2), tuple(p3)))
    return segs


def curve_points(P, per=40):
    pts = []
    for s in to_beziers(P):
        p, _, _ = cubic(s[1], s[2], s[3], s[4], per)
        pts.append(p if not pts else p[1:])
    return np.vstack(pts)


def to_d(spans):
    def f(p):
        return f"{p[0]:.3f},{p[1]:.3f}"

    parts = [f"M{f(spans[0][1])}"]
    for s in spans:
        parts.append(f"C{f(s[2])} {f(s[3])} {f(s[4])}")
    return "".join(parts)


def get_d(svg, elem_id):
    i = svg.index(f'id="{elem_id}"')
    s = svg.rindex("<path", 0, i)
    e = svg.index("/>", i)
    return re.search(r'\sd="([^"]+)"', svg[s:e]).group(1)


def replace_d(svg, elem_id, new_d):
    i = svg.index(f'id="{elem_id}"')
    s = svg.rindex("<path", 0, i)
    e = svg.index("/>", i)
    elem = svg[s:e]
    elem = re.sub(r'\sd="[^"]+"', f' d="{new_d}"', elem, count=1)
    elem = re.sub(r'\s*sodipodi:nodetypes="[^"]*"', "", elem)
    return svg[:s] + elem + svg[e:]


def main():
    src, dst, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    n = int(sys.argv[sys.argv.index("--n") + 1]) if "--n" in sys.argv else 28
    lam = float(sys.argv[sys.argv.index("--lam") + 1]) if "--lam" in sys.argv else 1e-4
    sigma = float(sys.argv[sys.argv.index("--sigma") + 1]) if "--sigma" in sys.argv else 0.0
    out.mkdir(parents=True, exist_ok=True)
    svg = src.read_text(encoding="utf-8")
    for elem_id in ("S-T-swoosh", "path2"):
        segs = parse_path(get_d(svg, elem_id))
        pts = fair_closed(sample_outline(segs), sigma)
        P, _ = fit_closed(pts, n, lam)
        curve = curve_points(P)
        # 点到原曲线的最近距离
        dev = np.sqrt(((pts[:, None, :] - curve[None, :, :]) ** 2).sum(-1)).min(1)
        print(f"{elem_id}: {len(segs)} 段 → {n} 段, 最大偏差 {dev.max():.3f}, 平均 {dev.mean():.3f}")
        svg = replace_d(svg, elem_id, to_d(to_beziers(P)))
    dst.write_text(svg, encoding="utf-8")
    print("写出", dst)


if __name__ == "__main__":
    main()

