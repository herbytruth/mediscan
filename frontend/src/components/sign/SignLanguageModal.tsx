import React, { useEffect } from 'react';
import { X, Sparkles } from 'lucide-react';
import { SignVideoPlayer, type SignGlossItem } from './SignVideoPlayer';

interface SignLanguageModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  playlist: SignGlossItem[];
  fullSentence: string;
  language?: string;
}

export const SignLanguageModal: React.FC<SignLanguageModalProps> = ({
  isOpen,
  onClose,
  title,
  playlist,
  fullSentence,
  language = 'en',
}) => {
  // Handle ESC key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sign-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-ink/50 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-white border border-paper-border rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-paper-border bg-paper-elevated/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-brand-light text-brand flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 id="sign-modal-title" className="text-lg sm:text-xl font-heading font-bold text-ink">
                {title}
              </h3>
              <p className="text-xs text-ink-muted">
                Indian Sign Language (ISL) Video Translation
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-ink-muted hover:text-ink hover:bg-paper-border focus-ring transition-colors"
            aria-label="Close Sign Language Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body: Real 30 FPS Sign Video Player */}
        <div className="p-5 sm:p-6 overflow-y-auto">
          <SignVideoPlayer
            playlist={playlist}
            fullSentence={fullSentence}
            language={language}
            autoPlay={true}
          />
        </div>
      </div>
    </div>
  );
};
