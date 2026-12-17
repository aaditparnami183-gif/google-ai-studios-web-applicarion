export type ReadingLevel = '5' | '10' | '15' | 'adult';
export type AnalogyTheme =
  | 'random'
  | 'cricket'
  | 'food'
  | 'video_games'
  | 'superheroes'
  | 'animals'
  | 'bollywood'
  | 'school';
export type ExplanationTone = 'funny' | 'calm' | 'story' | 'rap';
export type ExplanationLength = 'short' | 'medium' | 'detailed';
export type ExplanationLanguage =
  | 'English'
  | 'Hindi'
  | 'Hinglish'
  | 'Tamil'
  | 'Telugu'
  | 'Bengali'
  | 'Marathi'
  | 'Gujarati'
  | 'Kannada'
  | 'Malayalam'
  | 'Punjabi';

export type ExplainMode =
  | 'explain'
  | 'simpler'
  | 'another_analogy'
  | 'story'
  | 'joke';

export interface KeyWordItem {
  term: string;
  definition: string;
}

export interface VisualStep {
  emoji: string;
  label: string;
  detail: string;
}

export interface ExplanationResult {
  status: 'ok' | 'clarify' | 'redirect';
  topicTitle: string;
  oneLineAnswer: string;
  simpleExplanation: string;
  analogy: string;
  realLifeExample: string;
  funFact: string;
  keyWords: KeyWordItem[];
  quickCheckQuestion: string;
  quickCheckHint: string;
  visualFlow: VisualStep[];
  goDeeperTopics: string[];
  clarifyingQuestion: string;
  redirectMessage: string;
  storyOrJokeExtra?: string;
}

export interface ComparisonResult {
  status: 'ok' | 'redirect';
  title: string;
  itemA: string;
  itemB: string;
  oneLineDifference: string;
  simpleComparison: string;
  differences: Array<{
    aspect: string;
    itemAPoint: string;
    itemBPoint: string;
  }>;
  analogy: string;
  whenToUseEach: string;
  quickCheckQuestion: string;
  quickCheckHint: string;
  redirectMessage: string;
}

export interface TeachBackFeedback {
  rating: number;
  whatYouGotRight: string;
  whatToImprove: string;
  encouragement: string;
}

export interface ExplainRequestPayload {
  topic: string;
  level: ReadingLevel;
  theme?: AnalogyTheme;
  tone?: ExplanationTone;
  length?: ExplanationLength;
  language?: ExplanationLanguage;
  mode: ExplainMode;
  previousExplanation?: ExplanationResult | null;
  avoidAnalogies?: string[];
  hasImage?: boolean;
}

export const TEACHER_SYSTEM_INSTRUCTION =
  'You are a friendly, patient teacher who explains complicated topics in simple words with relatable analogies. Use short sentences, avoid jargon, and define any technical term immediately. Stay accurate: simplify but never say something false. Match the chosen level, tone, theme, and language. Never talk down to the user. Refuse harmful or inappropriate content and gently redirect to a safe topic.';

export const EXAMPLE_TOPICS = [
  'Black holes',
  'Photosynthesis',
  'The Internet',
  'Inflation',
  'GST',
  'Vaccines',
] as const;

export const SURPRISE_TOPICS = [
  'Why the sky is blue',
  'How Wi-Fi works',
  'Compound interest',
  'DNA and genes',
  'Northern Lights (Aurora)',
  'How airplanes fly',
  'Artificial Intelligence',
  'Tectonic plates & earthquakes',
  'Why onions make us cry',
  'How noise-canceling headphones work',
  'Stock market basics',
  'How batteries store electricity',
] as const;

export function pickRandomSurpriseTopic(exclude?: string): string {
  const pool = SURPRISE_TOPICS.filter((t) => t.toLowerCase() !== (exclude ?? '').trim().toLowerCase());
  const source = pool.length > 0 ? pool : SURPRISE_TOPICS;
  return source[Math.floor(Math.random() * source.length)];
}

