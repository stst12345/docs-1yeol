# -*- coding: utf-8 -*-
"""End-to-end checks for PlainDocs: real browser, real downloads, real files."""
import json
import os
import re
import sys
import zipfile
from io import BytesIO

from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:8899")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT, exist_ok=True)
results = []


def serve():
    import functools
    import threading
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
    root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public")
    handler = functools.partial(SimpleHTTPRequestHandler, directory=root)
    httpd = ThreadingHTTPServer(("127.0.0.1", 8899), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def check(name, ok, detail=""):
    results.append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})


def pdf_text(path):
    from pypdf import PdfReader
    r = PdfReader(path)
    return len(r.pages), "\n".join((p.extract_text() or "") for p in r.pages)


def docx_text(path):
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        xml = z.read("word/document.xml").decode("utf-8")
    txt = re.sub(r"<[^>]+>", " ", xml)
    return names, re.sub(r"\s+", " ", txt)


TOOLS = [
    # slug, sample button label, expected strings in preview, filename prefix
    ("invoice", "Load sample", ["INVOICE", "Rivera Design Studio", "Bright Path Cafe", "3,585.24", "Amount due"], "invoice-"),
    ("resignation-letter", "Load sample", ["Priya Raman", "Northwind Labs", "Jordan A. Miller", "not legal advice"], "resignation-letter-"),
    ("resume", "Load sample", ["Jordan A. Miller", "SUMMARY", "EXPERIENCE", "EDUCATION", "SKILLS", "34%"], "resume-"),
    ("lease-addendum", "Load sample", ["PET ADDENDUM", "Mochi", "Cedar Lane Properties", "SIGNATURES"], "lease-addendum-"),
]
KO_TOOLS = [
    ("ko/invoice", "예시 채우기", ["청구서", "리베라 디자인", "부가세"], "invoice-"),
    ("ko/resignation-letter", "예시 채우기", ["김민수", "노스윈드랩스", "법률 자문"], "resignation-letter-"),
    ("ko/resume", "예시 채우기", ["KIM MINSU", "요약", "경력", "학력", "스킬"], "resume-"),
    ("ko/lease-addendum", "예시 채우기", ["반려동물", "모찌", "세다레인"], "lease-addendum-"),
]


def run_tool(page, slug, sample_label, expect, fname_prefix, tag):
    url = BASE + "/" + slug + "/"
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" and "adsbygoogle" not in m.text and "googlesyndication" not in m.text and "doubleclick" not in m.text else None)
    page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    page.goto(url, wait_until="load")
    page.wait_for_timeout(600)
    check(f"{tag} loads", page.title() != "", page.title())

    # JSON-LD parses
    lds = page.eval_on_selector_all('script[type="application/ld+json"]', "els => els.map(e => e.textContent)")
    types = []
    ok_json = True
    for raw in lds:
        try:
            types.append(json.loads(raw).get("@type"))
        except Exception as exc:
            ok_json = False
            check(f"{tag} JSON-LD parse", False, exc)
    check(f"{tag} JSON-LD parse", ok_json, ",".join(map(str, types)))
    check(f"{tag} JSON-LD 4 blocks", len(lds) == 4, len(lds))
    for want in ("WebApplication", "FAQPage", "HowTo", "BreadcrumbList"):
        check(f"{tag} ld {want}", want in types, types)

    # head SEO
    can = page.eval_on_selector('link[rel="canonical"]', "e => e.href")
    check(f"{tag} canonical", can.startswith("https://docs.1yeol.com/"), can)
    hl = page.eval_on_selector_all('link[rel="alternate"]', "els => els.map(e => e.getAttribute('hreflang') + ':' + e.href)")
    check(f"{tag} hreflang en/ko/x-default", len(hl) >= 3 and any(h.startswith("en:") for h in hl) and any(h.startswith("ko:") for h in hl) and any(h.startswith("x-default:") for h in hl), hl)

    # sample + preview
    page.click(f'[data-act="sample"]')
    page.wait_for_timeout(400)
    sheet = page.inner_text("[data-sheet]")
    for want in expect:
        check(f"{tag} preview has “{want}”", want in sheet, sheet[:180])

    # overflow check
    ov = page.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check(f"{tag} no horizontal overflow", ov <= 1, ov)

    # PDF download
    try:
        with page.expect_download(timeout=120000) as dl:
            page.click('.actions [data-act="pdf"]')
        d = dl.value
        path = os.path.join(OUT, f"{tag}.pdf")
        d.save_as(path)
        pages, text = pdf_text(path)
        check(f"{tag} PDF downloaded", os.path.getsize(path) > 1500, f"{os.path.getsize(path)}B, {pages}p, name={d.suggested_filename}")
        check(f"{tag} PDF filename", d.suggested_filename.startswith(fname_prefix) and d.suggested_filename.endswith(".pdf"), d.suggested_filename)
        check(f"{tag} PDF has 1 page", pages == 1, pages)
        check(f"{tag} PDF has no watermark", "PlainDocs" not in text and "docs.1yeol" not in text, text[-120:].replace("\n", " "))
        for want in expect[:3]:
            probe = want.replace("청구서", "청구서")
            check(f"{tag} PDF text has “{probe}”", probe in text, text[:160].replace("\n", " "))
    except Exception as exc:
        check(f"{tag} PDF downloaded", False, exc)

    # DOCX download
    try:
        with page.expect_download(timeout=60000) as dl2:
            page.click('.actions [data-act="docx"]')
        d2 = dl2.value
        path2 = os.path.join(OUT, f"{tag}.docx")
        d2.save_as(path2)
        names, txt = docx_text(path2)
        check(f"{tag} DOCX downloaded", os.path.getsize(path2) > 1200 and d2.suggested_filename.endswith(".docx"), f"{os.path.getsize(path2)}B {d2.suggested_filename}")
        check(f"{tag} DOCX package parts", "word/document.xml" in names and "[Content_Types].xml" in names, names)
        for want in expect[:2]:
            check(f"{tag} DOCX text has “{want}”", want in txt, txt[:160])
    except Exception as exc:
        check(f"{tag} DOCX downloaded", False, exc)

    check(f"{tag} console clean", len(errs) == 0, errs[:3])
    return errs


