# -*- coding: utf-8 -*-
"""Live verification of https://docs.1yeol.com (HTTP, head, JSON-LD, PDF/DOCX on the live domain)."""
import json
import os
import re
import sys
import zipfile

import urllib.request

from playwright.sync_api import sync_playwright

BASE = "https://docs.1yeol.com"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT, exist_ok=True)
results = []
PATHS = ["/", "/ko/", "/invoice/", "/resignation-letter/", "/resume/", "/lease-addendum/", "/privacy/",
         "/ko/invoice/", "/ko/resignation-letter/", "/ko/resume/", "/ko/lease-addendum/", "/ko/privacy/"]
ASSETS = ["/assets/style.css", "/assets/doc-core.js", "/assets/invoice.js", "/assets/resignation.js",
          "/assets/resume.js", "/assets/lease.js", "/og-image.png", "/favicon.svg",
          "/sitemap.xml", "/robots.txt", "/ads.txt"]


def check(name, ok, detail=""):
    results.append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})


def head(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; docs1yeol-check/1.0)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.status, r.read()


def main():
    for p in PATHS:
        try:
            status, body = head(BASE + p)
            text = body.decode("utf-8", "ignore")
            check(f"200 {p}", status == 200, status)
            check(f"canonical {p}", 'rel="canonical"' in text and "docs.1yeol.com" in text)
            check(f"hreflang {p}", text.count('hreflang="') >= 3, text.count('hreflang="'))
            lds = re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S)
            ok = True
            types = []
            for raw in lds:
                try:
                    types.append(json.loads(raw).get("@type"))
                except Exception:
                    ok = False
            check(f"JSON-LD {p}", ok and len(lds) in (2, 4, 5), f"{len(lds)}: {types}")
            check(f"adsense meta {p}", 'name="google-adsense-account" content="ca-pub-3132562341790872"' in text)
            if p not in ("/privacy/", "/ko/privacy/"):
                check(f"3 ad slots {p}", text.count("adsbygoogle") >= 3, text.count("adsbygoogle"))
        except Exception as exc:
            check(f"200 {p}", False, exc)
    for a in ASSETS:
        try:
            status, body = head(BASE + a)
            check(f"200 {a}", status == 200, f"{status} {len(body)}B")
        except Exception as exc:
            check(f"200 {a}", False, exc)

    errs = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=["--no-sandbox"])
        ctx = br.new_context(viewport={"width": 1440, "height": 1000}, accept_downloads=True)
        page = ctx.new_page()
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" and not re.search(
            r"adsbygoogle|googlesyndication|doubleclick|frame-ancestors|ERR_BLOCKED", m.text) else None)
        page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))

        for slug, sample, expect in (
            ("invoice", "Load sample", ["INVOICE", "3,585.24"]),
            ("resume", "Load sample", ["Jordan A. Miller", "EXPERIENCE"]),
            ("ko/invoice", "예시 채우기", ["청구서", "₩4,048,000"]),
        ):
            page.goto(BASE + "/" + slug + "/", wait_until="load")
            page.wait_for_timeout(800)
            page.click('[data-act="sample"]')
            page.wait_for_timeout(500)
            sheet = page.inner_text("[data-sheet]")
            for w in expect:
                check(f"live preview {slug} has {w}", w in sheet, sheet[:120])
            with page.expect_download(timeout=150000) as dl:
                page.click('.actions [data-act="pdf"]')
            d = dl.value
            path = os.path.join(OUT, "live_" + slug.replace("/", "_") + ".pdf")
            d.save_as(path)
            size = os.path.getsize(path)
            check(f"live PDF {slug}", size > 2000 and d.suggested_filename.endswith(".pdf"), f"{size}B {d.suggested_filename}")
            with page.expect_download(timeout=90000) as dl2:
                page.click('.actions [data-act="docx"]')
            d2 = dl2.value
            p2 = os.path.join(OUT, "live_" + slug.replace("/", "_") + ".docx")
            d2.save_as(p2)
            with zipfile.ZipFile(p2) as z:
                xml = z.read("word/document.xml").decode("utf-8")
            check(f"live DOCX {slug}", "document.xml" not in xml and len(xml) > 1500, f"{os.path.getsize(p2)}B")

        # ad slot states on the live invoice page
        page.goto(BASE + "/invoice/", wait_until="load")
        page.wait_for_timeout(6000)
        slots = page.eval_on_selector_all("ins.adsbygoogle", "els => els.map(e => [e.getAttribute('data-ad-slot'), e.getAttribute('data-ad-status'), e.offsetHeight])")
        mine = {s[0] for s in slots}
        check("live ad slots present", {"4150381309", "5046183088", "2228448054"} <= mine, slots)
        ov = page.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check("live no overflow 1440", ov <= 1, ov)
        m = br.new_context(viewport={"width": 390, "height": 844})
        mp = m.new_page()
        for slug in ("/", "/resume/", "/ko/lease-addendum/"):
            mp.goto(BASE + slug, wait_until="load")
            mp.wait_for_timeout(700)
            o = mp.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check(f"live mobile no overflow {slug}", o <= 1, o)
        br.close()
    check("live console clean", len(errs) == 0, errs[:3])

    bad = [r for r in results if not r["ok"]]
    with open(os.path.join(OUT, "live_result.json"), "w", encoding="utf-8") as f:
        json.dump({"total": len(results), "pass": len(results) - len(bad), "fail": len(bad), "results": results}, f, ensure_ascii=False, indent=1)
    print(f"{len(results) - len(bad)} PASS / {len(bad)} FAIL")
    for r in bad:
        print("FAIL:", r["name"], "|", r["detail"])
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
