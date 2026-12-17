import type { Express } from 'express';
import {
  COMPARE_RESPONSE_SCHEMA,
  normalizeLanguage,
  normalizeLength,
  normalizeReadingLevel,
  normalizeTheme,
  normalizeTone,
} from './src/utils/explanation.ts';
import { formatErrorMessage, runStructuredJson } from './serverGemini.ts';
import type { QuizQuestion } from './src/types/play.ts';

export function registerLearnRoutes(app: Express) {
  // 1. Compare two concepts
  app.post('/api/compare', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const itemA = typeof body.itemA === 'string' ? body.itemA.trim() : '';
    const itemB = typeof body.itemB === 'string' ? body.itemB.trim() : '';
    const level = normalizeReadingLevel(body.level);
    const theme = normalizeTheme(body.theme);
    const tone = normalizeTone(body.tone);
    const language = normalizeLanguage(body.language);

    if (!itemA || !itemB) {
      res.status(400).json({ error: 'Please enter both things you want to compare.' });
      return;
    }

    const prompt = [
      `Compare "${itemA}" vs "${itemB}" in simple, crystal-clear words.`,
      `Level: ${level === 'adult' ? 'Adult beginner' : `Like I'm ${level}`}`,
      `Analogy Theme: ${theme}`,
      `Tone: ${tone}`,
      `Language: Write every field in ${language}.`,
      'Include:',
      '- oneLineDifference: 1 short sentence capturing the biggest difference.',
      '- simpleComparison: 3-4 short sentences explaining both without jargon.',
      '- differences: 3 to 4 rows comparing specific aspects (aspect, itemAPoint, itemBPoint).',
      '- analogy: 1 relatable everyday analogy.',
      '- whenToUseEach: Practical guide on when each one applies.',
      '- quickCheckQuestion & quickCheckHint.',
      'If harmful/inappropriate, set status="redirect" with redirectMessage.',
    ].join('\n');

    try {
      const result = await runStructuredJson<Record<string, unknown>>({
        input: prompt,
        schema: COMPARE_RESPONSE_SCHEMA,
      });
      res.json({ comparison: result });
    } catch (err) {
      console.error('Error in /api/compare:', formatErrorMessage(err));
      res.status(500).json({ error: 'Could not compare those two topics right now. Please try again.' });
    }
  });

  // 2. Follow-up Chat & "But why?" Chain Mode
  app.post('/api/followup', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const isWhyChain = Boolean(body.isWhyChain);
    const whyDepth = typeof body.whyDepth === 'number' ? body.whyDepth : 1;
    const level = normalizeReadingLevel(body.level);
    const language = normalizeLanguage(body.language);
    const contextSummary =
      typeof body.contextSummary === 'string' ? body.contextSummary.trim() : '';
    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (m): m is { role: string; text: string } =>
              Boolean(m && typeof m === 'object' && typeof (m as { text?: unknown }).text === 'string')
          )
          .slice(-8)
      : [];

    if (!topic || (!question && !isWhyChain)) {
      res.status(400).json({ error: 'Please ask a follow-up question.' });
      return;
    }

    const historyText = history
      .map((m) => `${m.role === 'user' ? 'Learner' : 'Teacher'}: ${m.text}`)
      .join('\n');

    const prompt = [
      `Original Topic: "${topic}"`,
      contextSummary ? `Explanation summary: ${contextSummary}` : '',
      historyText ? `Conversation so far:\n${historyText}` : '',
      isWhyChain
        ? `The curious learner just clicked "But why?" (Depth #${whyDepth}). Dig ONE level deeper into the real "why" behind the previous answer in 2-3 short, fascinating sentences!`
        : `Learner's follow-up question: "${question}"\nAnswer warmly in 2-4 short sentences keeping full context.`,
      `Reading level: ${level === 'adult' ? 'Adult beginner' : `Like I'm ${level}`}`,
      `Language: ${language}`,
      'Also return a short 1-sentence "bonusClue" or curiosity spark to invite the next "why?".',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const data = await runStructuredJson<{ answer: string; bonusClue: string }>({
        input: prompt,
        schema: {
          type: 'object',
          properties: {
            answer: { type: 'string' },
            bonusClue: { type: 'string' },
          },
          required: ['answer', 'bonusClue'],
        },
      });
      res.json(data);
    } catch (err) {
      console.error('Error in /api/followup:', formatErrorMessage(err));
      res.status(500).json({ error: 'Could not answer that follow-up right now. Please try again.' });
    }
  });

  // 3. 3-Question Mini-Quiz generated from the current explanation
  app.post('/api/explain-quiz', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const explanationText =
      typeof body.explanationText === 'string' ? body.explanationText.trim() : '';
    const language = normalizeLanguage(body.language);

    if (!topic) {
      res.status(400).json({ error: 'Topic is required.' });
      return;
    }

    const prompt = [
      `Based on this explanation of "${topic}":\n${explanationText}`,
      `Create exactly 3 fun multiple-choice questions to check understanding in ${language}.`,
      'Each question needs 4 options, correctIndex (0..3), and a 1-sentence explanation.',
    ].join('\n\n');

    try {
      const data = await runStructuredJson<{ questions: QuizQuestion[] }>({
        input: prompt,
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                  difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
                },
                required: ['question', 'options', 'correctIndex', 'explanation', 'difficulty'],
              },
            },
          },
          required: ['questions'],
        },
      });
      res.json({ questions: (data.questions ?? []).slice(0, 3) });
    } catch (err) {
      console.error('Error in /api/explain-quiz:', formatErrorMessage(err));
      res.status(500).json({ error: 'Could not generate a quick quiz right now.' });
    }
  });

  // 4. "Teach it back" evaluation
  app.post('/api/teach-back', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const userAttempt = typeof body.userAttempt === 'string' ? body.userAttempt.trim() : '';
    const language = normalizeLanguage(body.language);
    const length = normalizeLength(body.length);

    if (!topic || !userAttempt) {
      res.status(400).json({ error: 'Type your own explanation first!' });
      return;
    }

    const prompt = [
      `Topic: "${topic}"`,
      `The learner tried explaining "${topic}" in their own words:`,
      `"${userAttempt}"`,
      `Give warm, encouraging feedback in ${language} (${length} detail):`,
      '- rating: integer 1 to 5 stars',
      '- whatYouGotRight: specific praise for what was accurate and clear',
      '- whatToImprove: gentle suggestion of 1 missing piece or clearer phrasing',
      '- encouragement: short cheer to keep going!',
    ].join('\n\n');

    try {
      const data = await runStructuredJson<{
        rating: number;
        whatYouGotRight: string;
        whatToImprove: string;
        encouragement: string;
      }>({
        input: prompt,
        schema: {
          type: 'object',
          properties: {
            rating: { type: 'integer' },
            whatYouGotRight: { type: 'string' },
            whatToImprove: { type: 'string' },
            encouragement: { type: 'string' },
          },
          required: ['rating', 'whatYouGotRight', 'whatToImprove', 'encouragement'],
        },
      });
      res.json({ feedback: data });
    } catch (err) {
      console.error('Error in /api/teach-back:', formatErrorMessage(err));
      res.status(500).json({ error: 'Could not check your explanation right now.' });
    }
  });
}