export const LEVEL_OPTIONS: ReadonlyArray<{
  value: ReadingLevel;
  label: string;
  description: string;
}> = [
  {
    value: '5',
    label: "Like I'm 5",
    description: 'Tiny everyday words, gentle pictures, super short sentences',
  },
  {
    value: '10',
    label: "Like I'm 10",
    description: 'Clear 5th-grade words, fun analogies, real-life examples',
  },
  {
    value: '15',
    label: "Like I'm 15",
    description: 'Smarter why-it-works details without dry jargon',
  },
  {
    value: 'adult',
    label: 'Adult beginner',
    description: 'Clear, practical, respectful overview with zero buzzwords',
  },
];

export const THEME_OPTIONS: ReadonlyArray<{ value: AnalogyTheme; label: string }> = [
  { value: 'random', label: 'Random Theme' },
  { value: 'cricket', label: 'Cricket' },
  { value: 'food', label: 'Food' },
  { value: 'video_games', label: 'Video games' },
  { value: 'superheroes', label: 'Superheroes' },
  { value: 'animals', label: 'Animals' },
  { value: 'bollywood', label: 'Bollywood' },
  { value: 'school', label: 'School' },
];

export const TONE_OPTIONS: ReadonlyArray<{ value: ExplanationTone; label: string }> = [
  { value: 'calm', label: 'Calm' },
  { value: 'funny', label: 'Funny' },
  { value: 'story', label: 'Story-style' },
  { value: 'rap', label: 'Rap / Rhyme' },
];

export const LENGTH_OPTIONS: ReadonlyArray<{ value: ExplanationLength; label: string }> = [
  { value: 'short', label: 'Short' },
  { value: 'medium', label: 'Medium' },
  { value: 'detailed', label: 'Detailed' },
];

export const LANGUAGE_OPTIONS: ReadonlyArray<ExplanationLanguage> = [
  'English',
  'Hindi',
  'Hinglish',
  'Tamil',
  'Telugu',
  'Bengali',
  'Marathi',
  'Gujarati',
  'Kannada',
  'Malayalam',
  'Punjabi',
];

export const EXPLANATION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    status: {
      type: 'string',
      enum: ['ok', 'clarify', 'redirect'],
    },
    topicTitle: { type: 'string' },
    oneLineAnswer: { type: 'string' },
    simpleExplanation: { type: 'string' },
    analogy: { type: 'string' },
    realLifeExample: { type: 'string' },
    funFact: { type: 'string' },
    keyWords: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          term: { type: 'string' },
          definition: { type: 'string' },
        },
        required: ['term', 'definition'],
      },
    },
    quickCheckQuestion: { type: 'string' },
    quickCheckHint: { type: 'string' },
    visualFlow: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          emoji: { type: 'string' },
          label: { type: 'string' },
          detail: { type: 'string' },
        },
        required: ['emoji', 'label', 'detail'],
      },
    },
    goDeeperTopics: {
      type: 'array',
      items: { type: 'string' },
    },
    clarifyingQuestion: { type: 'string' },
    redirectMessage: { type: 'string' },
    storyOrJokeExtra: { type: 'string' },
  },
  required: [
    'status',
    'topicTitle',
    'oneLineAnswer',
    'simpleExplanation',
    'analogy',
    'realLifeExample',
    'funFact',
    'keyWords',
    'quickCheckQuestion',
    'quickCheckHint',
    'visualFlow',
    'goDeeperTopics',
    'clarifyingQuestion',
    'redirectMessage',
  ],
};

export const COMPARE_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['ok', 'redirect'] },
    title: { type: 'string' },
    itemA: { type: 'string' },
    itemB: { type: 'string' },
    oneLineDifference: { type: 'string' },
    simpleComparison: { type: 'string' },
    differences: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          aspect: { type: 'string' },
          itemAPoint: { type: 'string' },
          itemBPoint: { type: 'string' },
        },
        required: ['aspect', 'itemAPoint', 'itemBPoint'],
      },
    },
    analogy: { type: 'string' },
    whenToUseEach: { type: 'string' },
    quickCheckQuestion: { type: 'string' },
    quickCheckHint: { type: 'string' },
    redirectMessage: { type: 'string' },
  },
  required: [
    'status',
    'title',
    'itemA',
    'itemB',
    'oneLineDifference',
    'simpleComparison',
    'differences',
    'analogy',
    'whenToUseEach',
    'quickCheckQuestion',
    'quickCheckHint',
    'redirectMessage',
  ],
};

