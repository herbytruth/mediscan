import React, { useState } from 'react';
import { Trash2, Lock, ShieldCheck, Heart, Clock, ArrowRight } from 'lucide-react';
import { purgeAllUserData } from '../../services/api';
import { getCurrentUserId } from '../../services/firebase';

interface FooterProps {
  onDataPurged?: () => void;
  onOpenPrivacy?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onDataPurged, onOpenPrivacy }) => {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteAll = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to permanently delete all uploaded reports, extractions, and session records now? This action cannot be undone.'
    );
    if (!confirmed) return;

    try {
      setIsDeleting(true);
      const userId = getCurrentUserId();
      await purgeAllUserData(userId);
      sessionStorage.clear();
      if (onDataPurged) onDataPurged();
      alert('All session data and uploaded documents have been permanently removed.');
      window.location.reload();
    } catch (err) {
      console.warn('Failed to delete on server, clearing client storage:', err);
      sessionStorage.clear();
      window.location.reload();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <footer className="bg-white border-t border-paper-border mt-20 transition-colors no-print">
      <div className="max-w-content mx-auto px-4 py-12 sm:px-6 lg:px-8 space-y-10">
        {/* Top 3-Column Structured Layout */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12 items-start border-b border-paper-border pb-10">
          {/* Column 1: Privacy & Auto-Deletion */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-ink font-bold text-base font-heading">
              <div className="w-8 h-8 rounded-lg bg-brand-light text-brand flex items-center justify-center border border-brand-sage">
                <Clock className="w-4 h-4" />
              </div>
              <span>24-Hour Automatic Expiration</span>
            </div>
            <p className="text-sm text-ink-muted leading-relaxed">
              All uploaded medical documents, OCR extracts, and clinical questions are permanently purged after 24 hours. Your health records are never retained or used to train public AI models.
            </p>
          </div>

          {/* Column 2: Immediate Data Destruction Button */}
          <div className="space-y-3 md:border-x md:border-paper-border md:px-8">
            <div className="flex items-center gap-2.5 text-ink font-bold text-base font-heading">
              <div className="w-8 h-8 rounded-lg bg-state-urgent-bg text-state-urgent flex items-center justify-center border border-state-urgent-border">
                <Lock className="w-4 h-4" />
              </div>
              <span>Patient Data Sovereignty</span>
            </div>
            <p className="text-sm text-ink-muted leading-relaxed">
              Using a shared device or leaving? Permanently destroy all session data with one instant click.
            </p>
            <div className="pt-1">
              <button
                onClick={handleDeleteAll}
                disabled={isDeleting}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 border-2 border-state-urgent text-state-urgent hover:bg-state-urgent-bg rounded-xl text-sm font-bold focus-ring transition-colors shadow-xs"
              >
                <Trash2 className="w-4 h-4 flex-shrink-0" />
                <span>{isDeleting ? 'Deleting All Data…' : 'Delete All My Data Now'}</span>
              </button>
            </div>
          </div>

          {/* Column 3: Standards & Accessibility */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-ink font-bold text-base font-heading">
              <div className="w-8 h-8 rounded-lg bg-brand-light text-brand flex items-center justify-center border border-brand-sage">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <span>Clinical Safety & WCAG 2.2 AA</span>
            </div>
            <p className="text-sm text-ink-muted leading-relaxed">
              Designed for elderly patients, screen readers, and multilingual accessibility across Tamil, Hindi, and English.
            </p>
            {onOpenPrivacy && (
              <div className="pt-1">
                <button
                  onClick={onOpenPrivacy}
                  className="touch-target inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-brand-hover hover:underline"
                >
                  <span>Data Retention & Privacy Policy</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between text-xs sm:text-sm text-ink-muted gap-4">
          <p className="font-medium">
            MediScan &bull; Healthcare Interoperability & Medical Literacy Platform
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-subtle text-xs">
            <span>3D Anatomy: NIH 3D / Visible Human (CC BY 4.0)</span>
            <span>&bull;</span>
            <span>Medically grounded &bull; Non-diagnostic</span>
            <Heart className="w-4 h-4 text-brand fill-brand inline" aria-hidden="true" />
          </div>
        </div>
      </div>
    </footer>
  );
};
