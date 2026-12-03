import { Check, Circle, X } from 'lucide-react';

export interface ApprovalStep {
  label: string;
  status: 'complete' | 'current' | 'pending' | 'rejected';
  actor?: string;
  date?: string;
  note?: string;
}

export const ApprovalTimeline = ({ steps }: { steps: ApprovalStep[] }) => (
  <ol className="space-y-0" aria-label="Approval progress">
    {steps.map((step, index) => {
      const complete = step.status === 'complete';
      const rejected = step.status === 'rejected';
      const current = step.status === 'current';
      return (
        <li key={`${step.label}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
          {index < steps.length - 1 && <span aria-hidden="true" className="absolute left-[15px] top-8 h-[calc(100%-1.5rem)] w-px bg-gray-200" />}
          <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${complete ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : rejected ? 'border-red-200 bg-red-50 text-red-700' : current ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-gray-200 bg-white text-gray-400'}`}>
            {complete ? <Check className="h-4 w-4" /> : rejected ? <X className="h-4 w-4" /> : <Circle className={`h-3 w-3 ${current ? 'fill-current' : ''}`} />}
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="text-sm font-semibold text-gray-900">{step.label}</p>
            <p className="mt-0.5 text-xs text-gray-500">{step.actor ? `${step.actor}${step.date ? ` · ${step.date}` : ''}` : step.status === 'current' ? 'Awaiting approval' : step.status}</p>
            {step.note && <p className="mt-1 text-sm text-gray-600">{step.note}</p>}
          </div>
        </li>
      );
    })}
  </ol>
);
