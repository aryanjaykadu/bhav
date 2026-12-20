"""Optional two-browser smoke test. Run from the repo root with Playwright Chromium."""
import os
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright


def check(url):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            seller, buyer = [browser.new_page(viewport={"width": 375, "height": 820}) for _ in range(2)]
            for page in (seller, buyer):
                page.route("https://**/*", lambda route: route.abort())
                page.set_default_timeout(12000)
            seller.goto(url)
            seller.click(".post-toggle")
            seller.fill("[name=qty]", "22")
            seller.fill("[name=price]", "765")
            seller.click("#lotForm button")
            seller.wait_for_selector("[data-op=close]")
            buyer.goto(url)
            buyer.click(".post-toggle")
            buyer.select_option("[name=side]", "buy")
            buyer.fill("[name=qty]", "25")
            buyer.fill("[name=price]", "770")
            assert "16,830" in buyer.inner_text("#tradePlan")
            assert "3 q unmatched" in buyer.inner_text("#tradePlan")
            buyer.click(".post-toggle")
            buyer.fill("[data-lot] input", "710")
            buyer.click("[data-op=reply]")
            buyer.wait_for_selector("[data-op=withdraw]")
            seller.click("#refreshLots")
            seller.click("[data-op=select]")
            seller.wait_for_selector('[data-op=select]:has-text("Shortlisted")')
            buyer.click("#refreshLots")
            buyer.wait_for_selector('article b:has-text("Shortlisted")')
            buyer.click("[data-op=withdraw]")
            buyer.wait_for_selector("[data-op=reply]")
            seller.once("dialog", lambda dialog: dialog.accept())
            seller.click("[data-op=close]")
            seller.wait_for_selector("[data-op=close]", state="detached")
            buyer.click("#refreshLots")
            buyer.wait_for_selector("[data-lot]", state="detached")
            seller.click(".post-toggle")
            seller.fill("[name=qty]", "20")
            seller.fill("[name=price]", "815")
            seller.click("#lotForm button")
            seller.wait_for_selector("[data-op=close]")
            buyer.click("#refreshLots")
            buyer.fill("[data-lot] input", "820")
            buyer.click("[data-op=reply]")
            buyer.wait_for_selector("[data-op=withdraw]")
            seller.click("#refreshLots")
            seller.click("[data-op=select]")
            buyer.click("#refreshLots")
            buyer.wait_for_selector("[data-op=confirm]")
            buyer.once("dialog", lambda dialog: dialog.accept())
            buyer.click("[data-op=confirm]")
            buyer.wait_for_selector('article b:has-text("Agreement recorded")')
            seller.reload()
            seller.wait_for_selector('article b:has-text("Agreement recorded")')
            buyer.fill("[data-phone]", "9999999999")
            buyer.once("dialog", lambda dialog: dialog.accept())
            buyer.click("[data-op=contact]")
            buyer.wait_for_selector("[data-op=remove_contact]")
            seller.click("#refreshLots")
            seller.wait_for_selector('a[href="tel:9999999999"]')
            buyer.once("dialog", lambda dialog: dialog.accept())
            buyer.click("[data-op=cancel_deal]")
            buyer.wait_for_selector('article b:has-text("Agreement cancelled")')
            seller.click("#refreshLots")
            seller.wait_for_selector('article b:has-text("Agreement cancelled")')
            assert seller.locator('a[href="tel:9999999999"]').count() == 0
            print("Farmer circle passed across two browser contexts.")
        finally:
            browser.close()


def main():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    base = f"http://127.0.0.1:{port}"
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, BHAV_STATE_DIR=tmp, BHAV_AS_OF="data", BHAV_REFRESH_HOURS="0",
                   BHAV_DISABLE_LLM="1")
        process = subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app",
                                    "--host", "127.0.0.1", "--port", str(port)], env=env)
        try:
            for _ in range(120):
                if process.poll() is not None:
                    raise RuntimeError("Bhav server stopped during startup")
                try:
                    with urlopen(base + "/healthz", timeout=3):
                        break
                except OSError:
                    time.sleep(1)
            else:
                raise TimeoutError("Bhav server failed to start")
            check(base + "/?lang=en&d=Kannuj&c=Potato#circle")
        finally:
            process.terminate()
            process.wait(timeout=20)


if __name__ == "__main__":
    main()
