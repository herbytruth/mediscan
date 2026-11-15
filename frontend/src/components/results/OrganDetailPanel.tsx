import React, { useEffect, useRef } from 'react';
import { X, FlaskConical, MessageSquare, Info } from 'lucide-react';
import { StatusChip } from '../common/StatusChip';
import type { MedicalReportAnalysis } from '../../types/report';
import type { OrganId, OrganStatus } from './BodyMap2DFallback';

interface OrganDetailPanelProps {
  organId: OrganId;
  organStatus: OrganStatus;
  analysis: MedicalReportAnalysis;
  onClose: () => void;
}

const ORGAN_LABELS: Record<string, string> = {
  liver: 'Liver System',
  kidneys: 'Kidney & Renal System',
  heart: 'Cardiovascular / Heart',
  thyroid: 'Thyroid Gland',
  pancreas: 'Pancreas & Blood Glucose',
  lungs: 'Respiratory / Lungs',
  blood: 'Blood & Haematology',
  systemic: 'Systemic & Inflammatory',
  brain: 'Neurological / Brain',
  adrenal: 'Adrenal Glands',
  prostate: 'Prostate',
  uterus: 'Uterus & Reproductive',
  bone_marrow: 'Bone Marrow',
  pituitary: 'Pituitary Gland',
  unknown: 'Other Diagnostic Items',
};

export const OrganDetailPanel: React.FC<OrganDetailPanelProps> = ({
  organId,
  organStatus,
  analysis,
  onClose,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const organLabel = ORGAN_LABELS[organId] || organId;
  const items = organStatus.items;

  const organItemIds = new Set(items.map((i) => i.id));
  const relevantExplanations = Object.entries(analysis.explanations || {}).filter(
    ([id]) => organItemIds.has(id)
  );
  const relevantQuestions = (analysis.doctor_questions || []).filter((q) =>
    items.some((i) => q.context_excerpt.toLowerCase().includes(i.test_name.toLowerCase()))
  );

  return (
    <>
      {/* Dimmed accessible backdrop */}
      <div
        className="fixed inset-0 z-40 bg-ink/40 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-in drawer with solid paper-card elevation — no glassmorphism */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${organLabel} detail panel`}
        tabIndex={-1}
        className="
          fixed z-50 inset-x-0 bottom-0 sm:inset-auto sm:right-6 sm:top-20 sm:bottom-6
          sm:w-[460px] bg-white border border-paper-border rounded-t-3xl sm:rounded-2xl
          shadow-xl flex flex-col overflow-hidden max-h-[85vh] sm:max-h-[calc(100vh-112px)]
        "
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-paper-border bg-paper-elevated/40">
          <div>
            <h3 className="text-xl font-bold font-heading text-ink">
              {organLabel}
            </h3>
            <p className="text-sm text-ink-muted mt-0.5 font-medium">
              {items.length} test result{items.length !== 1 ? 's' : ''} mapped to this system
            </p>
          </div>
          <button
            onClick={onClose}
            className="touch-target p-2 rounded-xl hover:bg-paper-elevated text-ink-muted hover:text-ink focus-ring transition-colors flex items-center justify-center"
            aria-label="Close detail panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Extracted Facts Section */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-brand" />
              <h4 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
                Extracted Report Facts
              </h4>
            </div>

            <div className="p-3 bg-brand-light/70 border border-brand-sage rounded-xl text-xs text-brand leading-relaxed font-medium flex items-start gap-2">
              <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>These values are extracted verbatim from your document. The AI model never alters numbers.</span>
            </div>

            <div className="space-y-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 bg-paper-elevated/40 border border-paper-border rounded-xl flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-base font-bold text-ink">{item.test_name}</p>
                    <p className="text-sm text-ink-muted font-medium">
                      Measured:{' '}
                      <span className="font-mono font-bold text-ink text-base">
                        {item.value} {item.unit || ''}
                      </span>
                    </p>
                    {item.reference_range_raw && (
                      <p className="text-xs text-ink-subtle">
                        Reference Range: <span className="font-mono">{item.reference_range_raw}</span>
                      </p>
                    )}
                  </div>
                  <StatusChip
                    flag={item.computed_flag as any}
                    isCritical={item.is_critical}
                    needsReview={item.needs_review}
                    className="flex-shrink-0 mt-0.5"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Doctor Questions Specific to This Organ */}
          {relevantQuestions.length > 0 && (
            <section className="space-y-3 pt-4 border-t border-paper-border">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-brand" />
                <h4 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
                  Questions to Ask Your Doctor
                </h4>
              </div>
              <ul className="space-y-2.5">
                {relevantQuestions.map((q) => (
                  <li
                    key={q.id}
                    className="p-4 bg-brand-light border border-brand-sage rounded-xl text-sm text-ink font-medium leading-relaxed"
                  >
                    {q.question_text}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Explanations Section */}
          {relevantExplanations.length > 0 && (
            <section className="space-y-3 pt-4 border-t border-paper-border">
              <h4 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
                Educational Explanations
              </h4>
              <div className="space-y-3">
                {relevantExplanations.map(([id, exp]) => (
                  <div key={id} className="p-4 bg-white border border-paper-border rounded-xl space-y-1.5 shadow-xs">
                    <p className="font-bold text-base text-ink">{exp.term_name}</p>
                    <p className="text-sm text-ink-muted leading-relaxed">{exp.explanation_text}</p>
                    {exp.source_url && (
                      <a
                        href={exp.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-brand hover:underline font-semibold block pt-1"
                      >
                        Source: {exp.source_title}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
};
