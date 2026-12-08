"""导出完整简标（H、U、S/T/底弧三条路径）为干净的 SVG，不做任何裁剪。

用法: python export_jianbiao.py <hustvisual-vi.dtx> <输出.svg> [预览.png]
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from extract_s import flatten, load_emblem  # noqa: E402

SCALE = 10.0
BLUE = "#004B84"


def main():
    dtx, out = Path(sys.argv[1]), Path(sys.argv[2])
    paths = load_emblem(dtx)

    # 简标的三条路径：全局包围盒落在校徽中心的那几条
    picked = []
    for p in paths:
        a, b, c, d, e, f = p["cm"]
        pts = np.vstack([flatten(s) for s in p["subs"]])
        gx, gy = a * pts[:, 0] + e, d * pts[:, 1] + f
        if 10.7 < gx.min() and gx.max() < 26.2 and 13.3 < gy.min() and gy.max() < 21.3:
            picked.append((p, gx.min(), gy.min(), gx.max(), gy.max()))
    picked.sort(key=lambda t: t[1])
    # 最宽的是 S/T/底弧；剩下两条按 x 从左到右是 H、U
    narrow = sorted([t for t in picked if t[3] - t[1] < 5], key=lambda t: t[1])
    wide = [t for t in picked if t[3] - t[1] >= 5]
    picked = narrow[:1] + wide + narrow[1:]
    names = ["H", "S-T-swoosh", "U"]

    x0 = min(t[1] for t in picked)
    y0 = min(t[2] for t in picked)
    x1 = max(t[3] for t in picked)
    y1 = max(t[4] for t in picked)

    def tx(p, cm):
        a, b, c, d, e, f = cm
        gx = a * p[0] + c * p[1] + e
        gy = b * p[0] + d * p[1] + f
        # 全局坐标 y 向上，SVG y 向下，这里翻回来
        return ((gx - x0) * SCALE, (y1 - gy) * SCALE)

    def fmt(p):
        return f"{p[0]:.2f},{p[1]:.2f}"

    lines = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {(x1 - x0) * SCALE:.2f} {(y1 - y0) * SCALE:.2f}">']
    for (p, *_), name in zip(picked, names):
        cm = p["cm"]
        d = []
        for sub in p["subs"]:
            for cmd in sub:
                if cmd[0] == "M":
                    d.append("M" + fmt(tx(cmd[1], cm)))
                elif cmd[0] == "L":
                    d.append("L" + fmt(tx(cmd[1], cm)))
                elif cmd[0] == "C":
                    d.append("C" + " ".join(fmt(tx(q, cm)) for q in cmd[1:]))
                elif cmd[0] == "Z":
                    d.append("Z")
        lines.append(f'  <path id="{name}" fill="{BLUE}" fill-rule="evenodd" d="{"".join(d)}"/>')
    lines.append("</svg>")
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("写出", out, f"{(x1 - x0) * SCALE:.2f} x {(y1 - y0) * SCALE:.2f}")

    if len(sys.argv) > 3:
        png = Path(sys.argv[3])
        s = 6
        W, H = int((x1 - x0) * SCALE * s) + 60, int((y1 - y0) * SCALE * s) + 60
        mask = Image.new("L", (W, H), 0)
        for p, *_ in picked:
            cm = p["cm"]
            for sub in p["subs"]:
                one = Image.new("L", (W, H), 0)
                pts = [tuple(v * s + 30 for v in tx(q, cm)) for q in flatten(sub)]
                ImageDraw.Draw(one).polygon(pts, fill=255)
                mask = Image.fromarray(np.bitwise_xor(np.array(mask), np.array(one)))
        img = Image.new("RGB", (W, H), "white")
        img.paste(Image.new("RGB", (W, H), BLUE), (0, 0), mask)
        img.save(png)
        print("预览", png)


if __name__ == "__main__":
    main()
