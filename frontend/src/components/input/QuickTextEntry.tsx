import React, { useState } from 'react';
import { Plus, Trash2, ArrowRight, Info, FileSpreadsheet, FileText } from 'lucide-react';
import type { ExtractedLabItem } from '../../types/report';

interface QuickTextEntryProps {
  onSubmit: (items: Partial<ExtractedLabItem>[]) => void;
  onPasteText: (text: string) => void;
  isLoading?: boolean;
}

const EMPTY_ROW = (): Partial<ExtractedLabItem> => ({
  test_name: '',
  value: '',
  unit: '',
  reference_range_raw: '',
});

export const QuickTextEntry: React.FC<QuickTextEntryProps> = ({
  onSubmit,
  onPasteText,
  isLoading = false,
}) => {
  const [mode, setMode] = useState<'table' | 'paste'>('table');
  const [rows, setRows] = useState<Partial<ExtractedLabItem>[]>([EMPTY_ROW()]);
  const [pasteText, setPasteText] = useState('');

  const updateRow = (index: number, field: keyof ExtractedLabItem, value: string) => {
    setRows((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const addRow = () => setRows((prev) => [...prev, EMPTY_ROW()]);
  const removeRow = (index: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleTableSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const filled = rows.filter((r) => r.test_name?.trim() && r.value?.trim());
    if (filled.length === 0) return;
    onSubmit(filled);
  };

  return (
    <div className="w-full space-y-6">
      {/* Mode Switcher Tabs */}
      <div className="flex gap-2 p-1.5 bg-paper-elevated rounded-2xl border border-paper-border w-fit">
        <button
          type="button"
          onClick={() => setMode('table')}
          className={`min-h-[44px] px-5 py-2.5 rounded-xl text-base font-semibold transition-all flex items-center gap-2 ${
            mode === 'table'
              ? 'bg-white text-brand shadow-sm border border-paper-border'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Structured Table</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('paste')}
          className={`min-h-[44px] px-5 py-2.5 rounded-xl text-base font-semibold transition-all flex items-center gap-2 ${
            mode === 'paste'
              ? 'bg-white text-brand shadow-sm border border-paper-border'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Paste Report Text</span>
        </button>
      </div>

      {mode === 'table' ? (
        <form onSubmit={handleTableSubmit} className="space-y-4">
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-paper-elevated border border-paper-border text-sm text-ink-muted">
            <Info className="w-4 h-4 text-brand flex-shrink-0 mt-0.5" />
            <p>
              Enter the test name and measured result from your paper report. Reference range and unit are optional but recommended.
            </p>
          </div>

          {/* Table Header */}
          <div className="hidden sm:grid grid-cols-12 gap-3 px-3 text-xs font-bold text-ink-muted uppercase tracking-wider">
            <span className="col-span-4">Test Name *</span>
            <span className="col-span-2">Value *</span>
            <span className="col-span-2">Unit</span>
            <span className="col-span-3">Reference Range</span>
            <span className="col-span-1"></span>
          </div>

          {/* Table Rows */}
          <div className="space-y-2.5">
            {rows.map((row, index) => (
              <div key={index} className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 p-3 sm:p-0 bg-white sm:bg-transparent rounded-xl border sm:border-0 border-paper-border items-center">
                <div className="sm:col-span-4">
                  <label className="sm:hidden text-xs font-semibold text-ink-muted block mb-1">Test Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Total Bilirubin"
                    value={row.test_name || ''}
                    onChange={(e) => updateRow(index, 'test_name', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-paper-border bg-white text-base text-ink placeholder:text-ink-subtle focus-ring outline-none"
                    aria-label={`Test name row ${index + 1}`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="sm:hidden text-xs font-semibold text-ink-muted block mb-1">Value *</label>
                  <input
                    type="text"
                    placeholder="e.g. 2.1"
                    value={row.value || ''}
                    onChange={(e) => updateRow(index, 'value', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-paper-border bg-white text-base text-ink placeholder:text-ink-subtle focus-ring outline-none font-mono"
                    aria-label={`Value row ${index + 1}`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="sm:hidden text-xs font-semibold text-ink-muted block mb-1">Unit</label>
                  <input
                    type="text"
                    placeholder="mg/dL"
                    value={row.unit || ''}
                    onChange={(e) => updateRow(index, 'unit', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-paper-border bg-white text-base text-ink placeholder:text-ink-subtle focus-ring outline-none"
                    aria-label={`Unit row ${index + 1}`}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="sm:hidden text-xs font-semibold text-ink-muted block mb-1">Reference Range</label>
                  <input
                    type="text"
                    placeholder="0.1 - 1.2"
                    value={row.reference_range_raw || ''}
                    onChange={(e) => updateRow(index, 'reference_range_raw', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-paper-border bg-white text-base text-ink placeholder:text-ink-subtle focus-ring outline-none font-mono"
                    aria-label={`Reference range row ${index + 1}`}
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeRow(index)}
                    disabled={rows.length === 1}
                    className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-paper-border text-ink-muted hover:text-state-urgent hover:border-state-urgent/40 hover:bg-state-urgent-bg disabled:opacity-30 transition-colors focus-ring flex items-center justify-center"
                    aria-label={`Remove test ${index + 1}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-paper-border">
            <button
              type="button"
              onClick={addRow}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 border-2 border-brand text-brand hover:bg-brand-light rounded-xl text-base font-semibold focus-ring transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Another Test Row</span>
            </button>

            <button
              type="submit"
              disabled={isLoading || rows.every(r => !r.test_name?.trim() || !r.value?.trim())}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-8 py-3 bg-brand text-white rounded-xl text-base font-semibold hover:bg-brand-hover disabled:opacity-50 focus-ring shadow-sm transition-colors"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Analyzing values…</span>
                </>
              ) : (
                <>
                  <span>Explain My Report</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-paper-elevated border border-paper-border text-sm text-ink-muted">
            <Info className="w-4 h-4 text-brand flex-shrink-0 mt-0.5" />
            <p>
              Copy the text from your digital report, hospital portal, or email and paste it below.
            </p>
          </div>

          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Paste your medical report text here (e.g. Total Bilirubin 2.1 mg/dL 0.1-1.2)..."
            rows={10}
            className="w-full p-4 rounded-2xl border border-paper-border bg-white text-base text-ink placeholder:text-ink-subtle focus-ring outline-none resize-none font-mono leading-relaxed"
            aria-label="Paste medical report text"
          />

          <div className="flex justify-end pt-2">
            <button
              onClick={() => onPasteText(pasteText)}
              disabled={isLoading || !pasteText.trim()}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-8 py-3 bg-brand text-white rounded-xl text-base font-semibold hover:bg-brand-hover disabled:opacity-50 focus-ring shadow-sm transition-colors"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Analyzing report…</span>
                </>
              ) : (
                <>
                  <span>Explain This Report</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