export function validateTopicInput(
  rawTopic: unknown,
  hasImage = false
): {
  valid: boolean;
  topic: string;
  error?: string;
} {
  if (typeof rawTopic !== 'string') {
    if (hasImage) {
      return { valid: true, topic: 'Explain what is shown in this image simply.' };
    }
    return { valid: false, topic: '', error: 'Please type a topic or question first.' };
  }
  const topic = rawTopic.trim().replace(/\s+/g, ' ');
  if (!topic) {
    if (hasImage) {
      return { valid: true, topic: 'Explain what is shown in this image simply.' };
    }
    return { valid: false, topic: '', error: 'Please type a topic or upload an image to explain.' };
  }
  if (topic.length > 2000) {
    return {
      valid: false,
      topic: topic.slice(0, 2000),
      error: 'Please keep your text under 2,000 characters.',
    };
  }
  return { valid: true, topic };
}

export function normalizeReadingLevel(level: unknown): ReadingLevel {
  if (level === '5' || level === '10' || level === '15' || level === 'adult') {
    return level;
  }
  return '10';
}

export function normalizeExplainMode(mode: unknown): ExplainMode {
  if (
    mode === 'simpler' ||
    mode === 'another_analogy' ||
    mode === 'story' ||
    mode === 'joke' ||
    mode === 'explain'
  ) {
    return mode;
  }
  return 'explain';
}

export function normalizeTheme(theme: unknown): AnalogyTheme {
  const found = THEME_OPTIONS.find((t) => t.value === theme);
  return found ? found.value : 'random';
}

export function normalizeTone(tone: unknown): ExplanationTone {
  const found = TONE_OPTIONS.find((t) => t.value === tone);
  return found ? found.value : 'calm';
}

export function normalizeLength(length: unknown): ExplanationLength {
  const found = LENGTH_OPTIONS.find((l) => l.value === length);
  return found ? found.value : 'medium';
}

export function normalizeLanguage(lang: unknown): ExplanationLanguage {
  if (typeof lang === 'string' && LANGUAGE_OPTIONS.includes(lang as ExplanationLanguage)) {
    return lang as ExplanationLanguage;
  }
  return 'English';
}

