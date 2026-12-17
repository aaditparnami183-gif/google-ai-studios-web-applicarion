export type QuizDifficulty = 'easy' | 'medium' | 'hard';
export type RapidFireModeDifficulty = 'easy' | 'medium' | 'hard' | 'adaptive' | 'sudden_death';

export interface QuizQuestion {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  difficulty: QuizDifficulty;
}

export type MiniGameMode =
  | 'true_false'
  | 'fill_blank'
  | 'match_pairs'
  | 'odd_one_out'
  | 'guess_topic'
  | 'emoji_riddle'
  | 'analogy_match'
  | 'sequence_sorter';

export interface TrueFalseItem {
  statement: string;
  isTrue: boolean;
  explanation: string;
}

export interface FillBlankItem {
  beforeBlank: string;
  afterBlank: string;
  answer: string;
  choices: string[];
  explanation: string;
}

export interface MatchPairItem {
  id: string;
  term: string;
  meaning: string;
}

export interface OddOneOutItem {
  items: [string, string, string, string];
  oddIndex: number;
  explanation: string;
}

export interface GuessTopicItem {
  targetTopic: string;
  hints: [string, string, string];
  acceptedAnswers: string[];
  funFact: string;
}

export interface EmojiRiddleItem {
  emojis: string;
  answer: string;
  choices: [string, string, string, string];
  explanation: string;
}

export interface AnalogyMatchItem {
  analogy: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface SequenceSorterItem {
  title: string;
  stepsInCorrectOrder: string[];
  explanation: string;
}

export type PlayerLevelName =
  | 'Curious Kid'
  | 'Explorer'
  | 'Brainiac'
  | 'Genius'
  | 'Professor';

export type BadgeId =
  | 'first_spark'
  | 'speed_demon'
  | 'perfect_round'
  | 'seven_day_streak'
  | 'topic_master'
  | 'boss_slayer'
  | 'curious_cat'
  | 'super_learner';

export interface TopicMasteryEntry {
  topic: string;
  xp: number;
  questionsAnswered: number;
  correctCount: number;
  perfectRounds: number;
  lastPracticedAt: number;
  nextReviewAt: number;
  intervalDays: number;
}

export interface WeakSpotQuestion {
  id: string;
  topic: string;
  question: QuizQuestion;
  missedAt: number;
}

export interface OfflineQuizPack {
  id: string;
  topic: string;
  difficulty: QuizDifficulty;
  savedAt: number;
  questions: QuizQuestion[];
}

export interface ProgressionState {
  xp: number;
  dailyGoalTarget: number;
  dailyQuestionsDate: string;
  dailyQuestionsCount: number;
  streakDays: number;
  lastActiveDate: string;
  unlockedBadges: BadgeId[];
  explainedTopics: string[];
  topicMastery: Record<string, TopicMasteryEntry>;
  weakSpots: WeakSpotQuestion[];
  completedDailyKeys: string[];
  dailyBestScores: Record<string, number>;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  topic: string;
  mode: string;
  score: number;
  accuracy: number;
  createdAt: number;
}

export interface FriendChallenge {
  id: string;
  creatorName: string;
  topic: string;
  scoreToBeat: number;
  difficulty: QuizDifficulty;
  questions: QuizQuestion[];
  createdAt: number;
}

export interface ConceptMapData {
  centerTopic: string;
  nodes: Array<{
    id: string;
    label: string;
    summary: string;
    group: 'core' | 'cause' | 'effect' | 'example';
  }>;
  edges: Array<{
    from: string;
    to: string;
    relation: string;
  }>;
}

export interface MythFactCard {
  myth: string;
  isTrue: boolean;
  truth: string;
  explanation: string;
}

export interface WorksheetData {
  title: string;
  gradeLevel: string;
  intro: string;
  sections: Array<{
    heading: string;
    questions: Array<{
      prompt: string;
      type: 'mcq' | 'fill' | 'short';
      options: string[];
      answer: string;
    }>;
  }>;
}

export interface AccessibilitySettings {
  dyslexiaFont: boolean;
  highContrast: boolean;
  textSize: 'normal' | 'large' | 'xlarge';
  muted: boolean;
}
