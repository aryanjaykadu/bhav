"""Offline two-device village bulletin and finance/logistics browser smoke check."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

def verify(engine,url,offline):
    browser=engine.launch()
    sender=browser.new_page(offline=offline,viewport={"width":375,"height":820})
    receiver=browser.new_page(offline=offline,viewport={"width":375,"height":820})
    errors=[]
    for page in (sender,receiver):
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.goto(url)
        page.click('a[href="#village"]')
    sender.click('[data-action="bulletin"]')
    sender.click('[data-action="qr"]')
    qr=sender.locator(".village-qr svg").screenshot()
    if offline and engine.name=="chromium":
        Path("build/village-qr.png").write_bytes(qr)
    receiver.set_input_files("#villageScan",{"name":"bulletin.png","mimeType":"image/png","buffer":qr})
    expect(receiver.locator("#villageBody article")).to_have_count(1)
    expect(receiver.locator("#villageBody article")).to_contain_text("800")
    receiver.set_input_files("#villageScan",{"name":"bulletin.png","mimeType":"image/png","buffer":qr})
    expect(receiver.locator("#villageBody article")).to_have_count(1)
    sender.click('[data-action="share"]')
    packet=sender.locator('[data-field="packet"]').input_value()
    receiver.fill('[data-field="packet"]',packet)
    receiver.click('[data-action="import"]')
    expect(receiver.locator("#villageBody article")).to_have_count(1)
    receiver.reload()
    expect(receiver.locator("#villageBody article")).to_have_count(1)
    receiver.click('[data-action="route-mesh"]')
    expect(receiver.locator("#routeResult")).to_contain_text("Check")
    receiver.fill('[data-field="stop:4:x"]',"2")
    receiver.fill('[data-field="stop:4:y"]',"3")
    receiver.click('[data-action="route"]')
    expect(receiver.locator("#routeResult")).not_to_contain_text("Check")
    receiver.click('[data-action="remove-stop"][data-id="4"]')
    expect(receiver.locator("#routeResult")).to_contain_text("999")
    receiver.fill('[data-field="capacity"]',"19")
    receiver.click('[data-action="route"]')
    expect(receiver.locator("#routeResult")).to_contain_text("Check")
    receiver.fill('[data-field="capacity"]',"60")
    receiver.click('[data-action="route"]')
    expect(receiver.locator("#routeResult")).to_contain_text("999")
    receiver.click('[data-action="route-ledger"]')
    expect(receiver.locator('[data-field="entry"]')).to_have_value("freight 1309")
    receiver.fill('[data-field="entry"]',"डीज़ल ८५०")
    receiver.click('[data-action="review"]')
    receiver.click('[data-action="save-entry"]')
    expect(receiver.locator("#villageBody")).to_contain_text("4,150")
    receiver.fill('[data-field="entry"]',"sold 12000")
    receiver.click('[data-action="review"]')
    receiver.click('[data-action="save-entry"]')
    expect(receiver.locator("#villageBody")).to_contain_text("16,150")
    receiver.reload()
    receiver.click('[data-tab="2"]')
    expect(receiver.locator("#villageBody")).to_contain_text("16,150")
    assert receiver.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors, errors
    print(engine.name, "offline" if offline else "public", "mesh, QR, routes, ledger passed")
    browser.close()

if __name__=="__main__":
    with sync_playwright() as p:
        for engine in (p.chromium,p.webkit):
            verify(engine,Path("build/Bhav-Offline.html").resolve().as_uri(),True)
            if len(sys.argv)>1:
                verify(engine,sys.argv[1],False)

