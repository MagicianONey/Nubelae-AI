import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  CloudSun,
  Globe,
  Home,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import {
  WELCOME_MESSAGE,
  getSuggestionsForSeed,
} from './types/chat';
import type {
  ChatAttachment,
  ChatMessage,
  Conversation,
  PendingAttachment,
  SuggestionCategoryId,
} from './types/chat';
import {
  MAX_ATTACHMENTS_PER_MESSAGE,
  createThumbnailDataUrl,
  getFileExtension,
  normalizeCameraPhoto,
  uploadSingleFileWithProgress,
  validateClientFile,
} from './utils/fileUpload';
import { NebulaeLogo } from './components/NebulaeLogo';
import { HomePage } from './components/HomePage';
import { Sidebar } from './components/Sidebar';
import { MessageList } from './components/MessageList';
import { ChatComposer } from './components/ChatComposer';

const STORAGE_KEY = 'nebulae_ai_conversations_v1';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createEmptyConversation(): Conversation {
  return {
    id: createId(),
    title: 'New Chat',
    messages: [],
    updatedAt: Date.now(),
  };
}

function loadStoredConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Conversation[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c) => c && typeof c.id === 'string' && Array.isArray(c.messages) && c.messages.length > 0,
    );
  } catch {
    return [];
  }
}

function deriveTitle(text: string, attachments?: ChatAttachment[]): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length > 0) {
    return cleaned.length <= 42 ? cleaned : `${cleaned.slice(0, 42).trimEnd()}...`;
  }
  if (attachments && attachments.length > 0) {
    const first = attachments[0].name;
    return first.length <= 42 ? first : `${first.slice(0, 42).trimEnd()}...`;
  }
  return 'New Chat';
}

function getCategoryIcon(categoryId: SuggestionCategoryId) {
  switch (categoryId) {
    case 'weather':
      return <CloudSun className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />;
    case 'knowledge':
      return <Globe className="h-4 w-4 text-[#818CF8]" aria-hidden="true" />;
    case 'sports':
      return <Trophy className="h-4 w-4 text-[#A855F7]" aria-hidden="true" />;
    case 'education':
      return <BookOpen className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />;
    case 'creativity':
      return <Sparkles className="h-4 w-4 text-[#C084FC]" aria-hidden="true" />;
    case 'assistance':
      return <CalendarCheck className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />;
  }
}

