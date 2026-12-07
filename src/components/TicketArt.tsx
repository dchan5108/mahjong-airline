/**
 * 扁平麻雀牌及垂直條碼。純裝飾，對讀屏器隱藏。
 * 牌面：red =「中」（輸）、green =「發」（贏／未有損失）、white = 白板（和）。
 */
const BARCODE_BARS = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2];

export type TileFace = 'red' | 'green' | 'white';

const TILE_TEXT: Record<Exclude<TileFace, 'white'>, { char: string; color: string }> = {
  red: { char: '中', color: 'var(--color-loss)' },
  green: { char: '發', color: 'var(--color-win)' },
};

/** 立體麻雀牌：底層綠色牌背向下偏移，形成厚度。 */
export function MahjongTile({
  face,
  height = 58,
  x,
  y,
}: {
  face: TileFace;
  height?: number;
  /** 嵌入其他 SVG（例如預測圖）時的位置 */
  x?: number;
  y?: number;
}) {
  const width = (height * 40) / 58;
  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox="0 0 40 58"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="6" width="38" height="51" rx="7" fill="var(--tile-back)" />
      <rect
        x="1"
        y="1"
        width="38"
        height="50"
        rx="7"
        fill="var(--tile-face)"
        stroke="var(--tile-edge)"
        strokeWidth="1"
      />
      {face === 'white' ? (
        <rect
          x="9"
          y="11"
          width="22"
          height="32"
          rx="2"
          fill="none"
          stroke="var(--color-jade)"
          strokeWidth="2"
        />
      ) : (
        <text
          x="20"
          y="35"
          textAnchor="middle"
          fontSize="24"
          fontWeight="700"
          fill={TILE_TEXT[face].color}
          fontFamily="var(--font-sans)"
        >
          {TILE_TEXT[face].char}
        </text>
      )}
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
