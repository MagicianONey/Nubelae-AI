import { Home, MessageSquare, Plus, Trash2, X } from 'lucide-react';
import type { Conversation } from '../types/chat';
import { NebulaeLogo } from './NebulaeLogo';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string;
  isOpen: boolean;
  onClose: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onNewChat: () => void;
  onGoHome: () => void;
}

function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function Sidebar({
  conversations,
  activeId,
  isOpen,
  onClose,
  onSelectConversation,
  onDeleteConversation,
  onNewChat,
  onGoHome,
}: SidebarProps) {
  const savedChats = conversations.filter((c) => c.messages.length > 0);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#060916]/95 backdrop-blur-xl border-r border-white/[0.08]">
      {/* Brand header inside drawer/sidebar */}
      <div className="flex h-14 items-center justify-between px-4 border-b border-white/[0.06] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <NebulaeLogo size={30} />
          <span className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap">
            Nebulae AI
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#94A3B8] hover:bg-white/[0.06] hover:text-white transition-colors"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary New Chat action */}
      <div className="p-3.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onClose();
          }}
          className="group relative flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(124,58,237,0.32)] hover:shadow-[0_0_26px_rgba(56,189,248,0.45)] active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Saved conversations list */}
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        <div className="px-2 pb-2 pt-1 text-xs font-medium text-[#64748B]">
          Recent Conversations
        </div>

        {savedChats.length === 0 ? (
          <div className="rounded-xl border border-white/[0.05] bg-[#0A0F24]/60 px-3.5 py-4 text-xs leading-relaxed text-[#7C8BA6]">
            Your conversations appear here once you send a message.
          </div>
        ) : (
          <ul className="space-y-1">
            {savedChats.map((conv) => {
              const isActive = conv.id === activeId;
              return (
                <li key={conv.id} className="group relative flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onClose();
                    }}
                    className={`flex w-full min-h-[46px] items-center gap-2.5 rounded-xl px-3 py-2 pr-10 text-left transition-colors ${
                      isActive
                        ? 'bg-[#121A3A] text-white border border-[#7C3AED]/40 shadow-[0_0_16px_rgba(124,58,237,0.14)]'
                        : 'text-[#B6C2DC] hover:bg-white/[0.05] hover:text-white border border-transparent'
                    }`}
                  >
                    <MessageSquare
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#38BDF8]' : 'text-[#64748B]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-medium">
                        {conv.title}
                      </div>
                      <div className="text-[11px] text-[#64748B] tabular-nums">
                        {formatRelativeTime(conv.updatedAt)}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConversation(conv.id);
                    }}
                    className="absolute right-1.5 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] opacity-80 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 hover:bg-white/[0.08] hover:text-rose-400 transition-all"
                    aria-label={`Delete conversation ${conv.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer link back to Nebulae AI Homepage */}
      <div className="border-t border-white/[0.07] p-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            onGoHome();
            onClose();
          }}
          className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#A5B4D4] hover:bg-white/[0.06] hover:text-white transition-colors"
        >
          <Home className="h-4 w-4 text-[#38BDF8]" />
          <span>Nebulae AI Home</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out overflow-hidden ${
          isOpen ? 'w-[272px]' : 'w-0'
        }`}
        aria-hidden={!isOpen}
      >
        <div className="h-full w-[272px]">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-200 ${
          isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!isOpen}
      >
        <div
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        />
        <aside
          className={`relative h-full w-[288px] max-w-[84vw] transition-transform duration-200 ease-out ${
            isOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {sidebarContent}
        </aside>
      </div>
    </>
  );
}
