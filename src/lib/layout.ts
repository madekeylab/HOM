export interface KeyDef {
  label: string;
  width: number; // in units
  x: number; // left edge in units
  row: number; // physical row 0..4
  sculptRow: number; // profile row R1..R4 as 0..3
}

type RowSpec = [string, number?][];

// 60% ANSI
const ROWS: RowSpec[] = [
  [["Esc"], ["1"], ["2"], ["3"], ["4"], ["5"], ["6"], ["7"], ["8"], ["9"], ["0"], ["-"], ["="], ["Backspace", 2]],
  [["Tab", 1.5], ["Q"], ["W"], ["E"], ["R"], ["T"], ["Y"], ["U"], ["I"], ["O"], ["P"], ["["], ["]"], ["\\", 1.5]],
  [["Caps", 1.75], ["A"], ["S"], ["D"], ["F"], ["G"], ["H"], ["J"], ["K"], ["L"], [";"], ["'"], ["Enter", 2.25]],
  [["Shift", 2.25], ["Z"], ["X"], ["C"], ["V"], ["B"], ["N"], ["M"], [","], ["."], ["/"], ["Shift", 2.75]],
  [["Ctrl", 1.25], ["Win", 1.25], ["Alt", 1.25], ["", 6.25], ["Alt", 1.25], ["Win", 1.25], ["Fn", 1.25], ["Ctrl", 1.25]],
];
const SCULPT = [0, 1, 2, 3, 3];

export const BOARD_WIDTH = 15;
export const BOARD_DEPTH = ROWS.length;

export const KEYS: KeyDef[] = ROWS.flatMap((row, r) => {
  let x = 0;
  return row.map(([label, width = 1]) => {
    const key = { label, width, x, row: r, sculptRow: SCULPT[r] };
    x += width;
    return key;
  });
});
