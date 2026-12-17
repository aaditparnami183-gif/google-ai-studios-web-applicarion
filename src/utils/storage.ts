import type {
  AccessibilitySettings,
  OfflineQuizPack,
  ProgressionState,
  QuizDifficulty,
  QuizQuestion,
} from '../types/play.ts';
import type {
  AnalogyTheme,
  ExplanationLanguage,
  ExplanationLength,
  ExplanationResult,
  ExplanationTone,
  ReadingLevel,
} from './explanation.ts';
import { getUtcDateKey } from './gameLogic.ts';

const PROGRESSION_KEY = 'eli10_progression_v1';
const OFFLINE_QUIZZES_KEY = 'eli10_offline_quizzes_v1';
const A11Y_KEY = 'eli10_accessibility_v1';
const PLAYER_NAME_KEY = 'eli10_player_name_v1';
const HISTORY_KEY = 'eli10_explanation_history_v1';
const THEME_MODE_KEY = 'eli10_theme_mode_v1';

export interface ExplanationHistoryItem {
  id: string;
  topic: string;
  level: ReadingLevel;
  theme: AnalogyTheme;
  tone: ExplanationTone;
  length: ExplanationLength;
  language: ExplanationLanguage;
  result: ExplanationResult;
  createdAt: number;
  isFavorite: boolean;
}

export const DEFAULT_PROGRESSION: ProgressionState = {
  xp: 0,
  dailyGoalTarget: 20,
  dailyQuestionsDate: getUtcDateKey(),
  dailyQuestionsCount: 0,
  streakDays: 0,
  lastActiveDate: '',
  unlockedBadges: [],
  explainedTopics: [],
  topicMastery: {},
  weakSpots: [],
  completedDailyKeys: [],
  dailyBestScores: {},
};

export const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  dyslexiaFont: false,
  highContrast: false,
  textSize: 'normal',
  muted: false,
};

export function loadProgression(): ProgressionState {
  if (typeof window === 'undefined') return DEFAULT_PROGRESSION;
  try {
    const raw = window.localStorage.getItem(PROGRESSION_KEY);
    if (!raw) return DEFAULT_PROGRESSION;
    const parsed = JSON.parse(raw) as Partial<ProgressionState>;
    const today = getUtcDateKey();
    const dailyQuestionsCount =
      parsed.dailyQuestionsDate === today ? (parsed.dailyQuestionsCount ?? 0) : 0;
    return {
      ...DEFAULT_PROGRESSION,
      ...parsed,
      dailyQuestionsDate: today,
      dailyQuestionsCount,
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
      explainedTopics: Array.isArray(parsed.explainedTopics) ? parsed.explainedTopics : [],
      topicMastery: parsed.topicMastery ?? {},
      weakSpots: Array.isArray(parsed.weakSpots) ? parsed.weakSpots : [],
      completedDailyKeys: Array.isArray(parsed.completedDailyKeys) ? parsed.completedDailyKeys : [],
      dailyBestScores: parsed.dailyBestScores ?? {},
    };
  } catch {
    return DEFAULT_PROGRESSION;
  }
}

export function saveProgression(state: ProgressionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESSION_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadHistory(): ExplanationHistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ExplanationHistoryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistoryList(list: ExplanationHistoryItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    // Ignore storage quota errors
  }
}

export function addHistoryEntry(
  existing: ExplanationHistoryItem[],
  entry: Omit<ExplanationHistoryItem, 'id' | 'createdAt' | 'isFavorite'>
): ExplanationHistoryItem[] {
  const prevMatch = existing.find(
    (item) =>
      item.result.topicTitle.toLowerCase() === entry.result.topicTitle.toLowerCase() &&
      item.level === entry.level
  );
  const newItem: ExplanationHistoryItem = {
    ...entry,
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
    isFavorite: prevMatch?.isFavorite ?? false,
  };
  const filtered = existing.filter((item) => item.id !== prevMatch?.id);
  const next = [newItem, ...filtered].slice(0, 40);
  saveHistoryList(next);
  return next;
}

export function loadThemeMode(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_MODE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveThemeMode(mode: 'light' | 'dark'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_MODE_KEY, mode);
  } catch {
    // Ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
}

export function loadOfflineQuizPacks(): OfflineQuizPack[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUIZZES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineQuizPack[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineQuizPack(params: {
  topic: string;
  difficulty: QuizDifficulty;
  questions: QuizQuestion[];
}): OfflineQuizPack[] {
  if (typeof window === 'undefined' || params.questions.length === 0) return [];
  const existing = loadOfflineQuizPacks();
  const normalized = params.topic.trim().toLowerCase();
  const filtered = existing.filter(
    (p) => !(p.topic.trim().toLowerCase() === normalized && p.difficulty === params.difficulty)
  );
  const newPack: OfflineQuizPack = {
    id: `${normalized}-${params.difficulty}-${Date.now()}`,
    topic: params.topic.trim(),
    difficulty: params.difficulty,
    savedAt: Date.now(),
    questions: params.questions,
  };
  const updated = [newPack, ...filtered].slice(0, 15);
  try {
    window.localStorage.setItem(OFFLINE_QUIZZES_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export function loadAccessibilitySettings(): AccessibilitySettings {
  if (typeof window === 'undefined') return DEFAULT_ACCESSIBILITY;
  try {
    const raw = window.localStorage.getItem(A11Y_KEY);
    if (!raw) return DEFAULT_ACCESSIBILITY;
    return { ...DEFAULT_ACCESSIBILITY, ...(JSON.parse(raw) as Partial<AccessibilitySettings>) };
  } catch {
    return DEFAULT_ACCESSIBILITY;
  }
}

export function saveAccessibilitySettings(settings: AccessibilitySettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(A11Y_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function applyAccessibilityClasses(settings: AccessibilitySettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('a11y-dyslexia', settings.dyslexiaFont);
  root.classList.toggle('a11y-contrast', settings.highContrast);
  root.classList.toggle('a11y-text-lg', settings.textSize === 'large');
  root.classList.toggle('a11y-text-xl', settings.textSize === 'xlarge');
}

export function loadPlayerName(): string {
  if (typeof window === 'undefined') return 'Curious Explorer';
  try {
    return window.localStorage.getItem(PLAYER_NAME_KEY) || 'Curious Explorer';
  } catch {
    return 'Curious Explorer';
  }
}

export function savePlayerName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLAYER_NAME_KEY, name.trim() || 'Curious Explorer');
  } catch {
    // Ignore
  }
}
