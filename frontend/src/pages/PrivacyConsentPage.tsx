import React from 'react';
import { Lock, Trash2, Clock, CheckCircle2, ShieldCheck, ArrowLeft } from 'lucide-react';
import { purgeAllUserData } from '../services/api';
import { getCurrentUserId } from '../services/firebase';

interface PrivacyConsentPageProps {
  onBackToHome: () => void;
}

export const PrivacyConsentPage: React.FC<PrivacyConsentPageProps> = ({ onBackToHome }) => {
  const [purging, setPurging] = React.useState(false);
  const [purgedMessage, setPurgedMessage] = React.useState<string | null>(null);

  const handlePurge = async () => {
    try {
      setPurging(true);
      const userId = getCurrentUserId();
      await purgeAllUserData(userId);
      sessionStorage.clear();
      setPurgedMessage('All uploaded reports, extracted facts, and session tokens have been permanently wiped.');
    } catch {
      sessionStorage.clear();
      setPurgedMessage('Local session cleared. Any server data will automatically expire per the 24h retention policy.');
    } finally {
      setPurging(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-10 px-4 sm:px-6 space-y-8">
      <div>
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-light text-brand text-xs font-semibold uppercase tracking-wider mb-3">
          Patient Data Sovereignty
        </div>
        <h1 className="text-3xl sm:text-4xl font-heading font-semibold text-ink tracking-tight mb-3">
          Privacy Policy & Data Consent
        </h1>
        <p className="text-ink-muted text-base sm:text-lg leading-relaxed">
          How MediScan safeguards your medical information at every step.
        </p>
      </div>

      <div className="bg-paper-card border border-paper-border rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex items-start gap-3.5">
          <Clock className="w-6 h-6 text-brand flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-heading font-semibold text-ink text-base sm:text-lg">24-Hour Automatic Expiration</h3>
            <p className="text-sm sm:text-base text-ink-muted mt-1.5 leading-relaxed">
              Every document you photograph or upload, along with its extracted clinical values and FHIR representations, is scheduled with a 24-hour Time-to-Live (TTL). When 24 hours elapse, all database records and storage blobs are automatically purged.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5">
          <Lock className="w-6 h-6 text-brand flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-heading font-semibold text-ink text-base sm:text-lg">Encryption and User Scoping</h3>
            <p className="text-sm sm:text-base text-ink-muted mt-1.5 leading-relaxed">
              All documents are encrypted in transit via TLS 1.3 and encrypted at rest. Firestore and Cloud Storage security rules strictly isolate your documents to your authenticated session. No other patient or third party can access your records.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5">
          <ShieldCheck className="w-6 h-6 text-brand flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-heading font-semibold text-ink text-base sm:text-lg">No Data Used for AI Model Training</h3>
            <p className="text-sm sm:text-base text-ink-muted mt-1.5 leading-relaxed">
              Your uploaded medical reports, text entries, and personal health information are never used to train, fine-tune, or improve any commercial or public AI model.
            </p>
          </div>
        </div>
      </div>

      {/* Immediate Purge Control */}
      <div className="bg-paper-card border border-state-urgent-border/60 rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
        <h3 className="font-heading font-semibold text-ink text-lg sm:text-xl flex items-center gap-2.5">
          <Trash2 className="w-6 h-6 text-state-urgent" />
          <span>Immediate Data Destruction</span>
        </h3>
        <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
          You don&apos;t need to wait 24 hours. If you are using a shared computer, mobile phone, or want immediate removal, trigger our one-click instant wipe below.
        </p>

        {purgedMessage ? (
          <div className="p-4 rounded-xl bg-state-normal-bg text-state-normal border border-state-normal-border text-sm flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{purgedMessage}</span>
          </div>
        ) : (
          <button
            onClick={handlePurge}
            disabled={purging}
            className="inline-flex items-center gap-2.5 px-5 py-3 min-h-[48px] bg-state-urgent text-white hover:opacity-90 rounded-xl text-sm sm:text-base font-semibold focus-ring transition-colors"
          >
            <Trash2 className="w-5 h-5" />
            <span>{purging ? 'Purging records...' : 'Permanently Delete All My Data Now'}</span>
          </button>
        )}
      </div>

      <div className="pt-2">
        <button
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2 text-brand hover:text-brand-hover hover:underline text-sm sm:text-base font-medium focus-ring rounded-lg transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Report Explainer</span>
        </button>
      </div>
    </div>
  );
};
