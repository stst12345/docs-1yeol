# PlainDocs — docs.1yeol.com

**No Sign-Up, No Watermark, 100% Free Document Generator.** Four tools, English at `/`, Korean at `/ko/`,
each one building a finished PDF or Word file *inside the visitor's browser*. No backend, no API, no
storage: the only server involvement is static file delivery from Cloudflare Pages.

| Tool | URL | What it does |
|---|---|---|
| Free Invoice Generator | `/invoice/` · `/ko/invoice/` | Line items, tax, discount, 7 currencies, PDF + Word |
| Resignation Letter | `/resignation-letter/` · `/ko/resignation-letter/` | 3 tones (formal 2 weeks / friendly / immediate), PDF + Word |
| ATS Resume Builder | `/resume/` · `/ko/resume/` | One-page single-column resume, one-page fit check, PDF + Word |
| Lease Addendum & Rent Receipt | `/lease-addendum/` · `/ko/lease-addendum/` | Rent receipt, pet / repair / extension addenda, PDF + Word |
| Hub | `/` · `/ko/` | Tool index, privacy promise, FAQ |
| Privacy & disclaimer | `/privacy/` · `/ko/privacy/` | Data handling, ads, template disclaimer |

## Architecture

```
public/
  index.html, ko/index.html          hub (EN / KO)
  <tool>/index.html                  one static page per tool, per language
  assets/style.css                   design system + @media print (only the sheet prints)
  assets/doc-core.js                 the engine: one document model → HTML preview · PDF (jsPDF) · DOCX (OOXML zip)
  assets/invoice.js, resignation.js, resume.js, lease.js
tools/build.py, tools/content.py     page generator (copy, fields, FAQ, JSON-LD, sitemap)
tests/test_ui.py                     Playwright end-to-end: real downloads, PDF text, DOCX package, JSON-LD
```

**One model, three renderings.** Each tool turns its form state into an array of blocks
(`h1`, `h2`, `p`, `two`, `table`, `bullets`, `signs`, `note`). `doc-core.js` renders that array to the
live preview, to a vector-text PDF through jsPDF, and to a real `.docx` package (store-only ZIP written
in ~80 lines, no dependency). The preview and the download therefore cannot drift apart.

- **PDF**: jsPDF, A4, 54pt margins, page numbers when >1 page, selectable text, no watermark.
  Korean documents lazily load NanumGothic (regular + bold) from jsDelivr and embed it, so Hangul is
  vector text rather than an image.
- **DOCX**: `[Content_Types].xml`, `_rels`, `word/document.xml`, `word/styles.xml`, `docProps` — opens in
  Word, Google Docs, Pages and LibreOffice; tables stay editable.
- **Print**: `@media print` hides every `[data-noprint]` element and prints only the document sheet at A4.

## Build & verify

```bash
cd tools && python3 build.py            # regenerates public/*.html, sitemap.xml, robots.txt, ads.txt, _headers
cd tests && LD_LIBRARY_PATH=/workspace/.libs/usr/lib/x86_64-linux-gnu python3 test_ui.py
```

`test_ui.py` runs a real Chromium: sample data in, preview assertions, PDF download parsed with pypdf
(text + page count), DOCX unzipped and read, JSON-LD parsed, hreflang/canonical checked, mobile overflow
checked, console kept clean. Result: `tests/out/result_ui.json`.

## Deploy

GitHub `stst12345/docs-1yeol` → Cloudflare Pages project `docs-1yeol` (no build command, output `public`)
→ custom domain `docs.1yeol.com` + CNAME. AdSense `ca-pub-3132562341790872`, three slots:
`4150381309` (top display), `5046183088` (in-article), `2228448054` (multiplex) — placed outside the form
and the download buttons. Ads are hidden automatically when unfilled.

Templates are informational only. Landlord-tenant, employment and tax rules differ by jurisdiction;
the pages say so, and so should anyone relying on them.
