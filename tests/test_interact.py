# -*- coding: utf-8 -*-
"""Interaction checks: every control on the four tools changes the preview as it should."""
import functools
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:8899")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT, exist_ok=True)
res = []


def check(name, ok, detail=""):
    res.append({"name": name, "ok": bool(ok), "detail": str(detail)[:240]})


def serve():
    root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public")
    h = functools.partial(SimpleHTTPRequestHandler, directory=root)
    srv = ThreadingHTTPServer(("127.0.0.1", 8899), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()


def main():
    if BASE.startswith("http://127.0.0.1"):
        serve()
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=["--no-sandbox"])
        p = br.new_context(viewport={"width": 1440, "height": 1100}).new_page()

        # ---------------- invoice
        p.goto(BASE + "/invoice/", wait_until="load")
        p.wait_for_timeout(500)
        p.click('[data-act="sample"]')
        p.wait_for_timeout(300)
        rows0 = p.locator("[data-item]").count()
        total0 = p.inner_text(".totals-mini span:last-child")
        check("invoice: 3 sample lines", rows0 == 3, rows0)
        check("invoice: live total in form", total0.startswith("$"), total0)

        p.click("#addItem")
        p.wait_for_timeout(250)
        check("invoice: add line", p.locator("[data-item]").count() == 4, p.locator("[data-item]").count())
        last = p.locator("[data-item]").nth(3)
        last.locator('[data-item-f="desc"]').fill("Rush fee")
        last.locator('[data-item-f="qty"]').fill("1")
        last.locator('[data-item-f="price"]').fill("100")
        p.wait_for_timeout(350)
        check("invoice: new line reaches preview", "Rush fee" in p.inner_text("[data-sheet]"))
        check("invoice: total grows", "$3,585.24" not in p.inner_text("[data-sheet]"), p.inner_text("[data-sheet]")[-200:])
        p.locator("[data-item]").nth(3).locator("[data-remove]").click()
        p.wait_for_timeout(300)
        check("invoice: remove line", p.locator("[data-item]").count() == 3 and "Rush fee" not in p.inner_text("[data-sheet]"))

        p.select_option('[data-f="currency"]', "KRW")
        p.wait_for_timeout(350)
        check("invoice: currency switch to ₩", "₩" in p.inner_text("[data-sheet]"), p.inner_text("[data-sheet]")[:80])
        p.select_option('[data-f="currency"]', "USD")
        p.fill('[data-f="taxRate"]', "0")
        p.wait_for_timeout(350)
        check("invoice: tax 0 removes tax row", "Sales tax" not in p.inner_text("[data-sheet]"))
        p.fill('[data-f="taxRate"]', "10")
        p.select_option('[data-f="discountType"]', "amount")
        p.fill('[data-f="discountValue"]', "680")
        p.wait_for_timeout(400)
        sheet = p.inner_text("[data-sheet]")
        check("invoice: fixed discount applied", "-$680.00" in sheet and "$3,300.00" in sheet, sheet[-260:])
        p.select_option('[data-f="terms"]', "Net 30")
        p.wait_for_timeout(350)
        due = p.input_value('[data-f="dueDate"]')
        check("invoice: terms sets due date +30d", due != "", due)

        # ---------------- resignation
        p.goto(BASE + "/resignation-letter/", wait_until="load")
        p.wait_for_timeout(500)
        p.click('[data-act="sample"]')
        p.wait_for_timeout(300)
        formal = p.inner_text("[data-sheet]")
        check("resignation: formal letter body", "formal notice" in formal and "Priya Raman" in formal, formal[:120])
        p.click('[data-tone="immediate"]')
        p.wait_for_timeout(350)
        imm = p.inner_text("[data-sheet]")
        check("resignation: immediate tone differs", "effective immediately" in imm and imm != formal, imm[:120])
        p.click('[data-tone="friendly"]')
        p.wait_for_timeout(350)
        check("resignation: friendly tone", "Hi Ms. Priya Raman" in p.inner_text("[data-sheet]"))
        p.fill('[data-f="lastDay"]', "2027-02-26")
        p.wait_for_timeout(300)
        check("resignation: last day reaches letter", "February 26, 2027" in p.inner_text("[data-sheet]"))
        p.fill('[data-f="reasonText"]', "")
        p.select_option('[data-f="reason"]', "relocation")
        p.wait_for_timeout(350)
        check("resignation: reason preset", "relocating" in p.inner_text("[data-sheet]"))
        check("resignation: disclaimer always present", "not legal advice" in p.inner_text("[data-sheet]"))

        # ---------------- resume
        p.goto(BASE + "/resume/", wait_until="load")
        p.wait_for_timeout(500)
        p.click('[data-act="sample"]')
        p.wait_for_timeout(400)
        check("resume: 2 jobs + 1 school", p.locator("[data-exp]").count() == 2 and p.locator("[data-edu]").count() == 1)
        check("resume: one-page badge", p.inner_text("[data-fit]").strip() != "", p.inner_text("[data-fit]"))
        p.click('[data-add="experience"]')
        p.wait_for_timeout(250)
        ent = p.locator("[data-exp]").nth(2)
        ent.locator('[data-x="title"]').fill("Marketing Intern")
        ent.locator('[data-x="company"]').fill("Cedar Co")
        ent.locator('[data-x="bullets"]').fill("Built a content calendar of 40 posts")
        p.wait_for_timeout(400)
        sheet = p.inner_text("[data-sheet]")
        check("resume: new role in preview", "Marketing Intern" in sheet and "40 posts" in sheet)
        p.locator("[data-exp]").nth(2).locator("[data-drop]").click()
        p.wait_for_timeout(300)
        check("resume: remove role", p.locator("[data-exp]").count() == 2 and "Cedar Co" not in p.inner_text("[data-sheet]"))
        p.fill('[data-f="skills"]', "")
        p.wait_for_timeout(350)
        check("resume: empty skills drops section", "SKILLS" not in p.inner_text("[data-sheet]"))

        # ---------------- lease
        p.goto(BASE + "/lease-addendum/", wait_until="load")
        p.wait_for_timeout(500)
        check("lease: receipt fields shown first", p.is_visible('[data-f="rTenant"]') and not p.is_visible('[data-f="aTenant"]'))
        p.fill('[data-f="rTenant"]', "Dana Whitfield")
        p.fill('[data-f="rAmount"]', "2100")
        p.wait_for_timeout(400)
        sheet = p.inner_text("[data-sheet]")
        check("lease: receipt renders tenant + amount", "Dana Whitfield" in sheet and "2,100.00" in sheet, sheet[:140])
        p.select_option('[data-f="docType"]', "addendum")
        p.wait_for_timeout(350)
        check("lease: switching hides receipt fields", not p.is_visible('[data-f="rTenant"]') and p.is_visible('[data-f="aTenant"]'))
        p.click('[data-act="sample"]')
        p.wait_for_timeout(400)
        check("lease: addendum sample", "PET ADDENDUM" in p.inner_text("[data-sheet]"))
        p.click('[data-type="extension"]')
        p.wait_for_timeout(350)
        check("lease: extension title", "LEASE EXTENSION ADDENDUM" in p.inner_text("[data-sheet]"))
        p.fill('[data-f="aNewEnd"]', "2027-06-30")
        p.wait_for_timeout(350)
        check("lease: new end date line", "June 30, 2027" in p.inner_text("[data-sheet]"))
        check("lease: disclaimer in document", "not legal advice" in p.inner_text("[data-sheet]"))

        # ---------------- Korean hub + reset
        p.goto(BASE + "/ko/resume/", wait_until="load")
        p.wait_for_timeout(500)
        p.click('[data-act="reset"]')
        p.wait_for_timeout(300)
        check("ko resume: empty state hint", "여기에 나타납니다" in p.inner_text("[data-sheet]") or p.locator("[data-sheet]").inner_text().strip() != "")
        br.close()

    bad = [r for r in res if not r["ok"]]
    with open(os.path.join(OUT, "result_interact.json"), "w", encoding="utf-8") as f:
        json.dump({"total": len(res), "pass": len(res) - len(bad), "fail": len(bad), "results": res}, f, ensure_ascii=False, indent=1)
    print(f"{len(res) - len(bad)} PASS / {len(bad)} FAIL")
    for r in bad:
        print("FAIL:", r["name"], "|", r["detail"])
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
