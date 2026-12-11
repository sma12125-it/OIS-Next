import { AlertCircle, CheckCircle2, Clock, Info, MinusCircle } from 'lucide-react';

export type SemanticTone = 'nominal' | 'attention' | 'critical' | 'info' | 'neutral';

export interface StatusIndicatorProps {
  tone: SemanticTone;
  label: string;
}

const TONE_CLASSES: Record<SemanticTone, string> = {
  nominal: 'text-ois-status-nominal',
  attention: 'text-ois-status-attention',
  critical: 'text-ois-status-critical',
  info: 'text-ois-status-info',
  neutral: 'text-ois-status-neutral',
};

export function StatusIndicator({ tone, label }: StatusIndicatorProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap shrink-0 ${TONE_CLASSES[tone]}`}>
      {tone === 'nominal' && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
      {tone === 'attention' && <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />}
      {tone === 'critical' && <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />}
      {tone === 'info' && <Info className="h-4 w-4 shrink-0" aria-hidden="true" />}
      {tone === 'neutral' && <MinusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
