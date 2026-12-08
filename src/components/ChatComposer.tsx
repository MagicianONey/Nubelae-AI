import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, KeyboardEvent } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Camera,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Paperclip,
  Plus,
  Presentation,
  Square,
  X,
} from 'lucide-react';
import type { PendingAttachment } from '../types/chat';
import { formatFileSize } from '../utils/fileUpload';

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  attachments: PendingAttachment[];
  onFilesSelected: (files: FileList | File[], source: 'gallery' | 'camera' | 'files') => void;
  onRemoveAttachment: (localId: string) => void;
  uploadError: string | null;
  onDismissUploadError: () => void;
}

function getDocumentIcon(ext: string) {
  if (ext === '.xls' || ext === '.xlsx') {
    return <FileSpreadsheet className="h-4 w-4 text-[#38BDF8]" />;
  }
  if (ext === '.pptx') {
    return <Presentation className="h-4 w-4 text-[#A855F7]" />;
  }
  return <FileText className="h-4 w-4 text-[#8B5CF6]" />;
}

export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  attachments,
  onFilesSelected,
  onRemoveAttachment,
  uploadError,
  onDismissUploadError,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 56), 184);
    el.style.height = `${nextHeight}px`;
  }, [value]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const isUploadingAny = attachments.some(
    (a) => a.status === 'uploading' || a.status === 'processing',
  );
  const readyAttachmentsCount = attachments.filter((a) => a.status === 'ready').length;
  const hasReadyAttachments = readyAttachmentsCount > 0;
  const canSend =
    !isStreaming &&
    !isUploadingAny &&
    (value.trim().length > 0 || hasReadyAttachments);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (canSend) {
      onSend();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  };

  const handleFileInputChange = (
    e: ChangeEvent<HTMLInputElement>,
    source: 'gallery' | 'camera' | 'files',
  ) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files, source);
    }
    e.target.value = '';
  };

  return (
    <form onSubmit={handleSubmit} className="relative w-full">
      {/* Hidden native inputs for Android Gallery, Camera, and Document Picker */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        multiple
        className="hidden"
        onChange={(e) => handleFileInputChange(e, 'gallery')}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFileInputChange(e, 'camera')}
      />
      <input
        ref={filesInputRef}
        type="file"
        accept=".pdf,.txt,.doc,.docx,.xls,.xlsx,.pptx,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        multiple
        className="hidden"
        onChange={(e) => handleFileInputChange(e, 'files')}
      />

      {/* Upload / validation error banner */}
      {uploadError && (
        <div
          role="alert"
          className="mb-2.5 flex items-start justify-between gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/55 px-3.5 py-2.5 text-xs sm:text-[13px] text-rose-100 backdrop-blur-md"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span className="leading-relaxed">{uploadError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissUploadError}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="relative rounded-2xl border border-white/[0.12] bg-[#0B1026]/90 backdrop-blur-xl shadow-[0_8px_32px_rgba(2,4,14,0.65),0_0_28px_rgba(124,58,237,0.12)] focus-within:border-[#38BDF8]/60 focus-within:shadow-[0_8px_34px_rgba(2,4,14,0.72),0_0_32px_rgba(56,189,248,0.22)] transition-all duration-200">
        {/* Pre-send image & document preview strip */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2.5 border-b border-white/[0.07] px-3.5 pt-3.5 pb-3 sm:px-4">
            {attachments.map((att) =>
              att.kind === 'image' ? (
                <div
                  key={att.localId}
                  className={`group relative h-20 w-20 overflow-hidden rounded-xl border bg-[#060A18] ${
                    att.status === 'error'
                      ? 'border-rose-500/60'
                      : 'border-white/[0.14]'
                  }`}
                >
                  {att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover transition-opacity ${
                        att.status === 'uploading' || att.status === 'processing'
                          ? 'opacity-50'
                          : 'opacity-100'
                      }`}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-[#94A3B8]">
                      Image
                    </div>
                  )}

                  {(att.status === 'uploading' || att.status === 'processing') && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 px-1.5 text-center">
                      <span className="font-mono text-[11px] font-medium text-white tabular-nums">
                        {att.status === 'processing' ? 'Checking' : `${att.progress}%`}
                      </span>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/20">
                        <div
                          className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] transition-all duration-150"
                          style={{ width: `${att.progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {att.status === 'error' && (
                    <div
                      title={att.error}
                      className="absolute inset-x-0 bottom-0 bg-rose-950/90 px-1 py-0.5 text-center text-[10px] font-medium text-rose-200 truncate"
                    >
                      Failed
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(att.localId)}
                    className="absolute top-1 right-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white border border-white/20 hover:bg-rose-600 transition-colors"
                    aria-label={`Remove ${att.name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div
                  key={att.localId}
                  className={`relative flex max-w-[230px] items-center gap-2.5 rounded-xl border bg-[#0E1634]/90 py-2 pr-8 pl-2.5 ${
                    att.status === 'error'
                      ? 'border-rose-500/50'
                      : 'border-white/[0.1]'
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#162048] border border-white/[0.08]">
                    {getDocumentIcon(att.extension)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-white" title={att.name}>
                      {att.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#8FA0BF] tabular-nums">
                      <span>{att.extension.replace('.', '').toUpperCase() || 'FILE'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatFileSize(att.size)}</span>
                    </div>
                    {(att.status === 'uploading' || att.status === 'processing') && (
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                          <div
                            className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] transition-all duration-150"
                            style={{ width: `${att.progress}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-[#7DD3FC] tabular-nums">
                          {att.status === 'processing' ? 'Reading' : `${att.progress}%`}
                        </span>
                      </div>
                    )}
                    {att.status === 'error' && (
                      <div className="mt-0.5 truncate text-[11px] text-rose-300" title={att.error}>
                        {att.error || 'Could not process'}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(att.localId)}
                    className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-white/[0.08] hover:text-white transition-colors"
                    aria-label={`Remove ${att.name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ),
            )}
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message Nebulae AI..."
          rows={2}
          aria-label="Message Nebulae AI"
          className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-14 text-[16px] leading-relaxed text-[#F8FAFC] placeholder-[#7887A6] focus:outline-none sm:px-5 sm:pt-4"
        />

        {/* Bottom Action Row: Attachment Button (+) on left, Send/Stop on right */}
        <div className="absolute right-3 bottom-2.5 left-3 flex items-center justify-between gap-2 sm:right-4 sm:bottom-3 sm:left-4">
          <div ref={menuContainerRef} className="relative flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              disabled={isStreaming}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Attach images or files"
              className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-3 transition-all ${
                menuOpen
                  ? 'border-[#38BDF8]/70 bg-[#141E44] text-white shadow-[0_0_20px_rgba(56,189,248,0.28)]'
                  : 'border-white/[0.1] bg-[#101836]/80 text-[#CBD5E1] hover:border-[#8B5CF6]/55 hover:bg-[#151E42] hover:text-white'
              } ${isStreaming ? 'opacity-50 cursor-not-allowed' : 'active:scale-[0.97]'}`}
            >
              <Paperclip className="h-4 w-4 text-[#38BDF8]" />
              <Plus className="h-3.5 w-3.5 text-[#A855F7]" />
            </button>

            <span className="hidden md:inline text-xs text-[#64748B] select-none">
              Enter to send · Shift + Enter for new line
            </span>

            {/* Attachment Menu (Pop-up above button, mobile touch-friendly >=48px rows) */}
            {menuOpen && (
              <div
                role="menu"
                aria-label="Attachment options"
                className="absolute bottom-[54px] left-0 z-40 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/[0.14] bg-[#0B1128]/98 p-1.5 shadow-[0_16px_48px_rgba(2,4,14,0.85),0_0_28px_rgba(124,58,237,0.22)] backdrop-blur-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    galleryInputRef.current?.click();
                  }}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/[0.07] active:bg-white/[0.1] transition-colors"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#161F45] border border-[#8B5CF6]/30">
                    <ImagePlus className="h-4 w-4 text-[#A855F7]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white">Photo Gallery</div>
                    <div className="text-[11px] text-[#8FA0BF]">JPG, PNG, WEBP images</div>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    cameraInputRef.current?.click();
                  }}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/[0.07] active:bg-white/[0.1] transition-colors"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#132245] border border-[#38BDF8]/30">
                    <Camera className="h-4 w-4 text-[#38BDF8]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white">Take Photo</div>
                    <div className="text-[11px] text-[#8FA0BF]">Open phone camera</div>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    filesInputRef.current?.click();
                  }}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/[0.07] active:bg-white/[0.1] transition-colors"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#161E42] border border-[#6366F1]/30">
                    <FileText className="h-4 w-4 text-[#818CF8]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white">Browse Files</div>
                    <div className="text-[11px] text-[#8FA0BF]">PDF, TXT, DOC, XLS, PPTX</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#141C3C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1C2752] active:scale-[0.97] transition-all whitespace-nowrap shrink-0"
              aria-label="Stop generating"
            >
              <Square className="h-3.5 w-3.5 fill-current text-[#38BDF8]" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                canSend
                  ? 'bg-gradient-to-r from-[#7C3AED] via-[#6366F1] to-[#0EA5E9] text-white shadow-[0_0_20px_rgba(124,58,237,0.45)] hover:shadow-[0_0_28px_rgba(56,189,248,0.55)] active:scale-[0.97]'
                  : 'bg-[#111834] text-[#4E5D7D] border border-white/[0.06] cursor-not-allowed'
              }`}
              aria-label="Send message"
            >
              <span>{isUploadingAny ? 'Uploading...' : 'Send'}</span>
              <ArrowUp className="h-4 w-4 stroke-[2.25]" />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
