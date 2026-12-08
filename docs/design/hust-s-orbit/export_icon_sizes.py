"""把定稿的 5° 图标导出成 app 常用尺寸，附 favicon 和尺寸预览。

用法: python export_icon_sizes.py <master.svg> <输出目录>
"""

import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

INK = "C:\\Program Files\\Inkscape\\bin\\inkscape.exe"
SIZES = [512, 384, 256, 192, 180, 167, 152, 144, 120, 96, 64, 48, 32, 16]


def main():
    master, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    for w in SIZES:
        png = out / f"icon-{w}.png"
        subprocess.run(
            [INK, str(master), "--export-type=png", f"--export-filename={png}", f"--export-width={w}"],
            check=True,
            capture_output=True,
        )
    # favicon：多尺寸 ico
    frames = []
    for w in (16, 32, 48):
        p = out / f"icon-{w}.png"
        if not p.exists():
            p2 = out / "_tmp.png"
            subprocess.run([INK, str(master), "--export-type=png", f"--export-filename={p2}", f"--export-width={w}"], check=True, capture_output=True)
            frames.append(Image.open(p2).convert("RGBA"))
        else:
            frames.append(Image.open(p).convert("RGBA"))
    frames[0].save(out / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

    # 预览：大图 + 小尺寸阶梯 + 32/16 放大
    big = Image.open(out / "icon-512.png").convert("RGB").resize((360, 360), Image.LANCZOS)
    pad, gap = 28, 22
    row2 = [64, 48, 32, 16]
    W = pad * 2 + 360 + gap + 4 * (64 + gap)
    H = pad * 2 + 360 + 30
    sheet = Image.new("RGB", (W, H), "#ececec")
    d = ImageDraw.Draw(sheet)
    sheet.paste(big, (pad, pad))
    x = pad + 360 + gap
    for w in row2:
        im = Image.open(out / f"icon-{w}.png").convert("RGB")
        sheet.paste(im, (x, pad))
        d.text((x, pad + w + 6), f"{w}", fill="#333333")
        x += 64 + gap
    y = pad + 64 + 40
    for k, w in enumerate((32, 16)):
        im = Image.open(out / f"icon-{w}.png").convert("RGB").resize((128, 128), Image.NEAREST)
        sheet.paste(im, (pad + 360 + gap, y + k * 150))
        d.text((pad + 360 + gap + 134, y + k * 150 + 50), f"{w}px x4", fill="#333333")
    sheet.save(out / "sizes-sheet.png")
    print("写出", out / "sizes-sheet.png")
    print("文件", sorted(p.name for p in out.iterdir()))


if __name__ == "__main__":
    main()
