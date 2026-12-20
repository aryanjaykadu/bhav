"""Browser smoke test for an exported Bhav site. Pass the export folder as argument."""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright, expect


def check(engine, url):
    browser = engine.launch()
    errors = []
    page = browser.new_page(viewport={"width": 360, "height": 790})
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**/*", lambda route: route.abort())
    page.set_default_timeout(10000)
    page.goto(url + "?lang=en&d=Kannuj&c=Potato&q=50#settings")
    html = page.locator("html")

    def option(group, value):
        return page.locator(f'[data-seg="{group}"] [data-val="{value}"]')

    for mode in ["reduced", "off", "full"]:
        option("glass", mode).click()
        expect(html).to_have_attribute("data-glass", mode)
        expect(option("glass", mode)).to_have_attribute("aria-pressed", "true")
    option("glass", "full").drag_to(option("glass", "off"))
    expect(html).to_have_attribute("data-glass", "off")
    option("glass", "off").press("ArrowLeft")
    expect(html).to_have_attribute("data-glass", "reduced")
    option("theme", "dark").click()
    option("text", "large").click()
    page.locator("[data-switch=motion]").check()
    option("lang", "hi").click()
    page.reload()
    for key, value in [("lang", "hi"), ("data-glass", "reduced"), ("data-theme", "dark"),
                       ("data-motion", "reduce"), ("data-text", "large")]:
        expect(html).to_have_attribute(key, value)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(url + "#circle")
    page.click(".post-toggle")
    page.fill("[name=price]", "800")
    plan = page.locator("#tradePlan")
    expect(plan).to_contain_text("32,575")
    expect(plan).to_contain_text("उदाहरण")
    page.fill("[name=price]", "810")
    expect(plan).to_contain_text("₹5/")
    page.select_option("[name=side]", "buy")
    expect(plan).to_contain_text("23,700")
    assert not errors, errors
    print(engine.name, "passed")
    browser.close()


if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=sys.argv[1])
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            for engine in (p.chromium, p.webkit):
                check(engine, f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
