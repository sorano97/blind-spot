import { X } from 'lucide-react';
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { TASK_STATUS_LABEL, VERIFICATION_LABEL } from '../domain/labels';
import type { TaskStatus, VerificationStatus } from '../domain/types';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ---------- レイアウト ----------

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-sub">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className, bodyClassName }: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cx('rounded-xl border border-line bg-card', className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {actions}
        </div>
      )}
      <div className={cx('p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

export function Kpi({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: Tone }) {
  return (
    <div className="rounded-xl border border-line bg-card px-5 py-4">
      <div className="text-xs text-sub">{label}</div>
      <div key={String(value)} className={cx('anim-pop mt-2 text-[28px] font-semibold tabular-nums leading-none', tone && TONE_TEXT[tone])}>
        {value}
      </div>
      {sub && <div className="mt-2 text-xs text-sub">{sub}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-line px-4 py-8 text-center text-sm text-sub">{children}</div>;
}

export function DemoNotice({ className }: { className?: string }) {
  return (
    <div className={cx('rounded-lg border border-line bg-card px-4 py-2.5 text-xs text-sub', className)}>
      表示しているのは<strong className="font-semibold text-ink">架空の企業・商品による検証用データ</strong>です。実在の商品情報ではありません。
    </div>
  );
}

// ---------- ステータス ----------

export type Tone = 'ok' | 'warn' | 'ng' | 'gray' | 'ink';

export const TONE_TEXT: Record<Tone, string> = {
  ok: 'text-ok',
  warn: 'text-warn',
  ng: 'text-ng',
  gray: 'text-sub',
  ink: 'text-ink',
};
const TONE_BADGE: Record<Tone, string> = {
  ok: 'bg-ok/10 text-ok ring-ok/25',
  warn: 'bg-warn/12 text-[#9a6a12] ring-warn/35',
  ng: 'bg-ng/10 text-ng ring-ng/25',
  gray: 'bg-sub/10 text-sub ring-sub/25',
  ink: 'bg-ink text-white ring-ink',
};
export const TONE_DOT: Record<Tone, string> = {
  ok: 'bg-ok',
  warn: 'bg-warn',
  ng: 'bg-ng',
  gray: 'bg-sub/60',
  ink: 'bg-ink',
};

export function Badge({ tone = 'gray', children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset transition-colors duration-300',
        TONE_BADGE[tone],
      )}
    >
      {dot && <span className={cx('h-1.5 w-1.5 rounded-full', TONE_DOT[tone])} />}
      {children}
    </span>
  );
}

export const verificationTone = (s: VerificationStatus): Tone =>
  s === 'verified' ? 'ok' : s === 'in_progress' ? 'warn' : s === 'unverified' ? 'ng' : 'gray';

export const taskTone = (s: TaskStatus): Tone =>
  s === 'verified' || s === 'not_required' ? 'ok' : s === 'not_notified' ? 'ng' : s === 'unknown' ? 'gray' : 'warn';

export const VerificationBadge = ({ status }: { status: VerificationStatus }) => (
  <Badge tone={verificationTone(status)}>{VERIFICATION_LABEL[status]}</Badge>
);

export const TaskBadge = ({ status }: { status: TaskStatus }) => (
  <Badge tone={taskTone(status)}>{TASK_STATUS_LABEL[status]}</Badge>
);

export function ProgressBar({ done, unknown = 0, total }: { done: number; unknown?: number; total: number }) {
  const pct = (n: number) => (total === 0 ? 0 : (n / total) * 100);
  return (
    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-line">
      <div className="bg-ok transition-all duration-500" style={{ width: `${pct(done)}%` }} />
      <div className="bg-sub/50 transition-all duration-500" style={{ width: `${pct(unknown)}%` }} />
    </div>
  );
}

// ---------- フォーム ----------

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export function Button({ variant = 'secondary', size = 'md', className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: 'sm' | 'md';
}) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-4 text-sm',
        variant === 'primary' && 'bg-ink text-white hover:bg-ink/85',
        variant === 'secondary' && 'border border-line bg-card text-ink hover:bg-canvas',
        variant === 'ghost' && 'text-sub hover:bg-canvas hover:text-ink',
        variant === 'danger' && 'border border-ng/40 bg-card text-ng hover:bg-ng/5',
        className,
      )}
      {...rest}
    />
  );
}

export function FieldLabel({ label, required, hint, children }: { label: string; required?: boolean; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-ink">
        {label}
        {required && <span className="ml-1 text-ng">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-sub">{hint}</span>}
    </label>
  );
}

const inputCls =
  'w-full rounded-lg border border-line bg-card px-3 py-2 text-sm outline-none transition-colors placeholder:text-sub/70 focus:border-ink disabled:bg-canvas disabled:text-sub';

export const Input = ({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) => (
  <input className={cx(inputCls, className)} {...rest} />
);
export const Textarea = ({ className, rows = 3, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea rows={rows} className={cx(inputCls, 'resize-y leading-relaxed', className)} {...rest} />
);
export const Select = ({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select className={cx(inputCls, 'pr-8', className)} {...rest} />
);

export function Checkbox({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  return (
    <label className={cx('inline-flex cursor-pointer items-center gap-2 text-sm', disabled && 'cursor-not-allowed opacity-50')}>
      <input
        type="checkbox"
        className="h-4 w-4 rounded border-line accent-[#171A20]"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

// ---------- モーダル ----------

export function Modal({ open, onClose, title, children, footer, wide }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-4 pt-[8vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx('anim-fade-in w-full rounded-xl border border-line bg-card', wide ? 'max-w-3xl' : 'max-w-lg')}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          <button type="button" aria-label="閉じる" className="rounded p-1 text-sub hover:bg-canvas hover:text-ink" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="max-h-[65vh] overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// ---------- テーブル ----------

export function Table({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={cx('overflow-x-auto', className)}>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs text-sub">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-3 py-2.5 font-medium first:pl-0 last:pr-0">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <td className={cx('px-3 py-3 align-middle first:pl-0 last:pr-0', className)}>{children}</td>
);

export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-xs text-sub">{children}</span>;
}
