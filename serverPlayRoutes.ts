import type { Express } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { GoogleGenAI } from '@google/genai';
import { stripMarkdownCodeFences, TEACHER_SYSTEM_INSTRUCTION } from './src/utils/explanation.ts';
import {
  filterLeaderboardEntries,
  getNextUtcMidnightIso,
  getUtcDateKey,
} from './src/utils/gameLogic.ts';
import { formatErrorMessage, runStructuredJson } from './serverGemini.ts';
import type {
  FriendChallenge,
  LeaderboardEntry,
  MiniGameMode,
  QuizDifficulty,
  QuizQuestion,
} from './src/types/play.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');
const CHALLENGES_FILE = path.join(DATA_DIR, 'challenges.json');
const DAILY_FILE = path.join(DATA_DIR, 'daily-challenge.json');

const DAILY_TOPICS = [
  'Black holes',
  'Photosynthesis',
  'The Internet',
  'Inflation',
  'Gravity',
  'How vaccines work',
  'Volcanoes',
  'Lightning',
  'DNA',
  'Magnetism',
];

const SEEDED_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'seed-1',
    playerName: 'Maya',
    topic: 'Black holes',
    mode: 'Rapid Fire',
    score: 1420,
    accuracy: 90,
    createdAt: Date.now() - 2 * 3600_000,
  },
  {
    id: 'seed-2',
    playerName: 'Aarav',
    topic: 'Photosynthesis',
    mode: 'Boss Battle',
    score: 1180,
    accuracy: 100,
    createdAt: Date.now() - 18 * 3600_000,
  },
  {
    id: 'seed-3',
    playerName: 'Zoe',
    topic: 'The Internet',
    mode: 'Rapid Fire',
    score: 980,
    accuracy: 80,
    createdAt: Date.now() - 3 * 86400_000,
  },
  {
    id: 'seed-4',
    playerName: 'Leo',
    topic: 'Gravity',
    mode: 'Daily Challenge',
    score: 1650,
    accuracy: 100,
    createdAt: Date.now() - 14 * 86400_000,
  },
];

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath: string, data: unknown) {
  try {
    ensureDataDir();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to write JSON file:', filePath, formatErrorMessage(err));
  }
}

async function generateStructuredJson<T>(
  _ai: GoogleGenAI,
  params: {
    input: string;
    schema: Record<string, unknown>;
    systemInstruction?: string;
  }
): Promise<T> {
  return runStructuredJson<T>({
    input: params.input,
    schema: params.schema,
    systemInstruction: params.systemInstruction ?? TEACHER_SYSTEM_INSTRUCTION,
  });
}

const QUIZ_BATCH_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: {
            type: 'array',
            items: { type: 'string' },
          },
          correctIndex: { type: 'integer' },
          explanation: { type: 'string' },
          difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
        },
        required: ['question', 'options', 'correctIndex', 'explanation', 'difficulty'],
      },
    },
  },
  required: ['questions'],
};

function sanitizeQuestions(rawQuestions: unknown): QuizQuestion[] {
  if (!Array.isArray(rawQuestions)) return [];
  return rawQuestions
    .map((item): QuizQuestion | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const question = typeof obj.question === 'string' ? obj.question.trim() : '';
      const rawOpts = Array.isArray(obj.options)
        ? obj.options.filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
        : [];
      if (!question || rawOpts.length < 4) return null;
      const options: [string, string, string, string] = [
        rawOpts[0].trim(),
        rawOpts[1].trim(),
        rawOpts[2].trim(),
        rawOpts[3].trim(),
      ];
      const idxRaw = typeof obj.correctIndex === 'number' ? obj.correctIndex : 0;
      const correctIndex = Math.max(0, Math.min(3, Math.floor(idxRaw)));
      const explanation =
        typeof obj.explanation === 'string' && obj.explanation.trim()
          ? obj.explanation.trim()
          : `The correct answer is "${options[correctIndex]}".`;
      const difficulty: QuizDifficulty =
        obj.difficulty === 'hard' || obj.difficulty === 'medium' ? obj.difficulty : 'easy';
      return { question, options, correctIndex, explanation, difficulty };
    })
    .filter((q): q is QuizQuestion => q !== null);
}

function getDailyTopicForDate(dateKey: string): string {
  let sum = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    sum += dateKey.charCodeAt(i);
  }
  return DAILY_TOPICS[sum % DAILY_TOPICS.length];
}