def main():
    serve()
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=["--no-sandbox"])
        ctx = br.new_context(viewport={"width": 1440, "height": 1000}, accept_downloads=True)
        page = ctx.new_page()
        for slug, label, expect, prefix in TOOLS:
            run_tool(page, slug, label, expect, prefix, slug.replace("-", "_"))
        for slug, label, expect, prefix in KO_TOOLS:
            run_tool(page, slug, label, expect, prefix, "ko_" + slug.split("/")[-1].replace("-", "_"))

        # print path: only the document sheet survives @media print
        page.goto(BASE + "/invoice/", wait_until="load")
        page.wait_for_timeout(500)
        page.click('[data-act="sample"]')
        page.wait_for_timeout(400)
        page.emulate_media(media="print")
        page.pdf(path=os.path.join(OUT, "print_invoice.pdf"), format="A4", print_background=True)
        page.emulate_media(media="screen")
        pp, ptext = pdf_text(os.path.join(OUT, "print_invoice.pdf"))
        check("print → A4 PDF", pp >= 1 and "INVOICE" in ptext, f"{pp}p")
        check("print hides site chrome", "Live preview" not in ptext and "Invoice questions" not in ptext, ptext[:100])
        check("print keeps totals", "3,585.24" in ptext, ptext[-80:])

        # hub pages
        for slug, tag in (("", "hub_en"), ("ko", "hub_ko")):
            page.goto(BASE + "/" + ("ko/" if slug else ""), wait_until="load")
            page.wait_for_timeout(400)
            cards = page.eval_on_selector_all("a.card", "els => els.map(e => e.getAttribute('href'))")
            check(f"{tag} 4 tool cards", len(cards) == 4, cards)
            check(f"{tag} cards point to tools", all("/invoice/" in c or "/resignation-letter/" in c or "/resume/" in c or "/lease-addendum/" in c for c in cards), cards)
            check(f"{tag} title/desc", page.title() != "" and page.eval_on_selector('meta[name="description"]', "e => e.content.length") >= 140)
            ov = page.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check(f"{tag} no overflow", ov <= 1, ov)

        # privacy
        page.goto(BASE + "/privacy/", wait_until="load")
        check("privacy page loads", "disclaimer" in page.inner_text("main").lower(), "")
        check("privacy has no ads", page.eval_on_selector_all("ins.adsbygoogle", "els => els.length") == 0)

        # language switch round-trip
        page.goto(BASE + "/invoice/", wait_until="load")
        href = page.eval_on_selector(".lang", "e => e.getAttribute('href')")
        check("lang switch → /ko/invoice/", href in ("/ko/invoice/", "https://docs.1yeol.com/ko/invoice/"), href)
        page.goto(BASE + "/ko/invoice/", wait_until="load")
        check("ko page reachable", page.url.endswith("/ko/invoice/") and "청구서" in page.inner_text("h1"), page.url)

        # mobile layout
        m = br.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
        mp = m.new_page()
        for slug in ("invoice", "resume", "ko/lease-addendum"):
            mp.goto(BASE + "/" + slug + "/", wait_until="load")
            mp.wait_for_timeout(400)
            ov = mp.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check(f"mobile {slug} no overflow", ov <= 1, ov)
            check(f"mobile {slug} preview visible", mp.is_visible("[data-sheet]"))
        br.close()

    bad = [r for r in results if not r["ok"]]
    with open(os.path.join(OUT, "result_ui.json"), "w", encoding="utf-8") as f:
        json.dump({"total": len(results), "pass": len(results) - len(bad), "fail": len(bad), "results": results}, f, ensure_ascii=False, indent=1)
    print(f"{len(results) - len(bad)} PASS / {len(bad)} FAIL")
    for r in bad:
        print("FAIL:", r["name"], "|", r["detail"])
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
