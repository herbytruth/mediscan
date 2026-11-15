import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';

export const DisclaimerBanner: React.FC = () => {
  const { t } = useTranslation();

  return (
    <aside
      role="region"
      aria-label="Medical safety notice"
      className="bg-paper-elevated border-b border-paper-border px-4 py-2.5 sm:px-6"
    >
      <div className="max-w-content mx-auto flex items-center justify-center gap-2.5 text-sm text-ink-muted">
        <ShieldCheck className="w-4 h-4 text-brand flex-shrink-0" aria-hidden="true" />
        <p className="font-medium text-center text-sm leading-snug">
          {t('app.disclaimer')}
        </p>
      </div>
    </aside>
  );
};
