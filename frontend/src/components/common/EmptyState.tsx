import React from 'react';
import { FileUp, Camera, PenTool, CheckCircle, Activity, FileSpreadsheet, Eye, FileHeart } from 'lucide-react';

interface EmptyStateProps {
  onSelectUpload: () => void;
  onSelectCamera: () => void;
  onSelectTextEntry: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  onSelectUpload,
  onSelectCamera,
  onSelectTextEntry,
}) => {

  const supportedReports = [
    { label: 'Blood tests', sub: 'CBC, Lipid, Metabolic', icon: Activity },
    { label: 'Urine tests', sub: 'Urinalysis, Culture', icon: FileSpreadsheet },
    { label: 'Radiology reports', sub: 'X-ray, MRI, CT, USG', icon: Eye },
    { label: 'Pathology reports', sub: 'Biopsy, Histology', icon: FileUp },
    { label: 'ECG summaries', sub: 'Cardiology notes', icon: FileHeart },
  ];

  return (
    <div className="w-full max-w-content mx-auto py-8 sm:py-12 px-4 sm:px-6 lg:px-8 space-y-12">
      {/* Welcome Hero Section */}
      <section className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-light border border-brand-sage text-brand text-sm font-semibold">
          <CheckCircle className="w-4 h-4 text-brand flex-shrink-0" />
          <span>Patient-First Medical Literacy</span>
        </div>

        <h1 className="text-3xl sm:text-4xl md:text-[40px] font-bold font-heading text-ink tracking-tight leading-tight">
          Understand Your Medical Reports with Confidence.
        </h1>

        <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-2xl mx-auto">
          MediScan translates complex lab results and clinical terminology into plain, everyday language — helping you prepare meaningful questions for your doctor.
        </p>

        <p className="text-base font-semibold text-brand pt-1">
          Choose an option below to begin reviewing your report:
        </p>
      </section>

      {/* Three Upload Options Grid (Equal Height & Width on Desktop) */}
      <section aria-label="Upload options" className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Upload Report */}
        <div className="medical-card p-6 sm:p-7 flex flex-col justify-between h-full bg-white border border-paper-border hover:border-brand/50 rounded-2xl transition-all">
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-light text-brand flex items-center justify-center border border-brand-sage">
              <FileUp className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold font-heading text-ink">
                Upload Report
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Upload a digital document or scan directly from your device. Multi-page reports supported.
              </p>
            </div>
            <p className="text-xs font-medium text-ink-subtle bg-paper-elevated px-3 py-1.5 rounded-lg w-fit">
              PDF, JPG, PNG, HEIC up to 25 MB
            </p>
          </div>

          <div className="pt-6">
            <button
              onClick={onSelectUpload}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-brand hover:bg-brand-hover text-white text-base font-semibold shadow-sm focus-ring transition-colors flex items-center justify-center gap-2"
            >
              <FileUp className="w-5 h-5" />
              <span>Choose File</span>
            </button>
          </div>
        </div>

        {/* Card 2: Take Photo / Camera */}
        <div className="medical-card p-6 sm:p-7 flex flex-col justify-between h-full bg-white border border-paper-border hover:border-brand/50 rounded-2xl transition-all">
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-light text-brand flex items-center justify-center border border-brand-sage">
              <Camera className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold font-heading text-ink">
                Take Photo / Camera
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Photograph your printed lab report using your phone or computer camera with assisted edge guidance.
              </p>
            </div>
            <p className="text-xs font-medium text-ink-subtle bg-paper-elevated px-3 py-1.5 rounded-lg w-fit">
              Assisted blur & glare detection
            </p>
          </div>

          <div className="pt-6">
            <button
              onClick={onSelectCamera}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-paper-card border-2 border-brand text-brand hover:bg-brand-light text-base font-semibold focus-ring transition-colors flex items-center justify-center gap-2"
            >
              <Camera className="w-5 h-5" />
              <span>Open Camera</span>
            </button>
          </div>
        </div>

        {/* Card 3: Quick Text / Table Entry */}
        <div className="medical-card p-6 sm:p-7 flex flex-col justify-between h-full bg-white border border-paper-border hover:border-brand/50 rounded-2xl transition-all">
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-light text-brand flex items-center justify-center border border-brand-sage">
              <PenTool className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold font-heading text-ink">
                Quick Text / Table Entry
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Type individual test values into a simple table or paste the text of your medical report directly.
              </p>
            </div>
            <p className="text-xs font-medium text-ink-subtle bg-paper-elevated px-3 py-1.5 rounded-lg w-fit">
              Fastest for single or few test values
            </p>
          </div>

          <div className="pt-6">
            <button
              onClick={onSelectTextEntry}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-paper-card border-2 border-brand text-brand hover:bg-brand-light text-base font-semibold focus-ring transition-colors flex items-center justify-center gap-2"
            >
              <PenTool className="w-5 h-5" />
              <span>Enter Manually</span>
            </button>
          </div>
        </div>
      </section>

      {/* Supported Report Types — Compact, clean section */}
      <section className="bg-white border border-paper-border rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-paper-border pb-4">
          <div>
            <h3 className="text-lg font-bold font-heading text-ink">
              Supported Medical Reports
            </h3>
            <p className="text-sm text-ink-muted">
              We extract and explain printed values across standard diagnostic categories:
            </p>
          </div>
          <span className="text-xs font-semibold text-brand bg-brand-light border border-brand-sage px-3 py-1 rounded-full w-fit">
            English · தமிழ் · हिन्दी
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 pt-1">
          {supportedReports.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="p-3.5 rounded-xl bg-paper-elevated/70 border border-paper-border flex flex-col gap-1.5 hover:border-brand/40 transition-colors"
              >
                <div className="flex items-center gap-2 text-brand">
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span className="font-semibold text-sm text-ink">{item.label}</span>
                </div>
                <span className="text-xs text-ink-muted">{item.sub}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
