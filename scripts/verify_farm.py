"""Run the offline farm workflow on the release HTML and optionally an exported site."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import sys
import base64


def verify(engine, url, offline):
    browser = engine.launch()
    page = browser.new_page(offline=offline, viewport={"width": 360, "height": 800})
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    if not offline and url.startswith("http:"):
        page.route("https://**/*", lambda route: route.abort())
    page.goto(url)
    page.click('[href="#farm"]')
    cards = page.locator("#pilotCards")
    expect(cards).to_contain_text("2,350")
    page.wait_for_timeout(600)
    if not offline:
        page.screenshot(path=f"build/farm-{engine.name}.png")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click('[data-panel="1"]')
    page.fill('[name=bid]', "810")
    expect(cards).to_contain_text("815")
    page.fill('[name=b]', "0")
    expect(page.locator("#sendPilot")).to_be_hidden()
    page.fill('[name=b]', "35")
    page.click('[data-panel="2"]')
    page.fill('[name=budget]', "16000")
    expect(cards).to_contain_text("15,760")
    page.click('[data-panel="3"]')
    page.fill('[name=loss]', "101")
    expect(page.locator("#savePilot")).to_be_hidden()
    page.fill('[name=loss]', "10")
    expect(cards).to_contain_text("39,607")
    page.click('[data-panel="4"]')
    # Synthetic contrast fixture, not a produce validation image.
    png = page.evaluate("""()=>{
      const c=document.createElement('canvas'); c.width=c.height=64;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#aaa';ctx.fillRect(0,0,64,64);
      ctx.fillStyle='#333';ctx.fillRect(0,0,16,64);
      return c.toDataURL().split(',')[1];
    }""")
    page.set_input_files("#pilotFile", {"name":"test.png","mimeType":"image/png","buffer":base64.b64decode(png)})
    expect(cards).to_contain_text("25%")
    page.click("#savePilot")
    page.reload()
    page.click('[data-panel="4"]')
    expect(cards).to_contain_text("25%")
    page.click("#clearPilot")
    expect(cards).not_to_contain_text("25%")
    page.locator('.pilot [href="#motor"]').click()
    page.select_option("#unitProfile", "2")
    page.click("#change")
    expect(page.locator(".sound h2")).to_contain_text("51")
    assert not errors, errors
    print(engine.name, "offline" if offline else "export", "passed")
    browser.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        for engine in (p.chromium, p.webkit):
            verify(engine, Path("build/Bhav-Offline.html").resolve().as_uri(), True)
            if len(sys.argv)>1:
                verify(engine, sys.argv[1], False)
