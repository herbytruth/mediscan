import React, { useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { FileUploadZone } from '../components/input/FileUploadZone';
import { QuickTextEntry } from '../components/input/QuickTextEntry';
import { ResultsContainer } from '../components/results/ResultsContainer';
import { processUploadedFile, processStructuredInput, processRawTextInput } from '../services/api';
import { getCurrentUserId } from '../services/firebase';
import type { MedicalReportAnalysis, ExtractedLabItem } from '../types/report';
import { Loader2, AlertCircle, ArrowLeft, RefreshCw, FileText } from 'lucide-react';

type InputMode = 'choose' | 'upload' | 'camera' | 'text' | 'processing' | 'results' | 'error';

interface HomePageProps {
  currentAnalysis: MedicalReportAnalysis | null;
  onAnalysisComplete: (analysis: MedicalReportAnalysis) => void;
  onSelectVoiceMode: () => void;
  onSelectSignMode: () => void;
  language: string;
}

export const HomePage: React.FC<HomePageProps> = ({
  currentAnalysis,
  onAnalysisComplete,
  language,
}) => {
  const [mode, setMode] = useState<InputMode>(currentAnalysis ? 'results' : 'choose');
  const [error, setError] = useState<string | null>(null);
  const [processingMessage, setProcessingMessage] = useState('Processing your medical report…');
  const [localAnalysis, setLocalAnalysis] = useState<MedicalReportAnalysis | null>(currentAnalysis);

  const handleFileSelected = async (file: File) => {
    setMode('processing');
    setProcessingMessage('Extracting text and tables from your document…');
    setError(null);

    try {
      const userId = getCurrentUserId();
      setProcessingMessage('Running classification and deterministic range evaluation…');
      const result = await processUploadedFile(file, language, userId);
      setLocalAnalysis(result);
      onAnalysisComplete(result);
      setMode('results');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred while processing your report.';
      setError(msg);
      setMode('error');
    }
  };

  const handleStructuredSubmit = async (items: Partial<ExtractedLabItem>[]) => {
    setMode('processing');
    setProcessingMessage('Evaluating your entered lab values against reference ranges…');
    setError(null);

    try {
      const userId = getCurrentUserId();
      const result = await processStructuredInput(items, language, userId);
      setLocalAnalysis(result);
      onAnalysisComplete(result);
      setMode('results');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to process entered values.';
      setError(msg);
      setMode('error');
    }
  };

  const handlePasteText = async (text: string) => {
    setMode('processing');
    setProcessingMessage('Extracting clinical parameters and reference ranges…');
    setError(null);

    try {
      const userId = getCurrentUserId();
      const result = await processRawTextInput(text, language, userId);
      setLocalAnalysis(result);
      onAnalysisComplete(result);
      setMode('results');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to process report text.';
      setError(msg);
      setMode('error');
    }
  };

  const reset = () => {
    setMode('choose');
    setLocalAnalysis(null);
    setError(null);
  };

  // ── Mode: Initial Welcome Screen (EmptyState) ──────────────────────────────
  if (mode === 'choose') {
    return (
      <main className="py-6 sm:py-10">
        <EmptyState
          onSelectUpload={() => setMode('upload')}
          onSelectCamera={() => setMode('camera')}
          onSelectTextEntry={() => setMode('text')}
        />
      </main>
    );
  }

  // ── Mode: Document Upload ──────────────────────────────────────────────────
  if (mode === 'upload') {
    return (
      <main className="max-w-content mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
        <button
          onClick={reset}
          className="touch-target inline-flex items-center gap-2 px-3 py-2 text-base font-semibold text-ink-muted hover:text-brand focus-ring rounded-xl transition-colors -ml-3"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Options</span>
        </button>

        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold font-heading text-ink tracking-tight">
            Upload Your Medical Report
          </h2>
          <p className="text-base text-ink-muted leading-relaxed">
            Select a PDF document, photo, or scanned image from your device. Supported formats include multi-page PDFs, JPG, PNG, and HEIC.
          </p>
        </div>

        <div className="max-w-3xl">
          <FileUploadZone onFileSelected={handleFileSelected} />
        </div>
      </main>
    );
  }

  // ── Mode: Camera Capture ───────────────────────────────────────────────────
  if (mode === 'camera') {
    return (
      <main className="max-w-content mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
        <button
          onClick={reset}
          className="touch-target inline-flex items-center gap-2 px-3 py-2 text-base font-semibold text-ink-muted hover:text-brand focus-ring rounded-xl transition-colors -ml-3"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Options</span>
        </button>

        <div className="max-w-2xl bg-white border border-paper-border rounded-2xl p-8 text-center space-y-5 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-brand-light text-brand flex items-center justify-center mx-auto border border-brand-sage">
            <FileText className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold font-heading text-ink">
              Camera Capture Guidance
            </h2>
            <p className="text-base text-ink-muted leading-relaxed max-w-md mx-auto">
              For best results on mobile devices or computers, you can snap a photo with your native camera app and choose &ldquo;Upload Report File&rdquo;.
            </p>
          </div>
          <button
            onClick={() => setMode('upload')}
            className="min-h-[48px] px-8 py-3 bg-brand text-white rounded-xl text-base font-semibold hover:bg-brand-hover focus-ring transition-colors shadow-sm inline-flex items-center gap-2"
          >
            <span>Proceed to Upload Photo</span>
          </button>
        </div>
      </main>
    );
  }

  // ── Mode: Structured / Paste Text Entry ────────────────────────────────────
  if (mode === 'text') {
    return (
      <main className="max-w-content mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
        <button
          onClick={reset}
          className="touch-target inline-flex items-center gap-2 px-3 py-2 text-base font-semibold text-ink-muted hover:text-brand focus-ring rounded-xl transition-colors -ml-3"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Options</span>
        </button>

        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold font-heading text-ink tracking-tight">
            Manual Entry & Text Paste
          </h2>
          <p className="text-base text-ink-muted leading-relaxed">
            Quickly enter test parameters into our accessible table or paste the full text of your medical report.
          </p>
        </div>

        <div className="max-w-3xl">
          <QuickTextEntry
            onSubmit={handleStructuredSubmit}
            onPasteText={handlePasteText}
          />
        </div>
      </main>
    );
  }

  // ── Mode: Processing Spinner ───────────────────────────────────────────────
  if (mode === 'processing') {
    return (
      <main className="max-w-2xl mx-auto py-20 px-4 text-center space-y-6">
        <div className="w-18 h-18 rounded-3xl bg-brand-light text-brand flex items-center justify-center mx-auto border border-brand-sage shadow-xs">
          <Loader2 className="w-10 h-10 animate-spin" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold font-heading text-ink">
            {processingMessage}
          </h2>
          <p className="text-base text-ink-muted max-w-md mx-auto">
            Extracting facts, calculating flags deterministically, and cross-checking against stated ranges…
          </p>
        </div>
      </main>
    );
  }

  // ── Mode: Error State ──────────────────────────────────────────────────────
  if (mode === 'error') {
    return (
      <main className="max-w-2xl mx-auto py-16 px-4 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-state-urgent-bg border border-state-urgent-border flex items-center justify-center mx-auto text-state-urgent">
          <AlertCircle className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold font-heading text-ink">
            Unable to Process Report
          </h2>
          <p className="text-base text-ink-muted max-w-md mx-auto">
            {error}
          </p>
        </div>
        <button
          onClick={reset}
          className="min-h-[48px] px-8 py-3 bg-brand text-white rounded-xl text-base font-semibold hover:bg-brand-hover focus-ring transition-colors shadow-sm inline-flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Try Again</span>
        </button>
      </main>
    );
  }

  // ── Mode: Results Presentation ─────────────────────────────────────────────
  if (mode === 'results' && localAnalysis) {
    return (
      <main className="max-w-content mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between border-b border-paper-border pb-4">
          <button
            onClick={reset}
            className="touch-target inline-flex items-center gap-2 px-4 py-2 bg-white border border-paper-border text-ink font-semibold rounded-xl hover:border-brand hover:text-brand focus-ring transition-colors shadow-xs"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Explain Another Report</span>
          </button>
        </div>

        <ResultsContainer analysis={localAnalysis} language={language} />
      </main>
    );
  }

  return null;
};
