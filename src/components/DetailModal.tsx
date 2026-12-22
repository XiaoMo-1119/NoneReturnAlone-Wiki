import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/cn';

/** 詳細資料彈窗（英雄、武器、敵人共用）：疊在目前頁面上方，底下的頁面保持掛載（篩選與捲動位置都不會跑掉） */
export function DetailModal({
  label,
  noun,
  width = 'max-w-6xl',
  contentKey,
  onClose,
  onPrev,
  onNext,
  banner,
  children,
}: {
  label: string;
  /** 內容的稱呼，用在「上一位英雄」這類按鈕說明，例如「位英雄」「把武器」 */
  noun: string;
  width?: string;
  /** 切換內容時改變，內容會捲回頂端 */
  contentKey: string;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  /** 固定在彈窗底部的提示列（例如尚未儲存） */
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const actions = useRef({ onClose, onPrev, onNext });
  actions.current = { onClose, onPrev, onNext };

  // 鎖住底下頁面的捲動，並補上捲軸寬度避免畫面左右跳動
  useEffect(() => {
    const root = document.documentElement;
    const previousFocus = document.activeElement as HTMLElement | null;
    const gap = window.innerWidth - root.clientWidth;
    const prevOverflow = root.style.overflow;
    const prevPadding = document.body.style.paddingRight;
    root.style.overflow = 'hidden';
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      root.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPadding;
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [contentKey]);

  // Esc 關閉、左右鍵切換；上面還有其他視窗（編輯、看大圖、搜尋）時交給它們處理
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[data-top-layer]')) return;
      const target = e.target as HTMLElement | null;
      const typing =
        target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);
      if (typing) return;
      // 焦點在天賦樹畫布裡：方向鍵留給畫布，Esc 先取消選取或離開全螢幕
      const canvas = document.querySelector('.talent-canvas[data-expanded]') ?? target?.closest?.('.talent-canvas');
      if (canvas && (e.key !== 'Escape' || canvas.matches('[data-expanded], [data-esc-layer]'))) return;
      if (e.key === 'Escape') actions.current.onClose();
      else if (e.key === 'ArrowLeft') actions.current.onPrev?.();
      else if (e.key === 'ArrowRight') actions.current.onNext?.();
    };
    // capture：在上層視窗自己處理 Esc 之前就先判斷它是否還開著
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const arrowClass =
    'hidden size-12 shrink-0 items-center justify-center rounded-full border border-white/10 bg-zinc-900/90 text-zinc-300 transition-colors hover:border-sky-400/60 hover:text-sky-200 disabled:pointer-events-none disabled:opacity-20 lg:flex';

  return createPortal(
    <div
      className="fixed inset-0 z-40 flex animate-fade-in items-center justify-center gap-3 bg-black/65 backdrop-blur-[3px] sm:p-4 lg:gap-4 lg:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button type="button" onClick={onPrev} disabled={!onPrev} aria-label={`上一${noun}`} className={arrowClass}>
        <ChevronLeft className="size-6" />
      </button>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={cn(
          'flex h-full w-full flex-col overflow-hidden border-white/10 bg-[#0c0d13] shadow-[0_40px_120px_-20px_rgb(0_0_0)] outline-none sm:rounded-2xl sm:border',
          width
        )}
      >
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6">
          {children}
        </div>
        {banner}
      </div>
      <button type="button" onClick={onNext} disabled={!onNext} aria-label={`下一${noun}`} className={arrowClass}>
        <ChevronRight className="size-6" />
      </button>
    </div>,
    document.body
  );
}
