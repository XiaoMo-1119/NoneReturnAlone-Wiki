import {
  BadgeCheck,
  Ban,
  CircleDashed,
  FlaskConical,
  Layers,
  Lightbulb,
  MessagesSquare,
  PencilLine,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../lib/cn';

/** 每個設計進度的圖示與顏色 */
export const STATUS_ICON: Record<string, { icon: LucideIcon; color: string }> = {
  ALL: { icon: Layers, color: 'text-sky-400' },
  尚未設計: { icon: CircleDashed, color: 'text-zinc-400' },
  靈感提案: { icon: Lightbulb, color: 'text-indigo-400' },
  討論中: { icon: MessagesSquare, color: 'text-amber-400' },
  初稿完成: { icon: PencilLine, color: 'text-teal-400' },
  等待測試: { icon: FlaskConical, color: 'text-blue-400' },
  已定案: { icon: BadgeCheck, color: 'text-emerald-400' },
  已廢棄: { icon: Ban, color: 'text-rose-500' },
};

/** colored=false 時沿用外層文字顏色 */
export function StatusIcon({
  status,
  className,
  colored = true,
}: {
  status: string;
  className?: string;
  colored?: boolean;
}) {
  const meta = STATUS_ICON[status] || STATUS_ICON['尚未設計'];
  const Icon = meta.icon;
  return <Icon aria-hidden className={cn('size-4 shrink-0', colored && meta.color, className)} />;
}
