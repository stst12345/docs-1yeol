# -*- coding: utf-8 -*-
"""Builds the PlainDocs static site (docs.1yeol.com) from tools/content.py."""
import html
import json
import os
import re
import shutil
from datetime import date

from content import (BRAND, SITE, PUB, SLOTS, TOOL_ORDER, CARD, FIELDS, CHIPS, PAGES, HUB, PRIVACY)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB_DIR = os.path.join(ROOT, "public")
SLUG = {"invoice": "invoice", "resignation": "resignation-letter", "resume": "resume", "lease": "lease-addendum"}
SCRIPT = {"invoice": "invoice.js", "resignation": "resignation.js", "resume": "resume.js", "lease": "lease.js"}
PREFIX = {"invoice": "inv.", "resignation": "res.", "resume": "cv.", "lease": "lease."}
NAV = {"en": [("Free Invoice Generator", "/invoice/"), ("Resignation Letter", "/resignation-letter/"),
              ("ATS Resume", "/resume/"), ("Lease Addendum", "/lease-addendum/")],
       "ko": [("청구서", "/ko/invoice/"), ("사직서", "/ko/resignation-letter/"),
              ("이력서", "/ko/resume/"), ("임대차 부속서류", "/ko/lease-addendum/")]}
TODAY = date.today().isoformat()
BUILD = "20261231g"  # asset cache key (bump when css/js change)


def e(v):
    """Escape text for HTML, normalising any pre-escaped entities."""
    return html.escape(html.unescape(str(v if v is not None else "")), quote=True)


def pick(v, lang):
    if isinstance(v, dict):
        return v.get(lang, v.get("en", ""))
    return v


def url(lang, slug=""):
    base = SITE + ("/ko/" if lang == "ko" else "/")
    return base + (slug + "/" if slug else "")


# ------------------------------------------------------------------ fragments
def ad(kind, lang):
    slot = SLOTS[kind]
    extra = ""
    if kind == "mid":
        extra = ' data-ad-layout="in-article" data-ad-format="fluid"'
    elif kind == "bottom":
        extra = ' data-ad-format="autorelaxed"'
    else:
        extra = ' data-ad-format="auto" data-full-width-responsive="true"'
    label = "Advertisement" if lang == "en" else "광고"
    return ('<div class="wrap ad-wrap ad-%s" data-noprint aria-label="%s" role="complementary">\n'
            '  <ins class="adsbygoogle" style="display:block" data-ad-client="%s" data-ad-slot="%s"%s></ins>\n'
            '  <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>\n'
            '</div>\n') % (kind, label, PUB, slot, extra)


def head_ads():
    return ('  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=%s" crossorigin="anonymous"></script>\n' % PUB)


def jsonld(obj):
    return '  <script type="application/ld+json">%s</script>\n' % json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def org():
    return {"@type": "Organization", "name": BRAND, "url": SITE + "/"}


def crumb(lang, name, href):
    home = "Home" if lang == "en" else "홈"
    items = [{"@type": "ListItem", "position": 1, "name": home, "item": url(lang)}]
    if href:
        items.append({"@type": "ListItem", "position": 2, "name": name, "item": href})
    return {"@type": "BreadcrumbList", "itemListElement": items}


