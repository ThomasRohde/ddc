"""Makes one picture of all the drawings of a page. A page can have an overview and a detail."""
import base64
import pathlib
import sys

from playwright.sync_api import sync_playwright

source, target, scale = pathlib.Path(sys.argv[1]), sys.argv[2], float(sys.argv[3])
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1400, "height": 900}, device_scale_factor=scale)
    page.goto(source.resolve().as_uri() + "?motion=static", wait_until="domcontentloaded")
    try:
        page.wait_for_load_state("networkidle", timeout=15_000)
    except Exception:
        page.evaluate("window.stop()")
    page.evaluate("document.fonts.ready")
    # Leave out icons, legend samples and SVG elements in other SVG elements.
    drawings = [d for d in page.locator("svg:not(svg svg)").all() if (box := d.bounding_box()) and box["width"] >= 300]
    if not drawings:
        sys.exit("no drawing")
    if len(drawings) == 1:
        drawings[0].screenshot(path=target)
    else:
        pictures = [(base64.b64encode(d.screenshot()).decode(), d.bounding_box()["width"]) for d in drawings]
        # The space beside a narrow drawing has the colour of the page, as the reader sees it.
        ground = page.evaluate("getComputedStyle(document.body).backgroundColor")
        page.set_content(f'<body style="margin:0;background:{ground}"><div style="display:inline-block">' + "".join(
            f'<img src="data:image/png;base64,{data}" style="display:block;width:{width}px;margin-bottom:24px">' for data, width in pictures))
        page.wait_for_function("[...document.images].every(i => i.complete)")
        page.locator("div").screenshot(path=target)
    browser.close()