export default function App() {
  const [view, setView] = useState<'home' | 'chat'>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/chat')) {
      return 'chat';
    }
    return 'home';
  });

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const stored = loadStoredConversations();
    const fresh = createEmptyConversation();
    return [fresh, ...stored];
  });

  const [activeId, setActiveId] = useState<string>(() => conversations[0]?.id ?? '');
  const [input, setInput] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [suggestionSeed, setSuggestionSeed] = useState<number>(() =>
    Math.floor(Math.random() * 6),
  );
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return false;
  });

  useEffect(() => {
    const handlePopState = () => {
      setView(window.location.pathname.startsWith('/chat') ? 'chat' : 'home');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? conversations[0],
    [conversations, activeId],
  );

  useEffect(() => {
    try {
      const toPersist = conversations.filter((c) => c.messages.length > 0).slice(0, 30);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
    } catch {
      // Ignore storage quota errors
    }
  }, [conversations]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    scrollToBottom(isStreaming ? 'auto' : 'smooth');
  }, [
    activeConversation?.messages.length,
    activeConversation?.messages[activeConversation.messages.length - 1]?.content,
    isStreaming,
    scrollToBottom,
  ]);

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[], source: 'gallery' | 'camera' | 'files') => {
      setUploadError(null);
      const rawFiles = Array.from(fileList);
      if (rawFiles.length === 0) return;

      const availableSlots = MAX_ATTACHMENTS_PER_MESSAGE - pendingAttachments.length;
      if (availableSlots <= 0) {
        setUploadError(`You can attach up to ${MAX_ATTACHMENTS_PER_MESSAGE} files per message.`);
        return;
      }

      const filesToProcess = rawFiles.slice(0, availableSlots);
      if (rawFiles.length > availableSlots) {
        setUploadError(
          `Only ${availableSlots} more file(s) could be added (maximum ${MAX_ATTACHMENTS_PER_MESSAGE} per message).`,
        );
      }

      for (const rawFile of filesToProcess) {
        let file = rawFile;
        if (source === 'camera' && rawFile.type.startsWith('image/')) {
          file = await normalizeCameraPhoto(rawFile);
        }

        const validation = validateClientFile(file, source);
        if (!validation.valid) {
          setUploadError(validation.error);
          continue;
        }

        const localId = createId();
        let previewUrl: string | undefined;
        if (validation.kind === 'image') {
          previewUrl = await createThumbnailDataUrl(file);
        }

        const initialItem: PendingAttachment = {
          localId,
          name: file.name,
          extension: validation.extension || getFileExtension(file.name),
          mimeType: file.type,
          size: file.size,
          kind: validation.kind,
          previewUrl,
          progress: 0,
          status: 'uploading',
        };

        setPendingAttachments((prev) => [...prev, initialItem]);

        try {
          const uploaded = await uploadSingleFileWithProgress(file, (percent, stage) => {
            setPendingAttachments((prev) =>
              prev.map((item) =>
                item.localId === localId
                  ? { ...item, progress: percent, status: stage }
                  : item,
              ),
            );
          });

          setPendingAttachments((prev) =>
            prev.map((item) =>
              item.localId === localId
                ? {
                    ...item,
                    serverId: uploaded.id,
                    name: uploaded.name,
                    extension: uploaded.extension,
                    mimeType: uploaded.mimeType,
                    size: uploaded.size,
                    progress: 100,
                    status: 'ready',
                  }
                : item,
            ),
          );
        } catch (err) {
          const message =
            err instanceof Error && err.message
              ? err.message
              : `Could not upload "${file.name}".`;
          setUploadError(message);
          setPendingAttachments((prev) =>
            prev.map((item) =>
              item.localId === localId
                ? {
                    ...item,
                    status: 'error',
                    error: message,
                  }
                : item,
            ),
          );
        }
      }
    },
    [pendingAttachments.length],
  );

  const handleRemoveAttachment = useCallback((localId: string) => {
    setPendingAttachments((prev) => prev.filter((item) => item.localId !== localId));
    setUploadError(null);
  }, []);

  const handleStopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  const handleNewChat = useCallback(() => {
    handleStopStreaming();
    setInput('');
    setPendingAttachments([]);
    setUploadError(null);
    setSuggestionSeed((prev) => prev + 1);

    setConversations((prev) => {
      const existingEmpty = prev.find((c) => c.messages.length === 0);
      if (existingEmpty) {
        setActiveId(existingEmpty.id);
        return prev;
      }
      const fresh = createEmptyConversation();
      setActiveId(fresh.id);
      return [fresh, ...prev];
    });
  }, [handleStopStreaming]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      if (id === activeId) return;
      handleStopStreaming();
      setPendingAttachments([]);
      setUploadError(null);
      setActiveId(id);
    },
    [activeId, handleStopStreaming],
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === activeId) {
        handleStopStreaming();
      }
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        if (remaining.length === 0) {
          const fresh = createEmptyConversation();
          setActiveId(fresh.id);
          return [fresh];
        }
        if (id === activeId) {
          setActiveId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeId, handleStopStreaming],
  );

  const sendMessage = useCallback(
    async (rawText: string, overrideAttachments?: ChatAttachment[]) => {
      const text = rawText.trim();
      const readyAttachments: ChatAttachment[] =
        overrideAttachments ??
        pendingAttachments
          .filter((a) => a.status === 'ready' && a.serverId)
          .map((a) => ({
            id: a.serverId!,
            name: a.name,
            extension: a.extension,
            mimeType: a.mimeType,
            size: a.size,
            kind: a.kind,
            previewUrl: a.previewUrl,
          }));

      const stillUploading = pendingAttachments.some(
        (a) => a.status === 'uploading' || a.status === 'processing',
      );
      if (stillUploading) return;

      if ((!text && readyAttachments.length === 0) || isStreaming || !activeConversation) {
        return;
      }

      const targetConvId = activeConversation.id;
      const userMessage: ChatMessage = {
        id: createId(),
        role: 'user',
        content: text,
        attachments: readyAttachments.length > 0 ? readyAttachments : undefined,
        createdAt: Date.now(),
      };
      const assistantMessageId = createId();
      const assistantPlaceholder: ChatMessage = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      const historyForApi = [
        ...activeConversation.messages.filter((m) => !m.isError),
        userMessage,
      ].map((m) => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments?.map((att) => ({
          id: att.id,
          name: att.name,
        })),
      }));

      setInput('');
      if (!overrideAttachments) {
        setPendingAttachments([]);
      }
      setUploadError(null);
      setIsStreaming(true);

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== targetConvId) return conv;
          const isFirst = conv.messages.length === 0;
          return {
            ...conv,
            title: isFirst ? deriveTitle(text, readyAttachments) : conv.title,
            updatedAt: Date.now(),
            messages: [...conv.messages, userMessage, assistantPlaceholder],
          };
        }),
      );

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const updateAssistantMessage = (updater: (msg: ChatMessage) => ChatMessage) => {
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== targetConvId) return conv;
            return {
              ...conv,
              updatedAt: Date.now(),
              messages: conv.messages.map((m) =>
                m.id === assistantMessageId ? updater(m) : m,
              ),
            };
          }),
        );
      };

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: historyForApi }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errorText = 'Unable to reach Nebulae AI right now. Please try again.';
          try {
            const errJson = (await response.json()) as { error?: string };
            if (errJson.error) errorText = errJson.error;
          } catch {
            // Use default message
          }
          updateAssistantMessage((m) => ({
            ...m,
            content: errorText,
            isError: true,
          }));
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error('Streaming response body unavailable.');
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const event of events) {
            const lines = event.split('\n');
            for (const line of lines) {
              if (!line.startsWith('data: ')) continue;
              const payloadStr = line.slice(6).trim();
              if (!payloadStr) continue;

              const payload = JSON.parse(payloadStr) as {
                text?: string;
                error?: string;
                done?: boolean;
              };

              if (payload.error) {
                updateAssistantMessage((m) => ({
                  ...m,
                  content: payload.error || 'Response interrupted.',
                  isError: true,
                }));
                return;
              }

              if (payload.text) {
                updateAssistantMessage((m) => ({
                  ...m,
                  content: m.content + payload.text,
                }));
              }
            }
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          updateAssistantMessage((m) =>
            m.content.trim().length > 0
              ? m
              : {
                  ...m,
                  content: 'Generation stopped.',
                },
          );
        } else {
          updateAssistantMessage((m) => ({
            ...m,
            content:
              err instanceof Error && err.message
                ? err.message
                : 'Connection error. Please check your network and try again.',
            isError: true,
          }));
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [activeConversation, isStreaming, pendingAttachments],
  );

  const handleRetry = useCallback(() => {
    if (!activeConversation || isStreaming) return;
    const msgs = activeConversation.messages;
    const lastUser = [...msgs].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;

    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== activeConversation.id) return conv;
        let idx = -1;
        for (let i = conv.messages.length - 1; i >= 0; i--) {
          if (conv.messages[i].id === lastUser.id) {
            idx = i;
            break;
          }
        }
        return {
          ...conv,
          messages: idx >= 0 ? conv.messages.slice(0, idx) : conv.messages,
        };
      }),
    );

    setTimeout(() => {
      void sendMessage(lastUser.content, lastUser.attachments ?? []);
    }, 0);
  }, [activeConversation, isStreaming, sendMessage]);

  const hasMessages = (activeConversation?.messages.length ?? 0) > 0;
  const visibleSuggestions = useMemo(
    () => getSuggestionsForSeed(suggestionSeed),
    [suggestionSeed],
  );

  const handleGoHome = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState(null, '', '/');
    }
    setView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenChat = useCallback(
    (initialPrompt?: string) => {
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/chat')) {
        window.history.pushState(null, '', '/chat');
      }
      setView('chat');

      if (initialPrompt && initialPrompt.trim().length > 0) {
        const promptText = initialPrompt.trim();
        if (activeConversation && activeConversation.messages.length > 0) {
          handleStopStreaming();
          const fresh = createEmptyConversation();
          const userMsg: ChatMessage = {
            id: createId(),
            role: 'user',
            content: promptText,
            createdAt: Date.now(),
          };
          const assistantId = createId();
          const assistantMsg: ChatMessage = {
            id: assistantId,
            role: 'assistant',
            content: '',
            createdAt: Date.now(),
          };
          fresh.title = deriveTitle(promptText);
          fresh.messages = [userMsg, assistantMsg];

          setConversations((prev) => [fresh, ...prev]);
          setActiveId(fresh.id);

          // Stream response for the newly created conversation
          void (async () => {
            setIsStreaming(true);
            const controller = new AbortController();
            abortControllerRef.current = controller;
            try {
              const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  messages: [{ role: 'user', content: promptText }],
                }),
                signal: controller.signal,
              });
              if (!res.ok) {
                let errText = 'Unable to reach Nebulae AI right now. Please try again.';
                try {
                  const errJson = (await res.json()) as { error?: string };
                  if (errJson.error) errText = errJson.error;
                } catch {
                  // Ignore
                }
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === fresh.id
                      ? {
                          ...c,
                          messages: c.messages.map((m) =>
                            m.id === assistantId ? { ...m, content: errText, isError: true } : m,
                          ),
                        }
                      : c,
                  ),
                );
                return;
              }
              const reader = res.body?.getReader();
              if (!reader) return;
              const decoder = new TextDecoder();
              let buffer = '';
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const events = buffer.split('\n\n');
                buffer = events.pop() ?? '';
                for (const event of events) {
                  for (const line of event.split('\n')) {
                    if (!line.startsWith('data: ')) continue;
                    const raw = line.slice(6).trim();
                    if (!raw) continue;
                    const payload = JSON.parse(raw) as { text?: string; error?: string };
                    if (payload.error) {
                      setConversations((prev) =>
                        prev.map((c) =>
                          c.id === fresh.id
                            ? {
                                ...c,
                                messages: c.messages.map((m) =>
                                  m.id === assistantId
                                    ? { ...m, content: payload.error || 'Response interrupted.', isError: true }
                                    : m,
                                ),
                              }
                            : c,
                        ),
                      );
                      return;
                    }
                    if (payload.text) {
                      setConversations((prev) =>
                        prev.map((c) =>
                          c.id === fresh.id
                            ? {
                                ...c,
                                messages: c.messages.map((m) =>
                                  m.id === assistantId
                                    ? { ...m, content: m.content + payload.text }
                                    : m,
                                ),
                              }
                            : c,
                        ),
                      );
                    }
                  }
                }
              }
            } catch (err) {
              if (!(err instanceof DOMException && err.name === 'AbortError')) {
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === fresh.id
                      ? {
                          ...c,
                          messages: c.messages.map((m) =>
                            m.id === assistantId
                              ? { ...m, content: 'Connection error. Please try again.', isError: true }
                              : m,
                          ),
                        }
                      : c,
                  ),
                );
              }
            } finally {
              if (abortControllerRef.current === controller) {
                abortControllerRef.current = null;
              }
              setIsStreaming(false);
            }
          })();
        } else {
          setTimeout(() => {
            void sendMessage(promptText);
          }, 0);
        }
      }
    },
    [activeConversation, handleStopStreaming, sendMessage],
  );

  if (view === 'home') {
    return (
      <MotionConfig reducedMotion="user">
        <HomePage onOpenChat={handleOpenChat} suggestionSeed={suggestionSeed} />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex h-dvh w-full overflow-hidden bg-gradient-to-b from-[#04060E] via-[#060A18] to-[#080D20] text-[#F1F5FF]">
        {/* Atmospheric cosmic nebula glow backdrop */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          <div className="nebula-orb absolute -top-36 -left-24 h-[440px] w-[440px] rounded-full bg-[#7C3AED]/18 blur-[120px]" />
          <div className="nebula-orb absolute top-1/4 -right-28 h-[420px] w-[420px] rounded-full bg-[#0EA5E9]/14 blur-[130px] [animation-delay:-5s]" />
          <div className="absolute bottom-0 left-1/3 h-[300px] w-[520px] rounded-full bg-[#4F46E5]/10 blur-[140px]" />
        </div>

        {/* Navigation sidebar / mobile drawer */}
        <Sidebar
          conversations={conversations}
          activeId={activeConversation?.id ?? ''}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onSelectConversation={handleSelectConversation}
          onDeleteConversation={handleDeleteConversation}
          onNewChat={handleNewChat}
          onGoHome={handleGoHome}
        />

        {/* Main Workspace */}
        <div className="relative z-10 flex min-w-0 flex-1 flex-col">
          {/* Compact Top Header (<= 56px height) */}
          <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#050814]/80 px-3 backdrop-blur-xl sm:px-5">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#A5B4D4] hover:bg-white/[0.06] hover:text-white transition-colors shrink-0"
                aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              >
                <Menu className="h-5 w-5 lg:hidden" />
                {sidebarOpen ? (
                  <PanelLeftClose className="hidden h-5 w-5 lg:block" />
                ) : (
                  <PanelLeftOpen className="hidden h-5 w-5 lg:block" />
                )}
              </button>

              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  handleGoHome();
                }}
                className="flex items-center gap-2.5 min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <NebulaeLogo size={30} />
                <span className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap truncate">
                  Nebulae AI
                </span>
              </a>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={handleGoHome}
                className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-[#A5B4D4] hover:bg-white/[0.06] hover:text-white transition-colors whitespace-nowrap"
              >
                <Home className="h-4 w-4" />
                <span>Home</span>
              </button>

              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#8B5CF6]/40 bg-[#0D1430]/90 px-3.5 py-2 text-sm font-medium text-[#E2E8F0] shadow-[0_0_16px_rgba(124,58,237,0.18)] hover:border-[#38BDF8]/60 hover:bg-[#131C42] hover:text-white active:scale-[0.97] transition-all whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4 text-[#38BDF8]" />
                <span>New Chat</span>
              </button>
            </div>
          </header>

          {/* Scrollable Chat Viewport */}
          <main
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto scroll-smooth"
          >
            {!hasMessages ? (
              <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
                <motion.div
                  key={suggestionSeed}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="flex w-full flex-col items-center text-center"
                >
                  <div className="relative mb-5 flex items-center justify-center">
                    <div
                      className="absolute h-24 w-24 rounded-full bg-gradient-to-tr from-[#7C3AED]/35 to-[#38BDF8]/30 blur-2xl"
                      aria-hidden="true"
                    />
                    <NebulaeLogo size={68} animated />
                  </div>

                  <h1 className="max-w-xl font-display text-2xl font-semibold tracking-tight text-white sm:text-4xl text-balance">
                    {WELCOME_MESSAGE}
                  </h1>

                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#94A3B8] sm:text-[15.5px]">
                    Your personal assistant for live weather, world news, sports, learning, creative ideas, everyday planning, and uploaded files.
                  </p>

                  {/* Category Suggestion Cards */}
                  <div className="mt-7 grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {visibleSuggestions.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void sendMessage(item.prompt)}
                        className="group flex min-h-[86px] flex-col items-start justify-between gap-2.5 rounded-2xl border border-white/[0.08] bg-[#0A1024]/80 p-4 text-left hover:border-[#38BDF8]/45 hover:bg-[#0F1733]/95 hover:shadow-[0_0_24px_rgba(56,189,248,0.14)] active:scale-[0.98] transition-all"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {getCategoryIcon(item.categoryId)}
                            <span className="truncate text-xs font-medium text-[#94A3B8] group-hover:text-[#BAE6FD] transition-colors">
                              {item.categoryLabel}
                            </span>
                          </div>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#64748B] opacity-70 group-hover:text-[#38BDF8] group-hover:opacity-100 transition-all" />
                        </div>
                        <span className="font-display text-[14.5px] font-medium leading-snug text-[#F1F5FF] group-hover:text-white">
                          {item.prompt}
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              </div>
            ) : (
              <MessageList
                messages={activeConversation.messages}
                isStreaming={isStreaming}
                onRetry={handleRetry}
              />
            )}
          </main>

          {/* Bottom Chat Composer */}
          <footer className="shrink-0 bg-gradient-to-t from-[#04060E] via-[#04060E]/95 to-transparent px-3 pt-2 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
            <div className="mx-auto w-full max-w-3xl">
              <ChatComposer
                value={input}
                onChange={setInput}
                onSend={() => void sendMessage(input)}
                onStop={handleStopStreaming}
                isStreaming={isStreaming}
                attachments={pendingAttachments}
                onFilesSelected={(files, source) => void handleFilesSelected(files, source)}
                onRemoveAttachment={handleRemoveAttachment}
                uploadError={uploadError}
                onDismissUploadError={() => setUploadError(null)}
              />
            </div>
          </footer>
        </div>
      </div>
    </MotionConfig>
  );
}
