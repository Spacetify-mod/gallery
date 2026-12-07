"""Draws the showcase picture of a theme: a mockup of Spotify, never a screenshot.

The mockup has the same hooks as Spotify (.Root, .main-view-container,
#global-nav-bar, data-testid="now-playing-bar"...), so the theme's own
theme.css and colors.toml dress it as they dress Spotify. Animated themes
give an animated .webp: the page is photographed frame by frame, each time
with every animation stopped at a given moment.

    python tools/mockups/mockup.py nebuleuse
    python tools/mockups/mockup.py nebuleuse --still          one picture only
    python tools/mockups/mockup.py neon-84 --frames 20 --step 80 --delay 80
    python tools/mockups/mockup.py aurore --step 250 --pingpong

It needs Python 3.11 or later, Pillow (pip install pillow), and Microsoft
Edge or Google Chrome. Covers are gradients of the theme's colours and text
is drawn as bars, like on every other showcase: nothing comes from a real
account. See README.md next to this file.
"""

import argparse
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
import tomllib
from pathlib import Path

from PIL import Image

WIDTH, HEIGHT = 1600, 900
REPO = Path(__file__).resolve().parents[2]
MODS = REPO / "gallery" / "mods"
MAX_BYTES = 1024 * 1024  # the gallery refuses bigger pictures

BROWSERS = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "google-chrome", "chromium", "chromium-browser", "microsoft-edge",
]

def toml_base(theme_dir):
    path = theme_dir / "colors.toml"
    if not path.exists():
        return {}, {}
    data = tomllib.loads(path.read_text(encoding="utf-8"))
    return data.get("base", {}), data.get("app-frame", {})


def colors(theme_dir):
    """The [base] colours of colors.toml, as Spotify's CSS variables."""
    base, frame = toml_base(theme_dir)
    out = "".join(f"--{name}: {value};" for name, value in base.items())
    return out + f"--frame: {frame.get('background-base', base.get('background-press', '#000'))};"


def palette(theme_dir):
    """The theme's own colours, to paint the invented covers with."""
    base, _ = toml_base(theme_dir)
    names = ["essential-bright-accent", "essential-announcement", "essential-negative",
             "essential-warning", "essential-positive", "text-subdued"]
    unique = list(dict.fromkeys(base[n][:7] for n in names if n in base))
    return unique if len(unique) >= 2 else ["#1ed760", "#8fb8ff", "#ff7aa8", "#ffd28a"]


def cover(x, y, size, colours, i, radius=6, extra=""):
    """An invented cover: a gradient of two of the theme's colours."""
    a, b = colours[i % len(colours)], colours[(i + 1) % len(colours)]
    return (f'<div class="cover" data-encore-id="card" style="left:{x}px;top:{y}px;width:{size}px;height:{size}px;'
            f'border-radius:{radius}px;background:linear-gradient({135 + 37 * i}deg,{a},{b})">{extra}</div>')


def bar(x, y, w, h=10, kind="t"):
    """A line of text, drawn as a bar like on the other showcases."""
    return f'<div class="bar {kind}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px"></div>'


def box(x, y, w, h, kind, radius=6):
    return f'<div class="box {kind}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;border-radius:{radius}px"></div>'


PLAY = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M4.5 2.5v11L13.5 8z" fill="currentColor"/></svg>'


