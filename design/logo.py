"""Render the Bhav vector mark for web and Expo. Requires Playwright Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
M = ROOT / "mobile/assets"
BRAND = ROOT / "design/brand"
BASE = "#124940"


def svg(rounded=False, foreground=False, blank=False, mono=False):
    radius = 29 if rounded else 0
    background = "" if foreground else f'<rect width="128" height="128" rx="{radius}" fill="{BASE}"/>'
    colours = ["white"] * 4 if mono else ["#FFC59D", "#E4F5AE", "#90E1BD", "#FDF5DE"]
    scale = 'translate(11.52 11.52) scale(.82)' if foreground else ''
    sprout = "" if blank else f"""
    <g transform="{scale}">
      <circle cx="64" cy="35" r="14" fill="{colours[0]}"/>
      <path d="M22 42C43 41 58 52 60 74C39 74 23 63 22 42Z" fill="{colours[1]}"/>
      <path d="M68 74C69 52 86 38 108 38C105 60 91 73 68 74Z" fill="{colours[2]}"/>
      <path d="M25 76Q50 76 76 103Q41 110 25 76Z" fill="{colours[2]}"/>
      <path d="M64 83Q80 72 104 73Q98 90 84 99Z" fill="{colours[3]}"/>
    </g>"""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">{background}{sprout}</svg>'


def main():
    for name in ("static/icon.svg", "static/brand/mark.svg"):
        (ROOT/name).write_text(svg(rounded=True), encoding="utf8")
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        def render(path, size=1024, **options):
            page.set_viewport_size(dict(width=size, height=size))
            page.set_content('<style>body{margin:0}svg{display:block}</style>'+svg(**options))
            page.screenshot(path=str(path), omit_background=True)
        render(M/"icon.png")
        render(M/"android-icon-background.png", blank=True)
        render(M/"android-icon-foreground.png", foreground=True)
        render(M/"android-icon-monochrome.png", foreground=True, mono=True)
        render(M/"splash-icon.png", 512, rounded=True)
        render(M/"favicon.png", 64, rounded=True)
        render(BRAND/"mark-1024.png", rounded=True)
        (ROOT/"static/brand/mark-1024.png").write_bytes((BRAND/"mark-1024.png").read_bytes())
        browser.close()


if __name__ == "__main__":
    main()
