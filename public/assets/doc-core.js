/* PlainDocs core — one document model rendered three ways:
   HTML preview · print/PDF (jsPDF, vector text) · Word .docx (real OOXML package).
   Everything runs in the browser. No input value is ever sent anywhere. */
(function (global) {
  'use strict';

  var PLAIN = {};
  var JSPDF_URLS = [
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'
  ];
  var KO_FONT = {
    normal: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/nanumgothic/NanumGothic-Regular.ttf',
    bold: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/nanumgothic/NanumGothic-Bold.ttf'
  };
  var fontCache = {};

  /* ---------------------------------------------------------------- utils */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function txt(s) { return String(s == null ? '' : s).replace(/\r\n/g, '\n').trim(); }
  function hasCJK(s) { return /[\u1100-\u11FF\u2E80-\uA4CF\uA960-\uA97F\uAC00-\uD7FB\uF900-\uFAFF]/.test(String(s || '')); }
  function modelText(model) {
    var out = [];
    model.forEach(function (b) {
      if (b.text) out.push(b.text);
      if (b.left) out.push(b.left);
      if (b.right) out.push(b.right);
      if (b.items) out.push(b.items.join(' '));
      if (b.rows) b.rows.forEach(function (r) { out.push(r.join(' ')); });
      if (b.head) out.push(b.head.join(' '));
    });
    return out.join('\n');
  }
  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
  }
  function slug(s, fallback) {
    var v = String(s || '').toLowerCase().replace(/[^a-z0-9\uac00-\ud7a3]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return v || fallback || 'document';
  }

  /* ------------------------------------------------------- HTML rendering */
  function block(b) {
    if (!b) return '';
    switch (b.t) {
      case 'h1': return '<h1 class="d-h1">' + esc(b.text) + '</h1>';
      case 'h2': return '<h2 class="d-h2">' + esc(b.text) + '</h2>';
      case 'h3': return '<h3 class="d-h3">' + esc(b.text) + '</h3>';
      case 'p': return '<p class="d-p' + (b.bold ? ' is-bold' : '') + (b.small ? ' is-small' : '') + (b.italic ? ' is-italic' : '') + (b.right ? ' is-right' : '') + (b.keep ? ' keep' : '') + '">' + esc(b.text).replace(/\n/g, '<br>') + '</p>';
      case 'two': return '<div class="d-two' + (b.bold ? ' is-bold' : '') + (b.small ? ' is-small' : '') + '"><span>' + esc(b.left) + '</span><span>' + esc(b.right) + '</span></div>';
      case 'hr': return '<hr class="d-hr">';
      case 'gap': return '<div class="d-gap" style="height:' + (b.h || 8) + 'px"></div>';
      case 'note': return '<p class="d-note">' + esc(b.text) + '</p>';
      case 'bullets': return '<ul class="d-ul">' + (b.items || []).map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>';
      case 'table':
        var cols = b.cols || [];
        var grid = cols.map(function (c) { return (c.w || 1) + 'fr'; }).join(' ');
        var head = b.head ? '<div class="d-tr d-th" style="grid-template-columns:' + grid + '">' +
          b.head.map(function (h, i) { return '<span class="' + (cols[i] && cols[i].align === 'right' ? 'ar' : '') + '">' + esc(h) + '</span>'; }).join('') + '</div>' : '';
        var rows = (b.rows || []).map(function (r) {
          return '<div class="d-tr" style="grid-template-columns:' + grid + '">' +
            r.map(function (c, i) { return '<span class="' + (cols[i] && cols[i].align === 'right' ? 'ar' : '') + '">' + esc(c).replace(/\n/g, '<br>') + '</span>'; }).join('') + '</div>';
        }).join('');
        return '<div class="d-table">' + head + rows + '</div>';
      case 'sign':
        return '<div class="d-sign"><div class="d-sign-line"></div><p class="d-p is-small">' + esc(b.text) + '</p></div>';
      case 'sigs':
        return '<div class="d-sigs">' + (b.items || []).map(function (it) {
          return '<div class="d-sign"><div class="d-sign-line"></div><p class="d-p is-small">' + esc(it) + '</p></div>';
        }).join('') + '</div>';
      default: return '';
    }
  }
  PLAIN.toHTML = function (model) {
    return model.map(block).join('');
  };

  /* ------------------------------------------------------------- jsPDF */
  function loadScript(url) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('load failed: ' + url)); };
      document.head.appendChild(s);
    });
  }
  function ensureJsPDF() {
    if (global.jspdf && global.jspdf.jsPDF) return Promise.resolve(global.jspdf.jsPDF);
    return JSPDF_URLS.reduce(function (chain, url) {
      return chain.catch(function () { return loadScript(url).then(function () {
        if (!(global.jspdf && global.jspdf.jsPDF)) throw new Error('no jsPDF');
        return global.jspdf.jsPDF;
      }); });
    }, Promise.reject(new Error('start')));
  }
  function b64(buf) {
    var bytes = new Uint8Array(buf), out = '', chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(out);
  }
  function loadKoFont(which) {
    if (!fontCache[which]) {
      fontCache[which] = fetch(KO_FONT[which]).then(function (r) {
        if (!r.ok) throw new Error('font ' + r.status);
        return r.arrayBuffer();
      }).then(b64);
    }
    return fontCache[which];
  }
  function wrapLines(pdf, text, maxW) {
    var out = [];
    String(text == null ? '' : text).split('\n').forEach(function (para) {
      if (!para) { out.push(''); return; }
      var tokens = para.split(/(\s+)/), line = '', pushed = false;
      tokens.forEach(function (tk) {
        if (!tk) return;
        var cand = line + tk;
        if (pdf.getTextWidth(cand) <= maxW) { line = cand; return; }
        if (!tk.trim()) { out.push(line.replace(/\s+$/, '')); line = ''; pushed = true; return; }
        if (line.trim()) { out.push(line.replace(/\s+$/, '')); line = ''; }
        if (pdf.getTextWidth(tk) <= maxW) { line = tk; return; }
        var buf = '';
        Array.from(tk).forEach(function (ch) {
          if (buf && pdf.getTextWidth(buf + ch) > maxW) { out.push(buf); buf = ch; } else { buf += ch; }
        });
        line = buf;
        pushed = true;
      });
      if (line.trim() || !pushed) out.push(line.replace(/\s+$/, ''));
    });
    return out;
  }
  PLAIN.toPDF = function (model, opts) {
    opts = opts || {};
    var wide = hasCJK(modelText(model));
    return ensureJsPDF().then(function (JsPDF) {
      var fontReady = wide
        ? Promise.all([loadKoFont('normal'), loadKoFont('bold')])
        : Promise.resolve(null);
      return fontReady.then(function (fonts) {
        var pdf = new JsPDF({ unit: 'pt', format: 'a4', compress: true });
        var PW = pdf.internal.pageSize.getWidth();
        var PH = pdf.internal.pageSize.getHeight();
        var M = 54, W = PW - M * 2, y = M;
        var FONT = 'helvetica';
        if (wide) {
          pdf.addFileToVFS('NanumGothic.ttf', fonts[0]);
          pdf.addFont('NanumGothic.ttf', 'Nanum', 'normal');
          pdf.addFileToVFS('NanumGothic-Bold.ttf', fonts[1]);
          pdf.addFont('NanumGothic-Bold.ttf', 'Nanum', 'bold');
          FONT = 'Nanum';
        }
        function setF(bold, size, color) {
          pdf.setFont(FONT, wide ? (bold ? 'bold' : 'normal') : (bold ? 'bold' : 'normal'));
          pdf.setFontSize(size);
          pdf.setTextColor(color || '#111111');
        }
        function ensure(h) {
          if (y + h > PH - M - 12) { pdf.addPage(); y = M; }
        }
        function write(text, o) {
          o = o || {};
          var size = o.size || 10, lh = o.lh || size * 1.45;
          setF(!!o.bold, size, o.color);
          var lines = wrapLines(pdf, text, o.width || W);
          lines.forEach(function (ln) {
            ensure(lh);
            var x = M;
            if (o.align === 'right') x = M + (o.width || W);
            if (o.align === 'center') x = M + (o.width || W) / 2;
            pdf.text(ln, x, y + size * 0.82, { align: o.align || 'left' });
            y += lh;
          });
        }
        model.forEach(function (b) {
          switch (b.t) {
            case 'h1':
              y += 2;
              write(b.text, { size: 20, lh: 25, bold: true, color: '#0b1220' });
              y += 4; break;
            case 'h2':
              y += 10;
              write(String(b.text || '').toUpperCase(), { size: 10.5, lh: 14, bold: true, color: '#0b1220' });
              y += 3; break;
            case 'h3':
              write(b.text, { size: 10, lh: 13, bold: true }); break;
            case 'p':
              write(b.text, { size: b.small ? 8.6 : 10, lh: b.small ? 11.6 : 13.6, bold: !!b.bold, color: b.small ? '#4b5563' : '#111111' });
              y += 1; break;
            case 'note':
              y += 4;
              write(b.text, { size: 7.8, lh: 10.4, color: '#6b7280' }); break;
            case 'two': {
              var size2 = b.small ? 8.6 : 10, lh2 = size2 * 1.4;
              ensure(lh2);
              setF(!!b.bold, size2, b.small ? '#4b5563' : '#111111');
              pdf.text(String(b.left || ''), M, y + size2 * 0.82);
              pdf.text(String(b.right || ''), M + W, y + size2 * 0.82, { align: 'right' });
              y += lh2; break;
            }
            case 'hr':
              ensure(10);
              pdf.setDrawColor('#d7dbe4'); pdf.setLineWidth(0.7);
              pdf.line(M, y + 4, M + W, y + 4);
              y += 12; break;
            case 'gap': y += (b.h || 8); break;
            case 'bullets':
              (b.items || []).forEach(function (it) {
                var size3 = 10, lh3 = 13.6;
                setF(false, size3, '#111111');
                var lines3 = wrapLines(pdf, it, W - 12);
                lines3.forEach(function (ln, i) {
                  ensure(lh3);
                  if (i === 0) pdf.text('\u2022', M + 1, y + size3 * 0.82);
                  pdf.text(ln, M + 12, y + size3 * 0.82);
                  y += lh3;
                });
              });
              y += 1; break;
            case 'table': {
              var cols = b.cols || [];
              var total = cols.reduce(function (s, c) { return s + (c.w || 1); }, 0);
              var xs = [], acc = M;
              cols.forEach(function (c) { var w = W * (c.w || 1) / total; xs.push({ x: acc, w: w, align: c.align || 'left' }); acc += w; });
              function row(cells, o) {
                o = o || {};
                var size4 = 9.4, lh4 = 12.4, lines = [], maxN = 1;
                cells.forEach(function (c, i) {
                  var l = wrapLines(pdf, c, xs[i].w - 8);
                  lines.push(l); maxN = Math.max(maxN, l.length);
                });
                ensure(lh4 * maxN + 8);
                setF(!!o.bold, size4, o.bold ? '#111111' : '#111111');
                lines.forEach(function (l, i) {
                  l.forEach(function (ln, j) {
                    var yy = y + 3 + j * lh4 + size4 * 0.82;
                    var al = xs[i].align;
                    var xx = al === 'right' ? xs[i].x + xs[i].w - 4 : xs[i].x + (i === 0 ? 0 : 4);
                    pdf.text(ln, xx, yy, { align: al === 'right' ? 'right' : 'left' });
                  });
                });
                y += lh4 * maxN + 6;
                if (o.line) {
                  pdf.setDrawColor(o.line === 'strong' ? '#9aa3b2' : '#e3e6ed');
                  pdf.setLineWidth(0.6);
                  pdf.line(M, y - 2, M + W, y - 2);
                }
                if (o.bold) { /* underline total */ }
              }
              if (b.head) { row(b.head, { bold: true, line: 'strong' }); }
              else {
                ensure(4); pdf.setDrawColor('#9aa3b2'); pdf.setLineWidth(0.6);
                pdf.line(M, y, M + W, y); y += 6;
              }
              (b.rows || []).forEach(function (r) { row(r, { line: 'thin' }); });
              y += 4; break;
            }
            case 'sign': {
              y += 18;
              ensure(26);
              pdf.setDrawColor('#9aa3b2'); pdf.setLineWidth(0.6);
              pdf.line(M, y, M + W * 0.45, y);
              y += 4;
              write(b.text, { size: 8.4, lh: 11, color: '#4b5563' });
              break;
            }
            case 'sigs': {
              y += 20;
              var half = (W - 24) / 2;
              (b.items || []).slice(0, 2).forEach(function (it, i) {
                ensure(26);
                var bx = M + i * (half + 24);
                pdf.setDrawColor('#9aa3b2'); pdf.setLineWidth(0.6);
                pdf.line(bx, y, bx + half, y);
                setF(false, 8.4, '#4b5563');
                pdf.text(String(it || ''), bx, y + 11);
              });
              y += 22;
              break;
            }
            default: break;
          }
        });
        var pages = pdf.internal.getNumberOfPages();
        if (pages > 1) {
          for (var p = 1; p <= pages; p++) {
            pdf.setPage(p);
            setF(false, 7.6, '#9aa3b2');
            pdf.text(p + ' / ' + pages, PW / 2, PH - 26, { align: 'center' });
          }
        }
        return pdf;
      });
    });
  };

  /* --------------------------------------------------------------- DOCX */
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) { c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); } t[n] = c >>> 0; }
    return t;
  })();
  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) { c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0;
    var now = new Date();
    var dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2)) & 0xFFFF;
    var dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;
    files.forEach(function (f) {
      var nameU8 = enc.encode(f.name);
      var data = f.data instanceof Uint8Array ? f.data : enc.encode(f.data);
      var crc = crc32(data);
      var lh = new Uint8Array(30 + nameU8.length), dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0, true);
      dv.setUint16(8, 0, true); dv.setUint16(10, dosTime, true); dv.setUint16(12, dosDate, true);
      dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
      dv.setUint16(26, nameU8.length, true); dv.setUint16(28, 0, true);
      lh.set(nameU8, 30);
      parts.push(lh, data);
      var ch = new Uint8Array(46 + nameU8.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0, true); cv.setUint16(10, 0, true); cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true); cv.setUint16(28, nameU8.length, true);
      cv.setUint16(30, 0, true); cv.setUint16(32, 0, true); cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true); cv.setUint32(38, 0, true); cv.setUint32(42, offset, true);
      ch.set(nameU8, 46);
      central.push(ch);
      offset += lh.length + data.length;
    });
    var cdSize = central.reduce(function (s, c) { return s + c.length; }, 0);
    var eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
    ev.setUint16(8, central.length, true); ev.setUint16(10, central.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
    return new Blob(parts.concat(central, [eocd]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  var FONTS = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Malgun Gothic"/>';
  function run(text, o) {
    o = o || {};
    var rpr = '<w:rPr>' + FONTS + (o.bold ? '<w:b/>' : '') + (o.italic ? '<w:i/>' : '') +
      '<w:sz w:val="' + Math.round((o.size || 10) * 2) + '"/><w:szCs w:val="' + Math.round((o.size || 10) * 2) + '"/>' +
      (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + '</w:rPr>';
    var pieces = String(text == null ? '' : text).split('\n');
    return pieces.map(function (p, i) {
      return '<w:r>' + rpr + (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + esc(p) + '</w:t></w:r>';
    }).join('');
  }
  function para(text, o) {
    o = o || {};
    var ppr = '<w:pPr><w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after || 0) + '" w:line="' + (o.line || 240) + '" w:lineRule="auto"/>' +
      (o.align ? '<w:jc w:val="' + o.align + '"/>' : '') +
      (o.indent ? '<w:ind w:left="' + o.indent + '" w:hanging="' + (o.hanging || 0) + '"/>' : '') +
      (o.border ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="D7DBE4"/></w:pBdr>' : '') + '</w:pPr>';
    return '<w:p>' + ppr + run(text, o) + '</w:p>';
  }
  function cell(text, o) {
    o = o || {};
    return '<w:tc><w:tcPr><w:tcW w:w="' + (o.w || 0) + '" w:type="' + (o.w ? 'dxa' : 'auto') + '"/>' +
      (o.align ? '<w:vAlign w:val="center"/>' : '') + '</w:tcPr>' +
      '<w:p><w:pPr><w:spacing w:before="20" w:after="20" w:line="240" w:lineRule="auto"/>' +
      (o.align === 'right' ? '<w:jc w:val="right"/>' : '') + '</w:pPr>' + run(text, { bold: o.bold, size: o.size || 9.4 }) + '</w:p></w:tc>';
  }
  PLAIN.toDOCX = function (model) {
    var body = '';
    var A4W = 11906, MAR = 1134, CW = A4W - MAR * 2;
    model.forEach(function (b) {
      switch (b.t) {
        case 'h1': body += para(b.text, { size: 20, bold: true, after: 80, line: 260 }); break;
        case 'h2': body += para(String(b.text || '').toUpperCase(), { size: 10.5, bold: true, before: 200, after: 60 }); break;
        case 'h3': body += para(b.text, { size: 10, bold: true, after: 40 }); break;
        case 'p': body += para(b.text, { size: b.small ? 8.6 : 10, bold: !!b.bold, italic: !!b.italic, align: b.right ? 'right' : null, after: b.small ? 40 : 60, color: b.small ? '4B5563' : null }); break;
        case 'note': body += para(b.text, { size: 7.8, color: '6B7280', before: 120, after: 40 }); break;
        case 'two': {
          var cols = Math.round(CW * 0.55);
          body += '<w:tbl><w:tblPr><w:tblW w:w="' + CW + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>' +
            '<w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>' +
            '<w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr>' +
            '<w:tblGrid><w:gridCol w:w="' + cols + '"/><w:gridCol w:w="' + (CW - cols) + '"/></w:tblGrid>' +
            '<w:tr>' + cell(b.left, { w: cols, bold: b.bold, size: b.small ? 8.6 : 10 }) +
            cell(b.right, { w: CW - cols, bold: b.bold, align: 'right', size: b.small ? 8.6 : 10 }) +
            '</w:tr></w:tbl>';
          break;
        }
        case 'hr': body += para('', { border: true, after: 120 }); break;
        case 'gap': body += para('', { after: (b.h || 8) * 10 }); break;
        case 'bullets':
          (b.items || []).forEach(function (it) {
            body += para('\u2022\u2002' + it, { size: 10, indent: 240, hanging: 240, after: 30 });
          });
          break;
        case 'table': {
          var cols2 = b.cols || [];
          var tot = cols2.reduce(function (s, c) { return s + (c.w || 1); }, 0);
          var widths = cols2.map(function (c) { return Math.round(CW * (c.w || 1) / tot); });
          var borders = '<w:tblBorders><w:top w:val="single" w:sz="6" w:color="9AA3B2"/><w:left w:val="nil"/><w:bottom w:val="single" w:sz="6" w:color="9AA3B2"/><w:right w:val="nil"/><w:insideH w:val="single" w:sz="2" w:color="E3E6ED"/><w:insideV w:val="nil"/></w:tblBorders>';
          var xml = '<w:tbl><w:tblPr><w:tblW w:w="' + CW + '" w:type="dxa"/><w:tblLayout w:type="fixed"/>' + borders + '</w:tblPr><w:tblGrid>' +
            widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>';
          if (b.head) {
            xml += '<w:tr>' + b.head.map(function (h, i) { return cell(h, { w: widths[i], bold: true, align: cols2[i].align }); }).join('') + '</w:tr>';
          }
          (b.rows || []).forEach(function (r) {
            xml += '<w:tr>' + r.map(function (c, i) { return cell(c, { w: widths[i], align: cols2[i] && cols2[i].align }); }).join('') + '</w:tr>';
          });
          body += xml + para('', { after: 60 });
          break;
        }
        case 'sign':
          body += para('', { after: 200 }) + para('_______________________________', { size: 10, after: 40 }) + para(b.text, { size: 8.4, color: '4B5563' });
          break;
        case 'sigs':
          body += para('', { after: 240 }) +
            para('_____________________________          _____________________________', { size: 10, after: 40 }) +
            para((b.items || []).join('          '), { size: 8.4, color: '4B5563' });
          break;
        default: break;
      }
    });
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' +
      body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr>' + FONTS +
      '<w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
    var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
      '</Types>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
      '</Relationships>';
    var drels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';
    var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:creator>PlainDocs</dc:creator><cp:lastModifiedBy>PlainDocs</cp:lastModifiedBy>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>';
    var app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>PlainDocs</Application></Properties>';
    return zipStore([
      { name: '[Content_Types].xml', data: contentTypes },
      { name: '_rels/.rels', data: rels },
      { name: 'word/document.xml', data: doc },
      { name: 'word/_rels/document.xml.rels', data: drels },
      { name: 'word/styles.xml', data: styles },
      { name: 'docProps/core.xml', data: core },
      { name: 'docProps/app.xml', data: app }
    ]);
  };

  /* --------------------------------------------------------------- print */
  PLAIN.print = function () { global.print(); };

  PLAIN.downloadPDF = function (model, name, btn) {
    var old = btn ? btn.dataset.label || btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = (PLAIN.t ? PLAIN.t('pdfWorking') : 'Preparing PDF…'); }
    return PLAIN.toPDF(model).then(function (pdf) {
      pdf.save(name);
      return true;
    }).catch(function (err) {
      if (global.console) console.warn('[PlainDocs] PDF failed', err && err.message);
      if (PLAIN.t) alert(PLAIN.t('pdfFallback'));
      PLAIN.print();
      return false;
    }).then(function (r) {
      if (btn) { btn.disabled = false; btn.textContent = old; }
      return r;
    });
  };
  PLAIN.downloadDOCX = function (model, name) {
    download(PLAIN.toDOCX(model), name);
  };

  /* ------------------------------------------------------------ form glue */
  PLAIN.readForm = function (form) {
    var o = {};
    Array.prototype.forEach.call(form.querySelectorAll('[data-f]'), function (el) {
      o[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return o;
  };
  PLAIN.val = function (v, fallback) { var t = txt(v); return t === '' ? (fallback || '') : t; };
  PLAIN.num = function (v, fallback) {
    var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : (fallback || 0);
  };
  PLAIN.money = function (amount, currency, locale) {
    var zero = /^(KRW|JPY)$/.test(currency);
    try {
      return new Intl.NumberFormat(locale || 'en-US', {
        style: 'currency', currency: currency,
        minimumFractionDigits: zero ? 0 : 2, maximumFractionDigits: zero ? 0 : 2
      }).format(amount);
    } catch (e) {
      return (zero ? '' : '') + (zero ? Math.round(amount) : amount.toFixed(2)) + ' ' + currency;
    }
  };
  PLAIN.dateLong = function (iso, locale) {
    if (!iso) return '';
    var d = new Date(iso + 'T12:00:00');
    if (isNaN(d)) return iso;
    try {
      return new Intl.DateTimeFormat(locale || 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
    } catch (e) { return iso; }
  };
  PLAIN.dateShort = function (iso) {
    if (!iso) return '';
    return iso;
  };
  PLAIN.today = function () {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  PLAIN.addDays = function (iso, days) {
    var d = iso ? new Date(iso + 'T12:00:00') : new Date();
    d.setDate(d.getDate() + days);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  PLAIN.slug = slug;
  PLAIN.esc = esc;
  PLAIN.download = download;

  /* --------------------------------------------------- app-level plumbing */
  PLAIN.t = function (key) {
    var d = global.DOC_I18N || {};
    return d[key] != null ? d[key] : key;
  };
  PLAIN.init = function (spec) {
    var sheet = document.querySelector('[data-sheet]');
    var form = document.getElementById('docForm');
    var status = document.querySelector('[data-status]');
    var lastModel = [];
    function render() {
      try {
        lastModel = spec.build(PLAIN.readForm(form)) || [];
      } catch (e) {
        if (global.console) console.warn('[PlainDocs] build failed', e);
        lastModel = [];
      }
      sheet.innerHTML = PLAIN.toHTML(lastModel);
      if (spec.afterRender) { try { spec.afterRender(sheet, lastModel); } catch (e) { } }
    }
    var raf = null;
    function schedule() {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () { raf = null; render(); });
    }
    form.addEventListener('input', schedule);
    form.addEventListener('change', schedule);
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (btn) {
        var act = btn.dataset.act;
        if (act === 'pdf') {
          PLAIN.downloadPDF(lastModel, spec.filename(form), btn).then(function (ok) {
            if (ok && status) { status.textContent = PLAIN.t('savedPdf'); status.dataset.state = 'ok'; }
          });
        } else if (act === 'docx') {
          PLAIN.downloadDOCX(lastModel, spec.filename(form).replace(/\.pdf$/, '.docx'));
          if (status) { status.textContent = PLAIN.t('savedDocx'); status.dataset.state = 'ok'; }
        } else if (act === 'print') {
          PLAIN.print();
        } else if (act === 'sample') {
          if (spec.sample) { spec.sample(form); schedule(); }
        } else if (act === 'reset') {
          form.reset();
          if (spec.reset) spec.reset(form);
          schedule();
        } else if (spec.action) {
          spec.action(act, btn, form, function () { schedule(); });
        }
        return;
      }
      var toggle = e.target.closest('[data-toggle]');
      if (toggle) {
        var target = document.querySelector(toggle.dataset.toggle);
        if (target) {
          var on = target.hasAttribute('hidden');
          if (on) target.removeAttribute('hidden'); else target.setAttribute('hidden', '');
          toggle.setAttribute('aria-expanded', on ? 'true' : 'false');
        }
      }
    });
    if (spec.init) spec.init(form, schedule);
    render();
    return { render: render };
  };

  global.PLAIN = PLAIN;
})(window);
