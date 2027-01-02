/* 붙여 넣은 글자나 파일의 형식을 알아서 골라 읽기 */
(function (M) {
  const { str, splitTable, fromTable, fromText, readXlsx } = M;

  function parse(text, site) {
    if (!str(text)) return { items: [], warn: [] };
    const table = fromTable(splitTable(text), site);
    return table && table.items.length ? table : fromText(text, site);
  }

  async function parseFile(file, site) {
    const buf = await file.arrayBuffer(), b = new Uint8Array(buf);
    if (b[0] === 0x50 && b[1] === 0x4b) {
      let best = null;
      for (const rows of await readXlsx(buf)) { const r = fromTable(rows, site); if (r && (!best || r.items.length > best.items.length)) best = r; }
      return best || { items: [], warn: ['상품 이름과 수량 제목이 있는 표를 찾지 못했습니다.'] };
    }
    if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error('예전 엑셀(.xls) 파일입니다. 엑셀에서 열어 .xlsx로 다시 저장한 뒤 올려 주세요');
    let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { text = new TextDecoder('gbk').decode(b); } // 중국 사이트 CSV는 GBK가 많음
    return parse(text, site);
  }

  Object.assign(M, { parse, parseFile });
})(globalThis.MKC = globalThis.MKC || {});
