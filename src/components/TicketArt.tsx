/**
 * 登機證右側裝飾：扁平麻雀牌 + 垂直條碼。純裝飾，對讀屏器隱藏。
 * 牌面：未有淨損失 →「發」（綠）；有淨損失 →「中」（紅）。
 */
const BARCODE_BARS = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2];

export function MahjongTile({ losing }: { losing: boolean }) {
  const color = losing ? 'var(--color-loss)' : 'var(--color-win)';
  return (
    <svg width="40" height="54" viewBox="0 0 40 54" aria-hidden="true" focusable="false">
      <rect
        x="1"
        y="1"
        width="38"
        height="52"
        rx="6"
        fill="var(--bg-card)"
        stroke="var(--color-jade)"
        strokeWidth="1.5"
      />
      <text
        x="20"
        y="35"
        textAnchor="middle"
        fontSize="24"
        fontWeight="700"
        fill={color}
        fontFamily="var(--font-sans)"
      >
        {losing ? '中' : '發'}
      </text>
    </svg>
  );
}

export function Barcode() {
  let y = 0;
  const bars = BARCODE_BARS.map((h, i) => {
    const bar = i % 2 === 0 ? <rect key={y} x="0" y={y} width="18" height={h} /> : null;
    y += h + 1;
    return bar;
  });
  return (
    <svg
      width="18"
      height={y}
      viewBox={`0 0 18 ${y}`}
      fill="var(--text-primary)"
      aria-hidden="true"
      focusable="false"
    >
      {bars}
    </svg>
  );
}