export function buildExplainPrompt(payload: ExplainRequestPayload): string {
  const levelGuide: Record<ReadingLevel, string> = {
    '5': 'Audience: a curious 5-year-old. Use very short sentences (6-10 words), playful picture words, and super gentle comparisons.',
    '10': 'Audience: a curious 10-year-old (5th-grade reading level). Use short sentences, everyday words, warm encouragement, and light humor.',
    '15': 'Audience: a curious 15-year-old teenager. Keep sentences crisp and jargon-free, stay accurate, and add deeper "why it works" insight.',
    adult:
      'Audience: an adult beginner learning this from scratch. Be respectful, practical, clear, and zero-jargon without sounding childish.',
  };

  const themeMap: Record<AnalogyTheme, string> = {
    random: 'Choose whichever everyday theme fits best (toys, nature, sports, school, or food).',
    cricket: 'Analogy theme MUST use Cricket (bats, bowlers, overs, wickets, fielding, stadium).',
    food: 'Analogy theme MUST use Food & Cooking (pizza, kitchen, snacks, recipes, baking).',
    video_games: 'Analogy theme MUST use Video Games (levels, power-ups, health bars, quests, controllers).',
    superheroes: 'Analogy theme MUST use Superheroes (superpowers, shields, capes, teamwork, villains).',
    animals: 'Analogy theme MUST use Animals & Pets (puppies, bees, birds, cheetahs, ants).',
    bollywood: 'Analogy theme MUST use Bollywood & Movies (heroes, scripts, directors, dance numbers, box office).',
    school: 'Analogy theme MUST use School & Classroom (backpacks, recess, notebooks, teachers, buses).',
  };

  const toneMap: Record<ExplanationTone, string> = {
    calm: 'Tone: warm, calm, patient, reassuring.',
    funny: 'Tone: playful, witty, with light kid-friendly humor.',
    story: 'Tone: narrative story-style with vivid mini scenes.',
    rap: 'Tone: rhythmic, catchy rap/rhyme phrasing in simpleExplanation or storyOrJokeExtra while keeping all facts accurate!',
  };

  const lengthMap: Record<ExplanationLength, string> = {
    short: 'Length: concise (2-3 crisp sentences in simpleExplanation, 3 keyWords, 3 visualFlow steps).',
    medium: 'Length: balanced (3-5 sentences in simpleExplanation, 4 keyWords, 4 visualFlow steps).',
    detailed: 'Length: rich and thorough while staying simple (5-7 short sentences in simpleExplanation, 5 keyWords, 4-5 visualFlow steps).',
  };

  const theme = payload.theme ?? 'random';
  const tone = payload.tone ?? 'calm';
  const length = payload.length ?? 'medium';
  const language = payload.language ?? 'English';

  const lines = [
    payload.hasImage
      ? `The user uploaded an image and wrote: "${payload.topic}". Examine the image carefully and explain what it shows in simple words.`
      : `Topic or question: "${payload.topic}"`,
    levelGuide[payload.level],
    themeMap[theme],
    toneMap[tone],
    lengthMap[length],
    `Output Language: Write EVERY field in ${language} (except JSON keys). If the user explicitly typed in Hindi or Hinglish and language is English, still honor ${language} unless they asked otherwise.`,
    'Required sections:',
    '- oneLineAnswer: 1 simple sentence.',
    '- simpleExplanation: Clear explanation matching tone and length; define any technical term immediately.',
    '- analogy: Relatable comparison matching the chosen Analogy Theme.',
    '- realLifeExample: Concrete everyday example.',
    '- funFact: 1 surprising, accurate fun fact!',
    '- keyWords: 3 to 5 difficult terms from the topic with short kid-friendly definitions.',
    '- quickCheckQuestion & quickCheckHint: 1 fun comprehension question and its encouraging answer/hint.',
    '- visualFlow: 3 to 5 sequential steps with an emoji, short label (2-4 words), and 1-sentence detail showing how the idea works step by step.',
    '- goDeeperTopics: 2 to 3 follow-up curiosities.',
    '- Safety & Clarity: If unclear/nonsense, set status="clarify" and ask 1 short question in clarifyingQuestion. If harmful/inappropriate for kids, set status="redirect" and steer safely in redirectMessage.',
  ];

  if (payload.mode === 'simpler' && payload.previousExplanation) {
    lines.push(
      '',
      'SPECIAL MODE — MAKE IT EVEN SIMPLER:',
      `Previous simple explanation: ${payload.previousExplanation.simpleExplanation}`,
      'Rewrite with noticeably shorter sentences and simpler everyday words.'
    );
  } else if (payload.mode === 'another_analogy') {
    const prev = [
      ...(payload.avoidAnalogies ?? []),
      ...(payload.previousExplanation?.analogy ? [payload.previousExplanation.analogy] : []),
    ].filter(Boolean);
    lines.push(
      '',
      'SPECIAL MODE — GIVE ME ANOTHER ANALOGY:',
      'Invent a brand-new analogy from a fresh angle within the chosen theme (or everyday life).',
      prev.length > 0 ? `Avoid repeating:\n${prev.slice(-3).join('\n')}` : ''
    );
  } else if (payload.mode === 'story') {
    lines.push(
      '',
      'SPECIAL MODE — EXPLAIN IT AS A STORY:',
      'Put a fun, memorable 4-6 sentence short story with named characters that teaches this exact concept inside "storyOrJokeExtra", and keep the other cards accurate too!'
    );
  } else if (payload.mode === 'joke') {
    lines.push(
      '',
      'SPECIAL MODE — EXPLAIN IT WITH A JOKE:',
      'Put a clean, hilarious kid-friendly joke (setup + punchline + 1-line "why it is funny/true") about this topic inside "storyOrJokeExtra", and keep the other cards accurate too!'
    );
  }

  return lines.filter(Boolean).join('\n');
}

