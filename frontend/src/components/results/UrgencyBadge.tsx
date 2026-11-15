import React from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, CheckCircle2, AlertCircle, AlertTriangle } from 'lucide-react';
import type { ApparentUrgency } from '../../types/report';

interface UrgencyBadgeProps {
  urgency: ApparentUrgency;
  language: string;
}

export const UrgencyBadge: React.FC<UrgencyBadgeProps> = ({ urgency }) => {
  const { t } = useTranslation();

  const configs = {
    URGENT: {
      bg: 'bg-state-urgent-bg border-state-urgent-border',
      icon: <AlertCircle className="w-6 h-6 text-state-urgent flex-shrink-0 mt-0.5" />,
      label: t('urgency.urgent'),
      textColor: 'text-state-urgent',
      message: t('urgency.urgentMessage'),
    },
    SOON: {
      bg: 'bg-state-caution-bg border-state-caution-border',
      icon: <Clock className="w-6 h-6 text-state-caution flex-shrink-0 mt-0.5" />,
      label: t('urgency.soon'),
      textColor: 'text-state-caution',
      message: urgency.advisory_message,
    },
    ROUTINE: {
      bg: 'bg-state-normal-bg border-state-normal-border',
      icon: <CheckCircle2 className="w-6 h-6 text-state-normal flex-shrink-0 mt-0.5" />,
      label: t('urgency.routine'),
      textColor: 'text-state-normal',
      message: urgency.advisory_message,
    },
  };

  const config = configs[urgency.level] || configs.ROUTINE;

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`rounded-2xl border p-5 sm:p-6 shadow-xs ${config.bg} transition-colors`}
    >
      <div className="flex items-start gap-4">
        {config.icon}
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs uppercase tracking-wider font-bold text-ink-muted">
              Apparent Report Urgency:
            </span>
            <span className={`text-lg font-bold font-heading ${config.textColor}`}>
              {config.label}
            </span>
          </div>

          <p className="text-base text-ink leading-relaxed font-medium">
            {config.message}
          </p>

          {urgency.justification_quotes.length > 0 && (
            <div className="pt-2 border-t border-black/10 mt-3 space-y-1.5">
              <p className="text-xs font-bold text-ink-muted uppercase tracking-wider">
                Excerpts quoted from your report:
              </p>
              {urgency.justification_quotes.slice(0, 2).map((q, i) => (
                <blockquote
                  key={i}
                  className="text-sm text-ink-muted italic border-l-2 border-current pl-3 py-0.5"
                >
                  &ldquo;{q}&rdquo;
                </blockquote>
              ))}
            </div>
          )}

          {urgency.level === 'URGENT' && (
            <div className="mt-3 p-3.5 bg-white/80 rounded-xl text-sm font-semibold text-state-urgent border border-state-urgent-border flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 flex-shrink-0" />
              <span>
                Please contact your clinician or hospital emergency department promptly.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
