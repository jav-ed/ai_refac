#!/usr/bin/env python3
"""Draws the GitHub social preview (1280x640): the doorway of the logo as a corridor the gold tile has passed.

Run it with `just social-preview`. It writes Project_Manag/Docs/Brand/refac-social-preview.png and needs
Chromium, ImageMagick and the sibling Refac_Docs checkout (the brand fonts). What the picture means and
where it is uploaded: Project_Manag/Docs/Brand/logo.md.
"""
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FONTS = ROOT.parent / "Refac_Docs/node_modules/docs-theme/Identity/Fonts"
OUT = ROOT / "Project_Manag/Docs/Brand/refac-social-preview.png"
WIDTH, HEIGHT = 1280, 640

TEAL, GOLD, PAPER, INK = "#1D9E75", "#EF9F27", "#F6F0E3", "#0A0C0B"
BISMILLAH = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ"

# One-point perspective. Every length is that of the nearest arch, relative to the eye point.
EYE_X, EYE_Y = 978, 318
HALF_WIDTH, SPRING, FLOOR = 318, 34, 462
ARCHES, STEP = 7, 0.42
OPENING = 0.90  # how much of an arch's width is open
TILE = 66


def mix(a, b, t):
    pairs = ((int(a[i : i + 2], 16), int(b[i : i + 2], 16)) for i in (1, 3, 5))
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in pairs)


def arch(half, spring, floor):
    """The logo's equilateral arch: two arcs as wide as the arch, each centred on the opposite foot."""
    top = spring - math.sqrt(3) * half
    left, right, r = EYE_X - half, EYE_X + half, 2 * half
    return (
        f"M{left:.2f} {floor:.2f}V{spring:.2f}A{r:.2f} {r:.2f} 0 0 1 {EYE_X} {top:.2f}"
        f"A{r:.2f} {r:.2f} 0 0 1 {right:.2f} {spring:.2f}V{floor:.2f}Z"
    )


def corridor():
    scales = [1 / (1 + i * STEP) for i in range(ARCHES)]
    last = ARCHES - 1
    shapes = []
    for i, k in enumerate(scales):
        spring, floor, near = EYE_Y + SPRING * k, EYE_Y + FLOOR * k, i / last
        shapes.append((arch(HALF_WIDTH * k, spring, floor), mix("#101d18", TEAL, near**1.2)))
        shapes.append((arch(HALF_WIDTH * k * OPENING, spring, floor), mix(INK, "#125c46", near**1.5)))
    # The light on the floor, dimmer with every arch it passes on its way out.
    for i in range(last, 0, -1):
        far, close = scales[i], scales[i - 1]
        a, b = (HALF_WIDTH * OPENING * 0.86 * k for k in (far, close))
        path = f"M{EYE_X - a:.1f} {EYE_Y + FLOOR * far:.1f}H{EYE_X + a:.1f}L{EYE_X + b:.1f} {EYE_Y + FLOOR * close:.1f}H{EYE_X - b:.1f}Z"
        shapes.append((path, mix("#0f2a21", "#d9c79c", (i / last) ** 2.3)))
    k = scales[-1]
    floor, half = EYE_Y + FLOOR * k, TILE / 2
    shapes.append((arch(HALF_WIDTH * k * OPENING, EYE_Y + SPRING * k, floor), PAPER))
    shapes.append((f"M{EYE_X - half} {floor}h{TILE}l7 24h-{TILE + 14}z", "#6b5a35"))
    shapes.append((f"M{EYE_X - half} {floor - TILE}h{TILE}v{TILE}h-{TILE}z", GOLD))
    return "".join(f'<path d="{d}" fill="{fill}"/>' for d, fill in shapes)


def page():
    mark = (ROOT / "Project_Manag/Docs/Brand/refac-favicon.svg").read_text()
    return f"""<!doctype html><meta charset="utf-8"><style>
@font-face{{font-family:Geist;src:url("{(FONTS / 'geist.woff2').as_uri()}");font-weight:100 900}}
@font-face{{font-family:Bismillah;src:url("{(FONTS / 'al_Qalam_Bismillah.woff2').as_uri()}")}}
*{{margin:0;box-sizing:border-box}}
body{{width:{WIDTH}px;height:{HEIGHT}px;background:{INK};color:#fff;font-family:Geist;overflow:hidden}}
body>*{{position:absolute;left:80px}}
.art{{inset:0}}
.bismillah{{top:50px;font:34px/1.6 Bismillah;color:#cfd6d2}}
h1{{top:152px;font-size:73px;font-weight:650;letter-spacing:-.035em;line-height:1.04}}
.sub{{top:406px;font-size:22.5px;line-height:1.45;color:#b4bbb7}}
.name{{bottom:52px;display:flex;align-items:center;gap:12px;font-size:30px;font-weight:600;letter-spacing:-.02em}}
.name svg{{width:46px;height:46px;margin-left:-8px}}
</style><svg class="art" viewBox="0 0 {WIDTH} {HEIGHT}">{corridor()}</svg>
<p class="bismillah" lang="ar" dir="rtl">{BISMILLAH}</p>
<h1>Move a file.<br>Every reference<br>follows.</h1>
<p class="sub">TypeScript, Kotlin, Go, Rust, Python, Dart, Markdown.<br>One command, for you and your agent.</p>
<div class="name">{mark}AI refac</div>"""


def main():
    if not FONTS.is_dir():
        sys.exit(f"social_Preview: no fonts at {FONTS}. Run `bun install` in the sibling Refac_Docs checkout.")
    installed = sorted(Path.home().glob(".cache/ms-playwright/chromium-*/chrome-linux*/chrome"))
    browser = shutil.which("chromium") or shutil.which("google-chrome-stable") or (installed and str(installed[-1]))
    if not browser:
        sys.exit("social_Preview: no Chromium found. Install one with `playwright-cli install-browser chromium`.")
    with tempfile.TemporaryDirectory() as folder:
        html, shot = Path(folder, "page.html"), Path(folder, "shot.png")
        html.write_text(page())
        # Drawn at twice the size and scaled down, for smooth curves.
        subprocess.run(
            [browser, "--headless", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
             f"--user-data-dir={folder}/profile", "--force-device-scale-factor=2",
             f"--window-size={WIDTH},{HEIGHT}", f"--screenshot={shot}", html.as_uri()],
            check=True, capture_output=True, timeout=60,
        )  # fmt: skip
        subprocess.run(["magick", shot, "-resize", f"{WIDTH}x{HEIGHT}", "-strip", OUT], check=True)
    print(f"{OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB; GitHub takes up to 1 MB)")


main()
