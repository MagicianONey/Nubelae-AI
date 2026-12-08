export type AttachmentKind = 'image' | 'document';

export type AttachmentUploadStatus = 'uploading' | 'processing' | 'ready' | 'error';

export interface PendingAttachment {
  localId: string;
  serverId?: string;
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  previewUrl?: string;
  progress: number;
  status: AttachmentUploadStatus;
  error?: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: ChatAttachment[];
  createdAt: number;
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
}

export const WELCOME_MESSAGE = "Hello! I'm Nebulae AI. How can I help you today?";

export type SuggestionCategoryId =
  | 'weather'
  | 'knowledge'
  | 'sports'
  | 'education'
  | 'creativity'
  | 'assistance';

export interface SuggestionCategory {
  id: SuggestionCategoryId;
  label: string;
  prompts: string[];
}

export interface PromptSuggestion {
  id: string;
  categoryId: SuggestionCategoryId;
  categoryLabel: string;
  prompt: string;
}

export const SUGGESTION_CATEGORIES: SuggestionCategory[] = [
  {
    id: 'weather',
    label: 'Weather',
    prompts: [
      "What's the weather like today?",
      'Will it rain today?',
      "What's the weather forecast for this week?",
    ],
  },
  {
    id: 'knowledge',
    label: 'General Knowledge',
    prompts: [
      'Tell me something interesting.',
      'Explain how black holes work.',
      'What are the latest world news headlines?',
    ],
  },
  {
    id: 'sports',
    label: 'Sports',
    prompts: [
      'What happened in football today?',
      'Give me the latest football news.',
      "What are today's biggest sports stories?",
    ],
  },
  {
    id: 'education',
    label: 'Education',
    prompts: [
      'Help me solve a maths problem.',
      'Explain a science topic.',
      'Summarize this document.',
    ],
  },
  {
    id: 'creativity',
    label: 'Creativity',
    prompts: [
      'Give me a creative story idea.',
      'Write a birthday message.',
      'Suggest something fun to do.',
    ],
  },
  {
    id: 'assistance',
    label: 'Everyday Assistance',
    prompts: [
      'Help me plan my day.',
      'Give me a healthy lunch idea.',
      'Help me organize my tasks.',
    ],
  },
];

export function getSuggestionsForSeed(seed: number): PromptSuggestion[] {
  const count = SUGGESTION_CATEGORIES.length;
  const shift = ((seed % count) + count) % count;

  // Rotate both category order and the selected question inside each category
  const ordered = [
    ...SUGGESTION_CATEGORIES.slice(shift),
    ...SUGGESTION_CATEGORIES.slice(0, shift),
  ];

  return ordered.map((cat, idx) => {
    const promptIndex = (seed + idx) % cat.prompts.length;
    return {
      id: `${cat.id}-${seed}-${promptIndex}`,
      categoryId: cat.id,
      categoryLabel: cat.label,
      prompt: cat.prompts[promptIndex],
    };
  });
}