def faq_ld(faq):
    return {"@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}


def howto_ld(title, steps, lang):
    return {"@type": "HowTo", "name": title,
            "totalTime": "PT2M",
            "step": [{"@type": "HowToStep", "position": i + 1, "name": n, "text": t} for i, (n, t) in enumerate(steps)],
            "tool": [{"@type": "HowToTool", "name": "Web browser" if lang == "en" else "웹 브라우저"}]}


# ------------------------------------------------------------------ layout
def page(lang, title, desc, body, canonical, alt_ko, alt_en, ld_blocks, body_class, ads="tool", script=None, i18n=None, extra_js=""):
    other = "ko" if lang == "en" else "en"
    other_url = alt_ko if lang == "en" else alt_en
    nav = "".join('<a href="%s"%s>%s</a>' % (href, ' aria-current="page"' if body_class.endswith(href) else "", e(label))
                  for label, href in NAV[lang])
    labels = {"en": ("Free document tools", "Privacy & disclaimer", "Home"),
              "ko": ("무료 문서 도구", "개인정보·면책", "홈")}[lang]
    lang_label = "한국어" if lang == "en" else "English"
    doc_i18n = {"pdfWorking": "Preparing PDF…" if lang == "en" else "PDF 준비 중…",
                "pdfFallback": "Could not build the PDF here — the print dialog will open instead; choose \"Save as PDF\"." if lang == "en"
                else "PDF를 만들지 못했습니다. 인쇄 창이 열리면 'PDF로 저장'을 선택하세요.",
                "savedPdf": "PDF downloaded." if lang == "en" else "PDF를 내려받았습니다.",
                "savedDocx": "Word file downloaded." if lang == "en" else "워드 파일을 내려받았습니다.",
                "sample": "Load sample" if lang == "en" else "예시 채우기",
                "reset": "Reset" if lang == "en" else "초기화",
                "pdf": "Download PDF" if lang == "en" else "PDF 다운로드",
                "docx": "Download Word" if lang == "en" else "워드 다운로드",
                "print": "Print" if lang == "en" else "인쇄"}
    doc_i18n.update(i18n or {})

    parts = []
    parts.append('<!doctype html>\n<html lang="%s">\n<head>\n' % ("en" if lang == "en" else "ko"))
    parts.append('  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n')
    parts.append('  <title>%s</title>\n' % e(title))
    parts.append('  <meta name="description" content="%s">\n' % e(desc))
    parts.append('  <link rel="canonical" href="%s">\n' % canonical)
    parts.append('  <link rel="alternate" hreflang="en" href="%s">\n' % (alt_en or canonical))
    parts.append('  <link rel="alternate" hreflang="ko" href="%s">\n' % (alt_ko or canonical))
    parts.append('  <link rel="alternate" hreflang="x-default" href="%s">\n' % (alt_en or canonical))
    parts.append('  <meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large">\n')
    parts.append('  <meta name="google-adsense-account" content="%s">\n' % PUB)
    parts.append('  <meta name="theme-color" content="#0b1220">\n')
    parts.append('  <meta property="og:type" content="website">\n  <meta property="og:site_name" content="%s">\n' % BRAND)
    parts.append('  <meta property="og:locale" content="%s">\n' % ("en_US" if lang == "en" else "ko_KR"))
    parts.append('  <meta property="og:title" content="%s">\n  <meta property="og:description" content="%s">\n' % (e(title), e(desc)))
    parts.append('  <meta property="og:url" content="%s">\n' % canonical)
    parts.append('  <meta property="og:image" content="%s/og-image.png">\n' % SITE)
    parts.append('  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">\n')
    parts.append('  <meta name="twitter:card" content="summary_large_image">\n')
    parts.append('  <meta name="twitter:title" content="%s">\n  <meta name="twitter:description" content="%s">\n' % (e(title), e(desc)))
    parts.append('  <meta name="twitter:image" content="%s/og-image.png">\n' % SITE)
    parts.append('  <link rel="icon" href="/favicon.svg" type="image/svg+xml">\n')
    parts.append('  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>\n')
    parts.append('  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5.1.0/index.css">\n')
    if lang == "ko":
        parts.append('  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.1.1/400.css">\n')
    parts.append('  <link rel="stylesheet" href="/assets/style.css?v=%s">\n' % BUILD)
    if ads != "none":
        parts.append(head_ads())
    for block in ld_blocks:
        parts.append(jsonld(block))
    parts.append('</head>\n<body class="%s" data-lang="%s">\n' % (body_class, lang))
    parts.append('<a class="skip" href="#main">%s</a>\n' % ("Skip to content" if lang == "en" else "본문으로 건너뛰기"))
    parts.append('<header class="site-header" data-noprint>\n  <div class="wrap header-inner">\n')
    parts.append('    <a class="brand" href="%s"><span class="brand-mark" aria-hidden="true">P</span>'
                 '<span><strong>%s</strong><small>%s</small></span></a>\n'
                 % (url(lang), BRAND, "Free document generator" if lang == "en" else "무료 문서 생성기"))
    parts.append('    <nav class="nav" aria-label="%s">%s</nav>\n' % ("Main" if lang == "en" else "주요 메뉴", nav))
    parts.append('    <a class="lang" href="%s" hreflang="%s" lang="%s">%s</a>\n' % (other_url, other, other, lang_label))
    parts.append('  </div>\n</header>\n')
    parts.append(body)
    parts.append('<footer class="site-footer" data-noprint>\n  <div class="wrap frow">\n')
    parts.append('    <p style="margin:0">© %s %s · %s</p>\n' % (TODAY[:4], BRAND,
                "Documents are generated on your device." if lang == "en" else "문서는 사용자의 기기에서 만들어집니다."))
    parts.append('    <nav aria-label="%s"><a href="%s">%s</a><a href="%s">%s</a><a href="https://hub.1yeol.com/" rel="noopener">%s</a></nav>\n'
                 % ("Footer" if lang == "en" else "하단 메뉴", url(lang), labels[2],
                    url(lang, "privacy"), labels[1], labels[0]))
    parts.append('  </div>\n</footer>\n')
    parts.append('<script>window.DOC_I18N=%s;%s</script>\n' % (json.dumps(doc_i18n, ensure_ascii=False), extra_js))
    parts.append('<script src="/assets/doc-core.js?v=%s" defer></script>\n' % BUILD)
    if script:
        parts.append('<script src="/assets/%s?v=%s" defer></script>\n' % (script, BUILD))
    parts.append('<script>setTimeout(function(){Array.prototype.forEach.call(document.querySelectorAll(".ad-wrap"),'
                 'function(w){var i=w.querySelector("ins.adsbygoogle");if(!i)return;var s=i.getAttribute("data-ad-status");'
                 'if(s==="unfilled"||(!s&&i.offsetHeight<8)){w.style.display="none";}});},4000);</script>\n')
    parts.append('</body>\n</html>\n')
    return "".join(parts)


# ------------------------------------------------------------------ field rendering
def field_html(f, lang):
    name = f["n"]
    kind = f.get("k", "text")
    label = e(pick(f["l"], lang))
    ph = e(pick(f.get("ph", ""), lang))
    val = pick(f.get("v", ""), lang)
    attrs = f.get("attrs", "")
    rows = f.get("rows", 3)
    fid = "f_" + name
    cls = "field full" if f.get("full") else "field"
    if kind == "textarea":
        ctl = '<textarea id="%s" data-f="%s" rows="%d" placeholder="%s"%s>%s</textarea>' % (fid, name, rows, ph, (" " + attrs) if attrs else "", e(val))
    elif kind == "select":
        opts = []
        src = f["opts"]
        if isinstance(src, dict):
            src = src.get(lang, src.get("en", []))
        for o in src:
            ov, ol = o[0], pick(o[1], lang)
            opts.append('<option value="%s"%s>%s</option>' % (e(ov), " selected" if str(val) == str(ov) else "", e(ol)))
        ctl = '<select id="%s" data-f="%s">%s</select>' % (fid, name, "".join(opts))
    elif kind == "number":
        ctl = '<input id="%s" type="number" inputmode="decimal" data-f="%s" value="%s" placeholder="%s"%s>' % (
            fid, name, e(val), ph, (" " + attrs) if attrs else "")
    elif kind == "date":
        ctl = '<input id="%s" type="date" data-f="%s" value="%s">' % (fid, name, e(val))
    else:
        ctl = '<input id="%s" type="text" data-f="%s" value="%s" placeholder="%s" autocomplete="off"%s>' % (
            fid, name, e(val), ph, (" " + attrs) if attrs else "")
    return '<div class="%s"><label for="%s">%s</label>%s</div>' % (cls, fid, label, ctl)


def chips_html(key, lang):
    spec = CHIPS[key]
    items = []
    for it in spec["items"]:
        items.append('<button type="button" class="chip" data-%s="%s" aria-pressed="%s">%s</button>' % (
            "tone" if key == "tone" else "type", it["v"], "true" if it["v"] == spec["v"] else "false", e(pick(it, lang))))
    return ('<div class="chips" id="%sChips" role="group">%s</div>'
            '<input type="hidden" id="%sValue" data-f="%s" value="%s">' % (
                key, "".join(items), key, spec["n"], spec["v"]))


def form_html(key, lang):
    labels = {"en": {"addItem": "+ Add line item", "total": "Total", "addExp": "+ Add experience",
                     "addEdu": "+ Add education", "sample": "Load sample", "reset": "Reset",
                     "pdf": "Download PDF", "docx": "Download Word", "print": "Print",
                     "hint": "Every field is optional except the ones you need — the document simply leaves empty lines out."},
              "ko": {"addItem": "+ 항목 추가", "total": "합계", "addExp": "+ 경력 추가",
                     "addEdu": "+ 학력 추가", "sample": "예시 채우기", "reset": "초기화",
                     "pdf": "PDF 다운로드", "docx": "워드 다운로드", "print": "인쇄",
                     "hint": "필요한 항목만 채우면 됩니다. 비운 항목은 문서에서 빠집니다."}}[lang]
    out = ['<form id="docForm" class="panel form-col" data-noprint autocomplete="off" novalidate>\n']
    out.append('<div class="mobile-bar"><a class="btn small" href="#preview">%s</a>'
               '<button class="btn small primary" type="button" data-act="pdf">%s</button></div>\n'
               % ("Live preview ↓" if lang == "en" else "미리보기 ↓", e(labels["pdf"])))
    for sec in FIELDS[key]:
        grp = (' data-group="%s"' % sec["group"]) if sec.get("group") else ""
        hidden = ' hidden' if sec.get("group") == "addendum" else ""
        out.append('<fieldset class="fgroup"%s%s><legend>%s</legend>\n' % (grp, hidden, e(pick(sec["legend"], lang))))
        if sec.get("custom") == "items":
            out.append('<div id="items" class="items"></div>\n')
            out.append('<button class="btn small ghost" type="button" data-act="addItem" id="addItem">%s</button>\n' % e(labels["addItem"]))
            out.append('<div class="totals-mini"><span>%s</span><span data-mini-total>—</span></div>\n' % e(labels["total"]))
        elif sec.get("custom") in ("expList", "eduList"):
            kind = "experience" if sec["custom"] == "expList" else "education"
            out.append('<div id="%s"></div>\n' % sec["custom"])
            out.append('<button class="btn small ghost" type="button" data-add="%s">%s</button>\n'
                       % (kind, e(labels["addExp"] if kind == "experience" else labels["addEdu"])))
        else:
            out.append('<div class="form-grid">\n')
            for f in sec.get("fields", []):
                out.append(field_html(f, lang) + "\n")
            out.append('</div>\n')
        if sec.get("chips"):
            out.append(chips_html(sec["chips"], lang) + "\n")
        out.append('</fieldset>\n')
        out.append('<div class="sep"></div>\n')
    out.append('<div class="actions">\n')
    out.append('  <button class="btn primary grow" type="button" data-act="pdf">%s</button>\n' % e(labels["pdf"]))
    out.append('  <button class="btn grow" type="button" data-act="docx">%s</button>\n' % e(labels["docx"]))
    out.append('  <button class="btn" type="button" data-act="print">%s</button>\n' % e(labels["print"]))
    out.append('  <button class="btn" type="button" data-act="sample">%s</button>\n' % e(labels["sample"]))
    out.append('  <button class="btn" type="button" data-act="reset">%s</button>\n' % e(labels["reset"]))
    out.append('</div>\n<p class="status" data-status role="status" aria-live="polite"></p>\n')
    out.append('</form>\n')
    return "".join(out)


# ------------------------------------------------------------------ tool page
def tool_page(key, lang):
    p = PAGES[key][lang]
    slug = SLUG[key]
    other = "ko" if lang == "en" else "en"
    canonical = url(lang, slug)
    alt_en = url("en", slug)
    alt_ko = url("ko", slug)
    title = p["title"]
    desc = p["desc"]
    other_cards = [(k, CARD[k][lang]) for k in TOOL_ORDER if k != key]

    ld = [
        {"@context": "https://schema.org", "@type": "WebApplication",
         "name": re.sub(r"\s*—.*$", "", html.unescape(p["h1"])) if False else html.unescape(p["h1"]),
         "url": canonical,
         "applicationCategory": "BusinessApplication" if key in ("invoice", "resume", "lease") else "UtilitiesApplication",
         "operatingSystem": "Any", "browserRequirements": "Requires JavaScript",
         "inLanguage": "en" if lang == "en" else "ko",
         "isAccessibleForFree": True,
         "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
         "description": desc,
         "publisher": org()},
        dict(faq_ld(p["faq"]), **{"@context": "https://schema.org"}),
        dict(howto_ld(p["stepsTitle"], p["steps"], lang), **{"@context": "https://schema.org"}),
        dict(crumb(lang, html.unescape(re.sub(r"<[^>]+>", "", p["h1"])), canonical), **{"@context": "https://schema.org"}),
    ]

    badges = "".join('<li>%s</li>' % e(b) for b in p["badges"])
    steps = "".join('<li><strong>%s</strong> — %s</li>' % (e(n), e(t)) for n, t in p["steps"])
    faq = "".join('<details><summary>%s</summary><p>%s</p></details>' % (e(q), e(a)) for q, a in p["faq"])
    cards = "".join('<a class="card" href="%s"><span class="ico" aria-hidden="true">%s</span><strong>%s</strong><span>%s</span><span class="go">%s</span></a>'
                    % (url(lang, SLUG[k]), ["🧾", "✍️", "📄", "🏠"][TOOL_ORDER.index(k)], e(CARD[k][lang][0]), e(CARD[k][lang][1]),
                       "Open →" if lang == "en" else "열기 →") for k, _ in other_cards)
    legal = ('<div class="block"><p class="legal">%s</p></div>\n' % p["legal"]) if p.get("legal") else ""

    body = []
    body.append('<main id="main">\n<section class="hero" data-noprint><div class="wrap">\n')
    body.append('  <p class="eyebrow">%s</p>\n  <h1>%s</h1>\n  <p class="lede">%s</p>\n' % (e(p["eyebrow"]), p["h1"], e(p["lede"])))
    body.append('  <ul class="badges">%s</ul>\n' % badges)
    body.append('  <div class="answer"><p>%s</p></div>\n' % p["answer"])
    body.append('</div></section>\n')
    body.append(ad("top", lang))
    body.append('<section class="wrap tool" data-tool="%s">\n' % key)
    body.append(form_html(key, lang))
    body.append('<div class="preview-col" id="preview">\n  <div class="preview-bar" data-noprint>\n'
                 '    <span class="lbl">%s</span>\n'
                 '    <span class="fit" data-fit="0">%s</span>\n  </div>\n'
                 '  <div class="doc-sheet" data-sheet aria-live="polite"></div>\n</div>\n'
                 % ("Live preview" if lang == "en" else "실시간 미리보기",
                    "A4" if key != "resume" else ("One-page check" if lang == "en" else "1페이지 확인")))
    body.append('</section>\n')
    body.append(ad("mid", lang))
    body.append('<div class="wrap sections" data-noprint>\n')
    body.append('  <div class="block"><h2>%s</h2><ol class="steps">%s</ol></div>\n' % (e(p["stepsTitle"]), steps))
    body.append('  <div class="block"><h2>%s</h2><div class="faq">%s</div></div>\n' % (e(p["faqTitle"]), faq))
    if legal:
        body.append(legal)
    body.append('  <div class="block"><h2>%s</h2><div class="cards">%s</div></div>\n' % (e(p["related"]), cards))
    body.append('</div>\n')
    body.append(ad("bottom", lang))
    body.append('</main>\n')

    extra = ""
    if p.get("sample"):
        extra += "window.DOC_SAMPLE=%s;" % json.dumps(p["sample"], ensure_ascii=False)
    if p.get("tones"):
        extra += "window.DOC_TONES=%s;window.DOC_REASONS=%s;" % (
            json.dumps(p["tones"], ensure_ascii=False), json.dumps(p["reasons"], ensure_ascii=False))
    i18n = {PREFIX[key] + k: v for k, v in p["i18n"].items()}
    return page(lang, title, desc, "".join(body), canonical, alt_ko, alt_en, ld,
                "%s-%s" % (key, lang), ads="tool", script=SCRIPT[key], i18n=i18n, extra_js=extra)


# ------------------------------------------------------------------ hub page
def hub_page(lang):
    p = HUB[lang]
    canonical = url(lang)
    alt_en, alt_ko = url("en"), url("ko")
    cards = "".join('<a class="card" href="%s"><span class="ico" aria-hidden="true">%s</span><strong>%s</strong><span>%s</span><span class="go">%s</span></a>'
                    % (url(lang, SLUG[k]), ["🧾", "✍️", "📄", "🏠"][i], e(CARD[k][lang][0]), e(CARD[k][lang][1]),
                       "Open →" if lang == "en" else "열기 →") for i, k in enumerate(TOOL_ORDER))
    faq = "".join('<details><summary>%s</summary><p>%s</p></details>' % (e(q), e(a)) for q, a in p["faq"])
    ld = [
        {"@context": "https://schema.org", "@type": "CollectionPage", "name": p["title"], "url": canonical,
         "description": p["desc"], "inLanguage": "en" if lang == "en" else "ko",
         "isPartOf": {"@type": "WebSite", "name": BRAND, "url": SITE + "/"},
         "mainEntity": {"@type": "ItemList", "itemListElement": [
             {"@type": "ListItem", "position": i + 1, "name": CARD[k][lang][0], "url": url(lang, SLUG[k])}
             for i, k in enumerate(TOOL_ORDER)]}},
        dict(faq_ld(p["faq"]), **{"@context": "https://schema.org"}),
        dict(crumb(lang, "", ""), **{"@context": "https://schema.org"}),
        {"@context": "https://schema.org", "@type": "WebSite", "name": BRAND, "url": SITE + "/",
         "inLanguage": ["en", "ko"], "publisher": org()},
    ]
    body = []
    body.append('<main id="main">\n<section class="hero"><div class="wrap">\n')
    body.append('  <p class="eyebrow">%s</p>\n  <h1>%s</h1>\n  <p class="lede">%s</p>\n' % (e(p["eyebrow"]), e(p["h1"]), e(p["lede"])))
    body.append('  <ul class="badges">%s</ul>\n' % "".join('<li>%s</li>' % e(b) for b in p["badges"]))
    body.append('  <div class="answer"><p>%s</p></div>\n' % p["answer"])
    body.append('</div></section>\n')
    body.append(ad("top", lang))
    body.append('<div class="wrap sections">\n')
    body.append('  <div class="block"><h2>%s</h2><div class="cards">%s</div></div>\n' % (e(p["toolsTitle"]), cards))
    body.append('  <div class="block"><h2>%s</h2><p>%s</p></div>\n' % (e(p["whyTitle"]), e(p["why"])))
    body.append('  <div class="block"><h2>%s</h2><div class="faq">%s</div></div>\n' % (e(p["faqTitle"]), faq))
    body.append('</div>\n')
    body.append(ad("bottom", lang))
    body.append('</main>\n')
    return page(lang, p["title"], p["desc"], "".join(body), canonical, alt_ko, alt_en, ld, "hub-" + lang, ads="hub")


# ------------------------------------------------------------------ privacy page
def privacy_page(lang):
    p = PRIVACY[lang]
    canonical = url(lang, "privacy")
    ld = [{"@context": "https://schema.org", "@type": "WebPage", "name": p["title"], "url": canonical,
           "inLanguage": "en" if lang == "en" else "ko", "isPartOf": {"@type": "WebSite", "name": BRAND, "url": SITE + "/"}},
          dict(crumb(lang, html.unescape(p["h1"]), canonical), **{"@context": "https://schema.org"})]
    secs = "".join('<div class="block"><h2>%s</h2><p>%s</p></div>\n' % (e(h), e(t)) for h, t in p["sections"])
    body = ('<main id="main">\n<section class="hero"><div class="wrap">\n'
            '  <h1>%s</h1>\n  <p class="lede">%s</p>\n</div></section>\n'
            '<div class="wrap sections">%s</div>\n</main>\n' % (e(p["h1"]), e(p["lede"]), secs))
    return page(lang, p["title"], p["lede"][:150], body, canonical, url("ko", "privacy"), url("en", "privacy"), ld, "privacy-" + lang, ads="none")


# ------------------------------------------------------------------ files
def sitemap(urls):
    out = ['<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n']
    for loc, alt in urls:
        out.append('  <url>\n    <loc>%s</loc>\n' % loc)
        for hl in ("en", "ko", "x-default"):
            out.append('    <xhtml:link rel="alternate" hreflang="%s" href="%s"/>\n' % (hl, alt["en"] if hl == "x-default" else alt[hl]))
        out.append('    <lastmod>%s</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>%s</priority>\n  </url>\n'
                   % (TODAY, "1.0" if loc.rstrip("/") == SITE else "0.8"))
    out.append('</urlset>\n')
    return "".join(out)


def write(path, content, binary=False):
    full = os.path.join(PUB_DIR, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    mode = "wb" if binary else "w"
    with open(full, mode, **({} if binary else {"encoding": "utf-8"})) as f:
        f.write(content)


def main():
    for d in ("", "ko", "invoice", "resignation-letter", "resume", "lease-addendum", "privacy",
              "ko/invoice", "ko/resignation-letter", "ko/resume", "ko/lease-addendum", "ko/privacy", "assets"):
        os.makedirs(os.path.join(PUB_DIR, d), exist_ok=True)

    warn = []
    write("index.html", hub_page("en"))
    write("ko/index.html", hub_page("ko"))
    for key in TOOL_ORDER:
        write("%s/index.html" % SLUG[key], tool_page(key, "en"))
        write("ko/%s/index.html" % SLUG[key], tool_page(key, "ko"))
    write("privacy/index.html", privacy_page("en"))
    write("ko/privacy/index.html", privacy_page("ko"))

    urls = [(url("en"), {"en": url("en"), "ko": url("ko")}), (url("ko"), {"en": url("en"), "ko": url("ko")})]
    for key in TOOL_ORDER:
        sl = SLUG[key]
        urls.append((url("en", sl), {"en": url("en", sl), "ko": url("ko", sl)}))
        urls.append((url("ko", sl), {"en": url("en", sl), "ko": url("ko", sl)}))
    urls.append((url("en", "privacy"), {"en": url("en", "privacy"), "ko": url("ko", "privacy")}))
    urls.append((url("ko", "privacy"), {"en": url("en", "privacy"), "ko": url("ko", "privacy")}))
    write("sitemap.xml", sitemap(urls))

    write("robots.txt", "User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n" % SITE)
    write("ads.txt", "google.com, pub-3132562341790872, DIRECT, f08c47fec0942fa0\n")
    write("_headers", "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n"
                      "  Permissions-Policy: microphone=(), camera=(), geolocation=()\n  X-Frame-Options: SAMEORIGIN\n\n"
          "/assets/*\n  Cache-Control: public, max-age=3600\n\n/og-image.png\n  Cache-Control: public, max-age=86400\n")
    write("favicon.svg", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0b1220"/>'
                         '<path d="M22 16h13a11 11 0 0 1 0 22h-5v10h-8V16zm8 7v8h5a4 4 0 0 0 0-8h-5z" fill="#fff"/></svg>\n')

    # length checks
    for key in TOOL_ORDER:
        for lang in ("en", "ko"):
            p = PAGES[key][lang]
            if not (140 <= len(p["desc"]) <= 155):
                warn.append("%s/%s desc %d chars" % (key, lang, len(p["desc"])))
            if len(p["title"]) > 62:
                warn.append("%s/%s title %d chars" % (key, lang, len(p["title"])))
    for lang in ("en", "ko"):
        if not (140 <= len(HUB[lang]["desc"]) <= 155):
            warn.append("hub/%s desc %d chars" % (lang, len(HUB[lang]["desc"])))
        if len(HUB[lang]["title"]) > 62:
            warn.append("hub/%s title %d chars" % (lang, len(HUB[lang]["title"])))
    print("built %d files" % len([1 for r, d, fs in os.walk(PUB_DIR) for _ in fs]))
    for w in warn:
        print("WARN", w)


if __name__ == "__main__":
    main()
