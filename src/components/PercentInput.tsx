import { cn } from '../lib/cn';
import { Field, inputClass } from './ui';

/** 百分比輸入：單位固定在右側，不小心打進來的 % 會自動拿掉 */
export function PercentInput({
  value,
  onChange,
  unit = '%',
  placeholder,
  label,
  prefix,
}: {
  value: string | undefined;
  onChange: (v: string) => void;
  unit?: string;
  placeholder?: string;
  /** 沒有外層標題時給讀屏用 */
  label?: string;
  /** 固定在左側的說明，例如「1 星」 */
  prefix?: string;
}) {
  return (
    <span className="relative block">
      {prefix && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-zinc-500">{prefix}</span>}
      <input
        className={cn(inputClass, 'font-mono', unit === '%' ? 'pr-7' : 'pr-20', prefix && 'pl-10')}
        aria-label={label}
        value={value || ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/[%％]/g, ''))}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-zinc-500">{unit}</span>
    </span>
  );
}

/** 傷害：一律以攻擊力的百分比計算 */
export function DamageField({
  value,
  onChange,
  placeholder = '例如：120',
  hint = '多段寫成 60×3；沒有傷害就留空',
  unit = '% 攻擊力',
}: {
  value: string | undefined;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
  unit?: string;
}) {
  return (
    <Field label="傷害" hint={hint}>
      <PercentInput value={value} onChange={onChange} unit={unit} placeholder={placeholder} />
    </Field>
  );
}
