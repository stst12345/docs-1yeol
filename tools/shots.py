# -*- coding: utf-8 -*-
"""OG image + live screenshots for proof (desktop 1440, mobile 390)."""
import functools
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PUB = os.path.join(ROOT, "public")
ATT = "/workspace/attachments/2026-12-31"
BASE = os.environ.get("BASE", "http://127.0.0.1:8899")
os.makedirs(ATT, exist_ok=True)


def serve():
    handler = functools.partial(SimpleHTTPRequestHandler, directory=PUB)
    httpd = ThreadingHTTPServer(("127.0.0.1", 8899), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()


def main():
    if BASE.startswith("http://127.0.0.1"):
        serve()
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=["--no-sandbox"])
        # OG image 1200x630
        g = br.new_context(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
        gp = g.new_page()
        gp.goto("file://" + os.path.join(HERE, "og.html"))
        gp.wait_for_timeout(300)
        gp.screenshot(path=os.path.join(PUB, "og-image.png"))
        print("og-image.png", os.path.getsize(os.path.join(PUB, "og-image.png")))

        ctx = br.new_context(viewport={"width": 1440, "height": 1000})
        page = ctx.new_page()
        shots = [
            ("", None, "docs-1yeol-desktop.png"),
            ("invoice", '[data-act="sample"]', "docs-1yeol-invoice.png"),
            ("resume", '[data-act="sample"]', "docs-1yeol-resume.png"),
            ("lease-addendum", '[data-act="sample"]', "docs-1yeol-lease.png"),
            ("resignation-letter", '[data-act="sample"]', "docs-1yeol-resignation.png"),
            ("ko/invoice", '[data-act="sample"]', "docs-1yeol-ko-invoice.png"),
        ]
        for slug, btn, name in shots:
            page.goto(BASE + "/" + (slug + "/" if slug else ""), wait_until="load")
            page.wait_for_timeout(500)
            if btn:
                page.click(btn)
                page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(ATT, name))
        # scrolled view of the sections + faq
        page.goto(BASE + "/invoice/", wait_until="load")
        page.wait_for_timeout(400)
        page.evaluate("() => window.scrollTo(0, document.querySelector('.sections').offsetTop - 40)")
        page.wait_for_timeout(300)
        page.screenshot(path=os.path.join(ATT, "docs-1yeol-sections.png"))

        m = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        mp = m.new_page()
        for slug, name in (("", "docs-1yeol-mobile.png"), ("invoice", "docs-1yeol-mobile-invoice.png")):
            mp.goto(BASE + "/" + (slug + "/" if slug else ""), wait_until="load")
            mp.wait_for_timeout(400)
            if slug:
                mp.click('[data-act="sample"]')
                mp.wait_for_timeout(400)
            mp.screenshot(path=os.path.join(ATT, name))
        br.close()
    for f in sorted(os.listdir(ATT)):
        if f.startswith("docs-1yeol"):
            print(f, os.path.getsize(os.path.join(ATT, f)))


if __name__ == "__main__":
    main()
