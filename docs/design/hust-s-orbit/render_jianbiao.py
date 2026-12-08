"""渲染简标（H、U、S/T/底弧三条路径），并标出 S/T/底弧轮廓上的节点序号。

用法: python render_jianbiao.py <hustvisual-vi.dtx> <输出目录>
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).parent))
from extract_s import flatten, load_emblem  # noqa: E402


def main():
    dtx, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    paths = load_emblem(dtx)
    # 简标的三条路径：按全局包围盒定位（见 extract_s.py 输出）
    local = []
    for p in paths:
        a, b, c, d, e, f = p["cm"]
        pts = np.vstack([flatten(s) for s in p["subs"]])
        gx = a * pts[:, 0] + e
        gy = d * pts[:, 1] + f
        if 10.7 < gx.min() and gx.max() < 26.2 and 13.3 < gy.min() and gy.max() < 21.3:
            local.append(p)
    print("简标路径数", len(local))

    allp = np.vstack([np.vstack([flatten(s) for s in p["subs"]]) for p in local])
    x0, y0 = allp.min(axis=0)
    x1, y1 = allp.max(axis=0)
    scale = 180
    W, H = int((x1 - x0) * scale) + 120, int((y1 - y0) * scale) + 120
    mask = Image.new("L", (W, H), 0)
    for p in local:
        for s in p["subs"]:
            one = Image.new("L", (W, H), 0)
            poly = flatten(s)
            pts = [((q[0] - x0) * scale + 60, (q[1] - y0) * scale + 60) for q in poly]
            ImageDraw.Draw(one).polygon(pts, fill=255)
            mask = Image.fromarray(np.bitwise_xor(np.array(mask), np.array(one)))
    img = Image.new("RGB", (W, H), "white")
    img.paste(Image.new("RGB", (W, H), "#004B84"), (0, 0), mask)

    # 节点标注：只在 S/T/底弧那条路径上标
    big = [p for p in local if len(p["subs"]) == 1 and np.ptp(np.vstack([flatten(s) for s in p["subs"]])[:, 0]) > 10]
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("arial.ttf", 22)
    except OSError:
        font = ImageFont.load_default()
    nodes = []
    if big:
        sub = big[0]["subs"][0]
        pen = None
        for cmd in sub:
            if cmd[0] in ("M", "L"):
                pen = cmd[1]
            elif cmd[0] == "C":
                pen = cmd[3]
            else:
                continue
            nodes.append(pen)
        for i, q in enumerate(nodes):
            x, y = (q[0] - x0) * scale + 60, (q[1] - y0) * scale + 60
            draw.ellipse([x - 5, y - 5, x + 5, y + 5], fill="#D20B17")
            draw.text((x + 8, y - 26), str(i), fill="#D20B17", font=font)
    img.save(out / "jianbiao_nodes.png")
    print("包围盒", x0, y0, x1, y1, "节点数", len(nodes))
    for i, q in enumerate(nodes):
        print(f"  n{i:02d} ({q[0]:.3f}, {q[1]:.3f})")


if __name__ == "__main__":
    main()
