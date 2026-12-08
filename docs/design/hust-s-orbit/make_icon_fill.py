"""试几种"让图标更占屏"的构图：缩小边距、加大倾角、放大裁切。

用法: python make_icon_fill.py <logo.svg> <输出目录>
"""

import math
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

INK = "C:\\Program Files\\Inkscape\\bin\\inkscape.exe"
SIZE = 1024
X0, Y0, X1, Y1 = -0.00001, -0.00001, 118.55247, 66.24
CX, CY = (X0 + X1) / 2, (Y0 + Y1) / 2
W, H = X1 - X0, Y1 - Y0


def run(cmd):
    subprocess.run(cmd, check=True, capture_output=True)


def build_svg(mark: str, bg: str, fg: str, tilt: float, margin: float, zoom: float, layer_g: str) -> str:
    body = mark.replace("#004b84", fg)
    t = math.radians(abs(tilt))
    rw = abs(W * math.cos(t)) + abs(H * math.sin(t))
    rh = abs(W * math.sin(t)) + abs(H * math.cos(t))
    s = (SIZE - 2 * margin * SIZE) / max(rw, rh) * zoom
    tx, ty = SIZE / 2 - CX * s, SIZE / 2 - CY * s
    rot = f" rotate({tilt},{CX:.3f},{CY:.3f})" if tilt else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{SIZE}" height="{SIZE}" viewBox="0 0 {SIZE} {SIZE}">'
        f'<rect width="{SIZE}" height="{SIZE}" fill="{bg}"/>'
        f'<g transform="translate({tx:.3f},{ty:.3f}) scale({s:.4f}){rot}">'
        f'<g transform="translate(-41.935844,-86.830637)">{body}</g></g></svg>\n'
    )


def export(svg: Path, png: Path, width: int):
    run([INK, str(svg), "--export-type=png", f"--export-filename={png}", f"--export-width={width}"])


def main():
    logo, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    text = logo.read_text(encoding="utf-8")
    i = text.index('id="layer1"')
    start = text.rindex("<g", 0, i)
    end = text.index("</g>", start) + 4
    block = text[start:end]
    mark = block[block.index(">") + 1 : block.rindex("</g>")]
    mark = re.sub(r";?stroke:#004b84;?stroke-width:[0-9.]+", "", mark)
    mark = re.sub(r";?stroke-width:[0-9.]+", "", mark)

    cases = [
        ("0deg  margin 6%", "a", 0, 0.06, 1.0),
        ("+5deg  margin 6%", "b", 5, 0.06, 1.0),
        ("+5deg  margin 2%", "c", 5, 0.02, 1.0),
    ]
    made = []
    for name, key, tilt, margin, zoom in cases:
        svg = out / f"_fill-{key}.svg"
        svg.write_text(build_svg(mark, "#007cff", "#ffffff", tilt, margin, zoom, "layer1"), encoding="utf-8")
        png = out / f"_fill-{key}-1024.png"
        export(svg, png, SIZE)
        p32 = out / f"_fill-{key}-32.png"
        export(svg, p32, 32)
        made.append((name, key, png, p32))
        print("写出", name)

    tile, pad, gap = 340, 24, 24
    Ws = pad * 2 + tile * 3 + gap * 2
    Hs = pad * 2 + tile + 40 + 300 + 30
    sheet = Image.new("RGB", (Ws, Hs), "#ececec")
    d = ImageDraw.Draw(sheet)
    x = pad
    for name, key, png, _ in made:
        im = Image.open(png).convert("RGB").resize((tile, tile), Image.LANCZOS)
        sheet.paste(im, (x, pad))
        d.text((x, pad + tile + 8), f"{key}:  {name}", fill="#333333")
        x += tile + gap
    y = pad + tile + 44
    x = pad
    for name, key, _, p32 in made:
        im = Image.open(p32).convert("RGB")
        sheet.paste(im, (x, y))
        d.text((x, y + 40), f"32 {key}", fill="#333333")
        x += 40 + 20
    up = Image.open(made[-1][2]).convert("RGB").resize((256, 256), Image.NEAREST)
    sheet.paste(up, (x + 20, y - 6))
    d.text((x + 20, y + 256), "+5deg 32px x8", fill="#333333")
    sheet.save(out / "fill-sheet.png")
    print("写出", out / "fill-sheet.png")


if __name__ == "__main__":
    main()