export function stripMarkdownCodeFences(rawText: string): string {
  const trimmed = rawText.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

export function parseExplanationResponse(
  rawText: string | undefined,
  fallbackTopic: string
): ExplanationResult {
  if (!rawText || !rawText.trim()) {
    throw new Error('The teacher did not send back a response. Please try again.');
  }

  const cleaned = stripMarkdownCodeFences(rawText);
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new Error('Could not read the explanation format. Please try again.');
  }

  const statusValue =
    parsed.status === 'clarify' || parsed.status === 'redirect' ? parsed.status : 'ok';

  const asString = (val: unknown): string => (typeof val === 'string' ? val.trim() : '');

  const keyWords: KeyWordItem[] = Array.isArray(parsed.keyWords)
    ? parsed.keyWords
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const obj = item as Record<string, unknown>;
          const term = asString(obj.term);
          const definition = asString(obj.definition);
          return term && definition ? { term, definition } : null;
        })
        .filter((k): k is KeyWordItem => k !== null)
        .slice(0, 5)
    : [];

  const visualFlow: VisualStep[] = Array.isArray(parsed.visualFlow)
    ? parsed.visualFlow
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const obj = item as Record<string, unknown>;
          const emoji = asString(obj.emoji) || '✨';
          const label = asString(obj.label);
          const detail = asString(obj.detail);
          return label && detail ? { emoji, label, detail } : null;
        })
        .filter((v): v is VisualStep => v !== null)
        .slice(0, 5)
    : [];

  const rawTopics = Array.isArray(parsed.goDeeperTopics)
    ? parsed.goDeeperTopics
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
        .slice(0, 3)
    : [];

  const result: ExplanationResult = {
    status: statusValue,
    topicTitle: asString(parsed.topicTitle) || fallbackTopic,
    oneLineAnswer: asString(parsed.oneLineAnswer),
    simpleExplanation: asString(parsed.simpleExplanation),
    analogy: asString(parsed.analogy),
    realLifeExample: asString(parsed.realLifeExample),
    funFact: asString(parsed.funFact),
    keyWords,
    quickCheckQuestion: asString(parsed.quickCheckQuestion),
    quickCheckHint: asString(parsed.quickCheckHint),
    visualFlow,
    goDeeperTopics: rawTopics,
    clarifyingQuestion: asString(parsed.clarifyingQuestion),
    redirectMessage: asString(parsed.redirectMessage),
    storyOrJokeExtra: asString(parsed.storyOrJokeExtra) || undefined,
  };

  if (
    result.status === 'ok' &&
    (!result.oneLineAnswer || !result.simpleExplanation || !result.analogy)
  ) {
    throw new Error('The explanation was incomplete. Please try again.');
  }

  return result;
}

export function formatExplanationForCopy(
  result: ExplanationResult,
  level: ReadingLevel
): string {
  if (result.status === 'clarify') {
    return `${result.topicTitle}\n\nQuick question: ${result.clarifyingQuestion}`;
  }
  if (result.status === 'redirect') {
    return `${result.topicTitle}\n\n${result.redirectMessage}`;
  }

  const levelLabel = level === 'adult' ? 'Adult Beginner' : `Like I'm ${level}`;
  const lines = [
    `${result.topicTitle} (Explained ${levelLabel})`,
    '',
    `🎯 One-Line Answer`,
    result.oneLineAnswer,
    '',
    `🧩 Simple Explanation`,
    result.simpleExplanation,
    '',
    `🍕 Analogy`,
    result.analogy,
    '',
    `🌍 Real-Life Example`,
    result.realLifeExample,
  ];

  if (result.funFact) {
    lines.push('', `🌟 Fun Fact`, result.funFact);
  }

  if (result.keyWords.length > 0) {
    lines.push(
      '',
      `🔑 Key Words`,
      ...result.keyWords.map((k) => `- ${k.term}: ${k.definition}`)
    );
  }

  lines.push('', `🤔 Quick Check`, result.quickCheckQuestion);
  if (result.quickCheckHint) {
    lines.push(`Answer hint: ${result.quickCheckHint}`);
  }

  return lines.join('\n');
}
