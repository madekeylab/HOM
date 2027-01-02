/* 주문 줄 공통 마무리: 빠진 단가 계산, 확인할 칸 표시 */
(function (M) {
  /** 빠진 값 채우기 + 확인이 필요한 줄 표시 */
  function finish(items, warn) {
    const count = {}; items.forEach((x) => { if (x.orderNo) count[x.orderNo] = (count[x.orderNo] || 0) + 1; });
    items.forEach((x) => {
      if (x.unitCny === '' && x.total !== '' && x.qty && (count[x.orderNo] || 1) === 1) x.unitCny = Math.round(Math.max(0, x.total - x.shipCny) / x.qty * 100) / 100;
      x.name = x.name.replace(/\s+/g, ' ').slice(0, 200); x.option = x.option.replace(/\s+/g, ' ').slice(0, 200);
      x.issues = [!x.qty && '수량', x.unitCny === '' && '단가'].filter(Boolean);
      delete x.total; delete x.status;
    });
    return { items, warn };
  }

  Object.assign(M, { finish });
})(globalThis.MKC = globalThis.MKC || {});
