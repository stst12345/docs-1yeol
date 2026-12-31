# -*- coding: utf-8 -*-
"""Live screenshots of https://docs.1yeol.com (desktop 1440 / mobile 390) + hub card + PDF render."""
import os
import sys

import fitz  # pymupdf
from playwright.sync_api import sync_playwright

BASE = "https://docs.1yeol.com"
ATT = "/workspace/attachments/2026-12-31"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tests", "out")
os.makedirs(ATT, exist_ok=True)


def main():
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=["--no-sandbox"])
        ctx = br.new_context(viewport={"width": 1440, "height": 1000}, accept_downloads=True)
        page = ctx.new_page()
        page.goto(BASE + "/", wait_until="load")
        page.wait_for_timeout(9000)  # let the unfilled ad slot collapse
        page.screenshot(path=os.path.join(ATT, "docs-1yeol-desktop.png"))

        for slug, name in (("invoice", "docs-1yeol-invoice.png"), ("resume", "docs-1yeol-resume.png"),
                           ("lease-addendum", "docs-1yeol-lease.png"), ("resignation-letter", "docs-1yeol-resignation.png"),
                           ("ko/invoice", "docs-1yeol-ko-invoice.png")):
            page.goto(BASE + "/" + slug + "/", wait_until="load")
            page.wait_for_timeout(1200)
            page.click('[data-act="sample"]')
            page.wait_for_timeout(600)
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(ATT, name))

        # hub card proof
        page.goto("https://hub.1yeol.com/", wait_until="load")
        page.wait_for_timeout(1200)
        page.fill("#searchInput", "문서") if page.query_selector("#searchInput") else None
        page.wait_for_timeout(700)
        page.screenshot(path=os.path.join(ATT, "docs-1yeol-hub-card.png"))

        m = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        mp = m.new_page()
        mp.goto(BASE + "/", wait_until="load")
        mp.wait_for_timeout(9000)
        mp.screenshot(path=os.path.join(ATT, "docs-1yeol-mobile.png"))
        mp.goto(BASE + "/invoice/", wait_until="load")
        mp.wait_for_timeout(1200)
        mp.click('[data-act="sample"]')
        mp.wait_for_timeout(600)
        mp.evaluate("() => document.getElementById('preview').scrollIntoView()")
        mp.wait_for_timeout(500)
        mp.screenshot(path=os.path.join(ATT, "docs-1yeol-mobile-invoice.png"))
        br.close()

    # render the generated live PDFs as images for proof
    for f, name in (("live_invoice.pdf", "docs-1yeol-pdf-invoice.png"), ("live_ko_invoice.pdf", "docs-1yeol-pdf-ko-invoice.png"),
                    ("live_resume.pdf", "docs-1yeol-pdf-resume.png")):
        path = os.path.join(OUT, f)
        if os.path.exists(path):
            doc = fitz.open(path)
            pix = doc[0].get_pixmap(dpi=110)
            pix.save(os.path.join(ATT, name))
            print("rendered", name, pix.width, pix.height)


if __name__ == "__main__":
    sys.exit(main())
