import { type SyntheticEvent, useEffect, useRef } from 'react';

/**
 * 牌局 bottom sheet（原生 <dialog> + showModal）共用邏輯。
 * React 的 onClose 會沿 React 樹向上傳（例如計番表格開喺食糊表格入面），
 * 所以只處理自己 dialog 的 close，避免關內層時連外層一齊關。
 */
export function useSheet(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return {
    ref,
    close: () => ref.current?.close(),
    onClose: (e: SyntheticEvent<HTMLDialogElement>) => {
      if (e.target === e.currentTarget) onClose();
    },
  };
}
