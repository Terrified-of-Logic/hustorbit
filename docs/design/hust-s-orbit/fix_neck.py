"""修 logo 左下角那个"刀口"：把脊柱上缘的节点提起来，让脖子保留约 2 个单位的宽度。

用法: python fix_neck.py <输入.svg> <输出.svg> <输出目录> [node12_x node12_y]
"""

import re
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from smooth_logo import parse_path

OFF = np.array([41.935844, 86.830637])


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


def unit(a, b):
    v = np.array(b, float) - np.array(a, float)
    return v / np.linalg.norm(v)


def main():
    src, dst, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    n12 = (float(sys.argv[4]), float(sys.argv[5])) if len(sys.argv) > 5 else None
    svg = src.read_text(encoding="utf-8")
    i = svg.index('id="S-T-swoosh"')
    s = svg.rindex("<path", 0, i)
    e = svg.index("/>", i)
    segs = parse_path(re.search(r'\sd="([^"]+)"', svg[s:e]).group(1))

    # v2 路径：node11 = segs[11][1]，node12 = segs[11][4] = segs[12][1]，node13 = segs[12][4]
    p11 = np.array(segs[11][1], float)
    p12 = np.array(n12, float) if n12 else np.array(segs[11][4], float)
    p13 = np.array(segs[12][4], float)
    print("node11", np.round(p11 - OFF, 2), "node12", np.round(p12 - OFF, 2), "node13", np.round(p13 - OFF, 2))

    t10 = unit(segs[10][3], segs[10][4])            # seg10 到达 node11 的切线
    t_in = unit(p11, p12)
    t_out = unit(p12, p13)
    t12 = t_in + t_out
    t12 /= np.linalg.norm(t12)
    t13 = unit(segs[12][3], segs[12][4])            # 原来 seg12 到达 node13 的切线

    a1 = np.linalg.norm(p12 - p11) / 2.6
    a2 = np.linalg.norm(p12 - p11) / 2.2
    a3 = np.linalg.norm(p13 - p12) / 2.2
    a4 = np.linalg.norm(p13 - p12) / 2.6
    segs[11] = ("C", tuple(p11), tuple(p11 + a1 * t10), tuple(p12 - a2 * t12), tuple(p12))
    segs[12] = ("C", tuple(p12), tuple(p12 + a3 * t12), tuple(p13 - a4 * t13), tuple(p13))

    new_d = to_d(segs)
    svg = svg[:s] + re.sub(r'\sd="[^"]+"', f' d="{new_d}"', svg[s:e], count=1) + svg[e:]
    dst.write_text(svg, encoding="utf-8")
    print("写出", dst)


if __name__ == "__main__":
    main()