def page(theme_dir):
    """The same Spotify as on the other showcases, with Spotify's hooks."""
    c = palette(theme_dir)
    css = (theme_dir / "theme.css").read_text(encoding="utf-8")

    # Library on the left: 8 playlists, the second one selected.
    lib = [bar(16, 20, 123), box(16, 46, 74, 30, "chip", 15), box(98, 46, 70, 30, "chip", 15),
           box(176, 46, 66, 30, "chip", 15), box(16, 168, 308, 60, "row", 6)]
    for k, (w1, w2) in enumerate([(142, 90), (125, 101), (109, 113), (92, 125), (135, 90), (118, 101), (101, 113), (85, 125)]):
        y = 96 + 76 * k
        lib += [cover(20, y, 52, c, k + 2, 4), bar(84, y + 13, w1), bar(84, y + 31, w2, 8, "s")]

    # Main view: chips, 8 shortcuts, then two rows of 5 covers.
    main = [box(26, 22, 52, 30, "chip on", 15), box(86, 22, 84, 30, "chip", 15), box(178, 22, 84, 30, "chip", 15)]
    for k in range(8):
        x, y = 26 + 211.5 * (k % 4), 74 + 68 * (k // 4)
        main += [box(x, y, 201, 58, "tile", 4), cover(x, y, 58, c, k, 4),
                 bar(x + 70, y + 24, [101, 94, 89, 82, 77, 70, 64, 58][k])]
    main.append(bar(26, 222, 201, 16, "t r8"))
    main.append(bar(26, 473, 251, 16, "t r8"))
    for row, top in enumerate((260, 511)):
        for k in range(5):
            x = 26 + 171.25 * k
            play = ('<div data-testid="play-button" class="card-play"><span>' + PLAY + "</span></div>"
                    if row == 0 and k == 1 else "")
            main += [cover(x, top, 151, c, k + 3 * row + 1, 6, play), bar(x, top + 163, 121), bar(x, top + 183, 91, 8, "s")]

    # Panel on the right: the song playing, and a card below.
    side = [bar(16, 20, 123), cover(16, 46, 308, c, 4, 8), bar(16, 370, 216), bar(16, 389, 139, 8, "s"),
            box(16, 618, 308, 98, "card", 8), bar(34, 636, 136), bar(34, 658, 231, 14), bar(34, 684, 190, 14)]

    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8">
<base href="{theme_dir.as_uri()}/">
<style>
:root {{ {colors(theme_dir)} }}
* {{ box-sizing: border-box; }}
html, body {{ margin: 0; width: {WIDTH}px; height: {HEIGHT}px; overflow: hidden; background: #000; }}
.Root {{ position: fixed; inset: 0; background: var(--frame); }}
.frame {{ position: absolute; inset: 0; background: var(--frame); }}
.frame div, .np div {{ position: absolute; }}
.panel {{ top: 72px; height: 736px; border-radius: 8px; overflow: hidden; background: var(--background-base); }}
.bar {{ border-radius: 5px; }}
.bar.t {{ background: var(--text-base); }}
.bar.s {{ background: var(--text-subdued); opacity: .8; }}
.bar.r8 {{ border-radius: 8px; }}
.box.chip {{ background: var(--background-elevated-highlight); }}
.box.chip.on {{ background: var(--text-base); }}
.box.row {{ background: var(--background-tinted-highlight); }}
.box.tile {{ background: var(--background-tinted-base); }}
.box.card {{ background: var(--background-elevated-highlight); }}
.cover {{ overflow: hidden; }}
.cover::after {{ content: ""; position: absolute; width: 62%; height: 62%; right: -16%; bottom: -16%; border-radius: 50%;
  background: rgba(255,255,255,.22); }}
#global-nav-bar {{ left: 0; right: 0; top: 0; height: 64px; background: var(--frame); }}
.dot3 {{ width: 6px; height: 6px; border-radius: 50%; background: var(--text-subdued); top: 29px; }}
.circle {{ border-radius: 50%; }}
#global-nav-bar form {{ position: absolute; left: 635px; top: 8px; width: 470px; height: 48px; margin: 0; }}
#global-nav-bar input {{ width: 100%; height: 100%; border: 0; border-radius: 24px; background: var(--background-elevated-base); outline: none; }}
.main-view-container {{ inset: 0; background: linear-gradient(180deg,
  color-mix(in srgb, var(--essential-bright-accent) 22%, transparent), transparent 300px); }}
.card-play {{ left: 63px; top: 63px; }}
[data-testid="play-button"] > span {{ display: flex; width: 52px; height: 52px; border-radius: 50%; align-items: center;
  justify-content: center; background: var(--essential-bright-accent); color: var(--background-base);
  box-shadow: 0 8px 16px rgba(0,0,0,.3); }}
.np {{ position: absolute; left: 0; right: 0; bottom: 0; height: 92px; background: var(--frame); }}
[data-testid="now-playing-bar"] {{ inset: 0; }}
.ctl {{ width: 18px; height: 18px; border-radius: 4px; background: var(--essential-subdued); top: 31px; }}
[data-testid="control-button-playpause"] {{ left: 782px; top: 22px; }}
[data-testid="control-button-playpause"] > span {{ display: flex; width: 36px; height: 36px; border-radius: 50%;
  align-items: center; justify-content: center; background: var(--essential-base); color: var(--background-base); }}
[data-testid="progress-bar"] {{ left: 518px; width: 564px; top: 72px; height: 4px; }}
[data-testid="progress-bar-background"] {{ inset: 0; border-radius: 2px; background: var(--bg-color, var(--essential-subdued)); }}
[data-testid="progress-bar-background"] > div, [data-testid="progress-bar-background"] > div > div {{ inset: 0; }}
[data-testid="progress-bar-background"] > div > div > div {{ left: 0; top: 0; bottom: 0; width: 44%; border-radius: 2px;
  background: var(--fg-color, var(--essential-bright-accent)); }}
[data-testid="progress-bar-handle"] {{ left: calc(44% - 6px); top: -4px; width: 12px; height: 12px; border-radius: 50%;
  background: var(--essential-base); }}
</style>
<style>{css}</style>
<script>
// Stops every animation at the moment given after the # of the address.
addEventListener("load", () => {{
  const at = Number(location.hash.slice(1)) || 0;
  for (const animation of document.getAnimations()) {{
    animation.pause();
    animation.currentTime = at;
  }}
}});
</script>
</head><body>
<div class="Root">
  <div class="frame">
    <div id="global-nav-bar">
      <div class="dot3" style="left:15px"></div><div class="dot3" style="left:35px"></div><div class="dot3" style="left:55px"></div>
      <div class="circle" style="left:94px;top:16px;width:32px;height:32px;background:var(--background-elevated-base)"></div>
      <div class="circle" style="left:140px;top:16px;width:32px;height:32px;background:var(--background-elevated-base)"></div>
      <div class="circle" style="left:573px;top:8px;width:48px;height:48px;background:var(--background-elevated-base)"></div>
      <div style="left:588px;top:24px;width:18px;height:16px;border-radius:3px;background:var(--text-base)"></div>
      <form><input aria-label="search"></form>
      <div class="circle" style="left:653px;top:23px;width:18px;height:18px;border:2px solid var(--text-subdued)"></div>
      {bar(683, 28, 220, 7, "s")}
      <div class="circle" style="left:1506px;top:16px;width:32px;height:32px;background:var(--background-elevated-base)"></div>
      <div class="circle" style="left:1552px;top:16px;width:32px;height:32px;background:var(--essential-announcement)"></div>
    </div>
    <div class="panel" style="left:8px;width:340px"><div class="YourLibraryX">{"".join(lib)}</div></div>
    <div class="panel" style="left:356px;width:888px"><div class="main-view-container">{"".join(main)}</div></div>
    <div class="panel" style="left:1252px;width:340px"><div><div><div><div id="Desktop_PanelContainer_Id">{"".join(side)}</div></div></div></div></div>
  </div>
  <div class="np"><div data-testid="now-playing-bar">
    {cover(18, 22, 56, c, 4, 4)}{bar(88, 36, 179)}{bar(88, 55, 117, 8, "s")}
    <div class="ctl" style="left:694px"></div><div class="ctl" style="left:738px"></div>
    <div data-testid="control-button-playpause"><span>{PLAY}</span></div>
    <div class="ctl" style="left:844px"></div><div class="ctl" style="left:888px"></div>
    {bar(478, 70, 30, 8, "s")}
    <div data-testid="progress-bar"><div data-testid="progress-bar-background"><div><div><div></div></div></div></div>
      <div data-testid="progress-bar-handle"></div></div>
    {bar(1092, 70, 30, 8, "s")}
    <div class="ctl" style="left:1404px;top:41px"></div><div class="ctl" style="left:1438px;top:41px"></div>
    <div style="left:1472px;top:48px;width:110px;height:4px;border-radius:2px;background:var(--essential-subdued)"></div>
    <div style="left:1472px;top:48px;width:68px;height:4px;border-radius:2px;background:var(--essential-base)"></div>
  </div></div>
</div>
</body></html>"""


def find_browser(given):
    for name in ([given] if given else BROWSERS):
        path = shutil.which(name) or (name if os.path.isfile(name) else None)
        if path:
            return path
    sys.exit("No Edge or Chrome found: give one with --browser.")


def shoot(browser, page_file, at, png):
    profile = tempfile.mkdtemp(prefix="mockup-")
    try:
        subprocess.run(
            [browser, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
             "--allow-file-access-from-files", f"--user-data-dir={profile}", f"--window-size={WIDTH},{HEIGHT}",
             "--virtual-time-budget=2000", f"--screenshot={png}", f"{page_file.as_uri()}#{at}"],
            check=True, capture_output=True, timeout=90)
    finally:
        shutil.rmtree(profile, ignore_errors=True)
    return Image.open(png).convert("RGB").crop((0, 0, WIDTH, HEIGHT))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("theme", help="folder name in gallery/mods")
    parser.add_argument("--out", help="picture to write (default: the theme's showcase/1-home.webp)")
    parser.add_argument("--still", action="store_true", help="one picture, no animation")
    parser.add_argument("--start", type=int, default=0, help="first moment, in ms of the theme's animations")
    parser.add_argument("--frames", type=int, default=30, help="pictures in the animation")
    parser.add_argument("--step", type=int, default=100, help="ms of the theme between two pictures")
    parser.add_argument("--delay", type=int, default=100, help="ms each picture is shown")
    parser.add_argument("--pingpong", action="store_true",
                        help="play the pictures forward then back, for themes that sway rather than move on")
    parser.add_argument("--quality", type=int, default=70, help="webp quality, lowered by itself if over 1 MB")
    parser.add_argument("--browser", help="path to Edge or Chrome")
    args = parser.parse_args()

    theme_dir = MODS / args.theme
    if not (theme_dir / "theme.css").exists():
        sys.exit(f"{theme_dir} has no theme.css")
    out = Path(args.out) if args.out else theme_dir / "showcase" / "1-home.webp"
    browser = find_browser(args.browser)

    with tempfile.TemporaryDirectory(prefix="mockup-") as work:
        work = Path(work)
        page_file = work / "page.html"
        page_file.write_text(page(theme_dir), encoding="utf-8")
        count = 1 if args.still else args.frames
        frames = []
        for i in range(count):
            frames.append(shoot(browser, page_file, args.start + i * args.step, work / f"{i}.png"))
            print(f"\r{args.theme}: picture {i + 1}/{count}", end="", flush=True)
        print()

        if args.pingpong and len(frames) > 2:
            frames += frames[-2:0:-1]
        out.parent.mkdir(parents=True, exist_ok=True)
        quality = args.quality
        while True:
            if count == 1:
                frames[0].save(out, "WEBP", quality=quality, method=6)
            else:
                frames[0].save(out, "WEBP", save_all=True, append_images=frames[1:], duration=args.delay,
                               loop=0, quality=quality, method=6, minimize_size=True)
            size = out.stat().st_size
            if size <= MAX_BYTES or quality <= 30:
                break
            quality -= 8
    sha = hashlib.sha256(out.read_bytes()).hexdigest()
    print(f"{out} — {size // 1024} KB, quality {quality}, sha256 {sha}")
    if size > MAX_BYTES:
        sys.exit("Still over 1 MB: use fewer --frames.")


if __name__ == "__main__":
    main()
