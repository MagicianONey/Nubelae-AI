import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  CloudSun,
  FileText,
  Globe,
  Menu,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getSuggestionsForSeed } from '../types/chat';
import type { SuggestionCategoryId } from '../types/chat';
import { NebulaeLogo } from './NebulaeLogo';

interface HomePageProps {
  onOpenChat: (initialPrompt?: string) => void;
  suggestionSeed: number;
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

export function HomePage({ onOpenChat, suggestionSeed }: HomePageProps) {
  const [heroPrompt, setHeroPrompt] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const previewSuggestions = getSuggestionsForSeed(suggestionSeed).slice(0, 6);

  const handleHeroSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = heroPrompt.trim();
    onOpenChat(trimmed || undefined);
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-gradient-to-b from-[#04060E] via-[#060A18] to-[#080D20] text-[#F1F5FF]">
      {/* Atmospheric cosmic nebula glow backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="nebula-orb absolute -top-36 -left-24 h-[460px] w-[460px] rounded-full bg-[#7C3AED]/18 blur-[120px]" />
        <div className="nebula-orb absolute top-1/4 -right-28 h-[440px] w-[440px] rounded-full bg-[#0EA5E9]/14 blur-[130px] [animation-delay:-5s]" />
        <div className="absolute bottom-0 left-1/3 h-[320px] w-[560px] rounded-full bg-[#4F46E5]/10 blur-[140px]" />
      </div>

      {/* Top Navigation Bar (3-zone contract) */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#050814]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-lg"
          >
            <NebulaeLogo size={32} />
            <span className="font-display text-lg font-semibold tracking-tight text-white">
              Nebulae AI
            </span>
          </a>

          {/* Zone 2: Concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A5B4D4]">
            <a
              href="#capabilities"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('capabilities');
              }}
              className="whitespace-nowrap shrink-0 hover:text-white underline-offset-4 hover:underline transition-colors"
            >
              Capabilities
            </a>
            <a
              href="#privacy"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('privacy');
              }}
              className="whitespace-nowrap shrink-0 hover:text-white underline-offset-4 hover:underline transition-colors"
            >
              Privacy
            </a>
            <a
              href="#about"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('about');
              }}
              className="whitespace-nowrap shrink-0 hover:text-white underline-offset-4 hover:underline transition-colors"
            >
              About
            </a>
            <a
              href="/chat"
              onClick={(e) => {
                e.preventDefault();
                onOpenChat();
              }}
              className="whitespace-nowrap shrink-0 hover:text-white underline-offset-4 hover:underline transition-colors"
            >
              Assistant
            </a>
          </nav>

          {/* Zone 3: Single primary action + mobile drawer button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenChat()}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#6366F1] to-[#0EA5E9] px-4 py-2 text-sm font-semibold text-white shadow-[0_0_20px_rgba(124,58,237,0.38)] hover:shadow-[0_0_28px_rgba(56,189,248,0.5)] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <span>Open Assistant</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white transition-colors"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation panel */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-white/[0.07] bg-[#060A18]/95 px-4 py-3 space-y-1"
          >
            <button
              type="button"
              onClick={() => scrollToSection('capabilities')}
              className="flex min-h-[44px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('privacy')}
              className="flex min-h-[44px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="flex min-h-[44px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white"
            >
              About
            </button>
          </nav>
        )}
      </header>

      <main className="relative z-10">
        {/* Hero Section */}
        <section className="mx-auto max-w-5xl px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-24">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center text-center"
          >
            <div className="relative mb-6 flex items-center justify-center">
              <div
                className="absolute h-28 w-28 rounded-full bg-gradient-to-tr from-[#7C3AED]/40 to-[#38BDF8]/30 blur-2xl"
                aria-hidden="true"
              />
              <NebulaeLogo size={80} animated />
            </div>

            <h1 className="max-w-3xl font-display text-[clamp(2.15rem,4.5vw,3.65rem)] font-semibold leading-[1.12] tracking-tight text-white text-balance">
              Your personal AI assistant for everyday clarity.
            </h1>

            <p className="mt-4 max-w-2xl text-[15.5px] sm:text-lg leading-relaxed text-[#94A3B8]">
              Check live weather, follow world news and sports, analyze photos and documents, learn faster, and organize your day from any phone or desktop.
            </p>

            {/* Quick-ask interactive prompt bar launching directly into the live chatbot */}
            <form
              onSubmit={handleHeroSubmit}
              className="mt-8 w-full max-w-2xl"
            >
              <div className="flex flex-col gap-2.5 rounded-2xl border border-white/[0.12] bg-[#0B1026]/90 p-2 shadow-[0_12px_40px_rgba(2,4,14,0.7),0_0_32px_rgba(124,58,237,0.14)] focus-within:border-[#38BDF8]/60 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={heroPrompt}
                  onChange={(e) => setHeroPrompt(e.target.value)}
                  placeholder="Ask Nebulae AI anything..."
                  aria-label="Ask Nebulae AI anything"
                  className="min-h-[48px] flex-1 bg-transparent px-3.5 text-[16px] text-white placeholder-[#7887A6] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#6366F1] to-[#0EA5E9] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(124,58,237,0.42)] hover:shadow-[0_0_28px_rgba(56,189,248,0.55)] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                >
                  <span>{heroPrompt.trim() ? 'Ask Nebulae AI' : 'Start Chatting'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>

            {/* Quick-try category suggestion cards */}
            <div className="mt-8 grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {previewSuggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenChat(item.prompt)}
                  className="group flex min-h-[82px] flex-col items-start justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#0A1024]/80 p-4 text-left hover:border-[#38BDF8]/45 hover:bg-[#0F1733]/95 hover:shadow-[0_0_24px_rgba(56,189,248,0.12)] active:scale-[0.98] transition-all"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {getCategoryIcon(item.categoryId)}
                      <span className="truncate text-xs font-medium text-[#94A3B8] group-hover:text-[#BAE6FD]">
                        {item.categoryLabel}
                      </span>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#64748B] group-hover:text-[#38BDF8] transition-colors" />
                  </div>
                  <span className="font-display text-[14.5px] font-medium leading-snug text-[#F1F5FF] group-hover:text-white">
                    {item.prompt}
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        </section>

        {/* Capabilities Bento Section */}
        <section
          id="capabilities"
          className="mx-auto max-w-6xl border-t border-white/[0.07] px-4 py-16 sm:px-6 sm:py-20"
        >
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl text-balance">
              Built for real questions, files, and daily life.
            </h2>
            <p className="mt-3 text-[15.5px] leading-relaxed text-[#94A3B8]">
              Everything runs directly on Nebulae AI without requiring visitors to install apps or open external developer tools.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0A1024]/75 p-6 lg:col-span-2">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#7DD3FC]">
                <CloudSun className="h-4 w-4" aria-hidden="true" />
                <span>01. Live Weather, News & Sports</span>
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold text-white">
                Real-time conditions and current world updates
              </h3>
              <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-[#94A3B8]">
                Ask about today’s weather, rain probability, or a 7-day forecast for any city worldwide using live meteorological data, or catch up on world headlines and football news.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0A1024]/75 p-6">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#C084FC]">
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>02. Android & Mobile Ready</span>
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold text-white">
                Designed for thumbs and small screens
              </h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-[#94A3B8]">
                Native photo gallery, camera capture, and Android file picker integration with large touch targets and keyboard-safe layout.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0A1024]/75 p-6">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#818CF8]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>03. Learning & Creativity</span>
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold text-white">
                Clear explanations and everyday planning
              </h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-[#94A3B8]">
                Work through math problems, explore science topics, draft birthday messages, brainstorm stories, or organize daily tasks.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0A1024]/75 p-6 lg:col-span-2">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#38BDF8]">
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>04. Images, Camera & Document Reading</span>
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold text-white">
                Upload photos, PDFs, Word, Excel, and PowerPoint files
              </h3>
              <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-[#94A3B8]">
                Attach JPG, PNG, or WEBP images alongside PDF, TXT, DOC, DOCX, XLS, XLSX, and PPTX documents. Preview or remove files before sending, and ask detailed questions about their content.
              </p>
            </div>
          </div>
        </section>

        {/* Privacy & About Section */}
        <section
          id="privacy"
          className="mx-auto max-w-6xl border-t border-white/[0.07] px-4 py-16 sm:px-6 sm:py-20"
        >
          <div id="about" className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-[#7DD3FC]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Private & Independent</span>
              </div>
              <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl text-balance">
                Built as a standalone website for every visitor.
              </h2>
              <p className="mt-3 text-[15.5px] leading-relaxed text-[#94A3B8]">
                Nebulae AI runs on its own dedicated web server. Visitors only interact with the Nebulae AI website—no external studio accounts or API keys are ever exposed in the browser.
              </p>
            </div>

            <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0A1024]/75 p-6">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Private file processing
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#94A3B8]">
                  Uploaded images and documents are validated by type and size, processed privately in server memory, and never published to public URLs.
                </p>
              </div>
              <div className="border-t border-white/[0.07] pt-4">
                <h3 className="font-display text-base font-semibold text-white">
                  Local browser conversation history
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#94A3B8]">
                  Your recent chats stay stored locally in your own browser so you can revisit or delete conversations anytime.
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onOpenChat()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#8B5CF6]/45 bg-[#11193B] px-4 py-2 text-sm font-semibold text-white hover:border-[#38BDF8]/65 hover:bg-[#17224E] transition-all"
                >
                  <span>Start a conversation</span>
                  <ArrowRight className="h-4 w-4 text-[#38BDF8]" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-white/[0.07] bg-[#04060E]/90">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2.5">
            <NebulaeLogo size={26} />
            <span className="font-display text-sm font-semibold text-white">Nebulae AI</span>
            <span className="text-xs text-[#64748B]" aria-hidden="true">·</span>
            <span className="text-xs text-[#7C8BA6]">© {new Date().getFullYear()} Nebulae AI</span>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#94A3B8]">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors"
            >
              Home
            </a>
            <a
              href="#capabilities"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('capabilities');
              }}
              className="hover:text-white transition-colors"
            >
              Capabilities
            </a>
            <a
              href="#privacy"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('privacy');
              }}
              className="hover:text-white transition-colors"
            >
              Privacy
            </a>
            <a
              href="/chat"
              onClick={(e) => {
                e.preventDefault();
                onOpenChat();
              }}
              className="text-[#7DD3FC] hover:text-white transition-colors"
            >
              Open Assistant
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
