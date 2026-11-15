import React from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, ArrowDownCircle, ArrowUpCircle, HelpCircle, AlertTriangle, AlertCircle } from 'lucide-react';
import type { RangeFlag } from '../../types/report';

interface StatusChipProps {
  flag: RangeFlag;
  isCritical?: boolean;
  needsReview?: boolean;
  className?: string;
}

export const StatusChip: React.FC<StatusChipProps> = ({
  flag,
  isCritical = false,
  needsReview = false,
  className = '',
}) => {
  const { t } = useTranslation();

  if (isCritical) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold bg-state-urgent-bg text-state-urgent border border-state-urgent-border shadow-xs ${className}`}
        role="status"
        aria-label="Critical panic value"
      >
        <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
        <span>Critical Flag</span>
      </span>
    );
  }

  if (needsReview) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-state-caution-bg text-state-caution border border-state-caution-border shadow-xs ${className}`}
        role="status"
        aria-label="Needs user review"
      >
        <AlertTriangle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
        <span>{t('flags.needsReview')}</span>
      </span>
    );
  }

  switch (flag) {
    case 'WITHIN_RANGE':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-state-normal-bg text-state-normal border border-state-normal-border ${className}`}
          role="status"
          aria-label={t('flags.normal')}
        >
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-state-normal" aria-hidden="true" />
          <span>{t('flags.normal')}</span>
        </span>
      );
    case 'BELOW':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-state-caution-bg text-state-caution border border-state-caution-border ${className}`}
          role="status"
          aria-label={t('flags.low')}
        >
          <ArrowDownCircle className="w-4 h-4 flex-shrink-0 text-state-caution" aria-hidden="true" />
          <span>{t('flags.low')}</span>
        </span>
      );
    case 'ABOVE':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-state-caution-bg text-state-caution border border-state-caution-border ${className}`}
          role="status"
          aria-label={t('flags.high')}
        >
          <ArrowUpCircle className="w-4 h-4 flex-shrink-0 text-state-caution" aria-hidden="true" />
          <span>{t('flags.high')}</span>
        </span>
      );
    case 'NOT_STATED':
    default:
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-paper-elevated text-ink-muted border border-paper-border ${className}`}
          role="status"
          aria-label={t('flags.notStated')}
        >
          <HelpCircle className="w-4 h-4 flex-shrink-0 text-ink-subtle" aria-hidden="true" />
          <span>{t('flags.notStated')}</span>
        </span>
      );
  }
};
