"""把 Hustorbit 标记（去掉字）做成方形的 app 图标，输出 SVG 和各尺寸 PNG。

用法: python make_icon.py <logo.svg> <输出目录>
"""

import math
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

INK = "C:\\Program Files\\Inkscape\\bin\\inkscape.exe"
SIZE = 1024
MARGIN = 0.06 * SIZE  # 左右各留 6%
# 标记在根坐标系里的包围盒（Inkscape --query-all 得到）
X0, Y0, X1, Y1 = -0.00001, -0.00001, 118.55247, 66.24


def extract_mark(svg_text: str) -> str:
    i = svg_text.index('id="layer1"')
    start = svg_text.rindex("<g", 0, i)
    end = svg_text.index("</g>", start) + 4
    block = svg_text[start:end]
    inner = block[block.index(">") + 1 : block.rindex("</g>")]
    inner = re.sub(r"\s*style=\"stroke-width:[^\"]*\"", "", inner)
    inner = re.sub(r";stroke:#004b84;stroke-width:[0-9.]+", "", inner)
    inner = re.sub(r"stroke:#004b84;stroke-width:[0-9.]+;?", "", inner)
    inner = re.sub(r"stroke-width:[0-9.]+;?", "", inner)
    return inner


def icon_svg(mark: str, bg: str | None, fg: str, tilt: float = 0.0) -> str:
    body = mark.replace("#004b84", fg)
    cx, cy = (X0 + X1) / 2, (Y0 + Y1) / 2
    w, h = X1 - X0, Y1 - Y0
    if tilt:
        # 绕标记中心旋转，再按旋转后的包围盒缩放
        t = math.radians(abs(tilt))
        rw = abs(w * math.cos(t)) + abs(h * math.sin(t))
        rh = abs(w * math.sin(t)) + abs(h * math.cos(t))
        s = (SIZE - 2 * MARGIN) / max(rw, rh)
    else:
        s = (SIZE - 2 * MARGIN) / w
    tx, ty = SIZE / 2 - cx * s, SIZE / 2 - cy * s
    rect = f'<rect width="{SIZE}" height="{SIZE}" fill="{bg}"/>' if bg else ""
    rot = f" rotate({tilt},{cx:.3f},{cy:.3f})" if tilt else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{SIZE}" height="{SIZE}" viewBox="0 0 {SIZE} {SIZE}">'
        f"{rect}"
        f'<g transform="translate({tx:.3f},{ty:.3f}) scale({s:.4f}){rot}">'
        f'<g transform="translate(-41.935844,-86.830637)">{body}</g></g></svg>\n'
    )


def export(svg: Path, png: Path, width: int | None = None):
    args = [INK, str(svg), "--export-type=png", f"--export-filename={png}"]
    if width:
        args.append(f"--export-width={width}")
    subprocess.run(args, check=True, capture_output=True)


def main():
    logo = Path(sys.argv[1])
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    mark = extract_mark(logo.read_text(encoding="utf-8"))

    variants = {
        "icon": ("#007cff", "#ffffff"),
        "icon-paper": ("#fafaf8", "#004b84"),
        "icon-night": ("#002f5b", "#ffffff"),
    }
    made = {}
    for name, (bg, fg) in variants.items():
        svg = out / f"Hustorbit-{name}.svg"
        svg.write_text(icon_svg(mark, bg, fg), encoding="utf-8")
        png = out / f"Hustorbit-{name}.png"
        export(svg, png, SIZE)
        made[name] = png
        print("写出", svg.name, png.name)

    # 尺寸阶梯：180 / 64 / 32
    ladder = []
    for w in (180, 64, 32):
        p = out / f"_ladder-{w}.png"
        export(out / "Hustorbit-icon.svg", p, w)
        ladder.append((w, p))

    # 倾斜 20° 的方形构图
    tilt_svg = out / "Hustorbit-icon-tilt.svg"
    tilt_svg.write_text(icon_svg(mark, "#007cff", "#ffffff", tilt=-20), encoding="utf-8")
    export(tilt_svg, out / "Hustorbit-icon-tilt.png", SIZE)
    export(tilt_svg, out / "_tilt-32.png", 32)
    print("写出", tilt_svg.name)

    # 拼预览
    tile, pad, gap = 300, 24, 24
    W = pad * 2 + tile * 3 + gap * 2
    y2 = pad + tile + 40
    y3 = y2 + 264 + 34
    H = y3 + tile + 24 + 26
    sheet = Image.new("RGB", (W, H), "#ececec")
    d = ImageDraw.Draw(sheet)

    x = pad
    for name in ("icon", "icon-paper", "icon-night"):
        im = Image.open(made[name]).convert("RGB").resize((tile, tile), Image.LANCZOS)
        sheet.paste(im, (x, pad))
        d.text((x, pad + tile + 8), name, fill="#333333")
        x += tile + gap

    x = pad
    for w, p in ladder:
        im = Image.open(p).convert("RGB")
        sheet.paste(im, (x, y2))
        d.text((x, y2 + w + 6), f"{w}px", fill="#333333")
        x += w + gap
    up = Image.open(ladder[-1][1]).convert("RGB").resize((256, 256), Image.NEAREST)
    sheet.paste(up, (x, y2))
    d.text((x, y2 + 262), "32px x8", fill="#333333")

    x = pad
    t = Image.open(out / "Hustorbit-icon-tilt.png").convert("RGB").resize((tile, tile), Image.LANCZOS)
    sheet.paste(t, (x, y3))
    d.text((x, y3 + tile + 8), "icon-tilt (-20°)", fill="#333333")
    x += tile + gap
    small = Image.open(out / "_tilt-32.png").convert("RGB")
    sheet.paste(small, (x, y3))
    d.text((x, y3 + 40), "32px", fill="#333333")
    x += 32 + gap
    up = small.resize((256, 256), Image.NEAREST)
    sheet.paste(up, (x, y3))
    d.text((x, y3 + 262), "tilt 32px x8", fill="#333333")

    sheet.save(out / "icon-sheet.png")
    print("写出", out / "icon-sheet.png")


if __name__ == "__main__":
    main()
