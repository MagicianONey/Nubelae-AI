import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileSpreadsheet,
  FileText,
  Presentation,
  RotateCcw,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { ChatAttachment, ChatMessage } from '../types/chat';
import { formatFileSize } from '../utils/fileUpload';
import { NebulaeLogo } from './NebulaeLogo';
import { MarkdownContent } from './MarkdownContent';

interface MessageListProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  onRetry: () => void;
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

function CopyMessageButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-[#7C8BA6] hover:bg-white/[0.06] hover:text-[#E2E8F0] transition-colors"
      aria-label="Copy response"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[#38BDF8]" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}

function UserAttachments({
  attachments,
  onInspectImage,
}: {
  attachments: ChatAttachment[];
  onInspectImage: (att: ChatAttachment) => void;
}) {
  const images = attachments.filter((a) => a.kind === 'image');
  const docs = attachments.filter((a) => a.kind === 'document');

  return (
    <div className="mb-2 flex flex-col items-end gap-2">
      {images.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2">
          {images.map((img) =>
            img.previewUrl ? (
              <button
                key={img.id}
                type="button"
                onClick={() => onInspectImage(img)}
                className="group relative overflow-hidden rounded-xl border border-white/[0.14] bg-[#090E22] shadow-[0_4px_16px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                aria-label={`View attached image ${img.name}`}
              >
                <img
                  src={img.previewUrl}
                  alt={img.name}
                  referrerPolicy="no-referrer"
                  className="h-32 w-32 sm:h-40 sm:w-40 object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                />
              </button>
            ) : (
              <div
                key={img.id}
                className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0B122B]/90 px-3 py-2 text-xs text-[#CBD5E1]"
              >
                <span>{img.name}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-[#8FA0BF]">{formatFileSize(img.size)}</span>
              </div>
            ),
          )}
        </div>
      )}

      {docs.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className="flex max-w-[260px] items-center gap-2.5 rounded-xl border border-white/[0.12] bg-[#0B122B]/90 px-3 py-2 text-left"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#141D40] border border-white/[0.08]">
                {getDocumentIcon(doc.extension)}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-white" title={doc.name}>
                  {doc.name}
                </div>
                <div className="text-[11px] text-[#8FA0BF] tabular-nums">
                  {doc.extension.replace('.', '').toUpperCase() || 'FILE'} · {formatFileSize(doc.size)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MessageList({ messages, isStreaming, onRetry }: MessageListProps) {
  const [lightboxImage, setLightboxImage] = useState<ChatAttachment | null>(null);

  useEffect(() => {
    if (!lightboxImage) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxImage]);

  return (
    <>
      <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6">
        {messages.map((msg, index) => {
          const isLast = index === messages.length - 1;
          const isThinking = isLast && isStreaming && msg.role === 'assistant' && msg.content.length === 0;

          if (msg.role === 'user') {
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-end"
              >
                <div className="max-w-[88%] sm:max-w-[78%] flex flex-col items-end">
                  {msg.attachments && msg.attachments.length > 0 && (
                    <UserAttachments
                      attachments={msg.attachments}
                      onInspectImage={setLightboxImage}
                    />
                  )}
                  {msg.content.trim().length > 0 && (
                    <div className="rounded-2xl rounded-br-md border border-[#7C3AED]/35 bg-gradient-to-br from-[#1C1642] via-[#151B3E] to-[#0F1B3D] px-4 py-3 text-[15px] sm:text-[15.5px] leading-[1.6] text-[#F8FAFC] shadow-[0_4px_20px_rgba(124,58,237,0.14)] whitespace-pre-wrap break-words">
                      {msg.content}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          }

          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-start gap-3 sm:gap-4"
            >
              <div className="mt-0.5 shrink-0">
                <NebulaeLogo size={32} animated={isLast && isStreaming} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-[#94A3B8]">
                  <span className="font-display text-[13px] font-semibold text-[#E2E8F0]">
                    Nebulae AI
                  </span>
                </div>

                {msg.isError ? (
                  <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-200">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      <div className="space-y-3">
                        <p className="leading-relaxed">{msg.content}</p>
                        <button
                          type="button"
                          onClick={onRetry}
                          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/25 transition-colors"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Try again</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : isThinking ? (
                  <div
                    className="inline-flex items-center gap-2 py-2 text-sm text-[#94A3B8]"
                    aria-live="polite"
                  >
                    <span className="h-2 w-2 rounded-full bg-[#8B5CF6] animate-bounce [animation-delay:-0.24s]" />
                    <span className="h-2 w-2 rounded-full bg-[#6366F1] animate-bounce [animation-delay:-0.12s]" />
                    <span className="h-2 w-2 rounded-full bg-[#38BDF8] animate-bounce" />
                    <span className="sr-only">Nebulae AI is thinking</span>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#0A1024]/75 px-4 py-3.5 sm:px-5 sm:py-4">
                    <MarkdownContent content={msg.content} />
                    {!(isLast && isStreaming) && (
                      <div className="mt-2.5 flex items-center justify-end border-t border-white/[0.05] pt-2">
                        <CopyMessageButton text={msg.content} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Image Preview Lightbox Modal */}
      {lightboxImage && lightboxImage.previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Image preview: ${lightboxImage.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#0B1128]/90 text-white hover:bg-white/15 transition-colors"
            aria-label="Close image preview"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl border border-white/[0.15] bg-[#050814]"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImage.previewUrl}
              alt={lightboxImage.name}
              referrerPolicy="no-referrer"
              className="max-h-[80vh] w-auto object-contain"
            />
            <div className="border-t border-white/[0.08] px-4 py-2.5 text-xs text-[#94A3B8]">
              {lightboxImage.name} · {formatFileSize(lightboxImage.size)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