export function registerPlayRoutes(
  app: Express,
  getAiClient: () => GoogleGenAI
) {
  // 1. Rapid Fire / Boss Battle / Quiz Me on Anything (batches of 10 or custom count)
  app.post('/api/quiz/rapid-fire', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 6000) : '';
    const difficulty =
      body.difficulty === 'medium' || body.difficulty === 'hard' || body.difficulty === 'adaptive'
        ? body.difficulty
        : 'easy';
    const count =
      typeof body.count === 'number' && body.count >= 3 && body.count <= 15
        ? Math.floor(body.count)
        : 10;
    const avoidQuestions = Array.isArray(body.avoidQuestions)
      ? body.avoidQuestions.filter((q): q is string => typeof q === 'string').slice(0, 15)
      : [];

    if (!topic && !notes) {
      res.status(400).json({ error: 'Please provide a topic or study notes for the quiz.' });
      return;
    }

    const difficultyInstruction =
      difficulty === 'adaptive'
        ? 'Mix easy, medium, and hard questions (labeled accurately on each item) so the quiz can adapt.'
        : `Set every question difficulty to "${difficulty}".`;

    const sourcePrompt = notes
      ? `Create a kid-friendly multiple-choice quiz based strictly on these study notes:\n"""\n${notes}\n"""`
      : `Create a kid-friendly multiple-choice quiz about the topic: "${topic}".`;

    const prompt = [
      sourcePrompt,
      `Generate exactly ${count} multiple-choice questions for a 10-year-old learner.`,
      difficultyInstruction,
      'Each question must have:',
      '- Short, clear wording (1-2 sentences max)',
      '- Exactly 4 distinct, plausible options',
      '- correctIndex (0, 1, 2, or 3)',
      '- A fun one-line kid-friendly explanation of why the right answer works',
      '- difficulty: "easy", "medium", or "hard"',
      avoidQuestions.length > 0
        ? `Do NOT repeat these questions:\n${avoidQuestions.map((q) => `- ${q}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const ai = getAiClient();
      const parsed = await generateStructuredJson<{ questions: unknown }>(ai, {
        input: prompt,
        schema: QUIZ_BATCH_SCHEMA,
      });
      const questions = sanitizeQuestions(parsed.questions);
      if (questions.length === 0) {
        throw new Error('Could not build quiz questions. Please try again.');
      }
      res.json({ questions, topic: topic || 'Custom Notes Quiz' });
    } catch (err) {
      console.error('Error in /api/quiz/rapid-fire:', formatErrorMessage(err));
      res.status(500).json({
        error: formatErrorMessage(err) || 'Failed to generate quiz questions.',
      });
    }
  });

  // 2. Explain My Mistake (simpler or new analogy)
  app.post('/api/quiz/explain-mistake', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim() : 'this topic';
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const wrongAnswer = typeof body.wrongAnswer === 'string' ? body.wrongAnswer.trim() : '';
    const correctAnswer = typeof body.correctAnswer === 'string' ? body.correctAnswer.trim() : '';
    const mode = body.mode === 'analogy' ? 'analogy' : 'simpler';

    if (!question || !correctAnswer) {
      res.status(400).json({ error: 'Question and correct answer are required.' });
      return;
    }

    const prompt =
      mode === 'analogy'
        ? `A 10-year-old missed this quiz question about "${topic}":\nQuestion: "${question}"\nThey picked: "${wrongAnswer}"\nCorrect answer: "${correctAnswer}"\nGive a warm, encouraging 2-3 sentence everyday analogy (food, sports, games, or toys) that makes it click immediately.`
        : `A 10-year-old missed this quiz question about "${topic}":\nQuestion: "${question}"\nThey picked: "${wrongAnswer}"\nCorrect answer: "${correctAnswer}"\nExplain why "${correctAnswer}" is right in 2-3 super short, gentle sentences without making them feel bad.`;

    try {
      const ai = getAiClient();
      const parsed = await generateStructuredJson<{ explanation: string }>(ai, {
        input: prompt,
        schema: {
          type: 'object',
          properties: {
            explanation: { type: 'string' },
          },
          required: ['explanation'],
        },
      });
      res.json({ explanation: parsed.explanation });
    } catch (err) {
      console.error('Error in /api/quiz/explain-mistake:', formatErrorMessage(err));
      res.status(500).json({ error: 'Could not simplify that right now.' });
    }
  });

  // 3. Ask the Professor Hint
  app.post('/api/quiz/professor-hint', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const options = Array.isArray(body.options) ? body.options : [];

    if (!question) {
      res.status(400).json({ error: 'Question is required for a hint.' });
      return;
    }

    const prompt = [
      `You are "The Professor", a warm, playful science/history helper for kids.`,
      `Topic: "${topic}"`,
      `Question: "${question}"`,
      `Options: ${JSON.stringify(options)}`,
      `Give ONE clever, helpful 1-2 sentence clue that nudges the kid toward the right answer WITHOUT directly naming the exact option text.`,
    ].join('\n');

    try {
      const ai = getAiClient();
      const parsed = await generateStructuredJson<{ hint: string }>(ai, {
        input: prompt,
        schema: {
          type: 'object',
          properties: { hint: { type: 'string' } },
          required: ['hint'],
        },
      });
      res.json({ hint: parsed.hint });
    } catch (err) {
      console.error('Error in /api/quiz/professor-hint:', formatErrorMessage(err));
      res.status(500).json({ error: 'The Professor is busy right now. Try again!' });
    }
  });

  // 4. More Quiz Modes (8 distinct interactive game modes)
  app.post('/api/quiz/mode', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim() : 'Black holes';
    const mode = body.mode as MiniGameMode;

    const modeConfigs: Record<
      MiniGameMode,
      { prompt: string; schema: Record<string, unknown> }
    > = {
      true_false: {
        prompt: `Create 15 quick, fun True-or-False statements about "${topic}" for a 10-year-old. Mix true and false statements evenly. Each needs a 1-sentence explanation.`,
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  statement: { type: 'string' },
                  isTrue: { type: 'boolean' },
                  explanation: { type: 'string' },
                },
                required: ['statement', 'isTrue', 'explanation'],
              },
            },
          },
          required: ['items'],
        },
      },
      fill_blank: {
        prompt: `Create 6 Fill-in-the-Blank sentences about "${topic}" for a 10-year-old. Split each sentence into "beforeBlank" and "afterBlank" around ONE missing key word ("answer"). Provide 4 "choices" (including the exact answer) and a 1-sentence explanation.`,
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  beforeBlank: { type: 'string' },
                  afterBlank: { type: 'string' },
                  answer: { type: 'string' },
                  choices: { type: 'array', items: { type: 'string' } },
                  explanation: { type: 'string' },
                },
                required: ['beforeBlank', 'afterBlank', 'answer', 'choices', 'explanation'],
              },
            },
          },
          required: ['items'],
        },
      },
      match_pairs: {
        prompt: `Create 6 kid-friendly term-and-meaning pairs about "${topic}". Keep each term to 1-3 words and each meaning to 3-7 simple words so they fit cleanly on memory cards.`,
        schema: {
          type: 'object',
          properties: {
            pairs: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  term: { type: 'string' },
                  meaning: { type: 'string' },
                },
                required: ['id', 'term', 'meaning'],
              },
            },
          },
          required: ['pairs'],
        },
      },
      odd_one_out: {
        prompt: `Create 6 "Odd One Out" puzzles related to "${topic}" (and nearby ideas) for a 10-year-old. Each puzzle has 4 short items where 3 clearly belong together and 1 does not ("oddIndex": 0..3), plus a 1-sentence explanation.`,
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  items: { type: 'array', items: { type: 'string' } },
                  oddIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                },
                required: ['items', 'oddIndex', 'explanation'],
              },
            },
          },
          required: ['items'],
        },
      },
      guess_topic: {
        prompt: `Create 3 "Guess the Topic" rounds inspired by "${topic}" (make round 1 about "${topic}" or a closely related concept, and rounds 2-3 about fun related concepts). For each round, provide 3 progressive hints (hint 1 tricky, hint 2 clearer, hint 3 super obvious), acceptedAnswers (list of lowercase/simple accepted phrases including the targetTopic), and a 1-sentence funFact.`,
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  targetTopic: { type: 'string' },
                  hints: { type: 'array', items: { type: 'string' } },
                  acceptedAnswers: { type: 'array', items: { type: 'string' } },
                  funFact: { type: 'string' },
                },
                required: ['targetTopic', 'hints', 'acceptedAnswers', 'funFact'],
              },
            },
          },
          required: ['items'],
        },
      },
      emoji_riddle: {
        prompt: `Create 5 "Emoji Riddle" puzzles related to "${topic}" and connected everyday science/world concepts. For each, give a string of 3-5 expressive emojis describing the concept, the short "answer", 4 multiple-choice options ("choices" including the exact answer), and a 1-sentence explanation.`,
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  emojis: { type: 'string' },
                  answer: { type: 'string' },
                  choices: { type: 'array', items: { type: 'string' } },
                  explanation: { type: 'string' },
                },
                required: ['emojis', 'answer', 'choices', 'explanation'],
              },
            },
          },
          required: ['items'],
        },
      },
      analogy_match: {
        prompt: `Create 6 "Analogy Match" puzzles inspired by "${topic}" and related concepts. For each, write a vivid 1-2 sentence everyday analogy WITHOUT naming the concept, then provide 4 concept options ("options"), "correctIndex" (0..3), and a 1-sentence explanation.`,
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  analogy: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                },
                required: ['analogy', 'options', 'correctIndex', 'explanation'],
              },
            },
          },
          required: ['items'],
        },
      },
      sequence_sorter: {
        prompt: `Create 3 "Sequence Sorter" puzzles about processes connected to "${topic}". Each puzzle has a short title, 4 short clear steps listed in the exact correct chronological/causal order ("stepsInCorrectOrder"), and a 1-sentence explanation.`,
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  stepsInCorrectOrder: { type: 'array', items: { type: 'string' } },
                  explanation: { type: 'string' },
                },
                required: ['title', 'stepsInCorrectOrder', 'explanation'],
              },
            },
          },
          required: ['items'],
        },
      },
    };

    const config = modeConfigs[mode];
    if (!config) {
      res.status(400).json({ error: 'Unknown mini-game mode.' });
      return;
    }

    try {
      const ai = getAiClient();
      const data = await generateStructuredJson<Record<string, unknown>>(ai, {
        input: config.prompt,
        schema: config.schema,
      });
      res.json({ mode, topic, data });
    } catch (err) {
      console.error('Error in /api/quiz/mode:', formatErrorMessage(err));
      res.status(500).json({ error: 'Could not create this mini-game right now. Please try again.' });
    }
  });

  // 5. Explain It To A Friend (AI plays a curious/confused 10-year-old)
  app.post('/api/friend-teach', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim() : 'Black holes';
    const userMessage = typeof body.userMessage === 'string' ? body.userMessage.trim() : '';
    const finishNow = Boolean(body.finishNow);
    const history = Array.isArray(body.history)
      ? body.history.filter(
          (m): m is { role: 'kid' | 'user'; text: string } =>
            Boolean(m && typeof m === 'object' && typeof (m as { text?: unknown }).text === 'string')
        )
      : [];

    const transcript = history
      .map((m) => `${m.role === 'kid' ? 'Sam (confused 10yo)' : 'Teacher (user)'}: ${m.text}`)
      .join('\n');

    const prompt = [
      `Topic being taught: "${topic}".`,
      transcript ? `Conversation so far:\n${transcript}` : 'Conversation just started.',
      userMessage ? `Teacher (user) just said: "${userMessage}"` : 'Start the roleplay by asking a curious, slightly confused opening question about this topic as Sam, a friendly 10-year-old kid.',
      finishNow || history.length >= 4
        ? 'Now wrap up the conversation! Give an enthusiastic final reply as Sam ("Ohhh I get it now!"), set isComplete to true, and evaluate how clearly and simply the user explained it (rating 1-5, short praise, and one helpful tip).'
        : 'Respond in character as Sam (a curious 10-year-old who wants a simple explanation or analogy) with 1-2 short sentences and one follow-up question. Set isComplete to false, rating to 0, praise to "", tip to "".',
    ].join('\n\n');

    try {
      const ai = getAiClient();
      const data = await generateStructuredJson<{
        reply: string;
        isComplete: boolean;
        rating: number;
        praise: string;
        tip: string;
      }>(ai, {
        input: prompt,
        systemInstruction:
          'You play Sam, a friendly, curious 10-year-old kid trying to understand a big topic. When evaluating at the end, switch gently to a warm coach tone.',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            isComplete: { type: 'boolean' },
            rating: { type: 'integer' },
            praise: { type: 'string' },
            tip: { type: 'string' },
          },
          required: ['reply', 'isComplete', 'rating', 'praise', 'tip'],
        },
      });
      res.json(data);
    } catch (err) {
      console.error('Error in /api/friend-teach:', formatErrorMessage(err));
      res.status(500).json({ error: 'Sam got distracted! Please try sending that again.' });
    }
  });

  // 6. Study Tools (Concept Map, Myth vs Fact, Parent/Teacher Printable Worksheet)
  app.post('/api/study-tools', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const tool = body.tool;

    if (!topic) {
      res.status(400).json({ error: 'Please enter a topic first.' });
      return;
    }

    if (tool === 'concept_map') {
      try {
        const ai = getAiClient();
        const data = await generateStructuredJson<Record<string, unknown>>(ai, {
          input: `Create a kid-friendly Concept Mind Map for "${topic}". Include centerTopic, 6 connected nodes (with id, short label, 1-sentence summary, and group: "core"|"cause"|"effect"|"example"), and edges linking them with short relation labels ("causes", "needs", "example of", etc.).`,
          schema: {
            type: 'object',
            properties: {
              centerTopic: { type: 'string' },
              nodes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    label: { type: 'string' },
                    summary: { type: 'string' },
                    group: { type: 'string', enum: ['core', 'cause', 'effect', 'example'] },
                  },
                  required: ['id', 'label', 'summary', 'group'],
                },
              },
              edges: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    from: { type: 'string' },
                    to: { type: 'string' },
                    relation: { type: 'string' },
                  },
                  required: ['from', 'to', 'relation'],
                },
              },
            },
            required: ['centerTopic', 'nodes', 'edges'],
          },
        });
        res.json({ tool, data });
      } catch (err) {
        console.error('Concept map error:', formatErrorMessage(err));
        res.status(500).json({ error: 'Could not generate concept map right now.' });
      }
      return;
    }

    if (tool === 'myth_fact') {
      try {
        const ai = getAiClient();
        const data = await generateStructuredJson<Record<string, unknown>>(ai, {
          input: `Create 6 fun "Myth vs Fact" flip cards about "${topic}" for a 10-year-old. Mix surprising false myths ("isTrue": false) and surprising true facts ("isTrue": true). Each card needs "myth" (the statement), "isTrue", "truth" (short verdict), and "explanation" (1-2 simple sentences).`,
          schema: {
            type: 'object',
            properties: {
              cards: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    myth: { type: 'string' },
                    isTrue: { type: 'boolean' },
                    truth: { type: 'string' },
                    explanation: { type: 'string' },
                  },
                  required: ['myth', 'isTrue', 'truth', 'explanation'],
                },
              },
            },
            required: ['cards'],
          },
        });
        res.json({ tool, data });
      } catch (err) {
        console.error('Myth vs Fact error:', formatErrorMessage(err));
        res.status(500).json({ error: 'Could not generate Myth vs Fact cards right now.' });
      }
      return;
    }

    if (tool === 'worksheet') {
      try {
        const ai = getAiClient();
        const data = await generateStructuredJson<Record<string, unknown>>(ai, {
          input: `Create a printable Parent/Teacher classroom worksheet about "${topic}" for ~5th-grade students (age 10). Include title, gradeLevel, brief intro, and 3 sections: (1) Multiple Choice (3 questions with 4 options each), (2) Fill in the Blank (3 sentences), and (3) Think & Write Short Answer (2 open-ended questions). Include a clear "answer" for every question for the answer key.`,
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              gradeLevel: { type: 'string' },
              intro: { type: 'string' },
              sections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    questions: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          prompt: { type: 'string' },
                          type: { type: 'string', enum: ['mcq', 'fill', 'short'] },
                          options: { type: 'array', items: { type: 'string' } },
                          answer: { type: 'string' },
                        },
                        required: ['prompt', 'type', 'options', 'answer'],
                      },
                    },
                  },
                  required: ['heading', 'questions'],
                },
              },
            },
            required: ['title', 'gradeLevel', 'intro', 'sections'],
          },
        });
        res.json({ tool, data });
      } catch (err) {
        console.error('Worksheet error:', formatErrorMessage(err));
        res.status(500).json({ error: 'Could not generate worksheet right now.' });
      }
      return;
    }

    res.status(400).json({ error: 'Unsupported study tool requested.' });
  });

  // 7. Daily Challenge (shared per UTC day across all players)
  app.get('/api/daily-challenge', async (_req, res) => {
    const dateKey = getUtcDateKey();
    const cached = readJsonFile<{
      dateKey: string;
      topic: string;
      questions: QuizQuestion[];
    } | null>(DAILY_FILE, null);

    if (cached && cached.dateKey === dateKey && cached.questions.length >= 5) {
      res.json({
        dateKey,
        topic: cached.topic,
        questions: cached.questions,
        nextResetIso: getNextUtcMidnightIso(),
      });
      return;
    }

    const topic = getDailyTopicForDate(dateKey);
    try {
      const ai = getAiClient();
      const parsed = await generateStructuredJson<{ questions: unknown }>(ai, {
        input: `Create today's 5-question Daily Challenge quiz about "${topic}" for a 10-year-old. Include 2 easy, 2 medium, and 1 hard question with 4 options and a 1-sentence explanation each.`,
        schema: QUIZ_BATCH_SCHEMA,
      });
      const questions = sanitizeQuestions(parsed.questions).slice(0, 5);
      if (questions.length < 5) {
        throw new Error('Incomplete daily challenge generated.');
      }
      writeJsonFile(DAILY_FILE, { dateKey, topic, questions });
      res.json({
        dateKey,
        topic,
        questions,
        nextResetIso: getNextUtcMidnightIso(),
      });
    } catch (err) {
      console.error('Daily challenge error:', formatErrorMessage(err));
      res.status(500).json({ error: 'Could not load today’s Daily Challenge. Please try again.' });
    }
  });

  // 8. Leaderboard (weekly & all-time)
  app.get('/api/leaderboard', (req, res) => {
    const period = req.query.period === 'weekly' ? 'weekly' : 'all_time';
    const stored = readJsonFile<LeaderboardEntry[]>(LEADERBOARD_FILE, SEEDED_LEADERBOARD);
    res.json({ entries: filterLeaderboardEntries(stored, period), period });
  });

  app.post('/api/leaderboard', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const playerName =
      typeof body.playerName === 'string' && body.playerName.trim()
        ? body.playerName.trim().slice(0, 24)
        : 'Curious Explorer';
    const topic = typeof body.topic === 'string' && body.topic.trim() ? body.topic.trim().slice(0, 60) : 'Quiz';
    const mode = typeof body.mode === 'string' && body.mode.trim() ? body.mode.trim().slice(0, 30) : 'Rapid Fire';
    const score = typeof body.score === 'number' && Number.isFinite(body.score) ? Math.max(0, Math.round(body.score)) : 0;
    const accuracy =
      typeof body.accuracy === 'number' && Number.isFinite(body.accuracy)
        ? Math.max(0, Math.min(100, Math.round(body.accuracy)))
        : 0;

    const existing = readJsonFile<LeaderboardEntry[]>(LEADERBOARD_FILE, SEEDED_LEADERBOARD);
    const newEntry: LeaderboardEntry = {
      id: `lb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      playerName,
      topic,
      mode,
      score,
      accuracy,
      createdAt: Date.now(),
    };
    const updated = [newEntry, ...existing].slice(0, 200);
    writeJsonFile(LEADERBOARD_FILE, updated);
    res.json({
      entry: newEntry,
      weekly: filterLeaderboardEntries(updated, 'weekly'),
      allTime: filterLeaderboardEntries(updated, 'all_time'),
    });
  });

  // 9. Friend Challenges (shareable quiz & score to beat)
  app.post('/api/challenges', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const creatorName =
      typeof body.creatorName === 'string' && body.creatorName.trim()
        ? body.creatorName.trim().slice(0, 24)
        : 'A Friend';
    const topic = typeof body.topic === 'string' && body.topic.trim() ? body.topic.trim() : 'Quiz';
    const scoreToBeat = typeof body.scoreToBeat === 'number' ? Math.max(0, Math.round(body.scoreToBeat)) : 0;
    const difficulty: QuizDifficulty =
      body.difficulty === 'hard' || body.difficulty === 'medium' ? body.difficulty : 'easy';
    const questions = sanitizeQuestions(body.questions);

    if (questions.length === 0) {
      res.status(400).json({ error: 'Quiz questions are required to create a challenge.' });
      return;
    }

    const id = Math.random().toString(36).slice(2, 10);
    const challenge: FriendChallenge = {
      id,
      creatorName,
      topic,
      scoreToBeat,
      difficulty,
      questions,
      createdAt: Date.now(),
    };

    const existing = readJsonFile<Record<string, FriendChallenge>>(CHALLENGES_FILE, {});
    existing[id] = challenge;
    // Prune oldest if huge
    const keys = Object.keys(existing);
    if (keys.length > 100) {
      delete existing[keys[0]];
    }
    writeJsonFile(CHALLENGES_FILE, existing);
    res.json({ challenge });
  });

  app.get('/api/challenges/:id', (req, res) => {
    const id = req.params.id;
    const existing = readJsonFile<Record<string, FriendChallenge>>(CHALLENGES_FILE, {});
    const challenge = existing[id];
    if (!challenge) {
      res.status(404).json({ error: 'Challenge link not found or expired.' });
      return;
    }
    res.json({ challenge });
  });
}
