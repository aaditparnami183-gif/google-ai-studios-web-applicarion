import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExplainPrompt,
  formatExplanationForCopy,
  normalizeExplainMode,
  normalizeLanguage,
  normalizeLength,
  normalizeReadingLevel,
  normalizeTheme,
  normalizeTone,
  parseExplanationResponse,
  pickRandomSurpriseTopic,
  validateTopicInput,
  type ExplanationResult,
} from './explanation.ts';

const sampleResult: ExplanationResult = {
  status: 'ok',
  topicTitle: 'Black Holes',
  oneLineAnswer: 'A black hole is a spot in space where gravity pulls so hard that even light cannot escape.',
  simpleExplanation:
    'When a huge star runs out of fuel, it squeezes down into a tiny space. All that squished weight creates super strong gravity.',
  analogy:
    'Imagine a giant whirlpool in a swimming pool pulling a toy boat toward the center.',
  realLifeExample:
    'Astronomers spot black holes by watching nearby stars swirl around an invisible partner.',
  funFact: 'There is a giant black hole at the center of our Milky Way galaxy!',
  keyWords: [
    { term: 'Gravity', definition: 'An invisible pull between objects with mass.' },
    { term: 'Event horizon', definition: 'The edge around a black hole where nothing can turn back.' },
  ],
  quickCheckQuestion: 'Why does a black hole look completely dark?',
  quickCheckHint: 'Light cannot escape its pull!',
  visualFlow: [
    { emoji: '⭐', label: 'Giant Star', detail: 'A huge star runs out of fuel.' },
    { emoji: '🕳️', label: 'Squishes Down', detail: 'It packs into a super tiny space.' },
  ],
  goDeeperTopics: ['What is spaghettification?'],
  clarifyingQuestion: '',
  redirectMessage: '',
};

test('validateTopicInput supports text, image-only submissions, and rejects empty text without image', () => {
  assert.deepEqual(validateTopicInput('   black   holes  '), {
    valid: true,
    topic: 'black holes',
  });
  assert.equal(validateTopicInput('   ', false).valid, false);
  assert.equal(validateTopicInput('', true).valid, true);
  assert.equal(validateTopicInput('a'.repeat(2001)).valid, false);
});

test('normalizers validate level, theme, tone, length, language, and mode', () => {
  assert.equal(normalizeReadingLevel('adult'), 'adult');
  assert.equal(normalizeReadingLevel('invalid'), '10');
  assert.equal(normalizeTheme('cricket'), 'cricket');
  assert.equal(normalizeTheme('unknown'), 'random');
  assert.equal(normalizeTone('rap'), 'rap');
  assert.equal(normalizeLength('detailed'), 'detailed');
  assert.equal(normalizeLanguage('Hinglish'), 'Hinglish');
  assert.equal(normalizeExplainMode('story'), 'story');
  assert.equal(normalizeExplainMode('joke'), 'joke');
});

test('pickRandomSurpriseTopic returns a non-empty topic different from excluded topic', () => {
  const pick = pickRandomSurpriseTopic('Why the sky is blue');
  assert.ok(pick.length > 0);
  assert.notEqual(pick, 'Why the sky is blue');
});

test('buildExplainPrompt honors theme, tone, length, language, and story/joke modes', () => {
  const prompt = buildExplainPrompt({
    topic: 'GST',
    level: 'adult',
    theme: 'cricket',
    tone: 'funny',
    length: 'short',
    language: 'Hinglish',
    mode: 'story',
  });
  assert.match(prompt, /adult beginner/i);
  assert.match(prompt, /Cricket/);
  assert.match(prompt, /Hinglish/);
  assert.match(prompt, /EXPLAIN IT AS A STORY/);
});

test('parseExplanationResponse extracts funFact, keyWords, visualFlow, and storyOrJokeExtra', () => {
  const fenced = '```json\n' + JSON.stringify({ ...sampleResult, storyOrJokeExtra: 'Once upon a star...' }) + '\n```';
  const parsed = parseExplanationResponse(fenced, 'Black holes');
  assert.equal(parsed.funFact, sampleResult.funFact);
  assert.equal(parsed.keyWords.length, 2);
  assert.equal(parsed.visualFlow.length, 2);
  assert.equal(parsed.storyOrJokeExtra, 'Once upon a star...');
});

test('formatExplanationForCopy includes Fun Fact and Key Words', () => {
  const text = formatExplanationForCopy(sampleResult, 'adult');
  assert.match(text, /Explained Adult Beginner/);
  assert.match(text, /Fun Fact/);
  assert.match(text, /Key Words/);
  assert.match(text, /Event horizon/);
});
