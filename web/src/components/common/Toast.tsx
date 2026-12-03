import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

const toneStyles: Record<ToastTone, { icon: typeof Info; className: string }> = {
  success: { icon: CheckCircle2, className: 'border-emerald-200 text-emerald-700' },
  error: { icon: AlertCircle, className: 'border-red-200 text-red-700' },
  warning: { icon: AlertTriangle, className: 'border-amber-200 text-amber-700' },
  info: { icon: Info, className: 'border-blue-200 text-primary-700' },
};

interface ToastProps {
  title: string;
  message?: string;
  tone?: ToastTone;
  onDismiss?: () => void;
}

export function Toast({ title, message, tone = 'info', onDismiss }: ToastProps) {
  const config = toneStyles[tone];
  const Icon = config.icon;

  return (
    <div className={`flex w-full max-w-sm gap-3 rounded-xl border bg-white p-4 shadow-modal ${config.className}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-900">{title}</p>
        {message ? <p className="mt-0.5 text-xs leading-5 text-gray-600">{message}</p> : null}
      </div>
      {onDismiss ? (
        <button type="button" className="icon-button -mr-1 -mt-1 h-8 w-8 shrink-0" onClick={onDismiss} aria-label="Dismiss notification">
          <X size={15} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
