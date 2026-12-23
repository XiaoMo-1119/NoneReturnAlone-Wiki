import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn';

/**
 * 大圖縮成小卡片時，瀏覽器一次縮到位會漏掉像素，頭髮和輪廓就出現鋸齒。
 * 這裡先算出畫面真正需要的像素數，再逐次對半縮小（每次平均 2×2 個像素）畫進 canvas，
 * 原圖檔與顯示尺寸都不變。
 */

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 縮好的成品很小，留著讓切換分頁或篩選時立刻出現 */
const CACHE_LIMIT = 240;
const cache = new Map<string, HTMLCanvasElement>();

function remember(key: string, canvas: HTMLCanvasElement) {
  cache.delete(key);
  cache.set(key, canvas);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

/** 去掉四周透明留白後的範圍；讀不到像素（跨網域圖片）時用整張圖 */
function opaqueBox(img: HTMLImageElement): Box {
  const full = { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
  const scale = Math.min(1, 256 / Math.max(full.w, full.h));
  const w = Math.max(1, Math.round(full.w * scale));
  const h = Math.max(1, Math.round(full.h * scale));
  try {
    const { ctx } = makeCanvas(w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    let left = w;
    let top = h;
    let right = -1;
    let bottom = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < 16) continue;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
    if (right < 0) return full;
    // 縮圖上的一格可能蓋住邊緣，四周多留一格
    const x = Math.max(0, left - 1) / scale;
    const y = Math.max(0, top - 1) / scale;
    return { x, y, w: Math.min(full.w, (right + 2) / scale) - x, h: Math.min(full.h, (bottom + 2) / scale) - y };
  } catch {
    return full;
  }
}

function shrink(img: HTMLImageElement, box: Box, w: number, h: number): HTMLCanvasElement {
  // 第一步縮到目標的 2 的次方倍，之後每一步都剛好對半
  const steps = Math.max(0, Math.floor(Math.log2(Math.min(box.w / w, box.h / h))));
  let { canvas, ctx } = makeCanvas(w * 2 ** steps, h * 2 ** steps);
  ctx.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, canvas.width, canvas.height);
  for (let i = steps - 1; i >= 0; i--) {
    const next = makeCanvas(w * 2 ** i, h * 2 ** i);
    next.ctx.drawImage(canvas, 0, 0, next.canvas.width, next.canvas.height);
    ({ canvas, ctx } = next);
  }
  return canvas;
}

export function SmoothImage({
  src,
  alt,
  className,
  trim = false,
}: {
  src: string;
  alt: string;
  /** 用 object-cover／object-contain 決定怎麼填滿，和 <img> 一樣 */
  className?: string;
  /** 先裁掉圖片四周的透明留白 */
  trim?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState('');
  // GIF 畫進 canvas 會停在第一格
  const plain = failed === src || /\.gif(\?|$)/i.test(src);

  const paint = (made: HTMLCanvasElement) => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = made.width;
    canvas.height = made.height;
    canvas.getContext('2d')?.drawImage(made, 0, 0);
  };

  const sizeKey = (canvas: HTMLCanvasElement) => {
    const style = getComputedStyle(canvas);
    const w = canvas.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const h = canvas.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const dpr = window.devicePixelRatio || 1;
    const fit = style.objectFit === 'contain' ? 'contain' : 'cover';
    return { w: w * dpr, h: h * dpr, fit, key: [src, trim, fit, Math.round(w * dpr), Math.round(h * dpr)].join('|') };
  };

  // 縮過的尺寸直接畫，不必等圖片重新載入
  useLayoutEffect(() => {
    if (plain || !ref.current) return;
    const made = cache.get(sizeKey(ref.current).key);
    if (made) paint(made);
    else ref.current.width = ref.current.height = 1;
  }, [src, trim, plain]);

  useEffect(() => {
    const canvas = ref.current;
    if (plain || !canvas) return;
    let alive = true;
    let visible = false;
    let loading: Promise<HTMLImageElement> | null = null;

    const load = () =>
      (loading ??= new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => img.decode().then(() => resolve(img), () => resolve(img));
        img.onerror = reject;
        img.src = src;
      }));

    const update = async () => {
      if (!alive || !visible) return;
      const { w, h, fit, key } = sizeKey(canvas);
      if (w < 1 || h < 1) return;
      const made = cache.get(key);
      if (made) return paint(made);
      try {
        const img = await load();
        if (!alive || sizeKey(canvas).key !== key) return;
        if (!img.naturalWidth || !img.naturalHeight) throw new Error('no size');
        const box = trim ? opaqueBox(img) : { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
        const scale = fit === 'contain' ? Math.min(w / box.w, h / box.h) : Math.max(w / box.w, h / box.h);
        const result = shrink(img, box, Math.max(1, Math.round(box.w * scale)), Math.max(1, Math.round(box.h * scale)));
        remember(key, result);
        paint(result);
      } catch {
        if (alive) setFailed(src);
      }
    };

    const resize = new ResizeObserver(() => void update());
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || visible) return;
        visible = true;
        near.disconnect();
        resize.observe(canvas);
      },
      { rootMargin: '600px' }
    );
    near.observe(canvas);
    // 瀏覽器縮放或換螢幕只改變像素密度時，ResizeObserver 不一定會觸發
    const onResize = () => void update();
    window.addEventListener('resize', onResize);
    return () => {
      alive = false;
      near.disconnect();
      resize.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [src, trim, plain]);

  if (plain) return <img src={src} alt={alt} loading="lazy" className={className} />;
  return (
    <canvas
      ref={ref}
      width={1}
      height={1}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={cn('block', className)}
    />
  );
}
