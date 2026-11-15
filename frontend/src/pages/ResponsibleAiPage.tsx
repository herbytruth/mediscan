import React from 'react';
import { ShieldAlert, BookOpen, HeartHandshake, Lock, CheckCircle2 } from 'lucide-react';

export const ResponsibleAiPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto py-10 px-4 sm:px-6 space-y-10">
      {/* Title Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-light text-brand text-xs font-semibold uppercase tracking-wider mb-3">
          Ethical AI & Clinical Governance
        </div>
        <h1 className="text-3xl sm:text-4xl font-heading font-semibold text-ink tracking-tight mb-4">
          Responsible AI Architecture & Safeguards
        </h1>
        <p className="text-ink-muted text-base sm:text-lg leading-relaxed max-w-3xl">
          MediScan is built with non-negotiable healthcare safety principles. Our core mission is report literacy, patient empowerment, and accessibility without crossing clinical or diagnostic boundaries.
        </p>
      </div>

      {/* Core Non-Negotiable Guardrails */}
      <section className="bg-paper-card border border-paper-border rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
        <h2 className="text-xl sm:text-2xl font-heading font-semibold text-ink flex items-center gap-2.5">
          <ShieldAlert className="w-6 h-6 text-state-urgent" />
          <span>Non-Negotiable Safety Architecture</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div className="space-y-2 p-4 rounded-xl bg-paper border border-paper-border">
            <h3 className="font-heading font-semibold text-ink text-base flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-state-normal flex-shrink-0" />
              <span>Strict Separation of Facts & Explanations</span>
            </h3>
            <p className="text-ink-muted leading-relaxed text-sm">
              Extracted values are reproduced verbatim from the report with source coordinates. The AI model is strictly prohibited from altering or inventing numbers. Explanations are clearly demarcated as educational background with source citations.
            </p>
          </div>

          <div className="space-y-2 p-4 rounded-xl bg-paper border border-paper-border">
            <h3 className="font-heading font-semibold text-ink text-base flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-state-normal flex-shrink-0" />
              <span>Deterministic Range Evaluation</span>
            </h3>
            <p className="text-ink-muted leading-relaxed text-sm">
              High, low, and normal flags are computed exclusively by deterministic Python mathematical logic comparing test values directly to the laboratory’s stated reference range. No generative model ever determines a range flag.
            </p>
          </div>

          <div className="space-y-2 p-4 rounded-xl bg-paper border border-paper-border">
            <h3 className="font-heading font-semibold text-ink text-base flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-state-normal flex-shrink-0" />
              <span>No Pixel Diagnostic Interpretation</span>
            </h3>
            <p className="text-ink-muted leading-relaxed text-sm">
              For radiology reports (X-ray, MRI, CT, ultrasound), our system extracts and explains only the textual findings and impression documented by a licensed radiologist. Raw scan images without reports trigger an immediate request for the written clinical report.
            </p>
          </div>

          <div className="space-y-2 p-4 rounded-xl bg-paper border border-paper-border">
            <h3 className="font-heading font-semibold text-ink text-base flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-state-normal flex-shrink-0" />
              <span>Two-Stage Post-Generation Guardrail</span>
            </h3>
            <p className="text-ink-muted leading-relaxed text-sm">
              Every LLM response undergoes automatic regex and semantic validation blocking second-person diagnosis (&quot;you have...&quot;), medication prescriptions, and therapeutic advice. Violations are automatically rejected and replaced with safe informational templates.
            </p>
          </div>
        </div>
      </section>

      {/* Provenance & Knowledge Base */}
      <section className="bg-paper-card border border-paper-border rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
        <h2 className="text-xl sm:text-2xl font-heading font-semibold text-ink flex items-center gap-2.5">
          <BookOpen className="w-6 h-6 text-brand" />
          <span>Knowledge Base Provenance</span>
        </h2>
        <p className="text-base text-ink-muted leading-relaxed">
          Every educational explanation displayed in MediScan is retrieved from verified, public medical reference sources with provenance tracked:
        </p>
        <ul className="list-disc pl-5 text-sm text-ink-muted space-y-2.5">
          <li>
            <strong className="text-ink">U.S. National Library of Medicine (MedlinePlus):</strong> Trusted, consumer-friendly laboratory test descriptions and anatomical terms.
          </li>
          <li>
            <strong className="text-ink">Regenstrief Institute (LOINC):</strong> Standard universal lab observation names and reference definitions.
          </li>
          <li>
            <strong className="text-ink">Machine Translation Notice:</strong> Tamil and Hindi explanations derived from English reference chunks are explicitly marked as &quot;machine-translated, pending human review&quot;.
          </li>
          <li>
            <strong className="text-ink">3D Anatomical Mesh Provenance:</strong> Real human anatomical models (Liver and Lungs) sourced from the NIH 3D Print Exchange / Visible Human Project (HuBMAP Consortium, CC BY 4.0; authors Kristen Browne &amp; Heidi Schlehlein). No AI-generated or synthetic geometry is utilized.
          </li>
        </ul>
      </section>

      {/* ISL Honesty & Scoped Vocabulary */}
      <section className="bg-paper-card border border-paper-border rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
        <h2 className="text-xl sm:text-2xl font-heading font-semibold text-ink flex items-center gap-2.5">
          <HeartHandshake className="w-6 h-6 text-brand" />
          <span>Honest Sign Language (ISL) Scope</span>
        </h2>
        <div className="p-4 rounded-xl bg-state-caution-bg text-state-caution border border-state-caution-border text-sm leading-relaxed">
          <strong>Important Clinical Transparency:</strong> Indian Sign Language (ISL) output is generated using a curated, rule-based sequence of verified real public video recordings (from AI4Bharat INCLUDE, CISLR, and ISLRTC datasets). We do NOT use generative AI to synthesize artificial video avatars. Words outside our 60–100 term medical glossary automatically fall back to fingerspelling.
        </div>
      </section>

      {/* Zero PHI & Privacy Safeguards */}
      <section className="bg-paper-card border border-paper-border rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
        <h2 className="text-xl sm:text-2xl font-heading font-semibold text-ink flex items-center gap-2.5">
          <Lock className="w-6 h-6 text-brand" />
          <span>Zero PHI & Data Retention</span>
        </h2>
        <p className="text-base text-ink-muted leading-relaxed">
          We treat Protected Health Information (PHI) with extreme care:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="p-4 rounded-xl bg-paper-elevated border border-paper-border">
            <h4 className="font-heading font-semibold text-ink text-base mb-1.5">24-Hour TTL</h4>
            <p className="text-ink-muted text-sm leading-relaxed">All uploaded files, OCR texts, and extracted data are automatically purged after 24 hours.</p>
          </div>
          <div className="p-4 rounded-xl bg-paper-elevated border border-paper-border">
            <h4 className="font-heading font-semibold text-ink text-base mb-1.5">One-Click Instant Wipe</h4>
            <p className="text-ink-muted text-sm leading-relaxed">Patients can permanently delete all their data and session records at any instant.</p>
          </div>
          <div className="p-4 rounded-xl bg-paper-elevated border border-paper-border">
            <h4 className="font-heading font-semibold text-ink text-base mb-1.5">Zero Training Use</h4>
            <p className="text-ink-muted text-sm leading-relaxed">Patient documents are never used for AI model training or retained in system logs.</p>
          </div>
        </div>
      </section>
    </div>
  );
};
