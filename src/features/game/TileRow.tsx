import { t } from '../../content/zh-HK';

const tl = t.game.tiles;

/** 一個牌型例子 → 細牌（CSS 繪畫，不用圖片或套件）。記法見 config/mahjong/tileExamples.ts。 */
export function TileRow({ example, label }: { example: string; label: string }) {
  return (
    <div className="tile-row" role="img" aria-label={label}>
      {parseExample(example).map((group) => (
        <span key={group.key} className="tile-group">
          {group.tiles.map((tile) => (
            <span key={tile.key} className="tile" data-suit={tile.suit}>
              {tile.top}
              {tile.bottom && <small>{tile.bottom}</small>}
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}

interface Tile {
  /** 喺成手牌入面的位置（同一手可有相同牌）。 */
  key: number;
  top: string;
  bottom?: string;
  suit: string;
}

function parseExample(example: string): { key: number; tiles: Tile[] }[] {
  let position = 0;
  return example.split(' ').map((group) => {
    const key = position;
    const suit = group[0] ?? '';
    const isSuited = suit in tl.suits;
    const tiles = [...(isSuited ? group.slice(1) : group)].map(
      (c): Tile =>
        isSuited
          ? {
              key: position++,
              top: tl.numbers[Number(c) - 1] ?? c,
              bottom: tl.suits[suit as keyof typeof tl.suits],
              suit,
            }
          : { key: position++, top: tl.honors[c as keyof typeof tl.honors] ?? c, suit: 'z' },
    );
    return { key, tiles };
  });
}
