"""用简标里 S 的上半段曲线做星环方案，输出干净的 SVG 和预览图。

坐标单位沿用官方矢量（y 向下），最后归一化到 128x128 的画布。
用法: python make_ring.py <输出目录>
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

# ---- 官方矢量里 S 上半段的节点（hustvisual-vi.dtx，单位：路径坐标） ----
P21 = (3.284, 25.432)  # 钩头外侧最左
P20 = (4.297, 24.576)
P19 = (4.594, 24.326)
P18 = (7.782, 23.846)  # 顶部最高点
P17 = (11.014, 24.504)
P16 = (11.261, 25.742)  # 右端外缘
P7 = (10.204, 25.940)  # 右端内缘
P6 = (4.946, 24.672)  # 钩头内侧
P5 = (4.430, 25.218)  # 钩头内侧尖角

# 外缘：从钩头外侧出发，翻过顶部到右端。控制点按官方路径反向抄录。
OUTER = [
    ("C", P21, (2.900, 24.951), (3.367, 24.573), P20),
    ("L", P20, P19),
    ("C", P19, (5.155, 24.001), (6.287, 23.887), P18),
    ("C", P18, (8.691, 23.882), (9.915, 23.988), P17),
    ("C", P17, (11.508, 24.771), (11.527, 25.289), P16),
]
# 内缘：从右端回到钩头内侧尖角。
INNER = [
    ("C", P7, (8.689, 25.253), (6.937, 24.830), P6),
    ("C", P6, (4.224, 24.582), (4.081, 24.951), P5),
]


def cubic(p0, c1, c2, p3, n=40):
    t = np.linspace(0, 1, n + 1)[1:, None]
    p0, c1, c2, p3 = (np.array(v, float) for v in (p0, c1, c2, p3))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t ** 2 * c2 + t ** 3 * p3


def sample(segs):
    """把 ('C', p0, c1, c2, p1) / ('L', p0, p1) 序列采样成折线。"""
    pts = [np.array(segs[0][1], float)]
    for s in segs:
        if s[0] == "C":
            pts.append(cubic(s[1], s[2], s[3], s[4]))
        else:
            pts.append(np.array([[s[1][0], s[1][1]], [s[2][0], s[2][1]]], float))
    return np.vstack(pts)


def unit(v):
    v = np.array(v, float)
    return v / np.linalg.norm(v)


def tip_segments(T, out_len=0.55, in_len=0.75, out_dir=(-0.62, 0.78), in_dir=(0.90, 0.44)):
    """右端收尖：从外缘末端 P16 收到 T，再从 T 回到内缘起点 P7。"""
    T = np.array(T, float)
    c1 = np.array(P16) + out_len * unit(out_dir)
    c2 = T - in_len * 0.55 * unit(out_dir)
    d1 = T - in_len * unit(in_dir)
    d2 = np.array(P7) + in_len * 0.55 * unit(in_dir)
    return [("C", P16, tuple(c1), tuple(c2), tuple(T)), ("C", tuple(T), tuple(d1), tuple(d2), P7)]


def hook_closure(a=0.55, b=0.45):
    """钩头封底：从内侧尖角 P5 回到外侧 P21，沿原来脊线的方向鼓出一点。"""
    dir_p5 = unit((6.243 - 4.430, 26.453 - 25.218))
    dir_p21 = unit((5.778 - 3.284, 26.627 - 25.432))
    c1 = np.array(P5) + a * dir_p5
    c2 = np.array(P21) + b * dir_p21
    return [("C", P5, tuple(c1), tuple(c2), P21)]


def bold_outline(T, **kw):
    return OUTER + tip_segments(T, **kw) + INNER + hook_closure()


def orbit_line(S0, T, c1, c2):
    return [("C", S0, c1, c2, T)]


def to_svg_path(segs, tx):
    def f(p):
        x, y = tx(p)
        return f"{x:.2f},{y:.2f}"

    d = [f"M{f(segs[0][1])}"]
    for s in segs:
        if s[0] == "C":
            d.append(f"C{f(s[2])} {f(s[3])} {f(s[4])}")
        else:
            d.append(f"L{f(s[2])}")
    d.append("Z")
    return "".join(d)


def open_path(segs, tx):
    def f(p):
        x, y = tx(p)
        return f"{x:.2f},{y:.2f}"

    d = [f"M{f(segs[0][1])}"]
    for s in segs:
        if s[0] == "C":
            d.append(f"C{f(s[2])} {f(s[3])} {f(s[4])}")
        else:
            d.append(f"L{f(s[2])}")
    return "".join(d)


def render(segs_list, circles, line, size=(480, 400), pad=36, scale=44, origin=(2.6, 23.2)):
    """segs_list: 闭合填充轮廓；circles: [(cx, cy, r)]；line: (segs, width)。"""
    img = Image.new("RGB", size, "white")
    d = ImageDraw.Draw(img)
    ox, oy = pad - origin[0] * scale, pad - origin[1] * scale

    def P(p):
        return (p[0] * scale + ox, p[1] * scale + oy)

    for segs in segs_list:
        d.polygon([P(p) for p in sample(segs)], fill="#002FA7")
    if line:
        segs, w = line
        pts = [P(p) for p in sample(segs)]
        d.line(pts, fill="#002FA7", width=max(1, int(round(w * scale))), joint="curve")
    for cx, cy, r in circles:
        x, y = P((cx, cy))
        d.ellipse([x - r * scale, y - r * scale, x + r * scale, y + r * scale], fill="#002FA7")
    return img


def sheet(images, cols=3, labels=None):
    w, h = images[0].size
    rows = (len(images) + cols - 1) // cols
    out = Image.new("RGB", (cols * w, rows * h), "#EDEDED")
    d = ImageDraw.Draw(out)
    for i, im in enumerate(images):
        x, y = (i % cols) * w, (i // cols) * h
        out.paste(im, (x, y))
        if labels:
            d.text((x + 10, y + 8), labels[i], fill="#B42318")
    return out


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)

    # 方案参数
    T = (10.86, 26.52)
    outline = bold_outline(T)
    S0 = (3.72, 25.42)
    orbit = orbit_line(S0, T, (4.7, 29.9), (10.2, 29.9))
    planet = (7.35, 27.15, 0.95)

    imgs, labels = [], []
    # 0 参考：S 上半段原样
    imgs.append(render([outline], [], None))
    labels.append("ref: S upper")
    # 1 半环 + 星
    imgs.append(render([outline], [planet], None))
    labels.append("A: arc + planet")
    # 2 闭环
    imgs.append(render([outline], [planet], (orbit, 0.13)))
    labels.append("B: closed ring")
    # 3 闭环、星偏右
    imgs.append(render([outline], [(8.3, 27.2, 0.8)], (orbit, 0.13)))
    labels.append("C: planet right")
    # 4 细线更粗
    imgs.append(render([outline], [planet], (orbit, 0.22)))
    labels.append("D: line 0.22")
    # 5 只看弧
    imgs.append(render([outline], [], (orbit, 0.13)))
    labels.append("E: ring only")
    sheet(imgs, 3, labels).save(out / "ring_sheet.png")
    print("写出", out / "ring_sheet.png")


if __name__ == "__main__":
    main()
