/* 엑셀(.xlsx) 읽기와 만들기. 번호가 3.2E+18로 깨지지 않도록 글자로 저장 */
(function (M) {
  async function inflate(bytes) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  async function readXlsx(buf) {
    const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.byteLength), dec = new TextDecoder();
    let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('엑셀 파일이 손상되었습니다');
    const files = {}; let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      const nl = v.getUint16(p + 28, true);
      files[dec.decode(b.subarray(p + 46, p + 46 + nl))] = { m: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) };
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    const read = async (name) => {
      const f = files[name]; if (!f) return null;
      const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = b.subarray(s, s + f.size);
      return new DOMParser().parseFromString(dec.decode(f.m === 8 ? await inflate(raw) : raw), 'application/xml');
    };
    const tags = (n, t) => Array.from(n.getElementsByTagNameNS('*', t));
    const textOf = (n) => tags(n, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
    const ssDoc = await read('xl/sharedStrings.xml'), shared = ssDoc ? tags(ssDoc, 'si').map(textOf) : [];
    const sheets = Object.keys(files).filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((x, y) => (parseInt(x.replace(/\D/g, ''), 10) || 0) - (parseInt(y.replace(/\D/g, ''), 10) || 0));
    const out = [];
    for (const s of sheets) {
      const rows = [];
      tags(await read(s), 'row').forEach((r) => {
        const row = [];
        tags(r, 'c').forEach((c) => {
          const col = (c.getAttribute('r') || '').replace(/\d/g, '').split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
          const ty = c.getAttribute('t'), val = tags(c, 'v')[0];
          row[col >= 0 ? col : row.length] = ty === 's' ? shared[+val.textContent] : ty === 'inlineStr' ? textOf(c) : val ? val.textContent : '';
        });
        rows.push(Array.from(row, (x) => x ?? ''));
      });
      out.push(rows);
    }
    return out;
  }

  const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  /** 숫자는 숫자로, 글자는 글자로 저장 (번호가 3.2E+18로 바뀌지 않음) */
  function makeXlsx(header, rows, widths = []) {
    const x = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const cell = (v, s) => (typeof v === 'number' && isFinite(v) ? `<c><v>${v}</v></c>` : `<c t="inlineStr"${s ? ' s="1"' : ''}><is><t xml:space="preserve">${x(v)}</t></is></c>`);
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/', O = M + 'officeDocument/2006/relationships';
    const parts = {
      '[Content_Types].xml': `<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': `<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${O}"><sheets><sheet name="주문내역" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${O}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${O}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': `<styleSheet xmlns="${M}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Malgun Gothic"/></font><font><b/><sz val="11"/><name val="Malgun Gothic"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      'xl/worksheets/sheet1.xml': `<worksheet xmlns="${M}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${header.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${widths[i] || 12}" customWidth="1"/>`).join('')}</cols><sheetData><row>${header.map((h) => cell(h, 1)).join('')}</row>${rows.map((r) => `<row>${r.map((v) => cell(v)).join('')}</row>`).join('')}</sheetData></worksheet>`,
    };
    const enc = new TextEncoder(), local = [], central = []; let off = 0;
    for (const [name, body] of Object.entries(parts)) {
      const n = enc.encode(name), d = enc.encode(H + body), crc = crc32(d);
      const h = (sig, extra) => { const v = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let o = 0; const w2 = (x_) => { v.setUint16(o, x_, true); o += 2; }, w4 = (x_) => { v.setUint32(o, x_, true); o += 4; };
        w4(sig); if (extra) w2(20); w2(20); w2(0x800); w2(0); w2(0); w2(0x21); w4(crc); w4(d.length); w4(d.length); w2(n.length); w2(0); if (extra) { w2(0); w2(0); w2(0); w4(0); w4(off); } return new Uint8Array(v.buffer); };
      central.push(h(0x02014b50, true), n); const lh = h(0x04034b50, false); local.push(lh, n, d); off += lh.length + n.length + d.length;
    }
    const cs = central.reduce((s, c) => s + c.length, 0), end = new DataView(new ArrayBuffer(22)), cnt = Object.keys(parts).length;
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, cnt, true); end.setUint16(10, cnt, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
    return new Blob([...local, ...central, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  Object.assign(M, { readXlsx, makeXlsx });
})(globalThis.MKC = globalThis.MKC || {});
