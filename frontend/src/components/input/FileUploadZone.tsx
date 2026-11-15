import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUp, FileScan, AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';

interface FileUploadZoneProps {
  onFileSelected: (file: File) => void;
  isLoading?: boolean;
}

const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/heic', 'image/heif', 'image/webp'];
const MAX_SIZE_MB = 25;

export const FileUploadZone: React.FC<FileUploadZoneProps> = ({ onFileSelected, isLoading = false }) => {
  const { t } = useTranslation();
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const validateAndSelect = (file: File) => {
    setError(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError(`Unsupported file type (${file.type || 'unknown'}). Please upload a PDF, JPG, PNG, or HEIC file.`);
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the ${MAX_SIZE_MB} MB limit.`);
      return;
    }

    setSelectedFile(file);
    onFileSelected(file);
  };

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndSelect(file);
  }, []);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) validateAndSelect(file);
  };

  return (
    <div className="w-full space-y-4">
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragOver(false)}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        aria-label="Upload a medical report file. Click or drag and drop."
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
        className={`
          relative w-full border-2 border-dashed rounded-2xl p-8 sm:p-12 cursor-pointer
          flex flex-col items-center justify-center gap-4 text-center
          transition-all duration-200 focus-ring
          ${dragOver
            ? 'border-brand bg-brand-light'
            : selectedFile
              ? 'border-state-normal bg-state-normal-bg'
              : 'border-paper-border bg-white hover:border-brand/60 hover:bg-paper-elevated/40'
          }
        `}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.heic,.heif,.webp"
          className="sr-only"
          onChange={handleInputChange}
          aria-hidden="true"
        />

        {isLoading ? (
          <div className="space-y-3 py-4">
            <Loader2 className="w-12 h-12 text-brand animate-spin mx-auto" />
            <h3 className="text-xl font-bold font-heading text-ink">Reading your report…</h3>
            <p className="text-base text-ink-muted">Running OCR and extracting test values safely.</p>
          </div>
        ) : selectedFile ? (
          <div className="space-y-3 py-2">
            <div className="w-16 h-16 rounded-full bg-state-normal-bg border border-state-normal-border flex items-center justify-center mx-auto text-state-normal">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <p className="text-lg font-bold text-ink">{selectedFile.name}</p>
            <p className="text-sm text-ink-muted font-medium">
              {(selectedFile.size / 1024).toFixed(0)} KB · Ready to analyze
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current?.click();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-paper-border bg-white text-sm font-semibold text-ink hover:border-brand focus-ring"
            >
              <RefreshCw className="w-4 h-4 text-brand" />
              <span>Choose different file</span>
            </button>
          </div>
        ) : (
          <>
            <div className="w-16 h-16 rounded-2xl bg-brand-light border border-brand-sage flex items-center justify-center text-brand">
              <FileScan className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <p className="text-xl font-bold font-heading text-ink">{t('actions.uploadFile')}</p>
              <p className="text-base text-ink-muted">
                Drag and drop your file here, or click to browse from device
              </p>
              <p className="text-sm text-ink-subtle pt-1">
                PDF, JPG, PNG, or HEIC up to {MAX_SIZE_MB} MB
              </p>
            </div>
            <div className="pt-2">
              <span className="inline-flex items-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-brand hover:bg-brand-hover text-white text-base font-semibold shadow-sm transition-colors">
                <FileUp className="w-5 h-5" />
                <span>Select Document</span>
              </span>
            </div>
          </>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 p-4 rounded-xl bg-state-urgent-bg text-state-urgent border border-state-urgent-border text-base"
        >
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}
    </div>
  );
};
