import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildExplainPrompt,
  EXPLANATION_RESPONSE_SCHEMA,
  normalizeExplainMode,
  normalizeLanguage,
  normalizeLength,
  normalizeReadingLevel,
  normalizeTheme,
  normalizeTone,
  parseExplanationResponse,
  TEACHER_SYSTEM_INSTRUCTION,
  validateTopicInput,
  type ExplanationResult,
} from './src/utils/explanation.ts';
import {
  createGeminiClient,
  formatErrorMessage,
  isRateLimitError,
  isTransientBusyError,
  runInteractionWithFallback,
} from './serverGemini.ts';
import { registerLearnRoutes } from './serverLearnRoutes.ts';
import { registerPlayRoutes } from './serverPlayRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  registerLearnRoutes(app);
  registerPlayRoutes(app, createGeminiClient);

  app.post('/api/explain', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawImage =
      body.image && typeof body.image === 'object'
        ? (body.image as { data?: unknown; mimeType?: unknown })
        : null;
    const imageData =
      rawImage && typeof rawImage.data === 'string' && rawImage.data.trim()
        ? rawImage.data.trim()
        : null;
    const imageMimeType =
      rawImage && typeof rawImage.mimeType === 'string' && rawImage.mimeType.startsWith('image/')
        ? rawImage.mimeType
        : 'image/jpeg';

    const validation = validateTopicInput(body.topic, Boolean(imageData));
    if (!validation.valid) {
      res.status(400).json({ error: validation.error || 'Please enter a valid topic.' });
      return;
    }

    const level = normalizeReadingLevel(body.level);
    const theme = normalizeTheme(body.theme);
    const tone = normalizeTone(body.tone);
    const length = normalizeLength(body.length);
    const language = normalizeLanguage(body.language);
    const mode = normalizeExplainMode(body.mode);
    const previousExplanation =
      body.previousExplanation && typeof body.previousExplanation === 'object'
        ? (body.previousExplanation as ExplanationResult)
        : null;
    const avoidAnalogies = Array.isArray(body.avoidAnalogies)
      ? body.avoidAnalogies.filter((item): item is string => typeof item === 'string')
      : [];

    const promptText = buildExplainPrompt({
      topic: validation.topic,
      level,
      theme,
      tone,
      length,
      language,
      mode,
      previousExplanation,
      avoidAnalogies,
      hasImage: Boolean(imageData),
    });

    const inputPayload = imageData
      ? [
          {
            type: 'image' as const,
            mime_type: imageMimeType,
            data: imageData,
          },
          {
            type: 'text' as const,
            text: promptText,
          },
        ]
      : promptText;

    try {
      const { outputText } = await runInteractionWithFallback({
        input: inputPayload,
        schema: EXPLANATION_RESPONSE_SCHEMA,
        systemInstruction: TEACHER_SYSTEM_INSTRUCTION,
      });

      const result = parseExplanationResponse(outputText, validation.topic);
      res.json({
        explanation: result,
        level,
        mode,
      });
    } catch (err: unknown) {
      const rawMessage = formatErrorMessage(err);
      console.error('Error in /api/explain:', rawMessage);

      if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
        res.status(500).json({ error: rawMessage });
        return;
      }

      if (
        rawMessage.includes('PERMISSION_DENIED') ||
        rawMessage.includes('API_KEY_INVALID') ||
        rawMessage.includes('403')
      ) {
        res.status(502).json({
          error:
            'The API key could not be verified. Please check your GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      if (isRateLimitError(err)) {
        res.status(429).json({
          error: 'Too many requests right now! Wait a few seconds and try again.',
        });
        return;
      }

      if (isTransientBusyError(err)) {
        res.status(503).json({
          error: 'Our AI teacher is extra busy right now! Please click Try again in a few seconds.',
        });
        return;
      }

      res.status(500).json({
        error: rawMessage || 'Something went wrong while creating the explanation. Please try again.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Explain Like I'm 10 server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', formatErrorMessage(err));
  process.exit(1);
});
