"""把 Markdown 转成 A4 PDF。依赖 Python 的 markdown 包和本机的 Chrome 或 Edge。

用法：
    python docs/tools/md2pdf.py docs/Hustorbit-产品文档.md
    python docs/tools/md2pdf.py docs/Hustorbit-产品文档.md out.pdf
"""

import os
import subprocess
import sys
import tempfile
from pathlib import Path

import markdown

CSS = """
@page { size: A4; margin: 18mm 16mm 16mm 16mm; }
* { box-sizing: border-box; }
body {
  font-family: "Microsoft YaHei", "PingFang SC", "Source Han Sans SC", "Noto Sans CJK SC", sans-serif;
  font-size: 10.5pt; line-height: 1.75; color: #1a1a1a; margin: 0;
  -webkit-font-smoothing: antialiased;
}
h1 { font-size: 21pt; line-height: 1.3; margin: 0 0 6pt; letter-spacing: -0.3pt; }
h2 { font-size: 13.5pt; margin: 20pt 0 8pt; padding-bottom: 3pt;
     border-bottom: 1px solid #dedede; page-break-after: avoid; }
h3 { font-size: 11.5pt; margin: 15pt 0 6pt; page-break-after: avoid; }
p { margin: 6pt 0; }
table { width: 100%; border-collapse: collapse; font-size: 9.5pt;
        margin: 9pt 0; page-break-inside: avoid; }
th, td { border: 0.5pt solid #d4d4d4; padding: 4pt 6pt; text-align: left; vertical-align: top; }
th { background: #f4f4f4; font-weight: 600; }
tr { page-break-inside: avoid; }
code { font-family: Consolas, "Cascadia Mono", monospace; font-size: 9.5pt;
       background: #f5f5f5; padding: 0.5pt 3pt; border-radius: 2pt; }
pre { background: #f5f5f5; padding: 8pt 10pt; border-radius: 3pt; overflow: auto;
      page-break-inside: avoid; }
pre code { background: none; padding: 0; }
hr { border: none; border-top: 1px solid #e4e4e4; margin: 16pt 0; }
ul, ol { margin: 6pt 0; padding-left: 18pt; }
li { margin: 3pt 0; }
strong { font-weight: 600; }
blockquote { margin: 8pt 0; padding: 2pt 0 2pt 10pt; border-left: 2.5pt solid #d0d0d0;
             color: #444; }
"""

HTML = """<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<title>{title}</title><style>{css}</style></head>
<body>{body}</body></html>"""

BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


def find_browser() -> str:
    for path in BROWSERS:
        if os.path.exists(path):
            return path
    raise SystemExit("找不到 Chrome 或 Edge，装一个再来。")


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)

    src = Path(sys.argv[1]).resolve()
    if not src.exists():
        raise SystemExit(f"找不到文件：{src}")

    out = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else src.with_suffix(".pdf")

    text = src.read_text(encoding="utf-8")
    body = markdown.markdown(
        text,
        extensions=["tables", "fenced_code", "sane_lists", "nl2br"],
        output_format="html5",
    )
    title = next((ln.lstrip("# ").strip() for ln in text.splitlines() if ln.startswith("# ")), src.stem)
    html = HTML.format(title=title, css=CSS, body=body)

    with tempfile.TemporaryDirectory() as tmp:
        html_path = Path(tmp) / "doc.html"
        html_path.write_text(html, encoding="utf-8")

        browser = find_browser()
        cmd = [
            browser,
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            "--run-all-compositor-stages-before-draw",
            "--virtual-time-budget=4000",
            f"--user-data-dir={Path(tmp) / 'profile'}",
            f"--print-to-pdf={out}",
            html_path.as_uri(),
        ]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        if not out.exists():
            print(result.stdout)
            print(result.stderr)
            raise SystemExit("PDF 没有生成。")

    size = out.stat().st_size
    print(f"{out}  {size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
