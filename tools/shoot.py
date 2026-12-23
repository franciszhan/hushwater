"""Screenshot the built game in headless Chromium.  Usage: python3 tools/shoot.py out.jpg [x,y]
Needs: pip install playwright && playwright install chromium.  Headless has no GPU: slow, and no guide to frame rate."""
import pathlib, sys, time
from playwright.sync_api import sync_playwright

out = sys.argv[1] if len(sys.argv) > 1 else "shot.jpg"
page_url = pathlib.Path(__file__).resolve().parent.parent.joinpath("Hushwater.html").as_uri() + "?verify"
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1440, "height": 810})
    page.on("pageerror", lambda e: print("PAGE ERROR", e))
    page.goto(page_url)
    page.wait_for_selector("#voyage-loading", state="hidden", timeout=90000)
    time.sleep(2.5)
    if len(sys.argv) > 2:
        x, y = sys.argv[2].split(",")
        page.evaluate(f"() => {{ const b = globalThis.__hushwater.world.state.boat; b.x = {float(x)}; b.y = {float(y)}; b.vx = b.vy = 0; }}")
        time.sleep(3)
    page.screenshot(path=out, type="jpeg", quality=88)
    browser.close()
