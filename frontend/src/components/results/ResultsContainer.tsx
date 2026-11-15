import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RealisticOrgan3D } from './RealisticOrgan3D';
import { OrganDetailPanel } from './OrganDetailPanel';
import { StatusChip } from '../common/StatusChip';
import { UrgencyBadge } from './UrgencyBadge';
import type { MedicalReportAnalysis } from '../../types/report';
import type { OrganId, OrganStatus } from './BodyMap2DFallback';
import { FileText, Stethoscope, Download, Info, FlaskConical, MessageSquareHeart, ChevronDown, ChevronUp, BookOpen, ExternalLink, Printer } from 'lucide-react';

interface ResultsContainerProps {
  analysis: MedicalReportAnalysis;
  language: string;
}

export const ResultsContainer: React.FC<ResultsContainerProps> = ({ analysis, language }) => {
  const { t } = useTranslation();
  const [activePanel, setActivePanel] = useState<'facts' | 'body-map' | 'questions'>('facts');
  const [selectedOrgan, setSelectedOrgan] = useState<{ id: OrganId; status: OrganStatus } | null>(null);
  const [expandedItemIds, setExpandedItemIds] = useState<Set<string>>(new Set());

  const toggleExpandItem = (id: string) => {
    setExpandedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleOrganClick = (organId: OrganId, status: OrganStatus) => {
    if (status.items.length === 0) return;
    setSelectedOrgan({ id: organId, status });
  };

  const handleDownloadFhir = () => {
    if (!analysis.fhir_bundle_json) return;
    const blob = new Blob([analysis.fhir_bundle_json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mediscan_fhir_${analysis.report_id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintSummary = () => {
    window.print();
  };

  return (
    <div className="w-full max-w-content mx-auto space-y-6">
      {/* 1. Apparent Urgency Banner — Always First */}
      <UrgencyBadge urgency={analysis.apparent_urgency} language={language} />

      {/* 2. Classification & FHIR Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 sm:p-5 bg-white border border-paper-border rounded-2xl shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-light border border-brand-sage text-brand text-xs font-bold uppercase tracking-wider">
              <FileText className="w-3.5 h-3.5" />
              <span>{analysis.classification.category} Report</span>
            </span>
            <span className="text-xs font-semibold text-ink-muted">
              {Math.round(analysis.classification.confidence * 100)}% confidence
            </span>
          </div>
          {analysis.classification.justification_quote && (
            <p className="text-xs text-ink-muted italic">
              Based on: &ldquo;{analysis.classification.justification_quote}&rdquo;
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handlePrintSummary}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 border border-paper-border rounded-xl text-sm font-semibold text-ink hover:border-brand hover:text-brand bg-paper-elevated/40 focus-ring transition-colors"
            title="Print doctor consultation sheet"
          >
            <Printer className="w-4 h-4 text-brand" />
            <span>Print Doctor Sheet</span>
          </button>

          {analysis.fhir_bundle_json && (
            <button
              onClick={handleDownloadFhir}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 border border-paper-border rounded-xl text-sm font-semibold text-ink hover:border-brand hover:text-brand focus-ring transition-colors"
            >
              <Download className="w-4 h-4 text-brand" />
              <span>{t('actions.downloadFhir')}</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Panel Navigation Tabs */}
      <div className="flex gap-2 p-1.5 bg-paper-elevated rounded-2xl border border-paper-border">
        <button
          onClick={() => setActivePanel('facts')}
          className={`flex-1 min-h-[48px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-base font-bold transition-all ${
            activePanel === 'facts'
              ? 'bg-white text-brand shadow-sm border border-paper-border'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <FlaskConical className="w-5 h-5" />
          <span>Extracted Results ({analysis.lab_items.length})</span>
        </button>

        <button
          onClick={() => setActivePanel('body-map')}
          className={`flex-1 min-h-[48px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-base font-bold transition-all ${
            activePanel === 'body-map'
              ? 'bg-white text-brand shadow-sm border border-paper-border'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Stethoscope className="w-5 h-5" />
          <span>3D Organ Inspector</span>
        </button>

        <button
          onClick={() => setActivePanel('questions')}
          className={`flex-1 min-h-[48px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-base font-bold transition-all ${
            activePanel === 'questions'
              ? 'bg-white text-brand shadow-sm border border-paper-border'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <MessageSquareHeart className="w-5 h-5" />
          <span>Doctor Questions ({analysis.doctor_questions.length})</span>
        </button>
      </div>

      {/* 4. Tab Contents */}

      {/* Panel A: Lab Results Table */}
      {activePanel === 'facts' && (
        <div className="space-y-4">
          <div className="p-4 bg-white border border-paper-border rounded-2xl flex items-start gap-3">
            <Info className="w-5 h-5 text-brand flex-shrink-0 mt-0.5" />
            <p className="text-sm text-ink-muted leading-relaxed">
              <strong className="text-ink font-semibold">Extracted Medical Facts:</strong> These numbers are copied verbatim from your report document and deterministically evaluated against the laboratory&apos;s stated reference range. High and low flags are calculated by exact mathematical rules.
            </p>
          </div>

          {analysis.lab_items.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-paper-border">
              <p className="text-base text-ink-muted">{t('empty.noObservations')}</p>
            </div>
          ) : (
            <div className="bg-white border border-paper-border rounded-2xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left" aria-label="Extracted medical test results">
                  <thead>
                    <tr className="bg-paper-elevated border-b border-paper-border text-xs font-bold text-ink-muted uppercase tracking-wider">
                      <th className="px-5 py-3.5">Test Parameter</th>
                      <th className="px-5 py-3.5">Measured Value</th>
                      <th className="px-5 py-3.5 hidden sm:table-cell">Stated Reference</th>
                      <th className="px-5 py-3.5">Computed Status</th>
                      <th className="px-5 py-3.5 hidden md:table-cell">Organ System</th>
                      <th className="px-4 py-3.5 text-right">Plain Explanation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-border text-base">
                    {analysis.lab_items.map((item) => {
                      const isExpanded = expandedItemIds.has(item.id);
                      const expl = analysis.explanations?.[item.id];
                      return (
                        <React.Fragment key={item.id}>
                          <tr
                            onClick={() => toggleExpandItem(item.id)}
                            className={`transition-colors cursor-pointer ${
                              item.is_critical
                                ? 'bg-state-urgent-bg/40 hover:bg-state-urgent-bg/60'
                                : item.computed_flag === 'ABOVE' || item.computed_flag === 'BELOW'
                                  ? 'bg-state-caution-bg/30 hover:bg-state-caution-bg/50'
                                  : 'hover:bg-paper-elevated/40'
                            }`}
                            role="button"
                            tabIndex={0}
                            aria-expanded={isExpanded}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                toggleExpandItem(item.id);
                              }
                            }}
                          >
                            <td className="px-5 py-4 font-bold text-ink">
                              <div className="flex items-center gap-2">
                                <span>{item.test_name}</span>
                                {item.loinc_code && (
                                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-paper-elevated text-ink-subtle">
                                    LOINC {item.loinc_code}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-5 py-4 font-mono font-bold text-ink">
                              {item.value} <span className="font-sans text-sm font-normal text-ink-muted">{item.unit || ''}</span>
                            </td>
                            <td className="px-5 py-4 text-sm font-mono text-ink-muted hidden sm:table-cell">
                              {item.reference_range_raw || 'Not stated'}
                            </td>
                            <td className="px-5 py-4">
                              <StatusChip
                                flag={item.computed_flag as any}
                                isCritical={item.is_critical}
                                needsReview={item.needs_review}
                              />
                            </td>
                            <td className="px-5 py-4 hidden md:table-cell">
                              {item.organ_id && item.organ_id !== 'unknown' ? (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-paper-elevated text-xs font-semibold text-ink-muted capitalize">
                                  {item.organ_id.replace('_', ' ')}
                                </span>
                              ) : (
                                <span className="text-xs text-ink-subtle">—</span>
                              )}
                            </td>
                            <td className="px-4 py-4 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleExpandItem(item.id);
                                }}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:text-brand-hover p-1.5 rounded-lg hover:bg-brand-light focus-ring"
                                aria-label={`${isExpanded ? 'Hide' : 'Show'} explanation for ${item.test_name}`}
                              >
                                <span>{isExpanded ? 'Close' : 'Explain'}</span>
                                {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              </button>
                            </td>
                          </tr>

                          {/* Distinct Grounded Explanation Layer */}
                          {isExpanded && (
                            <tr className="bg-paper-elevated/40 border-b border-paper-border">
                              <td colSpan={6} className="px-6 py-4">
                                <div className="p-4 bg-white rounded-xl border border-paper-border shadow-xs space-y-2">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-brand-light text-brand text-xs font-bold uppercase tracking-wider">
                                      <BookOpen className="w-3.5 h-3.5" />
                                      <span>General Information (Not a Personal Diagnosis)</span>
                                    </div>
                                    {expl?.is_machine_translated && (
                                      <span className="text-[11px] text-ink-subtle italic">
                                        Machine-translated, pending clinical review
                                      </span>
                                    )}
                                  </div>

                                  <p className="text-sm sm:text-base text-ink leading-relaxed">
                                    {expl?.explanation_text ||
                                      'General educational context is available for this parameter. Please discuss these test values directly with your treating physician.'}
                                  </p>

                                  {expl?.source_title && (
                                    <div className="pt-1 flex items-center gap-2 text-xs text-ink-muted flex-wrap">
                                      <span>Source: <strong>{expl.source_title}</strong></span>
                                      {expl.source_url && (
                                        <a
                                          href={expl.source_url}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-1 text-brand hover:underline font-semibold"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <span>Verified Reference</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                      )}
                                      {expl.source_license && (
                                        <span className="text-ink-subtle">({expl.source_license})</span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Panel B: Realistic Report-Driven 3D Organ Inspector */}
      {activePanel === 'body-map' && (
        <RealisticOrgan3D
          labItems={analysis.lab_items}
          explanations={analysis.explanations}
          onOrganClick={handleOrganClick}
          onSelectTest={(item) => {
            // Expand item explanation in the facts table and trigger detail drawer
            setExpandedItemIds((prev) => new Set(prev).add(item.id));
          }}
          language={language}
        />
      )}

      {/* Panel C: Questions for the Doctor */}
      {activePanel === 'questions' && (
        <div className="space-y-4">
          <div className="p-4 bg-white border border-paper-border rounded-2xl flex items-start gap-3">
            <Info className="w-5 h-5 text-brand flex-shrink-0 mt-0.5" />
            <p className="text-sm text-ink-muted leading-relaxed">
              These questions are prepared based exclusively on the out-of-range items in your report. Bring them to your clinical consultation to have a clear, informed conversation with your physician.
            </p>
          </div>

          {analysis.doctor_questions.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-paper-border">
              <p className="text-base text-ink-muted">{t('empty.noQuestions')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {analysis.doctor_questions.map((q, i) => (
                <div
                  key={q.id}
                  className="p-5 bg-white border border-paper-border hover:border-brand/50 rounded-2xl flex items-start gap-4 shadow-xs transition-colors"
                >
                  <span className="flex-shrink-0 w-8 h-8 rounded-full bg-brand-light text-brand font-bold text-sm flex items-center justify-center border border-brand-sage">
                    {i + 1}
                  </span>
                  <div className="space-y-1">
                    <p className="text-base font-medium text-ink leading-relaxed">
                      {q.question_text}
                    </p>
                    {q.context_excerpt && (
                      <p className="text-xs text-ink-subtle italic">
                        Context from report: &ldquo;{q.context_excerpt}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Contextual Organ Drawer */}
      {selectedOrgan && (
        <OrganDetailPanel
          organId={selectedOrgan.id}
          organStatus={selectedOrgan.status}
          analysis={analysis}
          onClose={() => setSelectedOrgan(null)}
        />
      )}
    </div>
  );
};
